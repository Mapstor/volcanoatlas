'use client';

import { useState, useSyncExternalStore } from 'react';

/**
 * Ready-made references to this page in APA (7th edition) and MLA (9th edition) style, with a copy button each.
 * The page has no publication date of its own, so APA gets "n.d." and both carry the day it was read: the page is
 * built with its build day and the browser puts in today's date.
 */

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MLA_MONTHS = ['Jan.', 'Feb.', 'Mar.', 'Apr.', 'May', 'June', 'July', 'Aug.', 'Sept.', 'Oct.', 'Nov.', 'Dec.'];

const noSubscribe = () => () => {};

export default function CiteThis({ title, url, built }: { title: string; url: string; built: [number, number, number] }) {
  const [copied, setCopied] = useState('');
  // the build day while the page loads, then the reader's own date
  const today = useSyncExternalStore(
    noSubscribe,
    () => {
      const t = new Date();
      return `${t.getFullYear()}-${t.getMonth() + 1}-${t.getDate()}`;
    },
    () => built.join('-'),
  );
  const [y, m, d] = today.split('-').map(Number);
  const bare = url.replace(/^https?:\/\//, '');
  const apa = { lead: 'VolcanoAtlas. (n.d.). ', it: title, tail: `. Retrieved ${MONTHS[m - 1]} ${d}, ${y}, from ${url}` };
  const mla = { lead: `“${title}.” `, it: 'VolcanoAtlas', tail: `, ${bare}. Accessed ${d} ${MLA_MONTHS[m - 1]} ${y}.` };
  const copy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      window.setTimeout(() => setCopied(''), 2000);
    } catch {
      /* no clipboard access: the reference stays on the page to select by hand */
    }
  };
  const row = (key: string, label: string, c: { lead: string; it: string; tail: string }) => (
    <div className="va-cite-row">
      <span className="va-cite-k">{label}</span>
      <p>
        {c.lead}
        <i>{c.it}</i>
        {c.tail}
      </p>
      <button type="button" onClick={() => copy(key, c.lead + c.it + c.tail)}>
        {copied === key ? 'Copied' : 'Copy'}
      </button>
    </div>
  );
  return (
    <div className="va-cite" id="va-cite">
      <h3>Cite this page</h3>
      {row('apa', 'APA', apa)}
      {row('mla', 'MLA', mla)}
      <p className="va-cite-note">For a single figure, cite the source it comes from as well: each number on this page links to one in the list above.</p>
    </div>
  );
}
