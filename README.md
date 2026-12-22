# Clasa a III-a A

Site static pentru GitHub Pages, realizat fără framework sau build step.

## Publicare pe GitHub Pages

1. Creează un repository GitHub și împinge aceste fișiere în branch-ul `main`.
2. În repository, mergi la **Settings → Pages**.
3. La **Build and deployment**, selectează **Deploy from a branch**, branch-ul `main` și folderul `/ (root)`.
4. Apasă **Save**. GitHub va afișa adresa paginii după publicare.

Programul clasei se modifică separat în `schedule.js`, de exemplu:

```js
"Luni": ["LLR", "Matematică", "Engleză", "Educație Civică"]
```

Noutățile se modifică în `news.json`. Fiecare articol poate avea `tag`, `tagClass`, `date`, `title`, `text`, `featured` și, opțional, `link`.

Temele se modifică în `homework.json`. Fiecare element are câmpurile `subject` și `assignment`.

## Autentificare admin

Interfața acceptă cheia fie din formularul Admin, fie din parametrul `key` (sau `authKey`) al URL-ului. În ambele cazuri, browserul face un `POST` la `/api/auth/exchange` cu `{ "key": "..." }`.

Backend-ul trebuie să răspundă cu JSON de forma `{ "key": "cheia-schimbată" }` (este acceptat și câmpul `exchangedKey`). Doar cheia returnată de backend este salvată în `localStorage` sub `clasa3a_admin_key`; cheia inițială din URL este eliminată imediat din adresă.

Panoul admin folosește și următoarele endpoint-uri, toate cu `Authorization: Bearer <cheia-schimbată>`:

- `GET /api/notifications` → notificarea activă sau `null`; `POST /api/notifications` primește `{ "message": "...", "validTo": "2026-12-31T20:00:00.000Z" }`.
- `GET /api/homework` → listă de `{ "subject": "...", "assignment": "..." }`; `PUT /api/homework` primește `{ "items": [...] }`.

## Cloudflare Worker

API-ul pentru panoul admin este în `src/index.js` și folosește un namespace Cloudflare KV pentru notificare și teme.

1. Instalează dependențele: `npm install`.
2. Creează namespace-urile KV și copiază ID-urile în `wrangler.jsonc`:
   `npx wrangler kv namespace create STRUMFII` și
   `npx wrangler kv namespace create STRUMFII --preview`.
3. Configurează secretele, fără să le comiți în repository:
   `npx wrangler secret put ADMIN_KEY` și `npx wrangler secret put ADMIN_TOKEN`.
4. Pentru dezvoltare locală, rulează `npx wrangler dev`.
5. Publică Worker-ul cu `npm run deploy`.

În configurația actuală, GitHub Pages servește fișierele din `docs/`, iar Worker-ul este API-ul disponibil la `https://strumfii.abisceanu.workers.dev/`. Adresa API este configurată în `docs/script.js`. Setează `ALLOWED_ORIGIN` la adresa exactă GitHub Pages a site-ului în producție.
