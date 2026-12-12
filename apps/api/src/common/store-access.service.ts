import { ForbiddenException, Global, Injectable, Module, NotFoundException } from '@nestjs/common';
import { StorePermission, storeRoleCan } from '@angogift/shared';
import { StoreMember } from '@prisma/client';
import { PrismaService } from '../prisma.service';
import { AuthUser } from './auth';

/** Server-side check that a user may act on a store with a given permission. */
@Injectable()
export class StoreAccessService {
  constructor(private prisma: PrismaService) {}

  async require(user: AuthUser, storeId: string, perm: StorePermission): Promise<StoreMember | null> {
    if (user.role === 'ADMIN') return null;
    const member = await this.prisma.storeMember.findUnique({
      where: { storeId_userId: { storeId, userId: user.id } },
    });
    if (!member) throw new NotFoundException('Loja não encontrada');
    if (!storeRoleCan(member.role, perm)) throw new ForbiddenException('O seu perfil não permite esta ação');
    return member;
  }
}

@Global()
@Module({ providers: [StoreAccessService], exports: [StoreAccessService] })
export class StoreAccessModule {}
