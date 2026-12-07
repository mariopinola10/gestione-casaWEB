/* Casa – Registro di casa
 * Web app statica (PWA): dati in localStorage, sincronizzazione opzionale
 * con un file JSON in un repository GitHub (anche privato) tramite API.
 */
'use strict';

const APP_VERSION = '1.0.1';
const LS_DATA = 'casa.data.v1';
const LS_CFG = 'casa.cfg.v1';
const LS_META = 'casa.meta.v1';

const CATS = [
  { id: 'elettrodomestici', label: 'Elettrodomestici', icon: '🧊' },
  { id: 'impianti', label: 'Impianti', icon: '⚡' },
  { id: 'sicurezza', label: 'Sicurezza', icon: '🚨' },
  { id: 'illuminazione', label: 'Luci e lampadine', icon: '💡' },
  { id: 'ricambi', label: 'Ricambi e acquisti', icon: '🔩' },
  { id: 'interventi', label: 'Interventi', icon: '🛠️' },
  { id: 'fornitori', label: 'Fornitori', icon: '🏪' },
  { id: 'strumenti', label: 'Strumenti', icon: '🧰' },
  { id: 'note', label: 'Note', icon: '📝' }
];
const STATUSES = [
  { id: 'ok', label: 'OK', cls: 'ok' },
  { id: 'da-fare', label: 'Da fare', cls: 'warn' },
  { id: 'in-corso', label: 'In corso', cls: '' },
  { id: 'da-comprare', label: 'Da comprare', cls: 'warn' },
  { id: 'da-rendere', label: 'Da rendere', cls: 'danger' },
  { id: 'guasto', label: 'Guasto', cls: 'danger' },
  { id: 'dismesso', label: 'Dismesso', cls: 'muted' }
];
const OPEN_STATUSES = ['da-fare', 'in-corso', 'da-comprare', 'da-rendere', 'guasto'];

/* ---------- Stato ---------- */
let data = null;      // { version, updated, houses: [], items: [] }
let cfg = {};         // { owner, repo, path, branch, token, autoSync }
let meta = {};        // { sha, dirty, lastSync }
const ui = { cat: 'tutto', q: '', house: 'tutte' };

/* ---------- Utility ---------- */
const $ = (sel, el = document) => el.querySelector(sel);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const today = () => new Date().toISOString().slice(0, 10);
const catOf = (id) => CATS.find((c) => c.id === id) || { id, label: id, icon: '📄' };
const statusOf = (id) => STATUSES.find((s) => s.id === id);
function fmtDate(d) {
  if (!d) return '';
  const [y, m, g] = d.split('-');
  return g ? `${g}/${m}/${y}` : d;
}
function daysTo(d) {
  if (!d) return null;
  const t = new Date(d + 'T00:00:00');
  const n = new Date(today() + 'T00:00:00');
  return Math.round((t - n) / 86400000);
}
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.remove('show'), 2600);
}
function safeGet(key, fallback) {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch { return fallback; }
}
function safeSet(key, val) {
  try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) { toast('Impossibile salvare sul dispositivo'); }
}

/* ---------- Persistenza locale ---------- */
async function loadData() {
  cfg = safeGet(LS_CFG, { branch: 'main', path: 'data.json', autoSync: true });
  meta = safeGet(LS_META, { sha: null, dirty: false, lastSync: null });
  data = safeGet(LS_DATA, null);
  if (!data) {
    try {
      const r = await fetch('data/seed.json', { cache: 'no-store' });
      data = await r.json();
    } catch {
      data = { version: 1, updated: new Date().toISOString(), houses: ['Casa'], items: [] };
    }
    safeSet(LS_DATA, data);
  }
  if (!Array.isArray(data.houses) || !data.houses.length) data.houses = ['Casa'];
}
function persist(markDirty = true) {
  data.updated = new Date().toISOString();
  safeSet(LS_DATA, data);
  if (markDirty) { meta.dirty = true; safeSet(LS_META, meta); }
  updateSyncBadge();
  if (markDirty && cfg.autoSync && ghConfigured()) {
    clearTimeout(persist._t);
    persist._t = setTimeout(() => ghPush(true), 1500);
  }
}

/* ---------- GitHub sync ---------- */
function ghConfigured() { return !!(cfg.owner && cfg.repo && cfg.path && cfg.token); }
function ghUrl() {
  const p = cfg.path.split('/').map(encodeURIComponent).join('/');
  return `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/contents/${p}`;
}
function ghHeaders() {
  return { Authorization: `Bearer ${cfg.token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' };
}
function b64EncodeUtf8(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
function b64DecodeUtf8(b64) {
  const bin = atob(b64.replace(/\s/g, ''));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}
async function ghFetchRemote() {
  const r = await fetch(`${ghUrl()}?ref=${encodeURIComponent(cfg.branch || 'main')}`, { headers: ghHeaders(), cache: 'no-store' });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`GitHub ${r.status}: ${(await r.json().catch(() => ({}))).message || r.statusText}`);
  const j = await r.json();
  return { sha: j.sha, data: JSON.parse(b64DecodeUtf8(j.content)) };
}
async function ghPull(force = false) {
  if (!ghConfigured()) return toast('Configura prima GitHub nelle impostazioni');
  if (meta.dirty && !force && !confirm('Hai modifiche non salvate su GitHub. Scaricando le perdi. Continuare?')) return;
  setBadge('⏳ scarico…');
  try {
    const remote = await ghFetchRemote();
    if (!remote) { toast('File non trovato su GitHub: usa "Salva su GitHub" per crearlo'); updateSyncBadge(); return; }
    data = remote.data;
    if (!Array.isArray(data.houses) || !data.houses.length) data.houses = ['Casa'];
    meta = { sha: remote.sha, dirty: false, lastSync: new Date().toISOString() };
    safeSet(LS_DATA, data); safeSet(LS_META, meta);
    toast('Dati scaricati da GitHub');
    route();
  } catch (e) { toast(e.message); }
  updateSyncBadge();
}
async function ghPush(silent = false) {
  if (!ghConfigured()) { if (!silent) toast('Configura prima GitHub nelle impostazioni'); return; }
  setBadge('⏳ salvo…');
  try {
    let sha = meta.sha;
    if (!sha) { const remote = await ghFetchRemote(); sha = remote ? remote.sha : null; }
    const body = {
      message: `Aggiornamento registro casa ${new Date().toLocaleString('it-IT')}`,
      content: b64EncodeUtf8(JSON.stringify(data, null, 2) + '\n'),
      branch: cfg.branch || 'main'
    };
    if (sha) body.sha = sha;
    const r = await fetch(ghUrl(), { method: 'PUT', headers: { ...ghHeaders(), 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (r.status === 409 || r.status === 422) {
      throw new Error('Il file su GitHub è cambiato da un altro dispositivo. Esporta un backup, poi scarica da GitHub.');
    }
    if (!r.ok) throw new Error(`GitHub ${r.status}: ${(await r.json().catch(() => ({}))).message || r.statusText}`);
    const j = await r.json();
    meta = { sha: j.content.sha, dirty: false, lastSync: new Date().toISOString() };
    safeSet(LS_META, meta);
    if (!silent) toast('Salvato su GitHub');
  } catch (e) { toast(e.message); }
  updateSyncBadge();
}
function setBadge(t) { $('#syncBadge').textContent = t; }
function updateSyncBadge() {
  if (!ghConfigured()) return setBadge('solo locale');
  setBadge(meta.dirty ? '● da salvare' : '✓ sincronizzato');
}

/* ---------- Routing ---------- */
function go(hash) { location.hash = hash; }
function route() {
  const h = location.hash.replace(/^#/, '') || '/';
  const [, view, id] = h.split('/');
  $('#btnAdd').classList.toggle('hidden', !!view && view !== 'list');
  if (!view || view === 'list') return renderList();
  if (view === 'item') return renderItem(id);
  if (view === 'edit') return renderEdit(id);
  if (view === 'new') return renderEdit(null, id);
  if (view === 'scadenze') return renderDeadlines();
  if (view === 'settings') return renderSettings();
  renderList();
}

/* ---------- Lista ---------- */
function matches(it) {
  if (ui.house !== 'tutte' && it.house !== ui.house) return false;
  if (ui.cat === 'aperti') { if (!OPEN_STATUSES.includes(it.status)) return false; }
  else if (ui.cat !== 'tutto' && it.cat !== ui.cat) return false;
  if (ui.q) {
    const hay = [it.title, it.brand, it.model, it.code, it.room, it.house, it.supplier, it.notes,
      ...(it.tags || []), ...(it.specs || []).map((s) => `${s.k} ${s.v}`), ...(it.log || []).map((l) => l.text)]
      .join(' ').toLowerCase();
    if (!ui.q.toLowerCase().split(/\s+/).every((w) => hay.includes(w))) return false;
  }
  return true;
}
function cardHtml(it) {
  const c = catOf(it.cat);
  const st = statusOf(it.status);
  const sub = [it.brand, it.model].filter(Boolean).join(' · ') || it.room || '';
  const d = daysTo(it.expiry);
  let exp = '';
  if (d !== null) {
    const cls = d < 0 ? 'danger' : d <= 60 ? 'warn' : 'muted';
    exp = `<span class="badge ${cls}">⏰ ${d < 0 ? 'scaduto' : fmtDate(it.expiry)}</span>`;
  }
  return `<div class="card" data-id="${esc(it.id)}">
    <div class="ico">${c.icon}</div>
    <div class="body">
      <div class="t">${esc(it.title)}</div>
      ${sub ? `<div class="s">${esc(sub)}</div>` : ''}
      <div class="meta">
        ${st && st.id !== 'ok' ? `<span class="badge ${st.cls}">${esc(st.label)}</span>` : ''}
        ${it.room ? `<span class="badge muted">📍 ${esc(it.room)}</span>` : ''}
        ${data.houses.length > 1 ? `<span class="badge muted">🏠 ${esc(it.house || '')}</span>` : ''}
        ${exp}
      </div>
    </div>
  </div>`;
}
function renderList() {
  $('#pageTitle').textContent = 'Casa';
  const items = data.items.filter(matches).sort((a, b) => (b.updated || '').localeCompare(a.updated || ''));
  const scope = data.items.filter((it) => ui.house === 'tutte' || it.house === ui.house);
  const count = (id) => id === 'tutto' ? scope.length : id === 'aperti'
    ? scope.filter((i) => OPEN_STATUSES.includes(i.status)).length
    : scope.filter((i) => i.cat === id).length;
  const openN = count('aperti');
  const dueN = scope.filter((i) => { const d = daysTo(i.expiry); return d !== null && d <= 60; }).length;
  const chips = [{ id: 'tutto', label: 'Tutto', icon: '' }, { id: 'aperti', label: 'Da fare', icon: '📌' }, ...CATS]
    .filter((c) => c.id === 'tutto' || c.id === 'aperti' || count(c.id) > 0)
    .map((c) => `<button class="chip ${ui.cat === c.id ? 'active' : ''}" data-cat="${c.id}">${c.icon ? c.icon + ' ' : ''}${esc(c.label)}<span class="n">${count(c.id)}</span></button>`).join('');
  const houseSel = data.houses.length > 1
    ? `<div class="chips">${['tutte', ...data.houses].map((h) => `<button class="chip ${ui.house === h ? 'active' : ''}" data-house="${esc(h)}">${h === 'tutte' ? 'Tutte le case' : '🏠 ' + esc(h)}</button>`).join('')}</div>`
    : '';
  $('#app').innerHTML = `
    <input class="search" id="q" type="search" placeholder="Cerca: modello, codice, stanza, fornitore…" value="${esc(ui.q)}">
    ${houseSel}
    <div class="summary">
      <div class="stat" data-goto="all"><b>${scope.length}</b><span>schede</span></div>
      <div class="stat" data-goto="open"><b>${openN}</b><span>da fare</span></div>
      <div class="stat" data-goto="due"><b>${dueN}</b><span>scadenze ≤ 60 gg</span></div>
    </div>
    <div class="chips">${chips}</div>
    <div class="list">${items.map(cardHtml).join('') || '<div class="empty">Nessuna scheda trovata.</div>'}</div>`;
  const act = $('#app .chips .chip.active[data-cat]');
  if (act) act.scrollIntoView({ inline: 'center', block: 'nearest' });
  const q = $('#q');
  q.addEventListener('input', () => { ui.q = q.value; const pos = q.selectionStart; renderList(); const nq = $('#q'); nq.focus(); nq.setSelectionRange(pos, pos); });
  $('#app').querySelectorAll('[data-cat]').forEach((b) => b.onclick = () => { ui.cat = b.dataset.cat; renderList(); });
  $('#app').querySelectorAll('[data-house]').forEach((b) => b.onclick = () => { ui.house = b.dataset.house; renderList(); });
  $('#app').querySelectorAll('.card').forEach((c) => c.onclick = () => go(`/item/${c.dataset.id}`));
  $('#app').querySelectorAll('[data-goto]').forEach((s) => s.onclick = () => {
    const g = s.dataset.goto;
    if (g === 'due') return go('/scadenze');
    ui.cat = g === 'open' ? 'aperti' : 'tutto'; renderList();
  });
}

/* ---------- Dettaglio ---------- */
function renderItem(id) {
  const it = data.items.find((i) => i.id === id);
  if (!it) return go('/');
  const c = catOf(it.cat);
  const st = statusOf(it.status);
  $('#pageTitle').textContent = `${c.icon} ${c.label}`;
  const rows = [
    ['Casa', it.house], ['Posizione', it.room], ['Marca', it.brand], ['Modello', it.model], ['Codice / S.N.', it.code],
    ['Stato', st ? `<span class="badge ${st.cls}">${esc(st.label)}</span>` : '', true],
    ['Data', fmtDate(it.date)], ['Scadenza', fmtDate(it.expiry)], ['Fornitore', it.supplier], ['Prezzo', it.price],
    ['Valutazione', it.rating ? `<span class="stars">${'★'.repeat(it.rating)}${'☆'.repeat(5 - it.rating)}</span>` : '', true],
    ['Link', it.link ? `<a href="${esc(it.link)}" target="_blank" rel="noopener">apri ↗</a>` : '', true],
    ['Tag', (it.tags || []).join(', ')]
  ].filter((r) => r[1]);
  const specs = (it.specs || []).filter((s) => s.k || s.v);
  const log = (it.log || []).slice().sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  $('#app').innerHTML = `
    <div class="panel">
      <h2>${esc(it.title)}</h2>
      <dl class="kv">${rows.map(([k, v, raw]) => `<dt>${esc(k)}</dt><dd>${raw ? v : esc(v)}</dd>`).join('')}</dl>
      ${it.notes ? `<h3>Note</h3><div class="notes">${esc(it.notes)}</div>` : ''}
    </div>
    ${specs.length ? `<div class="panel"><h2>Specifiche</h2><dl class="kv">${specs.map((s) => `<dt>${esc(s.k)}</dt><dd>${esc(s.v)}</dd>`).join('')}</dl></div>` : ''}
    <div class="panel">
      <h2>Storico</h2>
      ${log.length ? `<ul class="log">${log.map((l) => `<li><div class="d">${esc(fmtDate(l.date))}</div>${esc(l.text)}</li>`).join('')}</ul>` : '<div class="hint">Nessuna voce.</div>'}
      <form id="quickLog" class="actions" style="align-items:center">
        <input type="date" id="qlDate" value="${today()}" style="width:auto">
        <input type="text" id="qlText" placeholder="Aggiungi voce allo storico…" style="flex:1;min-width:160px">
        <button class="btn primary small" type="submit">Aggiungi</button>
      </form>
    </div>
    <div class="actions">
      <button class="btn primary" id="bEdit">✏️ Modifica</button>
      <button class="btn" id="bDup">⧉ Duplica</button>
      <button class="btn danger" id="bDel">🗑 Elimina</button>
      <button class="btn" id="bBack">← Indietro</button>
    </div>`;
  $('#bEdit').onclick = () => go(`/edit/${it.id}`);
  $('#bBack').onclick = () => go('/');
  $('#bDup').onclick = () => {
    const copy = JSON.parse(JSON.stringify(it));
    copy.id = uid(); copy.title += ' (copia)'; copy.log = []; copy.updated = new Date().toISOString();
    data.items.push(copy); persist(); go(`/edit/${copy.id}`);
  };
  $('#bDel').onclick = () => {
    if (!confirm(`Eliminare "${it.title}"?`)) return;
    data.items = data.items.filter((i) => i.id !== it.id); persist(); toast('Scheda eliminata'); go('/');
  };
  $('#quickLog').onsubmit = (e) => {
    e.preventDefault();
    const text = $('#qlText').value.trim();
    if (!text) return;
    (it.log = it.log || []).push({ date: $('#qlDate').value || today(), text });
    it.updated = new Date().toISOString(); persist(); renderItem(it.id);
  };
}

/* ---------- Modifica ---------- */
function rowSpec(s = { k: '', v: '' }) {
  return `<div class="r"><input placeholder="Voce (es. Potenza)" value="${esc(s.k)}" data-k><input placeholder="Valore" value="${esc(s.v)}" data-v><button type="button" class="btn small" data-rm>✕</button></div>`;
}
function rowLog(l = { date: today(), text: '' }) {
  return `<div class="r log"><input type="date" value="${esc(l.date)}" data-d><input placeholder="Cosa è stato fatto" value="${esc(l.text)}" data-t><button type="button" class="btn small" data-rm>✕</button></div>`;
}
function renderEdit(id, presetCat) {
  const isNew = !id;
  const it = isNew
    ? { id: uid(), cat: presetCat || (ui.cat !== 'tutto' && ui.cat !== 'aperti' ? ui.cat : 'elettrodomestici'), title: '', house: ui.house !== 'tutte' ? ui.house : data.houses[0], status: 'ok', specs: [], log: [], tags: [] }
    : data.items.find((i) => i.id === id);
  if (!it) return go('/');
  $('#pageTitle').textContent = isNew ? 'Nuova scheda' : 'Modifica';
  const opt = (list, sel) => list.map((o) => `<option value="${esc(o.id ?? o)}" ${(o.id ?? o) === sel ? 'selected' : ''}>${esc(o.icon ? o.icon + ' ' + o.label : o.label ?? o)}</option>`).join('');
  $('#app').innerHTML = `
  <form id="f" class="panel">
    <div class="field"><label>Titolo *</label><input name="title" required value="${esc(it.title)}" placeholder="es. Frigorifero cucina"></div>
    <div class="row2">
      <div class="field"><label>Categoria</label><select name="cat">${opt(CATS, it.cat)}</select></div>
      <div class="field"><label>Stato</label><select name="status">${opt(STATUSES, it.status)}</select></div>
    </div>
    <div class="row2">
      <div class="field"><label>Casa</label><select name="house">${opt(data.houses, it.house)}</select></div>
      <div class="field"><label>Posizione / stanza</label><input name="room" value="${esc(it.room)}" placeholder="es. Cucina"></div>
    </div>
    <div class="row2">
      <div class="field"><label>Marca</label><input name="brand" value="${esc(it.brand)}"></div>
      <div class="field"><label>Modello</label><input name="model" value="${esc(it.model)}"></div>
    </div>
    <div class="field"><label>Codice / numero di serie</label><input name="code" value="${esc(it.code)}"></div>
    <div class="row2">
      <div class="field"><label>Data (acquisto/installazione)</label><input type="date" name="date" value="${esc(it.date)}"></div>
      <div class="field"><label>Scadenza / prossima verifica</label><input type="date" name="expiry" value="${esc(it.expiry)}"></div>
    </div>
    <div class="row2">
      <div class="field"><label>Fornitore / negozio</label><input name="supplier" value="${esc(it.supplier)}"></div>
      <div class="field"><label>Prezzo</label><input name="price" value="${esc(it.price)}" placeholder="es. 59,40 €"></div>
    </div>
    <div class="row2">
      <div class="field"><label>Valutazione</label><select name="rating"><option value="">—</option>${[1, 2, 3, 4, 5].map((n) => `<option value="${n}" ${it.rating === n ? 'selected' : ''}>${'★'.repeat(n)}</option>`).join('')}</select></div>
      <div class="field"><label>Link</label><input name="link" type="url" value="${esc(it.link)}" placeholder="https://…"></div>
    </div>
    <div class="field"><label>Tag (separati da virgola)</label><input name="tags" value="${esc((it.tags || []).join(', '))}"></div>
    <div class="field"><label>Note</label><textarea name="notes">${esc(it.notes)}</textarea></div>
    <h3>Specifiche</h3>
    <div class="rows" id="specs">${(it.specs || []).map(rowSpec).join('')}</div>
    <button type="button" class="btn small" id="addSpec">＋ Specifica</button>
    <h3>Storico</h3>
    <div class="rows" id="logs">${(it.log || []).map(rowLog).join('')}</div>
    <button type="button" class="btn small" id="addLog">＋ Voce storico</button>
    <div class="actions">
      <button class="btn primary" type="submit">💾 Salva</button>
      <button class="btn" type="button" id="bCancel">Annulla</button>
    </div>
  </form>`;
  const wireRm = () => $('#app').querySelectorAll('[data-rm]').forEach((b) => b.onclick = () => b.parentElement.remove());
  wireRm();
  $('#addSpec').onclick = () => { $('#specs').insertAdjacentHTML('beforeend', rowSpec()); wireRm(); };
  $('#addLog').onclick = () => { $('#logs').insertAdjacentHTML('beforeend', rowLog()); wireRm(); };
  $('#bCancel').onclick = () => go(isNew ? '/' : `/item/${it.id}`);
  $('#f').onsubmit = (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const get = (k) => (fd.get(k) || '').toString().trim();
    Object.assign(it, {
      title: get('title'), cat: get('cat'), status: get('status'), house: get('house'), room: get('room'),
      brand: get('brand'), model: get('model'), code: get('code'), date: get('date'), expiry: get('expiry'),
      supplier: get('supplier'), price: get('price'), rating: get('rating') ? Number(get('rating')) : null,
      link: get('link'), notes: get('notes'),
      tags: get('tags').split(',').map((t) => t.trim()).filter(Boolean),
      specs: [...$('#specs').children].map((r) => ({ k: $('[data-k]', r).value.trim(), v: $('[data-v]', r).value.trim() })).filter((s) => s.k || s.v),
      log: [...$('#logs').children].map((r) => ({ date: $('[data-d]', r).value, text: $('[data-t]', r).value.trim() })).filter((l) => l.text),
      updated: new Date().toISOString()
    });
    if (isNew) data.items.push(it);
    persist(); toast('Salvato'); go(`/item/${it.id}`);
  };
}

/* ---------- Scadenze ---------- */
function renderDeadlines() {
  $('#pageTitle').textContent = '⏰ Scadenze';
  const items = data.items.filter((i) => i.expiry && (ui.house === 'tutte' || i.house === ui.house))
    .sort((a, b) => a.expiry.localeCompare(b.expiry));
  $('#app').innerHTML = `
    <div class="list">${items.map(cardHtml).join('') || '<div class="empty">Nessuna scadenza impostata.</div>'}</div>
    <div class="actions"><button class="btn" id="bBack">← Indietro</button></div>`;
  $('#app').querySelectorAll('.card').forEach((c) => c.onclick = () => go(`/item/${c.dataset.id}`));
  $('#bBack').onclick = () => go('/');
}

/* ---------- Impostazioni ---------- */
function renderSettings() {
  $('#pageTitle').textContent = '⚙️ Impostazioni';
  $('#app').innerHTML = `
  <div class="panel">
    <h2>Case</h2>
    <form id="fh">
      <div class="field"><label>Nomi delle case, separati da virgola</label><input name="houses" value="${esc(data.houses.join(', '))}"></div>
      <p class="hint">Rinominando una casa, le schede vengono aggiornate di conseguenza (per posizione nell'elenco).</p>
      <button class="btn primary small" type="submit">Salva case</button>
    </form>
  </div>
  <div class="panel">
    <h2>Sincronizzazione GitHub</h2>
    <p class="hint">I dati vengono salvati come file JSON in un repository (consigliato <b>privato</b>, separato da quello dell'app). Serve un token "fine-grained" con permesso <b>Contents: Read and write</b> solo su quel repository. Il token resta solo su questo dispositivo.</p>
    <form id="fg">
      <div class="row2">
        <div class="field"><label>Utente/organizzazione</label><input name="owner" value="${esc(cfg.owner)}" placeholder="es. mariorossi" autocomplete="off"></div>
        <div class="field"><label>Repository dati</label><input name="repo" value="${esc(cfg.repo)}" placeholder="es. casa-dati" autocomplete="off"></div>
      </div>
      <div class="row2">
        <div class="field"><label>Percorso file</label><input name="path" value="${esc(cfg.path || 'data.json')}"></div>
        <div class="field"><label>Branch</label><input name="branch" value="${esc(cfg.branch || 'main')}"></div>
      </div>
      <div class="field"><label>Token</label><input name="token" type="password" value="${esc(cfg.token)}" placeholder="github_pat_…" autocomplete="off"></div>
      <div class="field"><label><input type="checkbox" name="autoSync" ${cfg.autoSync ? 'checked' : ''} style="width:auto"> Salva automaticamente su GitHub dopo ogni modifica</label></div>
      <div class="actions">
        <button class="btn primary small" type="submit">Salva configurazione</button>
        <button class="btn small" type="button" id="bPull">⬇️ Scarica da GitHub</button>
        <button class="btn small" type="button" id="bPush">⬆️ Salva su GitHub</button>
      </div>
      <p class="hint">${meta.lastSync ? 'Ultima sincronizzazione: ' + new Date(meta.lastSync).toLocaleString('it-IT') : 'Mai sincronizzato.'}</p>
    </form>
  </div>
  <div class="panel">
    <h2>Backup</h2>
    <div class="actions">
      <button class="btn small" id="bExport">💾 Esporta JSON</button>
      <label class="btn small" style="display:inline-block">📂 Importa JSON<input type="file" id="fImport" accept="application/json,.json" hidden></label>
      <button class="btn small danger" id="bReset">↺ Ripristina dati iniziali</button>
    </div>
    <p class="hint">Versione app ${APP_VERSION} · ${data.items.length} schede</p>
  </div>
  <div class="actions"><button class="btn" id="bBack">← Indietro</button></div>`;

  $('#fh').onsubmit = (e) => {
    e.preventDefault();
    const next = new FormData(e.target).get('houses').toString().split(',').map((h) => h.trim()).filter(Boolean);
    if (!next.length) return toast('Serve almeno una casa');
    const prev = data.houses.slice();
    data.items.forEach((it) => {
      const idx = prev.indexOf(it.house);
      if (idx >= 0 && next[idx]) it.house = next[idx];
      else if (!next.includes(it.house)) it.house = next[0];
    });
    data.houses = next; ui.house = 'tutte'; persist(); toast('Case aggiornate');
  };
  const saveCfg = (silent) => {
    const fd = new FormData($('#fg'));
    const next = {
      owner: fd.get('owner').toString().trim(), repo: fd.get('repo').toString().trim(),
      path: fd.get('path').toString().trim() || 'data.json', branch: fd.get('branch').toString().trim() || 'main',
      token: fd.get('token').toString().trim(), autoSync: fd.get('autoSync') === 'on'
    };
    const changed = ['owner', 'repo', 'path', 'branch', 'token'].some((k) => next[k] !== cfg[k]);
    cfg = next;
    if (changed) meta.sha = null;
    safeSet(LS_CFG, cfg); safeSet(LS_META, meta); updateSyncBadge();
    const missing = [['owner', 'Utente'], ['repo', 'Repository'], ['token', 'Token']].filter(([k]) => !cfg[k]).map(([, l]) => l);
    if (missing.length) { toast('Manca: ' + missing.join(', ')); return false; }
    if (!silent) toast('Configurazione salvata');
    return true;
  };
  $('#fg').onsubmit = (e) => { e.preventDefault(); saveCfg(false); };
  $('#bPull').onclick = () => { if (saveCfg(true)) ghPull(); };
  $('#bPush').onclick = () => { if (saveCfg(true)) ghPush(); };
  $('#bExport').onclick = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = `casa-backup-${today()}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  $('#fImport').onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const j = JSON.parse(await file.text());
      if (!Array.isArray(j.items)) throw new Error('Formato non valido');
      if (!confirm(`Importare ${j.items.length} schede? I dati attuali verranno sostituiti.`)) return;
      data = j; if (!Array.isArray(data.houses) || !data.houses.length) data.houses = ['Casa'];
      persist(); toast('Importazione completata'); go('/');
    } catch (err) { toast('Errore: ' + err.message); }
  };
  $('#bReset').onclick = async () => {
    if (!confirm('Sostituire tutti i dati con quelli iniziali?')) return;
    const r = await fetch('data/seed.json', { cache: 'no-store' });
    data = await r.json(); persist(); toast('Dati iniziali ripristinati'); go('/');
  };
  $('#bBack').onclick = () => go('/');
}

/* ---------- Avvio ---------- */
async function init() {
  await loadData();
  $('#btnHome').onclick = () => { ui.cat = 'tutto'; ui.q = ''; go('/'); route(); };
  $('#btnSettings').onclick = () => go('/settings');
  $('#btnAdd').onclick = () => go('/new');
  window.addEventListener('hashchange', route);
  updateSyncBadge();
  route();
  if (ghConfigured() && !meta.dirty) ghPull(true);
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}
init();
