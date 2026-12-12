'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

/**
 * Google Analytics and Microsoft Clarity, loaded only with consent where the law asks for it (EU, EEA, UK,
 * Switzerland: /api/consent-region). Elsewhere they load at once. The choice is kept in this browser; the footer's
 * "Cookie settings" link (any element with data-consent-open) asks again.
 */

const KEY = 'va-consent';
const GA_ID = 'G-M577GLBCD1';
// Clarity project 'volcanosatlas.com' (account mossmart doo, made 2026-12-12). The old value here was the Bing
// Webmaster verification code, so Clarity never recorded this site before that day.
const CLARITY_ID = 'zruixa410n';

type W = Window & { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void; clarity?: unknown; __vaLoaded?: boolean };

function loadAnalytics() {
  const w = window as W;
  if (w.__vaLoaded) return;
  w.__vaLoaded = true;
  const ga = document.createElement('script');
  ga.async = true;
  ga.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
  document.head.appendChild(ga);
  w.dataLayer = w.dataLayer || [];
  w.gtag = function gtag() {
    // eslint-disable-next-line prefer-rest-params
    (w.dataLayer as unknown[]).push(arguments);
  };
  w.gtag('js', new Date());
  w.gtag('config', GA_ID);
  // Clarity's own queue, so calls made before its script arrives are kept; the script only ever loads where it is
  // allowed (at once outside the consent region, after Accept inside it), so the consent signal is sent with it.
  const wc = w as W & { clarity?: ((...args: unknown[]) => void) & { q?: unknown[] } };
  if (!wc.clarity) {
    const q: unknown[] = [];
    const fn = ((...args: unknown[]) => {
      q.push(args);
    }) as ((...args: unknown[]) => void) & { q?: unknown[] };
    fn.q = q;
    wc.clarity = fn;
  }
  wc.clarity('consent');
  const cl = document.createElement('script');
  cl.async = true;
  cl.src = `https://www.clarity.ms/tag/${CLARITY_ID}`;
  document.head.appendChild(cl);
}

function readChoice(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

function saveChoice(v: 'granted' | 'denied') {
  try {
    localStorage.setItem(KEY, v);
  } catch {
    /* private mode: the choice holds for this visit only */
  }
}

export default function Consent() {
  const [ask, setAsk] = useState(false);

  useEffect(() => {
    const choice = readChoice();
    if (choice === 'granted') loadAnalytics();
    else if (choice !== 'denied')
      fetch('/api/consent-region')
        .then((r) => r.json())
        .then((d: { required?: boolean }) => (d.required === false ? loadAnalytics() : setAsk(true)))
        .catch(() => setAsk(true));
    const open = (e: Event) => {
      const t = e.target as HTMLElement | null;
      if (t?.closest('[data-consent-open]')) {
        e.preventDefault();
        setAsk(true);
      }
    };
    document.addEventListener('click', open);
    return () => document.removeEventListener('click', open);
  }, []);

  if (!ask) return null;
  const choose = (v: 'granted' | 'denied') => {
    saveChoice(v);
    setAsk(false);
    if (v === 'granted') loadAnalytics();
    else if ((window as W).__vaLoaded) window.location.reload();
  };
  return (
    <div className="va-consent" role="dialog" aria-label="Cookie choice" aria-live="polite">
      <p>
        VolcanoAtlas would like to use cookies from Google Analytics and Microsoft Clarity to see how its pages are read. Nothing is used for ads.{' '}
        <Link href="/privacy">Privacy policy</Link>
      </p>
      <div className="va-consent-btns">
        <button type="button" onClick={() => choose('denied')}>
          Reject
        </button>
        <button type="button" className="va-consent-yes" onClick={() => choose('granted')}>
          Accept
        </button>
      </div>
    </div>
  );
}
