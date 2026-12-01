// AWAKENING — interface : titre, emplacements, menu (personnage, pouvoirs, compétences, équipement, missions, carte, succès, options), dialogues, modes
(function () {
  const $ = AW.$, hex = AW.hex, fmt = AW.fmt, V = AW.V;
  const S = () => AW.save;
  const UI = AW.ui = {
    screens: ['title', 'slots', 'modes', 'pauseS', 'dialog', 'defeat'],
    show(id) { this.screens.forEach(s => { $(s).hidden = s !== id; }); const inGame = id === null || id === 'dialog'; $('hud').hidden = !inGame || AW.game.mode === 'menu'; $('controls').hidden = id !== null || AW.game.mode === 'menu'; AW.input.reset(); this.cur = id; },

    // ---------- écran titre ----------
    title() {
      const G = AW.game; G.mode = 'menu'; G.menuOpen = false; AW.audio.music('menu');
      if (!AW.save) { AW.save = AW.newSave(); }
      G.loadRegion('ville', V(0, 0, 0)); G.cam.yaw = 0.6; G.cam.pitch = 0.05; G.cam.dist = 5;
      const last = AW.lastSlot(), info = last >= 0 ? AW.slotInfo(last) : null;
      $('bContinue').hidden = !info; if (info) $('bContinue').querySelector('small').textContent = `EMPLACEMENT ${last + 1} · NIV. ${info.level} · ${AW.REGIONS[info.region].name}`;
      this.show('title');
    },
    slots(mode) {
      const B = $('slotList'); B.innerHTML = '';
      for (let i = 0; i < 3; i++) {
        const info = AW.slotInfo(i); const d = document.createElement('div'); d.className = 'slot';
        d.innerHTML = info ? `<b>EMPLACEMENT ${i + 1}</b><span>Niv. ${info.level} · ${AW.STAGES[info.stage].name} · Chapitre ${Math.min(info.chapter + 1, AW.CHAPTERS.length)} · ${AW.REGIONS[info.region].name}</span><small>${Math.round(info.time / 60)} min · ${new Date(info.updated).toLocaleDateString('fr-FR')}</small><div class="row"><button class="btn" data-play="${i}">JOUER</button><button class="btn ghost" data-del="${i}">EFFACER</button></div>`
          : `<b>EMPLACEMENT ${i + 1}</b><span>Vide</span><div class="row"><button class="btn" data-new="${i}">NOUVELLE PARTIE</button></div>`;
        B.appendChild(d);
      }
      B.querySelectorAll('[data-play]').forEach(b => b.onclick = () => { AW.audio.ui(); this.startSlot(+b.dataset.play, false); });
      B.querySelectorAll('[data-new]').forEach(b => b.onclick = () => { AW.audio.ui(); this.startSlot(+b.dataset.new, true); });
      B.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { if (b.dataset.armed) { AW.deleteSlot(+b.dataset.del); this.slots(); } else { b.dataset.armed = 1; b.textContent = 'CONFIRMER ?'; } });
      $('impBtn').onclick = () => { try { const i = [0, 1, 2].find(k => !AW.slotInfo(k)); AW.slot = i === undefined ? 2 : i; AW.importSave($('impCode').value); this.slots(); $('impMsg').textContent = `Sauvegarde importée dans l'emplacement ${AW.slot + 1}.`; } catch (e) { $('impMsg').textContent = 'Code invalide.'; } };
      this.show('slots');
    },
    startSlot(i, fresh) { AW.useSlot(i, fresh); AW.setLastSlot(i); this.startStory(fresh); },
    startStory(fresh) {
      const G = AW.game, s = S(); G.mode = 'story'; G.modeHooks = null; G.onBossDefeat = null;
      if (G.player) { G.player.destroy(); G.player = null; }
      G.loadRegion(s.region, s.pos ? V(...s.pos) : null);
      this.show(null);
      if (fresh) setTimeout(() => this.dialog([['elio', 'Néo-Valcor. 23 h 40. Encore une livraison et je rentre.'], ['mara', 'Elio, c\'est Mara. Le colis va sur le toit du grand immeuble au nord-est. Suis la colonne dorée.'], ['elio', 'Joystick pour bouger, SAUT pour sauter. Je connais, merci.']], () => this.tutorial()), 600);
    },
    tutorial() { AW.game.toast('Glisse à droite pour tourner la caméra · FRAPPE / LOURD pour attaquer · ESQUIVE pour rouler'); },

    // ---------- modes ----------
    modes() {
      if (!AW.save || AW.slot === null) { const last = AW.lastSlot(); if (last >= 0 && AW.slotInfo(last)) AW.useSlot(last, false); else { this.slots(); return; } }
      const s = S(), R = s.records;
      const cards = [
        ['explore', 'EXPLORATION LIBRE', 'Parcours les régions découvertes, missions secondaires, fragments et coffres.', '', true],
        ['training', 'ARÈNE D\'ENTRAÎNEMENT', 'Teste tes pouvoirs et combinaisons. Énergie infinie, mannequins, boss vaincus.', '', true],
        ['bossrush', 'BOSS RUSH', 'Enchaîne tous les boss vaincus. +30% de vie entre chaque.', R.bossrush ? `RECORD ${Math.floor(R.bossrush / 60)}:${String(R.bossrush % 60).padStart(2, '0')}` : '', s.bosses.length >= 2],
        ['survival', 'SURVIE', 'Des vagues infinies de plus en plus fortes.', R.survival ? `RECORD : VAGUE ${R.survival}` : '', s.stage >= 1],
        ...AW.CHALLENGES.map((c, i) => ['ch' + i, 'DÉFI · ' + c.name.toUpperCase(), c.desc, (s.records['ch' + i] ? 'RÉUSSI ✓' : `+${c.sp} PTS`), s.stage >= 1]),
      ];
      $('modeList').innerHTML = cards.map(([id, n, d, r, ok]) => `<button class="mode" data-m="${id}" ${ok ? '' : 'disabled'}><b>${n}</b><span>${ok ? d : 'Avance dans l\'histoire pour débloquer.'}</span><i>${r}</i></button>`).join('');
      $('modeList').querySelectorAll('[data-m]').forEach(b => b.onclick = () => { AW.audio.ui(); this.startMode(b.dataset.m); });
      this.show('modes');
    },
    startMode(m) {
      const G = AW.game, s = S(); G.modeHooks = null; G.onBossDefeat = null; if (G.player) { G.player.destroy(); G.player = null; }
      if (m === 'explore') { G.mode = 'explore'; G.loadRegion(s.region); this.show(null); return; }
      G.mode = m.startsWith('ch') ? 'challenge' : m;
      $('objective').hidden = false; $('objective').textContent = { survival: 'Survie : tiens le plus longtemps possible', bossrush: 'Boss Rush : enchaîne les boss', training: 'Arène d\'entraînement : teste tout librement' }[m] || '';
      if (m === 'training') {
        G.loadRegion('arene'); ['mannequin', 'mannequin'].forEach((t, i) => G.spawnEnemy(t, V(i ? 6 : -6, 0, -6)));
        G.modeHooks = { inf: true, update() { if (this.inf) { G.player.en = G.player.maxEn; G.player.awaken = Math.max(G.player.awaken, 99.9); for (const k in G.player.cds) G.player.cds[k] = Math.min(G.player.cds[k], 0.3); } } };
        this.trainPanel(true);
      } else this.trainPanel(false);
      if (m === 'survival') {
        G.loadRegion('arene'); const H = G.modeHooks = { wave: 0, next() { this.wave++; G.banner('VAGUE ' + this.wave, 'wave'); const pool = ['soldat', 'eclaireur', 'tireur', 'colosse', 'goule', 'spectre', 'chasseur', 'aberration', 'ombre']; const n = Math.min(8, 2 + Math.floor(this.wave / 2)); for (let i = 0; i < n; i++) { const e = G.spawnEnemy(pool[Math.min(pool.length - 1, Math.floor(Math.random() * (2 + this.wave / 2)))], V(Math.cos(i) * 20, 0, Math.sin(i) * 20), s.level + Math.floor(this.wave / 2)); } if (this.wave % 5 === 0) { const bs = s.bosses.length ? s.bosses : ['golem']; G.spawnEnemy(bs[(this.wave / 5 - 1) % bs.length], V(0, 0, -20), s.level); } },
          onKill() { if (G.enemies.every(e => !e.alive)) { const p = G.player; p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.2); setTimeout(() => this.next(), 1500); if (this.wave > (s.records.survival || 0)) s.records.survival = this.wave; if (this.wave >= 15) G.achieve('survival15'); } } };
        setTimeout(() => H.next(), 1000);
      }
      if (m === 'bossrush') {
        G.loadRegion('vide'); const list = AW.CHAPTERS.flatMap(c => c.missions).filter(x => x.type === 'boss' && s.bosses.includes(x.boss)).map(x => x.boss);
        const H = G.modeHooks = { i: -1, t0: G.time, next() { this.i++; if (this.i >= list.length) { const tm = Math.round(G.time - this.t0); if (!s.records.bossrush || tm < s.records.bossrush) s.records.bossrush = tm; G.achieve('bossrush'); AW.writeSave(); UI.result('BOSS RUSH TERMINÉ', `${list.length} boss en ${Math.floor(tm / 60)} min ${tm % 60} s`); return; } const b = G.spawnEnemy(list[this.i], V(0, 0, -15), s.level); G.boss = b; G.bossIntro(b); } };
        G.onBossDefeat = () => { const p = G.player; p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.3); p.en = p.maxEn; setTimeout(() => H.next(), 2200); };
        setTimeout(() => H.next(), 800);
      }
      if (m.startsWith('ch')) {
        const ci = +m.slice(2), C = AW.CHALLENGES[ci]; G.loadRegion(C.region);
        const H = G.modeHooks = { wave: -1, t: C.time || 0, hurt: false, juggleMax: 0, next() { this.wave++; if (this.wave >= C.waves.length) return this.win(); C.waves[this.wave].forEach((t, i) => G.spawnEnemy(t, V(Math.cos(i * 2) * 14, 0, Math.sin(i * 2) * 14 - 10), s.level)); G.banner('VAGUE ' + (this.wave + 1), 'wave'); },
          win() { if (this.done) return; this.done = true; if (!s.records['ch' + ci]) { s.records['ch' + ci] = 1; s.sp += C.sp; } AW.writeSave(); UI.result('DÉFI RÉUSSI', C.name + ' · +' + C.sp + ' points de compétence'); },
          lose(r) { if (this.done) return; this.done = true; UI.result('DÉFI ÉCHOUÉ', r); },
          onKill() { if (G.enemies.every(e => !e.alive)) setTimeout(() => this.next(), 1000); },
          update(dt) { const p = G.player; if (C.rule === 'nopowers') { ['p1', 'p2', 'p3', 'awaken', 'ult'].forEach(k => { delete AW.input.pressed[k]; }); } if (C.time) { this.t -= dt; $('objective').textContent = `${C.name} · ${Math.max(0, Math.ceil(this.t))} s`; if (this.t <= 0) this.lose('Temps écoulé'); } if (C.rule === 'nohit' && p.hp < p.maxHp - 0.5) this.lose('Tu as été touché'); if (C.rule === 'juggle') { G.enemies.forEach(e => { this.juggleMax = Math.max(this.juggleMax, e.juggle || 0); }); $('objective').textContent = `Jongle : ${this.juggleMax} / 12`; if (this.juggleMax >= 12) this.win(); } } };
        $('objective').hidden = false; $('objective').textContent = C.desc;
        setTimeout(() => H.next(), 1000);
      }
      this.show(null);
    },
    trainPanel(on) {
      const el = $('trainPanel'); el.hidden = !on; if (!on) return;
      const s = S(); const list = ['soldat', 'eclaireur', 'colosse', 'tireur', 'drone', 'chasseur', 'goule', 'spectre', 'aberration', 'ombre', 'mannequin', ...s.bosses];
      el.innerHTML = `<select id="trSel">${list.map(t => `<option value="${t}">${(AW.ENEMIES[t] || AW.BOSSES[t]).name}</option>`).join('')}</select><button class="btn sm" id="trAdd">+ AJOUTER</button><button class="btn sm ghost" id="trClr">VIDER</button><button class="btn sm ghost" id="trInf">ÉNERGIE ∞ : OUI</button>`;
      const G = AW.game;
      $('trAdd').onclick = () => { const t = $('trSel').value; const e = G.spawnEnemy(t, G.player.pos.clone().add(G.player.facing().multiplyScalar(10)), s.level); if (e && e.boss) { G.boss = e; G.bossBar(e); } };
      $('trClr').onclick = () => { G.enemies.forEach(e => { e.alive = false; e.dead = true; e.root.visible = false; e.st = 5; }); G.boss = null; G.bossBar(null); };
      $('trInf').onclick = () => { G.modeHooks.inf = !G.modeHooks.inf; $('trInf').textContent = 'ÉNERGIE ∞ : ' + (G.modeHooks.inf ? 'OUI' : 'NON'); };
    },
    result(title, txt) { const G = AW.game; G.menuOpen = true; $('defTitle').textContent = title; $('defTxt').textContent = txt; $('defRetry').hidden = true; this.show('defeat'); },
    defeat() {
      const G = AW.game; G.menuOpen = true; $('defTitle').textContent = 'K.O.'; $('defTxt').textContent = 'Le Noyau refuse de s\'éteindre. Tu peux te relever.'; $('defRetry').hidden = false;
      if (G.modeHooks && G.modeHooks.lose) { G.modeHooks.lose('Tu es tombé'); return; }
      this.show('defeat');
    },

    // ---------- dialogues ----------
    dialog(lines, done) {
      const G = AW.game; G.menuOpen = true; let i = 0; const box = $('dbox');
      const step = () => {
        if (i >= lines.length) { G.menuOpen = false; this.show(null); $('dialog').onclick = null; done && done(); return; }
        const [who, txt] = lines[i++]; const sp = AW.SPEAKERS[who] || { name: who, color: '#fff' };
        $('dWho').textContent = sp.name; box.style.setProperty('--spk', sp.color); $('dTxt').textContent = txt; AW.audio.ui();
      };
      $('dialog').onclick = (e) => { if (e.target.id !== 'skipD') step(); };
      $('skipD').onclick = (e) => { e.stopPropagation(); i = lines.length; step(); };
      this.show('dialog'); step();
    },

    // ---------- menu pause ----------
    pause(tab, travelTo) {
      const G = AW.game; if (G.mode === 'menu' || this.cur === 'dialog') return;
      G.menuOpen = true; this.tab = tab || this.tab || 'perso'; this.travelTo = travelTo; this.show('pauseS'); this.renderTab();
      document.querySelectorAll('#pauseS [data-tab]').forEach(b => b.onclick = () => { AW.audio.ui(); this.tab = b.dataset.tab; this.renderTab(); });
      $('pResume').onclick = () => this.resume();
    },
    resume() { const G = AW.game; G.menuOpen = false; if (G.player) G.player.refreshStats(); this.show(null); },
    renderTab() {
      document.querySelectorAll('#pauseS [data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === this.tab));
      const B = $('pBody'), s = S(), p = AW.game.player; this['tab_' + this.tab](B, s, p);
    },
    tab_perso(B, s, p) {
      const st = AW.playerStats();
      const rows = [['hp', 'Santé', `${fmt(st.hp)} PV`], ['en', 'Énergie', `${fmt(st.en)} · ${st.regen.toFixed(1)}/s`], ['pow', 'Puissance', `×${(st.pow / 10).toFixed(2)}`], ['def', 'Défense', `−${Math.round(st.def * 100)}% dégâts`], ['spd', 'Vitesse', `×${st.spd.toFixed(2)}`], ['crit', 'Critique', `${Math.round(st.crit * 100)}% · ×${st.critDmg.toFixed(1)}`]];
      B.innerHTML = `<div class="kv big"><span>${AW.STAGES[s.stage].name}</span><span>NIV. ${s.level}</span></div><div class="bar xp"><i style="width:${s.xp / AW.xpNeed(s.level) * 100}%"></i></div><p class="small">${AW.STAGES[s.stage].passive}</p>
        <div class="kv"><span>Points de caractéristiques</span><span>${s.points || 0}</span></div>` +
        rows.map(([k, n, v]) => `<div class="stat"><span><b>${n}</b><small>${v}</small></span><span class="v">${s.stats[k]}</span><button class="plus" data-k="${k}" ${s.points ? '' : 'disabled'} aria-label="Ajouter un point en ${n}">+</button></div>`).join('') +
        `<div class="kv"><span>Fragments du Noyau</span><span>${s.fragments}</span></div><div class="kv"><span>Combinaisons découvertes</span><span>${s.combosFound.length} / ${AW.COMBOS.length}</span></div>`;
      B.querySelectorAll('.plus').forEach(b => b.onclick = () => { if (!s.points) return; s.points--; s.stats[b.dataset.k]++; AW.audio.ui(); this.renderTab(); });
    },
    tab_pouvoirs(B, s) {
      const els = AW.elementsUnlocked();
      if (!els.length) { B.innerHTML = '<p class="small">Ton pouvoir dort encore. Continue l\'histoire.</p>'; return; }
      const el = this.pel && els.includes(this.pel) ? this.pel : s.element; this.pel = el;
      const E = AW.ELEMENTS[el], lo = s.loadout[el] || (s.loadout[el] = []);
      const abs = AW.ABILITIES.filter(a => a.el === el);
      B.innerHTML = `<div class="chips">${els.map(e => `<button class="chip${e === el ? ' on' : ''}" data-el="${e}" style="--c:${hex(AW.ELEMENTS[e].color)}">${AW.ELEMENTS[e].icon} ${AW.ELEMENTS[e].name}</button>`).join('')}</div>
        <p class="small">Équipe jusqu'à 3 capacités par élément (boutons ①②③). Change d'élément en combat avec le bouton ÉLÉMENT. Enchaîne deux éléments différents en moins de 2,5 s pour une COMBINAISON.</p>
        <div class="lbl">ÉQUIPÉ</div><div class="chips">${[0, 1, 2].map(i => `<span class="chip slot">${i + 1} · ${lo[i] ? AW.AB[lo[i]].name : '—'}</span>`).join('')}</div>
        <div class="lbl">CAPACITÉS</div>` + abs.map(a => { const un = s.unlocked.includes(a.id), eq = lo.includes(a.id); return `<div class="ab${un ? '' : ' lock'}" style="--c:${hex(E.color)}"><span><b>${a.name}</b><small>${a.desc}</small><small>${a.cost} énergie · recharge ${a.cd} s</small></span>${un ? `<button class="btn sm${eq ? ' ghost' : ''}" data-eq="${a.id}">${eq ? 'RETIRER' : 'ÉQUIPER'}</button>` : '<i>COMPÉTENCES</i>'}</div>`; }).join('') +
        `<div class="lbl">COMBINAISONS CONNUES</div>` + AW.COMBOS.map(c => { const k = s.combosFound.includes(c.id); return `<div class="ab${k ? '' : ' lock'}"><span><b>${k ? c.name : '???'}</b><small>${AW.ELEMENTS[c.a].icon} ${AW.ELEMENTS[c.a].name} + ${AW.ELEMENTS[c.b].icon} ${AW.ELEMENTS[c.b].name}${k ? ' · ' + c.desc : ''}</small></span></div>`; }).join('');
      B.querySelectorAll('[data-el]').forEach(b => b.onclick = () => { this.pel = b.dataset.el; this.renderTab(); });
      B.querySelectorAll('[data-eq]').forEach(b => b.onclick = () => { const id = b.dataset.eq; if (lo.includes(id)) lo.splice(lo.indexOf(id), 1); else { if (lo.length >= 3) lo.shift(); lo.push(id); } AW.audio.ui(); this.renderTab(); });
    },
    tab_comp(B, s) {
      const els = AW.elementsUnlocked();
      if (!els.length) { B.innerHTML = '<p class="small">Aucun élément éveillé pour l\'instant.</p>'; return; }
      const el = this.cel && els.includes(this.cel) ? this.cel : s.element; this.cel = el; const E = AW.ELEMENTS[el], u = s.upgrades[el] || (s.upgrades[el] = []);
      const abs = AW.ABILITIES.filter(a => a.el === el);
      B.innerHTML = `<div class="kv big"><span>Points de compétence</span><span>${s.sp}</span></div><div class="chips">${els.map(e => `<button class="chip${e === el ? ' on' : ''}" data-el="${e}" style="--c:${hex(AW.ELEMENTS[e].color)}">${AW.ELEMENTS[e].icon} ${AW.ELEMENTS[e].name}</button>`).join('')}</div>
        <p class="small">Maîtrise ${E.name} : ${Math.min(5, Math.floor((s.mastery[el] || 0) / 25))}/5 (+5% de dégâts par niveau, monte en utilisant l'élément).</p><div class="lbl" style="color:${hex(E.color)}">CAPACITÉS</div>` +
        abs.map((a, i) => { const un = s.unlocked.includes(a.id), prev = i === 0 || s.unlocked.includes(abs[i - 1].id), cost = AW.ABILITY_COST[i]; return `<div class="node${un ? ' got' : ''}" style="--c:${hex(E.color)}"><span><b>${a.name}</b><small>${a.desc}</small></span>${un ? '<i>✓</i>' : `<button class="btn sm" data-ab="${a.id}" data-c="${cost}" ${prev && s.sp >= cost ? '' : 'disabled'}>${cost} PT</button>`}</div>`; }).join('') +
        `<div class="lbl" style="color:${hex(E.color)}">AMÉLIORATIONS</div>` +
        AW.TREE_UPG.map(n => { const got = u.includes(n.id), ok = !n.req || u.includes(n.req); const desc = n.id === 'passive' ? E.passive : n.desc; return `<div class="node${got ? ' got' : ''}" style="--c:${hex(E.color)}"><span><b>${n.name}</b><small>${desc}</small></span>${got ? '<i>✓</i>' : `<button class="btn sm" data-up="${n.id}" data-c="${n.cost}" ${ok && s.sp >= n.cost ? '' : 'disabled'}>${n.cost} PT</button>`}</div>`; }).join('');
      B.querySelectorAll('[data-el]').forEach(b => b.onclick = () => { this.cel = b.dataset.el; this.renderTab(); });
      B.querySelectorAll('[data-ab]').forEach(b => b.onclick = () => { const c = +b.dataset.c; if (s.sp < c) return; s.sp -= c; s.unlocked.push(b.dataset.ab); const lo = s.loadout[el] || (s.loadout[el] = []); if (lo.length < 3) lo.push(b.dataset.ab); AW.audio.levelUp(); this.renderTab(); });
      B.querySelectorAll('[data-up]').forEach(b => b.onclick = () => { const c = +b.dataset.c; if (s.sp < c) return; s.sp -= c; u.push(b.dataset.up); AW.audio.levelUp(); this.renderTab(); });
    },
    tab_equip(B, s) {
      const slots = [['tenue', 'Tenue'], ['gants', 'Gants'], ['accessoire', 'Accessoire'], ['relique', 'Relique']];
      B.innerHTML = slots.map(([k, n]) => { const id = s.equip[k], it = id && AW.IT[id]; const inv = s.inventory.filter(x => AW.IT[x] && AW.IT[x].slot === k);
        return `<div class="lbl">${n.toUpperCase()}</div><div class="chips">${inv.length ? inv.map(x => `<button class="chip${x === id ? ' on' : ''}" data-it="${x}" data-s="${k}">${AW.IT[x].name}</button>`).join('') : '<span class="small">Rien pour l\'instant : explore, ouvre des coffres, bats des boss.</span>'}</div>${it ? `<p class="small">${it.desc}</p>` : ''}`; }).join('');
      B.querySelectorAll('[data-it]').forEach(b => b.onclick = () => { const k = b.dataset.s; s.equip[k] = s.equip[k] === b.dataset.it && k !== 'tenue' ? null : b.dataset.it; AW.audio.ui(); if (AW.game.player) { AW.game.player.refreshStats(); AW.game.player.applyLook(); } this.renderTab(); });
    },
    tab_missions(B, s) {
      const cur = AW.game.currentMission();
      B.innerHTML = '<div class="lbl">HISTOIRE</div>' + AW.CHAPTERS.map((c, ci) => `<div class="mis${ci < s.chapter ? ' done' : ci === s.chapter ? ' cur' : ' lock'}"><b>Chapitre ${ci + 1} · ${ci <= s.chapter ? c.title : '???'}</b><small>${ci <= s.chapter ? AW.REGIONS[c.region].name : ''}</small>${ci === s.chapter && cur ? `<span>▸ ${cur.title} : ${cur.obj || ''}</span>` : ''}</div>`).join('') +
        '<div class="lbl">MISSIONS SECONDAIRES</div>' + Object.entries(AW.SIDE).filter(([r]) => s.regionsSeen.includes(r)).flatMap(([r, list]) => list.map(m => `<div class="mis${s.sideDone.includes(m.id) ? ' done' : ''}"><b>${m.title}</b><small>${AW.REGIONS[r].name} · colonne turquoise${m.reward && m.reward.item ? ' · récompense : ' + AW.IT[m.reward.item].name : ''}</small></div>`)).join('');
    },
    tab_carte(B, s) {
      const cur = AW.game.currentMission(); const G = AW.game;
      B.innerHTML = `<p class="small">Voyage instantané vers les régions découvertes.${this.travelTo ? ' Le portail mène à ' + AW.REGIONS[this.travelTo].name + '.' : ''}</p>` + AW.REGION_ORDER.map((r, i) => {
        const R = AW.REGIONS[r], seen = s.regionsSeen.includes(r) || r === this.travelTo, here = G.region === r;
        const reach = seen || (cur && cur.region === r);
        return `<div class="reg${here ? ' here' : ''}${reach ? '' : ' lock'}" style="--c:${hex(R.accent)}"><span><b>${reach ? R.name : '???'}</b><small>${reach ? R.sub + ' · niveau ' + R.level : 'Inexplorée'}${cur && cur.region === r ? ' · ★ MISSION' : ''}</small></span>${here ? '<i>ICI</i>' : reach && G.mode !== 'challenge' && G.mode !== 'bossrush' && G.mode !== 'survival' && G.mode !== 'training' ? `<button class="btn sm" data-go="${r}">Y ALLER</button>` : ''}</div>`;
      }).join('');
      B.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { AW.audio.ui(); this.resume(); G.loadRegion(b.dataset.go); s.region = b.dataset.go; s.pos = null; AW.writeSave(); });
    },
    tab_succes(B, s) {
      B.innerHTML = `<div class="kv"><span>Succès</span><span>${s.ach.length} / ${AW.ACHIEVEMENTS.length}</span></div>` + AW.ACHIEVEMENTS.map(([id, n, d]) => `<div class="mis${s.ach.includes(id) ? ' done' : ''}"><b>${n}</b><small>${d}</small></div>`).join('');
    },
    tab_options(B, s) {
      const st = AW.settings; const seg = (k, labels) => `<div class="seg">${labels.map((l, i) => `<button data-set="${k}" data-v="${i}" class="${(+st[k]) === i ? 'on' : ''}">${l}</button>`).join('')}</div>`;
      B.innerHTML = `<div class="opt"><b>Qualité graphique</b>${seg('quality', ['BASSE', 'MOYENNE', 'HAUTE', 'ULTRA'])}</div>
        <div class="opt"><b>Difficulté</b>${seg('diff', ['FACILE', 'NORMALE', 'DIFFICILE'])}</div>
        <div class="opt"><b>Musique</b>${seg('music', ['NON', 'OUI'])}</div><div class="opt"><b>Effets sonores</b>${seg('sfx', ['NON', 'OUI'])}</div>
        <div class="opt"><b>Tremblements d'écran</b>${seg('shake', ['NON', 'OUI'])}</div><div class="opt"><b>Inverser l'axe vertical</b>${seg('invertY', ['NON', 'OUI'])}</div>
        <div class="opt"><b>Sensibilité caméra</b><input type="range" id="sens" min="0.4" max="2.2" step="0.1" value="${st.sens}"></div>
        <div class="opt"><b>Taille des boutons</b><input type="range" id="bsz" min="0.75" max="1.35" step="0.05" value="${st.btnScale}"></div>
        <div class="opt"><b>Disposition des boutons</b><div class="seg"><button id="lay">DÉPLACER</button><button id="layR">RÉINITIALISER</button></div></div>
        <div class="lbl">SAUVEGARDE · EMPLACEMENT ${AW.slot + 1}</div><div class="seg"><button id="svNow">SAUVEGARDER</button><button id="svExp">EXPORTER</button></div><textarea id="svCode" readonly></textarea><p class="small" id="svMsg"></p>
        <div class="seg"><button id="toTitle">QUITTER VERS LE TITRE</button></div>`;
      B.querySelectorAll('[data-set]').forEach(b => b.onclick = () => { const k = b.dataset.set, v = +b.dataset.v; st[k] = ['music', 'sfx', 'shake', 'invertY'].includes(k) ? !!v : v; AW.saveSettings(); AW.audio.sfxOn = st.sfx; AW.audio.musicOn = st.music; AW.audio.apply(); if (k === 'quality') AW.game.resize(); this.renderTab(); });
      $('sens').oninput = (e) => { st.sens = +e.target.value; AW.saveSettings(); };
      $('bsz').oninput = (e) => { st.btnScale = +e.target.value; AW.saveSettings(); AW.applyLayout(); };
      $('lay').onclick = () => { this.show(null); $('layoutBar').hidden = false; AW.startLayoutEdit(() => { $('layoutBar').hidden = true; this.pause('options'); }); };
      $('layR').onclick = () => { st.layout = {}; AW.saveSettings(); AW.applyLayout(); $('svMsg').textContent = 'Disposition réinitialisée.'; };
      $('svNow').onclick = () => { AW.game.autosave(); $('svMsg').textContent = 'Partie sauvegardée.'; };
      $('svExp').onclick = () => { const t = $('svCode'); t.value = AW.exportSave(); t.select(); try { navigator.clipboard.writeText(t.value).then(() => { $('svMsg').textContent = 'Code copié : garde-le en lieu sûr.'; }, () => { $('svMsg').textContent = 'Sélectionné : copie-le à la main.'; }); } catch (e) { /* rien */ } };
      $('toTitle').onclick = () => { if (AW.game.mode === 'story' || AW.game.mode === 'explore') AW.game.autosave(); this.trainPanel(false); this.title(); };
    },
    credits() { const el = $('credits'); el.hidden = false; const r = el.querySelector('.roll'); r.style.animation = 'none'; void r.offsetWidth; r.style.animation = ''; AW.game.menuOpen = true; const close = () => { el.hidden = true; el.onclick = null; AW.game.menuOpen = false; }; el.onclick = close; setTimeout(close, 34000); },
  };

  AW.CHALLENGES = [
    { name: 'Mains nues', desc: 'Aucun pouvoir : bats 3 vagues avec tes poings.', rule: 'nopowers', region: 'ville', waves: [['soldat', 'soldat'], ['eclaireur', 'soldat', 'tireur'], ['colosse', 'soldat']], sp: 2 },
    { name: 'Jongleur', desc: 'Garde un ennemi en l\'air pendant 12 coups (LOURD puis SAUT).', rule: 'juggle', region: 'arene', waves: [['soldat'], ['soldat'], ['soldat'], ['soldat'], ['soldat']], sp: 2 },
    { name: 'Contre-la-montre', desc: 'Élimine 3 vagues en 60 secondes.', region: 'industriel', time: 60, waves: [['soldat', 'soldat', 'tireur'], ['eclaireur', 'eclaireur', 'drone'], ['colosse', 'soldat', 'soldat']], sp: 3 },
    { name: 'Intouchable', desc: 'Bats un colosse et ses gardes sans être touché.', rule: 'nohit', region: 'temple', waves: [['colosse', 'soldat', 'soldat']], sp: 3 },
  ];

  // ---------- démarrage ----------
  function boot() {
    try { if (!window.THREE) throw new Error('Three.js introuvable'); AW.input.init(); AW.game = new AW.Game($('c')); AW.applyLayout(); }
    catch (e) { $('startTxt').textContent = 'ERREUR'; $('loadErr').textContent = 'Le jeu n\'a pas pu démarrer : ' + e.message; console.error(e); return; }
    AW.audio.sfxOn = AW.settings.sfx; AW.audio.musicOn = AW.settings.music;
    $('bContinue').onclick = () => { AW.audio.ui(); UI.startSlot(AW.lastSlot(), false); };
    $('bPlay').onclick = () => { AW.audio.ui(); UI.slots(); };
    $('bModes').onclick = () => { AW.audio.ui(); UI.modes(); };
    $('bOpts').onclick = () => { AW.audio.ui(); if (!AW.save) AW.save = AW.newSave(); AW.game.mode = 'explore'; UI.pause('options'); AW.game.mode = 'menu'; };
    document.querySelectorAll('[data-back]').forEach(b => b.onclick = () => { AW.audio.ui(); UI.title(); });
    $('pauseBtn').onclick = () => UI.pause();
    $('defRetry').onclick = () => { AW.audio.ui(); AW.game.revive(); AW.game.menuOpen = false; UI.show(null); };
    $('defMenu').onclick = () => { AW.audio.ui(); UI.trainPanel(false); UI.title(); };
    $('layDone').onclick = () => AW.endLayoutEdit && AW.endLayoutEdit(false);
    UI.title();
    $('startTxt').textContent = 'TOUCHE POUR COMMENCER';
    const go = () => { $('start').hidden = true; AW.audio.init(); AW.audio.apply(); AW.audio.music('menu'); };
    $('start').addEventListener('pointerdown', go, { once: true });
    window.addEventListener('keydown', function k() { if (!$('start').hidden) { window.removeEventListener('keydown', k); go(); } });
    const rot = () => { $('rotate').hidden = !(window.innerHeight > window.innerWidth * 1.05 && matchMedia('(pointer: coarse)').matches); };
    window.addEventListener('resize', rot); rot();
    document.addEventListener('visibilitychange', () => { if (document.hidden && AW.game.mode !== 'menu' && !AW.game.menuOpen) UI.pause(); });
    let last = performance.now();
    const loop = (now) => { requestAnimationFrame(loop); const dt = Math.min(0.05, (now - last) / 1000); last = now; const G = AW.game; if (G.mode === 'menu') { G.time += dt; if (G.player) { G.player.animate(dt, AW.POSES.idle, 6); G.cam.yaw += dt * 0.15; } } G.update(dt); G.render(); AW.input.endFrame(); };
    requestAnimationFrame(loop);
    if ('serviceWorker' in navigator && location.protocol.startsWith('http') && !location.hostname.endsWith('claude.ai') && !/claudeusercontent|claude\.site/.test(location.hostname)) navigator.serviceWorker.register('sw.js').catch(() => {});
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
