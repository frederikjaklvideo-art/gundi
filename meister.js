/* EXAKT Planer – Profi-Tutorial nur für Freddy. Startet ausschließlich mit dem eigenen Tutorial-Code
   (nur als Hash hier gespeichert). Führt mit Pfeilen durch die ganze App, Schritt für Schritt,
   inklusive „Hinter den Kulissen“ – Wissen, das nur der Bauherr der App braucht. */
'use strict';

const MEISTER_HASH = 'e60e57866494d5257188e4c403811a3ee1c96705441a71db3d5f73b1616316e8';
async function isMeisterCode(c) { return /^\d{4}$/.test(c) && (await sha256hex('gundi-meister:' + c)) === MEISTER_HASH; }

function meisterSteps() {
  // Immer am Beispielprojekt erklären – nie im echten Projekt herumklicken
  if (!projects().some(x => x.name.startsWith('Beispiel'))) loadDemo();
  const pid = firstProjectId(), P = t => `#p/${pid}/${t}`;
  return [
    { ch: 'Start', t: 'Profi-Tutorial', d: 'Die ganze App in deiner Reihenfolge: einrichten, einen Dreh planen, drehen, posten. Ca. 10 Minuten.', route: '#start' },
    { ch: 'Grundaufbau', sel: '.logo', t: 'Du bist Chef', d: 'Du darfst alles. Moritz (Mitarbeiter) auch – außer Mitarbeiter-Codes vergeben. Models sehen nur ihren Dreh.', route: '#start' },
    { ch: 'Grundaufbau', sel: ['#tabbar', '#side'], t: 'Die Leiste unten', d: 'Start · Projekte · Dreh-Knopf · Bibliothek · Mehr.', route: '#start' },
    { ch: 'Grundaufbau', sel: '#btn-menu', t: 'Menü', d: 'Hier findest du alles.', route: '#start' },
    { ch: 'Einrichten', sel: '[data-ls="gundi.ownerPhone"]', t: 'Deine Nummer', d: 'Einmal eintragen. Sie steckt in jedem Einladungslink.', route: '#mehr' },
    { ch: 'Einrichten', sel: '[data-act="backup"]', t: 'Sicherung', d: 'Daten liegen nur auf diesem Gerät. Ab und zu sichern.', route: '#mehr' },
    { ch: 'Einrichten', sel: ['[data-form="new-code"]', '#view'], t: 'Moritz einladen', d: 'Name „Moritz“, Rolle Mitarbeiter, Code erstellen, Teilen.', route: '#zugang' },
    { ch: 'Einrichten', sel: ['[data-fx="loc-new"]', '#view'], t: 'Locations', d: 'Einmal anlegen. ★ = Stammort, z. B. die Wortelstettenhalle.', route: '#lib/orte' },
    { ch: 'Einrichten', sel: ['[data-act="gear-new"]', '#view'], t: 'Equipment', d: 'Deine Lampen erscheinen danach im Setplan.', route: '#lib/gear' },
    { ch: 'Einrichten', sel: ['[data-fx="contact-new"]', '#view'], t: 'Kontakte', d: 'Deine Datenbank. Jedes Model mit Steckbrief landet hier.', route: '#lib/kontakte' },
    { ch: 'Start', sel: ['.hero', '.empty'], t: 'Nächster Dreh', d: 'Tage bis zum Dreh und wie weit du vorbereitet bist.', route: '#start' },
    { ch: 'Start', sel: '[data-fxform="idea-add"]', t: 'Idee festhalten', d: 'Eintippen, fertig. Wird eine Idee reif: Projekt daraus.', route: '#start' },
    { ch: 'Ein Dreh', sel: '[data-act="new-project"]', t: '1. Projekt anlegen', d: 'Name, Datum, Format, Drehort. Jeder Dreh = ein Projekt.', route: '#start' },
    { ch: 'Ein Dreh', sel: '.next-up', t: 'Als Nächstes', d: 'Die App sagt dir immer, was jetzt dran ist.', route: P('ueberblick') },
    { ch: 'Ein Dreh', sel: ['.phase-switch', '#side .side-group'], t: '4 Phasen', d: 'Planen → Organisieren → Drehen → Danach. Jede hat ihre Farbe.', route: P('ueberblick') },
    { ch: 'Ein Dreh', sel: 'details.more', t: 'Details & Links', d: 'Idee, Notizen und der Drive-Ordner.', route: P('ueberblick') },
    { ch: 'Planen', sel: '[data-act="board-add"]', t: 'Moodboard', d: 'Sammle den Look: Bilder, Links, Farben.', route: P('board') },
    { ch: 'Planen', sel: '[data-act="new-shot"]', t: 'Shots', d: 'Antippen, was passiert – die Skizze zeichnet sich selbst.', route: P('shots') },
    { ch: 'Planen', sel: '.seg:has([data-act="shot-view"])', t: 'Storyboard', d: 'Alle Skizzen wie im Film. Auch als PDF.', route: P('shots') },
    { ch: 'Planen', sel: '.sp-wrap', t: 'Setplan', d: 'Am Handy: Kulisse wählen, mit ＋ Licht hinstellen, antippen zum Bearbeiten.', route: P('setplan') },
    { ch: 'Planen', sel: ['.loc-pick', '.proj-body .card'], t: 'Location', d: 'Gespeicherte Location auswählen.', route: P('location') },
    { ch: 'Organisieren', sel: ['.dispo', '[data-act="new-day"]'], t: 'Dispo', d: 'Zeiten, Ablauf, Wetter, Krankenhaus. Teilen mit einem Tipp.', route: P('drehtag') },
    { ch: 'Organisieren', sel: '[data-act="person-new"]', t: 'Models einladen', d: 'Vorname eintragen → Einladen → per WhatsApp schicken.', route: P('personen') },
    { ch: 'Organisieren', t: 'Was das Model macht', d: 'Link antippen, App holen, Steckbrief ausfüllen. Fertig.', route: P('personen') },
    { ch: 'Organisieren', sel: ['.person-row', '.gear-row'], t: 'Person antippen', d: 'Alles auf einen Blick: Nummer, Essen, Allergien, Notfall.', route: P('personen') },
    { ch: 'Organisieren', sel: '.food-card', t: 'Essen am Set', d: 'Zählt automatisch, wer was isst.', route: P('personen') },
    { ch: 'Organisieren', sel: ['[data-act="pack-from-sp"]', '.pack-group'], t: 'Packliste', d: '„Aus dem Setplan“ – alle Lampen sind drin.', route: P('pack') },
    { ch: 'Organisieren', sel: ['[data-fx="tpl"]', '.proj-body .card'], t: 'Checks', d: 'Vorlage antippen, abhaken.', route: P('checks') },
    { ch: 'Drehtag', sel: ['.cur-shot', '.proj-body'], t: 'Dreh-Modus', d: 'Runder Knopf unten. Aktueller Shot mit Skizze.', route: P('set') },
    { ch: 'Drehtag', sel: ['.take-btns', '.cur-shot'], t: 'Takes', d: 'Gut oder nochmal. Ein guter Take hakt den Shot ab.', route: P('set') },
    { ch: 'Danach', sel: ['.proj-body .card', '.proj-body'], t: 'Sichern', d: 'Karten erst formatieren, wenn alles doppelt gesichert ist.', route: P('backup') },
    { ch: 'Danach', sel: ['[data-fx="deliv-new"]', '.proj-body'], t: 'Schnitt', d: 'Jedes Video mit Status und Feedback.', route: P('post') },
    { ch: 'Danach', sel: ['[data-fx="post-new"]', '.proj-body'], t: 'Posten', d: 'Wann welches Video online geht. Nach 2 Tagen Zahlen eintragen.', route: P('publish') },
    { ch: 'Danach', sel: ['.page-head', '#view h1'], t: 'Auswertung', d: 'Welche Hooks und Uhrzeiten am besten laufen.', route: '#auswertung' },
    { ch: 'Hinter den Kulissen', t: 'Daten', d: 'Alles liegt auf dem Gerät. Gemeinsam mit Moritz erst mit Supabase.', route: '#mehr' },
    { ch: 'Hinter den Kulissen', t: 'Updates & Codes', d: 'Updates kommen von selbst. Chef- und Tutorial-Code nie weitergeben.', route: '#mehr' },
    { ch: 'Dein Ablauf', t: 'So planst du einen Dreh', d: 'Projekt → Shots → Setplan → Models einladen → Packliste → Dreh-Modus → Sichern → Posten.', route: '#start' },
    { ch: 'Ende', t: 'Fertig', d: 'Nochmal starten: Mehr → „Code eingeben“.', route: '#start', last: true },
  ].map(s => Object.assign({ next: true }, s));
}
function startMeister() {
  if (getRole() !== 'chef') return;
  closeSheet();
  setTimeout(() => runCoach('team', null, meisterSteps(), 'gundi.meisterDone', { full: true, force: true }), 300);
}
