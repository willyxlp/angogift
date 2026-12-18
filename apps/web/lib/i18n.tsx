'use client';
import { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import { formatKz, Locale, orderStatusLabel, paymentStatusLabel } from '@angogift/shared';

/** Portuguese first (Angola), English optional. Shared wording with the mobile app. */
const dict = {
  pt: {
    home: 'Início', gifts: 'Presentes', cart: 'Carrinho', orders: 'Encomendas', account: 'Conta',
    deliverTo: 'Entregar em', searchPlaceholder: 'Flores, bolos, perfumes…', categories: 'Categorias',
    occasions: 'Ocasiões especiais', popular: 'Presentes populares', nearby: 'Lojas perto de si', recommended: 'Recomendados',
    featuredStores: 'Lojas em destaque', recentlyViewed: 'Vistos recentemente', seeAll: 'Ver tudo',
    addToCart: 'Adicionar ao carrinho', options: 'Opções', quantity: 'Quantidade', personalization: 'Personalização',
    personalizationHint: 'Nome ou mensagem a gravar/escrever', prepTime: 'Preparação', from: 'Vendido por',
    emptyCart: 'O seu carrinho está vazio', emptyCartHint: 'Encontre um presente especial para alguém.', explore: 'Explorar',
    checkout: 'Finalizar encomenda', subtotal: 'Subtotal', delivery: 'Entrega', discount: 'Desconto', giftWrap: 'Embrulho', total: 'Total',
    replaceCart: 'O carrinho tem produtos de outra loja. Substituir?', replace: 'Substituir', cancel: 'Cancelar',
    howToReceive: 'Como quer receber?', platformDelivery: 'Entrega EntreLaços', storeDelivery: 'Entrega pela loja', pickup: 'Levantar na loja',
    isGift: 'É um presente para outra pessoa', recipientName: 'Nome de quem recebe', recipientPhone: 'Telefone de quem recebe',
    giftMessage: 'Mensagem no cartão', hideSender: 'Não revelar quem enviou', addGiftWrap: 'Embrulho de presente',
    address: 'Morada', municipality: 'Município', street: 'Rua, casa, prédio', reference: 'Ponto de referência',
    when: 'Quando?', asap: 'O mais cedo possível', schedule: 'Agendar', notes: 'Notas para a loja', coupon: 'Código promocional', apply: 'Aplicar',
    payment: 'Pagamento', mcx: 'Multicaixa Express', mcxPhone: 'Telefone associado ao Multicaixa Express', cod: 'Numerário na entrega',
    placeOrder: 'Encomendar e pagar', login: 'Entrar', register: 'Criar conta', logout: 'Terminar sessão', phone: 'Telefone', password: 'Palavra-passe',
    name: 'Nome', noAccount: 'Ainda não tem conta?', haveAccount: 'Já tem conta?', loginToContinue: 'Entre para continuar',
    myOrders: 'As minhas encomendas', noOrders: 'Ainda não fez encomendas', orderNumber: 'Encomenda', deliveryCode: 'Código de entrega',
    deliveryCodeHint: 'Mostre este código ao estafeta (ou partilhe-o com quem recebe o presente).',
    waitingPayment: 'A aguardar pagamento', approveOnPhone: 'Já aprovei no telefone', payAgain: 'Tentar pagar novamente',
    cancelOrder: 'Cancelar encomenda', tracking: 'Acompanhamento', favorites: 'Favoritos', addresses: 'Moradas', importantDates: 'Datas importantes',
    language: 'Idioma', support: 'Apoio ao cliente', notifications: 'Notificações', results: 'resultados', noResults: 'Nada encontrado',
    sort: 'Ordenar', relevance: 'Relevância', priceAsc: 'Preço ↑', priceDesc: 'Preço ↓', fastest: 'Mais rápido', maxPrice: 'Até',
    retry: 'Tentar novamente', loading: 'A carregar…', error: 'Algo correu mal', save: 'Guardar', add: 'Adicionar', remove: 'Remover',
    label: 'Nome (ex.: Casa)', dateLabel: 'Ex.: Aniversário da mãe', month: 'Mês', day: 'Dia', outOfStock: 'Esgotado',
    sandboxApprove: '🧪 Simular aprovação (teste)', sandboxFail: '🧪 Simular recusa (teste)', orderPlaced: 'Encomenda criada',
    stores: 'Lojas', items: 'artigos', minutes: 'min', hours: 'h',
    // Web only
    search: 'Pesquisar', allStores: 'Todas as lojas', storePortal: 'Portal da loja', admin: 'Administração',
    sellWithUs: 'Venda na EntreLaços', sellPitch: 'Tem uma florista, pastelaria ou loja de presentes? Abra a sua loja online, receba pagamentos Multicaixa Express e entregas em Luanda.',
    applyStore: 'Registar a minha loja', storeName: 'Nome da loja', storeDescription: 'O que vende?', storePhone: 'Telefone da loja', nif: 'NIF (opcional)',
    applicationSent: 'Pedido enviado. A equipa EntreLaços vai rever a sua loja e entrar em contacto.', myStores: 'As minhas lojas',
    filters: 'Filtros', anyCategory: 'Todas as categorias', anyOccasion: 'Todas as ocasiões', minPrice: 'Desde', clear: 'Limpar',
    deliversIn: 'Entrega em', viewStore: 'Ver loja', products: 'Produtos', openingHours: 'Horário', policies: 'Políticas',
    continueShopping: 'Continuar a comprar', goToCheckout: 'Finalizar encomenda', placedOn: 'Feita em', profile: 'Perfil', email: 'Email (opcional)',
    passwordHint: 'Pelo menos 8 caracteres', markAllRead: 'Marcar tudo como lido', noFavorites: 'Ainda não guardou favoritos',
    noNotifications: 'Sem notificações', noAddresses: 'Ainda não guardou moradas', noDates: 'Guarde aniversários e datas especiais para não se esquecer de ninguém.',
    defaultAddress: 'Principal', recipient: 'Para', heroTitle: 'Presentes que criam laços', heroSub: 'Flores, bolos, cabazes e muito mais das melhores lojas locais. Pague com Multicaixa Express.',
    loginRequired: 'Entre na sua conta para finalizar a encomenda.', addedToCart: 'Adicionado ao carrinho', page: 'Página', previous: 'Anterior', next: 'Seguinte',
    minOrder: 'Encomenda mínima', footerNote: 'Marketplace de presentes e lojas locais em Angola.', disputeOrder: 'Reportar um problema', disputeNote: 'O que aconteceu?',
    mapSearch: 'Procurar rua, bairro ou local', mapMyLocation: 'Usar a minha localização', mapHint: 'Toque no mapa para marcar o local exato da entrega.',
    mapPinSet: 'Local marcado. Arraste o pino para ajustar.', mapLooking: 'A procurar a morada…', mapNoAddress: 'Local marcado. Escreva a rua à mão.',
    mapLocating: 'A obter a sua localização…', mapNoGps: 'Não foi possível obter a sua localização.', mapNothingFound: 'Nada encontrado. Tente outro nome ou toque no mapa.',
    mapPin: 'Local da entrega', openInMaps: 'Abrir no mapa', deliverySpot: 'Local no mapa', clearPin: 'Remover pino',
    messages: 'Mensagens', messageStore: 'Enviar mensagem à loja', contactStore: 'Falar com a loja', noMessages: 'Ainda não tem conversas. Pode falar com qualquer loja a partir da página dela.',
    writeMessage: 'Escreva a sua mensagem…', aboutOrder: 'Sobre a encomenda', you: 'Você', chatIntro: 'Pergunte à loja sobre produtos, personalização ou a sua encomenda. Respondemos aqui.',
    chatWith: 'Conversa com', noOrderRef: 'Sem encomenda', visitStore: 'Ver a loja', courierPortal: 'Portal do estafeta',
    send: 'Enviar', sandboxNote: 'Modo de teste: nenhum pagamento real é feito.', saved: 'Guardado', viewOrder: 'Ver encomenda', orderNow: 'Encomendar',
    // EntreLaços look
    heroKicker: 'Entrega no mesmo dia em Luanda', heroKickerTag: 'Novo', heroTitleA: 'Presentes que', heroTitleEm: 'criam laços',
    heroTrust1: 'Lojas locais verificadas', heroTrust2: 'Multicaixa Express', heroTrust3: 'Cartão com a sua mensagem',
    howTitle: 'Como funciona', step1T: 'Escolha com carinho', step1P: 'Flores, bolos, cabazes e mimos das melhores lojas de Luanda.',
    step2T: 'Junte a sua mensagem', step2P: 'Cartão escrito à mão, embrulho e, se quiser, uma surpresa anónima.',
    step3T: 'Nós entregamos', step3P: 'Um estafeta leva o presente a tempo. Acompanhe tudo em direto.',
    seeGift: 'Ver presente →', announce1: 'Entrega no mesmo dia em Luanda', announce2: 'Pague com Multicaixa Express ou na entrega',
    announce3: '10% na primeira encomenda com o código BEMVINDO', announce4: 'Presentes anónimos: nós guardamos o segredo',
    footerBigA: 'Cada presente é um', footerBigEm: 'laço que fica.', forStores: 'Para lojas', madeIn: 'Feito com carinho em Luanda, Angola',
    footerTag: 'Flores · Bolos · Cabazes · Mimos', loginArtA: 'Bem-vindo de volta aos', loginArtEm: 'pequenos gestos.',
    loginArtP: 'Entre para enviar presentes, acompanhar encomendas e falar com as lojas.', registerArtA: 'Comece hoje a criar', registerArtEm: 'laços.',
    registerArtP: 'Guarde moradas e datas importantes e surpreenda quem gosta em poucos toques.', welcome: 'Olá de novo', joinUs: 'Junte-se à EntreLaços',
    occasionsMarquee: 'Para todas as ocasiões',
  },
  en: {
    home: 'Home', gifts: 'Gifts', cart: 'Cart', orders: 'Orders', account: 'Account',
    deliverTo: 'Deliver to', searchPlaceholder: 'Flowers, cakes, perfume…', categories: 'Categories',
    occasions: 'Special occasions', popular: 'Popular gifts', nearby: 'Stores near you', recommended: 'Recommended',
    featuredStores: 'Featured stores', recentlyViewed: 'Recently viewed', seeAll: 'See all',
    addToCart: 'Add to cart', options: 'Options', quantity: 'Quantity', personalization: 'Personalisation',
    personalizationHint: 'Name or message to print/write', prepTime: 'Preparation', from: 'Sold by',
    emptyCart: 'Your cart is empty', emptyCartHint: 'Find a special gift for someone.', explore: 'Explore',
    checkout: 'Checkout', subtotal: 'Subtotal', delivery: 'Delivery', discount: 'Discount', giftWrap: 'Gift wrap', total: 'Total',
    replaceCart: 'Your cart has items from another store. Replace them?', replace: 'Replace', cancel: 'Cancel',
    howToReceive: 'How do you want it?', platformDelivery: 'EntreLaços delivery', storeDelivery: 'Store delivery', pickup: 'Pick up in store',
    isGift: "It's a gift for someone else", recipientName: "Recipient's name", recipientPhone: "Recipient's phone",
    giftMessage: 'Card message', hideSender: "Don't reveal the sender", addGiftWrap: 'Gift wrap',
    address: 'Address', municipality: 'Municipality', street: 'Street, house, building', reference: 'Landmark',
    when: 'When?', asap: 'As soon as possible', schedule: 'Schedule', notes: 'Notes for the store', coupon: 'Promo code', apply: 'Apply',
    payment: 'Payment', mcx: 'Multicaixa Express', mcxPhone: 'Phone linked to Multicaixa Express', cod: 'Cash on delivery',
    placeOrder: 'Order and pay', login: 'Log in', register: 'Create account', logout: 'Log out', phone: 'Phone', password: 'Password',
    name: 'Name', noAccount: "Don't have an account?", haveAccount: 'Already have an account?', loginToContinue: 'Log in to continue',
    myOrders: 'My orders', noOrders: 'No orders yet', orderNumber: 'Order', deliveryCode: 'Delivery code',
    deliveryCodeHint: 'Show this code to the courier (or share it with the gift recipient).',
    waitingPayment: 'Waiting for payment', approveOnPhone: "I've approved it on my phone", payAgain: 'Try paying again',
    cancelOrder: 'Cancel order', tracking: 'Tracking', favorites: 'Favourites', addresses: 'Addresses', importantDates: 'Important dates',
    language: 'Language', support: 'Customer support', notifications: 'Notifications', results: 'results', noResults: 'Nothing found',
    sort: 'Sort', relevance: 'Relevance', priceAsc: 'Price ↑', priceDesc: 'Price ↓', fastest: 'Fastest', maxPrice: 'Up to',
    retry: 'Try again', loading: 'Loading…', error: 'Something went wrong', save: 'Save', add: 'Add', remove: 'Remove',
    label: 'Label (e.g. Home)', dateLabel: "E.g. Mum's birthday", month: 'Month', day: 'Day', outOfStock: 'Out of stock',
    sandboxApprove: '🧪 Simulate approval (test)', sandboxFail: '🧪 Simulate decline (test)', orderPlaced: 'Order placed',
    stores: 'Stores', items: 'items', minutes: 'min', hours: 'h',
    // Web only
    search: 'Search', allStores: 'All stores', storePortal: 'Store portal', admin: 'Admin',
    sellWithUs: 'Sell on EntreLaços', sellPitch: 'Run a florist, bakery or gift shop? Open your online store, take Multicaixa Express payments and deliver across Luanda.',
    applyStore: 'Register my store', storeName: 'Store name', storeDescription: 'What do you sell?', storePhone: 'Store phone', nif: 'Tax number (NIF, optional)',
    applicationSent: 'Application sent. The EntreLaços team will review your store and get in touch.', myStores: 'My stores',
    filters: 'Filters', anyCategory: 'All categories', anyOccasion: 'All occasions', minPrice: 'From', clear: 'Clear',
    deliversIn: 'Delivers to', viewStore: 'View store', products: 'Products', openingHours: 'Opening hours', policies: 'Policies',
    continueShopping: 'Continue shopping', goToCheckout: 'Checkout', placedOn: 'Placed on', profile: 'Profile', email: 'Email (optional)',
    passwordHint: 'At least 8 characters', markAllRead: 'Mark all as read', noFavorites: 'No favourites yet',
    noNotifications: 'No notifications', noAddresses: 'No saved addresses yet', noDates: "Save birthdays and special dates so you never forget anyone.",
    defaultAddress: 'Default', recipient: 'To', heroTitle: 'Gifts that tie people together', heroSub: 'Flowers, cakes, hampers and more from the best local stores. Pay with Multicaixa Express.',
    loginRequired: 'Log in to place your order.', addedToCart: 'Added to cart', page: 'Page', previous: 'Previous', next: 'Next',
    minOrder: 'Minimum order', footerNote: 'Gifts and local stores marketplace for Angola.', disputeOrder: 'Report a problem', disputeNote: 'What happened?',
    mapSearch: 'Search street, neighbourhood or place', mapMyLocation: 'Use my location', mapHint: 'Tap the map to mark the exact delivery spot.',
    mapPinSet: 'Spot marked. Drag the pin to adjust.', mapLooking: 'Looking up the address…', mapNoAddress: 'Spot marked. Type the street yourself.',
    mapLocating: 'Getting your location…', mapNoGps: "Couldn't get your location.", mapNothingFound: 'Nothing found. Try another name or tap the map.',
    mapPin: 'Delivery spot', openInMaps: 'Open in maps', deliverySpot: 'Spot on the map', clearPin: 'Remove pin',
    messages: 'Messages', messageStore: 'Message the store', contactStore: 'Contact the store', noMessages: "No conversations yet. You can message any store from its page.",
    writeMessage: 'Write your message…', aboutOrder: 'About order', you: 'You', chatIntro: 'Ask the store about products, personalisation or your order. They reply here.',
    chatWith: 'Chat with', noOrderRef: 'No order', visitStore: 'Visit the store', courierPortal: 'Courier portal',
    send: 'Send', sandboxNote: 'Test mode: no real payment is made.', saved: 'Saved', viewOrder: 'View order', orderNow: 'Order',
    // EntreLaços look
    heroKicker: 'Same-day delivery in Luanda', heroKickerTag: 'New', heroTitleA: 'Gifts that', heroTitleEm: 'tie people together',
    heroTrust1: 'Verified local stores', heroTrust2: 'Multicaixa Express', heroTrust3: 'A card with your message',
    howTitle: 'How it works', step1T: 'Pick with care', step1P: 'Flowers, cakes, hampers and treats from the best stores in Luanda.',
    step2T: 'Add your message', step2P: 'A handwritten card, gift wrap and, if you like, an anonymous surprise.',
    step3T: 'We deliver', step3P: 'A courier brings the gift on time. Follow it live.',
    seeGift: 'See gift →', announce1: 'Same-day delivery in Luanda', announce2: 'Pay with Multicaixa Express or on delivery',
    announce3: '10% off your first order with code BEMVINDO', announce4: 'Anonymous gifts: we keep the secret',
    footerBigA: 'Every gift is a', footerBigEm: 'bond that lasts.', forStores: 'For stores', madeIn: 'Made with love in Luanda, Angola',
    footerTag: 'Flowers · Cakes · Hampers · Treats', loginArtA: 'Welcome back to the', loginArtEm: 'little gestures.',
    loginArtP: 'Log in to send gifts, follow your orders and chat with stores.', registerArtA: 'Start tying', registerArtEm: 'bonds today.',
    registerArtP: 'Save addresses and important dates, and surprise the people you love in a few taps.', welcome: 'Welcome back', joinUs: 'Join EntreLaços',
    occasionsMarquee: 'For every occasion',
  },
} as const;

export type Key = keyof (typeof dict)['pt'];

const I18nContext = createContext<{ locale: Locale; setLocale: (l: Locale) => void }>({ locale: 'pt', setLocale: () => {} });

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>('pt');
  useEffect(() => { if (localStorage.getItem('ag_locale') === 'en') setLocaleState('en'); }, []);
  useEffect(() => { document.documentElement.lang = locale === 'pt' ? 'pt-AO' : 'en'; }, [locale]);
  const setLocale = (l: Locale) => { setLocaleState(l); localStorage.setItem('ag_locale', l); };
  return <I18nContext.Provider value={{ locale, setLocale }}>{children}</I18nContext.Provider>;
}

export function useT() {
  const { locale, setLocale } = useContext(I18nContext);
  return {
    locale,
    setLocale,
    t: (k: Key) => dict[locale][k],
    kz: (n: number | null | undefined) => formatKz(n ?? 0, locale),
    orderStatus: (s: string) => (orderStatusLabel[locale] as Record<string, string>)[s] ?? s,
    payStatus: (s: string) => (paymentStatusLabel[locale] as Record<string, string>)[s] ?? s,
    name: (x: { namePt: string; nameEn: string }) => (locale === 'pt' ? x.namePt : x.nameEn),
    date: (d: string | Date) => new Date(d).toLocaleString(locale === 'pt' ? 'pt-PT' : 'en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Luanda' }),
  };
}
