import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL('https://finlens-eight.vercel.app'),
  title: 'FINLENS - Personal Finance Anomaly Detector',
  description:
    'Spots unusual transactions in your bank statement and shows where your money goes. Your file stays in your browser.',
  keywords: ['finance', 'anomaly detection', 'bank statement', 'spending analysis', 'fintech'],
  openGraph: {
    title: 'FINLENS - Personal Finance Anomaly Detector',
    description: 'Spots unusual transactions in your bank statement and shows where your money goes. Your file stays in your browser.',
    type: 'website',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      </head>
      <body>{children}</body>
    </html>
  );
}
