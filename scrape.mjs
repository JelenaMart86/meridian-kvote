// Čita mečeve i kvote 1-X-2 sa meridianbet.me i upisuje docs/kvote.json.
// Pokreće se na GitHub-u (besplatno), ne troši Claude kredite.
import { chromium } from 'playwright';
import { writeFile, mkdir } from 'node:fs/promises';

const PAGES = (process.env.PAGES || 'https://meridianbet.me/sr/kladjenje/fudbal').split(',').map(s => s.trim()).filter(Boolean);
const MAX = +(process.env.MAX || 60);

const browser = await chromium.launch();
const page = await browser.newPage({ locale: 'sr-Latn-ME', viewport: { width: 1400, height: 2000 } });
const all = new Map();

for (const url of PAGES) {
  try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForSelector('standard-event .c-selection', { timeout: 45000 });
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
    console.error(`${url}: greška`, e.message);
  }
}
await browser.close();

const matches = [...all.values()].slice(0, MAX);
if (!matches.length) { console.error('Nema mečeva – ostavljam prethodni kvote.json'); process.exit(1); }
await mkdir('docs', { recursive: true });
await writeFile('docs/kvote.json', JSON.stringify({ updated: new Date().toISOString(), matches }, null, 1));
console.log(`Upisano ${matches.length} mečeva u docs/kvote.json`);
