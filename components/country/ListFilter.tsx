'use client';

import { useEffect, useState } from 'react';

/**
 * Filters the rows of a server-rendered table in place: a text box matched against each row's text, and a choice of
 * all rows, erupting now (data-tier 2) or active since 2000 (data-tier 1 or 2). The table stays in the page's HTML, so
 * every row can be read without this script. The rows may sit in several tables (the A-to-Z list has one per letter,
 * each in an element marked data-group); a group with no row left to show is hidden with its heading. Rows are only
 * touched when their state changes, so a keystroke does not re-lay out the whole list.
 */
export default function ListFilter({ tableId, total }: { tableId: string; total: number }) {
  const [q, setQ] = useState('');
  const [show, setShow] = useState<'all' | 'now' | 'since2000'>('all');
  const [count, setCount] = useState(total);

  // The letter blocks below the screen are drawn only when reached, at a guessed height, so a jump to a letter
  // lands short until the blocks on the way are drawn. Scroll to the letter again until it stays put.
  useEffect(() => {
    const settle = (id: string) => {
      const target = document.getElementById(id);
      if (!target) return;
      target.scrollIntoView({ block: 'start', behavior: 'instant' });
      const aim = target.getBoundingClientRect().top;
      let steady = 0;
      let frames = 0;
      const step = () => {
        // blocks drawn since the last frame move the letter; scroll back to it until it holds for a few frames
        if (Math.abs(target.getBoundingClientRect().top - aim) < 2) steady += 1;
        else {
          steady = 0;
          target.scrollIntoView({ block: 'start', behavior: 'instant' });
        }
        frames += 1;
        if (steady < 6 && frames < 90) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    };
    const onClick = (e: MouseEvent) => {
      const link = (e.target as HTMLElement | null)?.closest<HTMLAnchorElement>('a[href^="#va-l-"]');
      if (!link || e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
      e.preventDefault();
      const id = link.getAttribute('href')!.slice(1);
      history.pushState(null, '', `#${id}`);
      settle(id);
    };
    document.addEventListener('click', onClick);
    if (location.hash.startsWith('#va-l-')) settle(location.hash.slice(1));
    return () => document.removeEventListener('click', onClick);
  }, []);

  const apply = (nextQ: string, nextShow: typeof show) => {
    setQ(nextQ);
    setShow(nextShow);
    const root = document.getElementById(tableId);
    if (!root) return;
    const rows = root.querySelectorAll<HTMLTableRowElement>('tbody tr');
    const words = nextQ
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    let n = 0;
    rows.forEach((row) => {
      const tier = Number(row.dataset.tier ?? 0);
      if (row.dataset.q === undefined)
        row.dataset.q = (row.textContent ?? '')
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .toLowerCase();
      const text = row.dataset.q;
      const ok = (nextShow === 'all' || (nextShow === 'now' ? tier === 2 : tier >= 1)) && words.every((w) => text.includes(w));
      if (row.hidden === ok) row.hidden = !ok;
      if (ok) n += 1;
    });
    root.querySelectorAll<HTMLElement>('[data-group]').forEach((group) => {
      const empty = !group.querySelector('tbody tr:not([hidden])');
      if (group.hidden !== empty) group.hidden = empty;
    });
    setCount(n);
  };

  return (
    <div className="va-toolbar va-listbar">
      <label className="va-regionpick va-search">
        <span>Find a volcano or country</span>
        <input type="search" value={q} onChange={(e) => apply(e.target.value, show)} placeholder="Etna, Japan, shield…" autoComplete="off" />
      </label>
      <label className="va-regionpick">
        <span>Show</span>
        <select value={show} onChange={(e) => apply(q, e.target.value as typeof show)}>
          <option value="all">All volcanoes</option>
          <option value="now">Erupting now</option>
          <option value="since2000">Active since 2000</option>
        </select>
      </label>
      <p className="va-listcount" aria-live="polite">
        {count.toLocaleString('en-US')} of {total.toLocaleString('en-US')}
      </p>
    </div>
  );
}
