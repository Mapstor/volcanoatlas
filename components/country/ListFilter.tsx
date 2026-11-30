'use client';

import { useState } from 'react';

/**
 * Filters the rows of a server-rendered table in place: a text box matched against each row's text, and a choice of
 * all rows, erupting now (data-tier 2) or active since 2000 (data-tier 1 or 2). The table stays in the page's HTML, so
 * every row can be read without this script.
 */
export default function ListFilter({ tableId, total }: { tableId: string; total: number }) {
  const [q, setQ] = useState('');
  const [show, setShow] = useState<'all' | 'now' | 'since2000'>('all');
  const [count, setCount] = useState(total);

  const apply = (nextQ: string, nextShow: typeof show) => {
    setQ(nextQ);
    setShow(nextShow);
    const rows = document.querySelectorAll<HTMLTableRowElement>(`#${tableId} tbody tr`);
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
      row.hidden = !ok;
      if (ok) n += 1;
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
