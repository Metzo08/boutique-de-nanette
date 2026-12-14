import type { Metadata } from 'next';
import './globals.css';
import { ShopProvider } from '@/components/ShopProvider';

export const metadata: Metadata = {
  title: 'Élégancy Ndiapaly · Chez Nanette MBENGUE | Mode Féminine de Luxe à Dakar',
  description:
    'Boutique de mode féminine haut de gamme à Dakar (Sicap Liberté 2, Villa n° 1529) : robes, tissus de cérémonie Dubaï, sacs cuir grainé, pochettes et parfums. Commandes WhatsApp +221 77 014 87 35.',
  icons: {
    icon: '/brand/logo-elegancy-ndiapaly.svg',
    shortcut: '/brand/logo-elegancy-ndiapaly.svg',
    apple: '/brand/logo-elegancy-ndiapaly.svg',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;500;600;700&family=Inter:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="bg-ivory text-anthracite font-sans antialiased selection:bg-gold/25 selection:text-obsidian">
        <ShopProvider>{children}</ShopProvider>
      </body>
    </html>
  );
}
