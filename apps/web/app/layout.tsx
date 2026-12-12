import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'AngoGift — Lojas e Administração',
  description: 'Portal de lojas e painel de administração AngoGift',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-AO">
      <body>{children}</body>
    </html>
  );
}
