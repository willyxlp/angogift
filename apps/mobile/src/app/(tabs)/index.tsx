import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Modal, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ProductCard, ProductCardData, s, SectionHeader, StateView } from '../../components/ui';
import { api } from '../../lib/api';
import { useApi } from '../../lib/hooks';
import { useT } from '../../lib/i18n';
import { recentlyViewed, useLocation } from '../../lib/location';
import { colors, radius } from '../../lib/theme';

const CAT_ICON: Record<string, keyof typeof Ionicons.glyphMap> = {
  flower: 'flower-outline', cake: 'ice-cream-outline', candy: 'heart-outline', sparkles: 'sparkles-outline', pen: 'brush-outline',
  basket: 'basket-outline', shirt: 'shirt-outline', phone: 'phone-portrait-outline', home: 'home-outline',
};

export default function Home() {
  const { t, name } = useT();
  const { municipality, setMunicipality } = useLocation();
  const home = useApi(`/catalog/home?municipality=${encodeURIComponent(municipality)}`);
  const zones = useApi<{ municipality: string }[]>('/catalog/zones');
  const [picker, setPicker] = useState(false);
  const [recent, setRecent] = useState<ProductCardData[]>([]);

  useFocusEffect(useCallback(() => {
    recentlyViewed().then(async (ids) => {
      if (!ids?.length) return;
      const res = await api(`/catalog/products?ids=${ids.join(',')}&pageSize=10`).catch(() => null);
      if (res) setRecent(ids.map((id) => res.items.find((p: ProductCardData) => p.id === id)).filter(Boolean));
    });
  }, []));

  const rail = (items: ProductCardData[] | undefined) => (
    <FlatList horizontal data={items ?? []} keyExtractor={(p) => p.id} showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }} renderItem={({ item }) => <ProductCard p={item} />} />
  );
  const d = home.data;

  return (
    <SafeAreaView style={s.screen} edges={['top']}>
      <ScrollView refreshControl={<RefreshControl refreshing={home.loading && !!d} onRefresh={home.reload} />} contentContainerStyle={{ paddingBottom: 30 }}>
        {/* 1. Delivery area */}
        <Pressable onPress={() => setPicker(true)} style={[s.row, { paddingHorizontal: 16, paddingTop: 8 }]}>
          <Ionicons name="location" size={18} color={colors.brand} />
          <Text style={s.muted}>{t('deliverTo')}</Text>
          <Text style={{ fontWeight: '700', color: colors.ink }}>{municipality}, Luanda</Text>
          <Ionicons name="chevron-down" size={16} color={colors.ink} />
        </Pressable>
        <Text style={[s.h1, { paddingHorizontal: 16, marginTop: 6 }]}>Entre<Text style={{ color: colors.brand, fontStyle: 'italic' }}>Laços</Text></Text>

        {/* 2. Search */}
        <Pressable onPress={() => router.push('/search')} style={[s.input, s.row, { marginHorizontal: 16, marginTop: 12 }]}>
          <Ionicons name="search" size={18} color={colors.muted} />
          <Text style={s.muted}>{t('searchPlaceholder')}</Text>
        </Pressable>

        <StateView loading={home.loading && !d} error={!d ? home.error : null} onRetry={home.reload}>
          {d && (
            <>
              {/* 3. Banners */}
              <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} style={{ marginTop: 16 }} contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }}>
                {d.banners.map((b: any) => (
                  <Pressable key={b.id} onPress={() => b.link && openLink(b.link)} style={{ width: 320, height: 150, borderRadius: radius, overflow: 'hidden' }}>
                    <Image source={{ uri: b.imageUrl }} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} contentFit="cover" />
                    <View style={{ flex: 1, justifyContent: 'flex-end', padding: 14, backgroundColor: 'rgba(31,27,36,.35)' }}>
                      <Text style={{ color: '#fff', fontWeight: '800', fontSize: 20 }}>{b.title}</Text>
                      {b.subtitle && <Text style={{ color: '#fff' }}>{b.subtitle}</Text>}
                    </View>
                  </Pressable>
                ))}
              </ScrollView>

              {/* 4. Categories */}
              <SectionHeader title={t('categories')} />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 14 }}>
                {d.categories.map((c: any) => (
                  <Pressable key={c.id} onPress={() => router.push(`/search?category=${c.slug}`)} style={{ alignItems: 'center', width: 72 }}>
                    <View style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: colors.brandSoft, alignItems: 'center', justifyContent: 'center' }}>
                      <Ionicons name={CAT_ICON[c.icon] ?? 'pricetag-outline'} size={26} color={colors.brand} />
                    </View>
                    <Text numberOfLines={2} style={{ fontSize: 12, textAlign: 'center', marginTop: 4, color: colors.ink }}>{name(c)}</Text>
                  </Pressable>
                ))}
              </ScrollView>

              {/* 5. Popular */}
              <SectionHeader title={t('popular')} action={t('seeAll')} onAction={() => router.push('/search?sort=popular')} />
              {rail(d.popular)}

              {/* 9. Occasions (upcoming first) */}
              <SectionHeader title={t('occasions')} action={t('seeAll')} onAction={() => router.push('/gifts')} />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 10 }}>
                {d.occasions.slice(0, 8).map((o: any) => (
                  <Pressable key={o.id} onPress={() => router.push(`/search?occasion=${o.slug}`)} style={[s.card, { width: 120, alignItems: 'center' }]}>
                    <Ionicons name="heart-outline" size={26} color={colors.brand} />
                    <Text numberOfLines={2} style={{ textAlign: 'center', fontWeight: '600', marginTop: 4, color: colors.ink }}>{name(o)}</Text>
                  </Pressable>
                ))}
              </ScrollView>

              {/* 6. Nearby stores */}
              {d.nearbyStores.length > 0 && (
                <>
                  <SectionHeader title={t('nearby')} />
                  <StoreRail stores={d.nearbyStores} />
                </>
              )}

              {/* 7. Recommended */}
              {d.recommended.length > 0 && (<><SectionHeader title={t('recommended')} />{rail(d.recommended)}</>)}

              {/* 8. Featured businesses */}
              {d.featuredStores.length > 0 && (<><SectionHeader title={t('featuredStores')} /><StoreRail stores={d.featuredStores} /></>)}

              {/* 10. Recently viewed */}
              {recent.length > 0 && (<><SectionHeader title={t('recentlyViewed')} />{rail(recent)}</>)}
            </>
          )}
        </StateView>
      </ScrollView>

      <Modal visible={picker} animationType="slide" transparent onRequestClose={() => setPicker(false)}>
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,.35)' }} onPress={() => setPicker(false)} />
        <View style={{ backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, maxHeight: '60%' }}>
          <Text style={[s.h2, { marginBottom: 10 }]}>{t('deliverTo')}</Text>
          <ScrollView>
            {zones.data?.map((z) => (
              <Pressable key={z.municipality} onPress={() => { setMunicipality(z.municipality); setPicker(false); }} style={[s.between, { paddingVertical: 12, borderBottomWidth: 1, borderColor: colors.line }]}>
                <Text style={{ fontSize: 16, color: colors.ink }}>{z.municipality}</Text>
                {z.municipality === municipality && <Ionicons name="checkmark" size={20} color={colors.brand} />}
              </Pressable>
            ))}
          </ScrollView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function openLink(link: string) {
  const [kind, value] = link.split(':');
  if (kind === 'occasion') router.push(`/search?occasion=${value}`);
  else if (kind === 'category') router.push(`/search?category=${value}`);
  else if (kind === 'store') router.push(`/store/${value}`);
}

function StoreRail({ stores }: { stores: any[] }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }}>
      {stores.map((st) => (
        <Pressable key={st.id} onPress={() => router.push(`/store/${st.slug}`)} style={[s.card, { width: 220, padding: 0, overflow: 'hidden' }]}>
          <Image source={{ uri: st.coverUrl }} style={{ width: 220, height: 90, backgroundColor: colors.line }} contentFit="cover" />
          <View style={{ padding: 10 }}>
            <Text style={{ fontWeight: '700', color: colors.ink }}>{st.name}</Text>
            <Text style={[s.muted, { fontSize: 12 }]}>{st.municipality}</Text>
          </View>
        </Pressable>
      ))}
    </ScrollView>
  );
}
