// Čita mečeve i kvote 1-X-2 sa meridianbet.me i upisuje docs/kvote.json.
// Pokreće se na GitHub-u (besplatno), ne troši Claude kredite.
import { chromium } from 'playwright';
import { writeFile, mkdir } from 'node:fs/promises';

const PAGES = (process.env.PAGES || 'https://meridianbet.me/sr/kladjenje/fudbal').split(',').map(s => s.trim()).filter(Boolean);
const MAX = +(process.env.MAX || 60);
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const browser = await chromium.launch({ args: ['--disable-blink-features=AutomationControlled'] });
const context = await browser.newContext({
  userAgent: UA, locale: 'sr-Latn-ME', timezoneId: 'Europe/Podgorica',
  viewport: { width: 1400, height: 2000 },
  extraHTTPHeaders: { 'Accept-Language': 'sr-Latn-ME,sr;q=0.9,en;q=0.8' }
});
await context.addInitScript(() => { Object.defineProperty(navigator, 'webdriver', { get: () => undefined }); });
const page = await context.newPage();
const all = new Map();
await mkdir('docs', { recursive: true });

// Ispiše šta je sajt prikazao, da znamo da li je blokada po zemlji ili zaštita od robota.
async function diagnose(url) {
  try {
    const info = await page.evaluate(() => ({
      url: location.href, title: document.title,
      events: document.querySelectorAll('standard-event').length,
      text: document.body ? document.body.innerText.replace(/\s+/g, ' ').slice(0, 600) : ''
    }));
    console.log('--- DIJAGNOSTIKA', url);
    console.log('Adresa nakon učitavanja:', info.url);
    console.log('Naslov stranice:', info.title);
    console.log('Broj mečeva na stranici:', info.events);
    console.log('Tekst sa stranice:', info.text);
    try {
      const geo = await page.evaluate(async () => { try { const r = await fetch('https://meridianbet.me/microservice/betshop/geo/ip-location'); return r.status + ' ' + (await r.text()).slice(0, 200); } catch (e) { return 'greška: ' + e.message; } });
      console.log('Geo odgovor sajta:', geo);
    } catch {}
    await page.screenshot({ path: 'docs/dijagnostika.png', fullPage: false });
    console.log('Slika ekrana: docs/dijagnostika.png');
  } catch (e) { console.log('Dijagnostika nije uspjela:', e.message); }
}

for (const url of PAGES) {
  try {
    const resp = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    console.log(`${url}: HTTP ${resp ? resp.status() : '?'}`);
    await page.waitForSelector('standard-event .c-selection', { timeout: 60000 });
    await page.mouse.wheel(0, 4000); await page.waitForTimeout(1500);
    const rows = await page.evaluate(() => {
      const T = (r, s) => (r.querySelector(s)?.textContent || '').replace(/\s+/g, ' ').trim();
      return [...document.querySelectorAll('standard-event')].map(ev => {
        let p = ev, liga = '';
        for (let i = 0; i < 10 && p && !liga; i++) { p = p.parentElement; const h = p && p.querySelector('.c-event-header__league-name'); if (h) liga = h.textContent.replace(/\s+/g, ' ').trim(); }
        const href = ev.querySelector('a[href]')?.getAttribute('href') || '';
        const o = [...ev.querySelectorAll('.c-event__game-selections--three .c-selection')].slice(0, 3).map(e => e.textContent.trim());
        return {
          id: (href.match(/\/(\d+)\/?$/) || [])[1] || '',
          liga, dom: T(ev, '.c-event__rivals--home span'), gost: T(ev, '.c-event__rivals--away span'),
          vrijeme: (T(ev, '.c-event__period-min') + ' ' + T(ev, '.c-event__period-time')).trim(),
          k1: o[0] || '', kx: o[1] || '', k2: o[2] || '',
          url: href ? 'https://meridianbet.me' + href : ''
        };
      }).filter(m => m.id && m.dom && m.k1);
    });
    for (const r of rows) all.set(r.id, r);
    console.log(`${url}: ${rows.length} mečeva`);
  } catch (e) {
    console.error(`${url}: greška`, e.message.split('\n')[0]);
    await diagnose(url);
  }
}
await browser.close();

const matches = [...all.values()].slice(0, MAX);
if (!matches.length) { console.error('Nema mečeva – ostavljam prethodni kvote.json'); process.exit(1); }
await writeFile('docs/kvote.json', JSON.stringify({ updated: new Date().toISOString(), matches }, null, 1));
console.log(`Upisano ${matches.length} mečeva u docs/kvote.json`);
