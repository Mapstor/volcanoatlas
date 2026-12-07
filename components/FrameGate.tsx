'use client';

import { usePathname } from 'next/navigation';

/**
 * The site's frame (header, footer, consent notice) around every page except the embeddable widgets under /embed/,
 * which other sites show in an iframe: those get the page alone, with no analytics.
 */
export default function FrameGate({
  header,
  footer,
  consent,
  children,
}: {
  header: React.ReactNode;
  footer: React.ReactNode;
  consent: React.ReactNode;
  children: React.ReactNode;
}) {
  const embed = (usePathname() ?? '').startsWith('/embed/');
  if (embed) return <main>{children}</main>;
  return (
    <>
      {header}
      <main>{children}</main>
      {footer}
      {consent}
    </>
  );
}
