import { BadRequestException, Body, Controller, Get, Module, NotFoundException, Param, Post, Put } from '@nestjs/common';
import { IsBoolean } from 'class-validator';
import { PrismaService } from '../prisma.service';
import { AuthUser, CurrentUser, Roles } from '../common/auth';
import { OrdersModule } from '../orders/orders.module';
import { OrdersService } from '../orders/orders.service';
import { TransitionDto } from '../orders/orders.dto';

class AvailabilityDto { @IsBoolean() isOnline: boolean; }

/**
 * Couriers only see orders assigned to them, and only the details needed to
 * deliver: no order totals beyond cash to collect, no customer history.
 */
const courierOrderSelect = {
  id: true, number: true, status: true, fulfilment: true, scheduledFor: true, windowLabel: true,
  deliveryMunicipality: true, deliveryAddress: true, deliveryReference: true, deliveryLat: true, deliveryLng: true, recipientName: true, recipientPhone: true,
  isGift: true, notes: true, total: true,
  customer: { select: { name: true, phone: true } },
  store: { select: { name: true, phone: true, address: true, municipality: true } },
  items: { select: { name: true, variantName: true, quantity: true } },
  giftWrap: true, hideSender: true,
  payments: { select: { method: true, status: true } },
} as const;

@Roles('COURIER', 'ADMIN')
@Controller('courier')
export class CourierController {
  constructor(private prisma: PrismaService, private orders: OrdersService) {}

  @Put('availability') async availability(@CurrentUser() u: AuthUser, @Body() dto: AvailabilityDto) {
    const p = await this.prisma.courierProfile.findUnique({ where: { userId: u.id } });
    if (!p) throw new NotFoundException('Perfil de estafeta não encontrado');
    if (dto.isOnline && !p.isVerified) throw new BadRequestException('A sua conta ainda não foi verificada pela EntreLaços');
    return this.prisma.courierProfile.update({ where: { userId: u.id }, data: { isOnline: dto.isOnline } });
  }

  @Get('deliveries') async deliveries(@CurrentUser() u: AuthUser) {
    const rows = await this.prisma.delivery.findMany({
      where: { courierId: u.id },
      include: { order: { select: courierOrderSelect } },
      orderBy: { assignedAt: 'desc' },
      take: 100,
    });
    // Hide addresses of finished deliveries (privacy, concept §21).
    return rows.map((d) =>
      ['DELIVERED', 'CANCELLED'].includes(d.order.status)
        ? { ...d, order: { ...d.order, deliveryAddress: null, recipientPhone: null, customer: null } }
        : d,
    );
  }

  @Get('earnings') async earnings(@CurrentUser() u: AuthUser) {
    const done = await this.prisma.delivery.findMany({ where: { courierId: u.id, deliveredAt: { not: null } } });
    const today = new Date().toISOString().slice(0, 10);
    const month = today.slice(0, 7);
    const pick = (p: string) => done.filter((d) => d.deliveredAt!.toISOString().startsWith(p));
    const total = (xs: typeof done) => xs.reduce((s, d) => s + d.courierPay, 0);
    return {
      today: { deliveries: pick(today).length, earnings: total(pick(today)) },
      month: { deliveries: pick(month).length, earnings: total(pick(month)) },
      allTime: { deliveries: done.length, earnings: total(done) },
    };
  }

  /** PICKED_UP -> OUT_FOR_DELIVERY -> DELIVERED (needs the customer's code). */
  @Post('deliveries/:orderId/transition')
  async transition(@CurrentUser() u: AuthUser, @Param('orderId') orderId: string, @Body() dto: TransitionDto) {
    const d = await this.prisma.delivery.findFirst({ where: { orderId, courierId: u.id } });
    if (!d && u.role !== 'ADMIN') throw new NotFoundException('Entrega não encontrada');
    await this.orders.transition(orderId, dto.to, { type: 'COURIER', userId: u.id }, { note: dto.note, code: dto.code });
    return this.prisma.order.findUnique({ where: { id: orderId }, select: courierOrderSelect });
  }
}

@Module({ imports: [OrdersModule], controllers: [CourierController] })
export class CourierModule {}
