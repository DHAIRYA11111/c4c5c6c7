import {unlink, readFile, writeFile} from 'node:fs/promises';
// The public feed route reads current stock and prices; keep the build snapshot for local audits only.
await unlink(new URL('../dist/merchant-feed.xml',import.meta.url));

// Vite uses relative assets for normal pages. A 404 is served at arbitrary
// depths, so its assets must resolve from the site root.
const errorPage = new URL('../dist/404.html', import.meta.url);
const html = await readFile(errorPage, 'utf8');
await writeFile(errorPage, html.replaceAll('"./assets/', '"/assets/').replaceAll('"assets/', '"/assets/').replaceAll(', assets/', ', /assets/'));
