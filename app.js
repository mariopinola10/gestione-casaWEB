/* Casa – Registro di casa
 * Web app statica (PWA): dati in localStorage, sincronizzazione opzionale
 * con un file JSON in un repository GitHub (anche privato) tramite API.
 * Le foto vengono salvate nello stesso repository dati (cartella photos/).
 */
'use strict';

const APP_VERSION = '1.7.0';
const LS_DATA = 'casa.data.v1';
const LS_CFG = 'casa.cfg.v1';
const LS_META = 'casa.meta.v1';

const CATS = [
  { id: 'illuminazione', label: 'Luci e lampade', icon: '💡' },
  { id: 'elettrodomestici', label: 'Elettrodomestici', icon: '🧊' },
  { id: 'impianti', label: 'Impianti', icon: '⚡' },
  { id: 'domotica', label: 'Domotica', icon: '🎛️' },
  { id: 'sicurezza', label: 'Sicurezza', icon: '🚨' },
  { id: 'contatti', label: 'Contatti', icon: '📞' },
  { id: 'fornitori', label: 'Fornitori', icon: '🏪' },
  { id: 'ricambi', label: 'Ricambi e acquisti', icon: '🔩' },
  { id: 'manuali', label: 'Manuali e documenti', icon: '📘' },
  { id: 'istruzioni', label: 'Istruzioni operative', icon: '📋' },
  { id: 'interventi', label: 'Interventi', icon: '🛠️' },
  { id: 'strumenti', label: 'Strumenti', icon: '🧰' },
  { id: 'note', label: 'Note', icon: '📝' }
];
const STATUSES = [
  { id: 'ok', label: 'OK', cls: 'ok' },
  { id: 'da-fare', label: 'Da fare', cls: 'warn' },
  { id: 'in-prova', label: 'In prova', cls: '' },
  { id: 'in-corso', label: 'In corso', cls: '' },
  { id: 'da-verificare', label: 'Da verificare', cls: 'warn' },
  { id: 'da-comprare', label: 'Da comprare', cls: 'warn' },
  { id: 'da-rendere', label: 'Da rendere', cls: 'danger' },
  { id: 'guasto', label: 'Guasto', cls: 'danger' },
  { id: 'dismesso', label: 'Dismesso', cls: 'muted' }
];
const OPEN_STATUSES = ['da-fare', 'in-prova', 'in-corso', 'da-verificare', 'da-comprare', 'da-rendere', 'guasto'];

// Gruppi di campi opzionali, nell'ordine in cui vengono mostrati.
// Campo: [chiave, etichetta, placeholder, tipo]  (tipo: 'date' | 'item')
const GROUPS = {
  ctrl: {
    title: 'Punto luce Crestron / comando', icon: '🎛️', openFor: ['illuminazione', 'domotica'], showFor: ['illuminazione', 'domotica'],
    fields: [
      ['nomeCrestron', 'Nome Crestron (da script)'], ['tipo', 'Tipo comando', 'Dimmer, On/Off, Scena, RGB, Persiana…'],
      ['modulo', 'Modulo / canale', 'es. DIN-1DIM4 ch2'], ['joinCmd', 'Join comando (CIP)'], ['joinFb', 'Join feedback (CIP)'],
      ['joinXml', 'Join XML'], ['joinAp2', 'Join AP2 / EISC'], ['haEntity', 'Entità Home Assistant'], ['script', 'Script bridge']
    ]
  },
  fixture: {
    title: 'Apparecchio', icon: '🏮', openFor: ['illuminazione'], showFor: ['illuminazione'],
    fields: [['apparecchio', 'Marca e modello'], ['codice', 'Codice'], ['corpi', 'Numero di corpi'], ['note', 'Note apparecchio']]
  },
  dimmer: {
    title: 'Dimmer', icon: '🎚️', openFor: [], showFor: ['illuminazione'],
    fields: [['modulo', 'Modulo dimmer', 'es. DIN-1DIM4'], ['canale', 'Canale'], ['taglio', 'Tipo di regolazione', 'trailing edge, 0–10 V…'],
      ['caricoMax', 'Carico massimo'], ['note', 'Compatibilità / note']]
  },
  lamp: {
    title: 'Lampadina', icon: '💡', openFor: ['illuminazione'], showFor: ['illuminazione', 'ricambi'],
    fields: [
      ['attuale', 'Modello installato'], ['attacco', 'Attacco', 'es. E27, R7s, 2G11, G5'], ['potenza', 'Potenza', 'es. 36 W'],
      ['kelvin', 'Temperatura colore', 'es. 3000 K / 830'], ['lumen', 'Lumen'], ['dimensioni', 'Lunghezza / dimensioni', 'es. 1149 mm'],
      ['dimmerabile', 'Dimmerabile', 'sì / no / da verificare'], ['qta', 'Quantità installate'],
      ['fornitore', 'Fornitore'], ['prezzo', 'Prezzo'], ['acquisto', 'Data acquisto', '', 'date'],
      ['sostituzione', 'Sostituzione LED / ricambio'], ['scorte', 'Scorte in casa'], ['criticita', 'Criticità', 'Alta / Media / Bassa']
    ]
  },
  maint: {
    title: 'Manutenzione e scadenze', icon: '⏰', openFor: [], showFor: null,
    fields: [['prossima', 'Prossima revisione / scadenza', '', 'date'], ['frequenza', 'Frequenza', 'es. ogni anno'],
      ['ultima', 'Ultima revisione', '', 'date'], ['note', 'Note']]
  },
  spare: {
    title: 'Ricambio: dove va', icon: '🔁', openFor: ['ricambi'], showFor: ['ricambi'],
    fields: [['per', 'Da installare / installato su', '', 'item'], ['dove', 'Dove è conservato'], ['stato', 'Stato ricambio', 'in casa, da comprare, installato…'],
      ['scorte', 'Quantità di scorta']]
  },
  contact: {
    title: 'Contatti', icon: '📇', openFor: ['fornitori', 'contatti'], showFor: ['fornitori', 'contatti'],
    fields: [['referente', 'Referente'], ['telefono', 'Telefono', '', 'tel'], ['email', 'Email', '', 'email'], ['sito', 'Sito web', 'https://…', 'url'],
      ['indirizzo', 'Indirizzo'], ['orari', 'Orari'], ['fornisce', 'Cosa fa / cosa fornisce', 'es. elettricista, materiale elettrico, amministratore'],
      ['esperienza', 'Come ci siamo trovati', 'tempi, prezzi, assistenza…']]
  },
  doc: {
    title: 'Documento', icon: '📘', openFor: ['manuali'], showFor: ['manuali'],
    fields: [['tipo', 'Tipo', 'manuale, scheda tecnica, garanzia, schema, fattura…'], ['per', 'Riferito a', '', 'item'],
      ['lingua', 'Lingua'], ['pagine', 'Pagine utili / note']]
  },
  howto: {
    title: 'Istruzione operativa', icon: '📋', openFor: ['istruzioni'], showFor: ['istruzioni'],
    fields: [['per', 'Riferita a', '', 'item'], ['durata', 'Tempo indicativo'], ['attrezzi', 'Attrezzi e materiali'],
      ['sicurezza', 'Sicurezza e avvertenze']]
  }
};
const REL_LABEL = { spare: '🔁 Ricambi', doc: '📘 Manuali e documenti', howto: '📋 Istruzioni' };
function linksOf(it) { return [...(it.links || []), ...(it.link ? [{ label: 'Link', url: it.link }] : [])].filter((l) => l.url); }
function supplierCard(name) {
  const n = (name || '').trim().toLowerCase();
  return n ? data.items.find((i) => i.cat === 'fornitori' && i.title.trim().toLowerCase() === n) : null;
}
const groupVisible = (g, it) => !GROUPS[g].showFor || GROUPS[g].showFor.includes(it.cat) || Object.values(it[g] || {}).some(Boolean);
const fieldLabel = (g, k) => (GROUPS[g].fields.find((f) => f[0] === k) || [k, k])[1];
function nextDate(it) {
  return [it.expiry, it.maint && it.maint.prossima].filter(Boolean).sort()[0] || '';
}

/* ---------- Stato ---------- */
let data = null;      // { version, updated, houses: [], items: [] }
let cfg = {};         // { owner, repo, path, branch, token, autoSync }
let meta = {};        // { sha, dirty, lastSync }
const ui = { cat: 'tutto', q: '', house: 'tutte', room: 'tutte' };
const photoCache = new Map();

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
function lastLog(it) {
  return (it.log || []).map((l) => l.date).filter(Boolean).sort().pop() || '';
}
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.remove('show'), 2800);
}
function safeGet(key, fallback) {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch { return fallback; }
}
function safeSet(key, val) {
  try { localStorage.setItem(key, JSON.stringify(val)); return true; } catch (e) { toast('Spazio sul dispositivo esaurito: configura GitHub per le foto'); return false; }
}
function normalize(d) {
  if (!Array.isArray(d.houses) || !d.houses.length) d.houses = ['Casa'];
  if (!Array.isArray(d.items)) d.items = [];
  return d;
}

/* ---------- Persistenza locale ---------- */
async function loadData() {
  cfg = safeGet(LS_CFG, { branch: 'main', path: 'data.json', autoSync: true });
  if (cfg.ai && (cfg.ai.enabled || /3B/.test(cfg.ai.model || ''))) { cfg.ai = { model: 'Qwen2.5-0.5B-Instruct' }; safeSet(LS_CFG, cfg); }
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
  normalize(data);
}
function persist(markDirty = true) {
  data.updated = new Date().toISOString();
  safeSet(LS_DATA, data);
  if (markDirty) { meta.dirty = true; safeSet(LS_META, meta); }
  updateSyncBadge();
  updateBell();
  if (markDirty && cfg.autoSync && ghConfigured()) {
    clearTimeout(persist._t);
    persist._t = setTimeout(() => ghPush(true), 1500);
  }
}

/* ---------- GitHub ---------- */
function ghConfigured() { return !!(cfg.owner && cfg.repo && cfg.path && cfg.token); }
function ghUrlFor(path) {
  const p = path.split('/').map(encodeURIComponent).join('/');
  return `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/contents/${p}`;
}
const ghUrl = () => ghUrlFor(cfg.path);
const ghRef = () => `ref=${encodeURIComponent(cfg.branch || 'main')}`;
function ghHeaders(extra = {}) {
  return { Authorization: `Bearer ${cfg.token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...extra };
}
async function ghError(r) {
  const msg = (await r.json().catch(() => ({}))).message || r.statusText;
  return new Error(`GitHub ${r.status}: ${msg}`);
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
  // Metadati (sha) + contenuto raw: funziona anche oltre 1 MB
  const m = await fetch(`${ghUrl()}?${ghRef()}`, { headers: ghHeaders(), cache: 'no-store' });
  if (m.status === 404) return null;
  if (!m.ok) throw await ghError(m);
  const j = await m.json();
  let text;
  if (j.content && j.encoding === 'base64') text = b64DecodeUtf8(j.content);
  else {
    const r = await fetch(`${ghUrl()}?${ghRef()}`, { headers: ghHeaders({ Accept: 'application/vnd.github.raw+json' }), cache: 'no-store' });
    if (!r.ok) throw await ghError(r);
    text = await r.text();
  }
  return { sha: j.sha, data: JSON.parse(text) };
}
async function ghPull(force = false) {
  if (!ghConfigured()) return toast('Configura prima GitHub nelle impostazioni');
  if (meta.dirty && !force && !confirm('Hai modifiche non salvate su GitHub. Scaricando le perdi. Continuare?')) return;
  setBadge('⏳ scarico…');
  try {
    const remote = await ghFetchRemote();
    if (!remote) { toast(`File non trovato: controlla utente, repository (${cfg.repo}), branch (${cfg.branch}) e permessi del token`); updateSyncBadge(); return; }
    data = normalize(remote.data);
    meta = { sha: remote.sha, dirty: false, lastSync: new Date().toISOString() };
    safeSet(LS_DATA, data); safeSet(LS_META, meta);
    toast(`Scaricate ${data.items.length} schede da GitHub`);
    updateBell();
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
    if (!r.ok) throw await ghError(r);
    const j = await r.json();
    meta = { sha: j.content.sha, dirty: false, lastSync: new Date().toISOString() };
    safeSet(LS_META, meta);
    if (!silent) toast('Salvato su GitHub');
  } catch (e) { toast(e.message); }
  updateSyncBadge();
}
function setBadge(t) {
  const el = $('#syncBadge');
  el.title = t;
  // su schermi stretti mostro solo il simbolo, per lasciare spazio al titolo
  el.textContent = window.matchMedia('(max-width: 480px)').matches ? (t.startsWith('solo') ? '⌂' : t.split(' ')[0]) : t;
}
function updateSyncBadge() {
  if (!ghConfigured()) return setBadge('solo locale');
  setBadge(meta.dirty ? '● da salvare' : '✓ sincronizzato');
}

/* ---------- Foto ---------- */
function resizeImage(file, max = 1600, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Immagine non leggibile')); };
    img.src = url;
  });
}
async function addPhotos(it, files) {
  if (!files.length) return;
  if (!ghConfigured() && !confirm('GitHub non è configurato: le foto resteranno solo su questo dispositivo e occupano spazio. Continuare?')) return;
  it.photos = it.photos || [];
  let ok = 0;
  for (const file of files) {
    try {
      toast(`Carico foto ${ok + 1}/${files.length}…`);
      const dataUrl = await resizeImage(file);
      const name = `${new Date().toISOString().replace(/[:.]/g, '-')}.jpg`;
      if (ghConfigured()) {
        const path = `photos/${it.id}/${name}`;
        const r = await fetch(ghUrlFor(path), {
          method: 'PUT',
          headers: { ...ghHeaders(), 'Content-Type': 'application/json' },
          body: JSON.stringify({ message: `Foto ${it.title}`, content: dataUrl.split(',')[1], branch: cfg.branch || 'main' })
        });
        if (!r.ok) throw await ghError(r);
        photoCache.set(path, dataUrl);
        it.photos.push({ path, date: today(), caption: '' });
      } else {
        it.photos.push({ data: dataUrl, date: today(), caption: '' });
      }
      ok++;
    } catch (e) { toast(e.message); }
  }
  if (ok) { it.updated = new Date().toISOString(); persist(); toast(`${ok} foto aggiunte`); }
  renderItem(it.id);
}
const MIME = { pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', txt: 'text/plain', html: 'text/html', csv: 'text/csv' };
function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1]);
    r.onerror = () => reject(new Error('File non leggibile'));
    r.readAsDataURL(file);
  });
}
async function addFiles(it, files) {
  if (!files.length) return;
  if (!ghConfigured()) { toast('Per gli allegati serve la sincronizzazione GitHub (⚙️ Impostazioni)'); return; }
  it.files = it.files || [];
  let ok = 0;
  for (const file of files) {
    if (file.size > 25 * 1024 * 1024) { toast(`${file.name}: troppo grande (max 25 MB)`); continue; }
    try {
      toast(`Carico ${file.name}…`);
      const safe = file.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w.-]+/g, '_');
      const path = `files/${it.id}/${Date.now().toString(36)}-${safe}`;
      const r = await fetch(ghUrlFor(path), {
        method: 'PUT', headers: { ...ghHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: `Allegato ${it.title}: ${file.name}`, content: await fileToBase64(file), branch: cfg.branch || 'main' })
      });
      if (!r.ok) throw await ghError(r);
      it.files.push({ path, name: file.name, size: file.size, date: today() });
      ok++;
    } catch (e) { toast(e.message); }
  }
  if (ok) { it.updated = new Date().toISOString(); persist(); toast(`${ok} allegati aggiunti`); }
  renderItem(it.id);
}
async function openFile(f) {
  if (!ghConfigured()) return toast('Configura GitHub per aprire gli allegati');
  const w = window.open('', '_blank');
  try {
    const r = await fetch(`${ghUrlFor(f.path)}?${ghRef()}`, { headers: ghHeaders({ Accept: 'application/vnd.github.raw+json' }) });
    if (!r.ok) throw await ghError(r);
    const ext = (f.name.split('.').pop() || '').toLowerCase();
    const blob = new Blob([await r.arrayBuffer()], { type: MIME[ext] || 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    if (MIME[ext] && w) { w.location.href = url; }
    else { if (w) w.close(); const a = document.createElement('a'); a.href = url; a.download = f.name; a.click(); }
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  } catch (e) { if (w) w.close(); toast(e.message); }
}
async function deleteFile(it, idx) {
  const f = it.files[idx];
  if (!f || !confirm(`Eliminare l'allegato "${f.name}"?`)) return;
  try {
    const m = await fetch(`${ghUrlFor(f.path)}?${ghRef()}`, { headers: ghHeaders() });
    if (m.ok) {
      const { sha } = await m.json();
      await fetch(ghUrlFor(f.path), { method: 'DELETE', headers: { ...ghHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: `Rimosso allegato ${f.name}`, sha, branch: cfg.branch || 'main' }) });
    }
  } catch { /* il riferimento viene comunque rimosso */ }
  it.files.splice(idx, 1); it.updated = new Date().toISOString(); persist(); renderItem(it.id);
}
async function photoSrc(p) {
  if (p.data) return p.data;
  if (!p.path) return '';
  if (photoCache.has(p.path)) return photoCache.get(p.path);
  if (!ghConfigured()) return '';
  const r = await fetch(`${ghUrlFor(p.path)}?${ghRef()}`, { headers: ghHeaders({ Accept: 'application/vnd.github.raw+json' }) });
  if (!r.ok) throw await ghError(r);
  const url = URL.createObjectURL(await r.blob());
  photoCache.set(p.path, url);
  return url;
}
async function deletePhoto(it, idx) {
  const p = it.photos[idx];
  if (!p || !confirm('Eliminare questa foto?')) return;
  if (p.path && ghConfigured()) {
    try {
      const m = await fetch(`${ghUrlFor(p.path)}?${ghRef()}`, { headers: ghHeaders() });
      if (m.ok) {
        const { sha } = await m.json();
        await fetch(ghUrlFor(p.path), {
          method: 'DELETE', headers: { ...ghHeaders(), 'Content-Type': 'application/json' },
          body: JSON.stringify({ message: `Rimossa foto ${it.title}`, sha, branch: cfg.branch || 'main' })
        });
      }
    } catch { /* il riferimento viene comunque rimosso */ }
  }
  it.photos.splice(idx, 1);
  it.updated = new Date().toISOString();
  persist(); closeViewer(); renderItem(it.id);
}
function openViewer(it, idx) {
  const p = it.photos[idx];
  const v = document.createElement('div');
  v.className = 'viewer'; v.id = 'viewer';
  v.innerHTML = `<img alt=""><div class="vbar">
    <span class="vcap">${esc(p.caption || '')} ${p.date ? esc(fmtDate(p.date)) : ''}</span>
    <button class="btn small" data-act="prev">‹</button><button class="btn small" data-act="next">›</button>
    <button class="btn small danger" data-act="del">🗑</button><button class="btn small" data-act="close">✕</button></div>`;
  document.body.appendChild(v);
  photoSrc(p).then((s) => { $('img', v).src = s; }).catch((e) => toast(e.message));
  v.onclick = (e) => {
    const a = e.target.dataset.act;
    if (a === 'close' || e.target === v) closeViewer();
    else if (a === 'del') deletePhoto(it, idx);
    else if (a === 'prev' || a === 'next') {
      const n = (idx + (a === 'next' ? 1 : -1) + it.photos.length) % it.photos.length;
      closeViewer(); openViewer(it, n);
    }
  };
}
function closeViewer() { const v = $('#viewer'); if (v) v.remove(); }

/* ---------- Notifiche ---------- */
const LS_SEEN = 'casa.notif.v1';
function notifications() {
  const out = [];
  data.items.forEach((it) => {
    const nd = nextDate(it);
    const d = daysTo(nd);
    const what = (it.maint && it.maint.prossima === nd && (it.maint.note || it.maint.frequenza)) || (it.expiry === nd ? 'Scadenza' : 'Revisione');
    if (d !== null && d < 0) out.push({ it, key: `${it.id}|${nd}`, level: 'danger', group: 'Scadute', text: `${what} · scaduta il ${fmtDate(nd)}`, d });
    else if (d !== null && d <= 30) out.push({ it, key: `${it.id}|${nd}`, level: 'warn', group: 'Entro 30 giorni', text: `${what} · ${d === 0 ? 'oggi' : d === 1 ? 'domani' : 'tra ' + d + ' giorni'} (${fmtDate(nd)})`, d });
    if (it.status === 'guasto') out.push({ it, key: `${it.id}|guasto`, level: 'danger', group: 'Guasti', text: 'Segnato come guasto', d: -999 });
  });
  return out.sort((a, b) => a.d - b.d);
}
function unseenCount() {
  const seen = safeGet(LS_SEEN, {});
  return notifications().filter((n) => !seen[n.key]).length;
}
function updateBell() {
  const n = unseenCount();
  const b = $('#bellCount');
  if (b) { b.textContent = n > 9 ? '9+' : String(n); b.hidden = !n; }
}
function renderNotifications() {
  $('#pageTitle').textContent = '🔔 Notifiche';
  const list = notifications();
  const todo = data.items.filter((i) => OPEN_STATUSES.includes(i.status) && i.status !== 'guasto');
  const groups = ['Scadute', 'Guasti', 'Entro 30 giorni'];
  const seen = safeGet(LS_SEEN, {});
  $('#app').innerHTML = `
    ${groups.map((g) => { const l = list.filter((n) => n.group === g); return l.length ? `<h2 class="sect">${g}</h2><div class="tiles items">${l.map((n) => `<div class="card itile notif ${n.level} ${seen[n.key] ? '' : 'new'}" data-id="${esc(n.it.id)}"><span class="ti">${catOf(n.it.cat).icon}</span><span class="tt"><b>${esc(n.it.title)}</b><small>${esc(n.text)}${n.it.room ? ' · ' + esc(n.it.room) : ''}</small></span><span class="tb"></span></div>`).join('')}</div>` : ''; }).join('')}
    ${list.length ? '' : '<div class="empty">Nessuna scadenza nei prossimi 30 giorni. 🎉</div>'}
    <h2 class="sect">Da fare (${todo.length})</h2>
    <div class="tiles items">${todo.map((i) => tileHtml(i)).join('') || '<div class="hint">Niente da fare.</div>'}</div>
    <p class="hint" style="margin-top:14px">Le scadenze vengono dai campi "Scadenza" e "Prossima revisione". Puoi crearle anche dall'assistente: "ricordami di … il 15/01".</p>`;
  $('#app').querySelectorAll('.card').forEach((c) => c.onclick = () => go(`/item/${c.dataset.id}`));
  // segna come viste
  list.forEach((n) => { seen[n.key] = today(); });
  safeSet(LS_SEEN, seen); updateBell();
}
async function deviceNotify() {
  try {
    if (!('Notification' in window) || Notification.permission !== 'granted' || !cfg.deviceNotif) return;
    const last = safeGet('casa.notif.last', '');
    const list = notifications();
    if (!list.length || last === today()) return;
    const reg = await navigator.serviceWorker.getRegistration();
    const body = list.slice(0, 4).map((n) => `• ${n.it.title}: ${n.text}`).join('\n') + (list.length > 4 ? `\n…e altre ${list.length - 4}` : '');
    const opts = { body, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: 'casa-promemoria', data: { url: location.href.split('#')[0] + '#/notifiche' } };
    if (reg) await reg.showNotification(`Casa: ${list.length} promemoria`, opts); else new Notification(`Casa: ${list.length} promemoria`, opts);
    safeSet('casa.notif.last', today());
  } catch { /* le notifiche sono facoltative */ }
}

/* ---------- Routing ---------- */
function go(hash) { location.hash = hash; }
function route() {
  closeViewer();
  const h = location.hash.replace(/^#/, '') || '/';
  const [, view, id] = h.split('/');
  $('#btnAdd').classList.toggle('hidden', !!view && !['list', 'cat', 'room'].includes(view));
  $('#btnBack').classList.toggle('hidden', !view);
  document.body.classList.toggle('has-actionbar', view === 'item');
  window.scrollTo(0, 0);
  if (!view) return renderHome();
  if (view === 'list') return renderList();
  if (view === 'cat') { ui.cat = decodeURIComponent(id || 'tutto'); ui.room = 'tutte'; return renderList(); }
  if (view === 'room') { ui.room = decodeURIComponent(id || 'tutte'); ui.cat = 'tutto'; return renderList(); }
  if (view === 'item') return renderItem(id);
  if (view === 'edit') return renderEdit(id);
  if (view === 'new') return renderEdit(null, id);
  if (view === 'scadenze') return renderDeadlines();
  if (view === 'settings') return renderSettings();
  if (view === 'ai') return renderAssistant();
  if (view === 'notifiche') return renderNotifications();
  renderList();
}

/* ---------- Lista ---------- */
function groupText(it) {
  return Object.keys(GROUPS).map((g) => Object.values(it[g] || {}).join(' ')).join(' ');
}
function inScope(it) {
  return (ui.house === 'tutte' || it.house === ui.house) && (ui.room === 'tutte' || (it.room || '') === ui.room);
}
function matches(it) {
  if (!inScope(it)) return false;
  if (ui.cat === 'aperti') { if (!OPEN_STATUSES.includes(it.status)) return false; }
  else if (ui.cat !== 'tutto' && it.cat !== ui.cat) return false;
  if (ui.q) {
    const hay = [it.title, it.brand, it.model, it.code, it.room, it.house, it.supplier, it.notes, groupText(it),
      ...linksOf(it).map((l) => `${l.label} ${l.url}`), ...(it.steps || []), ...(it.files || []).map((f) => f.name),
      ...(it.tags || []), ...(it.specs || []).map((s) => `${s.k} ${s.v}`), ...(it.log || []).map((l) => l.text)]
      .join(' ').toLowerCase();
    if (!ui.q.toLowerCase().split(/\s+/).every((w) => hay.includes(w))) return false;
  }
  return true;
}
function cardHtml(it) {
  const c = catOf(it.cat);
  const st = statusOf(it.status);
  const sub = [it.brand, it.model].filter(Boolean).join(' · ') || (it.fixture && it.fixture.apparecchio) || (it.ctrl && it.ctrl.nomeCrestron) || '';
  const nd = nextDate(it);
  const d = daysTo(nd);
  const ll = lastLog(it);
  const joins = it.ctrl && [it.ctrl.joinCmd, it.ctrl.joinAp2].filter(Boolean).join(' · ');
  let exp = '';
  if (d !== null) {
    const cls = d < 0 ? 'danger' : d <= 60 ? 'warn' : 'muted';
    exp = `<span class="badge ${cls}">⏰ ${d < 0 ? 'scaduto' : fmtDate(nd)}</span>`;
  }
  return `<div class="card" data-id="${esc(it.id)}">
    <div class="ico">${c.icon}</div>
    <div class="body">
      ${it.room ? `<div class="room">📍 ${esc(it.room)}${data.houses.length > 1 ? ' · ' + esc(it.house || '') : ''}</div>` : ''}
      <div class="t">${esc(it.title)}</div>
      ${sub ? `<div class="s">${esc(sub)}</div>` : ''}
      <div class="meta">
        ${st && st.id !== 'ok' ? `<span class="badge ${st.cls}">${esc(st.label)}</span>` : ''}
        ${joins ? `<span class="badge muted">🎛️ ${esc(joins)}</span>` : ''}
        ${ll ? `<span class="badge muted">🛠 ${esc(fmtDate(ll))}</span>` : ''}
        ${(it.photos || []).length ? `<span class="badge muted">📷 ${it.photos.length}</span>` : ''}
        ${exp}
      </div>
    </div>
  </div>`;
}
function tileHtml(it, tag = '') {
  const c = catOf(it.cat);
  const st = statusOf(it.status);
  const d = daysTo(nextDate(it));
  const sub = [it.room || 'Senza stanza', data.houses.length > 1 ? it.house : ''].filter(Boolean).join(' · ');
  return `<div class="card itile" data-id="${esc(it.id)}">
    <span class="ti">${c.icon}</span>
    <span class="tt"><b>${esc(it.title)}</b><small>${esc(sub)}</small></span>
    <span class="tb">${tag ? `<span class="badge muted">${esc(tag)}</span>` : ''}${st && st.id !== 'ok' ? `<span class="badge ${st.cls}">${esc(st.label)}</span>` : ''}${d !== null && d <= 60 ? `<span class="badge ${d < 0 ? 'danger' : 'warn'}">⏰</span>` : ''}</span>
  </div>`;
}
// Tutti i collegamenti di una scheda, in entrambe le direzioni
function relationsOf(it) {
  const out = new Map();
  const add = (x, label) => { if (x && x.id !== it.id && !out.has(x.id)) out.set(x.id, { it: x, label }); };
  const byId = (id) => data.items.find((i) => i.id === id);
  (it.rel || []).forEach((id) => add(byId(id), 'Collegato'));
  data.items.forEach((i) => { if ((i.rel || []).includes(it.id)) add(i, 'Collegato'); });
  const RL = { spare: 'Ricambio', doc: 'Manuale', howto: 'Istruzione' };
  Object.entries(RL).forEach(([g, label]) => {
    if (it[g] && it[g].per) add(byId(it[g].per), 'Riferito a');
    data.items.forEach((i) => { if (i[g] && i[g].per === it.id) add(i, label); });
  });
  const sup = supplierCard(it.supplier) || supplierCard(it.lamp && it.lamp.fornitore);
  if (sup) add(sup, 'Fornitore');
  if (it.cat === 'fornitori') {
    const n = it.title.trim().toLowerCase();
    data.items.forEach((i) => { if ([i.supplier, i.lamp && i.lamp.fornitore].some((x) => x && x.trim().toLowerCase() === n)) add(i, 'Acquisto'); });
  }
  return [...out.values()];
}
function itemLabel(i) { return `${i.title} · ${i.room || catOf(i.cat).label}`; }

function renderHome() {
  $('#pageTitle').textContent = 'Casa';
  ui.q = '';
  const scope = data.items.filter((it) => ui.house === 'tutte' || it.house === ui.house);
  const n = (f) => scope.filter(f).length;
  const openN = n((i) => OPEN_STATUSES.includes(i.status));
  const dueN = n((i) => { const d = daysTo(nextDate(i)); return d !== null && d <= 60; });
  const rooms = [...new Set(scope.map((i) => i.room).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const tile = (href, icon, label, count, cls = '') => `<a class="tile ${cls}" href="#${href}"><span class="ti">${icon}</span><span class="tl">${esc(label)}</span><span class="tn">${count}</span></a>`;
  $('#app').innerHTML = `
    <input class="search" id="q" type="search" placeholder="Cerca in tutta la casa…" autocomplete="off">
    ${data.houses.length > 1 ? `<div class="chips">${['tutte', ...data.houses].map((h) => `<button class="chip ${ui.house === h ? 'active' : ''}" data-house="${esc(h)}">${h === 'tutte' ? 'Tutte le case' : '🏠 ' + esc(h)}</button>`).join('')}</div>` : ''}
    <div class="tiles quick">
      ${tile('/cat/aperti', '📌', 'Da fare', openN, openN ? 'warn' : '')}
      ${tile('/scadenze', '⏰', 'Scadenze', dueN, dueN ? 'warn' : '')}
      ${tile('/ai', '🤖', 'Assistente', '›')}
      ${tile('/cat/tutto', '🗂️', 'Tutte le schede', scope.length)}
    </div>
    <h2 class="sect">Categorie</h2>
    <div class="tiles">${CATS.map((c) => tile(`/cat/${c.id}`, c.icon, c.label, n((i) => i.cat === c.id), n((i) => i.cat === c.id) ? '' : 'is-empty')).join('')}</div>
    ${rooms.length ? `<h2 class="sect">Stanze</h2><div class="tiles rooms">${rooms.map((r) => tile(`/room/${encodeURIComponent(r)}`, '📍', r, n((i) => i.room === r))).join('')}</div>` : ''}`;
  const q = $('#q');
  q.addEventListener('keydown', (e) => { if (e.key === 'Enter' && q.value.trim()) { ui.q = q.value.trim(); ui.cat = 'tutto'; ui.room = 'tutte'; go('/list'); } });
  q.addEventListener('input', () => { if (q.value.trim().length >= 3) { ui.q = q.value; ui.cat = 'tutto'; ui.room = 'tutte'; go('/list'); } });
  $('#app').querySelectorAll('[data-house]').forEach((b) => b.onclick = () => { ui.house = b.dataset.house; renderHome(); });
}

function renderList() {
  const curCat = ui.cat === 'aperti' ? { icon: '📌', label: 'Da fare' } : ui.cat !== 'tutto' ? catOf(ui.cat) : null;
  $('#pageTitle').textContent = curCat ? `${curCat.icon} ${curCat.label}` : (ui.room !== 'tutte' ? `📍 ${ui.room}` : 'Tutte le schede');
  const items = data.items.filter(matches).sort((a, b) => (!a.room - !b.room) || (a.room || '').localeCompare(b.room || '') || (a.title || '').localeCompare(b.title || ''));
  const houseScope = data.items.filter((it) => ui.house === 'tutte' || it.house === ui.house);
  const scope = houseScope.filter(inScope);
  const count = (id) => id === 'tutto' ? scope.length : id === 'aperti'
    ? scope.filter((i) => OPEN_STATUSES.includes(i.status)).length
    : scope.filter((i) => i.cat === id).length;
  const openN = count('aperti');
  const dueN = scope.filter((i) => { const d = daysTo(nextDate(i)); return d !== null && d <= 60; }).length;
  const rooms = [...new Set(houseScope.map((i) => i.room).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const chips = [{ id: 'tutto', label: 'Tutto', icon: '' }, { id: 'aperti', label: 'Da fare', icon: '📌' }, ...CATS]
    .filter((c) => c.id === 'tutto' || c.id === 'aperti' || count(c.id) > 0 || ui.cat === c.id)
    .map((c) => `<button class="chip ${ui.cat === c.id ? 'active' : ''}" data-cat="${c.id}">${c.icon ? c.icon + ' ' : ''}${esc(c.label)}<span class="n">${count(c.id)}</span></button>`).join('');
  const roomChips = rooms.length
    ? `<div class="chips rooms">${['tutte', ...rooms].map((r) => `<button class="chip ${ui.room === r ? 'active' : ''}" data-room="${esc(r)}">${r === 'tutte' ? '📍 Tutte le stanze' : esc(r)}</button>`).join('')}</div>`
    : '';
  const houseSel = data.houses.length > 1
    ? `<div class="chips">${['tutte', ...data.houses].map((h) => `<button class="chip ${ui.house === h ? 'active' : ''}" data-house="${esc(h)}">${h === 'tutte' ? 'Tutte le case' : '🏠 ' + esc(h)}</button>`).join('')}</div>`
    : '';
  const html = items.length ? `<div class="tiles items">${items.map((it) => tileHtml(it)).join('')}</div>` : '';
  $('#app').innerHTML = `
    <input class="search" id="q" type="search" placeholder="Cerca: modello, join, attacco, stanza…" value="${esc(ui.q)}">
    ${houseSel}
    <div class="summary">
      <div class="stat" data-goto="all"><b>${scope.length}</b><span>schede</span></div>
      <div class="stat" data-goto="open"><b>${openN}</b><span>da fare</span></div>
      <div class="stat" data-goto="due"><b>${dueN}</b><span>scadenze ≤ 60 gg</span></div>
    </div>
    <div class="chips">${chips}</div>
    ${roomChips}
    <div class="list">${html || '<div class="empty">Nessuna scheda trovata.</div>'}</div>`;
  $('#app').querySelectorAll('.chips').forEach((row) => {
    const act = $('.chip.active', row);
    if (act) row.scrollLeft = act.offsetLeft - row.clientWidth / 2 + act.clientWidth / 2;
  });
  const q = $('#q');
  if (ui.q) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); }
  q.addEventListener('input', () => { ui.q = q.value; const pos = q.selectionStart; renderList(); const nq = $('#q'); nq.focus(); nq.setSelectionRange(pos, pos); });
  const toList = () => { if (location.hash !== '#/list') history.replaceState(null, '', '#/list'); renderList(); };
  $('#app').querySelectorAll('[data-cat]').forEach((b) => b.onclick = () => { ui.cat = b.dataset.cat; toList(); });
  $('#app').querySelectorAll('[data-room]').forEach((b) => b.onclick = () => { ui.room = b.dataset.room; toList(); });
  $('#app').querySelectorAll('[data-house]').forEach((b) => b.onclick = () => { ui.house = b.dataset.house; ui.room = 'tutte'; renderList(); });
  $('#app').querySelectorAll('.card').forEach((c) => c.onclick = () => go(`/item/${c.dataset.id}`));
  $('#app').querySelectorAll('[data-goto]').forEach((s) => s.onclick = () => {
    const g = s.dataset.goto;
    if (g === 'due') return go('/scadenze');
    ui.cat = g === 'open' ? 'aperti' : 'tutto'; renderList();
  });
}

/* ---------- Dettaglio ---------- */
function kvHtml(rows) {
  return `<dl class="kv">${rows.map(([k, v, raw]) => `<dt>${esc(k)}</dt><dd>${raw ? v : esc(v)}</dd>`).join('')}</dl>`;
}
function renderItem(id) {
  const it = data.items.find((i) => i.id === id);
  if (!it) return go('/');
  const c = catOf(it.cat);
  const st = statusOf(it.status);
  $('#pageTitle').textContent = `${c.icon} ${c.label}`;
  const rows = [
    ['Stanza', it.room], ['Casa', data.houses.length > 1 ? it.house : ''], ['Marca', it.brand], ['Modello', it.model], ['Codice / S.N.', it.code],
    ['Stato', st ? `<span class="badge ${st.cls}">${esc(st.label)}</span>` : '', true],
    ['Data', fmtDate(it.date)], ['Scadenza', fmtDate(it.expiry)],
    ['Fornitore', it.supplier ? (supplierCard(it.supplier) ? `<a href="#/item/${esc(supplierCard(it.supplier).id)}">${esc(it.supplier)}</a>` : esc(it.supplier)) : '', true], ['Prezzo', it.price],
    ['Valutazione', it.rating ? `<span class="stars">${'★'.repeat(it.rating)}${'☆'.repeat(5 - it.rating)}</span>` : '', true],
    ['Tag', (it.tags || []).join(', ')]
  ].filter((r) => r[1]);
  const fmtVal = (g, k, v) => {
    const f = GROUPS[g].fields.find((x) => x[0] === k) || [];
    if (f[3] === 'date') return esc(fmtDate(v));
    if (f[3] === 'tel') return `<a href="tel:${esc(v.replace(/\s+/g, ''))}">${esc(v)}</a>`;
    if (f[3] === 'email') return `<a href="mailto:${esc(v)}">${esc(v)}</a>`;
    if (f[3] === 'url') return `<a href="${esc(/^https?:/i.test(v) ? v : 'https://' + v)}" target="_blank" rel="noopener">${esc(v)} ↗</a>`;
    if (f[3] === 'item') { const t = data.items.find((i) => i.id === v); return t ? `<a href="#/item/${esc(t.id)}">${esc(t.title)}${t.room ? ' · ' + esc(t.room) : ''}</a>` : esc(v); }
    return esc(v);
  };
  const groupsHtml = Object.entries(GROUPS).map(([g, def]) => {
    const vals = it[g] || {};
    const r = def.fields.filter(([k]) => vals[k]).map(([k, label]) => [label, fmtVal(g, k, vals[k]), true]);
    return r.length ? `<div class="panel" data-grp="${g}"><h2>${def.icon} ${esc(def.title)}</h2>${kvHtml(r)}</div>` : '';
  }).join('');
  const rels = relationsOf(it);
  const relHtml = `<div class="panel"><h2>🔗 Collegamenti</h2>
      ${rels.length ? `<div class="tiles items">${rels.map((r) => tileHtml(r.it, r.label)).join('')}</div>` : '<div class="hint">Nessun collegamento. Aggiungilo da ✏️ Modifica.</div>'}
    </div>`;
  const buysHtml = '';
  const steps = (it.steps || []).filter(Boolean);
  const stepsHtml = steps.length ? `<div class="panel"><h2>📋 Procedura</h2><ol class="steps">${steps.map((x) => `<li>${esc(x)}</li>`).join('')}</ol></div>` : '';
  const links = linksOf(it);
  const linksHtml = links.length ? `<div class="panel"><h2>🔗 Link</h2><ul class="links">${links.map((l) => `<li><a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label || l.url)} ↗</a></li>`).join('')}</ul></div>` : '';
  const files = it.files || [];
  const filesHtml = `<div class="panel"><h2>📎 Allegati</h2>
      ${files.length ? `<ul class="files">${files.map((f, i) => `<li><button class="btn small" data-file="${i}">📄 ${esc(f.name)}</button> <span class="hint">${esc(fmtDate(f.date))}${f.size ? ' · ' + Math.round(f.size / 1024) + ' KB' : ''}</span> <button class="btn small danger" data-delfile="${i}" aria-label="Elimina allegato">✕</button></li>`).join('')}</ul>` : '<div class="hint">Nessun allegato (PDF, manuali, schemi…).</div>'}
      <label class="btn small" style="display:inline-block;margin-top:8px">📎 Allega file<input type="file" id="fFile" multiple hidden></label>
    </div>`;
  const specs = (it.specs || []).filter((s) => s.k || s.v);
  const log = (it.log || []).slice().sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const photos = it.photos || [];
  $('#app').innerHTML = `
    <div class="panel">
      <h2>${esc(it.title)}</h2>
      ${kvHtml(rows)}
      ${it.notes ? `<h3>Note</h3><div class="notes">${esc(it.notes)}</div>` : ''}
    </div>
    ${groupsHtml}
    ${stepsHtml}
    ${relHtml}
    ${buysHtml}
    ${linksHtml}
    ${specs.length ? `<div class="panel"><h2>Specifiche</h2>${kvHtml(specs.map((s) => [s.k, s.v]))}</div>` : ''}
    ${filesHtml}
    <div class="panel">
      <h2>📷 Foto</h2>
      <div class="photos">${photos.map((p, i) => `<button class="thumb" data-ph="${i}" aria-label="Foto ${i + 1}"><img alt="" data-ph-img="${i}"></button>`).join('')}</div>
      ${photos.length ? '' : '<div class="hint">Nessuna foto.</div>'}
      <label class="btn small" style="display:inline-block;margin-top:8px">📷 Aggiungi foto<input type="file" id="fPhoto" accept="image/*" multiple hidden></label>
    </div>
    <div class="panel">
      <h2>🛠 Interventi e storico</h2>
      ${log.length ? `<ul class="log">${log.map((l) => `<li><div class="d">${esc(fmtDate(l.date))}</div>${esc(l.text)}</li>`).join('')}</ul>` : '<div class="hint">Nessun intervento registrato.</div>'}
      <form id="quickLog" class="actions" style="align-items:center">
        <input type="date" id="qlDate" value="${today()}" style="width:auto">
        <input type="text" id="qlText" placeholder="Aggiungi intervento…" style="flex:1;min-width:160px">
        <button class="btn primary small" type="submit">Aggiungi</button>
      </form>
    </div>
    <div class="actionbar">
      <button class="btn primary" id="bEdit">✏️ Modifica</button>
      <button class="btn" id="bDup">⧉ Duplica</button>
      <button class="btn danger" id="bDel">🗑 Elimina</button>
    </div>`;
  let photoErr = false;
  const needsGh = photos.some((p) => p.path && !p.data);
  if (needsGh && !ghConfigured()) {
    $('.photos').insertAdjacentHTML('afterend', '<p class="hint">⚠️ Le foto sono nel repository GitHub: configura la sincronizzazione in ⚙️ Impostazioni per vederle.</p>');
  }
  photos.forEach((p, i) => {
    photoSrc(p).then((s) => { const im = $(`[data-ph-img="${i}"]`); if (im && s) im.src = s; })
      .catch((e) => {
        const im = $(`[data-ph-img="${i}"]`); if (im) { im.parentElement.classList.add('broken'); im.parentElement.title = e.message; }
        if (!photoErr) { photoErr = true; toast(/404/.test(e.message) ? `Foto non trovata su GitHub: ${p.path}` : `Errore foto: ${e.message}`); }
      });
  });
  $('#app').querySelectorAll('[data-ph]').forEach((b) => b.onclick = () => openViewer(it, Number(b.dataset.ph)));
  $('#app').querySelectorAll('.card').forEach((c) => c.onclick = () => go(`/item/${c.dataset.id}`));
  $('#fPhoto').onchange = (e) => addPhotos(it, [...e.target.files]);
  $('#fFile').onchange = (e) => addFiles(it, [...e.target.files]);
  $('#app').querySelectorAll('[data-file]').forEach((b) => b.onclick = () => openFile(it.files[Number(b.dataset.file)]));
  $('#app').querySelectorAll('[data-delfile]').forEach((b) => b.onclick = () => deleteFile(it, Number(b.dataset.delfile)));
  $('#bEdit').onclick = () => go(`/edit/${it.id}`);
  $('#bDup').onclick = () => {
    const copy = JSON.parse(JSON.stringify(it));
    copy.id = uid(); copy.title += ' (copia)'; copy.log = []; copy.photos = []; copy.files = []; copy.updated = new Date().toISOString();
    data.items.push(copy); persist(); go(`/edit/${copy.id}`);
  };
  $('#bDel').onclick = () => {
    if (!confirm(`Eliminare "${it.title}"?`)) return;
    data.items = data.items.filter((i) => i.id !== it.id);
    data.items.forEach((i) => { if (i.rel) i.rel = i.rel.filter((x) => x !== it.id); });
    persist(); toast('Scheda eliminata'); go('/');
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
function rowLink(l = { label: '', url: '' }) {
  return `<div class="r"><input placeholder="Descrizione (es. Manuale PDF)" value="${esc(l.label)}" data-lk><input type="url" placeholder="https://…" value="${esc(l.url)}" data-lu><button type="button" class="btn small" data-rm>✕</button></div>`;
}
function rowStep(t = '') {
  return `<div class="r step"><textarea rows="2" placeholder="Cosa fare in questo passaggio" data-st>${esc(t)}</textarea><button type="button" class="btn small" data-rm>✕</button></div>`;
}
function renderEdit(id, presetCat) {
  const isNew = !id;
  const it = isNew
    ? {
      id: uid(), cat: presetCat || (ui.cat !== 'tutto' && ui.cat !== 'aperti' ? ui.cat : 'illuminazione'), title: '',
      house: ui.house !== 'tutte' ? ui.house : data.houses[0], room: ui.room !== 'tutte' ? ui.room : '',
      status: 'ok', specs: [], log: [], tags: [], photos: []
    }
    : data.items.find((i) => i.id === id);
  if (!it) return go('/');
  if (isNew && ui.draft) { Object.assign(it, ui.draft); ui.draft = null; }
  $('#pageTitle').textContent = isNew ? 'Nuova scheda' : 'Modifica';
  const opt = (list, sel) => list.map((o) => `<option value="${esc(o.id ?? o)}" ${(o.id ?? o) === sel ? 'selected' : ''}>${esc(o.icon ? o.icon + ' ' + o.label : o.label ?? o)}</option>`).join('');
  const rooms = [...new Set(data.items.map((i) => i.room).filter(Boolean))].sort();
  const others = data.items.filter((i) => i.id !== it.id).sort((a, b) => `${a.room}${a.title}`.localeCompare(`${b.room}${b.title}`));
  const fieldInput = (g, [k, label, ph, type], val) => {
    if (type === 'item') return `<select data-g="${g}" data-gk="${k}"><option value="">—</option>${others.map((o) => `<option value="${esc(o.id)}" ${o.id === val ? 'selected' : ''}>${esc((o.room ? o.room + ' · ' : '') + o.title)}</option>`).join('')}</select>`;
    return `<input data-g="${g}" data-gk="${k}" ${type === 'date' ? 'type="date"' : ''} value="${esc(val)}" placeholder="${esc(ph || '')}">`;
  };
  const groupForm = Object.entries(GROUPS).map(([g, def]) => {
    const vals = it[g] || {};
    const hasVals = Object.values(vals).some(Boolean);
    return `<details class="grp" data-grp="${g}" ${hasVals || def.openFor.includes(it.cat) ? 'open' : ''} ${groupVisible(g, it) ? '' : 'hidden'}>
      <summary>${def.icon} ${esc(def.title)}</summary>
      <div class="grid2">${def.fields.map((f) => `<div class="field"><label>${esc(f[1])}</label>${fieldInput(g, f, vals[f[0]])}</div>`).join('')}</div>
    </details>`;
  }).join('');
  $('#app').innerHTML = `
  <form id="f" class="panel">
    <div class="field"><label>Titolo *</label><input name="title" required value="${esc(it.title)}" placeholder="es. Piantana"></div>
    <div class="row2">
      <div class="field"><label>Stanza</label><input name="room" list="roomList" value="${esc(it.room)}" placeholder="es. Salone"><datalist id="roomList">${rooms.map((r) => `<option value="${esc(r)}">`).join('')}</datalist></div>
      <div class="field"><label>Categoria</label><select name="cat">${opt(CATS, it.cat)}</select></div>
    </div>
    <div class="row2">
      <div class="field"><label>Stato</label><select name="status">${opt(STATUSES, it.status)}</select></div>
      <div class="field"><label>Casa</label><select name="house">${opt(data.houses, it.house)}</select></div>
    </div>
    <div class="row2">
      <div class="field"><label>Marca</label><input name="brand" value="${esc(it.brand)}"></div>
      <div class="field"><label>Modello</label><input name="model" value="${esc(it.model)}"></div>
    </div>
    <div class="field"><label>Codice / numero di serie</label><input name="code" value="${esc(it.code)}"></div>
    ${groupForm}
    <div class="row2">
      <div class="field"><label>Data (acquisto/installazione)</label><input type="date" name="date" value="${esc(it.date)}"></div>
      <div class="field"><label>Scadenza (garanzia, sostituzione…)</label><input type="date" name="expiry" value="${esc(it.expiry)}"></div>
    </div>
    <div class="row2">
      <div class="field"><label>Fornitore / negozio</label><input name="supplier" list="supList" value="${esc(it.supplier)}"><datalist id="supList">${data.items.filter((i) => i.cat === 'fornitori').map((i) => `<option value="${esc(i.title)}">`).join('')}</datalist></div>
      <div class="field"><label>Prezzo</label><input name="price" value="${esc(it.price)}" placeholder="es. 59,40 €"></div>
    </div>
    <div class="field"><label>Valutazione</label><select name="rating"><option value="">—</option>${[1, 2, 3, 4, 5].map((n) => `<option value="${n}" ${it.rating === n ? 'selected' : ''}>${'★'.repeat(n)}</option>`).join('')}</select></div>
    <div class="field"><label>Tag (separati da virgola)</label><input name="tags" value="${esc((it.tags || []).join(', '))}"></div>
    <div class="field"><label>Note</label><textarea name="notes">${esc(it.notes)}</textarea></div>
    <div data-steps ${it.cat === 'istruzioni' || (it.steps || []).length ? '' : 'hidden'}>
      <h3>📋 Passaggi della procedura</h3>
      <div class="rows" id="steps">${(it.steps || []).map(rowStep).join('')}</div>
      <button type="button" class="btn small" id="addStep">＋ Passaggio</button>
    </div>
    <h3>🔗 Collegamenti con altre schede</h3>
    <div class="relchips" id="rels">${(it.rel || []).map((id) => { const o = data.items.find((i) => i.id === id); return o ? `<span class="chip" data-relid="${esc(id)}">${esc(itemLabel(o))} <button type="button" class="x" data-rmrel aria-label="Rimuovi">✕</button></span>` : ''; }).join('')}</div>
    <div class="relpick"><input id="relIn" list="relList" placeholder="Cerca una scheda da collegare…" autocomplete="off"><button type="button" class="btn small" id="addRel">＋ Collega</button>
      <datalist id="relList">${data.items.filter((i) => i.id !== it.id).sort((a, b) => itemLabel(a).localeCompare(itemLabel(b))).map((i) => `<option value="${esc(itemLabel(i))}">`).join('')}</datalist></div>
    <p class="hint">Il collegamento compare in entrambe le schede. Per il fornitore basta scegliere il nome nel campo "Fornitore".</p>
    <h3>🔗 Link</h3>
    <div class="rows" id="links">${linksOf(it).map(rowLink).join('')}</div>
    <button type="button" class="btn small" id="addLink">＋ Link</button>
    <h3>Specifiche</h3>
    <div class="rows" id="specs">${(it.specs || []).map(rowSpec).join('')}</div>
    <button type="button" class="btn small" id="addSpec">＋ Specifica</button>
    <h3>Interventi e storico</h3>
    <div class="rows" id="logs">${(it.log || []).map(rowLog).join('')}</div>
    <button type="button" class="btn small" id="addLog">＋ Intervento</button>
    <p class="hint">Foto e allegati si aggiungono dalla scheda, dopo il salvataggio.</p>
    <div class="actions">
      <button class="btn primary" type="submit">💾 Salva</button>
      <button class="btn" type="button" id="bCancel">Annulla</button>
    </div>
  </form>`;
  const wireRm = () => $('#app').querySelectorAll('[data-rm]').forEach((b) => b.onclick = () => b.parentElement.remove());
  wireRm();
  $('#f [name=cat]').onchange = (e) => {
    $('#app').querySelectorAll('[data-grp]').forEach((el) => { el.hidden = !groupVisible(el.dataset.grp, { ...it, cat: e.target.value }); });
    if (e.target.value === 'istruzioni') $('[data-steps]').hidden = false;
  };
  $('#addSpec').onclick = () => { $('#specs').insertAdjacentHTML('beforeend', rowSpec()); wireRm(); };
  $('#addLog').onclick = () => { $('#logs').insertAdjacentHTML('beforeend', rowLog()); wireRm(); };
  const wireRel = () => $('#app').querySelectorAll('[data-rmrel]').forEach((b) => b.onclick = () => b.parentElement.remove());
  wireRel();
  $('#addRel').onclick = () => {
    const v = $('#relIn').value.trim();
    const o = data.items.find((i) => i.id !== it.id && itemLabel(i) === v) || data.items.find((i) => i.id !== it.id && i.title.toLowerCase() === v.toLowerCase());
    if (!o) return toast('Scegli una scheda dall\'elenco');
    if ($(`#rels [data-relid="${o.id}"]`)) return;
    $('#rels').insertAdjacentHTML('beforeend', `<span class="chip" data-relid="${esc(o.id)}">${esc(itemLabel(o))} <button type="button" class="x" data-rmrel aria-label="Rimuovi">✕</button></span>`);
    $('#relIn').value = ''; wireRel();
  };
  $('#relIn').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); $('#addRel').click(); } });
  $('#addLink').onclick = () => { $('#links').insertAdjacentHTML('beforeend', rowLink()); wireRm(); };
  $('#addStep').onclick = () => { $('#steps').insertAdjacentHTML('beforeend', rowStep()); wireRm(); };
  $('#bCancel').onclick = () => go(isNew ? '/' : `/item/${it.id}`);
  $('#f').onsubmit = (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const get = (k) => (fd.get(k) || '').toString().trim();
    const groups = {};
    Object.keys(GROUPS).forEach((g) => {
      const o = {};
      $('#app').querySelectorAll(`[data-g="${g}"]`).forEach((inp) => { if (inp.value.trim()) o[inp.dataset.gk] = inp.value.trim(); });
      groups[g] = Object.keys(o).length ? o : undefined;
    });
    Object.assign(it, {
      title: get('title'), cat: get('cat'), status: get('status'), house: get('house'), room: get('room'),
      brand: get('brand'), model: get('model'), code: get('code'), date: get('date'), expiry: get('expiry'),
      supplier: get('supplier'), price: get('price'), rating: get('rating') ? Number(get('rating')) : null,
      notes: get('notes'), ...groups,
      links: [...$('#links').children].map((r) => ({ label: $('[data-lk]', r).value.trim(), url: $('[data-lu]', r).value.trim() })).filter((l) => l.url),
      steps: [...$('#steps').children].map((r) => $('[data-st]', r).value.trim()).filter(Boolean),
      rel: [...$('#rels').children].map((c) => c.dataset.relid).filter(Boolean),
      tags: get('tags').split(',').map((t) => t.trim()).filter(Boolean),
      specs: [...$('#specs').children].map((r) => ({ k: $('[data-k]', r).value.trim(), v: $('[data-v]', r).value.trim() })).filter((s) => s.k || s.v),
      log: [...$('#logs').children].map((r) => ({ date: $('[data-d]', r).value, text: $('[data-t]', r).value.trim() })).filter((l) => l.text),
      updated: new Date().toISOString()
    });
    Object.keys(GROUPS).forEach((g) => { if (!it[g]) delete it[g]; });
    delete it.link;
    if (!it.links.length) delete it.links;
    if (!it.steps.length) delete it.steps;
    if (!it.rel.length) delete it.rel;
    if (isNew) data.items.push(it);
    persist(); toast('Salvato'); go(`/item/${it.id}`);
  };
}

/* ---------- Scadenze ---------- */
function renderDeadlines() {
  $('#pageTitle').textContent = '⏰ Scadenze';
  const items = data.items.filter((i) => nextDate(i) && (ui.house === 'tutte' || i.house === ui.house))
    .sort((a, b) => nextDate(a).localeCompare(nextDate(b)));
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
    <h2>Sincronizzazione GitHub</h2>
    <p class="hint">Dati e foto vengono salvati in un repository <b>privato</b> (es. gestione-casa). Serve un token "fine-grained" con permesso <b>Contents: Read and write</b> solo su quel repository. Il token resta solo su questo dispositivo.</p>
    <form id="fg">
      <div class="row2">
        <div class="field"><label>Utente GitHub (solo il nome)</label><input name="owner" value="${esc(cfg.owner)}" placeholder="es. mariorossi" autocomplete="off" autocapitalize="off"></div>
        <div class="field"><label>Repository dati</label><input name="repo" value="${esc(cfg.repo)}" placeholder="es. gestione-casa" autocomplete="off" autocapitalize="off"></div>
      </div>
      <div class="row2">
        <div class="field"><label>Percorso file</label><input name="path" value="${esc(cfg.path || 'data.json')}" autocapitalize="off"></div>
        <div class="field"><label>Branch (main o master)</label><input name="branch" value="${esc(cfg.branch || 'main')}" autocapitalize="off"></div>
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
    <h2>🔔 Notifiche</h2>
    <label class="hint" style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="devNotif" ${cfg.deviceNotif ? 'checked' : ''} style="width:auto"> Avvisi sul dispositivo all'apertura dell'app (una volta al giorno)</label>
    <p class="hint">Le <b>email</b> arrivano da GitHub: nel repository dati c'è un'automazione giornaliera che apre una "issue" con i promemoria, e GitHub te la invia per email. Vedi il README.</p>
  </div>
  <div class="panel">
    <h2>Case</h2>
    <form id="fh">
      <div class="field"><label>Nomi delle case, separati da virgola</label><input name="houses" value="${esc(data.houses.join(', '))}"></div>
      <p class="hint">Rinominando una casa, le schede vengono aggiornate di conseguenza (per posizione nell'elenco).</p>
      <button class="btn primary small" type="submit">Salva case</button>
    </form>
  </div>
  <div class="panel">
    <h2>Backup</h2>
    <div class="actions">
      <button class="btn small" id="bExport">💾 Esporta JSON</button>
      <label class="btn small" style="display:inline-block">📂 Importa JSON<input type="file" id="fImport" accept="application/json,.json" hidden></label>
    </div>
    <p class="hint">Versione app ${APP_VERSION} · ${data.items.length} schede. Le foto su GitHub non sono incluse nel JSON (restano nel repository).</p>
  </div>
  <div class="actions"><button class="btn" id="bBack">← Indietro</button></div>`;

  $('#devNotif').onchange = async (e) => {
    if (e.target.checked) {
      if (!('Notification' in window)) { toast('Questo browser non supporta le notifiche'); e.target.checked = false; return; }
      const p = await Notification.requestPermission();
      if (p !== 'granted') { toast('Permesso negato: attivalo dalle impostazioni del browser'); e.target.checked = false; return; }
      cfg.deviceNotif = true; safeSet(LS_CFG, cfg); safeSet('casa.notif.last', ''); deviceNotify(); toast('Avvisi attivati');
    } else { cfg.deviceNotif = false; safeSet(LS_CFG, cfg); }
  };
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
      owner: fd.get('owner').toString().trim().replace(/^https?:\/\/github\.com\//, '').split('/')[0],
      repo: fd.get('repo').toString().trim(),
      path: fd.get('path').toString().trim() || 'data.json', branch: fd.get('branch').toString().trim() || 'main',
      token: fd.get('token').toString().trim(), autoSync: fd.get('autoSync') === 'on'
    };
    const changed = ['owner', 'repo', 'path', 'branch', 'token'].some((k) => next[k] !== cfg[k]);
    cfg = next;
    if (changed) meta.sha = null;
    safeSet(LS_CFG, cfg); safeSet(LS_META, meta); updateSyncBadge();
    $('#fg [name=owner]').value = cfg.owner;
    const missing = [['owner', 'Utente'], ['repo', 'Repository'], ['token', 'Token']].filter(([k]) => !cfg[k]).map(([, l]) => l);
    if (missing.length) { toast('Manca: ' + missing.join(', ')); return false; }
    if (!silent) toast('Configurazione salvata');
    return true;
  };
  $('#fg').onsubmit = (e) => { e.preventDefault(); saveCfg(false); };
  $('#bPull').onclick = () => { if (saveCfg(true)) ghPull(); };
  $('#bPush').onclick = () => {
    if (!saveCfg(true)) return;
    if (!data.items.length && !confirm('Non ci sono schede: salvando sovrascrivi il file su GitHub con un elenco vuoto. Continuare?')) return;
    ghPush();
  };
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
      data = normalize(j);
      persist(); toast('Importazione completata'); go('/');
    } catch (err) { toast('Errore: ' + err.message); }
  };
  $('#bBack').onclick = () => go('/');
}

/* ---------- Avvio ---------- */
async function init() {
  await loadData();
  $('#btnBack').onclick = () => { if (history.length > 1 && location.hash && location.hash !== '#/') history.back(); else go('/'); };
  $('#btnHome').onclick = () => { ui.cat = 'tutto'; ui.q = ''; ui.room = 'tutte'; go('/'); route(); };
  $('#btnSettings').onclick = () => go('/settings');
  $('#btnAI').onclick = () => go('/ai');
  $('#btnAdd').onclick = () => go(ui.cat && !['tutto', 'aperti'].includes(ui.cat) && /^#\/(cat|list|room)/.test(location.hash) ? `/new/${ui.cat}` : '/new');
  window.addEventListener('hashchange', route);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeViewer(); });
  $('#appVer').textContent = 'v' + APP_VERSION;
  $('#btnBell').onclick = () => go('/notifiche');
  updateBell();
  setTimeout(deviceNotify, 2500);
  updateSyncBadge();
  route();
  if (ghConfigured() && !meta.dirty) ghPull(true);
  maybeAutoloadAI();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    const hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('sw.js').then((reg) => reg.update()).catch(() => {});
    // Quando viene installata una nuova versione: ricarica (se non stai modificando una scheda)
    let reloading = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || reloading) return;
      if (/^#\/(edit|new)/.test(location.hash)) { toast('Nuova versione disponibile: verrà caricata alla prossima apertura'); return; }
      reloading = true; toast('Nuova versione installata: ricarico…'); setTimeout(() => location.reload(), 1200);
    });
  }
}
init();
