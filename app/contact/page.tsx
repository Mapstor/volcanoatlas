import Link from 'next/link';
import TextPage from '@/components/TextPage';
import { pageMeta } from '@/lib/site';

export const metadata = pageMeta({
  title: 'Contact VolcanoAtlas',
  description: 'How to reach VolcanoAtlas with a question, a correction or feedback, and what to do in a volcano emergency.',
  path: '/contact',
});

export default function ContactPage() {
  return (
    <TextPage
      path="/contact"
      crumb="Contact"
      title="Contact VolcanoAtlas"
      lede={
        <p>
          <strong>
            Write to <a href="mailto:info@volcanosatlas.com">info@volcanosatlas.com</a>
          </strong>{' '}
          with a question, a correction or feedback.
        </p>
      }
      sections={[
        {
          id: 'va-mistake',
          h2: 'Reporting a mistake',
          body: <p>Send the address of the page and say what is wrong. A link to a source that shows the right figure helps us fix it faster.</p>,
        },
        {
          id: 'va-emergency',
          h2: 'In a volcano emergency',
          body: (
            <p>
              VolcanoAtlas cannot help in an emergency and issues no warnings. Call your local emergency services, and follow your volcano observatory and
              civil protection authority.
            </p>
          ),
        },
        {
          id: 'va-privacy',
          h2: 'What happens to your email',
          body: (
            <p>
              We use your address only to answer you, and we do not share it or use it for marketing. The <Link href="/privacy">privacy policy</Link> has
              the details.
            </p>
          ),
        },
      ]}
    />
  );
}
