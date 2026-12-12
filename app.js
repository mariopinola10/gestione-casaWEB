/* Casa – Registro di casa
 * Web app statica (PWA): dati in localStorage, sincronizzazione opzionale
 * con un file JSON in un repository GitHub (anche privato) tramite API.
 * Le foto vengono salvate nello stesso repository dati (cartella photos/).
 */
'use strict';

const APP_VERSION = '1.17.0';
const LS_DATA = 'casa.data.v1';
const LS_CFG = 'casa.cfg.v1';
const LS_META = 'casa.meta.v1';

const CATS = [
  { id: 'illuminazione', label: 'Luci e lampade', icon: '💡' },
  { id: 'elettrodomestici', label: 'Elettrodomestici', icon: '🧊' },
  { id: 'impianti', label: 'Impianti', icon: '⚡' },
  { id: 'domotica', label: 'Domotica', icon: '🎛️' },
  { id: 'sicurezza', label: 'Sicurezza', icon: '🚨' },
  { id: 'persiane', label: 'Persiane e tapparelle', icon: '🪟', like: 'domotica' },
  { id: 'zanzariere', label: 'Zanzariere', icon: '🦟', like: 'impianti' },
  { id: 'rack', label: 'Rack, rete e AV', icon: '🗄️', like: 'domotica' },
  { id: 'contatti', label: 'Contatti', icon: '📞' },
  { id: 'fornitori', label: 'Fornitori', icon: '🏪' },
  { id: 'ricambi', label: 'Ricambi e acquisti', icon: '🔩' },
  { id: 'manuali', label: 'Manuali e documenti', icon: '📘' },
  { id: 'istruzioni', label: 'Istruzioni operative', icon: '📋' },
  { id: 'interventi', label: 'Interventi', icon: '🛠️' },
  { id: 'strumenti', label: 'Strumenti', icon: '🧰' },
  { id: 'note', label: 'Note', icon: '📝' },
  { id: 'auto', label: 'Auto', icon: '🚗' },
  { id: 'ristoranti', label: 'Ristoranti', icon: '🍽️' }
];
// Categorie "fuori casa": niente stanza, sezione a parte nella home
const OUT_CATS = ['auto', 'ristoranti'];
// Categorie personalizzabili: data.cats = [{ id, label, icon, like, custom, hidden }] sovrascrive o aggiunge
const BASE_CATS = CATS.map((c) => ({ ...c }));
// Icona: emoji, oppure link a un'immagine (https://…) o immagine caricata (data:…)
const isImgIcon = (v) => /^(https?:\/\/|data:image\/)/i.test(String(v || '').trim());
function iconRender(v) {
  const t = String(v || '').trim();
  if (isImgIcon(t)) return `<img class="cico" src="${esc(t)}" alt="" loading="lazy" onerror="this.outerHTML='🏷️'">`;
  return esc(t || '🏷️');
}
function applyCats() {
  const over = Array.isArray(data.cats) ? data.cats : [];
  const list = BASE_CATS.map((c) => ({ ...c, ...(over.find((o) => o.id === c.id) || {}), custom: false }));
  over.filter((o) => o.custom && !BASE_CATS.some((c) => c.id === o.id)).forEach((o) => list.push({ ...o }));
  // c.icon diventa HTML pronto (emoji o <img>), c.iconText resta testo per menu e titoli
  list.forEach((c) => { c.iconRaw = c.icon; c.iconText = isImgIcon(c.icon) ? '🏷️' : (c.icon || '🏷️'); c.icon = iconRender(c.icon); });
  CATS.length = 0;
  list.forEach((c) => CATS.push(c));
}
// categoria "modello" da cui una categoria personalizzata eredita i campi (es. Zanzariere come Impianti)
function catBase(id) { const c = CATS.find((x) => x.id === id); return (c && c.like) || id; }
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
      ['ip', 'Indirizzo IP', '192.168.1.x'], ['ipid', 'IP-ID', 'es. 0x06'], ['porta', 'Porta', 'es. 41794'], ['cresnet', 'ID Cresnet', 'es. 0A'],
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
      ['indirizzo', 'Indirizzo', '', 'map'], ['orari', 'Orari'], ['fornisce', 'Cosa fa / cosa fornisce', 'es. elettricista, materiale elettrico, amministratore'],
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
  },
  car: {
    title: 'Dati auto', icon: '🚗', openFor: ['auto'], showFor: ['auto'],
    fields: [['targa', 'Targa'], ['telaio', 'Numero di telaio (VIN)'], ['immatricolazione', 'Immatricolazione', '', 'date'],
      ['motore', 'Motore / versione', 'es. 1.5 TSI 150 CV'], ['alimentazione', 'Alimentazione', 'benzina, diesel, ibrida…'],
      ['km', 'Km attuali', 'es. 45000'], ['kmData', 'Km aggiornati al', '', 'date'], ['olio', 'Olio motore', 'specifica e marca'],
      ['gomme', 'Misura gomme', 'es. 205/55 R17'], ['officina', 'Officina di fiducia'], ['note', 'Note']]
  },
  carDue: {
    title: 'Scadenze auto', icon: '📅', openFor: ['auto'], showFor: ['auto'],
    fields: [['bollo', 'Scadenza bollo', '', 'date'], ['assicurazione', 'Scadenza assicurazione', '', 'date'],
      ['compagnia', 'Compagnia / polizza'], ['revisione', 'Prossima revisione', '', 'date'],
      ['tagliando', 'Prossimo tagliando (data)', '', 'date'], ['tagliandoKm', 'Prossimo tagliando (km)', 'es. 60000'],
      ['gommeCambio', 'Cambio gomme stagionale', '', 'date']]
  },
  rist: {
    title: 'Ristorante', icon: '🍽️', openFor: ['ristoranti'], showFor: ['ristoranti'],
    fields: [['indirizzo', 'Indirizzo', 'via, numero', 'map'], ['citta', 'Città / zona'], ['telefono', 'Telefono', '', 'tel'],
      ['sito', 'Sito / menu', 'https://…', 'url'], ['prenota', 'Link prenotazione', 'TheFork, Google…', 'url'],
      ['cucina', 'Tipo di cucina', 'pizzeria, pesce, sushi…'], ['prezzoMedio', 'Prezzo medio a persona', 'es. 35 €'],
      ['senzaGlutine', 'Senza glutine / lattosio', 'menu dedicato, attenti alla contaminazione…'],
      ['orari', 'Orari / giorno di chiusura'], ['ultimaVisita', 'Ultima visita', '', 'date'],
      ['esperienza', 'Com\'è andata', 'servizio, ambiente, ci torneresti?']]
  }
};
// Date che generano scadenze e notifiche: [gruppo, campo, etichetta]
const DUE_FIELDS = [['carDue', 'bollo', 'Bollo auto'], ['carDue', 'assicurazione', 'Assicurazione'], ['carDue', 'revisione', 'Revisione auto'],
  ['carDue', 'tagliando', 'Tagliando'], ['carDue', 'gommeCambio', 'Cambio gomme']];
const REL_LABEL = { spare: '🔁 Ricambi', doc: '📘 Manuali e documenti', howto: '📋 Istruzioni' };
function linksOf(it) { return [...(it.links || []), ...(it.link ? [{ label: 'Link', url: it.link }] : [])].filter((l) => l.url); }
function supplierCard(name) {
  const n = (name || '').trim().toLowerCase();
  return n ? data.items.find((i) => i.cat === 'fornitori' && i.title.trim().toLowerCase() === n) : null;
}
// Modello della categoria (Impostazioni → Categorie → 🧩 Campi): sezioni visibili e campi personalizzati
function tplOf(cat) { return (data.templates && data.templates[cat]) || {}; }
const groupDefault = (g, cat) => !GROUPS[g].showFor || GROUPS[g].showFor.includes(catBase(cat));
const groupVisible = (g, it) => {
  const t = tplOf(it.cat);
  return (Array.isArray(t.groups) ? t.groups.includes(g) : groupDefault(g, it.cat)) || Object.values(it[g] || {}).some(Boolean);
};
const fieldLabel = (g, k) => (GROUPS[g].fields.find((f) => f[0] === k) || [k, k])[1];
function datesOf(it) {
  const out = [];
  if (it.expiry) out.push({ d: it.expiry, label: 'Scadenza' });
  if (it.maint && it.maint.prossima) out.push({ d: it.maint.prossima, label: it.maint.note || it.maint.frequenza || 'Revisione' });
  DUE_FIELDS.forEach(([g, k, label]) => { if (it[g] && it[g][k]) out.push({ d: it[g][k], label }); });
  return out.filter((x) => /^\d{4}-\d{2}-\d{2}$/.test(x.d)).sort((a, b) => a.d.localeCompare(b.d));
}
function nextDate(it) {
  const f = datesOf(it)[0];
  return f ? f.d : '';
}
// Sottotitolo della scheda: stanza per la casa, targa per le auto, città e cucina per i ristoranti
function subOf(it) {
  if (it.cat === 'auto') return [it.car && it.car.targa, [it.brand, it.model].filter(Boolean).join(' ')].filter(Boolean).join(' · ') || 'Auto';
  if (it.cat === 'ristoranti') return [it.rist && it.rist.citta, it.rist && it.rist.cucina].filter(Boolean).join(' · ') || 'Ristorante';
  return [it.room || 'Senza stanza', data.houses.length > 1 ? it.house : ''].filter(Boolean).join(' · ');
}
const sortKey = (it) => it.room || (it.rist && it.rist.citta) || '';
const num = (v) => { const n = parseFloat(String(v || '').replace(/[^\d,.-]/g, '').replace(/\.(?=\d{3}\b)/g, '').replace(',', '.')); return isNaN(n) ? null : n; };
const euro = (n) => n.toLocaleString('it-IT', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }) + ' €';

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
  if (vault.key && SECURE_KEYS.includes(key)) return key in vault.mem ? vault.mem[key] : fallback;
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch { return fallback; }
}
function safeSet(key, val) {
  if (vault.key && SECURE_KEYS.includes(key)) { vault.mem[key] = val; vaultWrite(key, JSON.stringify(val)); return true; }
  try { localStorage.setItem(key, JSON.stringify(val)); return true; } catch (e) { toast('Spazio sul dispositivo esaurito: configura GitHub per le foto'); return false; }
}

/* ---------- Password di accesso (cifratura AES-GCM dei dati sul dispositivo) ----------
   Con la password attiva, schede e impostazioni (compreso il token GitHub) sono salvate cifrate:
   senza password non si leggono, neanche aprendo la memoria del browser. */
const LS_LOCK = 'casa.lock.v1';
const SECURE_KEYS = ['casa.data.v1', 'casa.cfg.v1'];
const PBKDF2_ITER = 310000;
const vault = { key: null, mem: {}, chain: Promise.resolve() };
const b64e = (u8) => { let b = ''; for (let i = 0; i < u8.length; i += 0x8000) b += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(b); };
const b64d = (str) => Uint8Array.from(atob(str), (c) => c.charCodeAt(0));
async function deriveKey(password, salt, iter = PBKDF2_ITER) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function encText(key, text) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(text)));
  const out = new Uint8Array(12 + ct.length); out.set(iv); out.set(ct, 12);
  return b64e(out);
}
async function decText(key, b64) {
  const all = b64d(b64);
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: all.slice(0, 12) }, key, all.slice(12));
  return new TextDecoder().decode(pt);
}
// scritture cifrate in coda, nell'ordine in cui avvengono
function vaultWrite(key, json) {
  const k = vault.key;
  vault.chain = vault.chain.then(async () => {
    try { localStorage.setItem(key, JSON.stringify({ __enc: await encText(k, json) })); }
    catch (e) { toast(/quota/i.test(e.name + e.message) ? 'Spazio sul dispositivo esaurito: configura GitHub per le foto' : 'Errore di cifratura: ' + e.message); }
  });
  return vault.chain;
}
function lockConf() { try { return JSON.parse(localStorage.getItem(LS_LOCK) || 'null'); } catch { return null; } }
// Legge (e se serve decifra) le chiavi protette in memoria
async function vaultOpen(key) {
  vault.key = key; vault.mem = {};
  for (const k of SECURE_KEYS) {
    const raw = localStorage.getItem(k);
    if (!raw) continue;
    const j = JSON.parse(raw);
    if (j && j.__enc) vault.mem[k] = JSON.parse(await decText(key, j.__enc));
    else { vault.mem[k] = j; vaultWrite(k, raw); }   // dato in chiaro di prima: lo cifro adesso
  }
}
async function setPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await deriveKey(password, salt);
  const current = {};
  SECURE_KEYS.forEach((k) => { current[k] = safeGet(k, null); });
  await vault.chain;
  vault.key = key; vault.mem = {};
  localStorage.setItem(LS_LOCK, JSON.stringify({ v: 1, salt: b64e(salt), iter: PBKDF2_ITER, check: await encText(key, 'casa-ok') }));
  for (const k of SECURE_KEYS) if (current[k] != null) { vault.mem[k] = current[k]; await vaultWrite(k, JSON.stringify(current[k])); }
}
async function removePassword() {
  const current = {};
  SECURE_KEYS.forEach((k) => { current[k] = safeGet(k, null); });
  await vault.chain;
  vault.key = null; vault.mem = {};
  SECURE_KEYS.forEach((k) => { if (current[k] != null) localStorage.setItem(k, JSON.stringify(current[k])); });
  localStorage.removeItem(LS_LOCK);
}
// Schermata di sblocco: si risolve solo con la password giusta
function unlockScreen(conf) {
  return new Promise((resolve) => {
    const el = document.createElement('div');
    el.className = 'lock';
    el.innerHTML = `<form class="lockbox" autocomplete="off">
      <div class="lockico">🔒</div>
      <h2>Registro casa</h2>
      <p class="hint">Inserisci la password per aprire i dati di questo dispositivo.</p>
      <input type="password" id="lockPw" placeholder="Password" autocomplete="current-password" required>
      <button class="btn primary" type="submit">Sblocca</button>
      <p class="lockerr" id="lockErr" hidden></p>
      <button type="button" class="linkbtn" id="lockReset">Password dimenticata?</button>
    </form>`;
    document.body.appendChild(el);
    document.body.classList.add('locked');
    const pw = $('#lockPw', el); pw.focus();
    let tries = 0;
    $('form', el).onsubmit = async (e) => {
      e.preventDefault();
      const btn = $('button[type=submit]', el); btn.disabled = true; btn.textContent = 'Verifico…';
      try {
        const key = await deriveKey(pw.value, b64d(conf.salt), conf.iter || PBKDF2_ITER);
        if (await decText(key, conf.check) !== 'casa-ok') throw new Error('x');
        await vaultOpen(key);
        el.remove(); document.body.classList.remove('locked'); resolve();
      } catch {
        tries++;
        const err = $('#lockErr', el); err.hidden = false; err.textContent = 'Password errata.';
        pw.value = ''; pw.focus();
        await new Promise((r) => setTimeout(r, Math.min(8000, 400 * 2 ** tries)));   // rallenta i tentativi
        btn.disabled = false; btn.textContent = 'Sblocca';
      }
    };
    $('#lockReset', el).onclick = () => {
      if (!confirm('Senza password i dati di questo dispositivo non si possono aprire.\n\nVuoi cancellarli da QUESTO dispositivo? Le schede salvate su GitHub restano: dopo dovrai reinserire il token nelle impostazioni e scaricarle.')) return;
      [...SECURE_KEYS, LS_LOCK, 'casa.meta.v1'].forEach((k) => localStorage.removeItem(k));
      location.reload();
    };
  });
}
// Blocco automatico: se l'app resta in background più di 10 minuti
const AUTOLOCK_MIN = 10;
document.addEventListener('visibilitychange', () => {
  if (!vault.key) return;
  if (document.hidden) vault.hiddenAt = Date.now();
  else if (vault.hiddenAt && Date.now() - vault.hiddenAt > AUTOLOCK_MIN * 60000 && !/^#\/(edit|new)/.test(location.hash)) location.reload();
});
// Segna una scheda come eliminata, così l'eliminazione arriva anche agli altri dispositivi
function markDeleted(id) { data.deleted = data.deleted || {}; data.deleted[id] = new Date().toISOString(); }
function normalize(d) {
  if (!Array.isArray(d.houses) || !d.houses.length) d.houses = ['Casa'];
  if (!Array.isArray(d.items)) d.items = [];
  return d;
}
// Schede iniziali aggiunte una sola volta (il segno resta in data.seeds, sincronizzato su GitHub)
const SEEDS = [{
  id: 'auto-audi-a1', cat: 'auto', title: 'Audi A1 City Carver', brand: 'Audi', model: 'A1 City Carver 35 TFSI', status: 'ok',
  car: { motore: '1.5 TSI EVO (35 TFSI)', alimentazione: 'Benzina', olio: 'VW 508.00/509.00 · Castrol Edge 0W-20 LL IV', gomme: '205/55 R17' },
  notes: 'Uso prevalente in autostrada, pochi km in città. Da completare: targa, telaio, km e scadenze (bollo, assicurazione, revisione, tagliando).',
  tags: ['auto'], log: [], photos: []
}];
// Una volta sola: le persiane passano dalla categoria Domotica alla loro categoria
function migratePersiane() {
  data.seeds = data.seeds || [];
  if (data.seeds.includes('cat-persiane-v1')) return false;
  data.items.forEach((i) => { if (i.cat === 'domotica' && (/^\s*(persian|tapparell)/i.test(i.title || '') || /^(persiana-|scena-persiane)/.test(i.id))) { i.cat = 'persiane'; i.updated = new Date().toISOString(); } });
  data.seeds.push('cat-persiane-v1');
  return true;
}
// Una volta sola: IP e ID Cresnet delle schede Crestron passano dai dati tecnici ai campi della sezione Crestron
function migrateCtrlIp() {
  data.seeds = data.seeds || [];
  if (data.seeds.includes('ctrl-ip-v1')) return false;
  data.items.forEach((i) => {
    const sp = i.specs || [];
    const ip = (sp.find((x) => /^ip$/i.test(x.k)) || {}).v, cn = (sp.find((x) => /^cresnet id$/i.test(x.k)) || {}).v;
    const ipv = ip && (String(ip).match(/\b\d{1,3}(\.\d{1,3}){3}\b/) || [])[0];
    if (ipv || cn) { i.ctrl = { ...(i.ctrl || {}) }; if (ipv && !i.ctrl.ip) i.ctrl.ip = ipv; if (cn && !i.ctrl.cresnet) i.ctrl.cresnet = cn; i.updated = new Date().toISOString(); }
  });
  data.seeds.push('ctrl-ip-v1');
  return true;
}
function applySeeds() {
  const migr = migratePersiane();
  if (!SEEDS.__extra && Array.isArray(window.EXTRA_SEEDS)) { SEEDS.push(...window.EXTRA_SEEDS); SEEDS.__extra = true; }
  data.seeds = data.seeds || [];
  const posAdded = applySeedPositions();
  const add = SEEDS.filter((x) => !data.seeds.includes(x.id));
  if (!add.length) return (migrateCtrlIp() | migrateRacks() | migrateLightPos2() | migrateDinPanel()) || posAdded || migr;
  add.forEach((x) => {
    if (!data.items.some((i) => i.id === x.id)) data.items.push({ ...JSON.parse(JSON.stringify(x)), house: data.houses[0], updated: new Date().toISOString() });
    data.seeds.push(x.id);
  });
  migrateCtrlIp(); migrateRacks(); migrateLightPos2(); migrateDinPanel();
  return true;
}

/* ---------- Persistenza locale ---------- */
async function loadData() {
  cfg = safeGet(LS_CFG, { branch: 'main', path: 'data.json', autoSync: true });
  if (cfg.autoSync === undefined) cfg.autoSync = true;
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

/* ---------- Sincronizzazione automatica ----------
   Ogni 45 s (app aperta e visibile) e quando l'app torna in primo piano:
   se ci sono mie modifiche le salvo (unendo quelle degli altri), altrimenti scarico le novità. */
function autoSyncTick() {
  if (!ghConfigured() || !cfg.autoSync || document.hidden || !navigator.onLine) return;
  if (meta.dirty) ghPush(true); else ghPull(true, true);
}
setInterval(autoSyncTick, 45000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(autoSyncTick, 400); });
window.addEventListener('online', () => setTimeout(autoSyncTick, 400));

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
/* Unione di due versioni dei dati, senza perdere nulla:
   - schede: per ogni id vince la versione modificata più di recente (campo "updated")
   - eliminazioni: valgono se più recenti dell'ultima modifica della scheda
   - stanze, categorie, parole imparate, seeds: unione; mappa: la più recente */
// CSV (anche da Excel: separatore ; o ,) → schede. Intestazioni in italiano, l'ordine non conta.
function csvToData(text) {
  text = text.replace(/^﻿/, '');
  const first = text.split(/\r?\n/)[0] || '';
  const sep = (first.match(/;/g) || []).length >= (first.match(/,/g) || []).length ? ';' : ',';
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') q = false; else cell += ch; }
    else if (ch === '"') q = true;
    else if (ch === sep) { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const nz = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
  const head = (rows.shift() || []).map(nz);
  const col = (...names) => head.findIndex((h) => names.includes(h));
  const C = { title: col('titolo', 'nome', 'title'), cat: col('categoria', 'cat'), room: col('stanza', 'room', 'locale'), brand: col('marca', 'brand'),
    model: col('modello', 'model'), code: col('codice', 'seriale', 'code'), status: col('stato', 'status'), supplier: col('fornitore', 'negozio'),
    price: col('prezzo', 'price'), date: col('data', 'acquisto'), expiry: col('scadenza', 'garanzia'), notes: col('note', 'notes'), tags: col('tag', 'tags', 'etichette') };
  if (C.title < 0) throw new Error('Nel CSV manca la colonna "titolo"');
  const findCat = (v) => { const n = nz(v); if (!n) return 'note'; const c = CATS.find((x) => x.id === n || nz(x.label) === n || nz(x.label).startsWith(n)); return c ? c.id : 'note'; };
  const findStatus = (v) => { const n = nz(v); const st = STATUSES.find((x) => x.id === n || nz(x.label) === n); return st ? st.id : 'ok'; };
  const toIso = (v) => { const m = String(v || '').match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/); if (m) return `${m[3].length === 2 ? '20' + m[3] : m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; return /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : ''; };
  const g = (r, k) => (C[k] >= 0 ? String(r[C[k]] || '').trim() : '');
  const now = new Date().toISOString();
  const items = rows.filter((r) => g(r, 'title')).map((r) => ({
    id: uid(), title: g(r, 'title'), cat: findCat(g(r, 'cat')), room: g(r, 'room'), house: data.houses[0], brand: g(r, 'brand'), model: g(r, 'model'),
    code: g(r, 'code'), status: findStatus(g(r, 'status')), supplier: g(r, 'supplier'), price: g(r, 'price'), date: toIso(g(r, 'date')), expiry: toIso(g(r, 'expiry')),
    notes: g(r, 'notes'), tags: g(r, 'tags') ? g(r, 'tags').split(/[,|]/).map((x) => x.trim()).filter(Boolean) : [], log: [], photos: [], updated: now
  }));
  return { items };
}
function mergeData(local, remote) {
  const L = normalize(JSON.parse(JSON.stringify(local || {}))), R = normalize(JSON.parse(JSON.stringify(remote || {})));
  const deleted = { ...(R.deleted || {}) };
  Object.entries(L.deleted || {}).forEach(([id, ts]) => { if (!deleted[id] || ts > deleted[id]) deleted[id] = ts; });
  const byId = new Map();
  [...R.items, ...L.items].forEach((it) => {
    const cur = byId.get(it.id);
    if (!cur || (it.updated || '') > (cur.updated || '')) byId.set(it.id, it);
  });
  const items = [...byId.values()].filter((it) => !deleted[it.id] || (it.updated || '') > deleted[it.id]);
  const union = (a, b) => [...new Set([...(a || []), ...(b || [])])];
  const catsById = new Map();
  [...(R.cats || []), ...(L.cats || [])].forEach((c) => catsById.set(c.id, { ...(catsById.get(c.id) || {}), ...c }));
  const learn = {
    words: { ...((R.learn || {}).words || {}), ...((L.learn || {}).words || {}) },
    targets: { ...((R.learn || {}).targets || {}), ...((L.learn || {}).targets || {}) }
  };
  const map = !L.map ? R.map : !R.map ? L.map : ((L.map.updated || '') >= (R.map.updated || '') ? L.map : R.map);
  const out = { ...R, ...L, items, deleted, houses: union(L.houses, R.houses), seeds: union(L.seeds, R.seeds), learn };
  if (L.templates || R.templates) out.templates = { ...(R.templates || {}), ...(L.templates || {}) };
  if (L.racks || R.racks) { const m = new Map(); [...(R.racks || []), ...(L.racks || [])].forEach((r) => m.set(r.id, r)); out.racks = [...m.values()]; }
  if (L.rooms || R.rooms) out.rooms = union(L.rooms, R.rooms);
  if (catsById.size) out.cats = [...catsById.values()];
  if (map) out.map = map; else delete out.map;
  out.updated = new Date().toISOString();
  return out;
}
const isEditing = () => /^#\/(edit|new)/.test(location.hash) || !!document.querySelector('#gallery, #catDialog, .modal');
async function ghPull(force = false, quiet = false) {
  if (!ghConfigured()) { if (!quiet) toast('Configura prima GitHub nelle impostazioni'); return; }
  if (!quiet) setBadge('⏳ scarico…');
  try {
    const remote = await ghFetchRemote();
    if (!remote) { if (!quiet) toast(`File non trovato: controlla utente, repository (${cfg.repo}), branch (${cfg.branch}) e permessi del token`); updateSyncBadge(); return; }
    if (quiet && remote.sha === meta.sha) { if (applySeeds()) persist(); updateSyncBadge(); return; }   // nessuna novità
    const hadLocal = meta.dirty;
    const before = JSON.stringify(data.items);
    data = hadLocal ? mergeData(data, remote.data) : normalize(remote.data);
    meta = { ...meta, sha: remote.sha, dirty: hadLocal, lastSync: new Date().toISOString() };
    safeSet(LS_DATA, data); safeSet(LS_META, meta);
    applyCats();
    if (applySeeds()) persist();
    if (hadLocal) ghPush(true);   // le mie modifiche, unite a quelle degli altri, tornano su GitHub
    const changed = before !== JSON.stringify(data.items);
    if (!quiet) toast(`Sincronizzate ${data.items.length} schede con GitHub`);
    else if (changed) toast('🔄 Dati aggiornati da un altro dispositivo');
    updateBell();
    if (!quiet || (changed && !isEditing())) route();
  } catch (e) { if (!quiet) toast(e.message); }
  updateSyncBadge();
}
async function ghPush(silent = false) {
  if (!ghConfigured()) { if (!silent) toast('Configura prima GitHub nelle impostazioni'); return; }
  setBadge('⏳ salvo…');
  try {
    let sha = meta.sha;
    if (!sha) {
      // primo salvataggio da questo dispositivo: unisco con quello che c'è già su GitHub
      const remote = await ghFetchRemote();
      if (remote) { data = mergeData(data, remote.data); sha = remote.sha; safeSet(LS_DATA, data); applyCats(); }
    }
    const body = {
      message: `Aggiornamento registro casa ${new Date().toLocaleString('it-IT')}`,
      content: b64EncodeUtf8(JSON.stringify(data, null, 2) + '\n'),
      branch: cfg.branch || 'main'
    };
    if (sha) body.sha = sha;
    const r = await fetch(ghUrl(), { method: 'PUT', headers: { ...ghHeaders(), 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if ((r.status === 409 || r.status === 422) && !ghPush._retry) {
      // qualcun altro ha salvato nel frattempo: unisco le due versioni e riprovo
      const remote = await ghFetchRemote();
      if (remote) {
        data = mergeData(data, remote.data);
        meta.sha = remote.sha; safeSet(LS_DATA, data); safeSet(LS_META, meta);
        applyCats();
        ghPush._retry = true;
        try { await ghPush(silent); } finally { ghPush._retry = false; }
        if (!isEditing()) route();
        return;
      }
    }
    if (r.status === 409 || r.status === 422) throw new Error('Conflitto con GitHub: riprova tra poco.');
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
function closeViewer() { const v = $('#viewer'); if (v) v.remove(); closeGallery(); }

/* ---------- Notifiche ---------- */
const LS_SEEN = 'casa.notif.v1';
function notifications() {
  const out = [];
  data.items.forEach((it) => {
    datesOf(it).forEach(({ d: nd, label: what }) => {
      const d = daysTo(nd);
      if (d < 0) out.push({ it, key: `${it.id}|${what}|${nd}`, level: 'danger', group: 'Scadute', text: `${what} · scaduta il ${fmtDate(nd)}`, d });
      else if (d <= 30) out.push({ it, key: `${it.id}|${what}|${nd}`, level: 'warn', group: 'Entro 30 giorni', text: `${what} · ${d === 0 ? 'oggi' : d === 1 ? 'domani' : 'tra ' + d + ' giorni'} (${fmtDate(nd)})`, d });
    });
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
  $('#app').dataset.view = view || 'home';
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
  if (view === 'mappa') return renderMap();
  if (view === 'rack') return renderRack();
  renderList();
}

/* ---------- Lista ---------- */
function groupText(it) {
  return Object.keys(GROUPS).map((g) => Object.values(it[g] || {}).join(' ')).join(' ') + ' ' + Object.values(it.extra || {}).join(' ');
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
      ...(it.tags || []), ...(it.specs || []).map((s) => `${s.k} ${s.v}`), ...(it.log || []).map((l) => l.text), ...(it.dishes || []).map((x) => `${x.name} ${x.note || ''}`)]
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
      ${OUT_CATS.includes(it.cat) ? `<div class="room">${esc(subOf(it))}</div>` : it.room ? `<div class="room">📍 ${esc(it.room)}${data.houses.length > 1 ? ' · ' + esc(it.house || '') : ''}</div>` : ''}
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
  const sub = subOf(it);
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
  // interventi: l'oggetto mostra chi ci ha lavorato, il fornitore mostra gli oggetti su cui è intervenuto
  (it.log || []).forEach((l) => { const p = byItem(resolveBy(l.by)); if (p) add(p, 'Intervento di'); });
  if (isPerson(it)) worksBy(it).forEach(({ it: x }) => add(x, 'Intervento'));
  // canali dei moduli: il modulo mostra cosa comanda, la luce/persiana mostra da quale modulo è comandata
  (it.ch || []).forEach((c) => add(byId(c.to), `${chTypeLabel(it)} ${c.n}`));
  chDrivers(it).forEach(({ m, c }) => add(m, `Comandata da · ${chTypeLabel(m).toLowerCase()} ${c.n}`));
  if (it.cat === 'fornitori') {
    const n = it.title.trim().toLowerCase();
    data.items.forEach((i) => { if ([i.supplier, i.lamp && i.lamp.fornitore].some((x) => x && x.trim().toLowerCase() === n)) add(i, 'Acquisto'); });
  }
  return [...out.values()];
}
// Chi ha fatto un intervento: id di una scheda Fornitori/Contatti, oppure un nome libero
const isPerson = (i) => i.cat === 'fornitori' || i.cat === 'contatti';
function resolveBy(txt) {
  const t = String(txt || '').trim();
  if (!t) return '';
  const n = t.toLowerCase();
  const p = data.items.find((i) => isPerson(i) && (i.id === t || i.title.trim().toLowerCase() === n));
  return p ? p.id : t;
}
function byItem(by) { return by ? data.items.find((i) => i.id === by && isPerson(i)) : null; }
function byName(by) { const p = byItem(by); return p ? p.title : by || ''; }
function byHtml(by) { const p = byItem(by); return p ? `<a href="#/item/${esc(p.id)}">👷 ${esc(p.title)}</a>` : by ? `👷 ${esc(by)}` : ''; }
function peopleDatalist() { return `<datalist id="peopleList">${data.items.filter(isPerson).map((i) => `<option value="${esc(i.title)}">`).join('')}</datalist>`; }
// tutti gli interventi fatti da un fornitore/contatto, su qualsiasi scheda
function worksBy(person) {
  const n = person.title.trim().toLowerCase();
  const out = [];
  data.items.forEach((i) => (i.log || []).forEach((l) => { if (l.by && (l.by === person.id || String(l.by).trim().toLowerCase() === n)) out.push({ it: i, l }); }));
  return out.sort((a, b) => (b.l.date || '').localeCompare(a.l.date || ''));
}
function itemLabel(i) { return `${i.title} · ${i.room || catOf(i.cat).label}`; }

// ordina le stanze come nell'elenco configurato in Impostazioni
function byRoomOrder(a, b) {
  const l = roomsAll(), ia = l.indexOf(a), ib = l.indexOf(b);
  return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib) || a.localeCompare(b);
}
function renderHome() {
  $('#pageTitle').textContent = 'Casa';
  ui.q = '';
  const scope = data.items.filter((it) => ui.house === 'tutte' || it.house === ui.house);
  const n = (f) => scope.filter(f).length;
  const openN = n((i) => OPEN_STATUSES.includes(i.status));
  const dueN = n((i) => { const d = daysTo(nextDate(i)); return d !== null && d <= 60; });
  const rooms = [...new Set(scope.filter((i) => !OUT_CATS.includes(i.cat)).map((i) => i.room).filter(Boolean))].sort(byRoomOrder);
  const tile = (href, icon, label, count, cls = '') => `<a class="tile ${cls}" href="#${href}"><span class="ti">${icon}</span><span class="tl">${esc(label)}</span><span class="tn">${count}</span></a>`;
  $('#app').innerHTML = `
    <input class="search" id="q" type="search" placeholder="Cerca in tutta la casa…" autocomplete="off">
    ${data.houses.length > 1 ? `<div class="chips">${['tutte', ...data.houses].map((h) => `<button class="chip ${ui.house === h ? 'active' : ''}" data-house="${esc(h)}">${h === 'tutte' ? 'Tutte le case' : '🏠 ' + esc(h)}</button>`).join('')}</div>` : ''}
    <div class="tiles quick">
      ${tile('/cat/aperti', '📌', 'Da fare', openN, openN ? 'warn' : '')}
      ${tile('/scadenze', '⏰', 'Scadenze', dueN, dueN ? 'warn' : '')}
      ${tile('/mappa', '🗺️', 'Mappa', n((i) => i.pos))}
      ${tile('/rack', '🗄️', 'Rack', n((i) => i.rack && i.rack.id))}
      ${tile('/ai', '🤖', 'Assistente', '›')}
      ${tile('/cat/tutto', '🗂️', 'Tutte le schede', scope.length)}
    </div>
    <h2 class="sect">Casa</h2>
    <div class="tiles">${CATS.filter((c) => !OUT_CATS.includes(c.id)).map((c) => tile(`/cat/${c.id}`, c.icon, c.label, n((i) => i.cat === c.id), n((i) => i.cat === c.id) ? '' : 'is-empty')).join('')}</div>
    <div class="tiles"><a class="tile tile-add" href="#/settings" id="tNewCat"><span class="ti">➕</span><span class="tl">Nuova categoria</span></a></div>
    <h2 class="sect">Fuori casa</h2>
    <div class="tiles">${CATS.filter((c) => OUT_CATS.includes(c.id)).map((c) => tile(`/cat/${c.id}`, c.icon, c.label, n((i) => i.cat === c.id))).join('')}</div>
    ${rooms.length ? `<h2 class="sect">Stanze</h2><div class="tiles rooms">${rooms.map((r) => tile(`/room/${encodeURIComponent(r)}`, '📍', r, n((i) => i.room === r))).join('')}</div>` : ''}`;
  const q = $('#q');
  q.addEventListener('keydown', (e) => { if (e.key === 'Enter' && q.value.trim()) { ui.q = q.value.trim(); ui.cat = 'tutto'; ui.room = 'tutte'; go('/list'); } });
  q.addEventListener('input', () => { if (q.value.trim().length >= 3) { ui.q = q.value; ui.cat = 'tutto'; ui.room = 'tutte'; go('/list'); } });
  $('#app').querySelectorAll('[data-house]').forEach((b) => b.onclick = () => { ui.house = b.dataset.house; renderHome(); });
  $('#tNewCat').onclick = (e) => { e.preventDefault(); openCatDialog().then((cat) => { if (cat) renderHome(); }); };
}

function renderList() {
  const curCat = ui.cat === 'aperti' ? { icon: '📌', label: 'Da fare' } : ui.cat !== 'tutto' ? catOf(ui.cat) : null;
  $('#pageTitle').innerHTML = curCat ? `${curCat.icon} ${esc(curCat.label)}` : esc(ui.room !== 'tutte' ? `📍 ${ui.room}` : 'Tutte le schede');
  const items = data.items.filter(matches).sort((a, b) => (!sortKey(a) - !sortKey(b)) || sortKey(a).localeCompare(sortKey(b)) || (a.title || '').localeCompare(b.title || ''));
  const houseScope = data.items.filter((it) => ui.house === 'tutte' || it.house === ui.house);
  const scope = houseScope.filter(inScope);
  const count = (id) => id === 'tutto' ? scope.length : id === 'aperti'
    ? scope.filter((i) => OPEN_STATUSES.includes(i.status)).length
    : scope.filter((i) => i.cat === id).length;
  const openN = count('aperti');
  const dueN = scope.filter((i) => { const d = daysTo(nextDate(i)); return d !== null && d <= 60; }).length;
  const rooms = OUT_CATS.includes(ui.cat) ? [] : [...new Set(houseScope.filter((i) => !OUT_CATS.includes(i.cat)).map((i) => i.room).filter(Boolean))].sort(byRoomOrder);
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
// Aggiorna i km dell'auto se l'intervento riporta un valore più alto
function bumpKm(it, km, date) {
  const n = num(km);
  if (it.cat !== 'auto' || n === null) return;
  const cur = num(it.car && it.car.km);
  if (cur === null || n >= cur) it.car = { ...(it.car || {}), km: String(Math.round(n)), kmData: date || today() };
}
function renderItem(id) {
  const it = data.items.find((i) => i.id === id);
  if (!it) return go('/');
  const c = catOf(it.cat);
  const st = statusOf(it.status);
  $('#pageTitle').innerHTML = `${c.icon} ${esc(c.label)}`;
  const rows = [
    ['Stanza', it.room], ['Casa', data.houses.length > 1 ? it.house : ''], ['Marca', it.brand], ['Modello', it.model], ['Codice / S.N.', it.code],
    ['Stato', st ? `<span class="badge ${st.cls}">${esc(st.label)}</span>` : '', true],
    ['Data', fmtDate(it.date)], ['Scadenza', fmtDate(it.expiry)],
    ['Fornitore', it.supplier ? (supplierCard(it.supplier) ? `<a href="#/item/${esc(supplierCard(it.supplier).id)}">${esc(it.supplier)}</a>` : esc(it.supplier)) : '', true], ['Prezzo', it.price],
    ['Valutazione', it.rating ? `<span class="stars">${'★'.repeat(it.rating)}${'☆'.repeat(5 - it.rating)}</span>` : '', true],
    ['Tag', (it.tags || []).join(', ')],
    ['Rack', it.rack && it.rack.id ? `<a href="#/rack" data-gorack="${esc(it.rack.id)}">🗄️ ${esc(rackLabel(it))}</a>` : '', true]
  ].filter((r) => r[1]);
  const fmtVal = (g, k, v) => {
    const f = GROUPS[g].fields.find((x) => x[0] === k) || [];
    const vals0 = it[g] || {};
    if (f[3] === 'date') return esc(fmtDate(v));
    if (f[3] === 'tel') return `<a href="tel:${esc(v.replace(/\s+/g, ''))}">${esc(v)}</a>`;
    if (f[3] === 'email') return `<a href="mailto:${esc(v)}">${esc(v)}</a>`;
    if (f[3] === 'map') {
      const q = [v, g === 'rist' && vals0.citta].filter(Boolean).join(', ');
      return `${esc(v)} <a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}" target="_blank" rel="noopener">🗺️ Mappa ↗</a>`;
    }
    if (f[3] === 'url') return `<a href="${esc(/^https?:/i.test(v) ? v : 'https://' + v)}" target="_blank" rel="noopener">${esc(v)} ↗</a>`;
    if (f[3] === 'item') { const t = data.items.find((i) => i.id === v); return t ? `<a href="#/item/${esc(t.id)}">${esc(t.title)}${t.room ? ' · ' + esc(t.room) : ''}</a>` : esc(v); }
    return esc(v);
  };
  const grpRows = (g, only) => {
    const vals = it[g] || {};
    return GROUPS[g].fields.filter(([k]) => vals[k] && (!only || only.includes(k))).map(([k, label]) => [label, fmtVal(g, k, vals[k]), true]);
  };
  const sub = (icon, title, r, cls = '') => r.length ? `<div class="sub ${cls}"><h3>${icon} ${esc(title)}</h3>${kvHtml(r)}</div>` : '';
  const panel = (key, title, body, extra = '') => `<section class="panel sect-${key}" data-sect="${key}"><h2>${title}</h2>${body}${extra}</section>`;
  const hint = (t) => `<div class="hint">${t}</div>`;

  // ⚡ Impianto elettrico: apparecchio (lampada), dimmer, lampadina
  const elecBody = sub('🏮', 'Lampada / apparecchio', grpRows('fixture')) + sub('🎚️', 'Dimmer', grpRows('dimmer')) + sub('💡', 'Lampadina', grpRows('lamp'));
  const showElec = elecBody || it.cat === 'illuminazione';
  const elecHtml = showElec ? panel('elec', '⚡ Impianto elettrico', elecBody || hint('Lampada, dimmer e lampadina: aggiungili da ✏️ Modifica.')) : '';

  // 🤖 Automazione: nomi in Home Assistant, script, join Crestron
  const ctrl = it.ctrl || {};
  const copyable = (v) => `<span class="mono">${esc(v)}</span> <button type="button" class="btn tiny" data-copy="${esc(v)}" aria-label="Copia">📋</button>`;
  const haRows = [['Entità HA', ctrl.haEntity ? copyable(ctrl.haEntity) : '', true], ['Script bridge (AADS)', ctrl.script ? copyable(ctrl.script) : '', true],
    ['Script AP2', ((ctrl.joinAp2 || '').match(/\(([^)]+\.py)\)/) || [])[1] ? copyable(ctrl.joinAp2.match(/\(([^)]+\.py)\)/)[1]) : '', true]].filter((r) => r[1]);
  const crRows = grpRows('ctrl', ['nomeCrestron', 'tipo', 'ip', 'ipid', 'porta', 'cresnet', 'modulo', 'joinCmd', 'joinFb', 'joinXml', 'joinAp2']);
  const autoBody = sub('🏠', 'Home Assistant', haRows, 'ha') + sub('🎛️', 'Crestron', crRows, 'cr');
  const autoHtml = autoBody || ['illuminazione', 'domotica'].includes(it.cat) ? panel('auto', '🤖 Automazione', autoBody || hint('Nome in Home Assistant, script e join: aggiungili da ✏️ Modifica.')) : '';

  // 📷 Foto e allegati
  const photos = it.photos || [];
  const files = it.files || [];
  const imgFiles = files.map((f, i) => ({ f, i })).filter(({ f }) => isImageName(f.name));
  const docFiles = files.map((f, i) => ({ f, i })).filter(({ f }) => !isImageName(f.name));
  const gallery = [...photos.map((p, i) => ({ kind: 'ph', i, p })), ...imgFiles.map(({ f, i }) => ({ kind: 'fi', i, p: f }))];
  const mediaHtml = panel('media', '📷 Foto e allegati', `
      ${gallery.length ? `<div class="photos">${gallery.map((g, n) => `<button class="thumb" data-g="${n}" aria-label="Apri foto ${n + 1}"><img alt="" data-g-img="${n}"></button>`).join('')}</div>` : ''}
      ${docFiles.length ? `<ul class="files">${docFiles.map(({ f, i }) => `<li><button class="btn small" data-file="${i}">📄 ${esc(f.name)}</button> <span class="hint">${esc(fmtDate(f.date))}${f.size ? ' · ' + Math.round(f.size / 1024) + ' KB' : ''}</span> <button class="btn small danger" data-delfile="${i}" aria-label="Elimina allegato">✕</button></li>`).join('')}</ul>` : ''}
      ${gallery.length || docFiles.length ? '' : hint('Nessuna foto o allegato.')}
      <div class="actions">
        <label class="btn small">📷 Aggiungi foto<input type="file" id="fPhoto" accept="image/*" multiple hidden></label>
        <label class="btn small">📎 Allega file<input type="file" id="fFile" multiple hidden></label>
      </div>`);

  // 🛠 Interventi
  const log = (it.log || []).slice().sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const isCar = it.cat === 'auto', isRist = it.cat === 'ristoranti';
  const costs = log.map((l) => num(l.cost)).filter((n) => n !== null);
  const logTitle = isCar ? '🛠 Manutenzioni e interventi' : isRist ? '🍴 Visite ed esperienze' : '🛠 Interventi';
  const logPh = isCar ? 'Cosa è stato fatto (tagliando, gomme…)' : isRist ? 'Com\'è andata, cosa avete preso…' : 'Aggiungi intervento…';
  const logMeta = (l) => [l.km ? `${Number(num(l.km)).toLocaleString('it-IT')} km` : '', l.cost ? (num(l.cost) !== null ? euro(num(l.cost)) : l.cost) : ''].filter(Boolean).join(' · ');
  const logHtml = panel('log', logTitle, `
      ${log.length ? `<ul class="log">${log.map((l) => `<li><div class="d">${esc(fmtDate(l.date))}${logMeta(l) ? ` · <span class="lm">${esc(logMeta(l))}</span>` : ''}${l.by ? ` · <span class="lby">${byHtml(resolveBy(l.by))}</span>` : ''}</div>${esc(l.text)}</li>`).join('')}</ul>` : hint(isRist ? 'Nessuna visita registrata.' : 'Nessun intervento registrato.')}
      ${costs.length > 1 ? `<p class="hint">Totale speso: <b>${euro(costs.reduce((a, b) => a + b, 0))}</b></p>` : ''}
      <form id="quickLog" class="qform">
        <input type="date" id="qlDate" value="${today()}">
        ${isCar ? '<input type="text" id="qlKm" placeholder="Km" inputmode="numeric">' : ''}
        <input type="text" id="qlCost" placeholder="${isRist ? 'Spesa' : 'Costo'}" inputmode="decimal">
        <input type="text" id="qlText" placeholder="${logPh}" class="grow">
        ${isRist || isPerson(it) ? '' : `<input type="text" id="qlBy" placeholder="Chi l'ha fatto (fornitore)" list="peopleList">${peopleDatalist()}`}
        <button class="btn primary small" type="submit">Aggiungi</button>
      </form>`);
  // Fornitore o contatto: lavori fatti sugli oggetti di casa
  const works = isPerson(it) ? worksBy(it) : [];
  const worksHtml = isPerson(it) ? panel('works', '🛠 Interventi eseguiti in casa', works.length
    ? `<ul class="log works">${works.map(({ it: x, l }) => `<li><div class="d">${esc(fmtDate(l.date))}${logMeta(l) ? ` · <span class="lm">${esc(logMeta(l))}</span>` : ''}</div><a href="#/item/${esc(x.id)}"><b>${catOf(x.cat).icon} ${esc(x.title)}</b>${x.room ? ' · ' + esc(x.room) : ''}</a><div>${esc(l.text)}</div></li>`).join('')}</ul>
       ${works.some(({ l }) => num(l.cost) !== null) ? `<p class="hint">Totale: <b>${euro(works.map(({ l }) => num(l.cost)).filter((n) => n !== null).reduce((a, b) => a + b, 0))}</b> in ${works.length} interventi</p>` : ''}`
    : hint('Nessun intervento registrato. Quando aggiungi un intervento su un oggetto, scrivi questo nome nel campo «Chi l\'ha fatto».')) : '';

  // 📝 Note
  const notesHtml = panel('notes', '📝 Note', it.notes ? `<div class="notes">${esc(it.notes)}</div>` : hint('Nessuna nota. Aggiungila da ✏️ Modifica.'));

  // 📋 Procedure: passaggi propri (se è una procedura) e procedure collegate
  const rels = relationsOf(it);
  const procs = rels.filter((r) => r.it.cat === 'istruzioni').map((r) => r.it);
  const steps = (it.steps || []).filter(Boolean);
  const procItem = (p) => {
    const ps = (p.steps || []).filter(Boolean);
    const h = p.howto || {};
    return `<details class="proc"><summary><b>${esc(p.title)}</b><span class="hint">${ps.length ? ps.length + ' passaggi' : ''}${h.durata ? ' · ' + esc(h.durata) : ''}</span></summary>
      ${h.sicurezza ? `<p class="warnbox">⚠️ ${esc(h.sicurezza)}</p>` : ''}${h.attrezzi ? `<p class="hint">🧰 ${esc(h.attrezzi)}</p>` : ''}
      ${ps.length ? `<ol class="steps">${ps.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>` : hint('Nessun passaggio scritto.')}
      <a class="btn small" href="#/item/${esc(p.id)}">Apri la procedura</a></details>`;
  };
  const linkable = data.items.filter((x) => x.cat === 'istruzioni' && x.id !== it.id && !procs.includes(x));
  const procHtml = panel('proc', '📋 Procedure', `
      ${steps.length ? `<h3>Passaggi</h3><ol class="steps">${steps.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>` : ''}
      ${procs.length ? `${steps.length ? '<h3>Procedure collegate</h3>' : ''}${procs.map(procItem).join('')}` : steps.length ? '' : hint('Nessuna procedura collegata.')}
      <div class="actions">
        <button type="button" class="btn small" id="bNewProc">＋ Nuova procedura</button>
        ${linkable.length ? `<select id="selProc" class="small"><option value="">Collega una procedura esistente…</option>${linkable.map((x) => `<option value="${esc(x.id)}">${esc(x.title)}</option>`).join('')}</select>` : ''}
      </div>`);

  // Altri dettagli (manutenzione, ricambio, contatti, auto, ristorante…)
  const otherGroups = Object.keys(GROUPS).filter((g) => !['fixture', 'dimmer', 'lamp', 'ctrl'].includes(g));
  const otherHtml = otherGroups.map((g) => { const r = grpRows(g); return r.length ? panel(`g-${g}`, `${GROUPS[g].icon} ${esc(GROUPS[g].title)}`, kvHtml(r)) : ''; }).join('');
  const xf = tplOf(it.cat).fields || [], xv = it.extra || {};
  const xRows = [...xf.filter((f) => xv[f.k]).map((f) => [f.label, fmtExtra(f, xv[f.k]), true]),
    ...Object.keys(xv).filter((k) => xv[k] && !xf.some((f) => f.k === k)).map((k) => [k, esc(xv[k]), true])];
  const extraHtml = xRows.length ? panel('extra', `📋 ${esc(catOf(it.cat).label)}: altri dati`, kvHtml(xRows)) : '';
  const dishes = it.dishes || [];
  const dishesHtml = isRist || dishes.length ? panel('dishes', '🍝 Piatti', `
      ${dishes.length ? `<ul class="dishes">${dishes.map((x, i) => `<li><div class="dn"><b>${esc(x.name)}</b>${x.note ? `<small>${esc(x.note)}</small>` : ''}</div><div class="dp">${x.price ? esc(x.price) : ''}${x.rating ? `<span class="stars">${'★'.repeat(x.rating)}${'☆'.repeat(5 - x.rating)}</span>` : ''}</div><button class="btn small" data-deldish="${i}" aria-label="Elimina piatto">✕</button></li>`).join('')}</ul>` : hint('Nessun piatto registrato.')}
      <form id="quickDish" class="qform">
        <input type="text" id="qdName" placeholder="Piatto (es. Carbonara senza glutine)" required>
        <input type="text" id="qdPrice" placeholder="Prezzo" inputmode="decimal">
        <select id="qdRating" aria-label="Voto"><option value="">Voto</option>${[5, 4, 3, 2, 1].map((n) => `<option value="${n}">${'★'.repeat(n)}</option>`).join('')}</select>
        <input type="text" id="qdNote" placeholder="Nota (opzionale)">
        <button class="btn primary small" type="submit">Aggiungi</button>
      </form>`) : '';
  const specs = (it.specs || []).filter((s) => s.k || s.v);
  const specsHtml = specs.length ? panel('specs', '📐 Dati tecnici', kvHtml(specs.map((s) => [s.k, s.v]))) : '';
  const links = linksOf(it);
  const linksHtml = links.length ? panel('links', '🌐 Link', `<ul class="links">${links.map((l) => `<li><a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label || l.url)} ↗</a></li>`).join('')}</ul>`) : '';
  const others = rels.filter((r) => r.it.cat !== 'istruzioni');
  const relHtml = panel('rel', '🔗 Collegamenti', others.length ? `<div class="tiles items">${others.map((r) => tileHtml(r.it, r.label)).join('')}</div>` : hint('Nessun collegamento. Aggiungilo da ✏️ Modifica.'));

  // Riquadro principale con posizione sulla mappa
  const mapMini = data.map && !OUT_CATS.includes(it.cat)
    ? (it.pos ? `<div class="minimap" id="miniMap"><img alt="Posizione sulla mappa" id="miniImg"><span class="mdot ${dotClass(it)}" style="left:${it.pos.x}%;top:${it.pos.y}%"></span></div><button type="button" class="btn small" id="bPlace">📍 Sposta sulla mappa</button>`
      : `<button type="button" class="btn small" id="bPlace">📍 Posiziona sulla mappa</button>`) : '';
  $('#app').innerHTML = `
    <section class="panel sect-main" data-sect="main">
      <h2>${esc(it.title)}</h2>
      ${kvHtml(rows)}
      ${mapMini}
    </section>
    ${elecHtml}${autoHtml}${chPanelHtml(it)}${worksHtml}${mediaHtml}${logHtml}${notesHtml}${procHtml}
    ${extraHtml}${otherHtml}${dishesHtml}${specsHtml}${linksHtml}${relHtml}
    <div class="actionbar">
      <button class="btn primary" id="bEdit">✏️ Modifica</button>
      <button class="btn" id="bDup">⧉ Duplica</button>
      <button class="btn danger" id="bDel">🗑 Elimina</button>
    </div>`;

  // miniature e galleria
  let photoErr = false;
  if (gallery.some((g) => g.p.path && !g.p.data) && !ghConfigured()) {
    $('.sect-media .actions').insertAdjacentHTML('beforebegin', '<p class="hint">⚠️ Foto e allegati sono nel repository GitHub: configura la sincronizzazione in ⚙️ Impostazioni per vederli.</p>');
  }
  gallery.forEach((g, n) => {
    photoSrc(g.p).then((s) => { const im = $(`[data-g-img="${n}"]`); if (im && s) im.src = s; })
      .catch((e) => {
        const im = $(`[data-g-img="${n}"]`); if (im) { im.parentElement.classList.add('broken'); im.parentElement.title = e.message; }
        if (!photoErr) { photoErr = true; toast(/404/.test(e.message) ? `Foto non trovata su GitHub: ${g.p.path}` : `Errore foto: ${e.message}`); }
      });
  });
  const galItems = gallery.map((g) => ({
    load: () => photoSrc(g.p),
    caption: [g.kind === 'fi' ? g.p.name : g.p.caption, g.p.date ? fmtDate(g.p.date) : ''].filter(Boolean).join(' · '),
    del: () => (g.kind === 'ph' ? deletePhoto(it, g.i) : deleteFile(it, g.i))
  }));
  $('#app').querySelectorAll('[data-g]').forEach((b) => b.onclick = () => openGallery(galItems, Number(b.dataset.g)));
  if (it.pos && data.map) mapImageSrc().then((s) => { const im = $('#miniImg'); if (im && s) im.src = s; }).catch(() => {});
  wireChPanel(it, () => renderItem(id));
  $('#app').querySelectorAll('[data-gorack]').forEach((a) => a.onclick = () => { ui.rackId = a.dataset.gorack; ui.rackSide = (it.rack && it.rack.side) || 'fronte'; });
  if ($('#bPlace')) $('#bPlace').onclick = () => { ui.placeId = it.id; go('/mappa'); };
  if ($('#miniMap')) $('#miniMap').onclick = () => { ui.focusId = it.id; go('/mappa'); };
  $('#app').querySelectorAll('[data-copy]').forEach((b) => b.onclick = async () => {
    try { await navigator.clipboard.writeText(b.dataset.copy); toast('Copiato'); } catch { toast(b.dataset.copy); }
  });
  $('#app').querySelectorAll('.card').forEach((cd) => cd.onclick = () => go(`/item/${cd.dataset.id}`));
  $('#fPhoto').onchange = (e) => addPhotos(it, [...e.target.files]);
  $('#fFile').onchange = (e) => addFiles(it, [...e.target.files]);
  $('#app').querySelectorAll('[data-file]').forEach((b) => b.onclick = () => openFile(it.files[Number(b.dataset.file)]));
  $('#app').querySelectorAll('[data-delfile]').forEach((b) => b.onclick = () => deleteFile(it, Number(b.dataset.delfile)));
  $('#bNewProc').onclick = () => { ui.newRel = it.id; go('/new/istruzioni'); };
  if ($('#selProc')) $('#selProc').onchange = (e) => {
    const pid = e.target.value; if (!pid) return;
    it.rel = [...new Set([...(it.rel || []), pid])]; it.updated = new Date().toISOString();
    persist(); toast('Procedura collegata'); renderItem(it.id);
  };
  $('#bEdit').onclick = () => go(`/edit/${it.id}`);
  $('#bDup').onclick = () => {
    const copy = JSON.parse(JSON.stringify(it));
    copy.id = uid(); copy.title += ' (copia)'; copy.log = []; copy.photos = []; copy.files = []; delete copy.pos; copy.updated = new Date().toISOString();
    data.items.push(copy); persist(); go(`/edit/${copy.id}`);
  };
  $('#bDel').onclick = () => {
    if (!confirm(`Eliminare "${it.title}"?`)) return;
    data.items = data.items.filter((i) => i.id !== it.id);
    markDeleted(it.id);
    data.items.forEach((i) => { if (i.rel && i.rel.includes(it.id)) { i.rel = i.rel.filter((x) => x !== it.id); i.updated = new Date().toISOString(); } });
    persist(); toast('Scheda eliminata'); go('/');
  };
  $('#quickLog').onsubmit = (e) => {
    e.preventDefault();
    const text = $('#qlText').value.trim();
    if (!text) return;
    const entry = { date: $('#qlDate').value || today(), text };
    const km = $('#qlKm') && $('#qlKm').value.trim(), cost = $('#qlCost') && $('#qlCost').value.trim();
    if (km) entry.km = km;
    if (cost) entry.cost = cost;
    const by = $('#qlBy') && resolveBy($('#qlBy').value);
    if (by) entry.by = by;
    (it.log = it.log || []).push(entry);
    if (km) bumpKm(it, km, entry.date);
    if (isRist && (!it.rist || !it.rist.ultimaVisita || it.rist.ultimaVisita < entry.date)) it.rist = { ...(it.rist || {}), ultimaVisita: entry.date };
    it.updated = new Date().toISOString(); persist(); renderItem(it.id);
  };
  if ($('#quickDish')) $('#quickDish').onsubmit = (e) => {
    e.preventDefault();
    const name = $('#qdName').value.trim();
    if (!name) return;
    const d = { name };
    const price = $('#qdPrice').value.trim(), rating = Number($('#qdRating').value), note = $('#qdNote').value.trim();
    if (price) d.price = num(price) !== null && !/€/.test(price) ? euro(num(price)) : price;
    if (rating) d.rating = rating;
    if (note) d.note = note;
    (it.dishes = it.dishes || []).push(d);
    it.updated = new Date().toISOString(); persist(); renderItem(it.id);
  };
  $('#app').querySelectorAll('[data-deldish]').forEach((b) => b.onclick = () => {
    const x = it.dishes[Number(b.dataset.deldish)];
    if (!confirm(`Eliminare il piatto "${x.name}"?`)) return;
    it.dishes.splice(Number(b.dataset.deldish), 1); it.updated = new Date().toISOString(); persist(); renderItem(it.id);
  });
}

/* ---------- Modifica ---------- */
function rowSpec(s = { k: '', v: '' }) {
  return `<div class="r"><input placeholder="Voce (es. Potenza)" value="${esc(s.k)}" data-k><input placeholder="Valore" value="${esc(s.v)}" data-v><button type="button" class="btn small" data-rm>✕</button></div>`;
}
const XTYPES = [['text', 'Testo'], ['number', 'Numero'], ['date', 'Data'], ['url', 'Link'], ['tel', 'Telefono'], ['email', 'Email']];
function renderExtraFields(cat, vals) {
  const box = $('#xtraFields'); if (!box) return;
  const fields = tplOf(cat).fields || [];
  box.closest('[data-xtra]').hidden = !fields.length;
  box.innerHTML = fields.map((f) => `<div class="field"><label>${esc(f.label)}</label><input data-x="${esc(f.k)}" type="${f.type === 'date' ? 'date' : f.type === 'number' ? 'text' : 'text'}" ${f.type === 'number' ? 'inputmode="decimal"' : ''} value="${esc(vals[f.k] || '')}" placeholder="${esc(f.ph || '')}"></div>`).join('');
}
function readExtraFields() {
  const o = {};
  document.querySelectorAll('#xtraFields [data-x]').forEach((inp) => { o[inp.dataset.x] = inp.value.trim(); });
  return o;
}
function fmtExtra(f, v) {
  if (f.type === 'date') return esc(fmtDate(v));
  if (f.type === 'url') return `<a href="${esc(/^https?:/i.test(v) ? v : 'https://' + v)}" target="_blank" rel="noopener">${esc(v)} ↗</a>`;
  if (f.type === 'tel') return `<a href="tel:${esc(v.replace(/\s+/g, ''))}">${esc(v)}</a>`;
  if (f.type === 'email') return `<a href="mailto:${esc(v)}">${esc(v)}</a>`;
  return esc(v);
}
function rowLog(l = { date: today(), text: '' }) {
  return `<div class="r log"><input type="date" value="${esc(l.date)}" data-d><input placeholder="Km" value="${esc(l.km || '')}" data-km class="only-auto" inputmode="numeric"><input placeholder="Costo" value="${esc(l.cost || '')}" data-c inputmode="decimal"><input placeholder="Cosa è stato fatto" value="${esc(l.text)}" data-t><input placeholder="Chi (fornitore)" value="${esc(byName(l.by))}" data-by list="peopleList"><button type="button" class="btn small" data-rm>✕</button></div>`;
}
function rowDish(x = { name: '', price: '', rating: '', note: '' }) {
  return `<div class="r dish"><input placeholder="Piatto" value="${esc(x.name)}" data-dn><input placeholder="Prezzo" value="${esc(x.price || '')}" data-dp><select data-dr><option value="">Voto</option>${[5, 4, 3, 2, 1].map((n) => `<option value="${n}" ${Number(x.rating) === n ? 'selected' : ''}>${'★'.repeat(n)}</option>`).join('')}</select><input placeholder="Nota" value="${esc(x.note || '')}" data-dno><button type="button" class="btn small" data-rm>✕</button></div>`;
}
// Campi base da nascondere per categoria
const HIDE_FOR = { room: OUT_CATS, house: OUT_CATS, code: OUT_CATS, brand: ['ristoranti'], supplier: ['ristoranti'], expiry: ['ristoranti'] };
function applyCatView(cat) {
  document.querySelectorAll('[data-hidefor]').forEach((el) => { el.hidden = el.dataset.hidefor.split(' ').includes(cat); });
  const f = $('#f');
  if (!f) return;
  f.classList.toggle('cat-auto', cat === 'auto');
  f.classList.toggle('cat-out', OUT_CATS.includes(cat));
  const lbl = $('[data-loglabel]');
  if (lbl) lbl.textContent = cat === 'auto' ? 'Manutenzioni e interventi' : cat === 'ristoranti' ? 'Visite ed esperienze' : 'Interventi e storico';
  const dl = $('[data-datelabel]');
  if (dl) dl.textContent = cat === 'auto' ? 'Data acquisto' : cat === 'ristoranti' ? 'Prima visita' : 'Data (acquisto/installazione)';
  const ds = $('[data-dishes]');
  if (ds && cat === 'ristoranti') ds.hidden = false;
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
  if (isNew && ui.newRel) {
    const base = data.items.find((i) => i.id === ui.newRel);
    it.rel = [ui.newRel];
    if (base) { it.room = base.room || it.room; it.title = `Procedura – ${base.title}`; it.howto = { per: base.id }; }
    ui.newRel = null;
  }
  $('#pageTitle').textContent = isNew ? 'Nuova scheda' : 'Modifica';
  const opt = (list, sel) => list.map((o) => `<option value="${esc(o.id ?? o)}" ${(o.id ?? o) === sel ? 'selected' : ''}>${esc(o.icon ? (o.iconText || o.icon) + ' ' + o.label : o.label ?? o)}</option>`).join('');
  const rooms = [...new Set(data.items.map((i) => i.room).filter(Boolean))].sort();
  const others = data.items.filter((i) => i.id !== it.id).sort((a, b) => `${a.room}${a.title}`.localeCompare(`${b.room}${b.title}`));
  const fieldInput = (g, [k, label, ph, type], val) => {
    if (type === 'item') return `<select data-g="${g}" data-gk="${k}"><option value="">—</option>${others.map((o) => `<option value="${esc(o.id)}" ${o.id === val ? 'selected' : ''}>${esc((o.room ? o.room + ' · ' : '') + o.title)}</option>`).join('')}</select>`;
    return `<input data-g="${g}" data-gk="${k}" ${type === 'date' ? 'type="date"' : ''} value="${esc(val)}" placeholder="${esc(ph || '')}">`;
  };
  const groupForm = Object.entries(GROUPS).map(([g, def]) => {
    const vals = it[g] || {};
    const hasVals = Object.values(vals).some(Boolean);
    return `<details class="grp" data-grp="${g}" ${hasVals || def.openFor.includes(catBase(it.cat)) || (tplOf(it.cat).groups || []).includes(g) ? 'open' : ''} ${groupVisible(g, it) ? '' : 'hidden'}>
      <summary>${def.icon} ${esc(def.title)}</summary>
      <div class="grid2">${def.fields.map((f) => `<div class="field"><label>${esc(f[1])}</label>${fieldInput(g, f, vals[f[0]])}</div>`).join('')}</div>
    </details>`;
  }).join('');
  const extraForm = `<details class="grp" data-xtra open hidden><summary>📋 Campi della categoria</summary><div class="grid2" id="xtraFields"></div></details>`;
  $('#app').innerHTML = `
  <form id="f" class="panel">
    <div class="field"><label>Titolo *</label><input name="title" required value="${esc(it.title)}" placeholder="es. Piantana"></div>
    <div class="row2">
      <div class="field" data-hidefor="${HIDE_FOR.room.join(' ')}"><label>Stanza</label>${roomSelectHtml(it.room)}</div>
      <div class="field"><label>Categoria</label><select name="cat">${opt(CATS, it.cat)}<option value="__newcat">＋ Nuova categoria…</option></select></div>
    </div>
    <div class="row2">
      <div class="field"><label>Stato</label><select name="status">${opt(STATUSES, it.status)}</select></div>
      <div class="field" data-hidefor="${HIDE_FOR.house.join(' ')}"><label>Casa</label><select name="house">${opt(data.houses, it.house)}</select></div>
    </div>
    <div class="row2" data-hidefor="${HIDE_FOR.brand.join(' ')}">
      <div class="field"><label>Marca</label><input name="brand" value="${esc(it.brand)}"></div>
      <div class="field"><label>Modello</label><input name="model" value="${esc(it.model)}"></div>
    </div>
    <div class="field" data-hidefor="${HIDE_FOR.code.join(' ')}"><label>Codice / numero di serie</label><input name="code" value="${esc(it.code)}"></div>
    ${groupForm}${extraForm}
    <div class="row2">
      <div class="field"><label data-datelabel>Data (acquisto/installazione)</label><input type="date" name="date" value="${esc(it.date)}"></div>
      <div class="field" data-hidefor="${HIDE_FOR.expiry.join(' ')}"><label>Scadenza (garanzia, sostituzione…)</label><input type="date" name="expiry" value="${esc(it.expiry)}"></div>
    </div>
    <div class="row2" data-hidefor="${HIDE_FOR.supplier.join(' ')}">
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
    <div data-dishes ${it.cat === 'ristoranti' || (it.dishes || []).length ? '' : 'hidden'}>
      <h3>🍝 Piatti</h3>
      <div class="rows" id="dishes">${(it.dishes || []).map(rowDish).join('')}</div>
      <button type="button" class="btn small" id="addDish">＋ Piatto</button>
    </div>
    ${editMapHtml(it)}
    ${editRackHtml(it)}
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
    <h3 data-loglabel>Interventi e storico</h3>
    <div class="rows" id="logs">${(it.log || []).map(rowLog).join('')}</div>${peopleDatalist()}
    <button type="button" class="btn small" id="addLog">＋ Intervento</button>
    <p class="hint">Foto e allegati si aggiungono dalla scheda, dopo il salvataggio.</p>
    <div class="actions">
      <button class="btn primary" type="submit">💾 Salva</button>
      <button class="btn" type="button" id="bCancel">Annulla</button>
    </div>
  </form>`;
  const wireRm = () => $('#app').querySelectorAll('[data-rm]').forEach((b) => b.onclick = () => b.parentElement.remove());
  wireRm();
  let prevCat = it.cat;
  $('#f [name=cat]').onchange = (e) => {
    if (e.target.value === '__newcat') {
      const sel = e.target;
      sel.value = prevCat;
      openCatDialog({ like: catBase(prevCat) }).then((cat) => {
        if (!cat) return;
        const o = document.createElement('option'); o.value = cat.id; o.textContent = `${catOf(cat.id).iconText} ${cat.label}`;
        sel.insertBefore(o, sel.querySelector('option[value="__newcat"]'));
        sel.value = cat.id; prevCat = cat.id;
        sel.dispatchEvent(new Event('change'));
      });
      return;
    }
    prevCat = e.target.value;
    $('#app').querySelectorAll('[data-grp]').forEach((el) => { el.hidden = !groupVisible(el.dataset.grp, { ...it, cat: e.target.value }); });
    renderExtraFields(e.target.value, { ...(it.extra || {}), ...readExtraFields() });
    if (e.target.value === 'istruzioni') $('[data-steps]').hidden = false;
    applyCatView(e.target.value);
  };
  applyCatView(it.cat);
  renderExtraFields(it.cat, it.extra || {});
  wireRoomSelect();
  wireEditMap(it);
  $('#addDish').onclick = () => { $('#dishes').insertAdjacentHTML('beforeend', rowDish()); wireRm(); };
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
    const extra = { ...(it.extra || {}), ...readExtraFields() };
    Object.keys(extra).forEach((k) => { if (!extra[k]) delete extra[k]; });
    if (Object.keys(extra).length) it.extra = extra; else delete it.extra;
    Object.assign(it, {
      title: get('title'), cat: get('cat'), status: get('status'), house: get('house'), room: get('room') === '__new' ? '' : get('room'),
      brand: get('brand'), model: get('model'), code: get('code'), date: get('date'), expiry: get('expiry'),
      supplier: get('supplier'), price: get('price'), rating: get('rating') ? Number(get('rating')) : null,
      notes: get('notes'), ...groups,
      links: [...$('#links').children].map((r) => ({ label: $('[data-lk]', r).value.trim(), url: $('[data-lu]', r).value.trim() })).filter((l) => l.url),
      steps: [...$('#steps').children].map((r) => $('[data-st]', r).value.trim()).filter(Boolean),
      rel: [...$('#rels').children].map((c) => c.dataset.relid).filter(Boolean),
      tags: get('tags').split(',').map((t) => t.trim()).filter(Boolean),
      specs: [...$('#specs').children].map((r) => ({ k: $('[data-k]', r).value.trim(), v: $('[data-v]', r).value.trim() })).filter((s) => s.k || s.v),
      log: [...$('#logs').children].map((r) => {
        const l = { date: $('[data-d]', r).value, text: $('[data-t]', r).value.trim() };
        const km = $('[data-km]', r).value.trim(), c = $('[data-c]', r).value.trim(), by = resolveBy($('[data-by]', r).value);
        if (by) l.by = by;
        if (km) l.km = km;
        if (c) l.cost = c;
        return l;
      }).filter((l) => l.text),
      dishes: [...$('#dishes').children].map((r) => {
        const x = { name: $('[data-dn]', r).value.trim() };
        const pr = $('[data-dp]', r).value.trim(), rt = Number($('[data-dr]', r).value), no = $('[data-dno]', r).value.trim();
        if (pr) x.price = pr;
        if (rt) x.rating = rt;
        if (no) x.note = no;
        return x;
      }).filter((x) => x.name),
      updated: new Date().toISOString()
    });
    if (it.cat === 'auto') (it.log || []).filter((l) => l.km).forEach((l) => bumpKm(it, l.km, l.date));
    if (ui.editPos) it.pos = ui.editPos; else if (ui.editPos === null) delete it.pos;
    const rk = readRackForm(); if (rk) it.rack = rk; else if (rk === null) delete it.rack;
    ui.editPos = undefined;
    Object.keys(GROUPS).forEach((g) => { if (!it[g]) delete it[g]; });
    delete it.link;
    if (!it.links.length) delete it.links;
    if (!it.steps.length) delete it.steps;
    if (!it.dishes.length) delete it.dishes;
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
    <h2>🔒 Password di accesso</h2>
    ${vault.key ? `<p class="hint">✅ Attiva: schede, impostazioni e token GitHub sono cifrati su questo dispositivo. L'app si blocca alla riapertura e dopo ${AUTOLOCK_MIN} minuti in background.</p>` : '<p class="hint">⚠️ Non attiva: chi usa questo browser vede le schede e può usare il tuo token GitHub.</p>'}
    <form id="fpw">
      <div class="row2">
        <div class="field"><label>${vault.key ? 'Nuova password' : 'Password'}</label><input type="password" name="p1" autocomplete="new-password" minlength="6" required></div>
        <div class="field"><label>Ripeti password</label><input type="password" name="p2" autocomplete="new-password" minlength="6" required></div>
      </div>
      <div class="actions">
        <button class="btn primary small" type="submit">${vault.key ? 'Cambia password' : 'Attiva password'}</button>
        ${vault.key ? '<button class="btn small" type="button" id="bLockNow">🔒 Blocca ora</button><button class="btn small danger" type="button" id="bPwOff">Disattiva</button>' : ''}
      </div>
      <p class="hint">La password vale per questo dispositivo: impostala su ognuno (telefono, PC). Non viene mai inviata a GitHub. Se la dimentichi, cancelli i dati locali e li riscarichi da GitHub con il token.</p>
    </form>
  </div>
  <div class="panel">
    <h2>🧠 Cosa ha imparato l'assistente</h2>
    ${(() => {
      const L = data.learn || {};
      const rows = [...Object.entries(L.words || {}).map(([k, v]) => ['w', k, v]),
        ...Object.entries(L.targets || {}).map(([k, id]) => ['t', k, (data.items.find((i) => i.id === id) || {}).title]).filter((r) => r[2])];
      return rows.length ? `<ul class="files">${rows.map(([ty, k, v]) => `<li>"${esc(k)}" → ${ty === 't' ? 'scheda ' : ''}<b>${esc(v)}</b> <button class="btn small danger" data-forget="${ty}" data-k="${esc(k)}" aria-label="Dimentica">✕</button></li>`).join('')}</ul>`
        : '<p class="hint">Niente per ora. Nell\'assistente scrivi per esempio: "quando dico funzionante intendo OK". Impara anche da solo quando scegli una delle alternative che ti propone.</p>';
    })()}
  </div>
  ${catsPanelHtml()}
  ${roomsPanelHtml()}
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
      <label class="btn small" style="display:inline-block">📂 Importa dati (JSON o CSV)<input type="file" id="fImport" accept="application/json,.json,.csv,text/csv" hidden></label>
      <button class="btn small" type="button" id="bCsvTpl">📄 Modello CSV</button>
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
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const incoming = /\.csv$/i.test(file.name) || !/^\s*[{[]/.test(text) ? csvToData(text) : JSON.parse(text);
      const items = Array.isArray(incoming) ? incoming : incoming.items;
      if (!Array.isArray(items) || !items.length) throw new Error('Nessuna scheda trovata nel file');
      const ids = new Set(data.items.map((i) => i.id));
      const nuove = items.filter((i) => !ids.has(i.id)).length;
      if (!confirm(`Nel file ci sono ${items.length} schede: ${nuove} nuove, ${items.length - nuove} già presenti.\n\nLe aggiungo unendole a quelle attuali: per le schede già presenti tengo la versione modificata più di recente. Non cancello niente.`)) return;
      const before = data.items.length;
      data = mergeData(data, Array.isArray(incoming) ? { items } : incoming);
      applyCats(); persist();
      toast(`Importazione completata: ${data.items.length - before} schede aggiunte`); go('/');
    } catch (err) { toast('Errore: ' + err.message); }
  };
  $('#bCsvTpl').onclick = () => {
    const csv = '﻿titolo;categoria;stanza;marca;modello;codice;stato;fornitore;prezzo;data;scadenza;note;tag\n'
      + 'Zanzariera finestra cucina;Zanzariere;Cucina;;;;ok;;;;;Misura 120x150;estate\n';
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'modello-import-casa.csv'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  $('#bBack').onclick = () => go('/');
  $('#fpw').onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target, p1 = f.p1.value, p2 = f.p2.value;
    if (p1 !== p2) return toast('Le due password non coincidono');
    if (p1.length < 6) return toast('Almeno 6 caratteri');
    toast('Cifro i dati…');
    try { await setPassword(p1); toast('🔒 Password attiva'); renderSettings(); } catch (err) { toast('Errore: ' + err.message); }
  };
  if ($('#bLockNow')) $('#bLockNow').onclick = async () => { await vault.chain; location.reload(); };
  if ($('#bPwOff')) $('#bPwOff').onclick = async () => {
    if (!confirm('Disattivare la password? I dati di questo dispositivo torneranno leggibili senza password.')) return;
    await removePassword(); toast('Password disattivata'); renderSettings();
  };
  wireRoomsPanel(renderSettings);
  wireCatsPanel(renderSettings);
  if (ui.scrollTo) { const el = document.getElementById(ui.scrollTo); ui.scrollTo = null; if (el) setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60); }
  $('#app').querySelectorAll('[data-forget]').forEach((b) => b.onclick = () => {
    const L = data.learn || {};
    delete (b.dataset.forget === 't' ? L.targets : L.words)[b.dataset.k];
    persist(); renderSettings();
  });
}

/* ---------- Avvio ---------- */
async function init() {
  const conf = lockConf();
  if (conf) await unlockScreen(conf);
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
  applyCats();
  // schede e migrazioni nuove: sempre, anche con GitHub configurato (il salvataggio unisce con il server)
  if (applySeeds()) persist();
  route();
  if (ghConfigured()) { if (meta.dirty) ghPush(true); else ghPull(true, true); }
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
