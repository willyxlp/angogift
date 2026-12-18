import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Text, View } from 'react-native';
import { Button, Field, s } from '../components/ui';
import { useAuth } from '../lib/auth';
import { useT } from '../lib/i18n';
import { colors } from '../lib/theme';

export default function Login() {
  const { next } = useLocalSearchParams<{ next?: string }>();
  const { t } = useT();
  const { login } = useAuth();
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      await login(phone, password);
      if (next) router.replace(next as never);
      else router.back();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={[s.screen, s.pad]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Text style={[s.h1, { marginBottom: 4 }]}>Entre<Text style={{ color: colors.brand, fontStyle: 'italic' }}>Laços</Text></Text>
      <Text style={[s.muted, { marginBottom: 24 }]}>{t('loginToContinue')}</Text>
      <Field label={t('phone')} value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="923 000 000" autoComplete="tel" />
      <Field label={t('password')} value={password} onChangeText={setPassword} secureTextEntry autoComplete="password" />
      {error && <Text style={{ color: colors.err, marginBottom: 10 }}>{error}</Text>}
      <Button title={t('login')} onPress={submit} loading={busy} />
      <View style={[s.row, { justifyContent: 'center', marginTop: 20 }]}>
        <Text style={s.muted}>{t('noAccount')}</Text>
        <Text style={{ color: colors.brand, fontWeight: '700' }} onPress={() => router.replace({ pathname: '/register', params: next ? { next } : {} })}>{t('register')}</Text>
      </View>
    </KeyboardAvoidingView>
  );
}
