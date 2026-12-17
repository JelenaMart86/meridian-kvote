# Meridian kvote feed

Automatski čita mečeve i kvote 1-X-2 sa meridianbet.me svakih 15 minuta i objavljuje ih kao
`https://<korisnik>.github.io/<repo>/kvote.json`. Baneri iz Meridian Banner Studia čitaju ovaj fajl.
Radi na GitHub-ovim serverima, besplatno, bez Claude kredita.

## Podešavanje (jednom, ~5 minuta)
1. Napravite novi **javni** repozitorijum na GitHub-u (javni = neograničeno besplatnih pokretanja) i ubacite ove fajlove.
2. Settings → Pages → Source: *Deploy from a branch*, Branch: `main`, folder: `/docs` → Save.
3. Actions → „Osvježi kvote“ → *Run workflow* (prvo pokretanje traje ~2 min).
4. Otvorite `https://<korisnik>.github.io/<repo>/kvote.json` i provjerite da su mečevi tu.
5. Taj URL upišite u Studio → Marketing → Izvor kvota.

## Napomene
- GitHub Pages šalje `Access-Control-Allow-Origin: *`, pa baneri na portalima smiju da čitaju fajl.
- Ako Meridian promijeni izgled sajta, prilagodite selektore u `scrape.mjs` (`standard-event`, `.c-selection`…).
- Za kvote u realnom vremenu (bez kašnjenja od 15 min) najbolje je da IT izloži JSON direktno iz sistema kvota.
