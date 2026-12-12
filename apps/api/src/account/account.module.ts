import { Body, Controller, Delete, Get, Module, Param, Patch, Post, Put } from '@nestjs/common';
import { IsBoolean, IsIn, IsInt, IsNumber, IsOptional, IsString, Max, Min, MinLength } from 'class-validator';
import { PrismaService } from '../prisma.service';
import { AuthUser, CurrentUser } from '../common/auth';

class AddressDto {
  @IsString() label: string;
  @IsString() municipality: string;
  @IsOptional() @IsString() neighbourhood?: string;
  @IsString() @MinLength(3) street: string;
  @IsOptional() @IsString() reference?: string;
  @IsOptional() @IsNumber() lat?: number;
  @IsOptional() @IsNumber() lng?: number;
  @IsOptional() @IsBoolean() isDefault?: boolean;
}

class ImportantDateDto {
  @IsString() label: string;
  @IsInt() @Min(1) @Max(12) month: number;
  @IsInt() @Min(1) @Max(31) day: number;
  @IsOptional() @IsString() recipientName?: string;
}

class ProfileDto {
  @IsOptional() @IsString() @MinLength(2) name?: string;
  @IsOptional() @IsIn(['pt', 'en']) locale?: string;
}

@Controller('me')
export class AccountController {
  constructor(private prisma: PrismaService) {}

  @Patch() updateProfile(@CurrentUser() u: AuthUser, @Body() dto: ProfileDto) {
    return this.prisma.user.update({ where: { id: u.id }, data: dto, select: { id: true, name: true, locale: true } });
  }

  @Get('addresses') addresses(@CurrentUser() u: AuthUser) {
    return this.prisma.address.findMany({ where: { userId: u.id }, orderBy: { isDefault: 'desc' } });
  }

  @Post('addresses') async addAddress(@CurrentUser() u: AuthUser, @Body() dto: AddressDto) {
    const count = await this.prisma.address.count({ where: { userId: u.id } });
    const isDefault = dto.isDefault || count === 0;
    if (isDefault) await this.prisma.address.updateMany({ where: { userId: u.id }, data: { isDefault: false } });
    return this.prisma.address.create({ data: { ...dto, isDefault, userId: u.id } });
  }

  @Delete('addresses/:id') async deleteAddress(@CurrentUser() u: AuthUser, @Param('id') id: string) {
    await this.prisma.address.deleteMany({ where: { id, userId: u.id } });
    return { ok: true };
  }

  @Get('favorites') favorites(@CurrentUser() u: AuthUser) {
    return this.prisma.favorite.findMany({
      where: { userId: u.id, product: { isRemoved: false } },
      include: { product: { select: { id: true, name: true, price: true, images: true, store: { select: { name: true } } } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  @Put('favorites/:productId') async addFavorite(@CurrentUser() u: AuthUser, @Param('productId') productId: string) {
    await this.prisma.favorite.upsert({
      where: { userId_productId: { userId: u.id, productId } },
      create: { userId: u.id, productId },
      update: {},
    });
    return { ok: true };
  }

  @Delete('favorites/:productId') async removeFavorite(@CurrentUser() u: AuthUser, @Param('productId') productId: string) {
    await this.prisma.favorite.deleteMany({ where: { userId: u.id, productId } });
    return { ok: true };
  }

  @Get('important-dates') dates(@CurrentUser() u: AuthUser) {
    return this.prisma.importantDate.findMany({ where: { userId: u.id }, orderBy: [{ month: 'asc' }, { day: 'asc' }] });
  }

  @Post('important-dates') addDate(@CurrentUser() u: AuthUser, @Body() dto: ImportantDateDto) {
    return this.prisma.importantDate.create({ data: { ...dto, userId: u.id } });
  }

  @Delete('important-dates/:id') async deleteDate(@CurrentUser() u: AuthUser, @Param('id') id: string) {
    await this.prisma.importantDate.deleteMany({ where: { id, userId: u.id } });
    return { ok: true };
  }

  @Get('notifications') notifications(@CurrentUser() u: AuthUser) {
    return this.prisma.notification.findMany({ where: { userId: u.id }, orderBy: { createdAt: 'desc' }, take: 50 });
  }

  @Post('notifications/read') async readAll(@CurrentUser() u: AuthUser) {
    await this.prisma.notification.updateMany({ where: { userId: u.id, readAt: null }, data: { readAt: new Date() } });
    return { ok: true };
  }
}

@Module({ controllers: [AccountController] })
export class AccountModule {}
