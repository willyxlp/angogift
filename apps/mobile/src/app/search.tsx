import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { FlatList, ScrollView, Text, TextInput, View } from 'react-native';
import { Chip, ProductCard, s, StateView } from '../components/ui';
import { useApi } from '../lib/hooks';
import { useT } from '../lib/i18n';
import { useLocation } from '../lib/location';
import { colors } from '../lib/theme';

const PRICE_CAPS = [10000, 20000, 40000];

export default function Search() {
  const params = useLocalSearchParams<{ category?: string; occasion?: string; sort?: string }>();
  const { t, kz, name } = useT();
  const { municipality } = useLocation();
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState(params.category ?? '');
  const [occasion] = useState(params.occasion ?? '');
  const [sort, setSort] = useState(params.sort ?? 'relevance');
  const [maxPrice, setMaxPrice] = useState<number | null>(null);
  const [onlyMyArea, setOnlyMyArea] = useState(false);
  const cats = useApi<any[]>('/catalog/categories');
  const occs = useApi<any[]>('/catalog/occasions');

  const qs = new URLSearchParams({
    ...(query && { q: query }), ...(category && { category }), ...(occasion && { occasion }), sort,
    ...(maxPrice && { maxPrice: String(maxPrice) }), ...(onlyMyArea && { municipality }), pageSize: '40',
  }).toString();
  const res = useApi(`/catalog/products?${qs}`);
  const occ = occs.data?.find((o) => o.slug === occasion);

  return (
    <View style={s.screen}>
      <Stack.Screen options={{ title: occ ? `${occ.emoji} ${name(occ)}` : '' }} />
      <View style={[s.input, s.row, { marginHorizontal: 16 }]}>
        <Ionicons name="search" size={18} color={colors.muted} />
        <TextInput style={{ flex: 1, fontSize: 16 }} autoFocus={!category && !occasion} value={q} onChangeText={setQ}
          placeholder={t('searchPlaceholder')} returnKeyType="search" onSubmitEditing={() => setQuery(q.trim())} />
      </View>
      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, padding: 16, paddingBottom: 6 }}>
          {cats.data?.map((c) => <Chip key={c.id} label={name(c)} on={category === c.slug} onPress={() => setCategory(category === c.slug ? '' : c.slug)} />)}
        </ScrollView>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 16, paddingBottom: 10 }}>
          {([['relevance', t('relevance')], ['popular', t('popular')], ['price_asc', t('priceAsc')], ['price_desc', t('priceDesc')], ['fastest', t('fastest')]] as const).map(([v, l]) => (
            <Chip key={v} label={l} on={sort === v} onPress={() => setSort(v)} />
          ))}
          {PRICE_CAPS.map((p) => <Chip key={p} label={`${t('maxPrice')} ${kz(p)}`} on={maxPrice === p} onPress={() => setMaxPrice(maxPrice === p ? null : p)} />)}
          <Chip label={`📍 ${municipality}`} on={onlyMyArea} onPress={() => setOnlyMyArea(!onlyMyArea)} />
        </ScrollView>
      </View>
      <StateView loading={res.loading && !res.data} error={res.error} onRetry={res.reload} empty={res.data?.items.length === 0} emptyText={t('noResults')}>
        <FlatList
          data={res.data?.items ?? []}
          keyExtractor={(p) => p.id}
          numColumns={2}
          columnWrapperStyle={{ gap: 12, paddingHorizontal: 16 }}
          contentContainerStyle={{ gap: 18, paddingBottom: 30 }}
          ListHeaderComponent={res.data ? <Text style={[s.muted, { paddingHorizontal: 16 }]}>{res.data.total} {t('results')}</Text> : undefined}
          renderItem={({ item }) => <View style={{ flex: 1 }}><ProductCard p={item} width={170} /></View>}
        />
      </StateView>
    </View>
  );
}
