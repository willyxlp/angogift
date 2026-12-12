import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Dimensions, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { Button, Chip, Field, s, StateView } from '../../components/ui';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { CartLine, useCart } from '../../lib/cart';
import { useApi } from '../../lib/hooks';
import { useT } from '../../lib/i18n';
import { rememberViewed } from '../../lib/location';
import { colors } from '../../lib/theme';

const W = Math.min(Dimensions.get('window').width, 600);

export default function Product() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, kz, name } = useT();
  const { user } = useAuth();
  const cart = useCart();
  const p = useApi(`/catalog/products/${id}`);
  const [variantId, setVariantId] = useState<string | null>(null);
  const [qty, setQty] = useState(1);
  const [personalization, setPersonalization] = useState('');
  const [fav, setFav] = useState(false);

  useEffect(() => {
    if (!p.data) return;
    rememberViewed(p.data.id);
    setFav(p.data.isFavorite);
    setVariantId(p.data.variants.find((v: any) => v.inStock)?.id ?? null);
  }, [p.data]);

  const product = p.data;
  const variant = product?.variants.find((v: any) => v.id === variantId);
  const unit = product ? product.price + (variant?.priceDelta ?? 0) : 0;

  function addToCart() {
    if (!product || !variant) return;
    const line: CartLine = {
      productId: product.id, variantId: variant.id, name: product.name, variantName: product.variants.length > 1 ? variant.name : undefined,
      image: product.images[0], unitPrice: unit, quantity: qty, personalization: personalization.trim() || undefined,
    };
    const store = { id: product.store.id, name: product.store.name };
    if (cart.add(store, line) === 'other-store') {
      const replace = () => { cart.replaceWith(store, line); router.push('/cart'); };
      if (Platform.OS === 'web') { if (confirm(t('replaceCart'))) replace(); return; }
      Alert.alert(t('cart'), t('replaceCart'), [{ text: t('cancel'), style: 'cancel' }, { text: t('replace'), onPress: replace }]);
      return;
    }
    router.push('/cart');
  }

  async function toggleFav() {
    if (!user) return router.push('/login');
    setFav(!fav);
    await api(`/me/favorites/${id}`, { method: fav ? 'DELETE' : 'PUT' }).catch(() => setFav(fav));
  }

  return (
    <View style={s.screen}>
      <Stack.Screen options={{ title: '', headerRight: () => <Pressable onPress={toggleFav}><Ionicons name={fav ? 'heart' : 'heart-outline'} size={24} color={colors.brand} /></Pressable> }} />
      <StateView loading={p.loading} error={p.error} onRetry={p.reload}>
        {product && (
          <>
            <ScrollView contentContainerStyle={{ paddingBottom: 30 }}>
              <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false}>
                {product.images.map((uri: string) => <Image key={uri} source={{ uri }} style={{ width: W, height: W, backgroundColor: colors.line }} contentFit="cover" transition={150} />)}
              </ScrollView>
              <View style={s.pad}>
                <Text style={s.h1}>{product.name}</Text>
                <View style={[s.row, { marginTop: 6 }]}>
                  <Text style={{ fontSize: 22, fontWeight: '800', color: colors.brand }}>{kz(unit)}</Text>
                  {product.compareAtPrice && <Text style={[s.muted, { textDecorationLine: 'line-through' }]}>{kz(product.compareAtPrice)}</Text>}
                </View>
                <Pressable onPress={() => router.push(`/store/${product.store.slug}`)} style={[s.row, { marginTop: 10 }]}>
                  <Ionicons name="storefront-outline" size={18} color={colors.muted} />
                  <Text style={s.muted}>{t('from')} <Text style={{ color: colors.brand, fontWeight: '600' }}>{product.store.name}</Text> · {product.store.municipality}</Text>
                </Pressable>
                <View style={[s.row, { marginTop: 6 }]}>
                  <Ionicons name="time-outline" size={18} color={colors.muted} />
                  <Text style={s.muted}>{t('prepTime')}: {product.prepTimeMins >= 120 ? `${Math.round(product.prepTimeMins / 60)} ${t('hours')}` : `${product.prepTimeMins} ${t('minutes')}`}</Text>
                </View>
                <Text style={{ marginTop: 14, fontSize: 15, lineHeight: 22, color: colors.ink }}>{product.description}</Text>
                {product.occasions.length > 0 && (
                  <View style={[s.row, { flexWrap: 'wrap', marginTop: 12 }]}>
                    {product.occasions.map((o: any) => <Chip key={o.id} label={`${o.emoji} ${name(o)}`} onPress={() => router.push(`/search?occasion=${o.slug}`)} />)}
                  </View>
                )}
                {product.variants.length > 1 && (
                  <>
                    <Text style={[s.label, { marginTop: 18 }]}>{t('options')}</Text>
                    <View style={[s.row, { flexWrap: 'wrap' }]}>
                      {product.variants.map((v: any) => (
                        <Chip key={v.id} on={v.id === variantId} onPress={() => v.inStock && setVariantId(v.id)}
                          label={`${v.name}${v.priceDelta ? ` (+${kz(v.priceDelta)})` : ''}${v.inStock ? '' : ` · ${t('outOfStock')}`}`} />
                      ))}
                    </View>
                  </>
                )}
                {product.isPersonalizable && (
                  <View style={{ marginTop: 18 }}>
                    <Field label={t('personalization')} placeholder={t('personalizationHint')} value={personalization} onChangeText={setPersonalization} maxLength={200} />
                  </View>
                )}
                <Text style={[s.label, { marginTop: 18 }]}>{t('quantity')}</Text>
                <View style={s.row}>
                  <Chip label="−" onPress={() => setQty(Math.max(1, qty - 1))} />
                  <Text style={{ fontSize: 18, fontWeight: '700', minWidth: 24, textAlign: 'center' }}>{qty}</Text>
                  <Chip label="+" onPress={() => setQty(Math.min(20, qty + 1))} />
                </View>
              </View>
            </ScrollView>
            <View style={{ padding: 16, borderTopWidth: 1, borderColor: colors.line, backgroundColor: '#fff' }}>
              <Button title={variant ? `${t('addToCart')} · ${kz(unit * qty)}` : t('outOfStock')} disabled={!variant || !product.isAvailable} onPress={addToCart} />
            </View>
          </>
        )}
      </StateView>
    </View>
  );
}
