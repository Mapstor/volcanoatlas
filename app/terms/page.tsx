import Link from 'next/link';
import TextPage from '@/components/TextPage';
import { pageMeta } from '@/lib/site';

export const metadata = pageMeta({
  title: 'Terms of Use',
  description: 'The terms for using VolcanoAtlas: quoting and linking, the data sources’ own terms, and the limits of a reference site that issues no warnings.',
  path: '/terms',
});

/** The date these terms last changed in substance; move it only with a real change. */
const UPDATED = 'December 5, 2026';

export default function TermsPage() {
  return (
    <TextPage
      path="/terms"
      crumb="Terms of use"
      title="Terms of use"
      dataline={<>Last updated {UPDATED}</>}
      lede={
        <p>
          <strong>VolcanoAtlas is free to read.</strong> By using it you accept these terms; if you do not, please do not use the site.
        </p>
      }
      sections={[
        {
          id: 'va-quote',
          h2: 'Quoting and linking',
          body: (
            <p>
              You may quote short passages, cite figures and link to any page, for teaching, research, journalism or your own use, as long as you name
              VolcanoAtlas and link the page. Copying whole pages, the charts or the maps for another website needs written permission.
            </p>
          ),
        },
        {
          id: 'va-data',
          h2: 'The data belongs to its sources',
          body: (
            <p>
              The volcano records come from the Smithsonian Institution, the US Geological Survey, NOAA and the volcano observatories, and stay under their
              own terms; each page names its sources. The map images are © OpenStreetMap contributors. See <Link href="/about">where the data comes from</Link>.
            </p>
          ),
        },
        {
          id: 'va-warnings',
          h2: 'Not a warning service',
          body: (
            <p>
              VolcanoAtlas is a reference site. It issues no warnings, alerts or forecasts and must not be used for safety decisions: follow the volcano
              observatory and civil protection authority where you are.
            </p>
          ),
        },
        {
          id: 'va-accuracy',
          h2: 'Accuracy and liability',
          body: (
            <p>
              We check every figure against its source and fix mistakes as we find them, but the site is provided as it is, without warranty. To the extent
              the law allows, VolcanoAtlas is not liable for any loss that comes from using it or from relying on it.
            </p>
          ),
        },
        {
          id: 'va-use',
          h2: 'Fair use of the site',
          body: <p>Do not use the site unlawfully, try to break into it, or load it so heavily that it slows down for others.</p>,
        },
        {
          id: 'va-links',
          h2: 'Links to other sites',
          body: <p>Links lead to the agencies and observatories the pages cite. We are not responsible for their content or their privacy practices.</p>,
        },
        {
          id: 'va-changes',
          h2: 'Changes and contact',
          body: (
            <p>
              These terms may change; the date at the top shows the latest version. Questions go to{' '}
              <a href="mailto:info@volcanosatlas.com">info@volcanosatlas.com</a>.
            </p>
          ),
        },
      ]}
    />
  );
}
