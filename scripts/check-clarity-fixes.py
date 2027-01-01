"""Checks the three fixes of 1 Jan 2027 on a running build, in Chromium, Firefox and WebKit, at 1440 and 390 px.

1. Older volcano pages' map opens at zoom 5 (4 for a sea-floor volcano) and sends map_zoom on a zoom-out.
2. The record pages' map sends map_zoom with template "record".
3. Site search: word-by-word results, a no-result state with two links and no typed text, the results box masked for
   Clarity, and one search_no_results event.

Usage: python3 check-clarity-fixes.py http://localhost:3100 out-dir [chromium,firefox,webkit]
Exit code 1 when any check fails; every line of the report starts with PASS or FAIL.
"""
import json, os, re, sys, urllib.parse, urllib.request
from playwright.sync_api import sync_playwright

base, out = sys.argv[1].rstrip('/'), sys.argv[2]
engines = (sys.argv[3] if len(sys.argv) > 3 else 'chromium,firefox,webkit').split(',')
os.makedirs(out, exist_ok=True)
lines, failed = [], False


def check(ok, label, detail=''):
    global failed
    failed |= not ok
    lines.append(f"{'PASS' if ok else 'FAIL'} {label}{(' - ' + detail) if detail else ''}")


# Search API, no browser needed.
opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
def api(q):
    url = f"{base}/api/search?q={urllib.parse.quote(q)}&category=all&limit=10"
    return json.load(opener.open(url, timeout=60))

for q, want in [
    ('volcanoes in indonesia', '/volcanoes-in-indonesia'),
    ('kilauea hawaii', '/volcano/kilauea'),
    ('is kelud still active', '/volcano/kelud'),
    ('popocatepetl', '/volcano/popocatepetl'),
    ('mt fuji', '/volcano/fujisan'),
    ('stromboli', '/volcano/stromboli'),
    ('white island', '/volcano/whakaari-white-island'),
]:
    d = api(q)
    first = d['results'][0]['url'] if d['results'] else None
    check(first == want, f"api first result for '{q}'", f"{first} of {d['total']}")
d = api('himalay')
check(d['total'] == 0, "api 'himalay' finds nothing", str(d['total']))
d = api('volcanoes')
check(d['total'] > 0, "api 'volcanoes' (stop words only) still finds pages", str(d['total']))

INIT = """
try { localStorage.setItem('va-consent', 'denied'); } catch (e) {}
window.__ev = [];
window.gtag = function () { window.__ev.push(Array.from(arguments)); };
"""
ZOOM = "() => [...document.querySelectorAll('img.leaflet-tile')].map(i => +((i.getAttribute('src') || '').match(/\\/(\\d+)\\/\\d+\\/\\d+\\.png/) || [0, -1])[1])"
EVENTS = "(name) => window.__ev.filter(e => e[0] === 'event' && e[1] === name).map(e => e[2])"


def map_page(page, tag, path, want_zoom, template):
    page.goto(base + path, wait_until='domcontentloaded', timeout=120000)
    page.locator('.leaflet-container').first.scroll_into_view_if_needed(timeout=60000)
    page.wait_for_selector('img.leaflet-tile', state='attached', timeout=60000)
    zooms = sorted(set(page.evaluate(ZOOM)))
    if want_zoom is not None:
        check(zooms == [want_zoom], f"{tag} {path} opens at zoom {want_zoom}", str(zooms))
    start = max(zooms) if zooms else -1
    page.locator('.leaflet-control-zoom-out').first.click()
    page.wait_for_function(f"() => [...document.querySelectorAll('img.leaflet-tile')].some(i => /\\/{start - 1}\\/\\d+\\/\\d+\\.png/.test(i.getAttribute('src') || ''))", timeout=30000)
    page.wait_for_timeout(600)
    ev = page.evaluate(EVENTS, 'map_zoom')
    want = {'direction': 'out', 'zoom': start - 1, 'template': template}
    check(ev[:1] == [want], f"{tag} {path} sends map_zoom on zoom-out", json.dumps(ev))


def search(page, tag, width):
    page.goto(base + '/', wait_until='domcontentloaded', timeout=120000)
    page.wait_for_timeout(1500)
    button = page.get_by_role('button', name=re.compile(r'^search', re.I)).first
    button.click()
    box = page.locator('input[placeholder^="Search volcanoes"]')
    box.wait_for(timeout=30000)
    box.fill('himalay')
    page.get_by_text('Nothing on the site matches that search.').wait_for(timeout=30000)
    masked = page.evaluate("() => { const m = document.querySelector('[data-clarity-mask=\"true\"]'); return m ? m.innerText : null; }")
    check(masked is not None and 'Nothing on the site matches' in masked, f"{tag} results box carries data-clarity-mask")
    check(masked is not None and 'himalay' not in masked.lower(), f"{tag} no-result notice does not repeat the typed words")
    hrefs = page.evaluate("() => [...document.querySelectorAll('[data-clarity-mask=\"true\"] a')].map(a => a.getAttribute('href'))")
    check(hrefs == ['/volcanoes', '/countries'], f"{tag} no-result links", str(hrefs))
    wide = page.evaluate("() => document.documentElement.scrollWidth - window.innerWidth")
    check(wide <= 0, f"{tag} no sideways scroll with the dialog open", f"{wide}px")
    page.screenshot(path=os.path.join(out, f"{tag}-search-none.png"))
    page.wait_for_timeout(500)
    ev = page.evaluate(EVENTS, 'search_no_results')
    check(ev == [{'word_count': 1, 'tab': 'all'}], f"{tag} one search_no_results event", json.dumps(ev))
    box.fill('volcanoes in indonesia')
    page.wait_for_function("() => { const m = document.querySelector('[data-clarity-mask=\"true\"] button'); return m && /Indonesia/.test(m.innerText); }", timeout=30000)
    page.screenshot(path=os.path.join(out, f"{tag}-search-indonesia.png"))
    check(True, f"{tag} 'volcanoes in indonesia' lists Indonesia first")
    link = page.locator('[data-clarity-mask="true"] button').first
    link.click()
    page.wait_for_url(re.compile(r'/volcanoes-in-indonesia'), timeout=60000)
    check(True, f"{tag} the first result opens /volcanoes-in-indonesia")


with sync_playwright() as p:
    for name in engines:
        kind = getattr(p, name)
        opts = {'headless': True}
        if name == 'chromium' and os.environ.get('CHROME_BIN'):
            opts['executable_path'] = os.environ['CHROME_BIN']
            opts['args'] = ['--no-sandbox']
        browser = kind.launch(**opts)
        for width, height in [(1440, 1000), (390, 844)]:
            tag = f"{name}-{width}"
            ctx = browser.new_context(viewport={'width': width, 'height': height}, is_mobile=False)
            ctx.add_init_script(INIT)
            page = ctx.new_page()
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)))
            for path, want_zoom, template in [('/volcano/ahyi', 4, 'basic'), ('/volcano/alaid', 5, 'basic'), ('/volcano/kelud', 5, 'profile'), ('/volcano/stromboli', None, 'record')]:
                try:
                    map_page(page, tag, path, want_zoom, template)
                    if path == '/volcano/ahyi':
                        page.locator('.leaflet-container').first.screenshot(path=os.path.join(out, f"{tag}-ahyi-map.png"))
                except Exception as e:  # a failed step is reported, the others still run
                    check(False, f"{tag} {path}", str(e).splitlines()[0][:200])
            try:
                search(page, tag, width)
            except Exception as e:
                check(False, f"{tag} search dialog", str(e).splitlines()[0][:200])
            check(not errors, f"{tag} no script errors", '; '.join(errors)[:300])
            ctx.close()
        browser.close()

report = '\n'.join(lines)
print(report)
open(os.path.join(out, 'report.txt'), 'w').write(report + '\n')
sys.exit(1 if failed else 0)
