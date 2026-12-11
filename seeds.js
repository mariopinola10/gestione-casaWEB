// Schede iniziali (domotica Crestron, Home Assistant, dispositivi del rack): aggiunte una sola volta, senza toccare le altre
window.EXTRA_SEEDS = [
 {
  "cat": "domotica",
  "brand": "Crestron",
  "model": "DIN-AP2 (2-Series Automation Processor)",
  "code": "",
  "status": "ok",
  "tags": [
   "crestron",
   "domotica"
  ],
  "notes": "Processore che comanda tutti i moduli DIN di luci e persiane, i 17 tastierini e il termostato sulla rete Cresnet.\nHome Assistant lo comanda direttamente via EISC (stack AP2, cartella /config/scripts_AP2): ap2_traffic_manager.py ascolta in locale sulla porta 11000 e traduce i comandi degli script in pacchetti EISC-over-UDP verso l'AP2.\nPer funzionare in produzione la macchina con il traffic manager deve avere l'IP 192.168.1.5 (quello dell'AADS): AP2 accetta l'EISC solo da lì.\nOtt 2026: verificato che l'AP2 da solo (AADS staccato, senza MC2E né adattatori RS232) comanda luci e persiane e restituisce i feedback.\nJoin: mappatura empirica da catture pcapng; quelle segnate «ereditate» vanno confermate con una cattura.\nSta in un quadro separato dal rack AV; il quadro è predisposto per un UPS.",
  "specs": [
   {
    "k": "IP",
    "v": "192.168.1.7"
   },
   {
    "k": "EISC",
    "v": "IP-ID 0x06 · UDP 41794 · accetta solo da 192.168.1.5"
   },
   {
    "k": "Frame digitale",
    "v": "0b <seq> 00 00 00 06 00 06 03 00 <join> <stato>"
   },
   {
    "k": "Frame analogico",
    "v": "0b <seq> 00 00 00 07 00 06 04 01 <join> <hi> <lo>"
   },
   {
    "k": "ACK",
    "v": "0c 00 00 00 00 00 00 06 <seq>"
   },
   {
    "k": "Valori pulsante",
    "v": "press 0x00 / release 0x80 (verso il TM: 0x01 ON · 0x81 OFF)"
   },
   {
    "k": "Rete Cresnet",
    "v": "6× DIN-1DIM4 (ID 03–08) · 3× DIN-4DIMFLV4 (ID 09–0B) · 3× DIN-8SW8 (ID 0C–0E) · 17× CNWM-LT9 · CHV-TSTATA (ID 2A)"
   },
   {
    "k": "Porta seriale",
    "v": "C2I-AP2-COM2-232 (possibile uscita RS232 per l'Extron al posto di MC2E/ST-COM)"
   },
   {
    "k": "Script di sistema",
    "v": "sistema/ap2_traffic_manager.py (porta 11000) · ap2_digital_logger.py · ap2_analog_logger.py · avvia_tutto_ap2.sh · ripulisci.py"
   },
   {
    "k": "— Join AP2 —",
    "v": "38 carichi, script in /config/scripts_AP2"
   },
   {
    "k": "Soffitto (Bagno cucina)",
    "v": "Toggle 0x47 · SU 0x9C · GIÙ 0x9D · FB analog 0x0F (bagnocucina_soffitto_ap2.py)"
   },
   {
    "k": "Specchio (Bagno cucina)",
    "v": "Toggle 0x46 · SU 0x9A · GIÙ 0x9B · FB analog 0x10 (bagnocucina_specchio_ap2.py)"
   },
   {
    "k": "Fluorescente (Bagno padronale)",
    "v": "Toggle 0x34 · SU 0xA6 · GIÙ 0xA7 · FB analog 0x1E (bagnopadronale_fluorescente_ap2.py)"
   },
   {
    "k": "Soffitto (Bagno padronale)",
    "v": "Toggle 0x35 · SU 0xA4 · GIÙ 0xA5 · FB analog 0x03 (bagnopadronale_soffitto_ap2.py)"
   },
   {
    "k": "Specchi (Bagno padronale)",
    "v": "Toggle 0x32 · FB analog 0x14 (bagnopadronale_specchi_ap2.py)"
   },
   {
    "k": "Vasca (Bagno padronale)",
    "v": "Toggle 0x33 (bagnopadronale_vasca_ap2.py)"
   },
   {
    "k": "Soffitto (Camera governante)",
    "v": "ON 0x4C (preset 90%) · OFF 0x4D · FB analog 0x0D (governante_soffitto_ap2.py)"
   },
   {
    "k": "Comodino DX (Camera padronale)",
    "v": "Toggle 0x3E, stato mantenuto (camera_como_dx_ap2.py)"
   },
   {
    "k": "Comodino SX (Camera padronale)",
    "v": "Toggle 0x3D, stato mantenuto (camera_como_sx_ap2.py)"
   },
   {
    "k": "Coni (Camera padronale)",
    "v": "SU 0xAE · GIÙ 0xAF · FB analog 0x0A (camera_coni_ap2.py)"
   },
   {
    "k": "Dodo (Camera padronale)",
    "v": "Toggle 0x3C · SU 0xB0 · GIÙ 0xB1 · FB analog 0x0B (camera_dodo_ap2.py)"
   },
   {
    "k": "Ingresso (Camera padronale)",
    "v": "Scena toggle 0x3F · carichi: coni 0x0A, LED 0x1F (camera_scena_ingresso_ap2.py)"
   },
   {
    "k": "LED (Camera padronale)",
    "v": "SU 0xB2 · GIÙ 0xB3 · FB analog 0x1F (camera_led_ap2.py)"
   },
   {
    "k": "Persiana (Camera padronale)",
    "v": "APRI 0x0C · STOP 0x0D · CHIUDI 0x0E (camera_persiana_ap2.py)"
   },
   {
    "k": "Centrale (scena LED + faretti soffitto) (Cucina)",
    "v": "Scena toggle 0x1F · carichi: soffitto 0x11, LED 0x20 (cucina_scena_centrale_ap2.py)"
   },
   {
    "k": "Faretti corridoio (Cucina)",
    "v": "Toggle 0x1E (cucina_corridoio_ap2.py)"
   },
   {
    "k": "Faretti soffitto (Cucina)",
    "v": "SU 0xBD · GIÙ 0xBE · FB analog 0x11 (cucina_soffitto_ap2.py)"
   },
   {
    "k": "Fluorescente (Cucina)",
    "v": "Toggle 0x20 · FB analog 0x12 (ereditate, da confermare con cattura) (cucina_fluorescente_ap2.py)"
   },
   {
    "k": "LED (Cucina)",
    "v": "SU 0xBF · GIÙ 0xC0 · FB analog 0x20 (cucina_led_ap2.py)"
   },
   {
    "k": "Luce terrazzo (da cucina) (Cucina)",
    "v": "Toggle 0x1D (cucina_terrazzo_ap2.py)"
   },
   {
    "k": "Persiana DX (Cucina)",
    "v": "APRI 0x10 · STOP 0x11 · CHIUDI 0x12 (cucina_dx_persiana_ap2.py)"
   },
   {
    "k": "Persiana SX (Cucina)",
    "v": "APRI 0x14 · STOP 0x15 · CHIUDI 0x16 (cucina_sx_persiana_ap2.py)"
   },
   {
    "k": "Campana RGB (Salone)",
    "v": "R SU 0x7C GIÙ 0x7D FB 0x21 · G 0x7E/0x7F FB 0x22 · B 0x80/0x81 FB 0x23 (salone_campana_r/g/b_ap2.py)"
   },
   {
    "k": "Campana fluorescente (Salone)",
    "v": "SU 0x82 · GIÙ 0x83 · FB analog 0x19 (salone_campana_fluorescente_ap2.py)"
   },
   {
    "k": "Faretti corridoio (Salone)",
    "v": "SU 0xCA · GIÙ 0xCB · FB analog 0x01 (salone_corridoio_ap2.py)"
   },
   {
    "k": "Ingresso (Salone)",
    "v": "Scena toggle 0x63 · carichi: corridoio 0x01, netparete 0x1A, campana fluo 0x19 (salone_scena_ingresso_ap2.py)"
   },
   {
    "k": "NetParete (2G11) (Salone)",
    "v": "SU 0xCE · GIÙ 0xCF · FB analog 0x1A (salone_netparete_ap2.py)"
   },
   {
    "k": "Persiana DX (Salone)",
    "v": "APRI 0x00 · STOP 0x01 · CHIUDI 0x02 (salone_dx_persiana_ap2.py)"
   },
   {
    "k": "Persiana SX (Salone)",
    "v": "APRI 0x04 · STOP 0x05 · CHIUDI 0x06 (salone_sx_persiana_ap2.py)"
   },
   {
    "k": "Piantane (1 lato studio + 2 lato camino) (Salone)",
    "v": "Toggle 0x65 · SU 0xD0 · GIÙ 0xD1 · FB analog 0x07 (salone_piantane_ap2.py)"
   },
   {
    "k": "Scena cena (Salone)",
    "v": "Toggle 0x66 · carichi: vetrina 0x06, netparete 0x1A, piantane salone 0x07, piantana studio 0x09 (salone_scena_cena_ap2.py)"
   },
   {
    "k": "Striscia LED (Salone)",
    "v": "Toggle 0x64 · SU 0xD2 · GIÙ 0xD3 · FB analog 0x1D (salone_led_ap2.py)"
   },
   {
    "k": "Vetrina (Salone)",
    "v": "Toggle 0x67 · SU 0xCC · GIÙ 0xCD · FB analog 0x06 (salone_vetrina_ap2.py)"
   },
   {
    "k": "Persiana (Studio)",
    "v": "APRI 0x08 · STOP 0x09 · CHIUDI 0x0A (studio_persiana_ap2.py)"
   },
   {
    "k": "Piantana (Studio)",
    "v": "ON 0x27 · OFF 0x28 · SU 0x29 · GIÙ 0x2A · FB analog 0x09 (studio_piantana_ap2.py)"
   },
   {
    "k": "Cubi (Terrazzo)",
    "v": "Toggle 0x91 (terrazzo_cubi_ap2.py)"
   },
   {
    "k": "Scale (faretti incasso) (Terrazzo)",
    "v": "Comando 0x8F (terrazzo_scale_ap2.py)"
   },
   {
    "k": "Spegni tutte le luci (Tutta la casa)",
    "v": "Spegni tutto 0x6C (abitazione_luci_off_ap2.py)"
   }
  ],
  "log": [],
  "photos": [],
  "id": "crestron-din-ap2",
  "title": "DIN-AP2 – processore luci e persiane",
  "room": "Quadro elettrico",
  "rel": [
   "crestron-din-1dim4-03",
   "crestron-din-1dim4-04",
   "crestron-din-1dim4-05",
   "crestron-din-1dim4-06",
   "crestron-din-1dim4-07",
   "crestron-din-1dim4-08",
   "crestron-din-4dimflv4-09",
   "crestron-din-4dimflv4-0a",
   "crestron-din-4dimflv4-0b",
   "crestron-din-8sw8-0c",
   "crestron-din-8sw8-0d",
   "crestron-din-8sw8-0e",
   "crestron-tastierini",
   "crestron-termostato",
   "home-assistant",
   "crestron-aads",
   "luce-studio-piantana",
   "luce-salone-piantane",
   "luce-salone-vetrina",
   "luce-salone-led",
   "luce-salone-netparete",
   "luce-salone-corridoio",
   "luce-salone-ingresso",
   "luce-salone-campana-rgb",
   "luce-salone-campana-fluo",
   "luce-cucina-centrale",
   "luce-cucina-faretti",
   "luce-cucina-fluorescente",
   "luce-cucina-corridoio",
   "luce-bagnocucina-specchio",
   "luce-bagnocucina-soffitto",
   "luce-governante-soffitto",
   "luce-camera-dodo",
   "luce-camera-ingresso",
   "luce-camera-como-sx",
   "luce-camera-como-dx",
   "luce-bagnopadr-soffitto",
   "luce-bagnopadr-specchi",
   "luce-bagnopadr-fluo",
   "luce-terrazzo-cubi",
   "luce-terrazzo-scale",
   "persiana-studio",
   "persiana-salone-dx",
   "persiana-salone-sx",
   "persiana-cucina-dx",
   "persiana-cucina-sx",
   "persiana-camera",
   "luce-cucina-led",
   "luce-camera-led",
   "luce-camera-coni",
   "scena-casa-luci-off",
   "luce-bagnopadr-vasca",
   "luce-cucina-terrazzo",
   "scena-salone-cena"
  ]
 },
 {
  "cat": "domotica",
  "brand": "Crestron",
  "model": "Adagio AADS",
  "code": "",
  "status": "ok",
  "tags": [
   "crestron",
   "domotica",
   "audio"
  ],
  "notes": "Processore principale del vecchio impianto (programma SIMPL compilato il 22/12/2020 da Ing. Antonio Ragone, ProgramIDTag «Nocerino»; i sorgenti .smw non li hai).\nFa anche da amplificatore multiroom: 6 zone (Studio, Cucina, Armadio, Bagno padronale, Camera padronale, Terrazzo) più «Bagno salone»; sorgenti 1–4 RCA e due tuner AM/FM interni.\nStack AADS in Home Assistant (cartella /config/scripts): crestron_traffic_manager.py fa da proxy CIP sulla porta 10000 e XML sulla 10001; crestron_xml_sniffer_mqtt.py legge i feedback XML e li pubblica su MQTT.\nPiano: sostituirlo con Dayton DAX88 per l'audio; luci e persiane passano allo stack AP2.",
  "specs": [
   {
    "k": "IP",
    "v": "192.168.1.5 (stesso IP che poi userà il traffic manager AP2)"
   },
   {
    "k": "Porta CIP",
    "v": "41794 (script con IPID 0x03)"
   },
   {
    "k": "IP table",
    "v": "03/04 TPMC-3X · 05 MC2E · 06 EISC verso AP2 · 07–09 client TCP Kaleidescape · 0A/0D/0E Crestron Mobile · 0B/0C iPhone/iPad legacy · 0F client TCP/IP TM"
   },
   {
    "k": "Zone audio",
    "v": "Studio · Cucina · Armadio · Bagno padronale · Camera padronale · Terrazzo · Bagno salone"
   },
   {
    "k": "Sostituto previsto",
    "v": "Dayton Audio DAX88 (zone 1:1, Bagno salone su pre-out 7-8)"
   },
   {
    "k": "Script di sistema",
    "v": "crestron_traffic_manager.py · crestron_xml_sniffer_mqtt.py · avvia_tutto.sh · restart_bridge.py · cleanup_logs.py"
   },
   {
    "k": "— Join stack AADS —",
    "v": "47 carichi, script in /config/scripts"
   },
   {
    "k": "Soffitto (Bagno cucina)",
    "v": "CIP Toggle 0x28 ALT (0x01/0x81) · FB 0x16 analogica · (bagnocucina_soffitto.py)"
   },
   {
    "k": "Specchio (Bagno cucina)",
    "v": "CIP Toggle 0x27 ALT (0x01/0x81) · FB 0x15 analogica · (bagnocucina_specchio.py)"
   },
   {
    "k": "Audio zona (Bagno padronale)",
    "v": "XML ON 166 · OFF 167 · VOL+ 631 · VOL− 630 · PREV 472 · NEXT 473 · (audio/audio_bagnopadronale.py)"
   },
   {
    "k": "Doccia (Bagno padronale)",
    "v": "CIP Toggle 0x0E ALT (0x01/0x81) · FB nessuno (ottimistico) · (bagnopadronale_doccia.py)"
   },
   {
    "k": "Fluorescente (Bagno padronale)",
    "v": "CIP Toggle 0x0F · FB 0x0F analogica · XML Rampa SU 277 · GIÙ 278 · (bagnopadronale_fluorescente.py)"
   },
   {
    "k": "Soffitto (Bagno padronale)",
    "v": "CIP Toggle 0x10 · FB 0x0D analogica · XML Rampa SU 275 · GIÙ 276 · (bagnopadronale_soffitto.py)"
   },
   {
    "k": "Specchi (Bagno padronale)",
    "v": "CIP Toggle 0x0D ALT (0x01/0x81) · FB 0x0E analogica · (bagnopadronale_specchi.py)"
   },
   {
    "k": "Soffitto (Camera governante)",
    "v": "CIP ON 0x33 · OFF 0x34 (ALT 0x01/0x81) · FB 0x17 analogica · (governante_soffitto.py)"
   },
   {
    "k": "Audio zona (Camera padronale)",
    "v": "XML ON 178 · OFF 179 · VOL+ 627 · VOL− 626 · PREV 472 · NEXT 473 · (audio/audio_camera.py)"
   },
   {
    "k": "Comodino DX (Camera padronale)",
    "v": "CIP 0x1C ALT (0x01 ON / 0x81 OFF) · FB 0x1C digitale · (camera_como_dx.py)"
   },
   {
    "k": "Comodino SX (Camera padronale)",
    "v": "CIP 0x1B ALT (0x01 ON / 0x81 OFF) · FB 0x1B digitale · (camera_como_sx.py)"
   },
   {
    "k": "Coni (Camera padronale)",
    "v": "XML Rampa SU 288 · GIÙ 289 · FB i32 18 · FB str 105 · (camera_coni.py)"
   },
   {
    "k": "Dodo (Camera padronale)",
    "v": "XML Toggle 283 · rampa SU 290 · GIÙ 291 · (camera_dodo.py)"
   },
   {
    "k": "Ingresso (Camera padronale)",
    "v": "XML Toggle 286 · FB bool 286 · (camera_ingresso.py)"
   },
   {
    "k": "LED (Camera padronale)",
    "v": "XML Rampa SU 292 · GIÙ 293 · FB i32 20 · FB str 107 · (camera_led.py)"
   },
   {
    "k": "Persiana (Camera padronale)",
    "v": "XML APRI 394 · STOP 395 · CHIUDI 396 · (camera_persiana.py)"
   },
   {
    "k": "TV – comandi Crestron (Camera padronale)",
    "v": "XML Macro ON 31 · OFF 32 · Sorgenti: BluRay 33, TVSat 34, DVR 36 · VOL+ 627 · VOL− 626 · Mute 653 · FB vol i32 43 / str 73 · SAT PWR ON 930 / OFF 931, colori 932–935, frecce 936–939, CH+ 941, CH− 942, tasto 1 943 · (TV/tv_camera.py)"
   },
   {
    "k": "Audio zona (Cucina)",
    "v": "XML ON 132 · OFF 133 · VOL+ 625 · VOL− 624 · PREV 502 · NEXT 503 · (audio/audio_cucina.py)"
   },
   {
    "k": "Centrale (scena LED + faretti soffitto) (Cucina)",
    "v": "XML Toggle 245 · FB bool 245 · (cucina_centrale.py)"
   },
   {
    "k": "Faretti corridoio (Cucina)",
    "v": "CIP Toggle 0xF3 (0x00/0x80) · FB 0xF3 digitale · (cucina_corridoio.py)"
   },
   {
    "k": "Faretti soffitto (Cucina)",
    "v": "XML Rampa SU 249 · GIÙ 250 · FB i32 10 · FB str 111 · (cucina_soffitto.py)"
   },
   {
    "k": "Fluorescente (Cucina)",
    "v": "CIP Toggle 0xF5 (0x00/0x80) · FB 0x0B analogica · (cucina_fluorescente.py)"
   },
   {
    "k": "LED (Cucina)",
    "v": "XML Rampa SU 251 · GIÙ 252 · FB i32 11 · FB str 112 · (cucina_led.py)"
   },
   {
    "k": "Persiana DX (Cucina)",
    "v": "XML APRI 386 · STOP 387 · CHIUDI 388 · (cucina_persiana_dx.py)"
   },
   {
    "k": "Persiana SX (Cucina)",
    "v": "XML APRI 383 · STOP 384 · CHIUDI 385 · (cucina_persiana_sx.py)"
   },
   {
    "k": "TV – comandi Crestron (Cucina)",
    "v": "XML Macro ON 132 · OFF 133 · Sorgenti: BluRay 47, TVSat 48, DVR 50 · VOL+ 625 · VOL− 624 · Mute 652 · FB vol i32 42 / str 72 · SAT PWR ON 930 / OFF 931, colori 932–935, frecce 936–939, CH+ 941, CH− 942, tasto 1 943 · (TV/tv_cucina.py)"
   },
   {
    "k": "Audio zona (Salone)",
    "v": "XML ON 122 · OFF 123 · BT 124 · Radio 125 · Music 126 · VOL+ 620 · VOL− 621 · PREV 532 · NEXT 533 · (audio/audio_salone.py)"
   },
   {
    "k": "Campana RGB (Salone)",
    "v": "CIP R SU 0x4A GIÙ 0x4B · G 0x4C/0x4D · B 0x4E/0x4F · FB R 0x1C · G 0x1D · B 0x1E analogiche · (salone_campana_r/g/b.py)"
   },
   {
    "k": "Faretti corridoio (Salone)",
    "v": "XML Rampa SU 226 · GIÙ 227 · FB str 117 · (salone_corridoio.py)"
   },
   {
    "k": "Ingresso (Salone)",
    "v": "XML Toggle 230 · FB bool 230 · (salone_ingresso.py)"
   },
   {
    "k": "Neon parete (T5) (Salone)",
    "v": "XML Rampa SU 337 · GIÙ 338 · FB i32 32 · FB str 132 · (salone_fluorescente.py)"
   },
   {
    "k": "NetParete (2G11) (Salone)",
    "v": "XML Rampa SU 236 · GIÙ 237 · FB i32 8 · FB str 119 · (salone_netparete.py)"
   },
   {
    "k": "Persiana DX (Salone)",
    "v": "XML APRI 369 · STOP 370 · CHIUDI 371 · (salone_persiana_dx.py)"
   },
   {
    "k": "Persiana SX (Salone)",
    "v": "XML APRI 366 · STOP 367 · CHIUDI 368 · (salone_persiana_sx.py)"
   },
   {
    "k": "Piantane (1 lato studio + 2 lato camino) (Salone)",
    "v": "FB 0x05 analogica · XML Rampa SU 238 · GIÙ 239 · FB i32 6 · FB str 120 · (salone_piantane.py)"
   },
   {
    "k": "Striscia LED (Salone)",
    "v": "XML Rampa SU 240 · GIÙ 241 · FB i32 9 · FB str 121 · (salone_led.py)"
   },
   {
    "k": "TV – comandi Crestron (Salone)",
    "v": "XML Macro ON 59 · OFF 60 · FB ON 1030 / OFF 1031 · Sorgenti: SkyHD 62, TVSat 66, MovieServer 64, Firestick 65 · VOL+ 621 · VOL− 620 · Mute 622 · FB vol i32 40 / str 70 · SAT PWR ON 1102 / OFF 1101, frecce 1110–1113, OK 1114, CH+ 1115, CH− 1116 · (TV/tv_salone.py)"
   },
   {
    "k": "Vetrina (Salone)",
    "v": "FB 0x06 analogica · XML Rampa SU 228 · GIÙ 229 · FB i32 7 · FB str 118 · (salone_vetrina.py)"
   },
   {
    "k": "Audio zona (Studio)",
    "v": "XML ON 111 · OFF 112 · VOL+ 623 · VOL− 622 · PREV 472 · NEXT 473 · (audio/audio_studio.py)"
   },
   {
    "k": "Persiana (Studio)",
    "v": "XML APRI 375 · STOP 376 · CHIUDI 377 · (studio_persiana.py)"
   },
   {
    "k": "Piantana (Studio)",
    "v": "CIP SU 0x00 · GIÙ 0x01 (ALT 0x01/0x81) · toggle 0xFF · OFF 0x02 · FB 0x0C analogica 0–65535 · (studio_piantana.py)"
   },
   {
    "k": "TV – comandi Crestron (Studio)",
    "v": "XML Macro ON 71 · OFF 72 · FB ON 111 / OFF 112 · Sorgenti: BluRay 73, TVSat 74, DVR 76 · VOL+ 623 · VOL− 622 · Mute 651 · FB vol i32 41 / str 71 · SAT PWR ON 1102 / OFF 1101, frecce 1110–1113 · (TV/tv_studio.py)"
   },
   {
    "k": "Cubi (Terrazzo)",
    "v": "CIP Toggle 0xDB (0x00/0x80) · FB 0xDB digitale · (terrazzo_cubi.py)"
   },
   {
    "k": "Scale (faretti incasso) (Terrazzo)",
    "v": "CIP Toggle 0xD9 (0x00/0x80) · FB 0xD9 digitale · (terrazzo_scale.py)"
   },
   {
    "k": "Chiudi tutte le persiane (Tutta la casa)",
    "v": "(casa_persiane_tutte.py)"
   },
   {
    "k": "Spegni tutte le luci (Tutta la casa)",
    "v": "CIP 0x39 ALT (0x01/0x81) · (casa_luci_off.py)"
   },
   {
    "k": "Termosifoni (Tutta la casa)",
    "v": "CIP ON 0x01 · OFF 0x02 · SU 0x03 · GIÙ 0x04 · (casa_termosifoni.py)"
   }
  ],
  "log": [],
  "photos": [],
  "id": "crestron-aads",
  "title": "Adagio AADS – processore principale e audio",
  "room": "Rack / quadro",
  "rel": [
   "crestron-mc2e",
   "home-assistant",
   "luce-studio-piantana",
   "luce-salone-piantane",
   "luce-salone-vetrina",
   "luce-salone-led",
   "luce-salone-netparete",
   "luce-salone-t5",
   "luce-salone-corridoio",
   "luce-salone-ingresso",
   "luce-salone-campana-rgb",
   "luce-cucina-centrale",
   "luce-cucina-faretti",
   "luce-cucina-fluorescente",
   "luce-cucina-corridoio",
   "luce-bagnocucina-specchio",
   "luce-bagnocucina-soffitto",
   "luce-governante-soffitto",
   "luce-camera-dodo",
   "luce-camera-ingresso",
   "luce-camera-como-sx",
   "luce-camera-como-dx",
   "luce-bagnopadr-soffitto",
   "luce-bagnopadr-specchi",
   "luce-bagnopadr-fluo",
   "luce-bagnopadr-doccia",
   "luce-terrazzo-cubi",
   "luce-terrazzo-scale",
   "persiana-studio",
   "persiana-salone-dx",
   "persiana-salone-sx",
   "persiana-cucina-dx",
   "persiana-cucina-sx",
   "persiana-camera",
   "audio-salone",
   "audio-studio",
   "audio-cucina",
   "audio-camera",
   "audio-bagnopadr",
   "luce-cucina-led",
   "luce-camera-led",
   "luce-camera-coni",
   "scena-casa-luci-off",
   "scena-persiane-tutte",
   "clima-termosifoni",
   "tv-salone",
   "tv-studio",
   "tv-cucina",
   "tv-camera"
  ]
 },
 {
  "cat": "domotica",
  "brand": "Crestron",
  "model": "MC2E",
  "code": "",
  "status": "da-verificare",
  "tags": [
   "crestron",
   "domotica"
  ],
  "notes": "Controller della parte audio/video. Collegato all'AADS come «Ethernet Slave» (IP-ID 05), non accetta connessioni dirette da Home Assistant.\nPilota via due moduli ST-COM (RS232) la matrice Extron MAV 88 e il Sony CBX-H11 della TV salone.\nNessun tastierino dipende dall'MC2E: sono tutti sull'AP2.\nPrima di toglierlo: annotare programma, emettitori IR, porte seriali e scenari AV, e rifarli in Home Assistant.",
  "specs": [
   {
    "k": "IP",
    "v": "192.168.1.6"
   },
   {
    "k": "Tipo connessione",
    "v": "ESlave verso AADS (IP-ID 05)"
   },
   {
    "k": "Periferiche",
    "v": "2× ST-COM RS232 → Extron MAV 88 · Sony CBX-H11"
   },
   {
    "k": "Piano",
    "v": "Da rimuovere: Extron comandato da HA con adattatore USB-RS232 FTDI o porta COM dell'AP2"
   }
  ],
  "log": [],
  "photos": [],
  "id": "crestron-mc2e",
  "title": "MC2E – controller AV",
  "room": "Rack / quadro",
  "rel": [
   "crestron-st-com"
  ]
 },
 {
  "cat": "domotica",
  "brand": "Crestron",
  "model": "ST-COM",
  "code": "",
  "status": "ok",
  "tags": [
   "crestron",
   "domotica"
  ],
  "notes": "Due moduli seriali RS232 comandati dall'MC2E.\nUno parla con la matrice Extron MAV 88 (comandi SIS), l'altro con il Sony CBX-H11 tra uscita HDMI del Rotel e la TV del salone (accensione TV e passaggio HDMI).\nAndranno sostituiti da un adattatore USB-RS232 FTDI su Home Assistant.",
  "specs": [
   {
    "k": "Quantità",
    "v": "2"
   },
   {
    "k": "Destinazioni",
    "v": "Extron MAV 88 AV · Sony CBX-H11/1"
   }
  ],
  "log": [],
  "photos": [],
  "id": "crestron-st-com",
  "title": "ST-COM RS232 (2 moduli)",
  "room": "Rack / quadro",
  "rel": []
 },
 {
  "cat": "domotica",
  "brand": "Crestron",
  "model": "DIN-1DIM4",
  "code": "",
  "status": "ok",
  "tags": [
   "crestron",
   "domotica",
   "dimmer"
  ],
  "notes": "Dimmer a 4 canali su guida DIN, alimentazione unica. Taglio di fase: usare lampade LED dichiarate dimmerabili.\nEtichetta a matita sul modulo: «faretti corridoio / WC» (letta da foto, da verificare).\nQuali carichi sono su ciascun canale: da mappare (vedi le luci con modulo «DIN-1DIM4 probabile»).",
  "specs": [
   {
    "k": "Cresnet ID",
    "v": "03"
   },
   {
    "k": "Canali",
    "v": "4 dimmer, 1 alimentazione"
   },
   {
    "k": "Carico max",
    "v": "5 A per canale, 10 A totali"
   },
   {
    "k": "Tensione",
    "v": "120–277 V AC 50/60 Hz"
   },
   {
    "k": "Funzioni",
    "v": "modalità non-dim selezionabile · relè air-gap generale · ingresso override"
   },
   {
    "k": "Morsetti",
    "v": "fino a 2,5 mm²"
   }
  ],
  "log": [],
  "photos": [],
  "id": "crestron-din-1dim4-03",
  "title": "DIN-1DIM4 n.1 (Cresnet ID 03)",
  "room": "Quadro elettrico",
  "ctrl": {
   "tipo": "Modulo DIN",
   "modulo": "Cresnet ID 03"
  },
  "rel": []
 },
 {
  "cat": "domotica",
  "brand": "Crestron",
  "model": "DIN-1DIM4",
  "code": "",
  "status": "ok",
  "tags": [
   "crestron",
   "domotica",
   "dimmer"
  ],
  "notes": "Dimmer a 4 canali su guida DIN, alimentazione unica. Taglio di fase: usare lampade LED dichiarate dimmerabili.\nEtichetta a matita sul modulo: «vetrina» (letta da foto, da verificare).\nQuali carichi sono su ciascun canale: da mappare (vedi le luci con modulo «DIN-1DIM4 probabile»).",
  "specs": [
   {
    "k": "Cresnet ID",
    "v": "04"
   },
   {
    "k": "Canali",
    "v": "4 dimmer, 1 alimentazione"
   },
   {
    "k": "Carico max",
    "v": "5 A per canale, 10 A totali"
   },
   {
    "k": "Tensione",
    "v": "120–277 V AC 50/60 Hz"
   },
   {
    "k": "Funzioni",
    "v": "modalità non-dim selezionabile · relè air-gap generale · ingresso override"
   },
   {
    "k": "Morsetti",
    "v": "fino a 2,5 mm²"
   }
  ],
  "log": [],
  "photos": [],
  "id": "crestron-din-1dim4-04",
  "title": "DIN-1DIM4 n.2 (Cresnet ID 04)",
  "room": "Quadro elettrico",
  "ctrl": {
   "tipo": "Modulo DIN",
   "modulo": "Cresnet ID 04"
  },
  "rel": []
 },
 {
  "cat": "domotica",
  "brand": "Crestron",
  "model": "DIN-1DIM4",
  "code": "",
  "status": "ok",
  "tags": [
   "crestron",
   "domotica",
   "dimmer"
  ],
  "notes": "Dimmer a 4 canali su guida DIN, alimentazione unica. Taglio di fase: usare lampade LED dichiarate dimmerabili.\nEtichetta a matita sul modulo: «luci camera / cabina Teresa» (letta da foto, da verificare).\nQuali carichi sono su ciascun canale: da mappare (vedi le luci con modulo «DIN-1DIM4 probabile»).",
  "specs": [
   {
    "k": "Cresnet ID",
    "v": "05"
   },
   {
    "k": "Canali",
    "v": "4 dimmer, 1 alimentazione"
   },
   {
    "k": "Carico max",
    "v": "5 A per canale, 10 A totali"
   },
   {
    "k": "Tensione",
    "v": "120–277 V AC 50/60 Hz"
   },
   {
    "k": "Funzioni",
    "v": "modalità non-dim selezionabile · relè air-gap generale · ingresso override"
   },
   {
    "k": "Morsetti",
    "v": "fino a 2,5 mm²"
   }
  ],
  "log": [],
  "photos": [],
  "id": "crestron-din-1dim4-05",
  "title": "DIN-1DIM4 n.3 (Cresnet ID 05)",
  "room": "Quadro elettrico",
  "ctrl": {
   "tipo": "Modulo DIN",
   "modulo": "Cresnet ID 05"
  },
  "rel": []
 },
 {
  "cat": "domotica",
  "brand": "Crestron",
  "model": "DIN-1DIM4",
  "code": "",
  "status": "ok",
  "tags": [
   "crestron",
   "domotica",
   "dimmer"
  ],
  "notes": "Dimmer a 4 canali su guida DIN, alimentazione unica. Taglio di fase: usare lampade LED dichiarate dimmerabili.\nEtichetta: da leggere sul modulo.\nQuali carichi sono su ciascun canale: da mappare (vedi le luci con modulo «DIN-1DIM4 probabile»).",
  "specs": [
   {
    "k": "Cresnet ID",
    "v": "06"
   },
   {
    "k": "Canali",
    "v": "4 dimmer, 1 alimentazione"
   },
   {
    "k": "Carico max",
    "v": "5 A per canale, 10 A totali"
   },
   {
    "k": "Tensione",
    "v": "120–277 V AC 50/60 Hz"
   },
   {
    "k": "Funzioni",
    "v": "modalità non-dim selezionabile · relè air-gap generale · ingresso override"
   },
   {
    "k": "Morsetti",
    "v": "fino a 2,5 mm²"
   }
  ],
  "log": [],
  "photos": [],
  "id": "crestron-din-1dim4-06",
  "title": "DIN-1DIM4 n.4 (Cresnet ID 06)",
  "room": "Quadro elettrico",
  "ctrl": {
   "tipo": "Modulo DIN",
   "modulo": "Cresnet ID 06"
  },
  "rel": []
 },
 {
  "cat": "domotica",
  "brand": "Crestron",
  "model": "DIN-1DIM4",
  "code": "",
  "status": "ok",
  "tags": [
   "crestron",
   "domotica",
   "dimmer"
  ],
  "notes": "Dimmer a 4 canali su guida DIN, alimentazione unica. Taglio di fase: usare lampade LED dichiarate dimmerabili.\nEtichetta a matita sul modulo: «cucina / bagno padronale» (letta da foto, da verificare).\nQuali carichi sono su ciascun canale: da mappare (vedi le luci con modulo «DIN-1DIM4 probabile»).",
  "specs": [
   {
    "k": "Cresnet ID",
    "v": "07"
   },
   {
    "k": "Canali",
    "v": "4 dimmer, 1 alimentazione"
   },
   {
    "k": "Carico max",
    "v": "5 A per canale, 10 A totali"
   },
   {
    "k": "Tensione",
    "v": "120–277 V AC 50/60 Hz"
   },
   {
    "k": "Funzioni",
    "v": "modalità non-dim selezionabile · relè air-gap generale · ingresso override"
   },
   {
    "k": "Morsetti",
    "v": "fino a 2,5 mm²"
   }
  ],
  "log": [],
  "photos": [],
  "id": "crestron-din-1dim4-07",
  "title": "DIN-1DIM4 n.5 (Cresnet ID 07)",
  "room": "Quadro elettrico",
  "ctrl": {
   "tipo": "Modulo DIN",
   "modulo": "Cresnet ID 07"
  },
  "rel": []
 },
 {
  "cat": "domotica",
  "brand": "Crestron",
  "model": "DIN-1DIM4",
  "code": "",
  "status": "ok",
  "tags": [
   "crestron",
   "domotica",
   "dimmer"
  ],
  "notes": "Dimmer a 4 canali su guida DIN, alimentazione unica. Taglio di fase: usare lampade LED dichiarate dimmerabili.\nEtichetta: da leggere sul modulo.\nQuali carichi sono su ciascun canale: da mappare (vedi le luci con modulo «DIN-1DIM4 probabile»).",
  "specs": [
   {
    "k": "Cresnet ID",
    "v": "08"
   },
   {
    "k": "Canali",
    "v": "4 dimmer, 1 alimentazione"
   },
   {
    "k": "Carico max",
    "v": "5 A per canale, 10 A totali"
   },
   {
    "k": "Tensione",
    "v": "120–277 V AC 50/60 Hz"
   },
   {
    "k": "Funzioni",
    "v": "modalità non-dim selezionabile · relè air-gap generale · ingresso override"
   },
   {
    "k": "Morsetti",
    "v": "fino a 2,5 mm²"
   }
  ],
  "log": [],
  "photos": [],
  "id": "crestron-din-1dim4-08",
  "title": "DIN-1DIM4 n.6 (Cresnet ID 08)",
  "room": "Quadro elettrico",
  "ctrl": {
   "tipo": "Modulo DIN",
   "modulo": "Cresnet ID 08"
  },
  "rel": []
 },
 {
  "cat": "domotica",
  "brand": "Crestron",
  "model": "DIN-4DIMFLV4",
  "code": "",
  "status": "ok",
  "tags": [
   "crestron",
   "domotica",
   "dimmer",
   "0-10V"
  ],
  "notes": "Dimmer 0–10 V a 4 canali con 4 alimentazioni separate: comanda alimentatori/ballast dimmerabili 0–10 V (fluorescenti e LED).\nPuò anche commutare carichi non dimmerabili fino a 5 A.\nCarichi collegati: da mappare (fluorescenti e T5 marcati «DIN-4DIMFLV4 probabile»).",
  "specs": [
   {
    "k": "Cresnet ID",
    "v": "09"
   },
   {
    "k": "Canali",
    "v": "4 dimmer 0–10 V, 4 alimentazioni"
   },
   {
    "k": "Commutazione",
    "v": "fino a 5 A, motori 1/2 HP"
   },
   {
    "k": "Tensione",
    "v": "120–240 V AC 50/60 Hz"
   }
  ],
  "log": [],
  "photos": [],
  "id": "crestron-din-4dimflv4-09",
  "title": "DIN-4DIMFLV4 n.1 (Cresnet ID 09)",
  "room": "Quadro elettrico",
  "ctrl": {
   "tipo": "Modulo DIN",
   "modulo": "Cresnet ID 09"
  },
  "rel": []
 },
 {
  "cat": "domotica",
  "brand": "Crestron",
  "model": "DIN-4DIMFLV4",
  "code": "",
  "status": "ok",
  "tags": [
   "crestron",
   "domotica",
   "dimmer",
   "0-10V"
  ],
  "notes": "Dimmer 0–10 V a 4 canali con 4 alimentazioni separate: comanda alimentatori/ballast dimmerabili 0–10 V (fluorescenti e LED).\nPuò anche commutare carichi non dimmerabili fino a 5 A.\nCarichi collegati: da mappare (fluorescenti e T5 marcati «DIN-4DIMFLV4 probabile»).",
  "specs": [
   {
    "k": "Cresnet ID",
    "v": "0A"
   },
   {
    "k": "Canali",
    "v": "4 dimmer 0–10 V, 4 alimentazioni"
   },
   {
    "k": "Commutazione",
    "v": "fino a 5 A, motori 1/2 HP"
   },
   {
    "k": "Tensione",
    "v": "120–240 V AC 50/60 Hz"
   }
  ],
  "log": [],
  "photos": [],
  "id": "crestron-din-4dimflv4-0a",
  "title": "DIN-4DIMFLV4 n.2 (Cresnet ID 0A)",
  "room": "Quadro elettrico",
  "ctrl": {
   "tipo": "Modulo DIN",
   "modulo": "Cresnet ID 0A"
  },
  "rel": []
 },
 {
  "cat": "domotica",
  "brand": "Crestron",
  "model": "DIN-4DIMFLV4",
  "code": "",
  "status": "ok",
  "tags": [
   "crestron",
   "domotica",
   "dimmer",
   "0-10V"
  ],
  "notes": "Dimmer 0–10 V a 4 canali con 4 alimentazioni separate: comanda alimentatori/ballast dimmerabili 0–10 V (fluorescenti e LED).\nPuò anche commutare carichi non dimmerabili fino a 5 A.\nCarichi collegati: da mappare (fluorescenti e T5 marcati «DIN-4DIMFLV4 probabile»).",
  "specs": [
   {
    "k": "Cresnet ID",
    "v": "0B"
   },
   {
    "k": "Canali",
    "v": "4 dimmer 0–10 V, 4 alimentazioni"
   },
   {
    "k": "Commutazione",
    "v": "fino a 5 A, motori 1/2 HP"
   },
   {
    "k": "Tensione",
    "v": "120–240 V AC 50/60 Hz"
   }
  ],
  "log": [],
  "photos": [],
  "id": "crestron-din-4dimflv4-0b",
  "title": "DIN-4DIMFLV4 n.3 (Cresnet ID 0B)",
  "room": "Quadro elettrico",
  "ctrl": {
   "tipo": "Modulo DIN",
   "modulo": "Cresnet ID 0B"
  },
  "rel": []
 },
 {
  "cat": "domotica",
  "brand": "Crestron",
  "model": "DIN-8SW8",
  "code": "",
  "status": "ok",
  "tags": [
   "crestron",
   "domotica",
   "relè"
  ],
  "notes": "Modulo a 8 relè per carichi non dimmerabili: persiane e luci on/off.\nNessun feedback di posizione per le persiane (HA usa un timer di 35 s).\nQuali persiane/carichi su quale modulo: da mappare.",
  "specs": [
   {
    "k": "Cresnet ID",
    "v": "0C"
   },
   {
    "k": "Canali",
    "v": "8 relè"
   },
   {
    "k": "Carico max",
    "v": "10 A incandescenza · 5 A fluorescenti · motori 1/2 HP per canale"
   },
   {
    "k": "Tensione",
    "v": "120–240 V AC"
   }
  ],
  "log": [],
  "photos": [],
  "id": "crestron-din-8sw8-0c",
  "title": "DIN-8SW8 n.1 (Cresnet ID 0C)",
  "room": "Quadro elettrico",
  "ctrl": {
   "tipo": "Modulo DIN",
   "modulo": "Cresnet ID 0C"
  },
  "rel": []
 },
 {
  "cat": "domotica",
  "brand": "Crestron",
  "model": "DIN-8SW8",
  "code": "",
  "status": "ok",
  "tags": [
   "crestron",
   "domotica",
   "relè"
  ],
  "notes": "Modulo a 8 relè per carichi non dimmerabili: persiane e luci on/off.\nNessun feedback di posizione per le persiane (HA usa un timer di 35 s).\nQuali persiane/carichi su quale modulo: da mappare.",
  "specs": [
   {
    "k": "Cresnet ID",
    "v": "0D"
   },
   {
    "k": "Canali",
    "v": "8 relè"
   },
   {
    "k": "Carico max",
    "v": "10 A incandescenza · 5 A fluorescenti · motori 1/2 HP per canale"
   },
   {
    "k": "Tensione",
    "v": "120–240 V AC"
   }
  ],
  "log": [],
  "photos": [],
  "id": "crestron-din-8sw8-0d",
  "title": "DIN-8SW8 n.2 (Cresnet ID 0D)",
  "room": "Quadro elettrico",
  "ctrl": {
   "tipo": "Modulo DIN",
   "modulo": "Cresnet ID 0D"
  },
  "rel": []
 },
 {
  "cat": "domotica",
  "brand": "Crestron",
  "model": "DIN-8SW8",
  "code": "",
  "status": "ok",
  "tags": [
   "crestron",
   "domotica",
   "relè"
  ],
  "notes": "Modulo a 8 relè per carichi non dimmerabili: persiane e luci on/off.\nNessun feedback di posizione per le persiane (HA usa un timer di 35 s).\nQuali persiane/carichi su quale modulo: da mappare.",
  "specs": [
   {
    "k": "Cresnet ID",
    "v": "0E"
   },
   {
    "k": "Canali",
    "v": "8 relè"
   },
   {
    "k": "Carico max",
    "v": "10 A incandescenza · 5 A fluorescenti · motori 1/2 HP per canale"
   },
   {
    "k": "Tensione",
    "v": "120–240 V AC"
   }
  ],
  "log": [],
  "photos": [],
  "id": "crestron-din-8sw8-0e",
  "title": "DIN-8SW8 n.3 (Cresnet ID 0E)",
  "room": "Quadro elettrico",
  "ctrl": {
   "tipo": "Modulo DIN",
   "modulo": "Cresnet ID 0E"
  },
  "rel": []
 },
 {
  "cat": "domotica",
  "brand": "Crestron",
  "model": "CNWM-LT9 (CN-LTPAK)",
  "code": "",
  "status": "ok",
  "tags": [
   "crestron",
   "domotica",
   "tastierini"
  ],
  "notes": "17 pulsantiere a muro, tutte sulla Cresnet del DIN-AP2 (nessuna dipende dall'MC2E).\nAlcune scene (es. dodo + coni in camera) partono da preset dei tastierini e non hanno una join EISC dedicata: da catturare.\nObiettivo: far leggere ad HA le pressioni dei tasti, così tutta la logica sta in HA.",
  "specs": [
   {
    "k": "Cresnet ID",
    "v": "10, 11, 12, 13 · A0–A9 · B0, B1, B2"
   },
   {
    "k": "Quantità",
    "v": "17"
   }
  ],
  "log": [],
  "photos": [],
  "id": "crestron-tastierini",
  "title": "Tastierini a muro CNWM-LT9 (17)",
  "room": "Tutta la casa",
  "rel": []
 },
 {
  "cat": "domotica",
  "brand": "Crestron",
  "model": "CHV-TSTATA",
  "code": "",
  "status": "ok",
  "tags": [
   "crestron",
   "domotica",
   "clima"
  ],
  "notes": "Termostato Crestron sulla Cresnet dell'AP2 (ID 2A). Integrazione in Home Assistant: da fare.",
  "specs": [
   {
    "k": "Cresnet ID",
    "v": "2A"
   },
   {
    "k": "Firmware",
    "v": "CHV-TSTAT/CHV-THSTAT v2.0"
   }
  ],
  "log": [],
  "photos": [],
  "id": "crestron-termostato",
  "title": "Termostato CHV-TSTATA",
  "room": "Tutta la casa",
  "rel": [
   "clima-termosifoni"
  ]
 },
 {
  "cat": "domotica",
  "brand": "Raspberry Pi / Home Assistant",
  "model": "Raspberry Pi 5 + GeeekPi NVDAC HAT · HAOS",
  "code": "",
  "status": "ok",
  "tags": [
   "home assistant",
   "domotica",
   "mqtt"
  ],
  "notes": "Centro della domotica: comanda luci e persiane (via AP2 o AADS), TV, audio, clima Daikin, telecamere.\nHAOS: la scheda SD serve sempre per l'avvio, i dati stanno sull'NVMe.\nBridge Python MQTT: client_id stabile «bridge_<nomefile>», clean_session=False; avvio con avvia_tutto.sh (stack AADS) o avvia_tutto_ap2.sh (stack AP2): ognuno ferma l'altro.\npaho-mqtt installato da .whl locale (/config/etc) all'avvio, perché HAOS non lo conserva.\nEntità: light.crestron_<device>_<object_id>; le entità esposte ad Alexa hanno l'etichetta matter_expose (Matterbridge).\nPromemoria: pulizia periodica di immagini Docker, log e entità orfane.",
  "specs": [
   {
    "k": "IP",
    "v": "192.168.1.186"
   },
   {
    "k": "Hardware",
    "v": "Raspberry Pi 5 · GeeekPi NVDAC HAT (NVMe + DAC PCM5122)"
   },
   {
    "k": "Overlay audio",
    "v": "dtoverlay=hifiberry-dacplus-std (overlay_prefix=slot-A/overlays/)"
   },
   {
    "k": "Sensori",
    "v": "DHT22/AM2302 su GPIO4 (temperatura e umidità rack) · rack_dht22.py"
   },
   {
    "k": "Script Crestron",
    "v": "/config/scripts (stack AADS) · /config/scripts_AP2 (stack AP2: luci, persiane, scene, sistema)"
   },
   {
    "k": "Dashboard",
    "v": "plancia_luci · plancia_persiane · plancia_tv · scripts_tvquick · telecomando"
   },
   {
    "k": "Integrazioni",
    "v": "MQTT · Daikin Onecta · Reolink (go2rtc) · Sony Bravia · ADB · Fire TV · Alexa Media Player · Telegram bot · Ping (presenza)"
   },
   {
    "k": "Add-on",
    "v": "SSH & Web Terminal · Music Assistant · Squeezelite · OwnTone (AirPlay) · Matterbridge · Tailscale"
   }
  ],
  "log": [],
  "photos": [],
  "id": "home-assistant",
  "title": "Home Assistant – Raspberry Pi 5",
  "room": "Rack / quadro",
  "rel": [
   "crestron-sistema"
  ]
 },
 {
  "id": "rack-dht22-alto",
  "cat": "rack",
  "title": "Sensore temperatura/umidità (alto)",
  "brand": "Aosong",
  "model": "DHT22 / AM2302",
  "room": "Rack / quadro",
  "status": "ok",
  "notes": "Collegato al GPIO4 del Raspberry Pi 5 (Home Assistant). Posizione prevista U1: oggi è sul ripiano a metà rack.",
  "specs": [],
  "tags": [
   "rack",
   "sensore"
  ],
  "log": [],
  "photos": [],
  "rack": {
   "id": "sx",
   "side": "fronte",
   "u": 1,
   "h": 1
  }
 },
 {
  "id": "rack-extron",
  "cat": "rack",
  "title": "Matrice AV Extron MAV 88",
  "brand": "Extron",
  "model": "MAV 88 AV",
  "room": "Rack / quadro",
  "status": "ok",
  "notes": "Matrice composita (SD) 8×8. Ingressi: 2 ricevitori tivùsat/SAT. Uscite: Studio, Camera, Cucina, Bagno padronale (video composito + audio L/R).\nSolo seriale (comandi SIS): oggi via MC2E/ST-COM, in futuro da Home Assistant con adattatore USB-RS232 FTDI.",
  "specs": [],
  "tags": [
   "rack"
  ],
  "log": [],
  "photos": [],
  "rack": {
   "id": "sx",
   "side": "fronte",
   "u": 5,
   "h": 1
  }
 },
 {
  "id": "rack-nvr",
  "cat": "rack",
  "title": "NVR telecamere Reolink",
  "brand": "Reolink",
  "model": "RLN8-410",
  "room": "Rack / quadro",
  "status": "ok",
  "notes": "6 telecamere: 4 collegate direttamente in PoE, 1 cavo verso lo switch PoE in cucina (telecamere Cucina e Terrazzo).",
  "specs": [],
  "tags": [
   "rack"
  ],
  "log": [],
  "photos": [],
  "rack": {
   "id": "sx",
   "side": "fronte",
   "u": 9,
   "h": 2
  },
  "ctrl": {
   "ip": "192.168.1.64"
  }
 },
 {
  "id": "rack-ican",
  "cat": "rack",
  "title": "Ricevitore tivùsat",
  "brand": "Telesystem",
  "model": "i-CAN 4000S",
  "room": "Rack / quadro",
  "status": "ok",
  "notes": "Unicable user band 2 (1420 MHz). Il secondo ricevitore resta di scorta (user band 1).",
  "specs": [],
  "tags": [
   "rack"
  ],
  "log": [],
  "photos": [],
  "rack": {
   "id": "sx",
   "side": "fronte",
   "u": 12,
   "h": 2
  }
 },
 {
  "id": "rack-sunray4",
  "cat": "rack",
  "title": "Decoder Sunray4 (Dreambox)",
  "brand": "Sunray",
  "model": "Sunray4 – OpenPLi 6.0",
  "room": "Rack / quadro",
  "status": "ok",
  "notes": "Stesso cavo SAT tramite partitore, Unicable user band 3.",
  "specs": [],
  "tags": [
   "rack"
  ],
  "log": [],
  "photos": [],
  "rack": {
   "id": "sx",
   "side": "fronte",
   "u": 12,
   "h": 2
  }
 },
 {
  "id": "rack-appletv",
  "cat": "rack",
  "title": "Apple TV",
  "brand": "Apple",
  "model": "Apple TV",
  "room": "Rack / quadro",
  "status": "ok",
  "notes": "",
  "specs": [],
  "tags": [
   "rack"
  ],
  "log": [],
  "photos": [],
  "rack": {
   "id": "sx",
   "side": "fronte",
   "u": 12,
   "h": 2
  }
 },
 {
  "id": "rack-firestick",
  "cat": "rack",
  "title": "Fire TV Stick",
  "brand": "Amazon",
  "model": "Fire TV Stick",
  "room": "Rack / quadro",
  "status": "ok",
  "notes": "",
  "specs": [],
  "tags": [
   "rack"
  ],
  "log": [],
  "photos": [],
  "rack": {
   "id": "sx",
   "side": "fronte",
   "u": 12,
   "h": 2
  }
 },
 {
  "id": "rack-ripartitori",
  "cat": "rack",
  "title": "Ripartitori antenna e SAT",
  "brand": "Fracarro",
  "model": "MXST 226400 (previsto)",
  "room": "Rack / quadro",
  "status": "ok",
  "notes": "Distribuzione DTT + SAT alle 4 stanze con TV.",
  "specs": [],
  "tags": [
   "rack"
  ],
  "log": [],
  "photos": [],
  "rack": {
   "id": "sx",
   "side": "fronte",
   "u": 12,
   "h": 2
  }
 },
 {
  "id": "rack-brovi",
  "cat": "rack",
  "title": "Router 5G Brovi (internet)",
  "brand": "Brovi",
  "model": "H155-386 5G CPE",
  "room": "Rack / quadro",
  "status": "ok",
  "notes": "Gateway internet con SIM, WiFi 6. Alto 181 mm: serve spazio sopra il ripiano.",
  "specs": [],
  "tags": [
   "rack"
  ],
  "log": [],
  "photos": [],
  "rack": {
   "id": "sx",
   "side": "fronte",
   "u": 16,
   "h": 5
  }
 },
 {
  "id": "rack-tenda",
  "cat": "rack",
  "title": "Router Tenda",
  "brand": "Tenda",
  "model": "AC10U AC1200",
  "room": "Rack / quadro",
  "status": "ok",
  "notes": "",
  "specs": [],
  "tags": [
   "rack"
  ],
  "log": [],
  "photos": [],
  "rack": {
   "id": "sx",
   "side": "fronte",
   "u": 16,
   "h": 5
  }
 },
 {
  "id": "rack-dht22-denon",
  "cat": "rack",
  "title": "Sensore temperatura/umidità (sopra il Denon)",
  "brand": "Aosong",
  "model": "DHT22 / AM2302",
  "room": "Rack / quadro",
  "status": "da-fare",
  "notes": "Secondo sensore: misura l'aria calda subito sopra il Denon.",
  "specs": [],
  "tags": [
   "rack",
   "sensore"
  ],
  "log": [],
  "photos": [],
  "rack": {
   "id": "sx",
   "side": "fronte",
   "u": 22,
   "h": 1
  }
 },
 {
  "id": "rack-denon",
  "cat": "rack",
  "title": "Sintoamplificatore Denon (Salone 5.1)",
  "brand": "Denon",
  "model": "AVR-X1800H DAB",
  "room": "Rack / quadro",
  "status": "da-comprare",
  "notes": "Sostituisce il Rotel RSX-1550: 5.1 del salone sulle casse esistenti, radio DAB/FM, HEOS, controllo da Home Assistant.",
  "specs": [],
  "tags": [
   "rack"
  ],
  "log": [],
  "photos": [],
  "rack": {
   "id": "sx",
   "side": "fronte",
   "u": 23,
   "h": 5
  }
 },
 {
  "id": "rack-dax88",
  "cat": "rack",
  "title": "Amplificatore multiroom Dayton DAX88",
  "brand": "Dayton Audio",
  "model": "DAX88",
  "room": "Rack / quadro",
  "status": "da-comprare",
  "notes": "Sostituisce l'audio dell'AADS: zone Studio, Cucina, Camera padronale, Bagno padronale, Terrazzo, Bagno salone (pre-out 7-8).\nSpegnerlo la notte con una presa smart (standby circa 23 W).",
  "specs": [],
  "tags": [
   "rack"
  ],
  "log": [],
  "photos": [],
  "rack": {
   "id": "sx",
   "side": "fronte",
   "u": 31,
   "h": 3
  }
 },
 {
  "id": "rack-switch",
  "cat": "rack",
  "title": "Switch di rete D-Link 16 porte",
  "brand": "D-Link",
  "model": "DGS-1016D",
  "room": "Rack / quadro",
  "status": "ok",
  "notes": "Montato sui montanti posteriori. Unità (U) da confermare.",
  "specs": [],
  "tags": [
   "rack"
  ],
  "log": [],
  "photos": [],
  "rack": {
   "id": "sx",
   "side": "retro"
  }
 },
 {
  "id": "rack-ciabatta-14",
  "cat": "rack",
  "title": "Ciabatta retro (carichi leggeri)",
  "brand": "",
  "model": "",
  "room": "Rack / quadro",
  "status": "ok",
  "notes": "Rete, Extron, ricevitori, Raspberry Pi.",
  "specs": [],
  "tags": [
   "rack"
  ],
  "log": [],
  "photos": [],
  "rack": {
   "id": "sx",
   "side": "retro",
   "u": 14,
   "h": 1
  }
 },
 {
  "id": "rack-ciabatta-22",
  "cat": "rack",
  "title": "Ciabatta retro (Denon)",
  "brand": "",
  "model": "",
  "room": "Rack / quadro",
  "status": "ok",
  "notes": "",
  "specs": [],
  "tags": [
   "rack"
  ],
  "log": [],
  "photos": [],
  "rack": {
   "id": "sx",
   "side": "retro",
   "u": 22,
   "h": 1
  }
 },
 {
  "id": "rack-rotel",
  "cat": "rack",
  "title": "Sintoamplificatore Rotel",
  "brand": "Rotel",
  "model": "RSX-1550",
  "room": "Rack / quadro",
  "status": "da-verificare",
  "notes": "Esce dal rack quando arriva il Denon (circa 100 W a riposo).",
  "specs": [],
  "tags": [
   "rack"
  ],
  "log": [],
  "photos": [],
  "rack": {
   "id": "sx",
   "side": "fronte"
  }
 },
 {
  "id": "rack-sony-cbx",
  "cat": "rack",
  "title": "Sony CBX-H11 (accensione TV salone)",
  "brand": "Sony",
  "model": "CBX-H11/1",
  "room": "Rack / quadro",
  "status": "ok",
  "notes": "Tra l'uscita HDMI del Rotel e la TV del salone, comandato dall'ST-COM: accende la TV e passa il segnale HDMI.",
  "specs": [],
  "tags": [
   "rack"
  ],
  "log": [],
  "photos": [],
  "rack": {
   "id": "sx",
   "side": "fronte"
  }
 },
 {
  "id": "rack-aironet",
  "cat": "rack",
  "title": "Access point Cisco (WiFi «crestron»)",
  "brand": "Cisco",
  "model": "Aironet 1240AG",
  "room": "Rack / quadro",
  "status": "da-verificare",
  "notes": "WiFi dedicato Crestron. L'iPad funziona anche sul WiFi normale: probabilmente non serve più.",
  "specs": [],
  "tags": [
   "rack"
  ],
  "log": [],
  "photos": [],
  "rack": {
   "id": "sx",
   "side": "fronte"
  },
  "ctrl": {
   "ip": "192.168.1.2"
  }
 }
];
