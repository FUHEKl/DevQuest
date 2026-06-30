import './globals.css';
import type { Metadata } from 'next';
import { Inter, Press_Start_2P } from 'next/font/google';
import { AuthProvider } from '@/components/providers/AuthProvider';
import { XpEventProvider } from '@/components/xp/XpEventProvider';
import { NavHeader } from '@/components/NavHeader';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });
const pixel = Press_Start_2P({
  weight: '400',
  subsets: ['latin'],
  variable: '--font-pixel',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'DevQuest — Your Career. Your Quest.',
  description: 'Level up your developer career in an RPG-themed professional networking platform.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${inter.variable} ${pixel.variable}`}>
      <body className="font-body min-h-screen bg-base text-text antialiased">
        <AuthProvider>
          <XpEventProvider>
            <NavHeader />
            {children}
          </XpEventProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
