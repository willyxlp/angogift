import { router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { Badge, Button, orderTone, s, StateView } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { useApi } from '../../lib/hooks';
import { useT } from '../../lib/i18n';
import { colors } from '../../lib/theme';

export default function Orders() {
  const { t, kz, orderStatus } = useT();
  const { user } = useAuth();
  const orders = useApi<any[]>(user ? '/orders' : null);
  useFocusEffect(useCallback(() => { if (user) orders.reload(); }, [user])); // eslint-disable-line react-hooks/exhaustive-deps

  if (!user)
    return (
      <View style={[s.screen, s.center]}>
        <Text style={[s.muted, { marginBottom: 12 }]}>{t('loginToContinue')}</Text>
        <Button title={t('login')} onPress={() => router.push('/login')} />
      </View>
    );
  return (
    <StateView loading={orders.loading && !orders.data} error={orders.error} onRetry={orders.reload} empty={orders.data?.length === 0} emptyText={t('noOrders')}>
      <FlatList
        style={s.screen}
        contentContainerStyle={s.pad}
        data={orders.data ?? []}
        keyExtractor={(o) => o.id}
        onRefresh={orders.reload}
        refreshing={orders.loading}
        renderItem={({ item: o }) => (
          <Pressable onPress={() => router.push(`/order/${o.id}`)} style={[s.card, { marginBottom: 10 }]}>
            <View style={s.between}>
              <Text style={{ fontWeight: '700', color: colors.ink }}>{o.store.name}</Text>
              <Badge text={orderStatus(o.status)} tone={orderTone(o.status)} />
            </View>
            <Text style={[s.muted, { marginTop: 4 }]} numberOfLines={1}>{o.items.map((i: any) => `${i.quantity}× ${i.name}`).join(', ')}</Text>
            <View style={[s.between, { marginTop: 6 }]}>
              <Text style={s.muted}>{o.number} · {new Date(o.createdAt).toLocaleDateString('pt-PT', { timeZone: 'Africa/Luanda' })}</Text>
              <Text style={{ fontWeight: '700' }}>{kz(o.total)}</Text>
            </View>
          </Pressable>
        )}
      />
    </StateView>
  );
}
