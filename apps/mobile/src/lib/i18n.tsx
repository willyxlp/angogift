import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import { formatKz, Locale, orderStatusLabel, paymentStatusLabel } from '@angogift/shared';

/** Portuguese first (Angola), English optional; add languages by adding a dictionary. */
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
  },
} as const;

export type Key = keyof (typeof dict)['pt'];

const I18nContext = createContext<{ locale: Locale; setLocale: (l: Locale) => void }>({ locale: 'pt', setLocale: () => {} });

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>('pt');
  useEffect(() => {
    AsyncStorage.getItem('ag_locale').then((l) => l === 'en' && setLocaleState('en'));
  }, []);
  const setLocale = (l: Locale) => {
    setLocaleState(l);
    AsyncStorage.setItem('ag_locale', l);
  };
  return <I18nContext.Provider value={{ locale, setLocale }}>{children}</I18nContext.Provider>;
}

export function useT() {
  const { locale, setLocale } = useContext(I18nContext);
  return {
    locale,
    setLocale,
    t: (k: Key) => dict[locale][k],
    kz: (n: number) => formatKz(n, locale),
    orderStatus: (s: string) => (orderStatusLabel[locale] as Record<string, string>)[s] ?? s,
    payStatus: (s: string) => (paymentStatusLabel[locale] as Record<string, string>)[s] ?? s,
    name: (x: { namePt: string; nameEn: string }) => (locale === 'pt' ? x.namePt : x.nameEn),
  };
}
