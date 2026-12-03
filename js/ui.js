// AWAKENING — interface : titre, le Seuil (entre les boucles), HUD, cartes, dialogues, résultats
(function () {
  const AW = window.AW, R = AW.R, $ = AW.$;
  const U = AW.ui = {};
  const G = () => AW.G;
  const show = (id, on = true) => { $(id).hidden = !on; };
  const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const elChip = (el, txt) => `<i class="chip" style="--c:${AW.css(AW.ELEMENTS[el].color)}">${txt || AW.ELEMENTS[el].g}</i>`;

  // ---------- titre ----------
  U.title = function () {
    ['hud', 'hub', 'results', 'draft', 'dialog', 'pause', 'ending'].forEach(i => show(i, false)); show('title');
    AW.input.enabled = false; G().state = 'idle'; AW.audio.music('menu');
    $('tContinue').textContent = AW.meta.loops ? 'Revenir au Seuil' : 'Commencer';
  };
  U.enter = function () {
    AW.audio.init(); AW.audio.ui(); show('title', false);
    if (!AW.meta.prologue) { AW.meta.prologue = true; AW.saveMeta(); U.dialog(AW.DIALOGS.prologue, () => U.startLoop('loop')); }
    else U.hub();
  };

  // ---------- le Seuil ----------
  let hubTab = 'souvenirs', mode = 'loop';
  U.hub = function () {
    ['hud', 'results', 'draft', 'pause', 'ending', 'title'].forEach(i => show(i, false)); show('hub');
    AW.input.enabled = false; G().state = 'idle'; AW.audio.music('menu');
    const m = AW.meta;
    $('hubLoops').textContent = m.loops; $('hubFrags').textContent = m.frags;
    $('hubBest').textContent = m.best.time ? AW.fmt(m.best.time) : '—';
    const els = AW.unlockedElements();
    if (!els.includes(m.startEl)) m.startEl = 'feu';
    $('startEls').innerHTML = els.map(e => `<button class="elBtn${e === m.startEl ? ' on' : ''}" data-el="${e}" style="--c:${AW.css(AW.ELEMENTS[e].color)}"><i>${AW.ELEMENTS[e].g}</i>${AW.ELEMENTS[e].name}<small>${AW.POWERS[AW.ELEMENTS[e].power].name}</small></button>`).join('');
    $('startEls').querySelectorAll('button').forEach(b => b.onclick = () => { m.startEl = b.dataset.el; AW.saveMeta(); AW.audio.ui(); U.hub(); });
    $('modeRow').hidden = !m.ended;
    $('modeRow').querySelectorAll('button').forEach(b => { b.classList.toggle('on', b.dataset.mode === mode); b.onclick = () => { mode = b.dataset.mode; AW.audio.ui(); U.hub(); }; });
    if (!m.ended) mode = 'loop';
    $('goBtn').textContent = mode === 'endless' ? 'Boucle infinie' : 'Plonger dans la boucle';
    $('hubHint').textContent = hint();
    document.querySelectorAll('#hubTabs button').forEach(b => { b.classList.toggle('on', b.dataset.tab === hubTab); b.onclick = () => { hubTab = b.dataset.tab; AW.audio.ui(); U.hub(); }; });
    $('hubBody').innerHTML = tabHtml(hubTab); bindTab(hubTab);
  };
  function hint() {
    const m = AW.meta.mem;
    if (!m.boucle) return 'La première boucle t\'attend.';
    if (!m.mara) return 'Mara appelle à l\'aide au Marché couvert, peu après le début. Elle sait quelque chose.';
    if (!m.varek) return 'Tu connais le code de la Tour Helix. Va voir le Dr Varek entre 8:00 et 5:30.';
    const a = ['collecteur', 'archives', 'kade'].filter(k => !m[k]);
    if (a.length) return 'Trouve les trois Ancres : la Gare, les Archives, les Toits. Il faut les réunir dans la MÊME boucle.';
    if (!m.heraut) return 'Tu connais les trois Ancres. Réunis-les dans une seule boucle, puis affronte le Héraut à 1:40.';
    if (!AW.meta.ended) return 'Derrière le Héraut, il y a Nul.';
    return 'Le temps est reparti. La Boucle infinie reste ouverte, pour qui veut s\'y perdre.';
  }
  function tabHtml(t) {
    const m = AW.meta;
    if (t === 'souvenirs') return '<p class="lead">Les fragments de mémoire te rendent plus fort d\'une boucle à l\'autre.</p><div class="grid">' + AW.META.map(u => {
      const lv = AW.upg(u.id), max = lv >= u.max, cost = u.cost[lv], lock = u.need && !AW.hasMem(u.need);
      return `<div class="upg${max ? ' max' : ''}"><b>${u.name}</b><span>${u.desc}</span><div class="pips">${Array.from({ length: u.max }, (_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('')}</div>
        <button data-upg="${u.id}" ${max || lock || m.frags < cost ? 'disabled' : ''}>${lock ? 'Verrouillé' : max ? 'Maximum' : cost + ' ◆'}</button></div>`;
    }).join('') + '</div>';
    if (t === 'memoire') return '<div class="mems">' + Object.keys(AW.MEMORIES).map(k => { const d = AW.MEMORIES[k];
      return m.mem[k] ? `<div class="mem"><b>${d.title}</b><p>${esc(d.text)}</p>${d.unlock ? '<small>Élément éveillé : ' + AW.ELEMENTS[d.unlock].name + '</small>' : ''}</div>` : '<div class="mem off"><b>Souvenir manquant</b><p>…</p></div>'; }).join('') + '</div>';
    if (t === 'chrono') return '<p class="lead">Chaque boucle, les mêmes choses arrivent aux mêmes heures. Ce que tu as vu reste ici.</p><div class="chrono">' + AW.EVENTS.map(ev => {
      const k = m.known[ev.id], done = m.mem[ev.id], lock = ev.need && !m.mem[ev.need]; const pl = AW.PLACES[ev.place];
      if (!k) return `<div class="ev off"><time>?:??</time><b>???</b><span>Un événement que tu n'as pas encore vu.</span></div>`;
      return `<div class="ev${done ? ' done' : ''}"><time>${AW.fmt(ev.from)}<em>→ ${AW.fmt(ev.to)}</em></time><b>${ev.name}${ev.ancre ? ' <u>Ancre</u>' : ''}</b><span>${pl.name}${lock ? ' · <i class="lk">' + esc(ev.lock) + '</i>' : ''}${done ? ' · réussi au moins une fois' : ''}</span></div>`;
    }).join('') + '</div>';
    if (t === 'codex') {
      const p = Object.keys(AW.POWERS).map(k => { const d = AW.POWERS[k], seen = m.seen[k];
        const rec = d.fusion ? d.el.map(e => elChip(e)).join('+') : elChip(d.el[0]);
        return `<div class="cdx${seen ? '' : ' off'}">${rec}<b>${seen || !d.fusion ? d.name : '???'}</b><span>${seen || !d.fusion ? d.desc[0] : 'Fusion : deux pouvoirs niveau 3 de ces éléments.'}</span></div>`; }).join('');
      return '<p class="lead">Deux pouvoirs au niveau 3 peuvent fusionner. Les boucliers élémentaires ne cèdent qu\'à leur élément.</p><div class="grid">' + p + '</div>';
    }
    if (t === 'reglages') {
      const s = AW.settings, tg = (k, l) => `<label class="tg"><input type="checkbox" data-set="${k}" ${s[k] ? 'checked' : ''}> ${l}</label>`;
      return `<div class="sets">${tg('music', 'Musique')}${tg('sfx', 'Sons')}${tg('shake', 'Tremblements')}${tg('numbers', 'Chiffres de dégâts')}
        <label class="tg">Qualité <select data-sel="quality"><option value="auto">Auto</option><option value="low">Économie</option><option value="high">Haute</option></select></label>
        <label class="tg">Zoom <input type="range" min="0.75" max="1.3" step="0.05" data-rng="zoom" value="${s.zoom}"></label>
        <label class="tg">Taille des boutons <input type="range" min="0.8" max="1.3" step="0.05" data-rng="btnScale" value="${s.btnScale}"></label></div>
        <div class="codeRow"><button id="expBtn">Copier le code de sauvegarde</button><button id="impBtn">Importer un code</button><button id="rstBtn" class="danger">Tout effacer</button></div>
        <textarea id="codeTxt" rows="2" placeholder="Code de sauvegarde"></textarea><p class="small">Statistiques : ${m.stats.kills} ennemis effacés, ${m.stats.deaths} chutes, ${m.stats.bosses} boss, ${m.stats.fusions} fusions.</p>`;
    }
    return '';
  }
  function bindTab(t) {
    const body = $('hubBody');
    body.querySelectorAll('[data-upg]').forEach(b => b.onclick = () => {
      const u = AW.META.find(x => x.id === b.dataset.upg), lv = AW.upg(u.id), c = u.cost[lv];
      if (lv < u.max && AW.meta.frags >= c) { AW.meta.frags -= c; AW.meta.upg[u.id] = lv + 1; AW.saveMeta(); AW.audio.levelUp(); U.hub(); }
    });
    if (t !== 'reglages') return;
    const s = AW.settings;
    body.querySelectorAll('[data-set]').forEach(i => i.onchange = () => { s[i.dataset.set] = i.checked; AW.saveSettings(); AW.audio.sfxOn = s.sfx; AW.audio.musicOn = s.music; AW.audio.apply(); });
    body.querySelectorAll('[data-sel]').forEach(i => { i.value = s[i.dataset.sel]; i.onchange = () => { s[i.dataset.sel] = i.value; AW.saveSettings(); R.prMax = Math.min(window.devicePixelRatio || 1, i.value === 'low' ? 1 : 2); R.setPR(i.value === 'low' ? 0.9 : R.prMax); }; });
    body.querySelectorAll('[data-rng]').forEach(i => i.oninput = () => { s[i.dataset.rng] = +i.value; AW.saveSettings(); U.applyScale(); });
    $('expBtn').onclick = () => { const c = AW.exportCode(); $('codeTxt').value = c; try { navigator.clipboard.writeText(c); U.toast('Code copié'); } catch (e) { } };
    $('impBtn').onclick = () => { if (AW.importCode($('codeTxt').value)) { U.toast('Sauvegarde importée'); U.hub(); } else U.toast('Code invalide'); };
    $('rstBtn').onclick = () => { if (confirm('Effacer toute la progression ?')) { AW.resetMeta(); U.title(); } };
  }
  U.applyScale = () => document.documentElement.style.setProperty('--bs', AW.settings.btnScale || 1);

  // ---------- lancer une boucle ----------
  U.startLoop = function (m) {
    ['hub', 'results', 'title', 'ending'].forEach(i => show(i, false)); show('hud');
    $('feed').innerHTML = ''; AW.input.enabled = true; buildMini();
    G().start(m || mode);
  };

  // ---------- HUD ----------
  let miniBg = null, hudT = 0;
  function buildMini() {
    if (miniBg) return; const c = document.createElement('canvas'); c.width = c.height = 200; const x = c.getContext('2d');
    const S = 200 / 400, T = v => (v + 200) * S;
    x.fillStyle = '#0d0c18'; x.fillRect(0, 0, 200, 200);
    x.fillStyle = '#1d1b30'; for (const b of R.boxes) { if (b.water) continue; x.fillRect(T(b.x0), T(b.z0), (b.x1 - b.x0) * S, (b.z1 - b.z0) * S); }
    x.fillStyle = '#123050'; const rv = AW.RIVER; x.fillRect(0, T(rv.z0), 200, (rv.z1 - rv.z0) * S); x.fillStyle = '#2a2838'; for (const b of rv.bridges) x.fillRect(T(b - rv.bw), T(rv.z0), rv.bw * 2 * S, (rv.z1 - rv.z0) * S);
    for (const k in AW.PLACES) { const p = AW.PLACES[k]; if (!p.r) continue; x.strokeStyle = '#4a4070'; x.beginPath(); x.arc(T(p.x), T(p.z), p.r * S, 0, 7); x.stroke(); }
    miniBg = c;
  }
  function drawMini() {
    const cv = $('mini'), x = cv.getContext('2d'), g = G(), P = g.P; if (!P || !miniBg) return;
    const W = cv.width, zoom = 2.2, S = W / 400 * zoom; // la carte suit Elio
    x.save(); x.clearRect(0, 0, W, W); x.beginPath(); x.arc(W / 2, W / 2, W / 2, 0, 7); x.clip();
    x.translate(W / 2, W / 2); x.scale(zoom * W / 200, zoom * W / 200); x.translate(-(P.x + 200) / 2, -(P.z + 200) / 2);
    x.drawImage(miniBg, 0, 0);
    const T = v => (v + 200) / 2;
    // le Vide
    x.fillStyle = 'rgba(0,0,0,0.85)'; x.beginPath(); x.rect(-100, -100, 400, 400); x.arc(T(0), T(0), R.U.voidR.value / 2, 0, 7, true); x.fill();
    x.strokeStyle = '#ffffff'; x.lineWidth = 1.2; x.beginPath(); x.arc(T(0), T(0), R.U.voidR.value / 2, 0, 7); x.stroke();
    // événements
    if (!g.endless && g.phase === 'city') for (const ev of AW.EVENTS) {
      const s = g.ev[ev.id]; let px, pz; const pl = AW.PLACES[ev.place];
      if (ev.kind === 'convoy') { if (s.st !== 'active') continue; const t = s.trucks.find(e => !e.dead); if (!t) continue; px = t.x; pz = t.z; } else { px = pl.x; pz = pl.z; }
      const known = AW.meta.known[ev.id];
      if (s.st === 'open' || s.st === 'active') { x.fillStyle = ev.need && !AW.hasMem(ev.need) ? '#8a80b0' : '#ffd04a'; x.beginPath(); x.arc(T(px), T(pz), 3.2 + Math.sin(g.clock * 6), 0, 7); x.fill(); }
      else if (s.st === 'wait' && known) { x.strokeStyle = '#ffd04a88'; x.beginPath(); x.arc(T(px), T(pz), 2.5, 0, 7); x.stroke(); }
    }
    for (const e of g.enemies) { if (e.dead) continue; if (e.boss) { x.fillStyle = '#ff3d5a'; x.fillRect(T(e.x) - 2.5, T(e.z) - 2.5, 5, 5); } else if (e.elite) { x.fillStyle = AW.css(AW.ELEMENTS[e.shield || 'feu'].color); x.fillRect(T(e.x) - 1, T(e.z) - 1, 2, 2); } }
    if (g.ghost && g.ghost.visible) { x.fillStyle = '#6fa8ff'; x.beginPath(); x.arc(T(g.ghost.position.x), T(g.ghost.position.z), 1.6, 0, 7); x.fill(); }
    x.translate(T(P.x), T(P.z)); x.rotate(-P.face + Math.PI); x.fillStyle = '#fff'; x.beginPath(); x.moveTo(0, -3.5); x.lineTo(2.5, 2.5); x.lineTo(-2.5, 2.5); x.closePath(); x.fill();
    x.restore();
  }
  U.hud = function (dt) {
    const g = G(), P = g.P; if (!P || $('hud').hidden) return;
    hudT -= dt;
    const t = g.endless ? g.elapsed : g.remain;
    $('clock').textContent = g.phase === 'nul' ? '∞' : AW.fmt(t);
    $('clockBox').classList.toggle('late', !g.endless && g.remain < 60 && g.phase === 'city'); $('clockSub').textContent = g.endless ? 'SURVIE' : g.phase === 'nul' ? 'HORS DU TEMPS' : 'AVANT MINUIT';
    $('hpF').style.width = (100 * Math.max(0, P.hp) / P.maxHp) + '%'; $('hpTxt').textContent = Math.ceil(Math.max(0, P.hp)) + ' / ' + P.maxHp;
    $('xpF').style.width = (100 * P.xp / P.need) + '%'; $('lvl').textContent = 'NIV ' + P.lvl;
    const aw = $('bAwake'); aw.style.setProperty('--k', P.awT > 0 ? P.awT / 8 : P.aw / 100); aw.classList.toggle('ready', P.aw >= 100 && P.awT <= 0); aw.classList.toggle('active', P.awT > 0);
    $('bDash').style.setProperty('--k', Math.max(0, P.dashCd)); $('bDash').classList.toggle('cd', P.dashCd > 0);
    const b = g.boss; show('bossBar', !!b);
    if (b) { $('bossName').textContent = b.name + (b.invuln ? ' — INTOUCHABLE' : ''); $('bossF').style.width = (100 * Math.max(0, b.hp) / b.maxHp) + '%';
      $('bossS').style.width = b.shield ? (100 * b.shieldHp / b.shieldMax) + '%' : '0%'; $('bossS').style.background = b.shield ? AW.css(AW.ELEMENTS[b.shield].color) : ''; }
    drawMini(); arrow();
    if (hudT > 0) return; hudT = 0.25;
    $('powers').innerHTML = P.powers.map(p => { const d = AW.POWERS[p.id]; return `<span class="pw${d.fusion ? ' fu' : ''}">${d.el.map(e => elChip(e)).join('')}<b>${d.name}</b><em>${'•'.repeat(p.lv)}</em></span>`; }).join('')
      + (Object.keys(P.pas).length ? '<span class="pasl">' + Object.keys(P.pas).map(k => AW.PASSIVES[k].name + ' ' + P.pas[k]).join(' · ') + '</span>' : '');
    $('ancres').innerHTML = AW.ANCRES.map(k => `<i class="${P.ancres[k] ? 'on' : ''}" title="${k}"></i>`).join('');
    $('ancres').hidden = g.endless || !AW.hasMem('varek');
    $('rw').textContent = P.rewinds ? '⟲ ' + P.rewinds : '';
    // liste des événements à venir
    if (g.endless || g.phase !== 'city') { $('evList').innerHTML = ''; return; }
    const rows = [];
    for (const ev of AW.EVENTS) {
      const s = g.ev[ev.id], known = AW.meta.known[ev.id] || s.radio, pl = AW.PLACES[ev.place];
      if (s.st === 'done' || s.st === 'missed' || s.st === 'failed') continue;
      if (s.st === 'wait' && (!known || ev.from - g.remain < -0 && false)) { if (!known) continue; }
      if (s.st === 'wait' && g.remain - ev.from > 75) continue;
      const lock = ev.need && !AW.hasMem(ev.need);
      const st = s.st === 'wait' ? 'dans ' + AW.fmt(g.remain - ev.from) : s.st === 'active' ? 'EN COURS' : lock ? 'verrouillé' : 'jusqu\'à ' + AW.fmt(ev.to);
      rows.push(`<div class="er ${s.st}${lock ? ' lock' : ''}"><b>${ev.name}</b><span>${pl.name} · ${st}</span></div>`);
      if (rows.length >= 3) break;
    }
    $('evList').innerHTML = rows.join('');
  };
  function arrow() {
    const g = G(), P = g.P, a = $('arrow'); let best = null, bd = 1e9;
    if (!g.endless && g.phase === 'city') for (const ev of AW.EVENTS) {
      const s = g.ev[ev.id]; if (s.st !== 'open' && s.st !== 'active') continue;
      if (ev.need && !AW.hasMem(ev.need) && s.lockShown) continue;
      let px, pz; if (ev.kind === 'convoy') { const t = s.trucks && s.trucks.find(e => !e.dead); if (!t) continue; px = t.x; pz = t.z; } else { px = AW.PLACES[ev.place].x; pz = AW.PLACES[ev.place].z; }
      if (ev.kind === 'boss' && s.st === 'active' && g.boss) { px = g.boss.x; pz = g.boss.z; }
      const d = Math.hypot(px - P.x, pz - P.z); if (d < bd) { bd = d; best = [px, pz]; }
    }
    if (!best || bd < 16) { a.hidden = true; return; }
    a.hidden = false; const ang = Math.atan2(best[1] - P.z, best[0] - P.x), rr = Math.min(R.W, R.H) * 0.36;
    a.style.transform = `translate(${R.W / 2 + Math.cos(ang) * rr * 1.25}px,${R.H / 2 + Math.sin(ang) * rr}px) rotate(${ang}rad)`;
    a.dataset.d = Math.round(bd) + ' m';
  }

  // ---------- messages ----------
  U.feed = function (who, text) {
    const f = $('feed'), d = document.createElement('div'); d.className = 'fl'; d.innerHTML = (who ? `<b>${esc(who)}</b>` : '') + esc(text);
    f.appendChild(d); while (f.children.length > 3) f.removeChild(f.firstChild);
    setTimeout(() => d.classList.add('out'), 6500); setTimeout(() => d.remove(), 7200);
  };
  let banT = null;
  U.banner = function (txt, cls) { const b = $('banner'); b.textContent = txt; b.className = 'banner show ' + (cls || ''); clearTimeout(banT); banT = setTimeout(() => b.className = 'banner', 1700); };
  let toastT = null;
  U.toast = function (t) { const e = $('toast'); e.textContent = t; e.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('show'), 2000); };
  U.memoryPop = function (title, sub) { const e = $('memPop'); e.innerHTML = `<small>Souvenir gravé</small><b>${esc(title)}</b>${sub ? '<em>' + esc(sub) + '</em>' : ''}`; e.classList.remove('show'); void e.offsetWidth; e.classList.add('show'); };
  U.flash = function (c, a) { const f = $('flash'); f.style.background = c; f.style.transition = 'none'; f.style.opacity = a; requestAnimationFrame(() => { f.style.transition = 'opacity .35s'; f.style.opacity = 0; }); };
  U.hurtFlash = () => { const v = $('vignette'); v.classList.remove('hit'); void v.offsetWidth; v.classList.add('hit'); };
  U.rewindFx = () => { document.body.classList.add('rewind'); setTimeout(() => document.body.classList.remove('rewind'), 900); };

  // ---------- cartes ----------
  U.showDraft = function (cards) {
    const P = G().P; show('draft'); AW.input.reset();
    $('draftTitle').textContent = 'Niveau ' + P.lvl;
    $('cards').innerHTML = cards.map((c, i) => {
      let name, tag, desc, els = [];
      if (c.kind === 'heal') { name = 'Second souffle'; tag = 'SOIN'; desc = 'Rend tous tes PV.'; }
      else if (c.kind === 'frag') { name = 'Éclat de mémoire'; tag = 'MÉMOIRE'; desc = '+3 fragments à la fin de la boucle.'; }
      else if (c.kind === 'pas') { const d = AW.PASSIVES[c.id], lv = (P.pas[c.id] || 0) + 1; name = d.name; tag = lv === 1 ? 'TALENT' : 'NIV ' + lv; desc = d.desc; }
      else { const d = AW.POWERS[c.id], cur = P.powers.find(p => p.id === c.id), lv = cur ? cur.lv + 1 : 1; name = d.name; els = d.el; tag = c.kind === 'fusion' ? 'FUSION' : c.kind === 'new' ? 'NOUVEAU' : 'NIV ' + lv; desc = d.desc[lv - 1]; }
      const colr = els.length ? AW.css(AW.ELEMENTS[els[0]].color) : '#c8c0e8', col2 = els[1] ? AW.css(AW.ELEMENTS[els[1]].color) : colr;
      return `<button class="card ${c.kind}" data-i="${i}" style="--c:${colr};--c2:${col2}"><span class="tag">${tag}</span><span class="els">${els.map(e => elChip(e)).join('')}</span><b>${name}</b><p>${esc(desc)}</p>${els.length ? '<small>' + els.map(e => AW.ELEMENTS[e].name).join(' + ') + '</small>' : ''}</button>`;
    }).join('');
    $('cards').querySelectorAll('.card').forEach(b => b.onclick = () => { AW.audio.card(); G().choose(cards[+b.dataset.i]); });
    $('reroll').textContent = 'Relancer (' + P.rerolls + ')'; $('reroll').disabled = P.rerolls <= 0;
  };
  U.hideDraft = () => show('draft', false);

  // ---------- dialogues ----------
  let dq = [], dcb = null, prevState = null;
  U.dialog = function (lines, cb) {
    if (!lines || !lines.length) { if (cb) cb(); return; }
    dq = lines.slice(); dcb = cb || null;
    const g = G(); if (g.state === 'run') { prevState = 'run'; g.state = 'dialog'; } else prevState = null;
    show('dialog'); AW.input.reset(); next();
  };
  function next() {
    if (!dq.length) { show('dialog', false); const g = G(); if (prevState && g.state === 'dialog') g.state = prevState; const c = dcb; dcb = null; if (c) c(); return; }
    const [who, txt] = dq.shift(); $('dWho').textContent = who; $('dWho').hidden = !who; $('dTxt').textContent = txt; $('dialog').classList.toggle('narr', !who);
  }

  // ---------- pause ----------
  U.togglePause = function () {
    const g = G();
    if (g.state === 'run') { g.state = 'pause'; show('pause'); AW.input.reset(); pauseInfo(); }
    else if (g.state === 'pause') { g.state = 'run'; show('pause', false); }
  };
  function pauseInfo() {
    const g = G(), P = g.P;
    $('pauseInfo').innerHTML = `<p>Boucle ${AW.meta.loops + 1} · ${g.endless ? 'temps ' + AW.fmt(g.elapsed) : 'il reste ' + AW.fmt(g.remain)} · ${P.kills} ennemis effacés</p>` +
      '<div class="chrono small">' + (g.endless ? '' : AW.EVENTS.map(ev => { const s = g.ev[ev.id], k = AW.meta.known[ev.id] || s.radio; const st = { wait: 'à venir', open: 'ouvert', active: 'en cours', done: 'réussi', missed: 'manqué', failed: 'échoué' }[s.st];
        return k ? `<div class="ev ${s.st === 'done' ? 'done' : ''}"><time>${AW.fmt(ev.from)}</time><b>${ev.name}</b><span>${AW.PLACES[ev.place].name} · ${st}</span></div>` : ''; }).join('')) + '</div>';
  }

  // ---------- fin de boucle ----------
  U.showResults = function (d) {
    show('hud', false); show('draft', false); show('pause', false); AW.input.enabled = false;
    if (d.reason === 'victory') return U.ending(d);
    show('results');
    const T = { erase: ['MINUIT', 'Le Vide a effacé Néo-Valcor. La boucle recommence.'], death: ['TU ES TOMBÉ', 'Le Noyau te ramène à 23 h 50.'], quit: ['BOUCLE ABANDONNÉE', 'Tu lâches prise. Le temps te rattrape.'] }[d.reason] || ['FIN', ''];
    if (G().endless) { T[0] = 'BOUCLE INFINIE'; T[1] = 'Tu as tenu ' + AW.fmt(d.survived) + '. Record : ' + AW.fmt(AW.meta.best.endless) + '.'; }
    $('resTitle').textContent = T[0]; $('resSub').textContent = T[1];
    $('resStats').innerHTML = [['Temps', AW.fmt(d.survived)], ['Niveau', d.lvl], ['Ennemis', d.kills], ['Événements', d.ev], ['Ancres', d.ancres + ' / 3']].map(a => `<div><small>${a[0]}</small><b>${a[1]}</b></div>`).join('') + `<div class="fr"><small>Fragments</small><b>+${d.frags} ◆</b></div>`;
    $('resMem').innerHTML = d.mem.length ? '<h3>Souvenirs gravés</h3>' + d.mem.map(k => { const m = AW.MEMORIES[k]; return `<div class="mem"><b>${m.title}</b><p>${esc(m.text)}</p>${m.unlock ? '<small>Élément éveillé : ' + AW.ELEMENTS[m.unlock].name + '</small>' : ''}</div>`; }).join('') : '<p class="small">Aucun nouveau souvenir. Mais tu sais où tu vas, maintenant.</p>';
  };
  U.ending = function (d) {
    show('ending'); AW.audio.music('menu');
    $('endStats').textContent = `${AW.meta.loops} boucles · ${AW.meta.stats.kills} ennemis effacés · ${AW.meta.stats.fusions} fusions`;
  };

  // ---------- démarrage ----------
  U.boot = function () {
    U.applyScale(); AW.audio.sfxOn = AW.settings.sfx; AW.audio.musicOn = AW.settings.music;
    R.init($('c')); R.initNums($('nums')); AW.input.init();
    $('tContinue').onclick = U.enter; $('title').onclick = e => { if (e.target === $('title')) U.enter(); };
    $('goBtn').onclick = () => { AW.audio.ui(); U.startLoop(mode); };
    $('dialog').onclick = () => { AW.audio.ui(); next(); };
    $('reroll').onclick = () => G().reroll();
    $('pauseBtn').onclick = () => U.togglePause();
    $('resume').onclick = () => U.togglePause();
    $('quitLoop').onclick = () => { show('pause', false); G().state = 'run'; G().endLoop('quit'); };
    $('resHub').onclick = () => { AW.audio.ui(); U.hub(); };
    $('resAgain').onclick = () => { AW.audio.ui(); show('results', false); U.startLoop(G().endless ? 'endless' : 'loop'); };
    $('endBtn').onclick = () => { AW.audio.ui(); U.hub(); };
    document.addEventListener('visibilitychange', () => { if (document.hidden && G().state === 'run') U.togglePause(); });
    U.title();
    let last = performance.now(), acc = 0, frames = 0;
    const loop = now => {
      requestAnimationFrame(loop);
      let dt = Math.min(0.05, (now - last) / 1000); last = now;
      const g = G();
      if (g.state === 'idle') { g.idleFrame(dt); }
      else g.update(dt);
      R.frame(g.state === 'run' || g.state === 'idle' || g.state === 'dying' || g.state === 'erasing' ? dt : 0);
      // résolution dynamique selon les FPS
      acc += dt; frames++;
      if (acc > 1.5 && AW.settings.quality !== 'high') { const fps = frames / acc; if (fps < 45) R.setPR(R.pr - 0.15); else if (fps > 57) R.setPR(R.pr + 0.1); acc = 0; frames = 0; }
      else if (acc > 1.5) { acc = 0; frames = 0; }
    };
    requestAnimationFrame(loop);
    if ('serviceWorker' in navigator && location.protocol === 'https:' && !/claude|anthropic/.test(location.host)) navigator.serviceWorker.register('sw.js').catch(() => { });
  };
  window.addEventListener('load', () => U.boot());
})();
