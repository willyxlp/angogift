import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from '../lib/auth';
import { CartProvider } from '../lib/cart';
import { I18nProvider } from '../lib/i18n';
import { LocationProvider } from '../lib/location';
import { colors } from '../lib/theme';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <I18nProvider>
        <AuthProvider>
          <LocationProvider>
            <CartProvider>
              <StatusBar style="dark" />
              <Stack
                screenOptions={{
                  headerTintColor: colors.ink,
                  headerBackButtonDisplayMode: 'minimal',
                  contentStyle: { backgroundColor: colors.bg },
                  headerShadowVisible: false,
                  headerStyle: { backgroundColor: colors.bg },
                }}
              >
                <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                <Stack.Screen name="login" options={{ presentation: 'modal', title: '' }} />
                <Stack.Screen name="register" options={{ presentation: 'modal', title: '' }} />
              </Stack>
            </CartProvider>
          </LocationProvider>
        </AuthProvider>
      </I18nProvider>
    </SafeAreaProvider>
  );
}
