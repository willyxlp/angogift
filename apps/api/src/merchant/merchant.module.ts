import {
  BadRequestException, Body, Controller, Delete, Get, Module, NotFoundException, Param, Patch, Post, Query,
} from '@nestjs/common';
import { OrderStatus, Prisma, StoreRole } from '@prisma/client';
import { PartialType } from '@nestjs/mapped-types';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize, ArrayMinSize, IsBoolean, IsDateString, IsEnum, IsInt, IsObject, IsOptional, IsString, IsUrl, Max, MaxLength, Min, MinLength, ValidateNested,
} from 'class-validator';
import { PrismaService } from '../prisma.service';
import { AuthUser, CurrentUser } from '../common/auth';
import { AuditService } from '../common/audit.service';
import { StoreAccessService } from '../common/store-access.service';
import { normalisePhone, slugify } from '../common/util';
import { OrdersModule } from '../orders/orders.module';
import { OrdersService } from '../orders/orders.service';
import { TransitionDto } from '../orders/orders.dto';

class StoreApplyDto {
  @IsString() @MinLength(2) name: string;
  @IsString() @MinLength(10) description: string;
  @IsString() phone: string;
  @IsString() municipality: string;
  @IsString() address: string;
  @IsOptional() @IsString() nif?: string;
  @IsOptional() @IsString({ each: true }) categoryIds?: string[];
}

class StoreUpdateDto {
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsUrl() logoUrl?: string;
  @IsOptional() @IsUrl() coverUrl?: string;
  @IsOptional() @IsString() phone?: string;
  @IsOptional() @IsString() address?: string;
  @IsOptional() @IsString() policies?: string;
  @IsOptional() @IsObject() openingHours?: Record<string, [string, string] | null>;
  @IsOptional() @IsBoolean() offersPickup?: boolean;
  @IsOptional() @IsBoolean() offersStoreDelivery?: boolean;
  @IsOptional() @IsBoolean() offersPlatformDelivery?: boolean;
  @IsOptional() @IsInt() @Min(0) storeDeliveryFee?: number;
  @IsOptional() @IsInt() @Min(0) minOrderValue?: number;
  @IsOptional() @IsInt() @Min(0) giftWrapFee?: number | null;
  @IsOptional() @IsString({ each: true }) zoneIds?: string[];
}

class VariantDto {
  @IsOptional() @IsString() id?: string;
  @IsString() @MinLength(1) name: string;
  @IsOptional() @IsInt() priceDelta?: number;
  @IsOptional() @IsInt() @Min(0) stock?: number;
  @IsOptional() @IsInt() @Min(0) lowStockAt?: number;
  @IsOptional() @IsString() sku?: string;
}

class ProductDto {
  @IsString() @MinLength(2) name: string;
  @IsString() description: string;
  @IsString() categoryId: string;
  @IsInt() @Min(1) price: number;
  @IsOptional() @IsInt() @Min(1) compareAtPrice?: number | null;
  @IsOptional() @IsUrl({}, { each: true }) @ArrayMaxSize(8) images?: string[];
  @IsOptional() @IsBoolean() isAvailable?: boolean;
  @IsOptional() @IsBoolean() isPersonalizable?: boolean;
  @IsOptional() @IsInt() @Min(0) @Max(10080) prepTimeMins?: number;
  @IsOptional() @IsString({ each: true }) occasionIds?: string[];
  @ValidateNested({ each: true }) @Type(() => VariantDto) @ArrayMinSize(1) variants: VariantDto[];
}

class UpdateProductDto extends PartialType(ProductDto) {}

class StockDto {
  @IsInt() delta: number;
  @IsOptional() @IsString() @MaxLength(200) note?: string;
}

class StaffDto {
  @IsString() phone: string;
  @IsEnum(StoreRole) role: StoreRole;
}

class CouponDto {
  @IsString() @MinLength(3) code: string;
  @IsOptional() @IsInt() @Min(1) @Max(90) percentOff?: number;
  @IsOptional() @IsInt() @Min(1) amountOff?: number;
  @IsOptional() @IsInt() @Min(0) minSubtotal?: number;
  @IsOptional() @IsDateString() expiresAt?: string;
  @IsOptional() @IsInt() @Min(1) maxUses?: number;
}

/** Order fields store staff can see. No delivery code: it's the customer's proof of delivery. */
const merchantOrderSelect = {
  id: true, number: true, status: true, fulfilment: true, createdAt: true, scheduledFor: true, windowLabel: true,
  deliveryMunicipality: true, deliveryAddress: true, deliveryReference: true, deliveryLat: true, deliveryLng: true, recipientName: true, recipientPhone: true,
  isGift: true, giftMessage: true, giftWrap: true, notes: true, hideSender: true,
  subtotal: true, discount: true, deliveryFee: true, giftWrapFee: true, total: true, commission: true, storeEarnings: true,
  rejectReason: true,
  customer: { select: { name: true, phone: true } },
  items: true,
  payments: { select: { method: true, status: true, amount: true } },
  events: { orderBy: { createdAt: 'asc' as const } },
  delivery: { select: { courier: { select: { name: true, phone: true } }, assignedAt: true, pickedUpAt: true } },
} satisfies Prisma.OrderSelect;

@Controller('merchant')
export class MerchantController {
  constructor(
    private prisma: PrismaService,
    private access: StoreAccessService,
    private audit: AuditService,
    private orders: OrdersService,
  ) {}

  @Get('stores') myStores(@CurrentUser() u: AuthUser) {
    return this.prisma.storeMember.findMany({ where: { userId: u.id }, include: { store: true } });
  }

  /** A business applies; an admin approves before it goes live. */
  @Post('stores') async apply(@CurrentUser() u: AuthUser, @Body() dto: StoreApplyDto) {
    const base = slugify(dto.name);
    const taken = await this.prisma.store.count({ where: { slug: { startsWith: base } } });
    const store = await this.prisma.store.create({
      data: {
        name: dto.name, description: dto.description, phone: normalisePhone(dto.phone),
        municipality: dto.municipality, address: dto.address, nif: dto.nif,
        slug: taken ? `${base}-${taken + 1}` : base,
        members: { create: { userId: u.id, role: 'OWNER' } },
        categories: dto.categoryIds ? { create: dto.categoryIds.map((categoryId) => ({ categoryId })) } : undefined,
      },
    });
    await this.audit.log(u.id, 'store.apply', 'Store', store.id);
    return store;
  }

  @Get('stores/:storeId') async store(@CurrentUser() u: AuthUser, @Param('storeId') storeId: string) {
    const member = await this.access.require(u, storeId, 'manageOrders').catch(() => this.access.require(u, storeId, 'viewFinance'));
    const store = await this.prisma.store.findUniqueOrThrow({
      where: { id: storeId },
      include: { serviceZones: { include: { zone: true } }, categories: { include: { category: true } } },
    });
    return { ...store, myRole: member?.role ?? 'ADMIN' };
  }

  @Patch('stores/:storeId') async updateStore(@CurrentUser() u: AuthUser, @Param('storeId') storeId: string, @Body() dto: StoreUpdateDto) {
    await this.access.require(u, storeId, 'manageStore');
    const { zoneIds, openingHours, ...data } = dto;
    const store = await this.prisma.$transaction(async (tx) => {
      if (zoneIds) {
        await tx.storeZone.deleteMany({ where: { storeId } });
        await tx.storeZone.createMany({ data: zoneIds.map((zoneId) => ({ storeId, zoneId })) });
      }
      return tx.store.update({
        where: { id: storeId },
        data: { ...data, ...(openingHours !== undefined && { openingHours: openingHours as Prisma.InputJsonValue }) },
      });
    });
    await this.audit.log(u.id, 'store.update', 'Store', storeId, Object.keys(dto));
    return store;
  }

  // ---------- Products & inventory ----------

  @Get('stores/:storeId/products') async products(@CurrentUser() u: AuthUser, @Param('storeId') storeId: string) {
    await this.access.require(u, storeId, 'manageInventory');
    return this.prisma.product.findMany({
      where: { storeId },
      include: { variants: true, category: true, occasions: true },
      orderBy: { updatedAt: 'desc' },
    });
  }

  @Post('stores/:storeId/products') async createProduct(@CurrentUser() u: AuthUser, @Param('storeId') storeId: string, @Body() dto: ProductDto) {
    await this.access.require(u, storeId, 'manageProducts');
    const { variants, occasionIds, ...data } = dto;
    const product = await this.prisma.product.create({
      data: {
        ...data,
        images: data.images ?? [],
        storeId,
        variants: { create: variants.map(({ id: _id, ...v }) => v) },
        occasions: occasionIds ? { create: occasionIds.map((occasionId) => ({ occasionId })) } : undefined,
      },
      include: { variants: true },
    });
    await this.prisma.stockMovement.createMany({
      data: product.variants.filter((v) => v.stock > 0).map((v) => ({ variantId: v.id, delta: v.stock, reason: 'RESTOCK' as const, actorId: u.id })),
    });
    await this.audit.log(u.id, 'product.create', 'Product', product.id);
    return product;
  }

  @Patch('stores/:storeId/products/:productId')
  async updateProduct(
    @CurrentUser() u: AuthUser, @Param('storeId') storeId: string, @Param('productId') productId: string, @Body() dto: UpdateProductDto,
  ) {
    await this.access.require(u, storeId, 'manageProducts');
    const existing = await this.prisma.product.findFirst({ where: { id: productId, storeId }, include: { variants: true } });
    if (!existing) throw new NotFoundException('Produto não encontrado');
    const { variants, occasionIds, ...data } = dto;
    await this.prisma.$transaction(async (tx) => {
      await tx.product.update({ where: { id: productId }, data });
      if (occasionIds) {
        await tx.productOccasion.deleteMany({ where: { productId } });
        await tx.productOccasion.createMany({ data: occasionIds.map((occasionId) => ({ productId, occasionId })) });
      }
      if (variants) {
        // Stock changes go through the stock endpoint so they're logged; here we only edit details.
        for (const v of variants) {
          const { stock, id, ...details } = v;
          if (id && existing.variants.some((x) => x.id === id)) {
            await tx.productVariant.update({ where: { id }, data: details });
          } else if (!id) {
            const created = await tx.productVariant.create({ data: { ...details, stock: stock ?? 0, productId } });
            if (created.stock > 0) {
              await tx.stockMovement.create({ data: { variantId: created.id, delta: created.stock, reason: 'RESTOCK', actorId: u.id } });
            }
          }
        }
      }
    });
    await this.audit.log(u.id, 'product.update', 'Product', productId, Object.keys(dto));
    return this.prisma.product.findUnique({ where: { id: productId }, include: { variants: true } });
  }

  @Delete('stores/:storeId/products/:productId')
  async archiveProduct(@CurrentUser() u: AuthUser, @Param('storeId') storeId: string, @Param('productId') productId: string) {
    await this.access.require(u, storeId, 'manageProducts');
    // Soft delete: products stay referenced by past orders.
    await this.prisma.product.updateMany({ where: { id: productId, storeId }, data: { isAvailable: false, isRemoved: true } });
    await this.audit.log(u.id, 'product.archive', 'Product', productId);
    return { ok: true };
  }

  @Post('stores/:storeId/variants/:variantId/stock')
  async adjustStock(@CurrentUser() u: AuthUser, @Param('storeId') storeId: string, @Param('variantId') variantId: string, @Body() dto: StockDto) {
    await this.access.require(u, storeId, 'manageInventory');
    return this.prisma.$transaction(async (tx) => {
      const res = await tx.productVariant.updateMany({
        where: { id: variantId, product: { storeId }, ...(dto.delta < 0 && { stock: { gte: -dto.delta } }) },
        data: { stock: { increment: dto.delta } },
      });
      if (res.count === 0) throw new BadRequestException('Stock não pode ficar negativo');
      await tx.stockMovement.create({
        data: { variantId, delta: dto.delta, reason: dto.delta > 0 ? 'RESTOCK' : 'MANUAL_ADJUSTMENT', actorId: u.id, note: dto.note },
      });
      return tx.productVariant.findUnique({ where: { id: variantId } });
    });
  }

  @Get('stores/:storeId/stock-movements') async movements(@CurrentUser() u: AuthUser, @Param('storeId') storeId: string) {
    await this.access.require(u, storeId, 'manageInventory');
    return this.prisma.stockMovement.findMany({
      where: { variant: { product: { storeId } } },
      include: { variant: { select: { name: true, product: { select: { name: true } } } } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  @Get('stores/:storeId/low-stock') async lowStock(@CurrentUser() u: AuthUser, @Param('storeId') storeId: string) {
    await this.access.require(u, storeId, 'manageInventory');
    const variants = await this.prisma.productVariant.findMany({
      where: { product: { storeId, isRemoved: false } },
      include: { product: { select: { id: true, name: true } } },
    });
    return variants.filter((v) => v.stock <= v.lowStockAt);
  }

  // ---------- Orders ----------

  @Get('stores/:storeId/orders')
  async storeOrders(@CurrentUser() u: AuthUser, @Param('storeId') storeId: string, @Query('status') status?: OrderStatus) {
    await this.access.require(u, storeId, 'manageOrders');
    return this.prisma.order.findMany({
      // Unpaid orders aren't the store's business yet.
      where: { storeId, status: status ?? { not: 'AWAITING_PAYMENT' } },
      select: merchantOrderSelect,
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
  }

  @Get('stores/:storeId/orders/:orderId') async storeOrder(@CurrentUser() u: AuthUser, @Param('storeId') storeId: string, @Param('orderId') orderId: string) {
    await this.access.require(u, storeId, 'manageOrders');
    const o = await this.prisma.order.findFirst({ where: { id: orderId, storeId }, select: merchantOrderSelect });
    if (!o) throw new NotFoundException('Encomenda não encontrada');
    return o;
  }

  @Post('stores/:storeId/orders/:orderId/transition')
  async transition(@CurrentUser() u: AuthUser, @Param('storeId') storeId: string, @Param('orderId') orderId: string, @Body() dto: TransitionDto) {
    await this.access.require(u, storeId, 'manageOrders');
    const o = await this.prisma.order.findFirst({ where: { id: orderId, storeId } });
    if (!o) throw new NotFoundException('Encomenda não encontrada');
    await this.orders.transition(orderId, dto.to, { type: 'STORE', userId: u.id }, { note: dto.note, code: dto.code });
    return this.prisma.order.findUnique({ where: { id: orderId }, select: merchantOrderSelect });
  }

  // ---------- Finance ----------

  @Get('stores/:storeId/finance')
  async finance(@CurrentUser() u: AuthUser, @Param('storeId') storeId: string, @Query('days') daysRaw?: string) {
    await this.access.require(u, storeId, 'viewFinance');
    const days = Math.min(Math.max(Number(daysRaw) || 30, 1), 366);
    const since = new Date(Date.now() - days * 86_400_000);
    const orders = await this.prisma.order.findMany({
      where: { storeId, createdAt: { gte: since }, status: { notIn: ['AWAITING_PAYMENT'] } },
      select: { number: true, status: true, total: true, subtotal: true, discount: true, commission: true, storeEarnings: true, createdAt: true, payments: { select: { method: true, status: true } } },
      orderBy: { createdAt: 'asc' },
    });
    const completed = orders.filter((o) => o.status === 'DELIVERED');
    const open = orders.filter((o) => !['DELIVERED', 'CANCELLED', 'REJECTED'].includes(o.status));
    const sum = (xs: typeof orders, k: 'total' | 'commission' | 'storeEarnings') => xs.reduce((s, o) => s + o[k], 0);
    const daily = new Map<string, { date: string; orders: number; sales: number; earnings: number }>();
    for (const o of completed) {
      const d = o.createdAt.toISOString().slice(0, 10);
      const row = daily.get(d) ?? { date: d, orders: 0, sales: 0, earnings: 0 };
      row.orders++; row.sales += o.total; row.earnings += o.storeEarnings;
      daily.set(d, row);
    }
    return {
      days,
      completedOrders: completed.length,
      cancelledOrders: orders.filter((o) => o.status === 'CANCELLED' || o.status === 'REJECTED').length,
      grossSales: sum(completed, 'total'),
      commission: sum(completed, 'commission'),
      finalizedEarnings: sum(completed, 'storeEarnings'),
      estimatedEarnings: sum(open, 'storeEarnings'),
      daily: [...daily.values()],
      orders,
    };
  }

  // ---------- Staff ----------

  @Get('stores/:storeId/staff') async staff(@CurrentUser() u: AuthUser, @Param('storeId') storeId: string) {
    await this.access.require(u, storeId, 'manageStaff');
    return this.prisma.storeMember.findMany({ where: { storeId }, include: { user: { select: { id: true, name: true, phone: true } } } });
  }

  /** Adds an existing EntreLaços account (by phone) to the store team. */
  @Post('stores/:storeId/staff') async addStaff(@CurrentUser() u: AuthUser, @Param('storeId') storeId: string, @Body() dto: StaffDto) {
    await this.access.require(u, storeId, 'manageStaff');
    const user = await this.prisma.user.findUnique({ where: { phone: normalisePhone(dto.phone) } });
    if (!user) throw new NotFoundException('Peça à pessoa para criar uma conta EntreLaços com este telefone primeiro');
    const m = await this.prisma.storeMember.upsert({
      where: { storeId_userId: { storeId, userId: user.id } },
      create: { storeId, userId: user.id, role: dto.role },
      update: { role: dto.role },
    });
    await this.audit.log(u.id, 'staff.upsert', 'Store', storeId, { userId: user.id, role: dto.role });
    return m;
  }

  @Delete('stores/:storeId/staff/:memberId') async removeStaff(@CurrentUser() u: AuthUser, @Param('storeId') storeId: string, @Param('memberId') memberId: string) {
    await this.access.require(u, storeId, 'manageStaff');
    const m = await this.prisma.storeMember.findFirst({ where: { id: memberId, storeId } });
    if (!m) throw new NotFoundException();
    if (m.role === 'OWNER' && (await this.prisma.storeMember.count({ where: { storeId, role: 'OWNER' } })) === 1) {
      throw new BadRequestException('A loja precisa de pelo menos um proprietário');
    }
    await this.prisma.storeMember.delete({ where: { id: memberId } });
    await this.audit.log(u.id, 'staff.remove', 'Store', storeId, { userId: m.userId });
    return { ok: true };
  }

  // ---------- Coupons ----------

  @Get('stores/:storeId/coupons') async coupons(@CurrentUser() u: AuthUser, @Param('storeId') storeId: string) {
    await this.access.require(u, storeId, 'manageProducts');
    return this.prisma.coupon.findMany({ where: { storeId } });
  }

  @Post('stores/:storeId/coupons') async createCoupon(@CurrentUser() u: AuthUser, @Param('storeId') storeId: string, @Body() dto: CouponDto) {
    await this.access.require(u, storeId, 'manageProducts');
    if (!dto.percentOff === !dto.amountOff) throw new BadRequestException('Indique percentagem ou valor, não ambos');
    return this.prisma.coupon.create({
      data: { ...dto, code: dto.code.trim().toUpperCase(), storeId, expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : undefined },
    });
  }
}

@Module({ imports: [OrdersModule], controllers: [MerchantController] })
export class MerchantModule {}
