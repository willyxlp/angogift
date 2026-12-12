import { Stack } from 'expo-router';
import { FlatList, View } from 'react-native';
import { ProductCard, s, StateView } from '../components/ui';
import { useApi } from '../lib/hooks';
import { useT } from '../lib/i18n';

export default function Favorites() {
  const { t } = useT();
  const favs = useApi<any[]>('/me/favorites');
  return (
    <View style={s.screen}>
      <Stack.Screen options={{ title: t('favorites') }} />
      <StateView loading={favs.loading} error={favs.error} onRetry={favs.reload} empty={favs.data?.length === 0} emptyText="—">
        <FlatList
          data={favs.data ?? []}
          keyExtractor={(f) => f.productId}
          numColumns={2}
          columnWrapperStyle={{ gap: 12, paddingHorizontal: 16 }}
          contentContainerStyle={{ gap: 18, paddingVertical: 16 }}
          renderItem={({ item }) => <View style={{ flex: 1 }}><ProductCard p={item.product} width={170} /></View>}
        />
      </StateView>
    </View>
  );
}
