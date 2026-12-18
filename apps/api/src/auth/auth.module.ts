import { Body, ConflictException, Controller, Get, Injectable, Module, Post, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Throttle } from '@nestjs/throttler';
import * as bcrypt from 'bcryptjs';
import { IsEmail, IsIn, IsOptional, IsString, Matches, MinLength } from 'class-validator';
import { PrismaService } from '../prisma.service';
import { AuthUser, CurrentUser, Public } from '../common/auth';
import { normalisePhone } from '../common/util';

class RegisterDto {
  @IsString() @MinLength(2) name: string;
  @Matches(/^\+?[\d\s]{9,15}$/, { message: 'Número de telefone inválido' }) phone: string;
  @IsOptional() @IsEmail() email?: string;
  @IsString() @MinLength(8, { message: 'A palavra-passe deve ter pelo menos 8 caracteres' }) password: string;
  @IsOptional() @IsIn(['pt', 'en']) locale?: string;
}

class LoginDto {
  @IsString() phone: string;
  @IsString() password: string;
}

@Injectable()
export class AuthService {
  constructor(private prisma: PrismaService, private jwt: JwtService) {}

  async register(dto: RegisterDto) {
    const phone = normalisePhone(dto.phone);
    const exists = await this.prisma.user.findFirst({
      where: { OR: [{ phone }, ...(dto.email ? [{ email: dto.email.toLowerCase() }] : [])] },
    });
    if (exists) throw new ConflictException('Já existe uma conta com este telefone ou email');
    const user = await this.prisma.user.create({
      data: {
        name: dto.name.trim(),
        phone,
        email: dto.email?.toLowerCase(),
        locale: dto.locale ?? 'pt',
        passwordHash: await bcrypt.hash(dto.password, 10),
      },
    });
    return this.session(user.id);
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({ where: { phone: normalisePhone(dto.phone) } });
    if (!user || !(await bcrypt.compare(dto.password, user.passwordHash)) || user.isSuspended) {
      throw new UnauthorizedException('Telefone ou palavra-passe incorretos');
    }
    return this.session(user.id);
  }

  async session(userId: string) {
    const token = await this.jwt.signAsync({ sub: userId });
    return { token, user: await this.me(userId) };
  }

  me(userId: string) {
    return this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: {
        id: true, name: true, phone: true, email: true, role: true, locale: true,
        memberships: { select: { role: true, store: { select: { id: true, name: true, slug: true, status: true } } } },
        courierProfile: { select: { vehicle: true, plate: true, isVerified: true, isOnline: true } },
      },
    });
  }
}

@Controller('auth')
export class AuthController {
  constructor(private auth: AuthService) {}

  @Public() @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('register') register(@Body() dto: RegisterDto) { return this.auth.register(dto); }

  @Public() @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('login') login(@Body() dto: LoginDto) { return this.auth.login(dto); }

  @Get('me') me(@CurrentUser() user: AuthUser) { return this.auth.me(user.id); }
}

@Module({ controllers: [AuthController], providers: [AuthService] })
export class AuthModule {}
