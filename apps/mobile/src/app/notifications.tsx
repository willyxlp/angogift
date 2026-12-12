import { router, Stack } from 'expo-router';
import { useEffect } from 'react';
import { FlatList, Pressable, Text } from 'react-native';
import { s, StateView } from '../components/ui';
import { api } from '../lib/api';
import { useApi } from '../lib/hooks';
import { useT } from '../lib/i18n';
import { colors } from '../lib/theme';

export default function Notifications() {
  const { t } = useT();
  const list = useApi<any[]>('/me/notifications');
  useEffect(() => { api('/me/notifications/read', { method: 'POST' }).catch(() => {}); }, []);
  return (
    <StateView loading={list.loading} error={list.error} onRetry={list.reload} empty={list.data?.length === 0} emptyText="—">
      <Stack.Screen options={{ title: t('notifications') }} />
      <FlatList
        style={s.screen}
        contentContainerStyle={[s.pad, { gap: 8 }]}
        data={list.data ?? []}
        keyExtractor={(n) => n.id}
        renderItem={({ item: n }) => (
          <Pressable onPress={() => n.orderId && router.push(`/order/${n.orderId}`)} style={[s.card, !n.readAt && { borderColor: colors.brand }]}>
            <Text style={{ fontWeight: '700', color: colors.ink }}>{n.title}</Text>
            <Text style={s.muted}>{n.body}</Text>
            <Text style={[s.muted, { fontSize: 11, marginTop: 4 }]}>{new Date(n.createdAt).toLocaleString('pt-PT', { timeZone: 'Africa/Luanda' })}</Text>
          </Pressable>
        )}
      />
    </StateView>
  );
}
