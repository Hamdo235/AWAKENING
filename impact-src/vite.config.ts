import { defineConfig, Plugin } from 'vite';
import { readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

// Écrit dist/sw.js : met en cache tous les fichiers du jeu pour jouer hors ligne.
// Le nom du cache dépend du contenu, donc une nouvelle version remplace l'ancienne.
function offline(): Plugin {
  return {
    name: 'impact-offline', apply: 'build',
    closeBundle() {
      const dir = 'dist', files: string[] = []; let size = 0;
      const walk = (d: string) => { for (const f of readdirSync(d)) { const p = join(d, f), s = statSync(p); if (s.isDirectory()) walk(p); else if (f !== 'sw.js') { files.push('./' + relative(dir, p).split('\\').join('/')); size += s.size + s.mtimeMs % 1000; } } };
      walk(dir);
      const v = 'impact-' + files.length + '-' + Math.round(size).toString(36);
      writeFileSync(join(dir, 'sw.js'), `const V=${JSON.stringify(v)},F=${JSON.stringify(['./', ...files])};
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(V).then(c=>c.addAll(F)))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('impact-')&&n!==V).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request)))});
`);
    },
  };
}
export default defineConfig({ base: './', plugins: [offline()], build: { outDir: 'dist', target: 'es2020', chunkSizeWarningLimit: 2000 } });
