import { Controller, Get, Injectable, Module, NotFoundException, Param, Query } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { PrismaService } from '../prisma.service';
import { AuthUser, CurrentUser, Public } from '../common/auth';

class SearchDto {
  @IsOptional() @IsString() q?: string;
  @IsOptional() @IsString() ids?: string; // comma-separated, for "recently viewed"
  @IsOptional() @IsString() category?: string; // slug
  @IsOptional() @IsString() occasion?: string; // slug
  @IsOptional() @IsString() store?: string; // slug
  @IsOptional() @IsString() municipality?: string; // delivery area
  @IsOptional() @Type(() => Number) @IsInt() minPrice?: number;
  @IsOptional() @Type(() => Number) @IsInt() maxPrice?: number;
  @IsOptional() @IsIn(['relevance', 'popular', 'price_asc', 'price_desc', 'newest', 'fastest']) sort?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(50) pageSize?: number;
}

const productCard = {
  id: true, name: true, price: true, compareAtPrice: true, images: true, prepTimeMins: true, isAvailable: true,
  store: { select: { id: true, name: true, slug: true, municipality: true } },
  category: { select: { slug: true, namePt: true, nameEn: true } },
} satisfies Prisma.ProductSelect;

/** What anyone may see about a store: no phone (customers use the chat), tax number or commission. */
const publicStore = {
  id: true, slug: true, name: true, description: true, logoUrl: true, coverUrl: true, municipality: true,
  isFeatured: true, offersPickup: true, offersStoreDelivery: true, offersPlatformDelivery: true,
} satisfies Prisma.StoreSelect;

/** Only products from approved stores, not removed by admin, are ever public. */
const visible: Prisma.ProductWhereInput = { isRemoved: false, store: { status: 'APPROVED' } };

@Injectable()
export class CatalogService {
  constructor(private prisma: PrismaService) {}

  async home(municipality?: string) {
    const [banners, categories, occasions, popular, featuredStores, recommended] = await Promise.all([
      this.prisma.banner.findMany({ where: { isActive: true }, orderBy: { sortOrder: 'asc' } }),
      this.prisma.category.findMany({ orderBy: { sortOrder: 'asc' } }),
      this.upcomingOccasions(),
      this.prisma.product.findMany({ where: { ...visible, isAvailable: true }, orderBy: { popularity: 'desc' }, take: 10, select: productCard }),
      this.prisma.store.findMany({ where: { status: 'APPROVED', isFeatured: true }, take: 8, select: publicStore }),
      this.prisma.product.findMany({ where: { ...visible, isAvailable: true, isFeatured: true }, take: 10, select: productCard }),
    ]);
    const nearbyStores = municipality
      ? await this.prisma.store.findMany({
          where: {
            status: 'APPROVED',
            OR: [{ municipality }, { serviceZones: { some: { zone: { municipality } } } }],
          },
          take: 10,
          select: publicStore,
        })
      : [];
    return { banners, categories, occasions, popular, nearbyStores, recommended, featuredStores };
  }

  /** Occasions sorted so the next seasonal date comes first, then any-time ones. */
  async upcomingOccasions() {
    const all = await this.prisma.occasion.findMany();
    const now = new Date();
    const today = (now.getMonth() + 1) * 100 + now.getDate();
    const key = (o: { month: number | null; day: number | null }) => {
      if (!o.month || !o.day) return 10_000;
      const v = o.month * 100 + o.day;
      return v >= today ? v - today : v - today + 1300;
    };
    return all.sort((a, b) => key(a) - key(b));
  }

  async search(dto: SearchDto) {
    const page = dto.page ?? 1;
    const pageSize = dto.pageSize ?? 20;
    const where: Prisma.ProductWhereInput = {
      ...visible,
      ...(dto.ids && { id: { in: dto.ids.split(',').slice(0, 50) } }),
      ...(dto.q && {
        OR: [
          { name: { contains: dto.q, mode: 'insensitive' } },
          { description: { contains: dto.q, mode: 'insensitive' } },
          { store: { name: { contains: dto.q, mode: 'insensitive' } } },
        ],
      }),
      ...(dto.category && { category: { slug: dto.category } }),
      ...(dto.occasion && { occasions: { some: { occasion: { slug: dto.occasion } } } }),
      ...(dto.store && { store: { slug: dto.store, status: 'APPROVED' } }),
      ...(dto.municipality && {
        store: {
          status: 'APPROVED',
          OR: [{ municipality: dto.municipality }, { serviceZones: { some: { zone: { municipality: dto.municipality } } } }],
        },
      }),
      ...((dto.minPrice !== undefined || dto.maxPrice !== undefined) && {
        price: { gte: dto.minPrice, lte: dto.maxPrice },
      }),
    };
    const orderBy: Prisma.ProductOrderByWithRelationInput[] = {
      relevance: [{ isFeatured: 'desc' as const }, { popularity: 'desc' as const }],
      popular: [{ popularity: 'desc' as const }],
      price_asc: [{ price: 'asc' as const }],
      price_desc: [{ price: 'desc' as const }],
      newest: [{ createdAt: 'desc' as const }],
      fastest: [{ prepTimeMins: 'asc' as const }],
    }[dto.sort ?? 'relevance']!;
    const [items, total] = await Promise.all([
      this.prisma.product.findMany({
        where, orderBy: [{ isAvailable: 'desc' }, ...orderBy], skip: (page - 1) * pageSize, take: pageSize, select: productCard,
      }),
      this.prisma.product.count({ where }),
    ]);
    return { items, total, page, pageSize };
  }

  async product(id: string, user?: AuthUser) {
    const p = await this.prisma.product.findFirst({
      where: { id, ...visible },
      include: {
        variants: { select: { id: true, name: true, priceDelta: true, stock: true } },
        store: {
          select: {
            id: true, name: true, slug: true, municipality: true, logoUrl: true, giftWrapFee: true,
            offersPickup: true, offersStoreDelivery: true, offersPlatformDelivery: true,
          },
        },
        category: true,
        occasions: { select: { occasion: true } },
      },
    });
    if (!p) throw new NotFoundException('Produto não encontrado');
    const isFavorite = user
      ? !!(await this.prisma.favorite.findUnique({ where: { userId_productId: { userId: user.id, productId: id } } }))
      : false;
    // Don't leak exact stock numbers; just whether each variant can be ordered.
    const variants = p.variants.map(({ stock, ...v }) => ({ ...v, inStock: stock > 0 }));
    return { ...p, variants, occasions: p.occasions.map((o) => o.occasion), isFavorite };
  }

  async store(slug: string) {
    const store = await this.prisma.store.findFirst({
      where: { slug, status: 'APPROVED' },
      select: {
        id: true, slug: true, name: true, description: true, logoUrl: true, coverUrl: true,
        municipality: true, address: true, openingHours: true, policies: true, giftWrapFee: true,
        offersPickup: true, offersStoreDelivery: true, offersPlatformDelivery: true, minOrderValue: true,
        products: { where: { isRemoved: false }, select: productCard, orderBy: { popularity: 'desc' } },
      },
    });
    if (!store) throw new NotFoundException('Loja não encontrada');
    return store;
  }
}

@Public()
@Controller('catalog')
export class CatalogController {
  constructor(private catalog: CatalogService, private prisma: PrismaService) {}

  @Get('home') home(@Query('municipality') municipality?: string) { return this.catalog.home(municipality); }
  @Get('categories') categories() { return this.prisma.category.findMany({ orderBy: { sortOrder: 'asc' } }); }
  @Get('occasions') occasions() { return this.catalog.upcomingOccasions(); }
  @Get('zones') zones() { return this.prisma.deliveryZone.findMany({ where: { isActive: true }, orderBy: { municipality: 'asc' } }); }
  @Get('products') search(@Query() dto: SearchDto) { return this.catalog.search(dto); }
  @Get('products/:id') product(@Param('id') id: string, @CurrentUser() user?: AuthUser) { return this.catalog.product(id, user); }
  @Get('stores') stores() { return this.prisma.store.findMany({ where: { status: 'APPROVED' }, orderBy: [{ isFeatured: 'desc' }, { name: 'asc' }], select: publicStore }); }
  @Get('stores/:slug') store(@Param('slug') slug: string) { return this.catalog.store(slug); }
}

@Module({ controllers: [CatalogController], providers: [CatalogService], exports: [CatalogService] })
export class CatalogModule {}
