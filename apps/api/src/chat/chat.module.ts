import { BadRequestException, Body, Controller, Get, Injectable, Module, NotFoundException, Param, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ChatSide, Prisma } from '@prisma/client';
import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { PrismaService } from '../prisma.service';
import { AuthUser, CurrentUser } from '../common/auth';
import { NotificationService } from '../common/audit.service';
import { StoreAccessService } from '../common/store-access.service';

class MessageDto {
  @IsString() @MinLength(1) @MaxLength(1000) body: string;
  @IsOptional() @IsString() orderId?: string;
}
class StartDto extends MessageDto {
  @IsString() storeId: string;
}
class StoreStartDto {
  @IsString() @MinLength(1) @MaxLength(1000) body: string;
  @IsString() @MinLength(1) orderId: string;
}

const storeCard = { select: { id: true, name: true, slug: true, logoUrl: true } } as const;
const lastMessage = { orderBy: { createdAt: 'desc' as const }, take: 1, select: { body: true, from: true, createdAt: true } };

/**
 * Customers and stores talk inside EntreLaços instead of by phone. One thread per
 * customer and store; a message can point at one of the customer's orders with
 * that store. Clients poll; Supabase Realtime can replace polling later.
 */
@Injectable()
export class ChatService {
  constructor(private prisma: PrismaService, private notifications: NotificationService) {}

  private clean(body: string) {
    const text = body.trim();
    if (!text) throw new BadRequestException('Escreva uma mensagem');
    return text;
  }

  private async checkOrder(orderId: string | undefined, customerId: string, storeId: string) {
    if (!orderId) return null;
    const o = await this.prisma.order.findFirst({ where: { id: orderId, customerId, storeId }, select: { id: true } });
    if (!o) throw new BadRequestException('Encomenda não encontrada');
    return o.id;
  }

  private unreadWhere(side: ChatSide, readAt: Date | null): Prisma.MessageWhereInput {
    // Messages written by the other side since this side last opened the thread.
    return { from: side === 'CUSTOMER' ? 'STORE' : 'CUSTOMER', ...(readAt && { createdAt: { gt: readAt } }) };
  }

  private async post(convo: { id: string; customerId: string; storeId: string }, senderId: string, from: ChatSide, body: string, orderId?: string) {
    const text = this.clean(body);
    const order = await this.checkOrder(orderId, convo.customerId, convo.storeId);
    const now = new Date();
    const [message] = await this.prisma.$transaction([
      this.prisma.message.create({ data: { conversationId: convo.id, senderId, from, body: text, orderId: order } }),
      this.prisma.conversation.update({
        where: { id: convo.id },
        data: { lastMessageAt: now, ...(from === 'CUSTOMER' ? { customerReadAt: now } : { storeReadAt: now }) },
      }),
    ]);
    const preview = text.length > 80 ? `${text.slice(0, 77)}…` : text;
    if (from === 'CUSTOMER') {
      const [staff, customer] = await Promise.all([
        this.prisma.storeMember.findMany({ where: { storeId: convo.storeId, role: { in: ['OWNER', 'MANAGER', 'EMPLOYEE'] } } }),
        this.prisma.user.findUnique({ where: { id: convo.customerId }, select: { name: true } }),
      ]);
      for (const m of staff) await this.notifications.notify(m.userId, `Mensagem de ${customer?.name ?? 'cliente'}`, preview, order ?? undefined);
    } else {
      const store = await this.prisma.store.findUnique({ where: { id: convo.storeId }, select: { name: true } });
      await this.notifications.notify(convo.customerId, `Mensagem de ${store?.name ?? 'loja'}`, preview, order ?? undefined);
    }
    return message;
  }

  // ----- customer side -----
  async customerThreads(customerId: string) {
    const rows = await this.prisma.conversation.findMany({
      where: { customerId },
      orderBy: { lastMessageAt: 'desc' },
      include: { store: storeCard, messages: lastMessage },
    });
    return Promise.all(rows.map(async ({ messages, ...c }) => ({
      ...c, last: messages[0] ?? null,
      unread: await this.prisma.message.count({ where: { conversationId: c.id, ...this.unreadWhere('CUSTOMER', c.customerReadAt) } }),
    })));
  }

  async start(customerId: string, dto: StartDto) {
    const store = await this.prisma.store.findFirst({ where: { id: dto.storeId, status: 'APPROVED' }, select: { id: true } });
    if (!store) throw new NotFoundException('Loja não encontrada');
    const convo = await this.prisma.conversation.upsert({
      where: { customerId_storeId: { customerId, storeId: store.id } },
      create: { customerId, storeId: store.id },
      update: {},
    });
    await this.post(convo, customerId, 'CUSTOMER', dto.body, dto.orderId);
    return this.customerThread(customerId, convo.id);
  }

  async customerThread(customerId: string, id: string) {
    const c = await this.prisma.conversation.findFirst({ where: { id, customerId }, include: { store: storeCard } });
    if (!c) throw new NotFoundException('Conversa não encontrada');
    const [messages] = await Promise.all([
      this.messages(id),
      this.prisma.conversation.update({ where: { id }, data: { customerReadAt: new Date() } }),
    ]);
    return { ...c, messages };
  }

  async customerSend(customerId: string, id: string, dto: MessageDto) {
    const c = await this.prisma.conversation.findFirst({ where: { id, customerId } });
    if (!c) throw new NotFoundException('Conversa não encontrada');
    return this.post(c, customerId, 'CUSTOMER', dto.body, dto.orderId);
  }

  async customerUnread(customerId: string) {
    const threads = await this.prisma.conversation.findMany({ where: { customerId }, select: { id: true, customerReadAt: true } });
    let count = 0;
    for (const t of threads) count += await this.prisma.message.count({ where: { conversationId: t.id, ...this.unreadWhere('CUSTOMER', t.customerReadAt) } });
    return { count };
  }

  // ----- store side -----
  async storeThreads(storeId: string) {
    const rows = await this.prisma.conversation.findMany({
      where: { storeId },
      orderBy: { lastMessageAt: 'desc' },
      include: { customer: { select: { id: true, name: true } }, messages: lastMessage },
      take: 200,
    });
    return Promise.all(rows.map(async ({ messages, ...c }) => ({
      ...c, last: messages[0] ?? null,
      unread: await this.prisma.message.count({ where: { conversationId: c.id, ...this.unreadWhere('STORE', c.storeReadAt) } }),
    })));
  }

  async storeThread(storeId: string, id: string) {
    const c = await this.prisma.conversation.findFirst({ where: { id, storeId }, include: { customer: { select: { id: true, name: true } } } });
    if (!c) throw new NotFoundException('Conversa não encontrada');
    const [messages, orders] = await Promise.all([
      this.messages(id),
      // Recent orders with this store, so staff can see what the customer is talking about.
      this.prisma.order.findMany({
        where: { customerId: c.customerId, storeId, status: { not: 'AWAITING_PAYMENT' } },
        orderBy: { createdAt: 'desc' }, take: 5, select: { id: true, number: true, status: true, total: true, createdAt: true },
      }),
      this.prisma.conversation.update({ where: { id }, data: { storeReadAt: new Date() } }),
    ]);
    return { ...c, messages, orders };
  }

  /** Staff write first about an order: open (or reuse) the thread with that order's customer. */
  async storeStart(storeId: string, userId: string, dto: StoreStartDto) {
    const order = await this.prisma.order.findFirst({ where: { id: dto.orderId, storeId }, select: { customerId: true } });
    if (!order) throw new NotFoundException('Encomenda não encontrada');
    const convo = await this.prisma.conversation.upsert({
      where: { customerId_storeId: { customerId: order.customerId, storeId } },
      create: { customerId: order.customerId, storeId },
      update: {},
    });
    await this.post(convo, userId, 'STORE', dto.body, dto.orderId);
    return { id: convo.id };
  }

  /** The thread with an order's customer, if there is one yet. */
  async storeThreadForOrder(storeId: string, orderId: string) {
    const order = await this.prisma.order.findFirst({ where: { id: orderId, storeId }, select: { customerId: true } });
    if (!order) throw new NotFoundException('Encomenda não encontrada');
    const c = await this.prisma.conversation.findUnique({ where: { customerId_storeId: { customerId: order.customerId, storeId } }, select: { id: true } });
    return { id: c?.id ?? null };
  }

  async storeSend(storeId: string, userId: string, id: string, dto: MessageDto) {
    const c = await this.prisma.conversation.findFirst({ where: { id, storeId } });
    if (!c) throw new NotFoundException('Conversa não encontrada');
    return this.post(c, userId, 'STORE', dto.body, dto.orderId);
  }

  /** The latest 300 messages, oldest first, with the order number of any order they point at. */
  private async messages(conversationId: string) {
    const rows = (await this.prisma.message.findMany({
      where: { conversationId },
      orderBy: { createdAt: 'desc' },
      take: 300,
      select: { id: true, from: true, body: true, orderId: true, createdAt: true, sender: { select: { name: true } } },
    })).reverse();
    const ids = [...new Set(rows.map((m) => m.orderId).filter((x): x is string => !!x))];
    const orders = ids.length ? await this.prisma.order.findMany({ where: { id: { in: ids } }, select: { id: true, number: true } }) : [];
    const number = new Map(orders.map((o) => [o.id, o.number]));
    return rows.map((m) => ({ ...m, orderNumber: m.orderId ? number.get(m.orderId) ?? null : null }));
  }
}

@Controller('chats')
export class CustomerChatController {
  constructor(private chat: ChatService) {}

  @Get() list(@CurrentUser() u: AuthUser) { return this.chat.customerThreads(u.id); }
  @Get('unread') unread(@CurrentUser() u: AuthUser) { return this.chat.customerUnread(u.id); }
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Post() start(@CurrentUser() u: AuthUser, @Body() dto: StartDto) { return this.chat.start(u.id, dto); }
  @Get(':id') one(@CurrentUser() u: AuthUser, @Param('id') id: string) { return this.chat.customerThread(u.id, id); }
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Post(':id/messages') send(@CurrentUser() u: AuthUser, @Param('id') id: string, @Body() dto: MessageDto) {
    return this.chat.customerSend(u.id, id, dto);
  }
}

@Controller('merchant/stores/:storeId/chats')
export class StoreChatController {
  constructor(private chat: ChatService, private access: StoreAccessService) {}

  @Get() async list(@CurrentUser() u: AuthUser, @Param('storeId') storeId: string) {
    await this.access.require(u, storeId, 'manageOrders');
    return this.chat.storeThreads(storeId);
  }
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @Post() async start(@CurrentUser() u: AuthUser, @Param('storeId') storeId: string, @Body() dto: StoreStartDto) {
    await this.access.require(u, storeId, 'manageOrders');
    return this.chat.storeStart(storeId, u.id, dto);
  }
  @Get('for-order/:orderId') async forOrder(@CurrentUser() u: AuthUser, @Param('storeId') storeId: string, @Param('orderId') orderId: string) {
    await this.access.require(u, storeId, 'manageOrders');
    return this.chat.storeThreadForOrder(storeId, orderId);
  }
  @Get(':id') async one(@CurrentUser() u: AuthUser, @Param('storeId') storeId: string, @Param('id') id: string) {
    await this.access.require(u, storeId, 'manageOrders');
    return this.chat.storeThread(storeId, id);
  }
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @Post(':id/messages') async send(@CurrentUser() u: AuthUser, @Param('storeId') storeId: string, @Param('id') id: string, @Body() dto: MessageDto) {
    await this.access.require(u, storeId, 'manageOrders');
    return this.chat.storeSend(storeId, u.id, id, dto);
  }
}

@Module({ controllers: [CustomerChatController, StoreChatController], providers: [ChatService] })
export class ChatModule {}
