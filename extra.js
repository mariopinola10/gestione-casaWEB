/* =====================================================================
   extra.js — galleria foto, stanze configurabili, mappa interattiva
   (caricato prima di app.js: usa le sue funzioni solo a runtime)
   ===================================================================== */

/* ---------- Galleria sfogliabile (tocco, frecce, tastiera) ---------- */
const IMG_EXT = /\.(jpe?g|png|webp|gif|bmp|heic|heif)$/i;
function isImageName(name) { return IMG_EXT.test(name || ''); }

// items: [{ load: () => Promise<url>, caption, del?: () => void }]
function openGallery(items, start = 0) {
  closeGallery();
  if (!items.length) return;
  let idx = start;
  const g = document.createElement('div');
  g.className = 'gallery'; g.id = 'gallery';
  g.innerHTML = `
    <button class="gx" data-act="close" aria-label="Chiudi galleria">✕</button>
    <div class="gstage"><img alt="" class="gimg"><div class="gspin" hidden>…</div></div>
    ${items.length > 1 ? '<button class="gnav gprev" data-act="prev" aria-label="Foto precedente">‹</button><button class="gnav gnext" data-act="next" aria-label="Foto successiva">›</button>' : ''}
    <div class="gbar"><span class="gcount"></span><span class="gcap"></span>${items.some((x) => x.del) ? '<button class="btn small danger" data-act="del">🗑 Elimina</button>' : ''}</div>`;
  document.body.appendChild(g);
  document.body.classList.add('noscroll');
  const img = $('.gimg', g), spin = $('.gspin', g);
  const show = (n) => {
    idx = (n + items.length) % items.length;
    const x = items[idx];
    $('.gcount', g).textContent = items.length > 1 ? `${idx + 1} / ${items.length}` : '';
    $('.gcap', g).textContent = x.caption || '';
    const del = $('[data-act="del"]', g); if (del) del.hidden = !x.del;
    img.style.opacity = '0.25'; spin.hidden = false;
    const want = idx;
    x.load().then((src) => { if (want !== idx) return; img.src = src; img.style.opacity = '1'; spin.hidden = true; })
      .catch((e) => { spin.hidden = true; toast(e.message); });
  };
  g.onclick = (e) => {
    const a = e.target.closest('[data-act]');
    const act = a && a.dataset.act;
    if (act === 'close') return closeGallery();
    if (act === 'prev') return show(idx - 1);
    if (act === 'next') return show(idx + 1);
    if (act === 'del') { const x = items[idx]; closeGallery(); x.del(); return; }
    if (e.target === g || e.target.classList.contains('gstage')) closeGallery();
  };
  // scorrimento col dito
  let x0 = null, y0 = null;
  g.addEventListener('touchstart', (e) => { if (e.touches.length === 1) { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; } }, { passive: true });
  g.addEventListener('touchmove', (e) => { if (x0 !== null) img.style.transform = `translateX(${e.touches[0].clientX - x0}px)`; }, { passive: true });
  g.addEventListener('touchend', (e) => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
    img.style.transform = '';
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) show(idx + (dx < 0 ? 1 : -1));
    else if (dy > 90 && Math.abs(dy) > Math.abs(dx)) closeGallery();   // trascina giù per chiudere
    x0 = y0 = null;
  });
  g._key = (e) => {
    if (e.key === 'Escape') closeGallery();
    else if (e.key === 'ArrowLeft') show(idx - 1);
    else if (e.key === 'ArrowRight') show(idx + 1);
  };
  document.addEventListener('keydown', g._key);
  show(idx);
}
function closeGallery() {
  const g = $('#gallery');
  if (!g) return;
  document.removeEventListener('keydown', g._key);
  g.remove();
  document.body.classList.remove('noscroll');
}

/* ---------- Stanze configurabili ---------- */
const DEFAULT_ROOMS = ['Salone', 'Cucina', 'Studio', 'Camera padronale', 'Bagno padronale', 'Bagno cucina', 'Camera governante', 'Cabine armadio', 'Terrazzo', 'Balcone', 'Rack / quadro', 'Quadro elettrico', 'Tutta la casa'];
// Elenco ordinato: quello salvato dall'utente + eventuali stanze usate nelle schede
function roomsAll() {
  const used = data.items.filter((i) => !OUT_CATS.includes(i.cat)).map((i) => i.room).filter(Boolean);
  const base = Array.isArray(data.rooms) && data.rooms.length ? data.rooms : DEFAULT_ROOMS.filter((r) => used.includes(r));
  return [...new Set([...base, ...used])];
}
function roomSelectHtml(current) {
  const list = roomsAll();
  if (current && !list.includes(current)) list.push(current);
  return `<select name="room" id="roomSel"><option value="">— Nessuna stanza —</option>${list.map((r) => `<option value="${esc(r)}" ${r === current ? 'selected' : ''}>${esc(r)}</option>`).join('')}<option value="__new">＋ Nuova stanza…</option></select>`;
}
function wireRoomSelect() {
  const s = $('#roomSel');
  if (!s) return;
  let prev = s.value;
  s.onchange = () => {
    if (s.value !== '__new') { prev = s.value; return; }
    const name = (prompt('Nome della nuova stanza:') || '').trim();
    if (!name) { s.value = prev; return; }
    data.rooms = roomsAll(); if (!data.rooms.includes(name)) data.rooms.push(name);
    persist();
    s.insertAdjacentHTML('beforeend', '');
    const o = document.createElement('option'); o.value = name; o.textContent = name;
    s.insertBefore(o, s.querySelector('option[value="__new"]'));
    s.value = name; prev = name;
  };
}
function roomsPanelHtml() {
  const list = roomsAll();
  const count = (r) => data.items.filter((i) => i.room === r).length;
  return `<div class="panel" id="roomsPanel">
    <h2>🏠 Stanze</h2>
    <p class="hint">Sono le voci del menu «Stanza» nelle schede. L'ordine qui è quello dei menu e della home.</p>
    <ul class="roomlist">${list.map((r, i) => `<li>
      <span class="rn">${esc(r)}</span><span class="hint">${count(r)} schede</span>
      <span class="ra">
        <button type="button" class="btn tiny" data-rup="${i}" ${i ? '' : 'disabled'} aria-label="Su">↑</button>
        <button type="button" class="btn tiny" data-rdn="${i}" ${i < list.length - 1 ? '' : 'disabled'} aria-label="Giù">↓</button>
        <button type="button" class="btn tiny" data-rren="${i}" aria-label="Rinomina">✏️</button>
        <button type="button" class="btn tiny danger" data-rdel="${i}" aria-label="Elimina">✕</button>
      </span></li>`).join('')}</ul>
    <form id="fRoom" class="qform"><input id="newRoom" placeholder="Nuova stanza (es. Lavanderia)" class="grow"><button class="btn small primary" type="submit">Aggiungi</button></form>
  </div>`;
}
function wireRoomsPanel(rerender) {
  const P = $('#roomsPanel');
  if (!P) return;
  const save = (list) => { data.rooms = list; persist(); rerender(); };
  P.querySelectorAll('[data-rup]').forEach((b) => b.onclick = () => { const l = roomsAll(), i = +b.dataset.rup; [l[i - 1], l[i]] = [l[i], l[i - 1]]; save(l); });
  P.querySelectorAll('[data-rdn]').forEach((b) => b.onclick = () => { const l = roomsAll(), i = +b.dataset.rdn; [l[i + 1], l[i]] = [l[i], l[i + 1]]; save(l); });
  P.querySelectorAll('[data-rren]').forEach((b) => b.onclick = () => {
    const l = roomsAll(), old = l[+b.dataset.rren];
    const nw = (prompt(`Nuovo nome per "${old}":`, old) || '').trim();
    if (!nw || nw === old) return;
    data.items.forEach((i) => { if (i.room === old) { i.room = nw; i.updated = new Date().toISOString(); } });
    save(l.map((r) => (r === old ? nw : r)).filter((r, k, a) => a.indexOf(r) === k));
    toast(`Stanza rinominata in tutte le schede`);
  });
  P.querySelectorAll('[data-rdel]').forEach((b) => b.onclick = () => {
    const l = roomsAll(), r = l[+b.dataset.rdel];
    const n = data.items.filter((i) => i.room === r).length;
    if (n) {
      const to = (prompt(`"${r}" è usata da ${n} schede. In quale stanza le sposto? (lascia vuoto per togliere la stanza)`, '') ?? null);
      if (to === null) return;
      data.items.forEach((i) => { if (i.room === r) { i.room = to.trim(); i.updated = new Date().toISOString(); } });
    } else if (!confirm(`Eliminare la stanza "${r}"?`)) return;
    save(l.filter((x) => x !== r));
  });
  $('#fRoom').onsubmit = (e) => {
    e.preventDefault();
    const nm = $('#newRoom').value.trim();
    if (!nm) return;
    const l = roomsAll(); if (!l.includes(nm)) l.push(nm);
    save(l);
  };
}

/* ---------- Mappa della casa ---------- */
// Posizioni iniziali ricavate dalla plancia Home Assistant (casanotte.yaml): percentuali sull'immagine
const SEED_POS = {
  'luce-studio-piantana': [80, 30], 'luce-salone-vetrina': [45.2, 55], 'luce-salone-led': [56.5, 57],
  'luce-salone-piantane': [78, 50], 'luce-salone-ingresso': [53, 46], 'luce-salone-campana-rgb': [37.4, 67],
  'luce-cucina-faretti': [25, 47], 'luce-cucina-centrale': [33, 51], 'luce-cucina-fluorescente': [19, 64],
  'luce-cucina-corridoio': [27, 30], 'luce-bagnocucina-specchio': [21, 30], 'luce-bagnocucina-soffitto': [16, 26],
  'luce-governante-soffitto': [26, 19], 'luce-bagnopadr-fluo': [36, 15.4], 'luce-bagnopadr-doccia': [15, 10],
  'luce-bagnopadr-specchi': [32.3, 9], 'luce-camera-ingresso': [45, 25], 'luce-camera-dodo': [55, 20.4],
  'luce-camera-como-sx': [60.5, 8.5], 'luce-camera-como-dx': [75, 8.5], 'luce-terrazzo-scale': [19, 75.5],
  'luce-terrazzo-cubi': [9, 73.5], 'persiana-studio': [87, 35.5], 'persiana-salone-sx': [86, 60.5],
  'persiana-salone-dx': [82, 77.5], 'persiana-cucina-sx': [8, 58.5], 'persiana-cucina-dx': [9, 36.5],
  'persiana-camera': [79, 15.5]
};
// Applicate una volta sola, solo alle schede che non hanno già una posizione
function applySeedPositions() {
  data.seeds = data.seeds || [];
  if (data.seeds.includes('pos-ha-v1')) return false;
  Object.entries(SEED_POS).forEach(([id, [x, y]]) => {
    const it = data.items.find((i) => i.id === id);
    if (it && !it.pos) it.pos = { x, y };
  });
  data.seeds.push('pos-ha-v1');
  return true;
}
function mapKind(it) {
  if (it.cat === 'illuminazione') return 'luci';
  if (it.cat === 'persiane' || /persian/i.test(it.title) || (it.ctrl && /persian/i.test(it.ctrl.tipo || ''))) return 'persiane';
  return 'altro';
}
// filtro: luci, persiane oppure la categoria dell'oggetto
const filterKey = (it) => (mapKind(it) === 'altro' ? it.cat : mapKind(it));
function mapFilters() {
  const keys = new Set(data.items.filter((i) => i.pos).map(filterKey));
  const out = [['tutto', 'Tutto', '']];
  if (keys.has('luci')) out.push(['luci', catOf('illuminazione').label, catOf('illuminazione').icon]);
  if (keys.has('persiane')) out.push(['persiane', 'Persiane', 'svg']);
  CATS.forEach((c) => { if (keys.has(c.id) && !['illuminazione', 'persiane'].includes(c.id)) out.push([c.id, c.label, c.icon]); });
  return out;
}
// categorie che non hanno senso sulla piantina
const noMapCats = () => ['contatti', 'fornitori', 'manuali', 'istruzioni', 'interventi', 'note', ...OUT_CATS];
// Icona del segnaposto: tapparella disegnata per le persiane, icona della categoria per il resto
const SHADE_SVG = '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><rect x="3" y="2.5" width="18" height="3" rx="1" fill="currentColor"/><path d="M5 7.5h14M5 10.5h14M5 13.5h14M5 16.5h14" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M12 18.5v3" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
function dotIcon(it) {
  return mapKind(it) === 'persiane' ? `<span class="svg">${SHADE_SVG}</span>` : `<span>${catOf(it.cat).icon}</span>`;
}
function dotClass(it) {
  const k = mapKind(it);
  const st = it.status && it.status !== 'ok' ? ` st-${it.status}` : '';
  return `k-${k}${st}`;
}
let mapUrlCache = null;
async function mapImageSrc() {
  if (!data.map || !data.map.img) return '';
  if (data.map.img.data) return data.map.img.data;
  if (mapUrlCache && mapUrlCache.path === data.map.img.path) return mapUrlCache.url;
  const url = await photoSrc({ path: data.map.img.path });
  mapUrlCache = { path: data.map.img.path, url };
  return url;
}
async function uploadMapImage(file) {
  toast('Carico la piantina…');
  const dataUrl = await resizeImage(file);
  if (ghConfigured()) {
    // file nuovo a ogni caricamento: niente "sha" da recuperare, nessun conflitto con la cache del browser
    const path = `files/_mappa/piantina-${Date.now()}.jpg`;
    const r = await fetch(ghUrlFor(path), {
      method: 'PUT', cache: 'no-store', headers: { ...ghHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'Piantina della casa', content: dataUrl.split(',')[1], branch: cfg.branch || 'main' })
    });
    if (!r.ok) throw await ghError(r);
    const old = data.map && data.map.img && data.map.img.path;
    photoCache.set(path, dataUrl);
    mapUrlCache = { path, url: dataUrl };
    data.map = { ...(data.map || {}), img: { path }, updated: new Date().toISOString() };
    if (old && old !== path) deleteGhFileQuiet(old, 'Rimossa piantina precedente');
  } else {
    data.map = { ...(data.map || {}), img: { data: dataUrl }, updated: new Date().toISOString() };
  }
  applySeedPositions();
  persist();
  toast('Piantina salvata');
}
// cancellazione "silenziosa": se non riesce il vecchio file resta, ma non blocca nulla
async function deleteGhFileQuiet(path, message) {
  try {
    const m = await fetch(`${ghUrlFor(path)}?${ghRef()}&t=${Date.now()}`, { headers: ghHeaders(), cache: 'no-store' });
    if (!m.ok) return;
    const { sha } = await m.json();
    if (!sha) return;
    await fetch(ghUrlFor(path), { method: 'DELETE', headers: { ...ghHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, sha, branch: cfg.branch || 'main' }) });
  } catch { /* ignora */ }
}

function renderMap() {
  $('#pageTitle').textContent = '🗺️ Mappa';
  ui.mapFilter = ui.mapFilter || 'tutto';
  if (!data.map || !data.map.img) {
    $('#app').innerHTML = `<div class="panel">
      <h2>🗺️ Mappa della casa</h2>
      <p>Carica la piantina (per esempio <b>casanotte.jpeg</b> della plancia di Home Assistant). I punti luce e le persiane già presenti nella plancia vengono posizionati in automatico; gli altri li metti tu toccando la mappa.</p>
      <label class="btn primary">📷 Carica piantina<input type="file" id="fMap" accept="image/*" hidden></label>
      <p class="hint">${ghConfigured() ? 'L\'immagine va nel repository privato, non nella pagina pubblica.' : 'GitHub non è configurato: l\'immagine resta su questo dispositivo.'}</p>
    </div>`;
    $('#fMap').onchange = async (e) => { const f = e.target.files[0]; if (!f) return; try { await uploadMapImage(f); renderMap(); } catch (err) { toast(err.message); } };
    return;
  }
  const editing = !!ui.mapEdit || !!ui.placeId;
  const placing = ui.placeId && data.items.find((i) => i.id === ui.placeId);
  if (ui.mapFilter !== 'tutto' && !mapFilters().some(([k]) => k === ui.mapFilter)) ui.mapFilter = 'tutto';
  const visible = data.items.filter((i) => i.pos && (ui.mapFilter === 'tutto' || filterKey(i) === ui.mapFilter));
  const unplaced = data.items.filter((i) => !i.pos && !noMapCats().includes(i.cat)).sort((a, b) => catOf(a.cat).label.localeCompare(catOf(b.cat).label) || (a.title || '').localeCompare(b.title || ''));
  $('#app').innerHTML = `
    <div class="mapbar">
      <div class="chips">${mapFilters().map(([k, l, ic]) => `<button class="chip ${ui.mapFilter === k ? 'active' : ''}" data-mf="${esc(k)}">${ic === 'svg' ? `<span class="chipsvg">${SHADE_SVG}</span> ` : ic ? ic + ' ' : ''}${esc(l)}</button>`).join('')}</div>
      <button class="btn small ${editing ? 'primary' : ''}" id="bMapEdit">${editing ? '✔ Fine' : '✋ Sposta punti'}</button>
    </div>
    ${editing ? `<div class="mapedit">
      ${placing ? `<b>📍 Tocca la mappa dove si trova «${esc(placing.title)}»${placing.room ? ' · ' + esc(placing.room) : ''}</b> <button class="btn tiny" id="bCancelPlace">Annulla</button>`
        : `<span class="hint">Trascina i punti per spostarli. Per aggiungerne uno:</span>
           <select id="selPlace"><option value="">Scegli una scheda senza posizione (${unplaced.length})…</option>${unplaced.map((i) => `<option value="${esc(i.id)}">${catOf(i.cat).iconText} ${esc(i.title)}${i.room ? ' · ' + esc(i.room) : ''}</option>`).join('')}</select>`}
    </div>` : ''}
    <div class="mapwrap ${editing ? 'editing' : ''} ${placing ? 'placing' : ''}" id="mapWrap">
      <img id="mapImg" alt="Piantina della casa">
      ${visible.map((i) => `<button class="mdot ${dotClass(i)} ${ui.focusId === i.id ? 'focus' : ''}" data-dot="${esc(i.id)}" style="left:${i.pos.x}%;top:${i.pos.y}%" data-tip="${esc(i.title)}${i.room ? ' · ' + esc(i.room) : ''}" aria-label="${esc(i.title)}${i.room ? ' · ' + esc(i.room) : ''}">${dotIcon(i)}</button>`).join('')}
      <div class="mpop" id="mapPop" hidden></div>
    </div>
    <p class="hint">${visible.length} punti sulla mappa · tocca un punto per aprire la scheda${editing ? '' : ' · ✋ Sposta punti per modificarli'}.</p>
    <div class="actions">
      ${(ui.posUndo || []).length ? `<button type="button" class="btn small" id="bUndoPos">↶ Annulla spostamento (${ui.posUndo.length})</button>` : ''}
      <button type="button" class="btn small" id="bResetPos">↺ Ripristina posizioni della plancia HA</button>
      <label class="btn small">🔄 Cambia piantina<input type="file" id="fMap" accept="image/*" hidden></label>
    </div>`;
  mapImageSrc().then((s) => { const im = $('#mapImg'); if (im && s) im.src = s; }).catch((e) => toast(e.message));
  const wrap = $('#mapWrap');
  const pct = (e) => { const r = wrap.getBoundingClientRect(); return { x: +Math.min(100, Math.max(0, (e.clientX - r.left) / r.width * 100)).toFixed(1), y: +Math.min(100, Math.max(0, (e.clientY - r.top) / r.height * 100)).toFixed(1) }; };
  $('#app').querySelectorAll('[data-mf]').forEach((b) => b.onclick = () => { ui.mapFilter = b.dataset.mf; renderMap(); });
  $('#bMapEdit').onclick = () => { ui.mapEdit = !editing; ui.placeId = null; renderMap(); };
  if ($('#bCancelPlace')) $('#bCancelPlace').onclick = () => { ui.placeId = null; renderMap(); };
  if ($('#selPlace')) $('#selPlace').onchange = (e) => { ui.placeId = e.target.value || null; renderMap(); };
  $('#fMap').onchange = async (e) => { const f = e.target.files[0]; if (!f) return; try { await uploadMapImage(f); renderMap(); } catch (err) { toast(err.message); } };
  if ($('#bUndoPos')) $('#bUndoPos').onclick = () => {
    const u = ui.posUndo.pop();
    const it = u && data.items.find((i) => i.id === u.id);
    if (it) { if (u.pos) it.pos = u.pos; else delete it.pos; it.updated = new Date().toISOString(); persist(); toast(`↶ ${it.title} rimessa dov'era`); }
    renderMap();
  };
  $('#bResetPos').onclick = () => {
    const ids = Object.keys(SEED_POS).filter((id) => data.items.some((i) => i.id === id));
    if (!confirm(`Rimetto i ${ids.length} punti (luci e persiane) nelle posizioni della plancia Home Assistant (casanotte)?\n\nI punti che hai aggiunto tu restano dove sono.`)) return;
    ui.posUndo = ui.posUndo || [];
    ids.forEach((id) => {
      const it = data.items.find((i) => i.id === id);
      ui.posUndo.push({ id, pos: it.pos ? { ...it.pos } : null });
      const [x, y] = SEED_POS[id]; it.pos = { x, y }; it.updated = new Date().toISOString();
    });
    persist(); toast(`↺ ${ids.length} punti ripristinati`); renderMap();
  };

  // posizionamento di una scheda: tocco sulla mappa
  wrap.addEventListener('click', (e) => {
    if (!placing || e.target.closest('[data-dot]')) return;
    const p = pct(e);
    (ui.posUndo = ui.posUndo || []).push({ id: placing.id, pos: placing.pos ? { ...placing.pos } : null });
    placing.pos = p; placing.updated = new Date().toISOString();
    persist(); toast(`📍 ${placing.title} posizionata`);
    const back = placing.id; ui.placeId = null;
    if (!ui.mapEdit) { go(`/item/${back}`); return; }
    renderMap();
  });
  const pop = $('#mapPop');
  wrap.querySelectorAll('[data-dot]').forEach((d) => {
    const it = data.items.find((i) => i.id === d.dataset.dot);
    if (editing && !placing) {
      // trascinamento
      d.onpointerdown = (e) => {
        e.preventDefault(); d.setPointerCapture(e.pointerId); d.classList.add('drag');
        let moved = false;
        d.onpointermove = (ev) => { moved = true; const p = pct(ev); d.style.left = p.x + '%'; d.style.top = p.y + '%'; };
        d.onpointerup = (ev) => {
          d.onpointermove = d.onpointerup = null; d.classList.remove('drag');
          const before = it.pos ? { ...it.pos } : null;
          if (moved) { (ui.posUndo = ui.posUndo || []).push({ id: it.id, pos: before }); it.pos = pct(ev); it.updated = new Date().toISOString(); persist(); renderMap(); }
          else if (confirm(`Togliere «${it.title}» dalla mappa?`)) { (ui.posUndo = ui.posUndo || []).push({ id: it.id, pos: before }); delete it.pos; persist(); renderMap(); }
        };
      };
    } else {
      d.onclick = (e) => {
        e.stopPropagation();
        const st = statusOf(it.status);
        pop.innerHTML = `<b>${esc(it.title)}</b><span class="hint">${esc(it.room || '')}${st && it.status !== 'ok' ? ' · ' + esc(st.label) : ''}</span>
          ${it.ctrl && it.ctrl.haEntity ? `<span class="mono small">${esc(it.ctrl.haEntity)}</span>` : ''}
          <a class="btn small primary" href="#/item/${esc(it.id)}">Apri scheda</a>`;
        pop.style.left = it.pos.x + '%'; pop.style.top = it.pos.y + '%';
        pop.classList.toggle('left', it.pos.x > 50);
        pop.classList.toggle('up', it.pos.y > 65);
        pop.hidden = false;
      };
    }
  });
  if (ui._mapOutside) document.removeEventListener('click', ui._mapOutside, true);
  ui._mapOutside = (e) => {
    if (!document.body.contains(pop)) { document.removeEventListener('click', ui._mapOutside, true); ui._mapOutside = null; return; }
    if (!pop.hidden && !e.target.closest('#mapPop') && !e.target.closest('[data-dot]')) pop.hidden = true;
  };
  document.addEventListener('click', ui._mapOutside, true);
  if (ui.focusId) {
    const f = data.items.find((i) => i.id === ui.focusId);
    ui.focusId = null;
    const d = f && wrap.querySelector(`[data-dot="${f.id}"]`);
    if (d) setTimeout(() => d.click(), 50);
  }
}


/* ---------- Posizione sulla mappa dentro «Modifica» ---------- */
// Restituisce l'HTML del riquadro; la posizione scelta sta in ui.editPos (undefined = invariata, null = tolta)
function editMapHtml(it) {
  if (OUT_CATS.includes(it.cat)) return '';
  if (!data.map || !data.map.img) {
    return `<div class="emap-box" data-emap><h3>📍 Posizione sulla mappa</h3><p class="hint">Prima carica la piantina dalla pagina <a href="#/mappa">🗺️ Mappa</a>, poi qui potrai trascinare il segnaposto.</p></div>`;
  }
  const p = it.pos;
  return `<div class="emap-box" data-emap>
    <h3>📍 Posizione sulla mappa</h3>
    <p class="hint" id="emapHint">${p ? 'Trascina il segnaposto per spostarlo, oppure tocca la mappa nel punto giusto.' : 'Trascina il segnaposto 👇 sulla mappa, oppure tocca direttamente il punto giusto.'}</p>
    <div class="mapwrap emap editing" id="emapWrap">
      <img id="emapImg" alt="Piantina">
      <span class="mdot ${dotClass(it)} ${p ? '' : 'unplaced'}" id="emapDot" style="left:${p ? p.x : 50}%;top:${p ? p.y : 50}%">${dotIcon(it)}</span>
    </div>
    <div class="actions"><button type="button" class="btn small" id="emapClear" ${p ? '' : 'hidden'}>✕ Togli dalla mappa</button><span class="hint" id="emapXY">${p ? `x ${p.x}% · y ${p.y}%` : 'non ancora posizionato'}</span></div>
  </div>`;
}
function wireEditMap(it) {
  ui.editPos = undefined;
  const wrap = $('#emapWrap');
  if (!wrap) return;
  mapImageSrc().then((s) => { const im = $('#emapImg'); if (im && s) im.src = s; }).catch(() => {});
  const dot = $('#emapDot');
  const pct = (e) => { const r = wrap.getBoundingClientRect(); return { x: +Math.min(100, Math.max(0, (e.clientX - r.left) / r.width * 100)).toFixed(1), y: +Math.min(100, Math.max(0, (e.clientY - r.top) / r.height * 100)).toFixed(1) }; };
  const set = (p) => {
    ui.editPos = p; dot.style.left = p.x + '%'; dot.style.top = p.y + '%'; dot.classList.remove('unplaced');
    $('#emapXY').textContent = `x ${p.x}% · y ${p.y}%`; $('#emapClear').hidden = false;
    $('#emapHint').textContent = 'Posizione scelta: viene salvata quando premi Salva.';
  };
  dot.onpointerdown = (e) => {
    e.preventDefault(); dot.setPointerCapture(e.pointerId); dot.classList.add('drag');
    dot.onpointermove = (ev) => { const p = pct(ev); dot.style.left = p.x + '%'; dot.style.top = p.y + '%'; };
    dot.onpointerup = (ev) => { dot.onpointermove = dot.onpointerup = null; dot.classList.remove('drag'); set(pct(ev)); };
  };
  wrap.addEventListener('click', (e) => { if (e.target !== dot && !dot.contains(e.target)) set(pct(e)); });
  $('#emapClear').onclick = () => {
    ui.editPos = null; dot.classList.add('unplaced'); dot.style.left = '50%'; dot.style.top = '50%';
    $('#emapXY').textContent = 'verrà tolto dalla mappa al salvataggio'; $('#emapClear').hidden = true;
  };
}


/* ---------- Categorie personalizzabili (Impostazioni) ---------- */
const ICON_CHOICES = ['💡', '🏮', '🕯️', '🧊', '🔌', '⚡', '🔋', '🎛️', '📡', '📺', '🔊', '🚨', '🧯', '🔥', '❄️', '🌡️', '💧', '🚿', '🛁', '🚽', '🪟', '🚪', '🦟', '🕸️', '🪴', '🌿', '🧹', '🧺', '🛏️', '🛋️', '🪑', '🍳', '☕', '🧰', '🔧', '🔩', '🪛', '🧱', '🎨', '📦', '🔑', '🔒', '📷', '🖨️', '💻', '📱', '🐾', '🚲', '🏊', '⛱️', '📘', '📋', '📝', '🏷️', '⭐'];
// immagine scelta dal telefono/PC → icona quadrata 96 px (pochi KB, viaggia con i dati)
function fileToIcon(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const S = 96, c = document.createElement('canvas'); c.width = c.height = S;
      const k = Math.min(S / img.width, S / img.height), w = img.width * k, h = img.height * k;
      c.getContext('2d').drawImage(img, (S - w) / 2, (S - h) / 2, w, h);
      URL.revokeObjectURL(img.src); resolve(c.toDataURL('image/png'));
    };
    img.onerror = () => reject(new Error('Immagine non valida'));
    img.src = URL.createObjectURL(file);
  });
}
const ICON_HELP = 'Emoji, link a un\'immagine (https://…png/svg) oppure carica una foto/icona';
function catsSave(mut) {
  const over = Array.isArray(data.cats) ? data.cats.map((c) => ({ ...c })) : [];
  mut(over);
  data.cats = over;
  applyCats(); persist();
}
function catOverride(over, id) {
  let o = over.find((x) => x.id === id);
  if (!o) { o = { id }; over.push(o); }
  return o;
}
function catsPanelHtml() {
  const count = (id) => data.items.filter((i) => i.cat === id).length;
  const likeOpts = (sel) => BASE_CATS.filter((c) => !OUT_CATS.includes(c.id)).map((c) => `<option value="${c.id}" ${c.id === sel ? 'selected' : ''}>${c.icon} ${esc(c.label)}</option>`).join('');
  return `<div class="panel" id="catsPanel">
    <h2>🗂️ Categorie</h2>
    <p class="hint">Tocca l'icona per cambiarla: è la stessa che vedi in home, nelle schede e sulla mappa. Le categorie nuove usano i campi della categoria che scegli come «modello».</p>
    <ul class="catlist">${CATS.map((c) => `<li data-cid="${esc(c.id)}">
      <button type="button" class="caticon" data-cicon="${esc(c.id)}" aria-label="Cambia icona">${c.icon}</button>
      <input class="catlabel" data-clabel="${esc(c.id)}" value="${esc(c.label)}" aria-label="Nome categoria">
      <span class="hint">${count(c.id)}</span>
      <button type="button" class="btn tiny" data-ctpl="${esc(c.id)}" title="Sezioni e campi della scheda">🧩 Campi</button>
      ${c.custom ? `<select class="catlike" data-clike="${esc(c.id)}" aria-label="Campi come">${likeOpts(c.like)}</select><button type="button" class="btn tiny danger" data-cdel="${esc(c.id)}" aria-label="Elimina">✕</button>` : ''}
    </li>`).join('')}</ul>
    <button type="button" class="btn primary small" id="bNewCat">➕ Nuova categoria</button>
    <div class="iconpick" id="iconPick" hidden>
      <div class="ipgrid">${ICON_CHOICES.map((e) => `<button type="button" data-pick="${e}">${e}</button>`).join('')}</div>
      <div class="qform"><input id="ipCustom" placeholder="…o incolla un'emoji o il link di un'immagine" class="grow"><button type="button" class="btn small" id="ipOk">Usa</button>
        <label class="btn small">📁 Carica immagine<input type="file" id="ipFile" accept="image/*" hidden></label><button type="button" class="btn small" id="ipClose">Chiudi</button></div>
      <p class="hint">${ICON_HELP}.</p>
    </div>
  </div>`;
}
function wireCatsPanel(rerender) {
  const P = $('#catsPanel');
  if (!P) return;
  const pick = $('#iconPick');
  let target = null;
  const choose = (emoji) => {
    if (!emoji) return;
    pick.hidden = true;
    catsSave((over) => { catOverride(over, target).icon = emoji; });
    rerender();
  };
  P.querySelectorAll('[data-cicon]').forEach((b) => b.onclick = () => {
    target = b.dataset.cicon; pick.hidden = false;
    b.closest('li, form').after(pick);
    $('#ipCustom').value = '';
  });
  pick.querySelectorAll('[data-pick]').forEach((b) => b.onclick = () => choose(b.dataset.pick));
  $('#ipOk').onclick = () => choose($('#ipCustom').value.trim());
  $('#ipFile').onchange = async (e) => { const f = e.target.files[0]; if (!f) return; try { choose(await fileToIcon(f)); } catch (err) { toast(err.message); } };
  $('#ipClose').onclick = () => { pick.hidden = true; };
  P.querySelectorAll('[data-clabel]').forEach((inp) => inp.onchange = () => {
    const v = inp.value.trim(); if (!v) return;
    catsSave((over) => { catOverride(over, inp.dataset.clabel).label = v; });
    toast('Nome aggiornato');
  });
  P.querySelectorAll('[data-clike]').forEach((sel) => sel.onchange = () => { catsSave((over) => { catOverride(over, sel.dataset.clike).like = sel.value; }); toast('Campi aggiornati'); });
  P.querySelectorAll('[data-cdel]').forEach((b) => b.onclick = () => {
    const id = b.dataset.cdel, c = catOf(id);
    const n = data.items.filter((i) => i.cat === id).length;
    if (n) {
      const dest = c.like || 'note';
      if (!confirm(`«${c.label}» ha ${n} schede: le sposto in «${catOf(dest).label}» ed elimino la categoria?`)) return;
      data.items.forEach((i) => { if (i.cat === id) { i.cat = dest; i.updated = new Date().toISOString(); } });
    } else if (!confirm(`Eliminare la categoria «${c.label}»?`)) return;
    catsSave((over) => { const k = over.findIndex((x) => x.id === id); if (k >= 0) over.splice(k, 1); });
    rerender();
  });
  $('#bNewCat').onclick = () => openCatDialog().then((cat) => { if (cat) rerender(); });
  P.querySelectorAll('[data-ctpl]').forEach((b) => b.onclick = () => openTplDialog(b.dataset.ctpl).then((ok) => { if (ok) rerender(); }));
}

/* ---------- Finestra «Nuova categoria» con scelta icona e anteprima mappa ---------- */
// Restituisce una Promise con la categoria creata, o null se annullata
function openCatDialog(opts = {}) {
  return new Promise((resolve) => {
    const likeSel = opts.like || 'impianti';
    let icon = '🏷️';
    const dlg = document.createElement('div');
    dlg.className = 'modal'; dlg.id = 'catDialog';
    dlg.innerHTML = `<form class="modalbox" autocomplete="off">
      <h2>➕ Nuova categoria</h2>
      <label class="lbl">Nome</label>
      <input id="cdName" placeholder="es. Zanzariere, Tende da sole, Piante…" required>
      <label class="lbl">Icona <span class="hint">(la vedi in home, nelle schede e sulla mappa)</span></label>
      <div class="cdpreview">
        <span class="caticon big" id="cdIcon">${iconRender(icon)}</span>
        <span class="cdmap"><span class="mdot k-altro"><span id="cdDot">${iconRender(icon)}</span></span></span>
        <span class="hint">anteprima sulla mappa</span>
      </div>
      <div class="ipgrid">${ICON_CHOICES.map((e) => `<button type="button" data-pick="${e}">${e}</button>`).join('')}</div>
      <div class="qform"><input id="cdCustom" placeholder="…oppure incolla un'emoji o il link di un'immagine" class="grow">
        <label class="btn small">📁 Carica immagine<input type="file" id="cdFile" accept="image/*" hidden></label></div>
      <p class="hint">${ICON_HELP}. Il link deve puntare direttamente all'immagine (finisce di solito con .png, .jpg o .svg).</p>
      <label class="lbl">Campi come</label>
      <select id="cdLike">${BASE_CATS.filter((c) => !OUT_CATS.includes(c.id)).map((c) => `<option value="${c.id}" ${c.id === likeSel ? 'selected' : ''}>${c.icon} ${esc(c.label)}</option>`).join('')}</select>
      <p class="hint">La nuova categoria avrà le stesse sezioni (manutenzione, automazione, dati elettrici…) di quella scelta.</p>
      <div class="actions"><button type="button" class="btn" id="cdCancel">Annulla</button><button type="submit" class="btn primary">Crea categoria</button></div>
    </form>`;
    document.body.appendChild(dlg);
    document.body.classList.add('noscroll');
    const setIcon = (e) => {
      if (!e) return;
      icon = e; $('#cdIcon', dlg).innerHTML = iconRender(e); $('#cdDot', dlg).innerHTML = iconRender(e);
      dlg.querySelectorAll('[data-pick]').forEach((b) => b.classList.toggle('sel', b.dataset.pick === e));
    };
    const close = (val) => { dlg.remove(); document.body.classList.remove('noscroll'); resolve(val); };
    dlg.querySelectorAll('[data-pick]').forEach((b) => b.onclick = () => setIcon(b.dataset.pick));
    $('#cdCustom', dlg).oninput = (e) => setIcon(e.target.value.trim());
    $('#cdFile', dlg).onchange = async (e) => { const f = e.target.files[0]; if (!f) return; try { setIcon(await fileToIcon(f)); $('#cdCustom', dlg).value = ''; } catch (err) { toast(err.message); } };
    $('#cdCancel', dlg).onclick = () => close(null);
    dlg.onclick = (e) => { if (e.target === dlg) close(null); };
    $('form', dlg).onsubmit = (e) => {
      e.preventDefault();
      const label = $('#cdName', dlg).value.trim();
      if (!label) return;
      let id = norm(label).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'categoria';
      while (CATS.some((c) => c.id === id)) id += '-2';
      const cat = { id, label, icon, like: $('#cdLike', dlg).value, custom: true };
      data.cats = [...(Array.isArray(data.cats) ? data.cats : []), cat];
      applyCats(); persist();
      toast(`Categoria «${label}» creata`);
      close(cat);
    };
    setTimeout(() => $('#cdName', dlg).focus(), 30);
  });
}


/* ---------- Modello della categoria: sezioni visibili e campi personalizzati ---------- */
function openTplDialog(catId) {
  return new Promise((resolve) => {
    const c = catOf(catId);
    const t = tplOf(catId);
    const groupsOn = Array.isArray(t.groups) ? t.groups : Object.keys(GROUPS).filter((g) => groupDefault(g, catId));
    let fields = (t.fields || []).map((f) => ({ ...f }));
    const dlg = document.createElement('div');
    dlg.className = 'modal'; dlg.id = 'tplDialog';
    const fieldRow = (f, i) => `<div class="tplrow" data-fi="${i}">
      <input data-fl value="${esc(f.label)}" placeholder="Nome del campo (es. Misura)">
      <select data-ft>${XTYPES.map(([v, l]) => `<option value="${v}" ${f.type === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
      <button type="button" class="btn tiny" data-fup="${i}" ${i ? '' : 'disabled'} aria-label="Su">↑</button>
      <button type="button" class="btn tiny danger" data-fdel="${i}" aria-label="Elimina campo">✕</button></div>`;
    const draw = () => {
      $('#tplFields', dlg).innerHTML = fields.length ? fields.map(fieldRow).join('') : '<p class="hint">Nessun campo personalizzato.</p>';
      dlg.querySelectorAll('[data-fdel]').forEach((b) => b.onclick = () => { sync(); fields.splice(+b.dataset.fdel, 1); draw(); });
      dlg.querySelectorAll('[data-fup]').forEach((b) => b.onclick = () => { sync(); const i = +b.dataset.fup; [fields[i - 1], fields[i]] = [fields[i], fields[i - 1]]; draw(); });
    };
    const sync = () => dlg.querySelectorAll('.tplrow').forEach((r) => {
      const f = fields[+r.dataset.fi]; if (!f) return;
      f.label = $('[data-fl]', r).value.trim(); f.type = $('[data-ft]', r).value;
    });
    dlg.innerHTML = `<form class="modalbox" autocomplete="off">
      <h2>🧩 Modello: ${c.icon} ${esc(c.label)}</h2>
      <p class="hint">Scegli quali sezioni compaiono nelle schede di questa categoria e aggiungi i campi che ti servono. I dati già inseriti non si perdono: una sezione nascosta ricompare nelle schede in cui è compilata.</p>
      <label class="lbl">Sezioni</label>
      <div class="tplgroups">${Object.entries(GROUPS).map(([g, def]) => `<label class="chk"><input type="checkbox" data-tg="${g}" ${groupsOn.includes(g) ? 'checked' : ''}> ${def.icon} ${esc(def.title)}</label>`).join('')}</div>
      <label class="lbl">Campi personalizzati</label>
      <div id="tplFields"></div>
      <button type="button" class="btn small" id="tplAdd">＋ Aggiungi campo</button>
      <div class="actions">
        <button type="button" class="btn small" id="tplReset">Ripristina predefinito</button>
        <span style="flex:1"></span>
        <button type="button" class="btn" id="tplCancel">Annulla</button><button type="submit" class="btn primary">Salva modello</button>
      </div>
    </form>`;
    document.body.appendChild(dlg); document.body.classList.add('noscroll');
    const close = (v) => { dlg.remove(); document.body.classList.remove('noscroll'); resolve(v); };
    draw();
    $('#tplAdd', dlg).onclick = () => { sync(); fields.push({ k: '', label: '', type: 'text' }); draw(); const ins = dlg.querySelectorAll('[data-fl]'); ins[ins.length - 1].focus(); };
    $('#tplCancel', dlg).onclick = () => close(false);
    dlg.onclick = (e) => { if (e.target === dlg) close(false); };
    $('#tplReset', dlg).onclick = () => {
      if (!confirm(`Ripristinare il modello predefinito di «${c.label}»? I campi personalizzati spariscono dal modulo, ma i valori già scritti nelle schede restano.`)) return;
      data.templates = { ...(data.templates || {}) }; delete data.templates[catId]; persist(); toast('Modello predefinito ripristinato'); close(true);
    };
    $('form', dlg).onsubmit = (e) => {
      e.preventDefault(); sync();
      const used = new Set();
      const out = fields.filter((f) => f.label).map((f) => {
        let k = f.k || (norm(f.label).replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'campo');
        while (used.has(k)) k += '_2';
        used.add(k);
        return { k, label: f.label, type: f.type || 'text' };
      });
      const groups = [...dlg.querySelectorAll('[data-tg]')].filter((x) => x.checked).map((x) => x.dataset.tg);
      data.templates = { ...(data.templates || {}), [catId]: { groups, fields: out, updated: new Date().toISOString() } };
      persist(); toast(`Modello di «${c.label}» salvato`); close(true);
    };
  });
}

/* ---------- Rack: vista per unità (U1 in alto) con i dispositivi e le loro foto ---------- */
const DEFAULT_RACKS = [
  { id: 'sx', name: 'Rack sinistra – AV e rete', units: 43 },
  { id: 'dx', name: 'Rack destra – quadro DIN-AP2', units: 8, type: 'din' }
];
const isDin = (r) => !!(r && r.type === 'din');
// nome breve nel quadro: «1DIM4 · 03»
function dinShort(it) {
  const m = (it.title || '').match(/Cresnet ID\s*([0-9A-F]{2})/i);
  return m ? `${(it.model || '').replace(/^DIN-/i, '') || 'Modulo'} · ${m[1].toUpperCase()}` : (it.title || '').replace(/\s*\(.*\)\s*$/, '');
}
function racksAll() { return Array.isArray(data.racks) && data.racks.length ? data.racks : DEFAULT_RACKS; }
function rackOf(id) { return racksAll().find((r) => r.id === id) || racksAll()[0]; }
function rackLabel(it) {
  const p = it.rack; if (!p || !p.id) return '';
  const r = rackOf(p.id);
  const u = isDin(r) ? (p.u ? `fila ${p.u}${p.col ? ' · pos. ' + p.col : ''}` : 'fila da definire')
    : p.u ? (p.h > 1 ? `U${p.u}–U${p.u + p.h - 1}` : `U${p.u}`) : 'U da definire';
  return `${r.name} · ${u}${p.side === 'retro' ? ' · retro' : ''}`;
}
// Una volta sola: dispositivi Crestron e Home Assistant già presenti vanno nei rack
function migrateRacks() {
  data.seeds = data.seeds || [];
  if (data.seeds.includes('rack-v1')) return false;
  const set = (id, pos) => { const it = data.items.find((i) => i.id === id); if (it && !it.rack) { it.rack = pos; it.updated = new Date().toISOString(); } };
  set('home-assistant', { id: 'sx', side: 'fronte', u: 16, h: 5 });
  ['crestron-aads', 'crestron-mc2e', 'crestron-st-com'].forEach((id) => set(id, { id: 'sx', side: 'fronte' }));
  data.items.filter((i) => /^crestron-din-/.test(i.id)).forEach((i) => set(i.id, { id: 'dx', side: 'fronte' }));
  data.seeds.push('rack-v1');
  return true;
}
// Una volta sola: il rack destro è un quadro DIN a file, con più moduli affiancati (posizioni dalla foto del quadro)
const DIN_POS = {
  'quadro-dx-magnetotermici': [1, 1],
  'crestron-din-1dim4-03': [2, 1], 'crestron-din-1dim4-04': [2, 2],
  'crestron-din-1dim4-05': [3, 1], 'crestron-din-1dim4-06': [3, 2],
  'crestron-din-ap2': [4, 1],
  'crestron-din-1dim4-07': [5, 1], 'crestron-din-1dim4-08': [5, 2],
  'crestron-din-4dimflv4-09': [6, 1], 'crestron-din-4dimflv4-0a': [6, 2], 'din-modulo-f6-3': [6, 3],
  'crestron-din-4dimflv4-0b': [7, 1], 'crestron-din-8sw8-0c': [7, 2], 'din-modulo-f7-3': [7, 3],
  'crestron-din-8sw8-0d': [8, 1], 'crestron-din-8sw8-0e': [8, 2], 'din-modulo-f8-3': [8, 3]
};
function migrateDinPanel() {
  data.seeds = data.seeds || [];
  if (data.seeds.includes('rack-din-v1')) return false;
  const now = new Date().toISOString();
  const racks = racksAll().map((r) => (r.id === 'dx' && !r.type ? { ...r, type: 'din', units: r.units === 12 ? 8 : Math.max(r.units, 8) } : r));
  data.racks = racks;
  const newItem = (id, title, notes, extra = {}) => {
    if (data.items.some((i) => i.id === id) || (data.deleted && data.deleted[id])) return;
    data.items.push({ id, cat: 'domotica', title, room: 'Quadro elettrico', house: data.houses[0], brand: '', model: '', status: 'da-fare', tags: ['quadro'], notes, specs: [], log: [], photos: [], rel: [], updated: now, ...extra });
  };
  newItem('quadro-dx-magnetotermici', 'Magnetotermici del quadro DIN', 'Fila di interruttori in alto nel quadro. Usa «🎚️ Canali / uscite» per scrivere cosa protegge ciascuno.', { cat: 'impianti', status: 'ok', ch: [] });
  [6, 7, 8].forEach((f) => newItem(`din-modulo-f${f}-3`, `Modulo DIN fila ${f} (terzo, da identificare)`,
    'Modulo senza display dell\'ID, terzo della fila nella foto del quadro (LED a barre). Leggi il modello sull\'etichetta e correggi la scheda (potrebbe essere un alimentatore o un modulo relè).', { brand: 'Crestron' }));
  Object.entries(DIN_POS).forEach(([id, [u, col]]) => {
    const it = data.items.find((i) => i.id === id);
    if (!it) return;
    if (it.rack && it.rack.id && (it.rack.id !== 'dx' || it.rack.u)) return;  // già sistemato a mano
    it.rack = { id: 'dx', side: 'fronte', u, h: 1, col }; it.updated = now;
  });
  data.seeds.push('rack-din-v1');
  return true;
}

/* ---------- Canali / uscite dei moduli (dimmer, relè, magnetotermici) ---------- */
const CH_MODELS = { 'DIN-1DIM4': 4, 'DIN-4DIMFLV4': 4, 'DIN-8SW8': 8, 'DIN-2MC2': 2, 'DIN-1DIMU4': 4 };
function chCount(it) {
  const have = (it.ch || []).length;
  const m = CH_MODELS[(it.model || '').toUpperCase().trim()];
  let n = m || 0;
  if (!n) { const s = (it.specs || []).find((x) => /^canali/i.test(x.k || '')); const k = s && parseInt(s.v, 10); if (k > 0 && k <= 48) n = k; }
  return Math.max(have, n);
}
function chList(it) {
  const n = chCount(it), arr = it.ch || [];
  return Array.from({ length: n }, (_, k) => ({ n: k + 1, ...(arr.find((c) => c.n === k + 1) || {}) }));
}
function chTarget(c) { return c && c.to ? data.items.find((i) => i.id === c.to) : null; }
function chName(c) { const t = chTarget(c); return c.label || (t ? t.title : ''); }
// moduli che comandano una scheda (per «Comandata da»)
function chDrivers(it) {
  const out = [];
  data.items.forEach((m) => (m.ch || []).forEach((c) => { if (c.to === it.id) out.push({ m, c }); }));
  return out;
}
const isDimmerModel = (it) => /DIM/i.test(it.model || '');
function chTypeLabel(it) { return /SW/i.test(it.model || '') ? 'Relè' : isDimmerModel(it) ? 'Canale' : 'Uscita'; }
function openChDialog(it, n) {
  return new Promise((resolve) => {
    const arr = (it.ch || []).slice();
    const cur = arr.find((c) => c.n === n) || { n };
    const cand = data.items.filter((i) => i.id !== it.id && !OUT_CATS.includes(i.cat) && !['fornitori', 'contatti', 'manuali', 'istruzioni', 'interventi', 'note'].includes(i.cat))
      .sort((a, b) => (catBase(a.cat) === 'illuminazione' ? 0 : 1) - (catBase(b.cat) === 'illuminazione' ? 0 : 1) || (a.title || '').localeCompare(b.title || ''));
    const dlg = document.createElement('div');
    dlg.className = 'modal';
    dlg.innerHTML = `<form class="modalbox" autocomplete="off">
      <h2>🎚️ ${esc(chTypeLabel(it))} ${n}</h2>
      <p class="hint">${esc(it.title)}</p>
      <label class="lbl">Etichetta</label>
      <input id="chLabel" value="${esc(cur.label || '')}" placeholder="es. Faretti cucina, Persiana camera…">
      <label class="lbl">Cosa comanda <span class="hint">(scheda collegata)</span></label>
      <select id="chTo"><option value="">— Nessuna scheda —</option>${cand.map((i) => `<option value="${esc(i.id)}" ${cur.to === i.id ? 'selected' : ''}>${catOf(i.cat).iconText} ${esc(i.title)}${i.room ? ' · ' + esc(i.room) : ''}</option>`).join('')}</select>
      <label class="lbl">Nota</label>
      <input id="chNote" value="${esc(cur.note || '')}" placeholder="es. 2 faretti LED 7 W, filo grigio">
      <p class="hint">Se scegli una luce, nella sua scheda vengono scritti modulo e canale del dimmer.</p>
      <div class="actions">${cur.label || cur.to || cur.note ? '<button type="button" class="btn danger" id="chClear">Svuota</button>' : ''}<button type="button" class="btn" id="chCancel">Annulla</button><button type="submit" class="btn primary">Salva</button></div>
    </form>`;
    document.body.appendChild(dlg); document.body.classList.add('noscroll');
    const close = (v) => { dlg.remove(); document.body.classList.remove('noscroll'); resolve(v); };
    const now = () => new Date().toISOString();
    const commit = (entry) => {
      const rest = arr.filter((c) => c.n !== n);
      it.ch = entry ? [...rest, entry].sort((a, b) => a.n - b.n) : rest;
      it.updated = now();
      const t = entry && chTarget(entry);
      if (t) {
        if (catBase(t.cat) === 'illuminazione') t.dimmer = { ...(t.dimmer || {}), modulo: it.title, canale: String(n) };
        else t.ctrl = { ...(t.ctrl || {}), modulo: `${it.title} · ${chTypeLabel(it).toLowerCase()} ${n}` };
        t.updated = now();
      }
      persist(); close(true);
    };
    $('#chCancel', dlg).onclick = () => close(false);
    dlg.onclick = (e) => { if (e.target === dlg) close(false); };
    if ($('#chClear', dlg)) $('#chClear', dlg).onclick = () => commit(null);
    $('form', dlg).onsubmit = (e) => {
      e.preventDefault();
      const entry = { n, label: $('#chLabel', dlg).value.trim(), to: $('#chTo', dlg).value, note: $('#chNote', dlg).value.trim() };
      Object.keys(entry).forEach((k) => { if (entry[k] === '') delete entry[k]; });
      commit(entry.label || entry.to || entry.note ? entry : null);
    };
    setTimeout(() => $('#chLabel', dlg).focus(), 30);
  });
}
// Sezione «Canali / uscite» nella scheda
function chPanelHtml(it) {
  const list = chList(it);
  const base = catBase(it.cat);
  if (!list.length && !['domotica', 'rack', 'impianti'].includes(base) && !it.rack) return '';
  return `<section class="panel sect-ch" data-sect="ch"><h2>🎚️ Canali / uscite</h2>
    ${list.length ? `<ul class="chlist">${list.map((c) => { const t = chTarget(c); return `<li>
      <span class="chn">${c.n}</span>
      <span class="chl">${chName(c) ? `<b>${esc(chName(c))}</b>` : '<span class="hint">senza etichetta</span>'}${t ? ` <a href="#/item/${esc(t.id)}">${catOf(t.cat).icon} ${esc(t.title)}${t.room ? ' · ' + esc(t.room) : ''}</a>` : ''}${c.note ? `<small>${esc(c.note)}</small>` : ''}</span>
      <button type="button" class="btn tiny" data-ched="${c.n}" aria-label="Modifica canale ${c.n}">✏️</button></li>`; }).join('')}</ul>` : '<div class="hint">Nessun canale. Aggiungine uno se il modulo ha uscite da etichettare.</div>'}
    <div class="actions"><button type="button" class="btn small" id="chAdd">＋ Canale</button>${list.length ? '<button type="button" class="btn small" id="chDel">− Ultimo canale</button>' : ''}</div>
  </section>`;
}
function wireChPanel(it, rerender) {
  document.querySelectorAll('[data-ched]').forEach((b) => b.onclick = async () => { if (await openChDialog(it, Number(b.dataset.ched))) rerender(); });
  const add = $('#chAdd'); if (add) add.onclick = async () => { if (await openChDialog(it, chCount(it) + 1)) rerender(); };
  const del = $('#chDel'); if (del) del.onclick = () => {
    const n = chCount(it), c = (it.ch || []).find((x) => x.n === n);
    if (CH_MODELS[(it.model || '').toUpperCase()] >= n && !c) return toast('Il modello ha questi canali: non si possono togliere');
    if (c && !confirm(`Togliere il canale ${n} «${chName(c) || ''}»?`)) return;
    it.ch = (it.ch || []).filter((x) => x.n !== n); it.updated = new Date().toISOString(); persist(); rerender();
  };
}

// Una volta sola: luci con script che mancavano sulla mappa (posizioni stimate, da ritoccare)
const SEED_POS2 = {
  'luce-salone-netparete': [66, 64], 'luce-salone-t5': [63, 84], 'luce-salone-corridoio': [40, 44], 'luce-salone-campana-fluo': [40, 71],
  'luce-bagnopadr-soffitto': [26, 12], 'luce-bagnopadr-vasca': [21, 6], 'luce-cucina-led': [29, 60], 'luce-camera-led': [66, 13],
  'luce-camera-coni': [68, 19], 'luce-cucina-terrazzo': [11, 67]
};
function migrateLightPos2() {
  data.seeds = data.seeds || [];
  if (data.seeds.includes('pos-luci-v2')) return false;
  Object.entries(SEED_POS2).forEach(([id, [x, y]]) => { const it = data.items.find((i) => i.id === id); if (it && !it.pos) { it.pos = { x, y }; it.updated = new Date().toISOString(); } });
  data.seeds.push('pos-luci-v2');
  return true;
}

// colonne affiancate per i dispositivi sulla stessa mensola
function rackLayout(list) {
  const placed = list.filter((i) => i.rack.u).sort((a, b) => a.rack.u - b.rack.u || (a.rack.col || 99) - (b.rack.col || 99) || (a.title || '').localeCompare(b.title || ''));
  const cols = [];   // per ogni dispositivo: indice colonna
  const out = placed.map((it) => ({ it, top: it.rack.u, bot: it.rack.u + (it.rack.h || 1) - 1 }));
  out.forEach((o) => {
    const overl = out.filter((x) => x !== o && x.col !== undefined && x.top <= o.bot && o.top <= x.bot).map((x) => x.col);
    let c = 0; while (overl.includes(c)) c++;
    o.col = c;
  });
  out.forEach((o) => { o.ncol = Math.max(...out.filter((x) => x.top <= o.bot && o.top <= x.bot).map((x) => x.col)) + 1; });
  return out;
}
function renderRack() {
  const racks = racksAll();
  ui.rackId = racks.some((r) => r.id === ui.rackId) ? ui.rackId : racks[0].id;
  ui.rackSide = ui.rackSide || 'fronte';
  const R = rackOf(ui.rackId);
  const din = isDin(R);
  const uName = din ? 'Fila' : 'U';
  $('#pageTitle').textContent = '🗄️ Rack';
  const inRack = data.items.filter((i) => i.rack && i.rack.id === R.id);
  const sideList = inRack.filter((i) => (i.rack.side || 'fronte') === ui.rackSide);
  const lay = rackLayout(sideList);
  const unplaced = inRack.filter((i) => !i.rack.u);
  const usedU = new Set(); lay.forEach((o) => { for (let u = o.top; u <= o.bot; u++) usedU.add(u); });
  const editing = !!ui.rackEdit;
  const candidates = data.items.filter((i) => !(i.rack && i.rack.id) && !OUT_CATS.includes(i.cat) && !['contatti', 'fornitori', 'manuali', 'istruzioni', 'interventi', 'note', 'illuminazione'].includes(i.cat));
  $('#app').innerHTML = `
    <div class="chips">${racks.map((r) => `<button class="chip ${r.id === R.id ? 'active' : ''}" data-rk="${esc(r.id)}">${esc(r.name)}</button>`).join('')}</div>
    <div class="mapbar">
      <div class="chips"><button class="chip ${ui.rackSide === 'fronte' ? 'active' : ''}" data-rs="fronte">Fronte</button><button class="chip ${ui.rackSide === 'retro' ? 'active' : ''}" data-rs="retro">Retro</button></div>
      <span class="hint">${din ? `Quadro DIN · ${R.units} file · ${lay.length} moduli · tocca un canale per etichettarlo` : `${R.units}U · ${usedU.size} occupate · ${R.units - usedU.size} libere`}</span>
      <button class="btn small ${editing ? 'primary' : ''}" id="bRackEdit">${editing ? '✔ Fine' : '✋ Modifica'}</button>
    </div>
    <div class="rack ${din ? 'din' : ''}" style="--units:${R.units}">
      ${Array.from({ length: R.units }, (_, k) => k + 1).map((u) => `<div class="ru ${usedU.has(u) ? '' : 'free'}" style="grid-row:${u}"><span class="un">${din ? 'F' + u : u}</span>${usedU.has(u) ? '' : `<span class="ufree">${editing ? '＋' : ''}</span>`}</div>`).join('')}
      ${lay.map((o) => `<div class="rdev ${dotClass(o.it).replace(/k-\w+/, '')} ${o.bot === o.top ? 'u1' : ''}" data-rid="${esc(o.it.id)}" style="grid-row:${o.top} / span ${o.bot - o.top + 1};--c:${o.col};--n:${o.ncol}" title="${esc(o.it.title)} · ${esc(rackLabel(o.it))}">
        ${din ? '<span class="rhead">' : ''}<span class="rthumb" data-rth="${esc(o.it.id)}">${catOf(o.it.cat).icon}</span>
        <span class="rtxt"><b>${esc(din ? dinShort(o.it) : o.it.title)}</b><small>${esc(din ? o.it.model || catOf(o.it.cat).label : [o.it.brand, o.it.model].filter(Boolean).join(' '))}</small></span>
        ${o.it.status && o.it.status !== 'ok' ? `<span class="badge ${statusOf(o.it.status).cls}">${esc(statusOf(o.it.status).label)}</span>` : ''}${din ? '</span>' : ''}
        ${din && chCount(o.it) ? `<span class="rchs">${chList(o.it).map((c) => `<button type="button" class="rch ${chName(c) ? 'set' : ''}" data-rch="${esc(o.it.id)}" data-n="${c.n}" title="${esc(chTypeLabel(o.it))} ${c.n}${chName(c) ? ': ' + esc(chName(c)) : ' – tocca per etichettare'}"><i>${c.n}</i>${esc(chName(c) || '—')}</button>`).join('')}</span>` : ''}
        ${editing && din ? `<span class="rctl"><button type="button" class="btn tiny" data-rup="${esc(o.it.id)}" aria-label="Fila sopra">▲</button><button type="button" class="btn tiny" data-rdn="${esc(o.it.id)}" aria-label="Fila sotto">▼</button><button type="button" class="btn tiny" data-rlf="${esc(o.it.id)}" aria-label="A sinistra">◀</button><button type="button" class="btn tiny" data-rrt="${esc(o.it.id)}" aria-label="A destra">▶</button><button type="button" class="btn tiny danger" data-rrm="${esc(o.it.id)}" aria-label="Togli">✕</button></span>` : ''}
        ${editing && !din ? `<span class="rctl"><button type="button" class="btn tiny" data-rup="${esc(o.it.id)}" aria-label="Su">▲</button><button type="button" class="btn tiny" data-rdn="${esc(o.it.id)}" aria-label="Giù">▼</button><button type="button" class="btn tiny" data-rhp="${esc(o.it.id)}" aria-label="Più alto">＋U</button><button type="button" class="btn tiny" data-rhm="${esc(o.it.id)}" aria-label="Meno alto">−U</button><button type="button" class="btn tiny danger" data-rrm="${esc(o.it.id)}" aria-label="Togli">✕</button></span>` : ''}
      </div>`).join('')}
    </div>
    ${unplaced.length ? `<div class="panel"><h2>Da posizionare in questo rack</h2><div class="tiles items">${unplaced.map((i) => tileHtml(i, i.rack.side === 'retro' ? 'Retro' : '')).join('')}</div>
      <p class="hint">Apri la scheda → ✏️ Modifica → «🗄️ Posizione nel rack», oppure usa ✋ Modifica qui sopra.</p></div>` : ''}
    ${editing ? `<div class="panel"><h2>Aggiungi al rack</h2>
      <div class="qform"><select id="rkAdd" class="grow"><option value="">Scegli una scheda…</option>${[...unplaced, ...candidates].map((i) => `<option value="${esc(i.id)}">${catOf(i.cat).iconText} ${esc(i.title)}${i.room ? ' · ' + esc(i.room) : ''}</option>`).join('')}</select>
      <input id="rkU" placeholder="${din ? 'Fila (dall\'alto)' : 'U (dall\'alto)'}" inputmode="numeric" style="max-width:120px">${din ? '' : '<input id="rkH" placeholder="Altezza U" inputmode="numeric" value="1" style="max-width:100px">'}
      <button type="button" class="btn small primary" id="rkAddBtn">Aggiungi</button></div>
      <p class="hint">Lato: ${ui.rackSide}. ${din ? 'Il modulo va in fondo a destra nella fila; poi spostalo con ◀ ▶.' : 'Puoi anche toccare una U libera (＋) per sceglierla.'}</p></div>
      <div class="actions"><button type="button" class="btn small" id="rkEditRack">⚙️ Nome e numero di ${din ? 'file' : 'U'}</button><button type="button" class="btn small" id="rkNew">＋ Nuovo rack</button></div>` : ''}`;
  // miniature: prima foto della scheda
  lay.forEach((o) => { const ph = (o.it.photos || [])[0]; if (ph) photoSrc(ph).then((s) => { const el = $(`[data-rth="${o.it.id}"]`); if (el && s) el.innerHTML = `<img src="${s}" alt="">`; }).catch(() => {}); });
  const save = () => { persist(); renderRack(); };
  const get = (id) => data.items.find((i) => i.id === id);
  $('#app').querySelectorAll('[data-rk]').forEach((b) => b.onclick = () => { ui.rackId = b.dataset.rk; renderRack(); });
  $('#app').querySelectorAll('[data-rs]').forEach((b) => b.onclick = () => { ui.rackSide = b.dataset.rs; renderRack(); });
  $('#bRackEdit').onclick = () => { ui.rackEdit = !editing; renderRack(); };
  $('#app').querySelectorAll('[data-rid]').forEach((d) => d.onclick = (e) => { if (e.target.closest('button')) return; go(`/item/${d.dataset.rid}`); });
  const touch = (it) => { it.updated = new Date().toISOString(); };
  $('#app').querySelectorAll('[data-rch]').forEach((b) => b.onclick = async (e) => { e.stopPropagation(); if (await openChDialog(get(b.dataset.rch), Number(b.dataset.n))) renderRack(); });
  // quadro DIN: ordine nella fila
  const rowOf = (u) => lay.filter((o) => o.top === u).map((o) => o.it);
  const renum = (row) => row.forEach((x, k) => { if (x.rack.col !== k + 1) { x.rack.col = k + 1; touch(x); } });
  const nextCol = (u, side) => 1 + Math.max(0, ...data.items.filter((x) => x.rack && x.rack.id === R.id && x.rack.u === u && (x.rack.side || 'fronte') === side).map((x) => x.rack.col || 0));
  const moveCol = (id, d) => { const it = get(id), row = rowOf(it.rack.u), k = row.indexOf(it), j = k + d; if (j < 0 || j >= row.length) return; [row[k], row[j]] = [row[j], row[k]]; renum(row); touch(it); save(); };
  const moveRow = (id, d) => { const it = get(id), u = it.rack.u + d; if (u < 1 || u > R.units) return; const old = rowOf(it.rack.u).filter((x) => x !== it); it.rack.col = nextCol(u, it.rack.side || 'fronte'); it.rack.u = u; renum(old); touch(it); save(); };
  $('#app').querySelectorAll('[data-rlf]').forEach((b) => b.onclick = () => moveCol(b.dataset.rlf, -1));
  $('#app').querySelectorAll('[data-rrt]').forEach((b) => b.onclick = () => moveCol(b.dataset.rrt, 1));
  $('#app').querySelectorAll('[data-rup]').forEach((b) => b.onclick = () => { if (din) return moveRow(b.dataset.rup, -1); const it = get(b.dataset.rup); if (it.rack.u > 1) { it.rack.u--; touch(it); save(); } });
  $('#app').querySelectorAll('[data-rdn]').forEach((b) => b.onclick = () => { if (din) return moveRow(b.dataset.rdn, 1); const it = get(b.dataset.rdn); if (it.rack.u + (it.rack.h || 1) - 1 < R.units) { it.rack.u++; touch(it); save(); } });
  $('#app').querySelectorAll('[data-rhp]').forEach((b) => b.onclick = () => { const it = get(b.dataset.rhp); if (it.rack.u + (it.rack.h || 1) - 1 < R.units) { it.rack.h = (it.rack.h || 1) + 1; touch(it); save(); } });
  $('#app').querySelectorAll('[data-rhm]').forEach((b) => b.onclick = () => { const it = get(b.dataset.rhm); if ((it.rack.h || 1) > 1) { it.rack.h--; touch(it); save(); } });
  $('#app').querySelectorAll('[data-rrm]').forEach((b) => b.onclick = () => { const it = get(b.dataset.rrm); if (confirm(`Togliere «${it.title}» dal rack?`)) { delete it.rack; touch(it); save(); } });
  if (editing) {
    $('#app').querySelectorAll('.ru.free').forEach((r) => r.onclick = () => { $('#rkU').value = r.style.gridRow.split(' ')[0]; $('#rkAdd').focus(); });
    $('#rkAddBtn').onclick = () => {
      const it = get($('#rkAdd').value), u = parseInt($('#rkU').value, 10), h = din ? 1 : Math.max(1, parseInt($('#rkH').value, 10) || 1);
      if (!it) return toast('Scegli una scheda');
      if (!(u >= 1 && u + h - 1 <= R.units)) return toast(`${uName} non valida: da 1 a ${R.units}`);
      it.rack = { id: R.id, side: ui.rackSide, u, h, ...(din ? { col: nextCol(u, ui.rackSide) } : {}) }; touch(it); save(); toast(`${it.title} in ${rackLabel(it)}`);
    };
    $('#rkEditRack').onclick = () => {
      const name = (prompt('Nome del rack:', R.name) || '').trim(); if (!name) return;
      const units = parseInt(prompt(din ? 'Numero di file del quadro:' : 'Numero di unità (U):', R.units), 10); if (!(units >= 1 && units <= 60)) return toast('Numero non valido');
      data.racks = racksAll().map((r) => (r.id === R.id ? { ...r, name, units } : r)); save();
    };
    $('#rkNew').onclick = () => {
      const name = (prompt('Nome del nuovo rack:') || '').trim(); if (!name) return;
      const asDin = confirm('È un quadro DIN, con più moduli affiancati sulla stessa fila?\n\nOK = quadro DIN · Annulla = rack a unità (U)');
      const units = parseInt(prompt(asDin ? 'Numero di file:' : 'Numero di unità (U):', asDin ? '4' : '12'), 10) || (asDin ? 4 : 12);
      const id = 'r' + Date.now().toString(36);
      data.racks = [...racksAll(), { id, name, units, ...(asDin ? { type: 'din' } : {}) }]; ui.rackId = id; save();
    };
  }
}
// Posizione nel rack dentro «Modifica»
function editRackHtml(it) {
  if (OUT_CATS.includes(it.cat)) return '';
  const p = it.rack || {};
  const open = p.id || ['rack', 'domotica'].includes(catBase(it.cat));
  return `<details class="grp" data-rackbox ${open ? 'open' : ''}><summary>🗄️ Posizione nel rack</summary>
    <div class="grid2">
      <div class="field"><label>Rack</label><select id="erRack"><option value="">— Non è in un rack —</option>${racksAll().map((r) => `<option value="${esc(r.id)}" ${p.id === r.id ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}</select></div>
      <div class="field"><label>Lato</label><select id="erSide"><option value="fronte">Fronte</option><option value="retro" ${p.side === 'retro' ? 'selected' : ''}>Retro</option></select></div>
      <div class="field"><label>Unità di partenza (U1 = in alto)</label><input id="erU" inputmode="numeric" value="${esc(p.u || '')}" placeholder="es. 5"></div>
      <div class="field"><label>Altezza (in U)</label><input id="erH" inputmode="numeric" value="${esc(p.h || '')}" placeholder="es. 2"></div>
      <div class="field"><label>Posizione nella fila (solo quadri DIN, 1 = sinistra)</label><input id="erC" inputmode="numeric" value="${esc(p.col || '')}" placeholder="es. 2"></div>
    </div><p class="hint">Nei quadri DIN «Unità di partenza» è il numero della fila (1 = in alto).</p></details>`;
}
function readRackForm() {
  const sel = $('#erRack'); if (!sel) return undefined;
  if (!sel.value) return null;
  const u = parseInt($('#erU').value, 10), h = parseInt($('#erH').value, 10), col = parseInt(($('#erC') || {}).value, 10);
  const d = isDin(rackOf(sel.value));
  return { id: sel.value, side: $('#erSide').value, ...(u > 0 ? { u, h: d ? 1 : h > 0 ? h : 1 } : {}), ...(d && col > 0 ? { col } : {}) };
}
