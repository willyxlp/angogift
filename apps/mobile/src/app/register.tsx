import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { Button, Field, s } from '../components/ui';
import { useAuth } from '../lib/auth';
import { useT } from '../lib/i18n';
import { colors } from '../lib/theme';

export default function Register() {
  const { next } = useLocalSearchParams<{ next?: string }>();
  const { t } = useT();
  const { register } = useAuth();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      await register({ name, phone, password });
      if (next) router.replace(next as never);
      else router.back();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={s.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={s.pad} keyboardShouldPersistTaps="handled">
        <Text style={[s.h1, { marginBottom: 24 }]}>{t('register')}</Text>
        <Field label={t('name')} value={name} onChangeText={setName} autoComplete="name" />
        <Field label={t('phone')} value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="923 000 000" autoComplete="tel" />
        <Field label={t('password')} value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" />
        <Text style={[s.muted, { fontSize: 12, marginBottom: 14 }]}>
          Ao criar conta aceita os Termos e a Política de Privacidade. Usamos o seu telefone e moradas apenas para processar encomendas.
        </Text>
        {error && <Text style={{ color: colors.err, marginBottom: 10 }}>{error}</Text>}
        <Button title={t('register')} onPress={submit} loading={busy} />
        <View style={[s.row, { justifyContent: 'center', marginTop: 20 }]}>
          <Text style={s.muted}>{t('haveAccount')}</Text>
          <Text style={{ color: colors.brand, fontWeight: '700' }} onPress={() => router.replace({ pathname: '/login', params: next ? { next } : {} })}>{t('login')}</Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
