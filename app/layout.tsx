import type { Metadata } from "next";
import localFont from 'next/font/local';
import "./globals.css";
import HeaderWrapper from "@/components/HeaderWrapper";
import Consent from '@/components/Consent';
import Footer from "@/components/Footer";
import FrameGate from "@/components/FrameGate";
import { getNavData } from "@/lib/data";
import { defaultMetadata } from "./metadata";
import JsonLd from '@/components/JsonLd';
import { SITE_NAME, SITE_URL } from '@/lib/site';

// The three typefaces of the site's frame ship with the site: variable fonts, Latin subset, in app/fonts
// (licences in public/fonts). A build never waits on a download from Google.
const playfairDisplay = localFont({
  src: './fonts/playfair-display-latin-wght-normal.woff2',
  weight: '400 900',
  style: 'normal',
  variable: '--font-display',
  display: 'swap',
  adjustFontFallback: 'Times New Roman',
});

const sourceSans3 = localFont({
  src: './fonts/source-sans-3-latin-wght-normal.woff2',
  weight: '200 900',
  style: 'normal',
  variable: '--font-sans',
  display: 'swap',
  adjustFontFallback: 'Arial',
});

const jetbrainsMono = localFont({
  src: './fonts/jetbrains-mono-latin-wght-normal.woff2',
  weight: '100 800',
  style: 'normal',
  variable: '--font-mono',
  display: 'swap',
  adjustFontFallback: 'Arial',
});

export const metadata: Metadata = defaultMetadata;

// Only facts that are true and visible on the site. No awards, parent company,
// social profiles or policies that do not exist.
const siteLd = [
  {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${SITE_URL}/#website`,
    name: SITE_NAME,
    url: SITE_URL,
  },
  {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': `${SITE_URL}/#organization`,
    name: SITE_NAME,
    url: SITE_URL,
    logo: { '@type': 'ImageObject', url: `${SITE_URL}/logo.png`, width: 512, height: 512 },
  },
];

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const navData = await getNavData();

  return (
    <html lang="en" className={`${playfairDisplay.variable} ${sourceSans3.variable} ${jetbrainsMono.variable}`}>
      <head>
      </head>
      <body className="bg-volcanic-950 text-white min-h-screen">
        <JsonLd data={siteLd} />
        <FrameGate header={<HeaderWrapper navData={navData} />} footer={<Footer navData={navData} />} consent={<Consent />}>
          {children}
        </FrameGate>
      </body>
    </html>
  );
}
