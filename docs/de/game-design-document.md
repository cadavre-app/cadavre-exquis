# Cadavre Exquis – Game Design Document

**Version:** 1.0 (Entwurf) · **Stand:** 19.12.2026 · **Name:** Cadavre Exquis – Fortsetzung folgt … / to be continued …

Legende: **[E]** = entschieden · **[A]** = Annahme, noch nicht bestätigt · **[O]** = offen

---

## 1. Vision

Ein asynchrones Schreibspiel für bestehende Gruppen. Über die Woche entstehen gemeinsam absurde Geschichten, bei denen man immer nur den letzten Satz des Vorgängers kennt. Zu einem festen Termin werden alle Geschichten gemeinsam aufgelöst.

Positionierung: Live-Partyspiele sind gut besetzt (z. B. Gartic Phone). Es fehlt ein Spiel, das **asynchron**, **in der eigenen Gruppe**, **messenger-nah** und **Open Source** ist.

### Leitprinzipien [E]
- **Kooperativ, nicht kompetitiv:** Es geht darum, gemeinsam etwas zu entwickeln und Spaß zu haben. Es gibt keine Punkte, Bewertungen, Ranglisten oder Auszeichnungen.
- **Nur echte Menschen:** Keine KI schreibt, macht Vorschläge oder spielt mit. Als Werkzeug erlaubt ist KI nur für die Spracherkennung beim Diktat.
- **Nur Text:** Keine Bilder und keine Bildkarten.
- **Kein Text geht verloren:** Was jemand geschrieben hat, bleibt erhalten.
- **Mehrsprachig ab dem ersten Tag:** Deutsch, Englisch und Französisch.

### Ausbaustufen
- **[E] Pilot:** eigenständige Web-App per Link, mobil im Browser spielbar, getestet im Freundeskreis.
- **[E] Danach als erste Messenger-Integration:** ein **Matrix-Widget für Element**.
- **[A] Später:** Telegram, Discord und native Apps für iOS und Android. Die Reihenfolge ist offen.

## 2. Begriffe

| Begriff | Bedeutung |
|---|---|
| **Gruppe** | Menschen, die zusammen spielen: eine bestehende Messenger-Gruppe oder eine neue Gruppe per Einladungslink. |
| **Partie** | Ein Spiel in einer Gruppe mit festen Einstellungen (Rhythmus, Auflösungstermin). |
| **Runde** | Zeitraum bis zur nächsten Auflösung. Im Wochenrhythmus: eine Woche. |
| **Geschichte** | Kette von Beiträgen. Jede:r Teilnehmende startet pro Runde genau eine. |
| **Beitrag** | Text einer Person, Länge frei. Weitergereicht wird nur der letzte Satz. |
| **Knick** | Der sichtbare letzte Satz des vorherigen Beitrags. |
| **Themenwelt** | Optionales Themenpaket, das die Spielleitung beim Anlegen der Partie wählt. |
| **Startinspiration** | Satzanfang für den ersten Beitrag einer Geschichte. Wird zufällig gezogen oder von der Spielleitung vorgegeben. |
| **Reservierung** | Sperre einer Geschichte, solange jemand daran schreibt. |
| **Auflösung** | Der Moment, in dem alle Geschichten einer Runde vollständig lesbar werden. |

## 3. Spielregeln

### 3.1 Partie anlegen
- **[E]** Wer eine Partie anlegt (Spielleitung), wählt den Rhythmus:
  - **Wöchentlich fortlaufend** mit festem Auflösungszeitpunkt, z. B. Sonntag 19:00 oder Freitag 15:00 (frei wählbar),
  - **Täglich fortlaufend** mit fester Uhrzeit, z. B. jeden Tag um 20:00 (D-36), oder
  - **Einmalig** mit einem festen Enddatum.
- **[E]** Gespielt wird entweder in einer bestehenden geschlossenen Gruppe (Messenger) oder in einer neuen Gruppe, zu der per Link eingeladen wird. Im Pilot (Web-App) gibt es nur neue Gruppen per Einladungslink.
- **[A]** Pro Gruppe läuft im Pilot genau eine aktive Partie.
- **[E]** Die Spielleitung kann die Partie **vorzeitig beenden** (D-38): Die laufende Runde wird sofort aufgelöst, wer gerade schreibt, bekommt die üblichen 10 Minuten Nachspielzeit. Danach beginnt keine neue Runde.
- **[E]** Beim Anlegen wählt die Spielleitung optional eine **Themenwelt** und legt fest, woher die **Startinspirationen** kommen: zufällig oder selbst vorgegeben (siehe 3.6).
- **[E]** Beim Anlegen der Partie wird **noch keine Geschichte begonnen**. Die Spielleitung startet ihre eigene Geschichte danach wie alle anderen über die Übersicht.

### 3.2 Einstieg
- **[E]** Wer mitspielen will, beginnt zuerst eine eigene Geschichte („Eintrittskarte“). Erst danach bekommt man Geschichten zum Weiterschreiben vorgeschlagen. Das gilt auch für die Spielleitung.
- **[E]** Dadurch gibt es so viele Geschichten wie Mitspielende.
- **[A]** Man kann jederzeit später einsteigen. Wer spät einsteigt, startet ebenfalls eine eigene Geschichte.
- **[A]** Im Wochenrhythmus startet man in jeder neuen Runde wieder eine eigene Geschichte. Die Teilnahme gilt immer nur für die laufende Runde.

### 3.3 Schreiben
- **[E]** Modus: **freies Weiterschreiben**. Beim Weiterschreiben sieht man nur den letzten Satz des vorherigen Beitrags.
- **[E]** Die Länge eines Beitrags bestimmt die Person, die ihn schreibt.
- **[A]** Technische Obergrenze z. B. 1.000 Zeichen, nur als Schutz gegen Missbrauch. Im normalen Spiel ist sie nicht spürbar.
- **[E]** Eingabe per Tastatur oder per **Spracheingabe** (Diktat über das Mikrofon der Handy-Tastatur; die App hat keinen eigenen Diktierknopf, D-46).
- **[E]** Entwürfe werden laufend **automatisch gespeichert**, auch über Geräte hinweg.
- **[E]** **Knick-Vorschau:** Schon beim Schreiben zeigt die App direkt unter dem Textfeld an: „Das sieht die nächste Person: …“. Ein eigener Vorschau-Schritt vor dem Absenden entfällt (D-35). Damit wird der letzte Satz bewusst zum Spielzug (Cliffhanger), und Sonderfälle bei der Satzerkennung (keine Satzzeichen, sehr lange Sätze) werden sichtbar, bevor sie stören.
- **[E]** Abgeschickt ist abgeschickt: Der Beitrag ist sofort endgültig, wie auf Papier. Es gibt kein „Rückgängig“ (D-33). „Abschicken“ schickt beim ersten Tippen ab, ohne Bestätigungsschritt (D-35).
- **[E]** Nach dem Absenden geht es direkt zurück zur Übersicht der Partie. Ein Hinweis bestätigt den Beitrag und zeigt den weitergegebenen Satz. Von dort schreibt man weiter oder hört einfach auf (D-34).

### 3.4 Vorschlag und Zuteilung
- **[E]** Man bekommt **einen Vorschlag**. Gefällt er nicht, holt man sich mit „Andere Geschichte“ den nächsten.
- **[E]** Ausgeschlossen sind Geschichten, deren letzter Beitrag von mir selbst ist.
- **[E]** Man darf **mehrfach an derselben Geschichte** schreiben, sobald jemand anderes dazwischen war.
- **[E]** Geschichten verzweigen sich nicht.
- **[E] Reihenfolge der Vorschläge („Erstbesuch vor Wiederbesuch“):**
  1. Zuerst Geschichten, an denen ich noch nie geschrieben habe, und zwar die mit den wenigsten Beiträgen zuerst.
  2. Danach die Geschichte mit den **meisten anderen Autor:innen seit meinem letzten Beitrag**.
  3. Bei Gleichstand die Geschichte, die am längsten wartet.
  *Hintergrund:* Nach der reinen Autor:innen-Regel stünde eine spät gestartete Geschichte mit nur einem Satz immer ganz hinten und käme kaum voran.
- **[E] Reservierung mit sichtbarem Timer:** Wer auf „Weiterschreiben“ tippt, reserviert die Geschichte. Andere bekommen sie solange nicht vorgeschlagen.
  - Im Editor läuft ein **sichtbarer Countdown**. Er läuft, solange man nichts eingibt, und beginnt bei jeder Eingabe von vorn. **[E]** Startwert: 15 Minuten.
  - Der Timer sagt, was bei Ablauf passiert: „Wird automatisch abgeschickt in …“ oder bei leerem Entwurf „Wird automatisch zurückgegeben in …“. Zurückgeben heißt: Die Geschichte ist wieder für andere frei.
  - **„Pause“** ist kein eigener Bildschirm, sondern ein Knopf am Timer. Er hält nur den Countdown an. Dann wird nichts automatisch abgeschickt oder zurückgegeben, und die Geschichte bleibt für mich reserviert, bis ich weiterschreibe. Derselbe Knopf setzt den Timer fort. **[E]** Die Pause hat kein Zeitlimit (D-30).
  - Unten im Editor stehen **„Zurückgeben“** und **„Abschicken“**.
  - Schreibe ich bis zur Auflösung nicht weiter, endet die Geschichte beim letzten abgeschickten Beitrag („sie stirbt an dieser Stelle“). Mein Entwurf bleibt in „Meine Entwürfe“ erhalten.
  - **[E]** Ist die App im Hintergrund, kommt 5 Minuten vor Ablauf eine Push-Nachricht mit „Abschicken“ und „Pause“.
  - **[E]** Der Countdown **läuft weiter, wenn man die App verlässt**. Er pausiert nie von selbst, damit niemand eine Geschichte aus Versehen blockiert (D-30).
  - **[E]** Läuft der Countdown ab, wird der Entwurf nur dann automatisch abgeschickt, wenn man **gewarnt wurde** (Push-Nachricht 5 Minuten vorher) oder den Countdown **in der offenen App sehen konnte**. Sonst wird nichts abgeschickt: Die Geschichte wird zurückgegeben, der Text landet in „Meine Entwürfe“. Das betrifft z. B. das iPhone, solange die Web-App nicht zum Home-Bildschirm hinzugefügt ist. Beim Zurückkommen sieht man den Text und kann direkt **„Weiterschreiben“**, falls die Geschichte noch frei ist.
  - **[A]** In der Übersicht der Partie sehen alle, welche Geschichte gerade geschrieben wird oder pausiert ist und von wem. Inhalte sind dabei nicht zu sehen.
  - **[A]** Wer eine Geschichte pausiert hat, wird höchstens einmal täglich daran erinnert.
  - Wer bewusst abbricht („Zurückgeben“), gibt die Geschichte frei. Der Entwurf landet in „Meine Entwürfe“ und kann später für einen anderen Beitrag verwendet werden.
- Wichtig zum Verständnis: „Abschließen“ heißt nur, den **eigenen Beitrag** abzusenden. Die Geschichte selbst endet erst mit der Auflösung.

### 3.5 Ende und Auflösung
- **[E]** Geschichten enden zu einer **festen Zeit**: wöchentlich zum gewählten Termin oder zum Enddatum der Partie.
- **[E]** Die Übersicht der Partie zeigt einen **Countdown bis zur Auflösung** in Tagen, Stunden und Minuten, zusammen mit dem Termin.
- **[A]** Weil alle Geschichten einer Runde gleichzeitig enden, werden sie auch **gemeinsam aufgelöst**.
- **[E]** Ist zum Termin noch jemand aktiv am Schreiben, gibt es 10 Minuten Kulanz. Danach wird der Entwurf automatisch abgeschickt, wenn die Person gewarnt wurde oder den Countdown sehen konnte (siehe 3.4). Pausierte Entwürfe werden nicht abgeschickt.
- **[A]** Hat eine Geschichte zum Termin nur ihren Anfang und keinen fremden Beitrag, wird sie im Wochenrhythmus in die nächste Runde übernommen. Bei Partien mit Enddatum wird sie trotzdem aufgelöst.
- **[A]** Die Auflösung wird mit einem Hinweis in der Gruppe (Chat-Beitrag bzw. Push) angekündigt, etwa „Die Geschichten der Woche sind da“, mit Link.
- **[E]** Jede:r kann die Geschichten **selbst lesen** oder sich **vorlesen lassen** (Sprachausgabe).
- **[A]** Standardansicht ist **Schritt-für-Schritt-Aufklappen** (Beitrag für Beitrag antippen) mit der Option „Alles anzeigen“.
- **[A]** Nach dem Aufklappen sieht man, wer welchen Teil geschrieben hat.
- **[E]** In den Messenger-Versionen wird im Gruppenchat reagiert.
- **[E] In der eigenständigen App gibt es keinen allgemeinen Chat.** Stattdessen:
  - Eine **Aktivitätsliste** zeigt, was gerade passiert und was passiert ist, ohne Inhalte zu verraten, z. B. „Anna hat weitergeschrieben“ oder „Geschichte 3 ist pausiert“.
  - **Nach der Auflösung** hat jede Geschichte einen eigenen Kommentarbereich mit Emoji-Reaktionen. Es gibt keine Zählerstände und keine Bestenliste; man sieht nur, wer wie reagiert hat.
  - Über „Teilen“ lässt sich die Auflösung als Link in jeden beliebigen Chat schicken, z. B. in eine bestehende Signal- oder WhatsApp-Gruppe.

### 3.6 Themenwelt und Startinspirationen
- **[E]** Die **Themenwelt** (Themenpaket) wählt die Spielleitung optional beim Anlegen der Partie.
- **[E]** Die **Startinspiration** einer Geschichte wird entweder **zufällig** gezogen (aus der gewählten Themenwelt, sonst aus dem Grundset) oder **von der Spielleitung vorab festgelegt**. Die Mitspielenden wählen sie nicht selbst aus.
- **[E]** Die Startinspiration ist ein Satzanfang, der im Textfeld schon vorausgefüllt ist. Sie ist nur ein Vorschlag: Man kann sie fortsetzen, umschreiben oder löschen und ganz eigen anfangen (D-43).
- **[E]** Grundset mit 50 und jede Themenwelt mit 13 Startinspirationen, je Sprache lokalisiert.
- **[A]** Beim Beginnen der eigenen Geschichte gibt es keinen Timer, weil niemand auf sie wartet. Der Entwurf wird trotzdem automatisch gespeichert.
- **[E]** Startimpulse werden pro Sprache **lokalisiert**, nicht wörtlich übersetzt. Aus „Hintertupfingen“ wird z. B. „Puddlecombe-on-Sea“.

**Grundset (10 Szenarien)**

| # | Szenario | Startsatz (DE) | Opening line (EN) |
|---|---|---|---|
| 1 | Mein Onkel sagt | „Mein Onkel sagt, …“ | “My uncle says …” |
| 2 | Damals | „Damals geschah unerwartet Folgendes: …“ | “Back then, something unexpected happened: …” |
| 3 | Krimi | „Als die Kommissarin den Tatort betrat, roch es eindeutig nach …“ | “The moment the detective entered the crime scene, it clearly smelled of …” |
| 4 | Märchen | „Es war einmal ein Kühlschrank, der nachts heimlich …“ | “Once upon a time there was a fridge that secretly, every night, …” |
| 5 | Büro | „In der Montagsrunde verkündete die Chefin völlig ernst, dass ab sofort …“ | “At the Monday meeting, the boss announced with a straight face that from now on …” |
| 6 | Science-Fiction | „Im Jahr 2387 landete auf dem Dach des Rathauses ein …“ | “In the year 2387, something landed on the town hall roof: a …” |
| 7 | Geständnis | „Liebe Herta, ich muss dir endlich etwas gestehen: …“ | “Dear Margaret, I finally have to confess something: …” |
| 8 | Eilmeldung | „Eilmeldung aus Hintertupfingen: Der Bürgermeister hat soeben …“ | “Breaking news from Puddlecombe-on-Sea: the mayor has just …” |
| 9 | Urlaubsgruß | „Die Postkarte aus dem Urlaub fing ganz harmlos an: …“ | “The holiday postcard started off perfectly harmless: …” |
| 10 | Rezept | „Man nehme drei Eier, eine Prise Mut und …“ | “Take three eggs, a pinch of courage and …” |

**Themenpakete (je 3 Startsätze)** – **[E]** Alle sechs Pakete sind im Pilot dabei.

| Paket | Startsätze |
|---|---|
| **Winter & Weihnachten** | „Am Heiligabend klingelte es, und vor der Tür stand …“ · „Der Weihnachtsbaum hatte dieses Jahr eine eigene Meinung zu …“ · „Unter dem Mistelzweig wartete nicht etwa der Weihnachtsmann, sondern …“ |
| **Team & Arbeit** (für Gruppen unter Kolleg:innen) | „Das neue Ticket im System trug den Titel: …“ · „Beim Betriebsausflug stellte sich heraus, dass der Bus …“ · „Die Kaffeemaschine im dritten Stock hatte einen Plan: …“ |
| **Grusel & Halloween** | „Im Keller brannte Licht, obwohl seit Jahren niemand …“ · „Die alte Puppe auf dem Dachboden flüsterte: …“ · „Um Mitternacht sprang der Staubsauger von selbst an und …“ |
| **Sommer & Reisen** | „Am Strand fand ich eine Flaschenpost mit nur einem Satz: …“ · „Der Campingplatzwart hatte ein Geheimnis: …“ · „Kurz vor dem Abflug fiel mir auf, dass mein Koffer …“ |
| **Familie & Freundeskreis** | „Bei jedem Familienfest erzählt Tante Gisela dieselbe Geschichte: …“ · „Als wir uns zum ersten Mal trafen, dachte ich …“ · „Der Familienchat explodierte, als Opa schrieb: …“ |
| **Fantasy & Abenteuer** | „Der Drache war eigentlich ganz nett, nur …“ · „Hinter der dritten Tür des Schlosses lag …“ · „Die Zauberin hatte nur einen einzigen Fehler gemacht: …“ |

**Theme packs (EN, lokalisiert)**

| Pack | Opening lines |
|---|---|
| **Winter & Christmas** | “On Christmas Eve the doorbell rang, and on the doorstep stood …” · “This year, the Christmas tree had strong opinions about …” · “Waiting under the mistletoe was not Santa, but …” |
| **Team & Work** | “The new ticket in the system was titled: …” · “On the company outing, it turned out that the bus …” · “The coffee machine on the third floor had a plan: …” |
| **Spooky & Halloween** | “The light was on in the basement, even though for years nobody had …” · “The old doll in the attic whispered: …” · “At midnight, the vacuum cleaner switched itself on and …” |
| **Summer & Travel** | “On the beach I found a message in a bottle with just one sentence: …” · “The campsite warden had a secret: …” · “Just before take-off, I noticed that my suitcase …” |
| **Family & Friends** | “At every family party, Aunt Maureen tells the same story: …” · “When we first met, I thought …” · “The family group chat exploded when Grandpa wrote: …” |
| **Fantasy & Adventure** | “The dragon was actually quite nice, except …” · “Behind the third door of the castle lay …” · “The sorceress had made only one mistake: …” |

### 3.7 Gruppen und Identität
- **[E]** Zum Spielen braucht man ein Konto, aber die Hürde soll so niedrig wie möglich sein: Anmeldung mit einem bestehenden Konto.
- **[E]** In einer neuen Gruppe darf man unter einem Spitznamen auftreten.
- **[A]** Kandidaten für die Anmeldung: Messenger-Konten (Matrix/Element, Telegram, Discord), Google, Facebook, Apple, Microsoft (für den Arbeitskontext) und als Rückfall ein E-Mail-Link ohne Passwort.
  - *Zu prüfen:* Vorgaben des App Stores für Social Logins.
- **[E]** Melden, Löschen und Inhaltsfilter kommen später, nicht im Pilot. Der Pilot läuft im Freundeskreis.
- **[E]** **Konto löschen** (D-31): Man verlässt alle Gruppen. Die eigenen Beiträge bleiben in den Geschichten, weil andere darauf aufgebaut haben, und erscheinen als „ehemaliges Mitglied“. Alles andere wird gelöscht: Name, E-Mail, Anmeldungen, Spitznamen, Entwürfe, Kommentare, Reaktionen und Push-Geräte. Eine laufende Reservierung wird zurückgegeben. War man Spielleitung, übernimmt das am längsten dabei gewesene Mitglied. Eine Gruppe ohne weitere Mitglieder wird ganz gelöscht.
- **[E]** Man kann **alle eigenen Daten herunterladen** (JSON): Konto, Anmeldungen, Gruppen, eigene Beiträge, Kommentare, Reaktionen und Entwürfe. Beiträge anderer gehören nicht dazu.

### 3.8 Benachrichtigungen
- **[A]** Folgende Hinweise gibt es:
  - „Neue Runde – starte deine Geschichte“
  - Höchstens einmal täglich: „Es warten Geschichten auf dich“
  - Die Auflösung selbst
- **[E]** Die Erinnerung 24 Stunden vor der Auflösung gibt es nicht mehr (D-40).
- **[E]** Benachrichtigungen sind beim Beitritt eingeschaltet. Jede Art von Hinweis lässt sich pro Gruppe einzeln abschalten, E-Mail-Benachrichtigungen zusätzlich für alle Gruppen auf einmal (D-39).
- **[A]** In der Web-App kommen Benachrichtigungen als Web-Push. Auf dem iPhone geht das nur, wenn die Web-App zum Home-Bildschirm hinzugefügt wurde. Das Onboarding erklärt diesen Schritt.
- **[A]** Wer keine Push-Nachrichten bekommen kann oder möchte, erhält die wichtigsten Hinweise (neue Runde, Auflösung) per E-Mail.
- **[E]** Jede Benachrichtigungs-E-Mail enthält drei Links (D-39): alle Benachrichtigungen abbestellen (E-Mail und Push, in allen Gruppen), nur diese Art in dieser Gruppe abbestellen, Einstellungen öffnen. Die Links stehen klein am Ende der E-Mail; oben gibt es einen Knopf zur Partie. Der Link öffnet eine Bestätigungsseite; erst der Klick auf „Abbestellen“ ändert etwas. Zusätzlich gibt es den Abmelde-Knopf des Mailprogramms (List-Unsubscribe).

### 3.9 Sprache und Barrierefreiheit
- **[E]** Das Spiel ist **von Anfang an mehrsprachig** (Deutsch und Englisch, seit D-41 auch Französisch). Eine Datenschutzerklärung gibt es in allen drei Sprachen.
- **[E]** Der Name „Cadavre Exquis“ bleibt in allen Sprachen gleich. Der Untertitel wird lokalisiert: „Fortsetzung folgt …“ / “to be continued …”.
- **[A]** Die Oberfläche richtet sich nach der Sprache der jeweiligen Person.
- **[A]** Jede Partie hat eine Sprache, aus der die Startimpulse kommen. Geschrieben wird in der Sprache, die die Leute selbst wählen.
- **[E]** Vorlesen und Diktat sind Hilfsmittel, keine KI-Mitspieler. Für die Spracherkennung darf KI genutzt werden.
- **[A]** Bevorzugt werden die Funktionen des Geräts genutzt. Die Vorlesestimme richtet sich nach der Sprache des Textes.

## 4. User Flows (Kurzfassung)

Wireframes und Ablauf (Bildschirme A1–D3): `design/Cadavre Exquis – Spielablauf und Wireframes.pdf`

**A – Partie anlegen (Spielleitung):** Anmelden → Partie anlegen (Name, Rhythmus) → Themenwelt und Startinspirationen → Einladungslink teilen → Übersicht. Hier wird noch keine Geschichte begonnen.

**B – Einladung annehmen:** Link öffnen → Anmeldung mit einem Tipp → Spitzname und Hinweise → Übersicht.

**C – Mitspielen (alle, auch die Spielleitung):** Übersicht zum Rundenstart → eigene Geschichte mit der zugeteilten Startinspiration beginnen → Übersicht → „Weiterschreiben“ (reserviert die Geschichte) → letzter Satz des Vorgängers → schreiben oder diktieren (wird automatisch gespeichert) → Knick-Vorschau unter dem Textfeld → abschicken → zurück in der Übersicht (mit Bestätigung) → nächster Vorschlag oder aufhören. Der Timer zeigt, wann automatisch abgeschickt oder zurückgegeben wird. „Pause“ hält ihn an.

**D – Auflösung:** Hinweis in der Gruppe oder Push → Übersicht der Geschichten der Runde → Geschichte öffnen (ganz ausgeklappt, auf Wunsch Schritt für Schritt) oder vorlesen lassen → Namen der Autor:innen werden sichtbar → kommentieren und reagieren (in der App) bzw. im Gruppenchat (im Messenger).

**E – Messenger als 1:1-Dialog:** Der Bot schreibt privat: „Hier ist dein Satz: …“ (die Geschichte ist damit reserviert) → man antwortet mit Text oder Sprachnachricht → der Bot bestätigt und zeigt, welcher Satz weitergegeben wird. In der Gruppe erscheinen nur Fortschritt und Auflösung.

## 5. Entscheidungslog

| ID | Datum | Entscheidung |
|---|---|---|
| D-01 | 18.12.2026 | Modus: freies Weiterschreiben, sichtbar ist nur der letzte Satz des vorherigen Beitrags. |
| D-02 | 18.12.2026 | So viele Geschichten wie Mitspielende. Einstieg = zuerst eine eigene Geschichte starten. |
| D-03 | 18.12.2026 | Ende zu fester Zeit: wöchentlich fortlaufend (z. B. So. abends / Fr. 15:00) oder zu einem Enddatum, das die Spielleitung festlegt. |
| D-04 | 18.12.2026 | Startimpulse/Szenarien als optionaler Einstieg, z. B. „Mein Onkel sagt …“. |
| D-05 | 18.12.2026 | Auflösung: selbst lesen oder vorlesen lassen. Eingabe per Tastatur oder Diktat. |
| D-06 | 18.12.2026 | Länge des Beitrags bestimmt die Person, die ihn schreibt. |
| D-07 | 18.12.2026 | Gruppen: bestehende geschlossene Gruppe oder neue Gruppe per Einladungslink, dort mit Spitznamen möglich. |
| D-08 | 18.12.2026 | Anmeldung erforderlich, über bestehende Konten (Messenger, Google, Facebook u. a.). |
| D-09 | 18.12.2026 | Moderation (Melden, Löschen, Filter) erst nach dem Pilot. |
| D-10 | 18.12.2026 | Ein Vorschlag, abwählbar. Mehrfache Beiträge pro Geschichte erlaubt. Keine Verzweigung. Eine Geschichte kann immer nur eine Person gleichzeitig bearbeiten. |
| D-11 | 18.12.2026 | Kein Text geht verloren: automatisches Speichern. Ein sichtbarer Countdown mit „Abschicken“ und „Pause“; läuft er ab, wird automatisch abgeschickt. Nach „Pause“ wird nichts abgeschickt. Wird bis zur Auflösung nicht weitergeschrieben, endet die Geschichte an dieser Stelle. |
| D-12 | 18.12.2026 | Kooperativ, kein Wettbewerb: keine Punkte, Bewertungen oder Ranglisten. |
| D-13 | 18.12.2026 | Keine Bilder und keine Bildkarten. |
| D-14 | 18.12.2026 | Keine KI im Spiel, nur echte Menschen. |
| D-15 | 18.12.2026 | Mehrsprachig ab Start: Deutsch und Englisch. |
| D-16 | 18.12.2026 | Gruppenarchiv als exportierbares Buch ist für später geplant. |
| D-17 | 18.12.2026 | Vorschlagsreihenfolge „Erstbesuch vor Wiederbesuch“ (siehe 3.4). |
| D-18 | 18.12.2026 | KI ist nur als Werkzeug für die Spracherkennung erlaubt. |
| D-19 | 18.12.2026 | In den Messenger-Versionen wird im Gruppenchat reagiert. |
| D-20 | 18.12.2026 | Der Pilot startet als eigenständige Web-App per Link. |
| D-21 | 18.12.2026 | Alle sechs Themenpakete sind im Pilot dabei. |
| D-22 | 18.12.2026 | Name: „Cadavre Exquis“ mit lokalisiertem Untertitel „Fortsetzung folgt …“ / “to be continued …”. |
| D-23 | 18.12.2026 | Kein allgemeiner Chat in der App. Stattdessen gibt es eine Aktivitätsliste, Kommentare und Emoji-Reaktionen nach der Auflösung sowie das Teilen als Link. |
| D-24 | 18.12.2026 | Erste Messenger-Integration nach dem Pilot: Matrix-Widget für Element. |
| D-25 | 18.12.2026 | Zeiten für den Pilot: Countdown 15 Minuten, Push 5 Minuten vor Ablauf, 10 Minuten Kulanz zum Auflösungstermin. Anpassung nach Erfahrungen im Pilot. |
| D-26 | 18.12.2026 | „Pause“ ist kein eigener Bildschirm, sondern hält nur den Timer an. Der Timer zeigt, ob bei Ablauf abgeschickt oder zurückgegeben wird. |
| D-27 | 18.12.2026 | Partie anlegen und Schreiben sind getrennt. Die Spielleitung legt nur die Partie an und startet ihre Geschichte wie alle anderen über die Übersicht. |
| D-28 | 18.12.2026 | Die Themenwelt wählt optional die Spielleitung. Startinspirationen werden zufällig gezogen oder von der Spielleitung vorgegeben. |
| D-29 | 18.12.2026 | Die Übersicht zeigt einen Countdown bis zur Auflösung (Tage, Stunden, Minuten). |
| D-30 | 18.12.2026 | Der Timer pausiert nie automatisch, auch nicht beim Verlassen der App, damit keine Geschichte aus Versehen blockiert wird. Automatisch abgeschickt wird nur, wer gewarnt wurde oder den Countdown sehen konnte; sonst wird zurückgegeben und der Text bleibt in „Meine Entwürfe“. Die manuelle Pause bleibt ohne Zeitlimit. Ersetzt die frühere Annahme „automatische Pause ohne Push“. |
| D-31 | 18.12.2026 | Konto löschen anonymisiert: Beiträge bleiben als „ehemaliges Mitglied“, alle anderen persönlichen Daten werden gelöscht. Dazu gibt es einen Datenexport. |
| D-32 | 18.12.2026 | Lizenz: GNU Affero General Public License v3.0 (AGPL-3.0-or-later). |
| D-33 | 18.12.2026 | Kein „Rückgängig“ mehr nach dem Absenden. Ein Beitrag ist sofort endgültig, die Geschichte ist sofort wieder frei. Das Warten auf das Ende der Rückholzeit war im ersten Test eher lästig. |
| D-34 | 18.12.2026 | Nach dem Absenden gibt es keinen eigenen Bildschirm mehr (bisher mit „Nächste Geschichte“ und „Fertig für heute“). Man landet direkt in der Übersicht der laufenden Partie, mit einer Bestätigung und dem weitergegebenen Satz. |
| D-35 | 18.12.2026 | Kein eigener Vorschau-Schritt mehr: „Abschicken“ schickt sofort ab. Welcher Satz weitergegeben wird, zeigt die App schon beim Schreiben unter dem Textfeld. |
| D-36 | 18.12.2026 | Neben „wöchentlich“ und „einmalig“ gibt es den Rhythmus „täglich“: Jeden Tag zur gleichen Uhrzeit wird aufgelöst, danach beginnt die nächste Runde. |
| D-37 | 18.12.2026 | Eine aufgelöste Geschichte ist beim Öffnen ganz ausgeklappt und steht als durchgehender Text auf einem Blatt, der Name klein am Ende jedes Beitrags. Schritt-für-Schritt-Aufklappen gibt es auf Wunsch. Reaktionen und Kommentare sind immer sichtbar. |
| D-38 | 18.12.2026 | Die Spielleitung kann eine Partie vorzeitig beenden. Die laufende Runde wird wie bei einer regulären Auflösung aufgeklappt, nur sofort, mit Nachspielzeit für alle, die gerade schreiben. Eine neue Runde beginnt nicht. |
| D-39 | 19.12.2026 | Benachrichtigungen bleiben standardmäßig eingeschaltet: Es sind Hinweise zum Spiel, keine Werbung. Jede Benachrichtigungs-E-Mail enthält Links zum Abbestellen (alle E-Mails oder nur diese Art) und zu den Einstellungen; in den Einstellungen gibt es einen Schalter für alle E-Mail-Benachrichtigungen. |
| D-40 | 19.12.2026 | Die Erinnerung 24 Stunden vor der Auflösung entfällt. |
| D-41 | 19.12.2026 | Französisch kommt als dritte Sprache dazu: Oberfläche, E-Mails, Push und lokalisierte Start-Inspirationen. |
| D-42 | 22.12.2026 | Alle aufgeklappten Runden einer Partie bleiben lesbar: Die Übersicht listet sie weit oben („Aufgeklappte Runden“, mit Datum), auf der Auflösungsseite blättert man zwischen den Runden. Die Überschrift lautet „Die Geschichten aus Runde N sind da“ statt „… der Woche …“. |
| D-43 | 22.12.2026 | Die App sagt ausdrücklich, dass die Startinspiration nur ein Vorschlag ist und man auch eigen anfangen kann, und beantwortet die häufigste Frage „Wie lang?“: ein Wort, ein Satz oder ein Absatz – alles geht; weitergegeben wird nur der letzte Satz. 100 neue Startinspirationen. |
| D-44 | 22.12.2026 | Jede Geschichte bekommt beim Start ihre eigene „vorzügliche Leiche“ (anfangs „Hampelwesen“ genannt), die sie bis zur Auflösung begleitet: in der Übersicht, beim Weiterschreiben, bei der Auflösung und auf der Geschichte. So erkennt man eine Geschichte wieder wie das Papier beim Faltspiel, oft nur unbewusst. Zehn Leichen, alle aus den Teilen der Urleiche gebaut wie bei der Zeichenvariante der Surrealisten (Tiere geben nur die Form vor); innerhalb einer Runde wiederholt sich keins, solange es noch freie gibt. Antippen lässt ein Wesen hampeln; Hinweise darauf: es hüpft beim Erscheinen, zappelt ab und zu von selbst, und bis zum ersten Antippen steht „Tipp mich an!“ daneben. Eine Galerie „Die vorzüglichen Leichen“ (Link oben rechts auf jeder Partieseite) zeigt alle, die Einzelansicht die aufgeklappten Geschichten, die das Wesen bei mir begleitet hat. Die Wesen sind Zeichnungen der App, keine Bilder von Spielenden. |
| D-45 | 22.12.2026 | Eine Seite „Alle Runden“ (Link oben rechts in der Übersicht, neben „Alle Partien“) zeigt pro Partie alle Runden mit Zeitraum, Zahl der Geschichten, Beiträge und Mitschreibenden, längster Geschichte und ihren Leichen, dazu Summen für die ganze Partie. Nur Zahlen, keine Texte vor der Auflösung. Sie ersetzt die Liste „Aufgeklappte Runden“ aus D-42 in der Übersicht. |
| D-46 | 23.12.2026 | Navigation und Vorlesen: Der Zurück-Pfeil führt dahin, wo man herkam (direkt geöffnet: zur übergeordneten Seite). Jede Partieseite hat oben „Alle Partien“, „Alle Runden“ und „Leichen“; „Begleitet von: …“ führt zur Leiche. Vorlesen nimmt die beste Stimme des Geräts, wählbar in den Einstellungen (nur auf diesem Gerät). Der eigene Diktierknopf entfällt, ein Hinweis verweist auf das Diktieren mit der Tastatur. |
| D-47 | 23.12.2026 | Vorlesen bleibt bei der Sprachausgabe des Geräts. Geprüft und verworfen: eigene Stimmen auf dem Server (Piper, Chatterbox) klingen nicht gut genug; einzig ElevenLabs wäre akzeptabel, schickt die Geschichten aber in die USA und kostet laufend. |

## 6. Offene Fragen

1. **Nach Element:** Reihenfolge von Telegram, Discord und nativen Apps.
2. **Zeiten:** Werte aus D-25 im Pilot beobachten und anpassen.

### Annahmen aus der Umsetzung des Pilots (18.12.2026)

Diese Regeln waren im Konzept noch nicht festgelegt. Der Pilot setzt sie so um (Details: `docs/architecture.md`, Abschnitt 9):

- **[A]** Man hält höchstens **eine Reservierung** pro Partie gleichzeitig (laufend oder pausiert).
- **[A]** Eine Geschichte, die zur Auflösung nur ihren Anfang hat, wird übernommen und **zählt in der neuen Runde als Eintrittskarte** ihrer Starterin bzw. ihres Starters.
- **[A]** Wer zur Auflösung noch am **Anfang der eigenen Geschichte** schreibt, bekommt keine Kulanz. Im Wochenrhythmus wandert der Entwurf in die nächste Runde, bei einmaligen Partien in „Meine Entwürfe“.
- **[A]** Geteilte Geschichten sind über den Link **ohne Anmeldung** lesbar, mit Spitznamen.
- **[A]** Die **erste Auflösung** einer wöchentlichen Partie liegt mindestens 24 Stunden in der Zukunft, sonst eine Woche später. Bei einer täglichen Partie liegt sie mindestens 6 Stunden in der Zukunft, sonst am nächsten Tag.
- **[A]** Fallen Auflösung und neue Runde zusammen, gibt es **eine** Benachrichtigung („Die Geschichten sind da“).
- **[A]** Vorgelesen wird in der **Sprache der Partie**.

## 7. Für später geplant

- **Gruppenarchiv als Buch** zum Exportieren, mit allen aufgelösten Geschichten einer Gruppe.
- Melden, Löschen von Inhalten und Inhaltsfilter (nach dem Pilot).
- Weitere Themenpakete und weitere Sprachen.
