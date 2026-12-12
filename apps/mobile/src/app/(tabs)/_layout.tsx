import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router/tabs';
import { useCart } from '../../lib/cart';
import { useT } from '../../lib/i18n';
import { colors } from '../../lib/theme';

export default function TabsLayout() {
  const { t } = useT();
  const { count } = useCart();
  const icon = (name: keyof typeof Ionicons.glyphMap) => ({ color, size }: { color: unknown; size: number }) => <Ionicons name={name} color={color as string} size={size} />;
  return (
    <Tabs screenOptions={{ tabBarActiveTintColor: colors.brand, headerShadowVisible: false, headerStyle: { backgroundColor: colors.bg }, sceneStyle: { backgroundColor: colors.bg } }}>
      <Tabs.Screen name="index" options={{ title: t('home'), headerShown: false, tabBarIcon: icon('home-outline') }} />
      <Tabs.Screen name="gifts" options={{ title: t('gifts'), tabBarIcon: icon('gift-outline') }} />
      <Tabs.Screen name="cart" options={{ title: t('cart'), tabBarIcon: icon('bag-outline'), tabBarBadge: count || undefined, tabBarBadgeStyle: { backgroundColor: colors.brand } }} />
      <Tabs.Screen name="orders" options={{ title: t('orders'), tabBarIcon: icon('receipt-outline') }} />
      <Tabs.Screen name="account" options={{ title: t('account'), tabBarIcon: icon('person-outline') }} />
    </Tabs>
  );
}
