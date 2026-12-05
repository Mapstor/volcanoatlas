/**
 * Tells the consent banner whether the visitor's country needs consent before analytics run: the EU and EEA, the
 * United Kingdom and Switzerland. The country comes from Vercel's request header; with no header (a local build), the
 * answer is yes, the cautious default.
 */

export const runtime = 'edge';

const CONSENT_COUNTRIES = new Set([
  // European Union
  'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU', 'IE', 'IT', 'LV', 'LT', 'LU', 'MT', 'NL', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE',
  // European Economic Area outside the EU
  'IS', 'LI', 'NO',
  // United Kingdom and Switzerland
  'GB', 'CH',
]);

export function GET(request: Request) {
  const country = request.headers.get('x-vercel-ip-country');
  const required = country ? CONSENT_COUNTRIES.has(country.toUpperCase()) : true;
  return Response.json({ required }, { headers: { 'Cache-Control': 'private, no-store' } });
}
