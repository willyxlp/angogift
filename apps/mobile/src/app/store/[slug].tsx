import { Image } from 'expo-image';
import { Stack, useLocalSearchParams } from 'expo-router';
import { FlatList, Linking, Text, View } from 'react-native';
import { Chip, ProductCard, s, StateView } from '../../components/ui';
import { useApi } from '../../lib/hooks';
import { useT } from '../../lib/i18n';
import { colors } from '../../lib/theme';

export default function Store() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { t } = useT();
  const st = useApi(`/catalog/stores/${slug}`);
  const d = st.data;
  return (
    <View style={s.screen}>
      <Stack.Screen options={{ title: d?.name ?? '' }} />
      <StateView loading={st.loading} error={st.error} onRetry={st.reload}>
        {d && (
          <FlatList
            data={d.products}
            keyExtractor={(p: any) => p.id}
            numColumns={2}
            columnWrapperStyle={{ gap: 12, paddingHorizontal: 16 }}
            contentContainerStyle={{ gap: 18, paddingBottom: 30 }}
            ListHeaderComponent={
              <View>
                <Image source={{ uri: d.coverUrl }} style={{ height: 150, backgroundColor: colors.line }} contentFit="cover" />
                <View style={s.pad}>
                  <View style={s.row}>
                    <Image source={{ uri: d.logoUrl }} style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: colors.line }} />
                    <View style={{ flex: 1 }}>
                      <Text style={s.h2}>{d.name}</Text>
                      <Text style={s.muted}>{d.address}</Text>
                    </View>
                  </View>
                  <Text style={{ marginTop: 10, color: colors.ink }}>{d.description}</Text>
                  <View style={[s.row, { flexWrap: 'wrap', marginTop: 10 }]}>
                    {d.offersPlatformDelivery && <Chip label={`🛵 ${t('platformDelivery')}`} onPress={() => {}} />}
                    {d.offersStoreDelivery && <Chip label={`🚚 ${t('storeDelivery')}`} onPress={() => {}} />}
                    {d.offersPickup && <Chip label={`🏪 ${t('pickup')}`} onPress={() => {}} />}
                    <Chip label={`📞 ${d.phone}`} onPress={() => Linking.openURL(`tel:${d.phone}`)} />
                  </View>
                  {d.policies && <Text style={[s.muted, { marginTop: 10, fontSize: 13 }]}>{d.policies}</Text>}
                </View>
              </View>
            }
            renderItem={({ item }) => <View style={{ flex: 1 }}><ProductCard p={{ ...item, store: { name: d.name } }} width={170} /></View>}
          />
        )}
      </StateView>
    </View>
  );
}
