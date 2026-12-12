import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, TextInputProps, View, ViewStyle } from 'react-native';
import { useT } from '../lib/i18n';
import { colors, radius } from '../lib/theme';

export function Button({ title, onPress, variant = 'primary', disabled, loading, style }: {
  title: string; onPress: () => void; variant?: 'primary' | 'ghost' | 'danger'; disabled?: boolean; loading?: boolean; style?: ViewStyle;
}) {
  const bg = variant === 'primary' ? colors.brand : variant === 'danger' ? colors.err : 'transparent';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [s.btn, { backgroundColor: bg, opacity: disabled ? 0.5 : pressed ? 0.85 : 1 }, variant === 'ghost' && s.btnGhost, style]}
    >
      {loading ? <ActivityIndicator color={variant === 'ghost' ? colors.ink : '#fff'} /> : <Text style={[s.btnText, variant === 'ghost' && { color: colors.ink }]}>{title}</Text>}
    </Pressable>
  );
}

export function Field({ label, ...props }: TextInputProps & { label?: string }) {
  return (
    <View style={{ marginBottom: 12 }}>
      {label && <Text style={s.label}>{label}</Text>}
      <TextInput placeholderTextColor="#A59FAD" {...props} style={[s.input, props.multiline && { minHeight: 80, textAlignVertical: 'top' }, props.style]} />
    </View>
  );
}

export function Chip({ label, on, onPress }: { label: string; on?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[s.chip, on && { backgroundColor: colors.ink, borderColor: colors.ink }]}>
      <Text style={[{ fontSize: 13, color: colors.ink }, on && { color: '#fff' }]}>{label}</Text>
    </Pressable>
  );
}

export function SectionHeader({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={s.sectionHeader}>
      <Text style={s.h2}>{title}</Text>
      {action && <Text style={{ color: colors.brand, fontWeight: '600' }} onPress={onAction}>{action}</Text>}
    </View>
  );
}

export type ProductCardData = {
  id: string; name: string; price: number; compareAtPrice?: number | null; images: string[]; isAvailable?: boolean;
  store: { name: string };
};

export function ProductCard({ p, width = 160 }: { p: ProductCardData; width?: number }) {
  const { kz, t } = useT();
  return (
    <Pressable onPress={() => router.push(`/product/${p.id}`)} style={{ width }}>
      <Image source={{ uri: p.images[0] }} style={{ width, height: width, borderRadius: radius, backgroundColor: colors.line }} contentFit="cover" transition={150} />
      {p.isAvailable === false && <View style={s.soldOut}><Text style={{ color: '#fff', fontSize: 11, fontWeight: '700' }}>{t('outOfStock')}</Text></View>}
      <Text numberOfLines={2} style={{ fontWeight: '600', marginTop: 6, color: colors.ink }}>{p.name}</Text>
      <Text numberOfLines={1} style={{ color: colors.muted, fontSize: 12 }}>{p.store.name}</Text>
      <View style={{ flexDirection: 'row', gap: 6, alignItems: 'baseline' }}>
        <Text style={{ fontWeight: '800', color: colors.brand, marginTop: 2 }}>{kz(p.price)}</Text>
        {!!p.compareAtPrice && <Text style={{ color: colors.muted, fontSize: 12, textDecorationLine: 'line-through' }}>{kz(p.compareAtPrice)}</Text>}
      </View>
    </Pressable>
  );
}

export function StateView({ loading, error, onRetry, empty, emptyText, children }: {
  loading?: boolean; error?: string | null; onRetry?: () => void; empty?: boolean; emptyText?: string; children?: ReactNode;
}) {
  const { t } = useT();
  if (loading) return <View style={s.center}><ActivityIndicator color={colors.brand} size="large" /></View>;
  if (error)
    return (
      <View style={s.center}>
        <Ionicons name="cloud-offline-outline" size={40} color={colors.muted} />
        <Text style={{ color: colors.muted, textAlign: 'center', marginVertical: 10 }}>{error}</Text>
        {onRetry && <Button title={t('retry')} onPress={onRetry} variant="ghost" />}
      </View>
    );
  if (empty) return <View style={s.center}><Text style={{ color: colors.muted }}>{emptyText}</Text></View>;
  return <>{children}</>;
}

export function Badge({ text, tone = 'info' }: { text: string; tone?: 'info' | 'ok' | 'warn' | 'err' | 'plain' }) {
  const map = { info: [colors.brandSoft, colors.brand], ok: ['#E3F5EA', colors.ok], warn: ['#FDF3E0', colors.warn], err: ['#FDE8E8', colors.err], plain: ['#EEE', '#444'] };
  const [bg, fg] = map[tone];
  return <View style={{ backgroundColor: bg, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3, alignSelf: 'flex-start' }}><Text style={{ color: fg, fontSize: 12, fontWeight: '700' }}>{text}</Text></View>;
}

export const orderTone = (s: string): 'info' | 'ok' | 'warn' | 'err' | 'plain' =>
  s === 'DELIVERED' ? 'ok' : ['CANCELLED', 'REJECTED', 'DISPUTED'].includes(s) ? 'err' : s === 'AWAITING_PAYMENT' ? 'plain' : ['CONFIRMED', 'ACCEPTED'].includes(s) ? 'info' : 'warn';

export const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  pad: { padding: 16 },
  h1: { fontSize: 24, fontWeight: '800', color: colors.ink },
  h2: { fontSize: 18, fontWeight: '700', color: colors.ink },
  muted: { color: colors.muted },
  card: { backgroundColor: colors.card, borderRadius: radius, padding: 14, borderWidth: 1, borderColor: colors.line },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  btn: { borderRadius: 12, paddingVertical: 14, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center' },
  btnGhost: { borderWidth: 1, borderColor: colors.line, backgroundColor: '#fff' },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  label: { fontSize: 13, fontWeight: '600', color: colors.muted, marginBottom: 4 },
  input: { borderWidth: 1, borderColor: '#D9D3DE', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 11, fontSize: 16, backgroundColor: '#fff', color: colors.ink },
  chip: { borderWidth: 1, borderColor: colors.line, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7, backgroundColor: '#fff' },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, marginTop: 22, marginBottom: 10 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 30, minHeight: 200 },
  soldOut: { position: 'absolute', top: 8, left: 8, backgroundColor: 'rgba(31,27,36,.8)', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
});
