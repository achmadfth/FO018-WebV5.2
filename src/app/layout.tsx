import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: { default: 'FO-018 · Pengajuan penelitian', template: '%s · FO-018' },
  description: 'Ruang kerja privat pengisian Formulir Pengajuan Penelitian dan Proposal Penelitian FO-018-PTI.1.2026.',
  robots: { index: false, follow: false },
};
export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="id"><body>{children}</body></html>;
}
