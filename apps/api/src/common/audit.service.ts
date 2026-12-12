import { Global, Injectable, Module } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma.service';

@Injectable()
export class AuditService {
  constructor(private prisma: PrismaService) {}

  log(
    actorId: string | null,
    action: string,
    entityType: string,
    entityId: string,
    data?: Prisma.InputJsonValue,
    tx: Prisma.TransactionClient = this.prisma,
  ) {
    return tx.auditLog.create({ data: { actorId, action, entityType, entityId, data } });
  }
}

@Injectable()
export class NotificationService {
  constructor(private prisma: PrismaService) {}

  /**
   * Stores an in-app notification. Push delivery (Firebase Cloud Messaging) is a
   * Phase 1 follow-up: hook it in here so every caller gets it for free.
   */
  notify(userId: string, title: string, body: string, orderId?: string, tx: Prisma.TransactionClient = this.prisma) {
    return tx.notification.create({ data: { userId, title, body, orderId } });
  }
}

@Global()
@Module({ providers: [AuditService, NotificationService], exports: [AuditService, NotificationService] })
export class CommonModule {}
