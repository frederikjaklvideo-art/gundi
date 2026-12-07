/* EXAKT Planer – Profi-Tutorial nur für Freddy. Startet ausschließlich mit dem eigenen Tutorial-Code
   (nur als Hash hier gespeichert). Führt mit Pfeilen durch die ganze App, Schritt für Schritt,
   inklusive „Hinter den Kulissen“ – Wissen, das nur der Bauherr der App braucht. */
'use strict';

const MEISTER_HASH = 'e60e57866494d5257188e4c403811a3ee1c96705441a71db3d5f73b1616316e8';
async function isMeisterCode(c) { return /^\d{4}$/.test(c) && (await sha256hex('gundi-meister:' + c)) === MEISTER_HASH; }

function meisterSteps() {
  // Immer am Beispielprojekt erklären – nie im echten Projekt herumklicken
  const pickDemo = () => projects().filter(x => x.name.startsWith('Beispiel')).sort((a, b) => shotsOf(b.id).length - shotsOf(a.id).length)[0];
  let demo = pickDemo();
  if (!demo || !shotsOf(demo.id).length) { loadDemo(); demo = pickDemo(); }
  const pid = demo ? demo.id : firstProjectId(), P = t => `#p/${pid}/${t}`;
  const model = () => peopleOf(pid).find(x => x.role === 'Model / Darsteller') || peopleOf(pid)[0];
  const shot = () => shotsOf(pid)[0];
  return [
    // ---------- Start ----------
    { ch: 'Start', t: 'Das große Tutorial', d: 'Die ganze App, Teil für Teil. Ca. 20 Minuten. Mit „Zurück“ kannst du jederzeit zurück.', route: '#start' },
    { ch: 'Start', t: 'So läuft es', d: 'Erst der Aufbau, dann einmal ein ganzes Projekt: planen, organisieren, drehen, danach.', route: '#start' },
    { ch: 'Start', t: 'Keine Sorge', d: 'Alles passiert im Beispielprojekt. Deine echten Projekte bleiben unberührt.', route: '#start' },

    // ---------- Aufbau ----------
    { ch: 'Aufbau', sel: '.logo', t: 'Du bist Chef', d: 'Mit deinem Chef-Code darfst du alles. Oben steht CHEF.', route: '#start' },
    { ch: 'Aufbau', t: 'Drei Rollen', d: 'Chef (du) · Mitarbeiter (Moritz) · Model. Jeder sieht nur, was er braucht.', route: '#start' },
    { ch: 'Aufbau', t: 'Moritz', d: 'Kann alles wie du – nur keine Mitarbeiter-Codes vergeben.', route: '#start' },
    { ch: 'Aufbau', t: 'Models', d: 'Sehen nur ihre Einladung: Termin, Ort, Ablauf, Krankenhaus. Sonst nichts.', route: '#start' },
    { ch: 'Aufbau', sel: ['#tabbar', '#side'], t: 'Die Leiste unten', d: 'Fünf Knöpfe. Damit kommst du überall hin.', route: '#start' },
    { ch: 'Aufbau', sel: ['#tabbar a[href="#start"]', '#side a.nav-link[href="#start"]'], t: 'Start', d: 'Dein Überblick: nächster Termin, Ideen, was ansteht.', route: '#start' },
    { ch: 'Aufbau', sel: ['#tabbar a[href="#projekte"]', '#side a.nav-link[href="#projekte"]'], t: 'Projekte', d: 'Jeder Dreh, jedes Shooting = ein Projekt.', route: '#start' },
    { ch: 'Aufbau', sel: ['#tabbar a.dreh', '#side .nav-link'], t: 'Runder Knopf', d: 'Am Drehtag: ein Tipp, und du bist im Dreh-Modus.', route: '#start' },
    { ch: 'Aufbau', sel: ['#tabbar a[href="#lib"]', '#side a.nav-link[href="#lib"]'], t: 'Bibliothek', d: 'Was du in jedem Projekt brauchst: Kontakte, Locations, Equipment …', route: '#start' },
    { ch: 'Aufbau', sel: ['#tabbar a[href="#mehr"]', '#side a.nav-link[href="#mehr"]'], t: 'Mehr', d: 'Einstellungen, Team-Konto, Codes, Sicherung, Hilfe.', route: '#start' },
    { ch: 'Aufbau', sel: '#btn-menu', t: 'Menü ☰', d: 'Alles auf einer Seite. Auch „Neu“: Projekt, Idee, Kontakt, Location.', route: '#start' },
    { ch: 'Aufbau', sel: ['[data-act="theme"]', '#btn-theme', 'header button[aria-label*="dunkel"]'], t: 'Hell / Dunkel', d: 'Mond-Knopf oben rechts.', route: '#start' },
    { ch: 'Aufbau', t: 'Das i', d: 'Auf jeder Seite erklärt das i den Bereich in einem Satz.', route: '#start' },

    // ---------- Einrichten ----------
    { ch: 'Einrichten', sel: ['.sb-mini', '[data-form="sb-login"]'], t: 'Team-Konto', d: 'Einmal anmelden. Dann kommen die Steckbriefe der Models von selbst.', route: '#mehr' },
    { ch: 'Einrichten', sel: ['.angaben', '[data-ls="gundi.ownerPhone"]'], t: 'Deine Nummer', d: 'Steht in jeder Einladung – für Rückfragen der Models.', route: '#mehr' },
    { ch: 'Einrichten', sel: '.angaben', t: 'Absender', d: 'Dein Name in Einladungen: „Einladung von Freddy“. Sind beide drin, klappt die Karte zu.', route: '#mehr' },
    { ch: 'Einrichten', sel: '[data-fx="tour"]', t: 'Tutorials', d: 'Kurzes Tutorial nochmal ansehen.', route: '#mehr' },
    { ch: 'Einrichten', sel: '[data-act="tips-toggle"]', t: 'Kurz-Tipps', d: 'Beim ersten Öffnen eines Bereichs zeigt die App die wichtigsten Knöpfe.', route: '#mehr' },
    { ch: 'Einrichten', sel: '[data-fx="preview-model"]', t: 'Als Model ansehen', d: 'Zeigt dir genau, was ein Model sieht.', route: '#mehr' },
    { ch: 'Einrichten', sel: '[data-act="backup"]', t: 'Sicherung', d: 'Projekte liegen auf diesem Handy. Ab und zu „Sichern“ – z. B. nach Drive.', route: '#mehr' },
    { ch: 'Einrichten', sel: ['[data-form="new-code"]', '#view'], t: 'Zugänge & Codes', d: 'Hier machst du Codes für Moritz und Models.', route: '#zugang' },
    { ch: 'Einrichten', sel: ['[data-form="new-code"]', '#view'], t: 'Moritz einladen', d: 'Name „Moritz“, Rolle Mitarbeiter, erstellen, teilen. Fertig.', route: '#zugang' },
    { ch: 'Einrichten', sel: ['.sb-mini', '[data-form="sb-login"]', '#view'], t: 'Gemeinsam arbeiten', d: 'Beide ein Team-Konto anlegen. Dann Zugänge → „Moritz freischalten“, er tippt den Code ein.', route: '#mehr' },
    { ch: 'Einrichten', t: 'Model-Codes', d: 'Brauchst du selten: Beim Einladen macht die App für jedes Model automatisch einen.', route: '#zugang' },

    // ---------- Bibliothek ----------
    { ch: 'Bibliothek', t: 'Bibliothek', d: 'Alles, was du immer wieder brauchst. Einmal anlegen, in jedem Projekt nutzen.', route: '#lib/ideen' },
    { ch: 'Bibliothek', sel: ['[data-fxform="idea-add"]', '#view'], t: 'Ideen', d: 'Einfall? Eintippen. Wird er reif: „Projekt daraus“.', route: '#lib/ideen' },
    { ch: 'Bibliothek', sel: ['[data-fx="contact-new"]', '#view'], t: 'Kontakte', d: 'Deine Datenbank. Jedes Model mit Steckbrief landet hier automatisch.', route: '#lib/kontakte' },
    { ch: 'Bibliothek', sel: ['.gear-row', '#view'], t: 'Kontakt antippen', d: 'Nummer, Essen, Allergien, Notfall – und in welchen Projekten die Person war.', route: '#lib/kontakte' },
    { ch: 'Bibliothek', sel: ['[data-fx="loc-new"]', '#view'], t: 'Locations', d: 'Adresse, Parken, Ansprechpartner, Fotos. ★ = Stammort.', route: '#lib/orte' },
    { ch: 'Bibliothek', t: 'Stammort', d: 'Die Wortelstettenhalle als ★ – dann ist sie bei neuen Projekten schon gewählt.', route: '#lib/orte' },
    { ch: 'Bibliothek', sel: ['[data-act="ref-add"]', '#view'], t: 'Referenzen', d: 'Screenshots von Looks und Videos, die dir gefallen. Mit Stichworten.', route: '#lib/refs' },
    { ch: 'Bibliothek', sel: ['[data-fx="music-new"]', '#view'], t: 'Musik', d: 'Sounds und Songs merken – mit Stimmung und Link.', route: '#lib/musik' },
    { ch: 'Bibliothek', sel: ['[data-act="gear-new"]', '#view'], t: 'Equipment', d: 'Deine Lampen, Kamera, Stative. Lampen erscheinen danach im Setplan.', route: '#lib/gear' },

    // ---------- Startseite ----------
    { ch: 'Startseite', sel: ['.hero', '.empty', '#view h1'], t: 'Begrüßung', d: 'Nächster Termin, Tage bis dahin, wie weit du bist.', route: '#start' },
    { ch: 'Startseite', sel: ['.tiles', '#view'], t: 'Kacheln', d: 'Schnell rein: Projekte, Bibliothek, Dreh.', route: '#start' },
    { ch: 'Startseite', sel: ['[data-fxform="idea-add"]', '#view'], t: 'Idee festhalten', d: 'Direkt auf der Startseite. Eintippen, Enter.', route: '#start' },

    // ---------- Neues Projekt ----------
    { ch: 'Neues Projekt', sel: '[data-act="new-project"]', t: 'Projekt anlegen', d: 'Hier startet jeder Dreh. Ich öffne es dir.', route: '#projekte' },
    { ch: 'Neues Projekt', run: () => newProjectSheet(), sel: '.sheet .art-pick', t: 'Video, Fotos oder Beides', d: 'Das Wichtigste zuerst. Davon hängt der ganze Plan ab.', route: '#projekte' },
    { ch: 'Neues Projekt', keepSheet: true, sel: '.sheet .art-pick', t: 'Was ändert sich?', d: 'Fotos: Shots mit Outfit und Bildanzahl, Shooting-Modus, Bildpakete statt Schnitt.' },
    { ch: 'Neues Projekt', keepSheet: true, sel: '.sheet [name=name]', t: 'Name', d: 'Kurz und klar: „Januar-Drop“, „Hoodie-Shooting“.' },
    { ch: 'Neues Projekt', keepSheet: true, sel: '.sheet [name=date]', t: 'Termin', d: 'Der Drehtag. Daraus macht die App die Dispo.' },
    { ch: 'Neues Projekt', keepSheet: true, sel: '.sheet [name=format]', t: 'Format', d: 'Hochkant (TikTok, Reels) oder quer.' },
    { ch: 'Neues Projekt', keepSheet: true, sel: ['.sheet [name=_loc]', '.sheet .field'], t: 'Drehort', d: 'Gespeicherte Location antippen – Adresse kommt automatisch mit.' },
    { ch: 'Neues Projekt', keepSheet: true, sel: '.sheet [name=tpl]', t: 'Grundcheck', d: 'Fertige Checkliste gleich dazu. Angehakt lassen.' },

    // ---------- Im Projekt ----------
    { ch: 'Im Projekt', sel: ['.proj-head', '#view h1'], t: 'Projektkopf', d: 'Name, Termin, Format. Der Stand (Planung, Dreh, Schnitt) rechnet sich selbst aus.', route: P('ueberblick') },
    { ch: 'Im Projekt', sel: '[data-act="proj-menu"]', t: '⋯ Menü', d: 'Umbenennen, duplizieren, abschließen oder löschen.', route: P('ueberblick') },
    { ch: 'Im Projekt', sel: '.art-chip', t: 'Art ändern', d: 'Antippen: Video, Fotos oder Beides. Es geht nichts verloren.', route: P('ueberblick') },
    { ch: 'Im Projekt', sel: ['.phase-switch', '#side .side-group'], t: '4 Phasen', d: 'Planen → Organisieren → Drehen → Danach. Jede hat ihre Farbe.', route: P('ueberblick') },
    { ch: 'Im Projekt', sel: ['.sub-chips', '#side .side-group'], t: 'Unterpunkte', d: 'Jede Phase hat Unterpunkte. Die Zahl zeigt, wie viel drin ist.', route: P('ueberblick') },
    { ch: 'Im Projekt', sel: '.sec-intro', t: 'Erklärzeile', d: 'Ein Satz, wofür der Bereich da ist.', route: P('ueberblick') },
    { ch: 'Im Projekt', sel: ['.next-up', '.proj-body .card'], t: 'Als Nächstes', d: 'Die App sagt dir immer, was jetzt dran ist. Antippen – du landest direkt dort.', route: P('ueberblick') },
    { ch: 'Im Projekt', sel: ['.road-card.now', '.road-card'], t: 'Fahrplan', d: 'Die umrandete Phase ist dran. Punkte = was fertig ist.', route: P('ueberblick') },
    { ch: 'Im Projekt', sel: ['details.more', '.proj-body'], t: 'Idee & Links', d: 'Idee und Ziel, Notizen, Drive-Ordner.', route: P('ueberblick') },

    // ---------- Planen ----------
    { ch: 'Planen', sel: ['[data-act="board-add"]', '.proj-body'], t: 'Moodboard', d: 'Den Look sammeln: Bilder, Links, Farben, Notizen.', route: P('board') },
    { ch: 'Planen', sel: ['[data-act="board-sec"]', '.proj-body'], t: 'Bereiche', d: 'Look, Location, Outfit – sortiert, damit es übersichtlich bleibt.', route: P('board') },
    { ch: 'Planen', sel: ['[data-act="new-shot"]', '.proj-body'], t: 'Shots', d: 'Die Liste, was gedreht wird. Bei mehreren Videos: erst „+ Video“, dann die Shots darin.', route: P('shots') },
    { ch: 'Planen', run: () => { const s = shot(); if (s) shotSheet(pid, s.id); else shotSheet(pid); }, sel: '.sheet [name=title]', t: 'Was passiert?', d: 'Ein Satz: „Pia zieht den Hoodie über“.', route: P('shots') },
    { ch: 'Planen', keepSheet: true, sel: ['.sheet #ref-box', '.sheet'], t: 'Referenzbild', d: 'Screenshot aus TikTok, Pinterest oder ein eigenes Foto – so sieht jeder, was gemeint ist.' },
    { ch: 'Planen', keepSheet: true, sel: '.sheet [data-k="size"]', t: 'Einstellungsgröße', d: 'Von Detail bis Weit.' },
    { ch: 'Planen', keepSheet: true, sel: ['.sheet [data-k="rig"]', '.sheet .sb-q'], t: 'Kamera', d: 'Stativ, Hand, Gimbal …' },
    { ch: 'Planen', keepSheet: true, sel: ['.sheet details.more', '.sheet'], t: 'Mehr', d: 'Dauer, Ton, Brennweite, Setplan-Aufbau.' },
    { ch: 'Planen', keepSheet: true, sel: ['.sheet #sh-dup', '.sheet #sh-ok'], t: 'Duplizieren', d: 'Ähnlicher Shot? Kopieren und nur ändern, was anders ist.' },
    { ch: 'Planen', sel: ['.order-btns', '.shot'], t: 'Reihenfolge', d: '▲▼ verschiebt Shots. Die Nummern passen sich an.', route: P('shots') },
    { ch: 'Planen', sel: ['[data-act="toggle-shot"]', '.shot'], t: 'Offen / gedreht', d: 'Antippen zum Abhaken. Am Set macht das der Dreh-Modus.', route: P('shots') },
    { ch: 'Planen', t: 'Setplan', d: 'Der Lichtplan. Am Handy öffnet er sich groß.', route: P('setplan') },
    { ch: 'Planen', t: 'Setplan: Start', d: 'Kulisse wählen: U-Form, L-Form, gerade Wand oder leer.', route: P('setplan') },
    { ch: 'Planen', t: 'Setplan: Dinge dazu', d: 'Unten rechts ＋: Lampe, Kamera, Person, Wand … antippen, steht im Plan.', route: P('setplan') },
    { ch: 'Planen', t: 'Setplan: Bearbeiten', d: 'Teil antippen: Helligkeit, Höhe, drehen, kopieren, löschen.', route: P('setplan') },
    { ch: 'Planen', t: 'Setplan: Licht', d: 'Jede Lampe hat ihre Farbe. Lampen über der Wand werfen Schatten.', route: P('setplan') },
    { ch: 'Planen', t: 'Setplan: Menü ⋯', d: 'Alles zeigen, Maßband, Lichtkegel, Bild speichern.', route: P('setplan') },
    { ch: 'Planen', t: 'Setplan: Zurück', d: 'Pfeil oben links – zurück zum Projekt. Gespeichert wird von selbst.', route: P('setplan') },
    { ch: 'Planen', sel: ['.loc-pick', '.proj-body .card', '.proj-body'], t: 'Location', d: 'Gespeicherte Location antippen. Adresse, Parken, Fotos kommen mit.', route: P('location') },

    // ---------- Organisieren ----------
    { ch: 'Organisieren', sel: ['[data-act="day-edit"]', '[data-act="new-day"]', '.dispo'], t: 'Dispo', d: 'Der Drehtag: Datum, Treffpunkt, Ende, Adresse, Ablauf.', route: P('drehtag') },
    { ch: 'Organisieren', sel: ['[data-act="day-edit"]', '[data-act="new-day"]'], t: 'Bearbeiten', d: 'Zeiten und Ablauf eintragen. Der Ablauf erscheint am Set als Zeitplan.', route: P('drehtag') },
    { ch: 'Organisieren', sel: ['[data-act="day-weather"]', '[data-act="day-edit"]', '.dispo'], t: 'Wetter & Sonne', d: 'Wetter und Sonnenuntergang für den Ort – mit einem Tipp.', route: P('drehtag') },
    { ch: 'Organisieren', sel: ['[data-act="day-hospital"]', '[data-act="day-edit"]', '.dispo'], t: 'Krankenhaus', d: 'Kommt von selbst aus der Location – oder hier suchen.', route: P('drehtag') },
    { ch: 'Organisieren', sel: ['[data-act="copy-dispo"]', '.dispo'], t: 'Dispo teilen', d: 'Als Text für die WhatsApp-Gruppe.', route: P('drehtag') },
    { ch: 'Organisieren', sel: ['[data-act="person-new"]', '.proj-body'], t: 'Personen', d: 'Hier kommen Models und Crew rein.', route: P('personen') },
    { ch: 'Organisieren', sel: ['[data-act="person-new"]', '.proj-body'], t: '+ Neu', d: 'Nur Vorname und Rolle. Den Rest füllt das Model selbst aus.', route: P('personen') },
    { ch: 'Organisieren', sel: ['[data-fx="contacts-pick"]', '.proj-body'], t: 'Aus Kontakten', d: 'Kennst du die Person schon? Mit einem Tipp dazuholen – Steckbrief inklusive.', route: P('personen') },
    { ch: 'Organisieren', sel: ['[data-fx="invite"]', '.person-row', '.proj-body'], t: 'Einladen', d: 'Nach dem Speichern öffnet sich das Einladen. Link per WhatsApp schicken.', route: P('personen') },
    { ch: 'Organisieren', t: 'Was das Model macht', d: 'Link antippen → Steckbrief ausfüllen → fertig. Kein Code, kein Konto.', route: P('personen') },
    { ch: 'Organisieren', t: 'Was das Model sieht', d: '„Einladung von Freddy“, Termin, Treffpunkt, Ort mit Route, Krankenhaus klein.', route: P('personen') },
    { ch: 'Organisieren', t: 'Steckbrief kommt an', d: 'Automatisch, ohne WhatsApp. „Steckbrief fehlt“ wird zu „Steckbrief ✓“.', route: P('personen') },
    { ch: 'Organisieren', sel: ['.food-card', '.proj-body'], t: 'Essen am Set', d: 'Zählt, wer was isst. Allergien stehen rot darunter.', route: P('personen') },
    { ch: 'Organisieren', run: () => { const m = model(); if (m) personCard(m.id); }, sel: ['.sheet .pc-row', '.sheet'], t: 'Person antippen', d: 'Alles auf einen Blick. Anrufen und WhatsApp mit einem Tipp.', route: P('personen') },
    { ch: 'Organisieren', sel: ['[data-fx="release"]', '[data-fx="release-view"]', '.person-row'], t: 'Einverständnis', d: 'Am Set unterschreibt das Model auf deinem Handy. Wird als Bild gespeichert.', route: P('personen') },
    { ch: 'Organisieren', sel: ['[data-fxform="task-add"]', '.proj-body'], t: 'Aufgaben', d: 'Wer muss was bis wann? Models sehen ihre Aufgaben in der Einladung.', route: P('aufgaben') },
    { ch: 'Organisieren', sel: ['[data-act="pack-from-sp"]', '.proj-body'], t: 'Packliste', d: '„Aus dem Setplan“ – alle Lampen sind drin. Oder aus dem Equipment.', route: P('pack') },
    { ch: 'Organisieren', sel: ['.pack-group', '.proj-body'], t: 'Abhaken', d: 'Beim Einpacken antippen. Kurz vorm Dreh erinnert dich die App, was fehlt.', route: P('pack') },
    { ch: 'Organisieren', sel: ['[data-fx="tpl"]', '.proj-body'], t: 'Checks', d: 'Vor dem Dreh, am Set, danach. Vorlage antippen, abhaken.', route: P('checks') },

    // ---------- Drehen ----------
    { ch: 'Drehen', sel: ['#tabbar a.dreh', '.phase-switch .dreh'], t: 'Am Drehtag', d: 'Runder Knopf unten – direkt in den Dreh-Modus.', route: P('set') },
    { ch: 'Drehen', sel: ['.dm-top', '.proj-body'], t: 'Oben', d: 'Uhr, Zeitplan-Stand und Dispo.', route: P('set') },
    { ch: 'Drehen', sel: ['.shot-strip', '.proj-body'], t: 'Shot-Leiste', d: 'Alle Shots als Nummern. ✓ = im Kasten. Antippen zum Springen.', route: P('set') },
    { ch: 'Drehen', sel: ['.cur-shot', '.proj-body'], t: 'Aktueller Shot', d: 'Referenzbild und alle Infos groß.', route: P('set') },
    { ch: 'Drehen', sel: ['.take-now', '.cur-shot'], t: 'Take-Zähler', d: 'Zeigt, welcher Take gerade dran ist. Zählt von selbst hoch.', route: P('set') },
    { ch: 'Drehen', sel: ['.take-btns', '.cur-shot'], t: 'Take gut / Nochmal', d: '↻ Nochmal = neuer Take. ✓ Take gut = nächster Shot. Im Schnitt siehst du, welcher gut war.', route: P('set') },
    { ch: 'Drehen', sel: ['#take-note', '.cur-shot'], t: 'Notiz', d: '„Fokus weich“, „bester Take“ – hilft später beim Schnitt.', route: P('set') },
    { ch: 'Drehen', sel: ['.next-shots', '.split'], t: 'Noch offen', d: 'Was noch fehlt. Am Ende: „Alles im Kasten“.', route: P('set') },
    { ch: 'Drehen', sel: ['.timeline', '.split'], t: 'Zeitplan', d: 'Der Ablauf aus der Dispo. Die aktuelle Zeile ist markiert.', route: P('set') },
    { ch: 'Drehen', sel: ['.sos', '.split'], t: 'Krankenhaus', d: 'Ganz unten: das nächste Krankenhaus mit Route.', route: P('set') },

    // ---------- Danach ----------
    { ch: 'Danach', sel: ['[data-fx="card-add"]', '.proj-body'], t: 'Sicherung', d: 'Jede Karte eintragen und abhaken: INTENSO und Drive. Erst dann formatieren.', route: P('backup') },
    { ch: 'Danach', sel: ['[data-fx="time-start"]', '[data-fx="time-pick"]', '.proj-body'], t: 'Zeit', d: 'Wie lange hat das Projekt gedauert? Für deine Preise wichtig.', route: P('backup') },
    { ch: 'Danach', sel: ['[data-fx="deliv-new"]', '.proj-body'], t: 'Schnitt & Lieferung', d: 'Oben die guten Takes. Darunter jedes Video: Stand, Versionen, Feedback.', route: P('post') },
    { ch: 'Danach', t: 'Feedback', d: 'Moritz sagt „bei 0:12 schneller“ – du trägst es mit Zeitcode ein und hakst ab.', route: P('post') },
    { ch: 'Danach', t: 'Liefer-Check', d: 'Format, Ton, Texte, Musikrechte, Freigabe – bevor es rausgeht.', route: P('post') },
    { ch: 'Danach', sel: ['[data-fx="post-new"]', '.proj-body'], t: 'Veröffentlichen', d: 'Wann geht welches Video online? Plattform, Datum, Hook, Caption.', route: P('publish') },
    { ch: 'Danach', sel: ['[data-fx="post-from"]', '[data-fx="post-new"]', '.proj-body'], t: 'Aus einem Video', d: 'Macht aus einem fertigen Video direkt einen Post.', route: P('publish') },
    { ch: 'Danach', t: 'Zahlen eintragen', d: 'Nach 2 Tagen: Aufrufe, Likes, Shares. Die App erinnert dich.', route: P('publish') },
    { ch: 'Danach', sel: ['.page-head', '#view h1'], t: 'Auswertung', d: 'Welche Hooks, Formate und Uhrzeiten am besten laufen.', route: '#auswertung' },

    // ---------- Hinter den Kulissen ----------
    { ch: 'Hinter den Kulissen', t: 'Wo liegen die Daten?', d: 'Projekte: auf deinem Handy. Steckbriefe: im Team-Speicher (Supabase).', route: '#mehr' },
    { ch: 'Hinter den Kulissen', t: 'Moritz und du', d: 'Mit Team-Konto seht ihr beide alle Projekte und Locations – und könnt in allen arbeiten.', route: '#mehr' },
    { ch: 'Hinter den Kulissen', t: 'Team-Speicher schläft', d: 'Nach ca. 1 Woche ohne Nutzung pausiert er. Dann kurz bei Supabase aufwecken.', route: '#mehr' },
    { ch: 'Hinter den Kulissen', t: 'Updates', d: 'Kommen von selbst. Neues App-Symbol: App einmal löschen und neu hinzufügen.', route: '#mehr' },
    { ch: 'Hinter den Kulissen', t: 'Codes', d: 'Chef-Code und Tutorial-Code nie weitergeben. Models brauchen keinen.', route: '#mehr' },

    // ---------- Dein Ablauf ----------
    { ch: 'Dein Ablauf', t: '1 · Planen', d: 'Projekt anlegen → Video/Fotos wählen → Moodboard → Shots → Setplan.', route: '#start' },
    { ch: 'Dein Ablauf', t: '2 · Organisieren', d: 'Dispo → Models einladen → Steckbriefe abwarten → Packliste → Checks.', route: '#start' },
    { ch: 'Dein Ablauf', t: '3 · Drehen', d: 'Runder Knopf → Shot für Shot abhaken → Einverständnis unterschreiben.', route: '#start' },
    { ch: 'Dein Ablauf', t: '4 · Danach', d: 'Sichern → Schnitt → Posten → nach 2 Tagen Zahlen eintragen.', route: '#start' },
    { ch: 'Ende', t: 'Fertig!', d: 'Nochmal starten: Mehr → „Code eingeben“ → Tutorial-Code.', route: '#start', last: true },
  ].map(s => Object.assign({ next: true }, s));
}
function startMeister() {
  if (getRole() !== 'chef') return;
  closeSheet(); document.querySelectorAll('.coach, .chef-hello').forEach(x => x.remove());
  setTimeout(() => runCoach('team', null, meisterSteps(), 'gundi.meisterDone', { full: true, force: true }), 300);
}

// ---------- Mitarbeiter-Tutorial (Moritz): ganze App, leicht erklärt, ohne Chef-Sachen ----------
function teamSteps() {
  const all = meisterSteps();
  const key = s => s.ch + '|' + s.t;
  // Was nur Freddy betrifft, fällt raus
  const drop = new Set(['Start|Das große Tutorial', 'Start|So läuft es', 'Aufbau|Du bist Chef', 'Aufbau|Drei Rollen', 'Aufbau|Moritz',
    'Einrichten|Team-Konto', 'Einrichten|Deine Nummer', 'Einrichten|Absender', 'Einrichten|Als Model ansehen', 'Einrichten|Sicherung', 'Einrichten|Zugänge & Codes',
    'Einrichten|Moritz einladen', 'Einrichten|Gemeinsam arbeiten', 'Einrichten|Model-Codes', 'Danach|Zeit', 'Ende|Fertig!',
    'Einrichten|Tutorials', 'Einrichten|Kurz-Tipps', 'Aufbau|Hell / Dunkel', 'Im Projekt|Erklärzeile', 'Planen|Setplan: Licht', 'Planen|Setplan: Menü ⋯', 'Startseite|Kacheln', 'Bibliothek|Stammort']);
  // Texte, die für Moritz anders heißen
  const say = {
    'Start|Keine Sorge': 'Alles passiert im Beispielprojekt. Du kannst nichts kaputt machen.',
    'Aufbau|Models': 'Models bekommen nur einen Link. Sie sehen ihren Termin, den Ort und den Ablauf. Sonst nichts.',
    'Aufbau|Start': 'Die Startseite: nächster Dreh, was ansteht, Kalender.',
    'Aufbau|Mehr': 'Team-Konto, Hilfe und deine Angaben.',
    'Aufbau|Das i': 'Unsicher? Auf jeder Seite gibt es ein kleines i. Antippen erklärt den Bereich in einem Satz.',
    'Bibliothek|Equipment': 'Lampen, Kamera, Stative. Die Lampen tauchen danach im Setplan auf.',
    'Organisieren|Was das Model sieht': 'Termin, Treffpunkt, Ort mit Route und das nächste Krankenhaus.',
    'Organisieren|Einverständnis': 'Am Set unterschreibt das Model auf dem Handy. Wird als Bild gespeichert.',
    'Danach|Feedback': 'Änderungswunsch? Mit Zeitcode eintragen, z. B. „bei 0:12 schneller“. Erledigt = abhaken.',
    'Danach|Zahlen eintragen': 'Zwei Tage nach dem Posten: Aufrufe, Likes, Shares eintragen. Die App erinnert daran.',
  };
  const head = [
    { ch: 'Start', t: `Hi${myName() ? ' ' + myName() : ''}! 👋`, d: 'Ich zeig dir jetzt die ganze App. Schritt für Schritt, ca. 20 Minuten. Nimm dir kurz Zeit.', route: '#start' },
    { ch: 'Start', t: 'So geht das Tutorial', d: 'Lies den Text und tipp auf „Weiter“. Mit „Zurück“ gehst du einen Schritt zurück.', route: '#start' },
    { ch: 'Start', t: 'Wofür die App da ist', d: 'Hier planen wir jeden Exakt-Dreh. Von der Idee über den Drehtag bis zum fertigen Video.', route: '#start' },
    { ch: 'Start', t: 'Was du machst', d: 'Du planst, organisierst und hakst am Set ab. Zugänge und Codes macht Freddy.', route: '#start' },
  ];
  const sync = [
    { ch: 'Gemeinsam', sel: ['.sb-mini', '[data-form="sb-login"]', '#view'], t: 'Team-Konto – ganz wichtig', d: 'Hier meldest du dich einmal mit E-Mail und Passwort an. Neu? „Neu registrieren“.', route: '#mehr' },
    { ch: 'Gemeinsam', sel: ['.sb-mini', '[data-form="sb-login"]', '#view'], t: 'Freischalten', d: 'Danach schickt dir Freddy einen Freischalt-Code. Den tippst du hier ein.', route: '#mehr' },
    { ch: 'Gemeinsam', t: 'Ab dann automatisch', d: 'Was du änderst, sieht Freddy nach ein paar Sekunden. Und du siehst alles von ihm.', route: '#mehr' },
    { ch: 'Gemeinsam', t: 'Ohne Netz?', d: 'Kein Problem. Die App merkt sich alles und schickt es, sobald du wieder Empfang hast.', route: '#mehr' },
  ];
  const tail = [
    { ch: 'Ende', t: 'Fragen?', d: 'Mehr → Hilfe. Oder das kleine i auf jeder Seite. Oder Freddy fragen.', route: '#start' },
    { ch: 'Ende', t: 'Fertig! 🎬', d: 'Nochmal ansehen: Menü ☰ → Tutorial.', route: '#start', last: true },
  ];
  const body = all.filter(s => !drop.has(key(s)) && s.ch !== 'Hinter den Kulissen' && s.ch !== 'Start' && s.ch !== 'Ende')
    .map(s => say[key(s)] ? Object.assign({}, s, { d: say[key(s)] }) : s);
  const keep = all.filter(s => key(s) === 'Start|Keine Sorge').map(s => Object.assign({}, s, { d: say[key(s)] }));
  return [...head, ...keep, ...body, ...sync, ...tail].map(s => Object.assign({ next: true }, s));
}
function startTeamTutorial() {
  if (getRole() !== 'team') return;
  closeSheet(); document.querySelectorAll('.coach').forEach(x => x.remove());
  setTimeout(() => runCoach('team', () => {
    // Danach keine Kurz-Tipps mehr pro Bereich – er hat alles schon gesehen
    localStorageSet('gundi.tour.team', '1');
    try { Object.keys(SECTION_TOURS).forEach(k => localStorageSet('gundi.st.' + k, '1')); } catch (e) { }
    go('#start'); render();
  }, teamSteps(), 'gundi.teamTutorial', { full: true, force: true, label: 'Tutorial' }), 300);
}
// Für Mitarbeiter ersetzt das große Tutorial das kurze
(function () {
  const base = showTour;
  showTour = function (role, then) { if (role === 'team' && getRole() === 'team') { startTeamTutorial(); return; } return base(role, then); };
})();
