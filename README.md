# Casa – Registro

Web app (PWA) per tenere in ordine le informazioni di casa: elettrodomestici e targhette, impianti, schemi di collegamento, ricambi e acquisti, interventi, fornitori con valutazione, lampadine, strumenti e scadenze.

- È solo HTML, CSS e JavaScript, senza build e senza dipendenze.
- Funziona offline e si installa sul telefono come app.
- I dati restano sul dispositivo (localStorage) e, se vuoi, si sincronizzano con un file JSON in un **repository GitHub privato**.
- Gestisce più case (es. Latina e Napoli).

## Struttura

```
index.html            pagina principale
styles.css            stile (tema chiaro e scuro automatico)
app.js                logica: lista, ricerca, dettaglio, modifica, scadenze, sync GitHub
manifest.webmanifest  installazione come app
sw.js                 cache offline
data/seed.json        dati iniziali (caricati solo al primo avvio)
icons/                icone 192/512
.nojekyll             disattiva Jekyll su GitHub Pages
```

## Pubblicazione su GitHub Pages

1. Crea un repository **pubblico**, per esempio `casa`. Sul piano gratuito GitHub Pages richiede un repository pubblico.
2. Carica tutto il contenuto dello zip nella radice del repository (*Add file → Upload files*).
3. Vai in *Settings → Pages → Build and deployment*, scegli *Deploy from a branch*, poi `main` e `/ (root)`, e salva.
4. Dopo circa un minuto l'app è su `https://<utente>.github.io/casa/`.
5. Sul telefono aprila con Chrome e scegli *menu → Aggiungi a schermata Home / Installa app*.

> Nel repository pubblico c'è solo `data/seed.json` con i dati iniziali. Se non vuoi che siano visibili, svuota l'array `items` prima di caricarlo e importa i dati dall'app (*Impostazioni → Importa JSON*).

## Sincronizzazione dati (repository privato)

1. Crea un secondo repository **privato**, per esempio `casa-dati`, anche vuoto (con un README).
2. Crea un token: *GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token*
   - *Repository access*: **Only select repositories**, poi `casa-dati`
   - *Permissions → Repository permissions → Contents*: **Read and write**
   - Scadenza: a piacere (es. 1 anno)
3. Nell'app apri *⚙️ Impostazioni → Sincronizzazione GitHub* e inserisci utente, `casa-dati`, `data.json`, `main` e il token.
4. Premi **⬆️ Salva su GitHub** la prima volta per creare il file. Da quel momento, con il salvataggio automatico attivo, ogni modifica viene salvata.
5. Su un altro dispositivo inserisci la stessa configurazione e premi **⬇️ Scarica da GitHub**.

Il token resta solo nel browser del dispositivo in cui lo inserisci. Ogni salvataggio diventa un commit, quindi hai lo storico completo delle modifiche.

Se modifichi da due dispositivi senza sincronizzare, l'app rifiuta il salvataggio per non sovrascrivere i dati. In quel caso esporta un backup, scarica da GitHub e riapplica le modifiche.

## Uso

- Le schede sono raggruppate per **stanza**, con un filtro per stanza sotto le categorie.
- Le sezioni **Lampada** (attacco, potenza, Kelvin, sostituzione LED…) e **Comando e join** (join CIP/XML/AP2, entità HA, script bridge) compaiono quando sono compilate.
- **Foto**: dalla scheda usa *📷 Aggiungi foto*. Le foto vengono ridimensionate e salvate nel repository dati, nella cartella `photos/<id-scheda>/`.

- **＋** crea una nuova scheda (la categoria è quella selezionata).
- Ogni scheda ha campi standard, **specifiche** libere (chiave/valore, utili per targhette e schemi dei morsetti) e uno **storico** degli interventi.
- **Da fare** mostra le schede con stato Da fare, In corso, Da comprare, Da rendere o Guasto.
- **Scadenze** mostra le schede ordinate per data di scadenza: in arancione quelle entro 60 giorni, in rosso quelle scadute.
- **Backup**: esporta e importa il JSON dalle impostazioni.

## Assistente 🤖

- **Ricerca locale**: è sempre attiva, istantanea e funziona offline. Trova le schede e mostra solo i campi pertinenti, per esempio "che attacco ha…" o "join AP2…".
- **Comandi**: "aggiungi …" prepara una nuova scheda; "ho sostituito / ho cambiato …" registra un intervento sulla scheda trovata. Prima di salvare chiede sempre conferma.
- **AI offline (facoltativa)**: dalla pagina dell'assistente, "Attiva l'AI offline". Scarica un piccolo modello (Qwen 2.5, da 0,4 a 2 GB) che gira nel browser con WebGPU tramite WebLLM. Dopo il primo download funziona senza rete e i dati non escono dal dispositivo. Richiede Chrome aggiornato con WebGPU.

## Aggiornare l'app

Dopo aver modificato i file, aumenta `CACHE` in `sw.js` (es. `casa-v1.0.1`) e `APP_VERSION` in `app.js`, così i telefoni scaricano la nuova versione.

## Prossimo passo: APK

L'app è già una PWA. Per avere un APK le strade sono due:
- **Trusted Web Activity** (Bubblewrap / PWABuilder): APK leggero che apre la PWA pubblicata.
- **Capacitor**: impacchetta i file dentro l'APK, quindi funziona anche senza GitHub Pages. La build si può fare con GitHub Actions, come per gli altri progetti.
