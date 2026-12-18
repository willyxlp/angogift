import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Button, s } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { useCart } from '../../lib/cart';
import { useT } from '../../lib/i18n';
import { colors } from '../../lib/theme';

export default function CartScreen() {
  const { t, kz } = useT();
  const { cart, subtotal, setQty } = useCart();
  const { user } = useAuth();

  if (!cart?.lines.length)
    return (
      <View style={[s.screen, s.center]}>
        <Ionicons name="bag-handle-outline" size={48} color={colors.brand} />
        <Text style={[s.h2, { marginTop: 10 }]}>{t('emptyCart')}</Text>
        <Text style={[s.muted, { marginVertical: 8 }]}>{t('emptyCartHint')}</Text>
        <Button title={t('explore')} onPress={() => router.push('/')} />
      </View>
    );

  return (
    <View style={s.screen}>
      <ScrollView contentContainerStyle={s.pad}>
        <Text style={[s.muted, { marginBottom: 10 }]}>{t('from')} <Text style={{ fontWeight: '700', color: colors.ink }}>{cart.storeName}</Text></Text>
        {cart.lines.map((l) => (
          <View key={l.variantId + (l.personalization ?? '')} style={[s.card, s.row, { marginBottom: 10 }]}>
            <Image source={{ uri: l.image }} style={{ width: 64, height: 64, borderRadius: 10, backgroundColor: colors.line }} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: '600', color: colors.ink }}>{l.name}</Text>
              {l.variantName && <Text style={s.muted}>{l.variantName}</Text>}
              {l.personalization && <Text style={[s.muted, { fontStyle: 'italic' }]}>“{l.personalization}”</Text>}
              <Text style={{ fontWeight: '700', color: colors.brand }}>{kz(l.unitPrice * l.quantity)}</Text>
            </View>
            <View style={s.row}>
              <Pressable onPress={() => setQty(l.variantId, l.quantity - 1)} style={qtyBtn}><Text style={{ fontSize: 18 }}>−</Text></Pressable>
              <Text style={{ fontWeight: '700', minWidth: 18, textAlign: 'center' }}>{l.quantity}</Text>
              <Pressable onPress={() => setQty(l.variantId, Math.min(20, l.quantity + 1))} style={qtyBtn}><Text style={{ fontSize: 18 }}>+</Text></Pressable>
            </View>
          </View>
        ))}
      </ScrollView>
      <View style={{ padding: 16, borderTopWidth: 1, borderColor: colors.line, backgroundColor: '#fff' }}>
        <View style={[s.between, { marginBottom: 10 }]}><Text style={s.muted}>{t('subtotal')}</Text><Text style={{ fontWeight: '800', fontSize: 18 }}>{kz(subtotal)}</Text></View>
        <Button title={t('checkout')} onPress={() => router.push(user ? '/checkout' : '/login?next=/checkout')} />
      </View>
    </View>
  );
}

const qtyBtn = { width: 32, height: 32, borderRadius: 16, borderWidth: 1, borderColor: colors.line, alignItems: 'center' as const, justifyContent: 'center' as const };
