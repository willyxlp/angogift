import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { s, StateView } from '../../components/ui';
import { useApi } from '../../lib/hooks';
import { useT } from '../../lib/i18n';
import { colors } from '../../lib/theme';

/** Gifting entry point: shop by occasion or by gift category. */
export default function Gifts() {
  const { t, name } = useT();
  const occ = useApi<any[]>('/catalog/occasions');
  const cats = useApi<any[]>('/catalog/categories');
  return (
    <ScrollView style={s.screen} contentContainerStyle={s.pad}>
      <Text style={[s.h2, { marginBottom: 10 }]}>{t('occasions')}</Text>
      <StateView loading={occ.loading} error={occ.error} onRetry={occ.reload}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {occ.data?.map((o) => (
            <Pressable key={o.id} onPress={() => router.push(`/search?occasion=${o.slug}`)} style={[s.card, { width: '31%', alignItems: 'center', paddingVertical: 16 }]}>
              <Ionicons name="heart-outline" size={26} color={colors.brand} />
              <Text numberOfLines={2} style={{ textAlign: 'center', fontWeight: '600', marginTop: 6, fontSize: 13, color: colors.ink }}>{name(o)}</Text>
            </Pressable>
          ))}
        </View>
      </StateView>
      <Text style={[s.h2, { marginTop: 24, marginBottom: 10 }]}>{t('categories')}</Text>
      {cats.data?.filter((c) => c.isGift).map((c) => (
        <Pressable key={c.id} onPress={() => router.push(`/search?category=${c.slug}`)} style={[s.card, s.between, { marginBottom: 8 }]}>
          <Text style={{ fontWeight: '600', fontSize: 16, color: colors.ink }}>{name(c)}</Text>
          <Text style={{ color: colors.brand }}>›</Text>
        </Pressable>
      ))}
      <Text style={[s.h2, { marginTop: 24, marginBottom: 10 }]}>Marketplace</Text>
      {cats.data?.filter((c) => !c.isGift).map((c) => (
        <Pressable key={c.id} onPress={() => router.push(`/search?category=${c.slug}`)} style={[s.card, s.between, { marginBottom: 8 }]}>
          <Text style={{ fontWeight: '600', fontSize: 16, color: colors.ink }}>{name(c)}</Text>
          <Text style={{ color: colors.brand }}>›</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}
