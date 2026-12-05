import Link from 'next/link';
import type { ReactNode } from 'react';
import '../app/volcano/[slug]/record.css';
import JsonLd, { breadcrumbLd } from '@/components/JsonLd';

/** A plain text page (about, contact, privacy, terms) in the look of the rebuilt volcano pages. */
export default function TextPage({
  path,
  crumb,
  title,
  dataline,
  lede,
  sections,
}: {
  path: string;
  crumb: string;
  title: string;
  dataline?: ReactNode;
  lede: ReactNode;
  sections: { id: string; h2: string; body: ReactNode }[];
}) {
  return (
    <>
      <JsonLd
        data={breadcrumbLd([
          { name: 'Home', path: '/' },
          { name: crumb, path },
        ])}
      />
      <article className="va-page">
        <header className="va-hero">
          <nav className="va-crumbs" aria-label="Breadcrumb">
            <ol>
              <li>
                <Link href="/">Home</Link>
              </li>
              <li aria-current="page">{crumb}</li>
            </ol>
          </nav>
          <h1 className="va-h1">{title}</h1>
          {dataline ? <p className="va-dataline">{dataline}</p> : null}
          <div className="va-answer va-answer-full">{lede}</div>
        </header>
        <div className="va-main">
          {sections.map((s) => (
            <section className="va-wide va-text" id={s.id} key={s.id}>
              <div>
                <h2 className="va-h2">{s.h2}</h2>
                {s.body}
              </div>
            </section>
          ))}
        </div>
      </article>
    </>
  );
}
