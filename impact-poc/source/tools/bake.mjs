// node tools/bake.mjs : lance la page bake.html dans Chromium et écrit public/anims/*.json
import { chromium } from 'playwright';
import fs from 'fs';
const b = await chromium.launch(); const p = await b.newPage();
p.on('console', m => console.log('[page]', m.text()));
await p.goto('http://localhost:5173/bake.html');
await p.waitForFunction(() => window.__baked || window.__err, null, { timeout: 120000 });
const err = await p.evaluate(() => window.__err); if (err) { console.error(err); process.exit(1); }
const out = await p.evaluate(() => window.__baked);
for (const [k, v] of Object.entries(out)) fs.writeFileSync(`public/anims/${k}.json`, JSON.stringify(v));
console.log(JSON.stringify(await p.evaluate(() => window.__info), null, 1));
await b.close();
