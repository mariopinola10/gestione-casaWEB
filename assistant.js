/* Casa – Assistente
 * Due motori, entrambi sul dispositivo (nessun dato esce dal telefono):
 *  1. Ricerca locale (sempre disponibile, istantanea): trova schede e capisce
 *     comandi semplici come "aggiungi…" e "ho sostituito…".
 *  2. AI offline (opzionale): un piccolo modello linguistico eseguito nel browser
 *     con WebLLM/WebGPU. Si scarica una volta (0,4–2 GB) e poi funziona senza rete.
 * Ogni modifica proposta va confermata prima del salvataggio.
 */
'use strict';

const AI_MODELS = [
  { id: 'Qwen2.5-0.5B-Instruct', label: 'Qwen 2.5 0.5B · circa 0,4 GB · leggero (consigliato)', size: '0,4 GB' },
  { id: 'Qwen2.5-1.5B-Instruct', label: 'Qwen 2.5 1.5B · circa 1 GB · solo con GPU da almeno 1 GB', size: '1 GB' }
];
const STOP = new Set(('il lo la i gli le un uno una di a da in con su per tra fra e o ed che cosa quale quali come dove quanto quanti ' +
  'quando mi ti si ci vi del dello della dei degli delle nel nello nella nei negli nelle al allo alla ai agli alle dal dalla ' +
  'sul sulla è e\' ho hai ha abbiamo sono c\'è ce c dimmi mostra trova cerca qual qualè sai sapere avere casa mio mia miei ' +
  'mie questo questa quel quella ne non anche poi per favore grazie').split(' '));
const FIELD_HINTS = [
  [/\b(ap2|eisc)\b/, ['ctrl.joinAp2']],
  [/\bxml\b/, ['ctrl.joinXml']],
  [/\bcip\b/, ['ctrl.joinCmd', 'ctrl.joinFb']],
  [/\bjoin\b(?!.*\b(ap2|eisc|xml|cip)\b)/, ['ctrl']],
  [/attacc|zoccol/, ['lamp.attacco']],
  [/lampad|lampadin|neon|tubo|led\b/, ['lamp.attuale', 'lamp.sostituzione', 'lamp.attacco']],
  [/potenz|watt|\bw\b/, ['lamp.potenza']],
  [/kelvin|colore|temperatura/, ['lamp.kelvin']],
  [/lungh|misur|dimension|mm\b/, ['lamp.dimensioni']],
  [/dimmer|dimmerabil/, ['dimmer', 'lamp.dimmerabile']],
  [/apparecchi|corpo|corpi/, ['fixture']],
  [/nome crestron|crestron/, ['ctrl.nomeCrestron']],
  [/revision|manutenz/, ['maint']],
  [/scort|riserva/, ['lamp.scorte', 'spare']],
  [/sostitu|ricambi|led\b/, ['lamp.sostituzione']],
  [/script|bridge/, ['ctrl.script']],
  [/entit|home assistant/, ['ctrl.haEntity']],
  [/fornitor|negozi|comprat|acquist/, ['supplier', 'price']],
  [/prezz|cost|pagat/, ['price']],
  [/scadenz|scade/, ['expiry', 'maint.prossima']],
  [/modell|marca/, ['brand', 'model']],
  [/codic|serial|matricol/, ['code']],
  [/stanza|dove|posizion/, ['room']],
  [/intervent|quando|storic|ultim/, ['log']],
  [/telefon|numero|chiamar|email|mail|contatt|indirizz|orari|sito/, ['contact']],
  [/\blink\b|url|pagina/, ['links']],
  [/passagg|procedur|come si fa|come fare|istruzion/, ['steps']],
  [/allegat|pdf|manual/, ['files', 'links']],
  [/\bstato\b|intendi|significa|vuol dire|perch/, ['status']]
];
const CAT_HINTS = [
  [/ristorant|pizzeri|trattori|osteri|sushi|bistrot|braceri|enotec|paninotec|gelateri/, 'ristoranti'],
  [/\b(auto|automobile|macchina|vettura)\b|tagliand|\bbollo\b|\btarga\b|pneumatic|\bgomme\b|carrozzer/, 'auto'],
  [/lampad|luce|luci|faretto|faretti|piantana|applique|neon|led\b|tubo|plafonier/, 'illuminazione'],
  [/frigo|lavastovigl|lavatric|asciugatric|forno|piano cottura|microonde|cappa|aspirapolver/, 'elettrodomestici'],
  [/idraulico|elettricista|tecnico|amministrator|vicin|portier|emergenz/, 'contatti'],
  [/fornitor|negozio|ditta/, 'fornitori'],
  [/manual|scheda tecnica|garanzi|document/, 'manuali'],
  [/istruzion|procedur|come si/, 'istruzioni'],
  [/ricambi|comprat|acquist|ordinat|pezzo|filtro|batteri/, 'ricambi'],
  [/persian|tapparell|avvolgibil/, 'persiane'],
  [/zanzarier/, 'zanzariere'],
  [/scena|crestron|home assistant|termostato|sensore/, 'domotica'],
  [/rilevator|allarme|estintore|antifurto|fumo/, 'sicurezza'],
  [/caldaia|termocamino|contatore|quadro|presa|prese|impianto|tubo|rubinetto|scarico/, 'impianti'],
  [/attrezz|cacciavite|trapano|tester|cercafase/, 'strumenti']
];

const ai = { engine: null, loading: false, progress: '', model: null, busy: false };

/* ---------- Utilità testo ---------- */
const norm = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const tokensOf = (q) => norm(q).replace(/[^a-z0-9.,x ]+/g, ' ').split(/\s+/).map((t) => t.replace(/[.,]+$/, ''))
  .filter((t) => t && (t.length > 1 || /\d/.test(t)) && !STOP.has(t));
function getPath(it, path) { return path.split('.').reduce((o, k) => (o ? o[k] : undefined), it); }
function itemHay(it) {
  return norm([it.title, it.room, catOf(it.cat).label, it.brand, it.model, it.code, it.supplier, it.notes,
    ...(it.tags || []), groupText(it), ...(it.specs || []).map((s) => `${s.k} ${s.v}`), ...(it.log || []).map((l) => l.text)].join(' '));
}
function knownRooms() {
  const base = ['Salone', 'Cucina', 'Studio', 'Camera padronale', 'Bagno padronale', 'Bagno cucina', 'Camera governante', 'Terrazzo', 'Balcone', 'Ingresso', 'Corridoio', 'Garage', 'Cantina'];
  return [...new Set([...data.items.map((i) => i.room).filter(Boolean), ...base])];
}
function findRoom(text) {
  const t = norm(text);
  const rooms = knownRooms().sort((a, b) => b.length - a.length);
  const used = [...new Set(data.items.map((i) => i.room).filter(Boolean))].sort((a, b) => b.length - a.length);
  const exact = used.find((r) => t.includes(norm(r))) || rooms.find((r) => t.includes(norm(r)));
  if (exact) return exact;
  if (/\bcamera\b/.test(t)) return rooms.find((r) => norm(r).startsWith('camera')) || 'Camera';
  if (/\bbagno\b/.test(t)) return rooms.find((r) => norm(r).startsWith('bagno')) || 'Bagno';
  return '';
}

/* ---------- Comprensione della domanda ---------- */
const KIND_HINTS = [
  [/\bluc[ei]\b|lampad|illumina|faretti?|piantan/, (i) => i.cat === 'illuminazione', 'luci'],
  [/persian|tapparell/, (i) => i.cat === 'persiane' || (i.tags || []).includes('persiane'), 'persiane'],
  [/zanzarier/, (i) => i.cat === 'zanzariere', 'zanzariere'],
  [/\btv\b|televis/, (i) => (i.tags || []).includes('tv'), 'TV'],
  [/\baudio\b|music|cass[ae]/, (i) => (i.tags || []).includes('audio'), 'zone audio'],
  [/\bscen[ae]\b/, (i) => (i.tags || []).includes('scene') || /^Scena|scena/i.test(i.title), 'scene'],
  [/elettrodomest/, (i) => i.cat === 'elettrodomestici', 'elettrodomestici'],
  [/\b(auto|macchin[ae]|vettur[ae])\b|tagliand|\bbollo\b|\btarga\b/, (i) => i.cat === 'auto', 'auto'],
  [/ristorant|pizzeri|trattori|osteri|\bpiatt|\bmangia|\bcena\b|\bpranzo\b/, (i) => i.cat === 'ristoranti', 'ristoranti'],
  [/ricamb|scort/, (i) => i.cat === 'ricambi' || !!i.spare, 'ricambi'],
  [/fornitor|negoz/, (i) => i.cat === 'fornitori', 'fornitori'],
  [/contatt|telefon|numer|tecnic|elettricist|idraulic|amministrator|emergenz/, (i) => i.cat === 'contatti' || i.cat === 'fornitori', 'contatti'],
  [/manual|document|scheda tecnica|garanzi/, (i) => i.cat === 'manuali', 'manuali e documenti'],
  [/istruzion|procedur|come si fa|come fare/, (i) => i.cat === 'istruzioni', 'istruzioni operative'],
  [/sicurezz|rilevator/, (i) => i.cat === 'sicurezza', 'dispositivi di sicurezza'],
  [/strument|attrezz/, (i) => i.cat === 'strumenti', 'strumenti'],
  [/da fare|da verificare|in sospeso|aperti|cose da/, (i) => OPEN_STATUSES.includes(i.status), 'cose da fare'],
  [/scadenz|revision|scade/, (i) => !!nextDate(i), 'scadenze']
];
const FILLER = /\b(telefono|numero|contatti|link|passaggi|procedura|allegati|monta|montata|monto|usa|usata|ha|cioe|spiega|spiegami|invece|ma|ed|per caso|caso|intendi|significa|vuol dire|perche|cos'?e|join|stato|attacco|potenza|watt|kelvin|modello|marca|codice|script|entita|dimmer|fornitore|prezzo|scadenza|dati|info|informazioni|che|quali|quale|quanti|quante|cosa|ho|hai|abbiamo|ci sono|c'?e|dimmi|elenca|mostra|mostrami|fammi vedere|sai|dirmi|tutte?|tutti|le|i|gli|la|il|in|nel|nella|nello|del|della|di|a|al|alla|per|solo|soltanto|e|mi|sono|stanno|sta|presenti|installat[ei])\b/g;
function parseIntent(text) {
  const t = norm(text);
  let room = '';
  const used = [...new Set(data.items.map((i) => i.room).filter(Boolean))].sort((a, b) => b.length - a.length);
  room = used.find((r) => t.includes(norm(r))) || '';
  if (!room && /\bcamera\b/.test(t)) room = used.find((r) => /^camera padronale/i.test(r)) || '';
  if (!room && /\bbagno\b/.test(t)) room = '';
  const kinds = KIND_HINTS.filter(([re]) => re.test(t));
  // testo rimanente: parole che non sono stanza, tipo o riempitivo
  const roomWords = new Set(norm(room).split(/\s+/).concat(room ? ['camera', 'bagno'] : []));
  let t2 = t;
  kinds.forEach(([re]) => { t2 = t2.replace(new RegExp(re.source, 'g'), ' '); });
  const isFiller = (w) => !w.replace(FILLER, '').replace(/'/g, '').trim();
  const rest = t2.replace(/[^a-z0-9x' ]/g, ' ').split(/\s+/)
    .filter((w) => w && !roomWords.has(w) && !kinds.some(([re]) => re.test(w)) && !isFiller(w))
    .filter((w) => w.length > 3 || /\d/.test(w)).join(' ');
  return { room, kinds, rest, only: /^\s*solo\b/.test(t) };
}
function smartSearch(text, limit = 8) {
  let it = parseIntent(text);
  // "solo luci" → riusa la stanza della domanda precedente
  if (it.only && !it.room && ui.lastIntent) it.room = ui.lastIntent.room;
  let pool = data.items;
  if (it.room) pool = pool.filter((i) => i.room === it.room);
  it.kinds.forEach(([, f]) => { pool = pool.filter(f); });
  ui.lastIntent = { room: it.room, kinds: it.kinds };
  const filtered = !!(it.room || it.kinds.length);
  if (filtered && !it.rest) return { items: pool.sort((a, b) => a.title.localeCompare(b.title)), list: true, intent: it };
  const scored = search(it.rest || text, limit, pool);
  return { items: scored.length ? scored : (filtered ? pool.slice(0, limit) : []), list: false, intent: it };
}

/* ---------- Ricerca ---------- */
function search(q, limit = 8, pool = data.items) {
  const toks = tokensOf(q);
  if (!toks.length) return [];
  const room = findRoom(q);
  return pool.map((it) => {
    const hay = itemHay(it), title = norm(it.title), rn = norm(it.room);
    let s = 0, hit = 0;
    toks.forEach((t) => {
      const stem = t.length > 4 ? t.slice(0, -1) : t;
      if (title.includes(stem)) { s += 4; hit++; } else if (rn.includes(stem)) { s += 3; hit++; } else if (hay.includes(stem)) { s += 1; hit++; }
    });
    if (room && it.room === room) s += 3;
    if (hit === toks.length) s += 2;
    if (s > 0 && (it.brand || it.model)) s += 0.5;
    if (s > 0 && it.status === 'da-comprare') s -= 0.5;
    return { it, s };
  }).filter((r) => r.s > 0).sort((a, b) => b.s - a.s)
    .filter((r, _, arr) => r.s >= arr[0].s * 0.6).slice(0, limit).map((r) => r.it);
}
function statusReason(it) {
  const st = it.status;
  if (st === 'ok') return 'nessuna azione in sospeso.';
  const l = it.lamp || {};
  if (l.sostituzione && /verific|prova|fare|comprare/.test(st)) return `lampadina da sostituire: ${l.sostituzione}${l.criticita ? ` (criticità ${l.criticita.toLowerCase()})` : ''}.`;
  if (l.attuale && /da identificare|da verificare/i.test(l.attuale)) return `${l.attuale}.`;
  const first = (it.notes || '').split(/\n|\. /)[0];
  return first ? `${first}.` : 'vedi le note della scheda.';
}
function relevantFields(q, it) {
  const t = norm(q);
  const paths = new Set();
  FIELD_HINTS.forEach(([re, ps]) => { if (re.test(t)) ps.forEach((p) => paths.add(p)); });
  const out = [];
  const label = (p) => {
    const [g, k] = p.split('.');
    if (k && GROUPS[g]) return (GROUPS[g].fields.find((f) => f[0] === k) || [k, k])[1];
    return { supplier: 'Fornitore', price: 'Prezzo', expiry: 'Scadenza', brand: 'Marca', model: 'Modello', code: 'Codice', room: 'Stanza' }[p] || p;
  };
  paths.forEach((p) => {
    if (p === 'status') { out.push(['Stato', `${(statusOf(it.status) || {}).label || it.status} — ${statusReason(it)}`]); return; }
    if (p === 'links') { linksOf(it).forEach((l) => out.push([l.label || 'Link', l.url])); return; }
    if (p === 'steps') { (it.steps || []).forEach((x, n) => out.push([`Passo ${n + 1}`, x])); return; }
    if (p === 'files') { (it.files || []).forEach((f) => out.push(['Allegato', f.name])); return; }
    if (p === 'log') { const l = (it.log || []).slice().sort((a, b) => (b.date || '').localeCompare(a.date || ''))[0]; if (l) out.push(['Ultimo intervento', `${fmtDate(l.date)} ${l.text}`]); return; }
    if (GROUPS[p]) { Object.entries(it[p] || {}).forEach(([k, v]) => out.push([label(`${p}.${k}`), (GROUPS[p].fields.find((f) => f[0] === k) || [])[3] === 'date' ? fmtDate(v) : v])); return; }
    const v = getPath(it, p); if (v) out.push([label(p), /expiry|prossima/.test(p) ? fmtDate(v) : v]);
  });
  // dati tecnici (specs) il cui nome o valore contiene una parola della domanda: "ip del mc2e", "cresnet", "0x3c"
  const words = tokensOf(q).filter((w) => w.length >= 2);
  (it.specs || []).forEach((sp) => {
    const hay = norm(`${sp.k} ${sp.v}`);
    if (words.some((w) => new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(norm(sp.k)) || (/^(0x[0-9a-f]+|\d+(\.\d+)*)$/.test(w) && hay.includes(w)))) out.unshift([sp.k, sp.v]);
  });
  if (!out.length) {
    [['Apparecchio', it.fixture && it.fixture.apparecchio], ['Modello', [it.brand, it.model].filter(Boolean).join(' ')],
      ['Lampadina', it.lamp && [it.lamp.attuale, it.lamp.attacco].filter(Boolean).join(' · ')], ['Comando', it.ctrl && it.ctrl.tipo],
      ['Stato', it.status !== 'ok' ? (statusOf(it.status) || {}).label : '']]
      .forEach(([k, v]) => { if (v) out.push([k, v]); });
  }
  return out.slice(0, 6);
}

/* ---------- Comandi rapidi (senza AI) ---------- */
function guessCat(text) { const t = norm(text); const h = CAT_HINTS.find(([re]) => re.test(t)); return h ? h[1] : 'note'; }
function parseDraft(text) {
  const t = text.trim();
  const room = findRoom(t);
  const lamp = {}, ctrl = {};
  const m = (re) => (t.match(re) || [])[1];
  const att = m(/\b(E27|E14|GU10|GU5[.,]3|MR16|R7s|2G11|G5|G9|G4|G24q?(?:-\d)?|GX24q(?:-\d)?|G13|T5|T8)\b/i); if (att) lamp.attacco = att.toUpperCase().replace(',', '.');
  const w = m(/(\d+(?:[.,]\d+)?)\s?(?:w|watt)\b/i); if (w) lamp.potenza = `${w} W`;
  const k = m(/(\d{4})\s?k\b/i); if (k) lamp.kelvin = `${k} K`;
  const mm = m(/(\d{2,4})\s?mm\b/i); if (mm) lamp.dimensioni = `${mm} mm`;
  const q = m(/(\d+)\s?(?:pezzi|pz|lampadine|faretti)\b/i); if (q) lamp.qta = q;
  if (/\bdimmerabil/i.test(t)) lamp.dimmerabile = /non dimmerabil/i.test(t) ? 'no' : 'sì';
  const joins = t.match(/\b0x[0-9a-f]{1,2}\b/gi); if (joins) ctrl.joinAp2 = joins.join(' · ');
  const price = m(/(\d+(?:[.,]\d{1,2})?)\s?(?:€|euro)/i);
  const sup = m(/\b(?:da|presso|su)\s+([A-Z][\w'&.-]*(?:\s+[A-Z][\w'&.-]*)*)/);
  let title = t.replace(/\b(?:https?:\/\/|www\.)\S+/gi, ' ').replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, ' ').replace(/^(aggiungi|registra|inserisci|crea|salva|memorizza|nuova scheda|nuovo|nuova)\s+(?:(?:una|un|uno|la|il|lo)\s+|l'\s*)?(?:scheda\s+)?:?\s*/i, '')
    .replace(/\s+(in|nel|nella|nello|del|della|dello|al|alla)\s+(salone|cucina|studio|camera[\w ]*|bagno[\w ]*|terrazzo|balcone|ingresso|corridoio)\b.*$/i, '')
    .split(/[,.;]/)[0].trim();
  if (!title) title = 'Nuova scheda';
  title = title.charAt(0).toUpperCase() + title.slice(1);
  const contact = {};
  const tel = t.match(/(?:\+39\s?)?(?:3\d{2}|0\d{1,4})[\s./-]?\d{2,4}[\s./-]?\d{2,4}(?:[\s./-]?\d{1,4})?/);
  if (tel) contact.telefono = tel[0].trim();
  const mail = t.match(/[\w.+-]+@[\w-]+\.[\w.-]+/); if (mail) contact.email = mail[0];
  const web = t.match(/\b(?:https?:\/\/|www\.)\S+/i); if (web) contact.sito = web[0];
  const role = t.match(/\b(elettricista|idraulico|caldaista|tecnico[\w ]{0,20}?|amministratore(?: di condominio)?|portiere|antennista|fabbro|imbianchino|muratore|giardiniere|falegname|vetraio|condominio|assicurazione|medico|veterinario|vicin[oa])\b/i);
  if (role) contact.fornisce = role[1];
  const isContact = /\b(contatt|numero di|telefono|cell)/i.test(t) || !!role || !!tel || !!mail;
  const isSupplier = /\b(fornitor\w*|negozio|ditta)\b/i.test(t);
  if (isContact || isSupplier) {
    // titolo = nome della persona/ditta: tolgo ruolo, numeri, email, sito e parole di servizio
    const esc2 = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    [role && role[0], tel && tel[0], mail && mail[0], web && web[0]].filter(Boolean)
      .forEach((x) => { title = title.replace(new RegExp(esc2(x), 'i'), ' '); });
    title = title.replace(/\b(contatto|fornitore|negozio|ditta|il|lo|la|numero|telefono|cell(?:ulare)?|di|del|dello|della|tel\.?|email|mail|www)\b/gi, ' ')
      .replace(/\bdell'/gi, ' ').replace(/\s+/g, ' ').trim();
    title = title ? title.charAt(0).toUpperCase() + title.slice(1) : 'Nuovo contatto';
  }
  // Ristorante: nome, indirizzo, città, cucina, telefono, sito, prezzo medio
  const ristWord = t.match(/\b(pizzeria|trattoria|osteria|sushi(?:\s?bar)?|bistrot|braceria|enoteca|paninoteca|gelateria)\b/i) || t.match(/\b(ristorante|pizzeria|trattoria|osteria|sushi(?:\s?bar)?|bistrot|braceria|enoteca|paninoteca|gelateria)\b/i);
  if (ristWord) {
    const rist = {};
    const addr = t.match(/\b((?:via|viale|piazza|piazzetta|corso|vico|largo|lungomare|vicolo|strada)\s+[^,;]+)/i);
    if (addr) rist.indirizzo = addr[1].trim();
    const city = t.match(/\b(?:a|ad)\s+([A-Z][\w'à-ù]+(?:\s+[A-Z][\w'à-ù]+)?)/);
    if (city) rist.citta = city[1];
    rist.cucina = /sushi/i.test(ristWord[1]) ? 'Sushi' : ristWord[1].toLowerCase();
    const cuc = t.match(/\b(di pesce|di carne|napoletan[ao]|giappones[ei]|cines[ei]|indian[ao]|messican[ao]|vegan[ao]|vegetarian[ao]|gourmet|romagnol[ao]|toscan[ao]|pugliese)\b/i);
    if (cuc) rist.cucina += ' ' + cuc[1].toLowerCase();
    if (tel) rist.telefono = tel[0].trim();
    if (web) rist.sito = web[0];
    const pm = t.match(/(\d+(?:[.,]\d{1,2})?)\s?(?:€|euro)\s*(?:a|per)\s*(?:persona|testa)/i);
    if (pm) rist.prezzoMedio = `${pm[1]} €`;
    if (/senza glutine|gluten.?free|celiac/i.test(t)) rist.senzaGlutine = 'sì, opzioni senza glutine';
    let name = t.replace(/^(aggiungi|registra|inserisci|crea|salva|memorizza|nuovo|nuova)\s+/i, '')
      .replace(/\b(?:https?:\/\/|www\.)\S+/gi, ' ').replace(tel ? tel[0] : /$^/, ' ')
      .replace(/^(?:(?:il|un|una|lo|la)\s+)?(?:ristorante|pizzeria|trattoria|osteria|sushi(?:\s?bar)?|bistrot|braceria|enoteca|paninoteca|gelateria)\s*/i, '')
      .split(/[,;]|\s+(?:a|ad|in|di|tel|telefono)\s+/i)[0].replace(/^["«']|["»']$/g, '').trim();
    const draftR = { title: (name ? name.charAt(0).toUpperCase() + name.slice(1) : 'Nuovo ristorante').slice(0, 80), cat: 'ristoranti', room: '', rist };
    return draftR;
  }
  // Auto: marca/modello, targa, km
  if (guessCat(t) === 'auto' && !isContact && !isSupplier) {
    const car = {};
    const tg = t.match(/\b([A-Z]{2})\s?(\d{3})\s?([A-Z]{2})\b/); if (tg) car.targa = `${tg[1]}${tg[2]}${tg[3]}`;
    const km = t.match(/(\d{1,3}(?:[.\s]?\d{3})+|\d+)\s?km\b/i); if (km) car.km = km[1].replace(/[.\s]/g, '');
    const name = title.replace(/^(?:(?:l'|la|una|un)\s*)?(?:auto|automobile|macchina|vettura)\s*/i, '').replace(tg ? tg[0] : /$^/, '').trim();
    const draftA = { title: name ? name.charAt(0).toUpperCase() + name.slice(1) : 'Nuova auto', cat: 'auto', room: '', notes: t };
    if (Object.keys(car).length) draftA.car = car;
    return draftA;
  }
  const draft = { title: title.slice(0, 80), cat: isSupplier ? 'fornitori' : isContact ? 'contatti' : guessCat(t), room: isContact || isSupplier ? '' : room, notes: t };
  if (Object.keys(contact).length) draft.contact = contact;
  if (Object.keys(lamp).length) draft.lamp = lamp;
  if (Object.keys(ctrl).length) draft.ctrl = ctrl;
  if (price) draft.price = `${price} €`;
  if (sup && !isContact && !knownRooms().some((r) => norm(r) === norm(sup))) draft.supplier = sup;
  return draft;
}

/* ---------- Modifiche guidate: modifica, elimina, duplica, promemoria ---------- */
const MONTHS = ['gennaio','febbraio','marzo','aprile','maggio','giugno','luglio','agosto','settembre','ottobre','novembre','dicembre'];
function isoOf(dt) { return new Date(dt.getTime() - dt.getTimezoneOffset() * 60000).toISOString().slice(0, 10); }
function parseDate(text) {
  const t = norm(text), now = new Date(); now.setHours(12, 0, 0, 0);
  let m;
  if ((m = t.match(/\b(\d{4})-(\d{2})-(\d{2})\b/))) return `${m[1]}-${m[2]}-${m[3]}`;
  if ((m = t.match(/\b(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2,4}))?\b/))) {
    let y = m[3] ? Number(m[3].length === 2 ? '20' + m[3] : m[3]) : now.getFullYear();
    const d = new Date(y, Number(m[2]) - 1, Number(m[1]), 12);
    if (!m[3] && d < now) d.setFullYear(y + 1);
    return isoOf(d);
  }
  if ((m = t.match(new RegExp(`\\b(\\d{1,2})\\s+(${MONTHS.join('|')})(?:\\s+(\\d{4}))?`)))) {
    const d = new Date(m[3] ? Number(m[3]) : now.getFullYear(), MONTHS.indexOf(m[2]), Number(m[1]), 12);
    if (!m[3] && d < now) d.setFullYear(d.getFullYear() + 1);
    return isoOf(d);
  }
  if (/\bdopodomani\b/.test(t)) { now.setDate(now.getDate() + 2); return isoOf(now); }
  if (/\bdomani\b/.test(t)) { now.setDate(now.getDate() + 1); return isoOf(now); }
  if ((m = t.match(/\btra\s+(\d+|un|una|due|tre|sei)\s+(giorn|settiman|mes|ann)/))) {
    const n = { un: 1, una: 1, due: 2, tre: 3, sei: 6 }[m[1]] || Number(m[1]);
    if (m[2] === 'giorn') now.setDate(now.getDate() + n);
    if (m[2] === 'settiman') now.setDate(now.getDate() + 7 * n);
    if (m[2] === 'mes') now.setMonth(now.getMonth() + n);
    if (m[2] === 'ann') now.setFullYear(now.getFullYear() + n);
    return isoOf(now);
  }
  return '';
}
// campi modificabili a voce: parola → percorso
const EDIT_FIELDS = [
  [/\btarga/, 'car.targa', 'Targa'], [/\bkm\b|chilometr/, 'car.km', 'Km'], [/\bbollo/, 'carDue.bollo', 'Scadenza bollo'],
  [/assicuraz/, 'carDue.assicurazione', 'Scadenza assicurazione'], [/tagliand/, 'carDue.tagliando', 'Prossimo tagliando'],
  [/\bolio/, 'car.olio', 'Olio motore'], [/\bgomme|pneumatic/, 'car.gomme', 'Misura gomme'], [/\btelaio|\bvin\b/, 'car.telaio', 'Telaio'],
  [/\bcucina\b/, 'rist.cucina', 'Tipo di cucina'], [/prezzo medio/, 'rist.prezzoMedio', 'Prezzo medio'], [/\bcitta\b|\bzona\b/, 'rist.citta', 'Città / zona'],
  [/esperienz|giudizio|recension/, 'rist.esperienza', 'Esperienza'], [/\bvot|valutazion|stelle/, 'rating', 'Valutazione'],
  [/\bstanz|\bposizion/, 'room', 'Stanza'], [/\bstat[oi]\b/, 'status', 'Stato'], [/\bfornitor|negozi/, 'supplier', 'Fornitore'],
  [/\bprezz|cost/, 'price', 'Prezzo'], [/\bmarc/, 'brand', 'Marca'], [/\bmodell/, 'model', 'Modello'],
  [/\bcodic|serial|matricol|\bs\.?n\b/, 'code', 'Codice / S.N.'], [/\bscadenz/, 'expiry', 'Scadenza'], [/\bnot[ae]\b/, 'notes', 'Note'],
  [/\b(titol|nome)\b/, 'title', 'Titolo'], [/\bcategori/, 'cat', 'Categoria'], [/\battacc/, 'lamp.attacco', 'Attacco'],
  [/\bpotenz|watt/, 'lamp.potenza', 'Potenza'], [/\bkelvin|temperatura colore/, 'lamp.kelvin', 'Temperatura colore'],
  [/\blampadin/, 'lamp.attuale', 'Lampadina installata'], [/\bsostitut|ricambio led/, 'lamp.sostituzione', 'Sostituzione LED'],
  [/\btelefon|numero|cell/, 'contact.telefono', 'Telefono'], [/\bemail|mail\b/, 'contact.email', 'Email'],
  [/\bindirizz/, 'contact.indirizzo', 'Indirizzo'], [/\brevision|manutenz|prossim/, 'maint.prossima', 'Prossima revisione'],
  [/\bapparecchi/, 'fixture.apparecchio', 'Apparecchio'], [/\bdata\b|install|acquist/, 'date', 'Data']
];
const STATUS_WORDS = [[/\bok\b|risolt|\bfatto\b|a posto|funzion|sistemat|riparat/, 'ok'], [/da fare/, 'da-fare'], [/in prova/, 'in-prova'], [/in corso/, 'in-corso'],
  [/da verificar|da controllar/, 'da-verificare'], [/da comprar|da acquistar/, 'da-comprare'], [/da render/, 'da-rendere'], [/guast|rott/, 'guasto'], [/dismess/, 'dismesso']];
function isDatePath(p) {
  const [g, k] = p.split('.');
  if (!k) return g === 'date' || g === 'expiry';
  const f = GROUPS[g] && GROUPS[g].fields.find((x) => x[0] === k);
  return !!(f && f[3] === 'date');
}
function pathGet(it, p) { return p.split('.').reduce((o, k) => (o ? o[k] : undefined), it); }
function toCampi(path, value) {
  const [a, b] = path.split('.');
  return b ? { [a]: { [b]: value } } : { [a]: value };
}
function bestMatches(phrase, n = 3) {
  // ordinamento per pertinenza (non alfabetico), con i filtri di stanza/tipo se presenti
  const pi = parseIntent(phrase);
  let pool = data.items;
  if (pi.room) pool = pool.filter((i) => i.room === pi.room);
  let res = search(phrase, n, pool);
  if (!res.length) res = smartSearch(phrase, n).items.slice(0, n);
  return res;
}
function findTarget(phrase, t) {
  ui.lastTargetPhrase = phrase;
  const lk = keyOf(phrase || '');
  const learned = lk && data.learn && data.learn.targets && data.learn.targets[lk];
  const lit = learned && data.items.find((i) => i.id === learned);
  if (lit) return { it: lit, alt: [] };
  const deictic = /\b(quest[aoie]|quell[aoie]|su[aoie]|lui|lei)\b/.test(norm(phrase || '')) || !tokensOf(phrase || '').length;
  if (deictic && ui.lastItems && ui.lastItems.length) {
    // "quello in cucina": tra le schede di prima scelgo quella della stanza o delle parole citate
    let pool = ui.lastItems.filter((i) => data.items.includes(i));
    const room = findRoom(phrase || '');
    if (room) { const r = pool.filter((i) => i.room === room || norm(i.title).includes(norm(room))); if (r.length) pool = r; }
    const rest = (phrase || '').replace(/\b(quest[aoie]|quell[aoie]|su[aoie]|lui|lei)\b/gi, ' ');
    if (pool.length > 1 && tokensOf(rest).length) { const sr = search(rest, 3, pool); if (sr.length) pool = [...sr, ...pool.filter((x) => !sr.includes(x))]; }
    if (pool.length) return { it: pool[0], alt: pool.slice(1, 3) };
  }
  if (deictic && !tokensOf(phrase || '').length) return null;
  const res = bestMatches(phrase || t, 3);
  if (!res.length) return null;
  // auto e ristoranti: le alternative restano nella stessa categoria
  const alt = OUT_CATS.includes(res[0].cat) ? res.slice(1).filter((i) => i.cat === res[0].cat) : res.slice(1, 3);
  return { it: res[0], alt };
}
const where = (it) => `«${it.title}»${it.room ? ' (' + it.room + ')' : ''}`;
function guidedReply(text) {
  const pend = pendingReply(text); if (pend) return pend;
  const teach = teachReply(text); if (teach) return teach;
  const t = norm(text).replace(/[?!]+$/, '').trim();
  // frasi come "lo stato del rilevatore cucina è funzionante" o "la piantana non funziona"
  if (!/^(cambia|modifica|imposta|aggiorna|metti|sposta|correggi|setta|segna|elimina|cancella|rimuovi|togli|aggiungi|registra|inserisci|crea|ricordami|promemoria|avvisami)\b/.test(t)
    && !/\b(un altr[oa]|un'altra|uguale)\b/.test(t)) { const fx = flexEdit(text); if (fx) return fx; }
  // ELIMINA
  if (/^(elimina|cancella|rimuovi|togli)\b|\b(puoi|vorrei|voglio|devi)\s+(eliminar|cancellar|rimuover)/.test(t)) {
    const phrase = t.replace(/^.*?\b(elimina|cancella|rimuovi|togli|eliminare|cancellare|rimuovere)(l[oaie])?\b/, '').replace(/\b(la scheda|scheda|dal db|dal registro|dal database)\b/g, ' ');
    const tg = findTarget(phrase, t);
    if (!tg) return { text: 'Non ho capito quale scheda eliminare. Citami il nome e la stanza.' };
    return { text: `Ho capito: vuoi eliminare la scheda ${where(tg.it)}.\nCosa succederà: la scheda viene cancellata e tolta dai collegamenti delle altre schede. Le foto e gli allegati restano nel repository GitHub.`,
      action: { tipo: 'elimina', id: tg.it.id }, alt: tg.alt };
  }
  // DUPLICA ("ho un altro … uguale in cucina")
  if (/\b(un altr[oa]|un'altra|un secondo|una seconda|uguale|identic|stesso modello|stessa)\b/.test(t) && /\b(aggiung|inseris|registr|ho|c'e|metti|crea|duplic|copia)/.test(t)) {
    const pi = parseIntent(text);
    const room = pi.room || findRoom(text);
    const phrase = t.replace(/\b(ho|c'e|un altr[oa]|un'altra|un secondo|una seconda|uguale|identic[oa]|stesso modello|stessa|anche|puoi|aggiungerl[oa]|aggiungi|aggiungere|inseriscil[oa]|al db|al database|al registro|nel db|crea|duplica|copia|in|nel|nella)\b/g, ' ')
      .replace(room ? new RegExp(norm(room), 'g') : /$^/, ' ');
    let res = search(phrase, 5).filter((i) => !room || i.room !== room);
    if (!res.length && ui.lastItems) res = ui.lastItems;
    if (!res.length) return { text: 'Non ho capito di quale oggetto vuoi una copia. Dimmi il nome (es. "rilevatore gas") e la stanza.' };
    const src = res[0];
    return { text: `Ho capito: hai un secondo ${src.title.toLowerCase()} uguale a quello ${src.room ? 'in ' + src.room : 'già registrato'}${room ? ', installato in ' + room : ''}.\nCosa succederà: creo una nuova scheda copiando marca, modello e dati tecnici, con stanza ${room || 'da indicare'}. Numero di serie, date, interventi e foto restano vuoti e lo stato sarà "Da verificare".`,
      action: { tipo: 'duplica', id: src.id, campi: { room: room || '' } }, alt: res.slice(1, 3) };
  }
  // PROMEMORIA
  if (/\b(ricordami|promemoria|avvisami|ricordarmi)\b/.test(t)) {
    const date = parseDate(text);
    if (!date) return { text: 'Per il promemoria mi serve una data: per esempio "ricordami di controllare il filtro il 15/01" oppure "tra 3 mesi".' };
    const what = text.replace(/^.*?\b(ricordami|promemoria|avvisami|ricordarmi)\b\s*(di|che|per)?\s*/i, '')
      .replace(/\b(il|entro il|per il)?\s*\d{1,2}[/.-]\d{1,2}([/.-]\d{2,4})?\b|\btra\s+\S+\s+\S+|\bdomani\b|\bdopodomani\b/gi, '').trim() || 'Promemoria';
    const tg = bestMatches(what, 1)[0];
    if (tg && tokensOf(what).some((w) => norm(tg.title).includes(w.slice(0, -1)))) {
      return { text: `Ho capito: promemoria sulla scheda ${where(tg)} per il ${fmtDate(date)}: "${what}".\nCosa succederà: imposto la prossima revisione al ${fmtDate(date)}; comparirà nella 🔔 e nelle email.`,
        action: { tipo: 'modifica', id: tg.id, campi: { maint: { prossima: date, note: what } } } };
    }
    return { text: `Ho capito: promemoria "${what}" per il ${fmtDate(date)}.\nCosa succederà: creo una nota con questa scadenza; comparirà nella 🔔 e nelle email.`,
      action: { tipo: 'nuova', scheda: { title: what.charAt(0).toUpperCase() + what.slice(1), cat: 'note', status: 'da-fare', maint: { prossima: date } } } };
  }
  // MODIFICA: "cambia/imposta <campo> di <oggetto> a/in <valore>" · "sposta <oggetto> in <stanza>"
  if (/^(cambia|modifica|imposta|aggiorna|metti|sposta|correggi|setta|segna)\b/.test(t)) {
    let path, label, value, phrase;
    let m;
    if ((m = t.match(/^sposta\s+(.+?)\s+(?:in|nel|nella|nello)\s+(.+)$/))) {
      path = 'room'; label = 'Stanza'; phrase = m[1];
      value = knownRooms().find((r) => norm(r) === m[2].trim()) || m[2].trim().replace(/^\w/, (c) => c.toUpperCase());
    } else if ((m = t.match(/^segna\s+(.+?)\s+come\s+(.+)$/))) {
      path = 'status'; label = 'Stato'; phrase = m[1]; value = m[2];
    } else if ((m = text.trim().match(/^\S+\s+(?:il |lo |la |l'|i |gli |le )?(.+?)\s+(?:(?:del|dello|della|dei|delle|di|al|alla|allo|per|su)\s+|(?:dell'|all'|sull')\s*)(.+?)\s+(?:a|in|con|come|=|:)\s+(.+)$/i))) {
      const f = EDIT_FIELDS.find(([re]) => re.test(norm(m[1])));
      if (f) { path = f[1]; label = f[2]; phrase = m[2]; value = m[3].trim(); }
    }
    if (!path) return flexEdit(text) || { text: 'Non ho capito cosa modificare. Prova così:\n• lo stato del rilevatore cucina è funzionante\n• cambia la stanza della vetrina in Salone\n• imposta il fornitore del rilevatore cucina a Coppola Vincenzo srl\n• sposta le luci di Natale in Salone\nSe mi dici solo il campo (es. "modifica stato"), ti chiedo io il resto.' };
    const tg = findTarget(phrase, t);
    if (!tg) return flexEdit(text) || { text: `Non ho trovato la scheda "${phrase}".` };
    return buildEdit(path, label, value, tg);
  }
  return null;
}

// Costruisce la proposta di modifica (con conferma) una volta noti campo, valore e scheda
function buildEdit(path, label, value, tg, note = '') {
  // stesso nome di campo, posto diverso a seconda della categoria
  if (tg.it.cat === 'auto' && path === 'maint.prossima') { path = 'carDue.revisione'; label = 'Prossima revisione'; }
  if (tg.it.cat === 'ristoranti') {
    const RM = { 'contact.indirizzo': ['rist.indirizzo', 'Indirizzo'], 'contact.telefono': ['rist.telefono', 'Telefono'], price: ['rist.prezzoMedio', 'Prezzo medio'] };
    if (RM[path]) [path, label] = RM[path];
  }
  value = String(value).trim().replace(/[.!]+$/, '');
  if (path === 'rating') { const n = parseInt(value, 10); if (!(n >= 1 && n <= 5)) return { text: 'La valutazione va da 1 a 5 stelle.' }; value = n; }
  if (path === 'car.km') value = value.replace(/[^\d]/g, '');
  if (path === 'status' && !statusOf(value)) {
    const sb = statusFrom(value);
    if (!sb) return askStatus(tg.it, value);
    value = sb.id;
  }
  if (isDatePath(path)) { const dt = parseDate(value); if (!dt) return { text: 'Non ho capito la data: usa per esempio 15/01/2027.' }; value = dt; }
  if (path === 'cat') { const c = CATS.find((x) => norm(x.label).includes(norm(value)) || x.id === norm(value)); if (!c) return { text: 'Categoria non riconosciuta.' }; value = c.id; }
  if (path === 'room') value = knownRooms().find((r) => norm(r) === norm(value)) || value.replace(/^\w/, (c) => c.toUpperCase());
  const old = pathGet(tg.it, path);
  const show = (v) => path === 'status' ? (statusOf(v) || {}).label || v : isDatePath(path) ? fmtDate(v) : path === 'cat' ? catOf(v).label : v;
  if (old != null && old !== '' && norm(String(old)) === norm(String(value))) return { text: `Nella scheda ${where(tg.it)} ${label} è già "${show(value)}": non c'è niente da cambiare.`, items: [tg.it] };
  return { text: `${note}Ho capito: nella scheda ${where(tg.it)} imposto ${label} = "${show(value)}"${old ? ` (adesso è "${show(old)}")` : ''}.\nCosa succederà: modifico solo questo campo.`,
    action: { tipo: 'modifica', id: tg.it.id, campi: toCampi(path, value) }, alt: tg.alt };
}

/* ---------- Comprensione libera delle modifiche ---------- */
const Q_START = /^(che|cosa|quale|quali|qual|come|dove|quando|perche|quanto|quanti|quante|chi|c'e|ci sono|mostra|dimmi|elenca|cerca)\b/;
const CMD_START = /^(cambia|modifica|imposta|aggiorna|metti|sposta|correggi|setta|segna|scrivi|elimina|cancella|rimuovi|togli|aggiungi|registra|inserisci|crea|salva|ricordami|promemoria|avvisami|duplica|copia|impara|dimentica|quando dico)\b/;
// Trova lo stato citato più a destra nella frase ("da verificare a funzionante" → ok)
function statusFrom(s) {
  const x = ' ' + norm(s).replace(/non funzion\w*|non va\b|si e rott\w*|e rott\w*/g, ' guasto ') + ' ';
  let best = null;
  STATUS_WORDS.forEach(([re, id]) => {
    const g = new RegExp(re.source, 'g'); let mm;
    while ((mm = g.exec(x))) { if (!best || mm.index > best.i) best = { i: mm.index, id }; if (!mm[0].length) g.lastIndex++; }
  });
  STATUSES.forEach((st) => { const i = x.lastIndexOf(' ' + norm(st.label) + ' '); if (i >= 0 && (!best || i > best.i)) best = { i, id: st.id }; });
  return best;
}
// il campo ha senso per questa scheda? (targa solo sulle auto, potenza su luci e ricambi…)
function fits(it, path) {
  const g = path.split('.')[0];
  if (!path.includes('.') || !GROUPS[g]) return true;
  return !GROUPS[g].showFor || GROUPS[g].showFor.includes(catBase(it.cat)) || Object.values(it[g] || {}).some(Boolean);
}
function askStatus(it, word) {
  ui.pending = { kind: 'value', path: 'status', label: 'Stato', id: it.id, word: word ? word.trim().toLowerCase() : '' };
  return { text: word ? `Non conosco lo stato "${word}" per ${where(it)}. Quale intendi? Me lo ricordo per la prossima volta.` : `Che stato metto su ${where(it)}?`,
    choices: STATUSES.map((x) => x.label), items: [it] };
}
const FIELD_STRIP = /\b(cambia|modifica|imposta|aggiorna|metti|correggi|setta|segna|scrivi|lo|il|la|le|gli|i|l|di|del|dello|della|dell|dei|delle|al|alla|allo|su|sul|sulla|per|ora|adesso|e|ed|diventat[oa]|tornat[oa]|risulta|come|da|a|in|con|valore|campo|che|mettilo|mettila|portalo|portala)\b/g;
function flexEdit(text) {
  const t = norm(text).replace(/[?!.]+$/, '').trim();
  if (/\?\s*$/.test(text) || Q_START.test(t)) return null;
  const verb = /^(cambia|modifica|imposta|aggiorna|metti|correggi|setta|segna|scrivi)\b/.test(t);
  const hasStato = /\bstat[oi]\b/.test(t);
  const statement = /\b(e|ora e|adesso e|e diventat[oa]|e tornat[oa]|risulta)\s+(ok|guast|rott|funzionant|a posto|risolt|dismess|in prova|in corso|da (fare|verificare|controllare|comprare|rendere))|\b(funziona|non funziona|non va piu|si e rott)/.test(t);
  if (!verb && !hasStato && !statement) return null;
  // 1) campo
  let path, label, fieldRe;
  if (hasStato || !verb) { path = 'status'; label = 'Stato'; fieldRe = /\bstat[oi]\b/g; }
  else {
    let best = null;
    EDIT_FIELDS.forEach(([re, p, l]) => { const mm = re.exec(t.replace(/^\S+\s+/, ' ')); if (mm && (!best || mm.index < best.i)) best = { i: mm.index, p, l, re }; });
    if (!best) return null;
    path = best.p; label = best.l; fieldRe = new RegExp(best.re.source + '\\w*', 'g');
  }
  // 2) valore e 3) scheda
  let value = '', phrase = t;
  if (path === 'status') {
    const sb = statusFrom(t);
    let unknown = '';
    if (sb) value = sb.id;
    else { const uw = t.match(/\b(?:e|a|come|in|diventat[oa])\s+([a-z']+(?:\s+[a-z']+)?)$/); if (uw && !/^(cucina|salone|studio|camera|bagno)/.test(uw[1])) unknown = uw[1]; }
    flexEdit.unknown = unknown;
    phrase = (unknown ? t.slice(0, t.lastIndexOf(unknown)) : t).replace(/non funzion\w*|non va\b|si e rott\w*|e rott\w*/g, ' ');
    STATUS_WORDS.forEach(([re]) => { phrase = phrase.replace(new RegExp(`[a-z]*(?:${re.source})[a-z]*`, 'g'), ' '); });
    STATUSES.forEach((st) => { phrase = phrase.replace(new RegExp(`\\b${norm(st.label)}\\b`, 'g'), ' '); });
    phrase = phrase.replace(/\bfunziona\w*|\bva\b|\bpiu\b/g, ' ');
  } else {
    const body = t.replace(/^\S+\s+/, '').replace(fieldRe, ' ');
    const mDa = body.match(/^(.*?)\s+da\s+.+?\s+a\s+(.+)$/);
    const parts = mDa ? [[mDa[1], mDa[2]]] : [...body.matchAll(/\s(?:a|in|con|come|=|:|e)\s/g)].map((mm) => [body.slice(0, mm.index), body.slice(mm.index + mm[0].length)]);
    const raw = text.trim();
    for (const [left, right] of parts) {
      const lp = left.replace(FIELD_STRIP, ' ').trim();
      if (findTarget(lp, t) || !lp) {
        phrase = lp;
        // il valore lo prendo dal testo originale (maiuscole, simboli) quando possibile
        const idx = norm(raw).lastIndexOf(right.trim());
        value = idx >= 0 ? raw.slice(idx, idx + right.trim().length) : right.trim();
        break;
      }
    }
    if (!value) phrase = body;
  }
  phrase = phrase.replace(fieldRe, ' ').replace(FIELD_STRIP, ' ').replace(/\s+/g, ' ').trim();
  let tg = findTarget(phrase, t);
  if (tg && !fits(tg.it, path)) {
    // il campo non c'entra con quella scheda (es. targa su un rilevatore): cerco tra le schede giuste
    const cand = data.items.filter((i) => fits(i, path) && (GROUPS[path.split('.')[0]] || {}).showFor);
    const sr = tokensOf(phrase).length ? search(phrase, 3, cand) : [];
    tg = sr.length ? { it: sr[0], alt: sr.slice(1) } : cand.length === 1 ? { it: cand[0], alt: [] } : null;
  }
  if (!tg) {
    ui.pending = { kind: 'target', path, label, value };
    return { text: `Ho capito che vuoi cambiare ${label.toLowerCase()}${value ? ` in "${path === 'status' ? (statusOf(value) || {}).label : value}"` : ''}, ma non so su quale scheda. Dimmi il nome (es. "rilevatore cucina").` };
  }
  if (!value) {
    if (path === 'status') return askStatus(tg.it, flexEdit.unknown);
    ui.pending = { kind: 'value', path, label, id: tg.it.id };
    return { text: `Che valore metto in ${label} per ${where(tg.it)}?${pathGet(tg.it, path) ? ` Adesso è "${pathGet(tg.it, path)}".` : ''}`, items: [tg.it] };
  }
  return buildEdit(path, label, value, tg);
}

/* ---------- Domande di completamento e apprendimento ---------- */
function learnStore() {
  data.learn = data.learn || {};
  data.learn.words = data.learn.words || {};
  data.learn.targets = data.learn.targets || {};
  return data.learn;
}
const reEsc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const keyOf = (s) => norm(s).replace(/[^a-z0-9' ]/g, ' ').replace(/\b(il|lo|la|i|gli|le|l'|un|una|uno|di|del|della|dello|dell'|in|nel|nella|quello|quella)\b/g, ' ').replace(/\s+/g, ' ').trim();
// Sostituisce le parole insegnate ("funzionante" → "OK") prima di interpretare la frase
function applyLearned(text) {
  const w = (data.learn && data.learn.words) || {};
  let out = text;
  Object.keys(w).sort((a, b) => b.length - a.length).forEach((k) => {
    out = out.replace(new RegExp(`(^|[^\\p{L}\\d])${reEsc(k)}(?=$|[^\\p{L}\\d])`, 'giu'), (m0, pre) => pre + w[k]);
  });
  return out;
}
function pendingReply(text) {
  const p = ui.pending;
  ui.pending = null;
  if (!p) return null;
  const t = norm(text).replace(/[?!.]+$/, '').trim();
  if (CMD_START.test(t) || Q_START.test(t) || /\?\s*$/.test(text) || t.split(/\s+/).length > 10) return null;
  if (p.kind === 'value') {
    const it = data.items.find((i) => i.id === p.id);
    if (!it) return null;
    let note = '';
    if (p.path === 'status') {
      const sb = statusFrom(text);
      if (!sb) return askStatus(it, text);
      if (p.word) { learnStore().words[p.word] = statusOf(sb.id).label; persist(); note = `Imparato: "${p.word}" = ${statusOf(sb.id).label}.\n`; }
      return buildEdit('status', 'Stato', sb.id, { it, alt: [] }, note);
    }
    // "no, sulla vetrina": la risposta è un'altra scheda, non il valore
    const nm = norm(text).replace(/^(no,?\s*)?(sulla|sul|sullo|su|la|il|lo|l')\s*/, '').trim();
    const other = nm.length > 3 && data.items.find((i) => i.id !== it.id && fits(i, p.path) && (norm(i.title) === nm || norm(i.title).startsWith(nm + ' ')));
    if (other && !/\d/.test(nm)) {
      ui.pending = { kind: 'value', path: p.path, label: p.label, id: other.id };
      return { text: `Ok, su ${where(other)}. Che valore metto in ${p.label}?${pathGet(other, p.path) ? ` Adesso è "${pathGet(other, p.path)}".` : ''}`, items: [other] };
    }
    return buildEdit(p.path, p.label, text, { it, alt: [] });
  }
  if (p.kind === 'target') {
    let tg = findTarget(text, t);
    if (tg && !fits(tg.it, p.path)) { const sr = search(text, 3, data.items.filter((i) => fits(i, p.path))); tg = sr.length ? { it: sr[0], alt: sr.slice(1) } : null; }
    if (!tg) { ui.pending = p; return { text: `Non trovo "${text}". Prova con un'altra parola del nome.` }; }
    if (!p.value) {
      if (p.path === 'status') return askStatus(tg.it);
      ui.pending = { kind: 'value', path: p.path, label: p.label, id: tg.it.id };
      return { text: `Che valore metto in ${p.label} per ${where(tg.it)}?`, items: [tg.it] };
    }
    return buildEdit(p.path, p.label, p.value, tg);
  }
  return null;
}
// "quando dico X intendo Y" · "X significa Y" · "dimentica X" · "cosa hai imparato"
function teachReply(text) {
  const raw = text.trim().replace(/[.!]+$/, '');
  const t = norm(raw);
  if (/^(cosa|che cosa) hai imparato|^cosa sai di me|^mostra (le )?parole/.test(t)) {
    const L = learnStore();
    const rows = [...Object.entries(L.words).map(([k, v]) => `• "${k}" → ${v}`),
      ...Object.entries(L.targets).map(([k, id]) => { const it = data.items.find((i) => i.id === id); return it ? `• "${k}" → scheda ${it.title}` : ''; })].filter(Boolean);
    return { text: rows.length ? `Ecco cosa ho imparato:\n${rows.join('\n')}\nPer togliere qualcosa: "dimenticaPAROLA" oppure da ⚙️ Impostazioni.`.replace('dimenticaPAROLA', 'dimentica <parola>') : 'Non ho ancora imparato niente. Insegnami così: "quando dico funzionante intendo OK".' };
  }
  let m;
  if ((m = raw.match(/^dimentica\s+["«“']?(.+?)["»”']?$/i))) {
    const k = m[1].toLowerCase().trim(), L = learnStore();
    const kk = keyOf(k);
    if (!(k in L.words) && !(kk in L.targets)) return { text: `Non avevo imparato "${m[1]}".` };
    return { text: `Ho capito: dimentico "${m[1]}".\nCosa succederà: tolgo la regola che ho imparato.`, action: { tipo: 'dimentica', parola: k } };
  }
  if ((Q_START.test(t) && !/^quando (dico|scrivo)\b/.test(t)) || /\?$/.test(raw)) return null;
  if ((m = raw.match(/^(?:impara(?:\s+che)?:?\s+|ricorda(?:ti)? che\s+|quando (?:dico|scrivo)\s+)?["«“']?(.+?)["»”']?\s+(?:vuol dire|significa|intendo|equivale a|sta per|=)\s+["«“']?(.+?)["»”']?$/i))
    && (/^(impara|ricorda|quando)/i.test(raw) || m[1].split(/\s+/).length <= 4)) {
    const k = m[1].toLowerCase().trim();
    let v = m[2].trim();
    const st = statusFrom(v);
    if (st && norm(v).split(/\s+/).length <= 3) v = statusOf(st.id).label;
    return { text: `Ho capito: quando scrivi "${k}" intendi "${v}".\nCosa succederà: lo ricordo su tutti i dispositivi (è salvato con i dati su GitHub).`, action: { tipo: 'impara', parola: k, valore: v } };
  }
  return null;
}

function localReply(text) {
  const g = guidedReply(text);
  if (g) return g;
  const t = norm(text);
  if (/^(aggiungi|registra|inserisci|crea|salva|nuova|nuovo|memorizza)\b|\b(puoi|vorrei|voglio)\s+(aggiunger|inserir|registrar|salvar)/.test(t)) {
    const draft = parseDraft(text.replace(/^.*?\b(puoi|vorrei|voglio)\s+(aggiunger\w*|inserir\w*|registrar\w*|salvar\w*)\s*/i, 'aggiungi '));
    return { text: `Ho capito: creo una nuova scheda «${draft.title}» in ${catOf(draft.cat).label}${draft.room ? ' (' + draft.room + ')' : ''}.\nCosa succederà: la scheda viene aggiunta con i dati qui sotto; puoi anche aprirla per completarla.`, action: { tipo: 'nuova', scheda: draft } };
  }
  if (/(intervento|ho (cambiato|sostituito|riparato|pulito|installato|montato|messo|tolto|aggiustato|controllato|verificato|fatto (il|la|lo|l'|i|le|gli))|oggi ho|ieri ho|cambiat[ao] |sostituit[ao] |siamo stati|sono stat[oa]|abbiamo (mangiato|cenato|pranzato))/.test(t)) {
    let res = smartSearch(text, 3).items.slice(0, 3);
    const visit = /siamo stati|sono stat[oa]|abbiamo (mangiato|cenato|pranzato)|\bcena\b|\bpranzo\b/.test(t);
    if (visit) { const r2 = search(t.replace(/\b(siamo|sono|stat[oiae]|abbiamo|mangiato|cenato|pranzato|cena|pranzo|da|al|alla|ieri|oggi|sera)\b/g, ' '), 3, data.items.filter((i) => i.cat === 'ristoranti')); if (r2.length) res = r2; }
    else if (/tagliand|\bbollo\b|\bgomme\b|\bolio\b|\bauto\b|macchina|revision.*auto|\bkm\b/.test(t)) {
      const cars = data.items.filter((i) => i.cat === 'auto');
      const r2 = search(text, 3, cars);
      if (r2.length) res = r2; else if (cars.length) res = cars.slice(0, 3);
    }
    if (!res.length) return { text: 'Non ho capito a quale scheda si riferisce. Prova a citare il nome (luce, apparecchio, auto o ristorante).' };
    const pd = parseDate(text.replace(/\d[\d.,\s]*\s?(?:km|€|euro)\b/gi, ' '));
    let date = /\bieri\b/.test(t) ? new Date(Date.now() - 864e5).toISOString().slice(0, 10) : today();
    if (pd && !/\bieri\b/.test(t)) {
      const back = `${Number(pd.slice(0, 4)) - 1}${pd.slice(4)}`;   // "il 12/03" senza anno = il passato più vicino
      date = pd <= today() ? pd : back <= today() && !/\btra\b/.test(t) ? back : today();
    }
    const kmM = text.match(/(\d{1,3}(?:[.\s]\d{3})+|\d{4,7})\s?km\b/i) || text.match(/\ba\s+(\d{1,3}(?:[.\s]\d{3})+|\d{4,7})\b/i);
    const costM = text.match(/(\d+(?:[.,]\d{1,2})?)\s?(?:€|euro)/i);
    const km = kmM ? kmM[1].replace(/[.\s]/g, '') : '', costo = costM ? `${costM[1]} €` : '';
    const isR = res[0].cat === 'ristoranti';
    // chi l'ha fatto: "fatto da Coppola", "è venuto l'elettricista Rossi"… cerca il nome tra fornitori e contatti
    const who = isR ? null : data.items.filter((i) => (i.cat === 'fornitori' || i.cat === 'contatti')).find((p) => {
      const words = tokensOf(p.title).filter((w) => w.length >= 4 && !/^(srl|spa|snc|sas|vincenzo|giuseppe|antonio|mario)$/.test(w));
      return words.length && words.some((w) => new RegExp(`\\b${w}`).test(t));
    });
    if (who) res = res.filter((r) => r.id !== who.id).concat([]);
    const extra = [km ? `${Number(km).toLocaleString('it-IT')} km` : '', costo ? (isR ? 'spesa ' : 'costo ') + costo : ''].filter(Boolean).join(', ');
    if (!res.length) return { text: 'Non ho capito su quale oggetto è stato fatto l\'intervento.' };
    return { text: `Ho capito: registro ${isR ? 'una visita al ristorante' : 'un intervento sulla scheda'} ${where(res[0])} con data ${fmtDate(date)}${extra ? ' (' + extra + ')' : ''}${who ? `, fatto da ${who.title}` : ''}.\nCosa succederà: viene aggiunto ${isR ? 'alle visite ed esperienze' : 'allo storico'}${who ? ` e compare anche nella scheda di ${who.title}` : ''}${km ? '; se i km sono più alti di quelli registrati, aggiorno anche i km dell\'auto' : ''}.`,
      action: { tipo: 'intervento', id: res[0].id, testo: text.trim(), data: date, km, costo, by: who ? who.id : '' }, alt: res.slice(1) };
  }
  const deictic = /\b(quest[aoie]|quell[aoie]|su[aoie]|stess[ao]|lei|lui|ce l'?ha)\b/.test(t) || /^(e|ed|ma|invece)\b/.test(t);
  const clarify = /\b(intendi|significa|vuol dire|perche|cioe|spiega)/.test(t);
  const fieldHint = FIELD_HINTS.some(([re]) => re.test(t));
  const pi = parseIntent(text);
  const contextual = deictic || clarify || (!pi.room && !pi.rest && (fieldHint || !pi.kinds.length));
  if (ui.lastItems && ui.lastItems.length && contextual) {
    const res = ui.lastItems.slice(0, 3);
    return { text: res.length === 1 ? `Su ${res[0].title}${res[0].room ? ' (' + res[0].room + ')' : ''}:` : 'Sulle schede di prima:', items: res, query: text };
  }
  const r = smartSearch(text, 5);
  const res = r.items;
  if (!res.length) {
    const where = r.intent.room ? ` in ${r.intent.room}` : '';
    const what = r.intent.kinds.map((k) => k[2]).join(', ');
    return { text: what ? `Non risultano ${what}${where} nel registro.` : 'Non ho trovato schede corrispondenti. Prova con altre parole (stanza, modello, codice, join…) oppure scrivi "aggiungi …" per crearne una.' };
  }
  if (r.list) {
    const what = r.intent.kinds.map((k) => k[2]).join(', ') || 'schede';
    const where = r.intent.room ? ` in ${r.intent.room}` : '';
    const names = res.map((i) => i.title + (r.intent.room ? '' : ` (${i.room || 'senza stanza'})`));
    return { text: `${what.charAt(0).toUpperCase() + what.slice(1)}${where}: ${res.length}.\n• ${names.join('\n• ')}`, items: res, query: text, compact: true };
  }
  return { text: res.length === 1 ? 'Ho trovato questa scheda:' : `Ho trovato ${res.length} schede:`, items: res, query: text };
}

/* ---------- AI offline (WebLLM) ---------- */
async function gpuInfo() {
  if (!('gpu' in navigator)) return { ok: false, why: 'Questo browser non supporta WebGPU. Usa Chrome aggiornato (Android 12+ o PC).' };
  try {
    const a = await navigator.gpu.requestAdapter();
    if (!a) return { ok: false, why: 'WebGPU presente ma nessuna GPU disponibile.' };
    return { ok: true, f16: a.features.has('shader-f16'), maxBuf: a.limits.maxBufferSize || 0, info: (a.info && (a.info.vendor + ' ' + (a.info.architecture || ''))) || '' };
  } catch (e) { return { ok: false, why: e.message }; }
}
async function loadAI(modelId) {
  if (ai.loading) return;
  const g = await gpuInfo();
  if (!g.ok) { toast(g.why); return; }
  const heavy = !/0\.5B/.test(modelId);
  // Limite di 1 GB: il modello 1.5B si attiva solo se la GPU dichiara almeno 1 GB per buffer
  if (heavy && (!g.maxBuf || g.maxBuf < 1024 * 1024 * 1024)) {
    toast('Questa GPU dichiara meno di 1 GB: uso il modello leggero 0.5B.');
    modelId = 'Qwen2.5-0.5B-Instruct';
  }
  if (!confirm('L\'AI usa la scheda grafica al massimo: durante il caricamento e le risposte il dispositivo può rallentare molto. Chiudi le altre schede pesanti. Avviare?')) return;
  const full = `${modelId}-${g.f16 ? 'q4f16_1' : 'q4f32_1'}-MLC`;
  ai.loading = true; ai.progress = 'Avvio…'; renderAssistant();
  try {
    const webllm = await import('https://esm.run/@mlc-ai/web-llm');
    ai.engine = await webllm.CreateMLCEngine(full, {
      initProgressCallback: (r) => { ai.progress = r.text || `${Math.round((r.progress || 0) * 100)}%`; const el = $('#aiProg'); if (el) el.textContent = ai.progress; }
    });
    ai.model = full;
    cfg.ai = { model: modelId }; safeSet(LS_CFG, cfg);
    toast('AI offline pronta');
  } catch (e) {
    ai.engine = null;
    toast('Caricamento AI non riuscito: ' + e.message);
  }
  ai.loading = false; renderAssistant();
}
function compactItem(it) {
  const kv = (o) => Object.entries(o || {}).map(([k, v]) => `${k}=${v}`).join('; ');
  const logs = (it.log || []).slice(-3).map((l) => `${l.date}: ${l.text}`).join(' / ');
  return `[id=${it.id}] ${it.title} | stanza=${it.room || '-'} | categoria=${it.cat} | stato=${it.status}` +
    (it.brand || it.model ? ` | ${[it.brand, it.model].filter(Boolean).join(' ')}` : '') +
    (it.code ? ` | codice=${it.code}` : '') + (it.supplier ? ` | fornitore=${it.supplier}` : '') + (it.price ? ` | prezzo=${it.price}` : '') +
    (it.expiry ? ` | scadenza=${it.expiry}` : '') +
    Object.entries(GROUPS).map(([g, def]) => it[g] ? ` | ${def.title.toLowerCase()}: ${kv(it[g])}` : '').join('') +
    (linksOf(it).length ? ` | link: ${linksOf(it).map((l) => `${l.label} ${l.url}`).join('; ')}` : '') +
    ((it.steps || []).length ? ` | passaggi: ${it.steps.map((x, n) => `${n + 1}) ${x}`).join(' ')}` : '') +
    ((it.specs || []).length ? ` | specifiche: ${it.specs.map((s) => `${s.k}=${s.v}`).join('; ')}` : '') +
    (it.notes ? ` | note: ${it.notes.replace(/\s+/g, ' ').slice(0, 160)}` : '') + (logs ? ` | interventi: ${logs}` : '');
}
function systemPrompt(ctxItems) {
  return `Sei l'assistente del registro di casa di Gerry. Rispondi in italiano, in modo breve e preciso.
Usa SOLO le informazioni delle SCHEDE qui sotto. Se l'informazione non c'è, dillo chiaramente e non inventare.
Cita sempre il titolo e la stanza della scheda da cui prendi il dato.
Stanze esistenti: ${knownRooms().join(', ')}.
Categorie valide: ${CATS.map((c) => c.id).join(', ')}.

Se l'utente chiede di AGGIUNGERE, REGISTRARE o MODIFICARE qualcosa, scrivi una frase di conferma e poi UNA azione in questo formato esatto:
<azione>{"tipo":"nuova","scheda":{"title":"...","cat":"...","room":"...","brand":"...","model":"...","notes":"...","fixture":{"apparecchio":"..."},"lamp":{"attuale":"...","attacco":"...","potenza":"...","kelvin":"...","fornitore":"...","prezzo":"..."},"dimmer":{"modulo":"..."},"ctrl":{"nomeCrestron":"...","joinAp2":"..."},"maint":{"prossima":"AAAA-MM-GG","frequenza":"..."},"contact":{"telefono":"...","email":"...","fornisce":"es. elettricista","indirizzo":"..."}}}</azione>
<azione>{"tipo":"intervento","id":"ID_SCHEDA","testo":"cosa è stato fatto","data":"AAAA-MM-GG"}</azione>
<azione>{"tipo":"modifica","id":"ID_SCHEDA","campi":{"room":"...","lamp":{"attacco":"..."}}}</azione>
<azione>{"tipo":"elimina","id":"ID_SCHEDA"}</azione>
<azione>{"tipo":"duplica","id":"ID_SCHEDA","campi":{"room":"..."}}</azione>
Prima dell'azione spiega in una frase cosa hai capito e cosa succederà.
Includi solo i campi che conosci. Oggi è ${today()}. Non dire che hai salvato: l'utente conferma con un pulsante.

SCHEDE PERTINENTI:
${ctxItems.map(compactItem).join('\n') || '(nessuna)'}`;
}
function parseAction(text) {
  const m = text.match(/<azione>\s*([\s\S]*?)\s*<\/azione>/i) || text.match(/```json\s*([\s\S]*?)```/i);
  if (!m) return null;
  try { return JSON.parse(m[1]); } catch { return null; }
}
async function aiReply(text, bubble) {
  const sr = smartSearch(text, 5);
  const ctx = sr.items.slice(0, sr.list ? 12 : 5);
  if (/\b(quest[aoie]|quell[aoie]|su[aoie])\b/.test(norm(text)) && ui.lastItems) ui.lastItems.slice(0, 3).reverse().forEach((it) => { if (!ctx.includes(it)) ctx.unshift(it); });
  // includi anche le schede citate nei messaggi precedenti
  (ui.chat || []).slice(-4).forEach((m) => (m.items || []).forEach((it) => { if (!ctx.includes(it) && ctx.length < 6) ctx.push(it); }));
  const history = (ui.chat || []).slice(-5, -1).filter((m) => m.text).map((m) => ({ role: m.role === 'user' ? 'user' : 'assistant', content: m.raw || m.text }));
  const messages = [{ role: 'system', content: systemPrompt(ctx) }, ...history, { role: 'user', content: text }];
  let out = '';
  const stream = await ai.engine.chat.completions.create({ messages, stream: true, temperature: 0.2, max_tokens: 350 });
  for await (const chunk of stream) {
    out += chunk.choices[0]?.delta?.content || '';
    if (bubble) bubble.textContent = out.replace(/<azione>[\s\S]*?(<\/azione>|$)/gi, '').trim();
  }
  const action = parseAction(out);
  return { text: out.replace(/<azione>[\s\S]*?<\/azione>/gi, '').replace(/```json[\s\S]*?```/gi, '').trim(), raw: out, action, items: ctx.slice(0, 3) };
}

/* ---------- Applicazione azioni ---------- */
const TOP_FIELDS = ['title', 'cat', 'room', 'brand', 'model', 'code', 'status', 'date', 'expiry', 'supplier', 'price', 'link', 'notes'];
function sanitize(obj) {
  const out = {};
  TOP_FIELDS.forEach((k) => { if (obj[k] != null && obj[k] !== '') out[k] = String(obj[k]).slice(0, 2000); });
  if (out.cat && !CATS.some((c) => c.id === out.cat)) out.cat = guessCat(`${out.title} ${out.notes || ''}`);
  if (out.status && !statusOf(out.status)) delete out.status;
  const rt = parseInt(obj.rating, 10); if (rt >= 1 && rt <= 5) out.rating = rt;
  Object.entries(GROUPS).forEach(([g, def]) => {
    if (obj[g] && typeof obj[g] === 'object') {
      const o = {};
      def.fields.forEach(([k]) => { if (obj[g][k]) o[k] = String(obj[g][k]).slice(0, 500); });
      if (Object.keys(o).length) out[g] = o;
    }
  });
  return out;
}
function applyAction(a) {
  const now = new Date().toISOString();
  if (a.tipo === 'impara') { learnStore().words[a.parola] = a.valore; persist(); return { learned: true, text: `✔ Imparato: "${a.parola}" = ${a.valore}.` }; }
  if (a.tipo === 'dimentica') {
    const L = learnStore(); delete L.words[a.parola]; delete L.targets[keyOf(a.parola)]; persist();
    return { learned: true, text: `✔ Dimenticato "${a.parola}".` };
  }
  if (a.tipo === 'nuova') {
    const s = sanitize(a.scheda || {});
    const it = { id: uid(), cat: 'note', title: 'Nuova scheda', house: ui.house !== 'tutte' ? ui.house : data.houses[0], status: 'ok', specs: [], log: [], tags: [], photos: [], ...s, updated: now };
    data.items.push(it); persist(); return it;
  }
  const it = data.items.find((i) => i.id === a.id);
  if (!it) { toast('Scheda non trovata'); return null; }
  if (a.tipo === 'elimina') {
    data.items = data.items.filter((i) => i.id !== it.id);
    markDeleted(it.id);
    data.items.forEach((i) => { if (i.rel) i.rel = i.rel.filter((x) => x !== it.id); });
    persist(); return { ...it, deleted: true };
  }
  if (a.tipo === 'duplica') {
    const c = JSON.parse(JSON.stringify(it));
    Object.assign(c, { id: uid(), code: '', date: '', expiry: '', log: [], photos: [], files: [], status: 'da-verificare', updated: now,
      notes: `Stesso modello di ${it.title}${it.room ? ' (' + it.room + ')' : ''}: verificare numero di serie e date.` + (it.notes ? '\n' + it.notes : '') });
    delete c.maint; delete c.rel;
    const room = (a.campi && a.campi.room) || '';
    c.room = room; if (room && !c.title.toLowerCase().includes(room.toLowerCase())) c.title = `${it.title} (${room.toLowerCase()})`;
    c.rel = [it.id];
    data.items.push(c); persist(); return c;
  }
  if (a.tipo === 'intervento') {
    const e = { date: /^\d{4}-\d{2}-\d{2}$/.test(a.data || '') ? a.data : today(), text: String(a.testo || '').slice(0, 1000) };
    if (a.km) e.km = String(a.km).replace(/[^\d]/g, '');
    if (a.costo) e.cost = String(a.costo).slice(0, 30);
    if (a.by) e.by = String(a.by).slice(0, 80);
    (it.log = it.log || []).push(e);
    if (e.km) bumpKm(it, e.km, e.date);
    if (it.cat === 'ristoranti' && (!it.rist || !it.rist.ultimaVisita || it.rist.ultimaVisita < e.date)) it.rist = { ...(it.rist || {}), ultimaVisita: e.date };
  } else if (a.tipo === 'modifica') {
    const s = sanitize(a.campi || {});
    Object.keys(GROUPS).forEach((g) => { if (s[g]) { it[g] = { ...(it[g] || {}), ...s[g] }; delete s[g]; } });
    Object.assign(it, s);
  }
  it.updated = now; persist(); return it;
}
function actionPreview(a) {
  if (a.tipo === 'impara') return `<b>🧠 Nuova regola</b>${kvHtml([['Quando scrivi', a.parola], ['Intendi', a.valore]])}`;
  if (a.tipo === 'dimentica') return `<b>🧠 Tolgo la regola</b>${kvHtml([['Parola', a.parola]])}`;
  if (a.tipo === 'nuova') {
    const s = sanitize(a.scheda || {});
    const rows = [['Titolo', s.title], ['Categoria', s.cat && catOf(s.cat).label], ['Stanza', s.room], ['Marca/modello', [s.brand, s.model].filter(Boolean).join(' ')],
      ['Fornitore', s.supplier], ['Prezzo', s.price],
      ...Object.keys(GROUPS).flatMap((g) => Object.entries(s[g] || {}).map(([k, v]) => [fieldLabel(g, k), v]))].filter((r) => r[1]);
    return `<b>➕ Nuova scheda</b>${kvHtml(rows)}`;
  }
  const it = data.items.find((i) => i.id === a.id);
  const name = it ? `${esc(it.title)}${it.room ? ' · ' + esc(it.room) : ''}` : esc(a.id);
  if (a.tipo === 'elimina') return `<b>🗑 Elimina ${name}</b>`;
  if (a.tipo === 'duplica') return `<b>⧉ Copia di ${name}</b>${kvHtml([['Nuova stanza', (a.campi && a.campi.room) || '—']])}`;
  if (a.tipo === 'intervento') return `<b>${it && it.cat === 'ristoranti' ? '🍴 Visita a' : '🛠 Intervento su'} ${name}</b>${kvHtml([['Data', fmtDate(a.data || today())], ['Km', a.km ? Number(a.km).toLocaleString('it-IT') : ''], ['Costo', a.costo], ['Fatto da', a.by ? byName(a.by) : ''], ['Testo', a.testo]].filter((r) => r[1]))}`;
  const s = sanitize(a.campi || {});
  const TOPL = { rating: 'Valutazione', title: 'Titolo', cat: 'Categoria', room: 'Stanza', brand: 'Marca', model: 'Modello', code: 'Codice / S.N.', status: 'Stato', date: 'Data', expiry: 'Scadenza', supplier: 'Fornitore', price: 'Prezzo', notes: 'Note' };
  const fmt = (k, v) => k === 'status' ? (statusOf(v) || {}).label || v : k === 'cat' ? catOf(v).label : /^\d{4}-\d{2}-\d{2}$/.test(v) ? fmtDate(v) : v;
  const rows = Object.entries(s).flatMap(([k, v]) => typeof v === 'object'
    ? Object.entries(v).map(([kk, vv]) => [fieldLabel(k, kk), fmt(kk, vv)]) : [[TOPL[k] || k, fmt(k, v)]]);
  return `<b>✏️ Modifica ${name}</b>${kvHtml(rows)}`;
}

/* ---------- Interfaccia ---------- */
function msgHtml(m, i) {
  if (m.role === 'user') return `<div class="msg user">${esc(m.text)}</div>`;
  let h = `<div class="msg bot"><div class="mtext">${esc(m.text)}</div>`;
  (m.items || []).forEach((it) => {
    const f = m.query ? relevantFields(m.query, it) : [];
    h += `<div class="mcard" data-open="${esc(it.id)}"><div class="t">${catOf(it.cat).icon} ${esc(it.title)}${it.room ? ` <span class="hint">· ${esc(it.room)}</span>` : ''}</div>${f.length ? kvHtml(f) : ''}</div>`;
  });
  if (m.action && !m.done) {
    h += `<div class="maction">${actionPreview(m.action)}<div class="actions">
      <button class="btn primary small" data-apply="${i}">✔ Conferma</button>
      ${m.action.tipo === 'nuova' ? `<button class="btn small" data-editdraft="${i}">✏️ Apri e completa</button>` : ''}
      <button class="btn small" data-cancel="${i}">Annulla</button></div>
      ${(m.alt || []).length ? `<div class="hint" style="margin-top:6px">Oppure su: ${m.alt.map((a) => `<button class="chip" data-alt="${i}" data-altid="${esc(a.id)}">${esc(a.title)}${a.room ? ' · ' + esc(a.room) : ''}</button>`).join(' ')}</div>` : ''}
    </div>`;
  }
  if ((m.choices || []).length && !m.done && i === ui.chat.length - 1) h += `<div class="chips">${m.choices.map((c) => `<button class="chip" data-ex="${esc(c)}">${esc(c)}</button>`).join('')}</div>`;
  if (m.done) h += `<div class="hint">${esc(m.done)}</div>`;
  return h + '</div>';
}
function renderAssistant() {
  if (!location.hash.startsWith('#/ai')) return;
  ui.chat = ui.chat || [];
  $('#pageTitle').textContent = '🤖 Assistente';
  const engineLabel = ai.engine ? `AI offline · ${esc(ai.model)}` : 'Ricerca locale';
  const sel = (cfg.ai && cfg.ai.model) || AI_MODELS[0].id;
  $('#app').innerHTML = `
    <div class="panel aibar">
      <div><b>Motore:</b> ${engineLabel} ${ai.engine ? '<button class="btn small" id="aiOff">⏏ Spegni AI</button>' : ''}</div>
      ${ai.engine ? '' : ai.loading
        ? `<div class="hint">Download e avvio del modello (solo la prima volta)… <span id="aiProg">${esc(ai.progress)}</span></div>`
        : `<details><summary class="hint">Attiva l'AI offline (risposte in linguaggio naturale)</summary>
            <p class="hint">Il modello gira nel browser, sul dispositivo: i dati non escono dal telefono. Si scarica una volta e poi funziona anche senza rete. Serve Chrome con WebGPU. Con Wi-Fi è meglio.</p>
            <select id="aiModel">${AI_MODELS.map((m) => `<option value="${m.id}" ${m.id === sel ? 'selected' : ''}>${esc(m.label)}</option>`).join('')}</select>
            <div class="actions"><button class="btn primary small" id="aiLoad">⬇️ Scarica e attiva</button></div>
          </details>`}
    </div>
    <div class="chat" id="chat">${ui.chat.length ? ui.chat.map(msgHtml).join('') : `
      <div class="msg bot"><div class="mtext">Ciao! Chiedimi qualcosa sulla casa oppure dimmi cosa registrare. Esempi:</div>
        <div class="chips">${['Che attacco ha la piantana dello studio?', 'Join AP2 delle luci in camera', 'Cosa c\'è da fare?', 'Aggiungi lampadina E27 10W 2700K nel corridoio', 'Ho sostituito la lampada della vetrina'].map((s) => `<button class="chip" data-ex="${esc(s)}">${esc(s)}</button>`).join('')}</div></div>`}
    </div>
    <form id="chatForm" class="chatbar">
      <input id="chatIn" autocomplete="off" placeholder="Chiedi o registra qualcosa…" ${ai.busy ? 'disabled' : ''}>
      <button class="btn primary" type="submit" ${ai.busy ? 'disabled' : ''}>➤</button>
    </form>`;
  const chat = $('#chat'); chat.scrollTop = chat.scrollHeight;
  window.scrollTo(0, document.body.scrollHeight);
  const load = $('#aiLoad'); if (load) load.onclick = () => loadAI($('#aiModel').value);
  const off = $('#aiOff'); if (off) off.onclick = async () => { try { await ai.engine.unload(); } catch { /* ignora */ } ai.engine = null; ai.model = null; toast('AI spenta: torno alla ricerca locale'); renderAssistant(); };
  $('#chatForm').onsubmit = (e) => { e.preventDefault(); const v = $('#chatIn').value.trim(); if (v) sendChat(v); };
  $('#app').querySelectorAll('[data-ex]').forEach((b) => b.onclick = () => sendChat(b.dataset.ex));
  $('#app').querySelectorAll('[data-open]').forEach((b) => b.onclick = () => go(`/item/${b.dataset.open}`));
  $('#app').querySelectorAll('[data-apply]').forEach((b) => b.onclick = () => {
    const m = ui.chat[b.dataset.apply]; const it = applyAction(m.action);
    if (it && it.learned) { m.done = it.text; renderAssistant(); return; }
    if (it) {
      m.done = it.deleted ? `✔ Scheda "${it.title}" eliminata.` : ['nuova', 'duplica'].includes(m.action.tipo) ? `✔ Scheda "${it.title}" creata.` : `✔ Salvato su "${it.title}".`;
      m.items = it.deleted ? [] : [it]; m.query = ''; if (!it.deleted) ui.lastItems = [it];
    }
    renderAssistant();
  });
  $('#app').querySelectorAll('[data-editdraft]').forEach((b) => b.onclick = () => {
    const m = ui.chat[b.dataset.editdraft]; ui.draft = sanitize(m.action.scheda || {}); m.done = 'Aperta nel modulo di modifica.'; go('/new');
  });
  $('#app').querySelectorAll('[data-cancel]').forEach((b) => b.onclick = () => { ui.chat[b.dataset.cancel].done = 'Annullato.'; renderAssistant(); });
  $('#app').querySelectorAll('[data-alt]').forEach((b) => b.onclick = () => {
    const m = ui.chat[b.dataset.alt]; const alt = data.items.find((i) => i.id === b.dataset.altid);
    m.action.id = alt.id; m.alt = [];
    const what = { modifica: 'Applico la modifica', elimina: 'Elimino', duplica: 'Copio', intervento: alt.cat === 'ristoranti' ? 'Registro la visita' : 'Registro l\'intervento' }[m.action.tipo] || 'Uso';
    m.text = `${what} su ${where(alt)}?`;
    // la prossima volta la stessa parola indicherà questa scheda
    // se scegli due volte la stessa scheda per la stessa parola, la imparo
    const k = keyOf(m.phrase || '');
    if (k && k.length > 2 && !/\b(quest|quell)/.test(k)) {
      ui.votes = ui.votes || {};
      if (ui.votes[k] === alt.id) { learnStore().targets[k] = alt.id; persist(); m.text += `\n🧠 Imparato: "${k}" = ${alt.title}.`; }
      else { ui.votes[k] = alt.id; m.text += `\n(Se la scegli ancora per "${k}", me lo ricordo.)`; }
    }
    renderAssistant();
  });
  const inp = $('#chatIn'); if (inp && !ai.busy) inp.focus({ preventScroll: true });
}
async function sendChat(text) {
  ui.chat = ui.chat || [];
  const remember = () => { const last = ui.chat[ui.chat.length - 1]; if (last && last.items && last.items.length) ui.lastItems = last.items; };
  ui.chat.push({ role: 'user', text });
  const said = text;
  text = applyLearned(text);
  ui.lastTargetPhrase = '';
  const guided = guidedReply(text);
  if (!ai.engine || guided) {
    const reply = { role: 'bot', ...(guided || localReply(text)) };
    if (reply.action && ui.lastTargetPhrase) reply.phrase = ui.lastTargetPhrase;
    if (said !== text && !reply.text.startsWith('Ho capito: quando')) reply.text = `(ho letto: "${text}")\n` + reply.text;
    ui.chat.push(reply); remember(); renderAssistant(); return;
  }
  ai.busy = true;
  const m = { role: 'bot', text: '…' };
  ui.chat.push(m); renderAssistant();
  const bubbles = $('#chat').querySelectorAll('.msg.bot .mtext');
  try {
    Object.assign(m, await aiReply(text, bubbles[bubbles.length - 1]));
    if (!m.text && !m.action) m.text = '(nessuna risposta)';
  } catch (e) {
    const lost = /disposed|no longer exists|device (was )?lost|GPUDevice|external Instance/i.test(e.message || '');
    if (lost) { try { await ai.engine.unload(); } catch { /* già perso */ } ai.engine = null; ai.model = null; }
    const loc = localReply(text);
    Object.assign(m, loc, { text: (lost
      ? '⚠️ La scheda grafica ha interrotto l\'AI, che ho spento. Puoi riattivarla dall\'alto. Intanto ecco la ricerca locale:\n'
      : `AI non disponibile (${e.message}). Ricerca locale:\n`) + loc.text });
  }
  ai.busy = false; remember(); renderAssistant();
}
// Ricarica automatica del modello se era già stato attivato (usa la cache del browser)
function maybeAutoloadAI() { /* disattivato: il modello si avvia solo su richiesta esplicita */ }
