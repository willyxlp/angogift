import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Linking, Pressable, ScrollView, Text, View } from 'react-native';
import { Button, Chip, s } from '../../components/ui';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { useT } from '../../lib/i18n';
import { colors } from '../../lib/theme';

export default function Account() {
  const { t, locale, setLocale } = useT();
  const { user, logout } = useAuth();
  const item = (icon: keyof typeof Ionicons.glyphMap, label: string, onPress: () => void) => (
    <Pressable onPress={onPress} style={[s.between, { paddingVertical: 14, borderBottomWidth: 1, borderColor: colors.line }]}>
      <View style={s.row}><Ionicons name={icon} size={20} color={colors.brand} /><Text style={{ fontSize: 16, color: colors.ink }}>{label}</Text></View>
      <Ionicons name="chevron-forward" size={18} color={colors.muted} />
    </Pressable>
  );
  return (
    <ScrollView style={s.screen} contentContainerStyle={s.pad}>
      {user ? (
        <View style={[s.card, { marginBottom: 16 }]}>
          <Text style={s.h2}>{user.name}</Text>
          <Text style={s.muted}>{user.phone}</Text>
        </View>
      ) : (
        <View style={[s.card, { marginBottom: 16, gap: 10 }]}>
          <Text style={s.muted}>{t('loginToContinue')}</Text>
          <Button title={t('login')} onPress={() => router.push('/login')} />
        </View>
      )}
      {user && (
        <View style={s.card}>
          {item('heart-outline', t('favorites'), () => router.push('/favorites'))}
          {item('location-outline', t('addresses'), () => router.push('/addresses'))}
          {item('calendar-outline', t('importantDates'), () => router.push('/dates'))}
          {item('notifications-outline', t('notifications'), () => router.push('/notifications'))}
        </View>
      )}
      <View style={[s.card, { marginTop: 16 }]}>
        <Text style={[s.label, { marginBottom: 8 }]}>{t('language')}</Text>
        <View style={s.row}>
          <Chip label="Português" on={locale === 'pt'} onPress={() => { setLocale('pt'); if (user) api('/me', { method: 'PATCH', body: { locale: 'pt' } }).catch(() => {}); }} />
          <Chip label="English" on={locale === 'en'} onPress={() => { setLocale('en'); if (user) api('/me', { method: 'PATCH', body: { locale: 'en' } }).catch(() => {}); }} />
        </View>
        {item('chatbubble-ellipses-outline', t('support'), () => Linking.openURL('https://wa.me/244900000000'))}
      </View>
      {user && <Button title={t('logout')} variant="ghost" onPress={logout} style={{ marginTop: 20 }} />}
    </ScrollView>
  );
}
