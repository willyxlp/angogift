/**
 * Demo data for Luanda. Safe to re-run: it wipes and recreates everything.
 * All demo accounts use the password "angogift123".
 */
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();
const img = (seed: string) => `https://picsum.photos/seed/${seed}/800/800`;

const ZONES: [string, number, number][] = [
  ['Ingombota', 1500, 60], ['Maianga', 1500, 60], ['Rangel', 1500, 70], ['Sambizanga', 1800, 70],
  ['Talatona', 2000, 75], ['Belas', 2500, 90], ['Kilamba Kiaxi', 2500, 90], ['Camama', 2500, 90],
  ['Viana', 3000, 110], ['Cazenga', 2500, 100], ['Cacuaco', 3500, 120], ['Kilamba', 3000, 100],
];

const CATEGORIES = [
  ['flores', 'Flores e ramos', 'Flowers & bouquets', 'flower', true],
  ['bolos', 'Bolos e pastelaria', 'Cakes & baked goods', 'cake', true],
  ['chocolates', 'Chocolates e doces', 'Chocolates & sweets', 'candy', true],
  ['perfumes', 'Perfumes e beleza', 'Perfume & beauty', 'sparkles', true],
  ['personalizados', 'Presentes personalizados', 'Personalised gifts', 'pen', true],
  ['cabazes', 'Cabazes', 'Gift baskets', 'basket', true],
  ['moda', 'Moda e acessórios', 'Fashion & accessories', 'shirt', false],
  ['electronica', 'Electrónica', 'Electronics', 'phone', false],
  ['casa', 'Casa e decoração', 'Home & decor', 'home', false],
] as const;

const OCCASIONS: [string, string, string, string, number | null, number | null][] = [
  ['dia-dos-namorados', 'Dia dos Namorados', "Valentine's Day", '❤️', 2, 14],
  ['dia-da-mulher', 'Dia da Mulher Angolana', "Angolan Women's Day", '🌺', 3, 2],
  ['dia-da-mae', 'Dia da Mãe', "Mother's Day", '💐', 5, 3],
  ['dia-do-pai', 'Dia do Pai', "Father's Day", '👔', 3, 19],
  ['natal', 'Natal', 'Christmas', '🎄', 12, 25],
  ['aniversario', 'Aniversário', 'Birthday', '🎂', null, null],
  ['casamento', 'Casamento', 'Wedding', '💍', null, null],
  ['formatura', 'Formatura', 'Graduation', '🎓', null, null],
  ['melhoras', 'Melhoras', 'Get well', '🌻', null, null],
  ['parabens', 'Parabéns', 'Congratulations', '🎉', null, null],
  ['so-porque-sim', 'Só porque sim', 'Just because', '✨', null, null],
];

type P = { name: string; desc: string; cat: string; price: number; compareAt?: number; occ: string[]; variants?: [string, number, number][]; personal?: boolean; prep?: number; featured?: boolean };

const STORES: {
  slug: string; name: string; desc: string; municipality: string; address: string; owner: [string, string];
  cats: string[]; zones: string[]; giftWrap?: number; storeDelivery?: number; featured?: boolean; products: P[];
}[] = [
  {
    slug: 'flores-da-ilha', name: 'Flores da Ilha', municipality: 'Ingombota', address: 'Rua Major Kanhangulo 45, Ingombota',
    desc: 'Florista no coração de Luanda. Ramos frescos todos os dias, entregues com carinho.',
    owner: ['Teresa Mendes', '+244923000101'], cats: ['flores'], zones: ['Ingombota', 'Maianga', 'Talatona', 'Rangel', 'Belas'],
    giftWrap: 1500, featured: true,
    products: [
      { name: 'Ramo de 12 rosas vermelhas', desc: 'Doze rosas vermelhas frescas com verdes e papel kraft.', cat: 'flores', price: 25000, occ: ['dia-dos-namorados', 'aniversario', 'so-porque-sim'], variants: [['12 rosas', 0, 15], ['24 rosas', 20000, 6]], featured: true },
      { name: 'Bouquet tropical', desc: 'Antúrios, helicónias e folhagem tropical.', cat: 'flores', price: 32000, occ: ['dia-da-mae', 'parabens'], variants: [['Padrão', 0, 8]] },
      { name: 'Arranjo de girassóis', desc: 'Girassóis em vaso de cerâmica. Alegria garantida.', cat: 'flores', price: 18500, occ: ['melhoras', 'so-porque-sim'], variants: [['Padrão', 0, 10]] },
      { name: 'Caixa de rosas com bombons', desc: 'Caixa redonda com rosas e 9 bombons sortidos.', cat: 'flores', price: 38000, compareAt: 42000, occ: ['dia-dos-namorados', 'casamento'], variants: [['Rosas vermelhas', 0, 5], ['Rosas cor-de-rosa', 0, 4]], featured: true },
    ],
  },
  {
    slug: 'pastelaria-kianda', name: 'Pastelaria Kianda', municipality: 'Talatona', address: 'Via S8, Condomínio Belas Business Park, Talatona',
    desc: 'Bolos de aniversário, bolos de casamento e doces finos feitos por encomenda.',
    owner: ['Joana Kiala', '+244923000102'], cats: ['bolos', 'chocolates'], zones: ['Talatona', 'Belas', 'Kilamba', 'Camama', 'Maianga', 'Ingombota'],
    storeDelivery: 2000, featured: true,
    products: [
      { name: 'Bolo de chocolate com ganache', desc: 'Pão-de-ló de chocolate, recheio e cobertura de ganache.', cat: 'bolos', price: 22000, occ: ['aniversario', 'parabens'], variants: [['1 kg', 0, 6], ['2 kg', 18000, 3]], personal: true, prep: 240, featured: true },
      { name: 'Bolo red velvet', desc: 'Clássico red velvet com creme de queijo.', cat: 'bolos', price: 26000, occ: ['aniversario', 'dia-dos-namorados'], variants: [['1 kg', 0, 4]], personal: true, prep: 240 },
      { name: 'Caixa de 12 cupcakes', desc: 'Cupcakes decorados, sabores sortidos.', cat: 'bolos', price: 15000, occ: ['aniversario', 'formatura', 'so-porque-sim'], variants: [['Sortido', 0, 10], ['Chocolate', 0, 6]], prep: 120 },
      { name: 'Trufas artesanais (16 un.)', desc: 'Trufas de chocolate negro, leite e maracujá.', cat: 'chocolates', price: 12500, occ: ['dia-dos-namorados', 'so-porque-sim', 'natal'], variants: [['Padrão', 0, 20]] },
    ],
  },
  {
    slug: 'cabazes-kilamba', name: 'Cabazes do Kilamba', municipality: 'Kilamba', address: 'Bloco Q, Edifício 12, Cidade do Kilamba',
    desc: 'Cabazes e presentes corporativos montados à sua medida.',
    owner: ['Paulo Ndala', '+244923000103'], cats: ['cabazes', 'personalizados'], zones: ['Kilamba', 'Kilamba Kiaxi', 'Camama', 'Talatona', 'Viana'],
    giftWrap: 1000,
    products: [
      { name: 'Cabaz pequeno-almoço surpresa', desc: 'Croissants, sumo natural, fruta, iogurtes e flores.', cat: 'cabazes', price: 28000, occ: ['aniversario', 'dia-da-mae', 'so-porque-sim'], variants: [['Para 1', 0, 8], ['Para 2', 12000, 5]], prep: 180, featured: true },
      { name: 'Cabaz de Natal premium', desc: 'Vinho, bacalhau, bolo-rei, frutos secos e chocolates.', cat: 'cabazes', price: 65000, occ: ['natal'], variants: [['Padrão', 0, 12]], prep: 120 },
      { name: 'Caneca personalizada com foto', desc: 'Caneca de cerâmica com foto e mensagem à escolha.', cat: 'personalizados', price: 7500, occ: ['aniversario', 'dia-do-pai', 'dia-da-mae'], variants: [['Branca', 0, 30], ['Mágica', 2500, 15]], personal: true, prep: 1440 },
    ],
  },
  {
    slug: 'essencia-perfumaria', name: 'Essência Perfumaria', municipality: 'Maianga', address: 'Av. Comandante Valódia 120, Maianga',
    desc: 'Perfumes originais e kits de beleza para ele e para ela.',
    owner: ['Edna Sebastião', '+244923000104'], cats: ['perfumes'], zones: ['Maianga', 'Ingombota', 'Rangel', 'Talatona', 'Sambizanga'],
    giftWrap: 1000,
    products: [
      { name: 'Kit de beleza "Mimo"', desc: 'Creme corporal, sabonete artesanal, vela perfumada.', cat: 'perfumes', price: 19000, occ: ['dia-da-mae', 'dia-da-mulher', 'aniversario'], variants: [['Baunilha', 0, 10], ['Coco', 0, 7]] },
      { name: 'Eau de parfum floral 50 ml', desc: 'Fragrância floral feminina, notas de jasmim.', cat: 'perfumes', price: 42000, occ: ['dia-dos-namorados', 'dia-da-mae'], variants: [['50 ml', 0, 6]] },
      { name: 'Eau de toilette amadeirado 100 ml', desc: 'Fragrância masculina com notas de cedro.', cat: 'perfumes', price: 47000, occ: ['dia-do-pai', 'aniversario'], variants: [['100 ml', 0, 5]] },
    ],
  },
  {
    slug: 'loja-banga', name: 'Banga Moda', municipality: 'Talatona', address: 'Shopping Fortaleza, Loja 23, Talatona',
    desc: 'Moda africana contemporânea em tecidos de samakaka e wax.',
    owner: ['Hélder Cassoma', '+244923000105'], cats: ['moda'], zones: ['Talatona', 'Belas', 'Maianga', 'Ingombota'],
    storeDelivery: 1500,
    products: [
      { name: 'Lenço de samakaka', desc: 'Lenço em tecido tradicional angolano.', cat: 'moda', price: 8000, occ: ['dia-da-mae', 'dia-da-mulher'], variants: [['Vermelho', 0, 12], ['Azul', 0, 9]] },
      { name: 'Camisa wax masculina', desc: 'Camisa de algodão com padrão wax.', cat: 'moda', price: 21000, occ: ['dia-do-pai', 'aniversario'], variants: [['M', 0, 4], ['L', 0, 5], ['XL', 0, 2]] },
    ],
  },
  {
    // Pending application, to demo admin approval.
    slug: 'chocolataria-mussulo', name: 'Chocolataria Mussulo', municipality: 'Belas', address: 'Rua do Mussulo 8, Belas',
    desc: 'Chocolates artesanais com cacau de São Tomé.', owner: ['Rita Lukamba', '+244923000106'], cats: ['chocolates'], zones: [], products: [],
  },
];

async function main() {
  console.log('Clearing…');
  await prisma.$transaction([
    prisma.message.deleteMany(), prisma.conversation.deleteMany(),
    prisma.paymentWebhookEvent.deleteMany(), prisma.payment.deleteMany(), prisma.delivery.deleteMany(),
    prisma.orderEvent.deleteMany(), prisma.orderItem.deleteMany(), prisma.order.deleteMany(),
    prisma.stockMovement.deleteMany(), prisma.favorite.deleteMany(), prisma.productOccasion.deleteMany(),
    prisma.productVariant.deleteMany(), prisma.product.deleteMany(), prisma.storeZone.deleteMany(),
    prisma.storeCategory.deleteMany(), prisma.storeMember.deleteMany(), prisma.coupon.deleteMany(),
    prisma.store.deleteMany(), prisma.deliveryZone.deleteMany(), prisma.occasion.deleteMany(),
    prisma.category.deleteMany(), prisma.banner.deleteMany(), prisma.notification.deleteMany(),
    prisma.importantDate.deleteMany(), prisma.address.deleteMany(), prisma.courierProfile.deleteMany(),
    prisma.auditLog.deleteMany(), prisma.user.deleteMany(),
  ]);

  const passwordHash = await bcrypt.hash('angogift123', 10);
  const user = (name: string, phone: string, role: 'CUSTOMER' | 'COURIER' | 'ADMIN' = 'CUSTOMER') =>
    prisma.user.create({ data: { name, phone, role, passwordHash } });

  await user('Admin EntreLaços', '+244900000001', 'ADMIN');
  const customer = await user('Ana Domingos', '+244923000001');
  await prisma.address.create({
    data: { userId: customer.id, label: 'Casa', municipality: 'Talatona', neighbourhood: 'Condomínio Jardim de Rosas', street: 'Rua 12, Casa 34', reference: 'Perto da escola Elizângela Filomena', isDefault: true },
  });
  await prisma.importantDate.create({ data: { userId: customer.id, label: 'Aniversário da mãe', month: 5, day: 18, recipientName: 'Maria Domingos' } });
  for (const [name, phone, vehicle] of [['Mateus Kiluange', '+244923000201', 'mota'], ['Domingos Lopes', '+244923000202', 'carro']]) {
    const c = await user(name, phone, 'COURIER');
    await prisma.courierProfile.create({ data: { userId: c.id, vehicle, isVerified: true, isOnline: true } });
  }

  const zones = await Promise.all(ZONES.map(([municipality, fee, etaMins]) => prisma.deliveryZone.create({ data: { municipality, fee, etaMins } })));
  const cats = await Promise.all(
    CATEGORIES.map(([slug, namePt, nameEn, icon, isGift], i) => prisma.category.create({ data: { slug, namePt, nameEn, icon, isGift, sortOrder: i } })),
  );
  const occs = await Promise.all(OCCASIONS.map(([slug, namePt, nameEn, emoji, month, day]) => prisma.occasion.create({ data: { slug, namePt, nameEn, emoji, month, day } })));

  for (const s of STORES) {
    const owner = await user(s.owner[0], s.owner[1]);
    const store = await prisma.store.create({
      data: {
        slug: s.slug, name: s.name, description: s.desc, municipality: s.municipality, address: s.address, phone: s.owner[1],
        status: s.products.length ? 'APPROVED' : 'PENDING',
        logoUrl: img(`${s.slug}-logo`), coverUrl: img(`${s.slug}-cover`),
        giftWrapFee: s.giftWrap ?? null, offersStoreDelivery: !!s.storeDelivery, storeDeliveryFee: s.storeDelivery ?? 0,
        offersPlatformDelivery: s.zones.length > 0, isFeatured: !!s.featured,
        openingHours: { mon: ['08:00', '19:00'], tue: ['08:00', '19:00'], wed: ['08:00', '19:00'], thu: ['08:00', '19:00'], fri: ['08:00', '19:00'], sat: ['09:00', '17:00'], sun: null },
        members: { create: { userId: owner.id, role: 'OWNER' } },
        categories: { create: s.cats.map((slug) => ({ categoryId: cats.find((c) => c.slug === slug)!.id })) },
        serviceZones: { create: s.zones.map((m) => ({ zoneId: zones.find((z) => z.municipality === m)!.id })) },
      },
    });
    for (const [i, p] of s.products.entries()) {
      await prisma.product.create({
        data: {
          storeId: store.id, name: p.name, description: p.desc, price: p.price, compareAtPrice: p.compareAt,
          categoryId: cats.find((c) => c.slug === p.cat)!.id, isPersonalizable: !!p.personal, prepTimeMins: p.prep ?? 60,
          isFeatured: !!p.featured, popularity: 50 - i * 5,
          images: [img(`${s.slug}-${i}-a`), img(`${s.slug}-${i}-b`)],
          variants: { create: (p.variants ?? [['Padrão', 0, 10]]).map(([name, priceDelta, stock]) => ({ name, priceDelta, stock })) },
          occasions: { create: p.occ.map((slug) => ({ occasionId: occs.find((o) => o.slug === slug)!.id })) },
        },
      });
    }
  }

  // A store employee and a finance user, to demo roles.
  const kianda = await prisma.store.findUniqueOrThrow({ where: { slug: 'pastelaria-kianda' } });
  const emp = await user('Carlos Tchissola', '+244923000110');
  const fin = await user('Luísa Neto', '+244923000111');
  await prisma.storeMember.createMany({ data: [{ storeId: kianda.id, userId: emp.id, role: 'EMPLOYEE' }, { storeId: kianda.id, userId: fin.id, role: 'FINANCE' }] });

  await prisma.coupon.create({ data: { code: 'BEMVINDO', percentOff: 10, minSubtotal: 10000 } });
  await prisma.banner.createMany({
    data: [
      { title: 'Natal com carinho', subtitle: 'Cabazes e doces entregues em Luanda', imageUrl: img('banner-natal'), link: 'occasion:natal', sortOrder: 0 },
      { title: '10% na primeira encomenda', subtitle: 'Use o código BEMVINDO', imageUrl: img('banner-bemvindo'), sortOrder: 1 },
      { title: 'Flores frescas hoje', subtitle: 'Entrega no próprio dia', imageUrl: img('banner-flores'), link: 'category:flores', sortOrder: 2 },
    ],
  });
  console.log('Seeded. Demo password for every account: angogift123');
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
