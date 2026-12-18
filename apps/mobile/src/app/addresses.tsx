import { Stack } from 'expo-router';
import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { Button, Chip, Field, s, StateView } from '../components/ui';
import { api } from '../lib/api';
import { useApi } from '../lib/hooks';
import { useT } from '../lib/i18n';
import { colors } from '../lib/theme';

export default function Addresses() {
  const { t, locale } = useT();
  const list = useApi<any[]>('/me/addresses');
  const zones = useApi<any[]>('/catalog/zones');
  const [f, setF] = useState({ label: '', municipality: 'Talatona', street: '', reference: '' });
  const [error, setError] = useState<string | null>(null);

  async function add() {
    try {
      await api('/me/addresses', { body: { ...f, reference: f.reference || undefined } });
      setF({ label: '', municipality: f.municipality, street: '', reference: '' });
      setError(null);
      list.reload();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <ScrollView style={s.screen} contentContainerStyle={[s.pad, { gap: 12 }]} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: t('addresses') }} />
      <StateView loading={list.loading} error={list.error} onRetry={list.reload}>
        {list.data?.map((a) => (
          <View key={a.id} style={[s.card, s.between]}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: '700', color: colors.ink }}>{a.label}{a.isDefault ? (locale === 'pt' ? ' · Principal' : ' · Default') : ''}</Text>
              <Text style={s.muted}>{a.street}, {a.municipality}</Text>
              {a.reference && <Text style={[s.muted, { fontSize: 12 }]}>{a.reference}</Text>}
            </View>
            <Button title={t('remove')} variant="ghost" onPress={async () => { await api(`/me/addresses/${a.id}`, { method: 'DELETE' }); list.reload(); }} />
          </View>
        ))}
      </StateView>
      <View style={s.card}>
        <Field label={t('label')} value={f.label} onChangeText={(label) => setF({ ...f, label })} />
        <Text style={s.label}>{t('municipality')}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, marginBottom: 12 }}>
          {zones.data?.map((z) => <Chip key={z.id} label={z.municipality} on={f.municipality === z.municipality} onPress={() => setF({ ...f, municipality: z.municipality })} />)}
        </ScrollView>
        <Field label={t('street')} value={f.street} onChangeText={(street) => setF({ ...f, street })} />
        <Field label={t('reference')} value={f.reference} onChangeText={(reference) => setF({ ...f, reference })} />
        {error && <Text style={{ color: colors.err, marginBottom: 8 }}>{error}</Text>}
        <Button title={t('add')} onPress={add} />
      </View>
    </ScrollView>
  );
}
