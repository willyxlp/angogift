import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { Button, Field, s, StateView } from '../components/ui';
import { api } from '../lib/api';
import { useApi } from '../lib/hooks';
import { useT } from '../lib/i18n';
import { colors } from '../lib/theme';

/** Saved with the customer's consent so they can be reminded to send a gift in time. */
export default function Dates() {
  const { t } = useT();
  const list = useApi<any[]>('/me/important-dates');
  const [label, setLabel] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [month, setMonth] = useState('');
  const [day, setDay] = useState('');
  const [error, setError] = useState<string | null>(null);

  async function add() {
    try {
      await api('/me/important-dates', { body: { label, month: +month, day: +day, recipientName: recipientName || undefined } });
      setLabel(''); setRecipientName(''); setMonth(''); setDay(''); setError(null);
      list.reload();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <ScrollView style={s.screen} contentContainerStyle={[s.pad, { gap: 12 }]} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: t('importantDates') }} />
      <StateView loading={list.loading} error={list.error} onRetry={list.reload}>
        {list.data?.map((d) => (
          <View key={d.id} style={[s.card, s.between]}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: '700', color: colors.ink }}>{d.label}</Text>
              <Text style={s.muted}>{String(d.day).padStart(2, '0')}/{String(d.month).padStart(2, '0')}{d.recipientName ? ` · ${d.recipientName}` : ''}</Text>
            </View>
            <View style={s.row}>
              <Button title={t('gifts')} variant="ghost" onPress={() => router.push('/gifts')} />
              <Button title={t('remove')} variant="ghost" onPress={async () => { await api(`/me/important-dates/${d.id}`, { method: 'DELETE' }); list.reload(); }} />
            </View>
          </View>
        ))}
      </StateView>
      <View style={s.card}>
        <Field label={t('dateLabel')} value={label} onChangeText={setLabel} />
        <Field label={t('recipientName')} value={recipientName} onChangeText={setRecipientName} />
        <View style={s.row}>
          <View style={{ flex: 1 }}><Field label={t('day')} value={day} onChangeText={setDay} keyboardType="number-pad" maxLength={2} /></View>
          <View style={{ flex: 1 }}><Field label={t('month')} value={month} onChangeText={setMonth} keyboardType="number-pad" maxLength={2} /></View>
        </View>
        {error && <Text style={{ color: colors.err, marginBottom: 8 }}>{error}</Text>}
        <Button title={t('add')} onPress={add} />
      </View>
    </ScrollView>
  );
}
