import type { Metadata, Viewport } from 'next';
import 'leaflet/dist/leaflet.css';
import './globals.css';
import { Providers } from './providers';

export const metadata: Metadata = {
  title: { default: 'EntreLaços — Presentes e lojas locais em Luanda', template: '%s · EntreLaços' },
  description: 'Flores, bolos, cabazes e presentes das melhores lojas de Luanda, com entrega e pagamento Multicaixa Express.',
};
export const viewport: Viewport = { themeColor: '#d81b60', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-AO">
      <body><Providers>{children}</Providers></body>
    </html>
  );
}
