import Link from 'next/link';
import TextPage from '@/components/TextPage';
import { AUTHOR, pageMeta } from '@/lib/site';

export const metadata = pageMeta({
  title: 'Privacy Policy',
  description: 'What VolcanoAtlas and the services it uses (Google Analytics, Microsoft Clarity, OpenStreetMap, Vercel) collect when you visit, and your rights.',
  path: '/privacy',
});

/** The date this policy last changed in substance; move it only with a real change. */
const UPDATED = 'December 5, 2026';

export default function PrivacyPage() {
  return (
    <TextPage
      path="/privacy"
      crumb="Privacy"
      title="Privacy policy"
      dataline={<>Last updated {UPDATED}</>}
      lede={
        <p>
          <strong>VolcanoAtlas has no accounts, no sign-up and no forms.</strong> It learns about you only through the analytics, map and hosting services
          listed below, and through any email you send.
        </p>
      }
      sections={[
        {
          id: 'va-who',
          h2: 'Who is responsible',
          body: (
            <p>
              VolcanoAtlas is run by {AUTHOR.name} (<Link href="/about">about the site</Link>). Questions about your data go to{' '}
              <a href="mailto:info@volcanosatlas.com">info@volcanosatlas.com</a>.
            </p>
          ),
        },
        {
          id: 'va-services',
          h2: 'What is collected, and by whom',
          body: (
            <ul>
              <li>
                <strong>Google Analytics 4 (Google):</strong> counts visits and page views with cookies, and records your device type, browser, rough location
                (country or region), the page that sent you and the pages you read.
              </li>
              <li>
                <strong>Microsoft Clarity (Microsoft):</strong> records how pages are used, including clicks, scrolling and mouse movement, and can replay a
                visit; it also sets cookies.
              </li>
              <li>
                <strong>OpenStreetMap:</strong> the map images come from OpenStreetMap’s servers, which receive your IP address when a map loads.
              </li>
              <li>
                <strong>Vercel:</strong> hosts the site and keeps standard server logs, including IP addresses.
              </li>
              <li>
                <strong>Email:</strong> if you write to us, we keep your message and address to answer you.
              </li>
            </ul>
          ),
        },
        {
          id: 'va-use',
          h2: 'What we use it for',
          body: (
            <p>
              To see which pages are read and where they fail, to fix mistakes and to answer your messages. We do not sell data, and the site shows no ads
              at present.
            </p>
          ),
        },
        {
          id: 'va-control',
          h2: 'How to limit it',
          body: (
            <ul>
              <li>
                In the European Union, the European Economic Area, the United Kingdom and Switzerland, Google Analytics and Microsoft Clarity run only after
                you accept them in the cookie notice. Change your choice at any time with “Cookie settings” at the foot of every page; it is kept in your
                browser.
              </li>
              <li>Block or delete cookies in your browser settings; the site works without them.</li>
              <li>
                Google offers a{' '}
                <a href="https://tools.google.com/dlpage/gaoptout" rel="noopener">
                  browser add-on that stops Google Analytics
                </a>
                .
              </li>
              <li>
                How the services use data is set out in{' '}
                <a href="https://policies.google.com/privacy" rel="noopener">
                  Google’s privacy policy
                </a>
                ,{' '}
                <a href="https://www.microsoft.com/privacy/privacystatement" rel="noopener">
                  Microsoft’s privacy statement
                </a>
                ,{' '}
                <a href="https://osmfoundation.org/wiki/Privacy_Policy" rel="noopener">
                  the OpenStreetMap Foundation’s privacy policy
                </a>{' '}
                and{' '}
                <a href="https://vercel.com/legal/privacy-policy" rel="noopener">
                  Vercel’s privacy policy
                </a>
                .
              </li>
            </ul>
          ),
        },
        {
          id: 'va-rights',
          h2: 'Your rights',
          body: (
            <p>
              Depending on where you live, you can ask to see, correct or delete the data held about you, object to its use or take a copy of it. Write to{' '}
              <a href="mailto:info@volcanosatlas.com">info@volcanosatlas.com</a>. Google, Microsoft and Vercel may process data in the United States and
              other countries.
            </p>
          ),
        },
        {
          id: 'va-children',
          h2: 'Children',
          body: <p>The site is for general audiences and does not knowingly collect personal information from children under 13.</p>,
        },
        {
          id: 'va-changes',
          h2: 'Changes',
          body: <p>When this policy changes, the new version is published here with a new date at the top.</p>,
        },
      ]}
    />
  );
}
