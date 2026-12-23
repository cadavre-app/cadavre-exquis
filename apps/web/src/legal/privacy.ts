/**
 * Privacy policy texts (GDPR Art. 13), one version per app language.
 * The operator (controller) is filled in from the server configuration
 * (OPERATOR_NAME, OPERATOR_ADDRESS, OPERATOR_EMAIL), so other instances of
 * this open source app name their own operator.
 *
 * Keep the three languages in step when the data processing changes.
 */
import type { AppLocale } from '../i18n';

export interface PrivacySection {
  title: string;
  paragraphs: string[];
}

export interface PrivacyText {
  title: string;
  updated: string;
  intro: string;
  controllerTitle: string;
  controllerMissing: string;
  sections: PrivacySection[];
}

const NB = '\u202f';

export const PRIVACY: Record<AppLocale, PrivacyText> = {
  de: {
    title: 'Datenschutzerklärung',
    updated: 'Stand: 23. Dezember 2026',
    intro:
      'Cadavre Exquis ist ein Schreibspiel für Gruppen, die sich kennen. Wir speichern nur, was das Spiel braucht. Es gibt keine Werbung, kein Tracking und keine Analyse-Werkzeuge.',
    controllerTitle: 'Verantwortlich',
    controllerMissing: 'Die Angaben zum Betreiber werden gerade ergänzt.',
    sections: [
      {
        title: 'Welche Daten wir speichern',
        paragraphs: [
          'Konto: deine E-Mail-Adresse (oder die Kennung deines Anmeldedienstes), ein Anzeigename und deine Sprache.',
          'Spiel: deine Spitznamen in den Gruppen, deine Beiträge, Entwürfe, Kommentare und Reaktionen, deine Einstellungen für Benachrichtigungen sowie, wann du was getan hast (für den Aktivitätsverlauf und die Fristen).',
          'Anmeldung: ein Sitzungs-Cookie, das dich angemeldet hält (180 Tage), und einmalige Anmeldelinks (12 Stunden gültig). Das Cookie ist technisch notwendig; andere Cookies setzen wir nicht.',
          'Auf deinem Gerät: Entwürfe als Sicherheitskopie und deine Sprache im lokalen Speicher des Browsers.',
          'Server-Protokolle: Bei jedem Aufruf werden IP-Adresse, Zeitpunkt und aufgerufene Adresse protokolliert, um Fehler und Missbrauch zu erkennen. Die Protokolle sind in der Größe begrenzt, werden automatisch überschrieben und bei jeder Aktualisierung des Servers gelöscht.',
        ],
      },
      {
        title: 'Wofür und auf welcher Grundlage',
        paragraphs: [
          'Wir verarbeiten deine Daten, um dir das Spiel bereitzustellen: Anmeldung, Mitspielen, Benachrichtigungen (Art. 6 Abs. 1 lit. b DSGVO). Server-Protokolle und Missbrauchsschutz beruhen auf unserem berechtigten Interesse an einem sicheren Betrieb (Art. 6 Abs. 1 lit. f DSGVO).',
          'Wer in einer Gruppe mitspielt, sieht deinen Spitznamen und – nach der Auflösung – deine Beiträge, Kommentare und Reaktionen. Teilst du eine Geschichte per Link, kann jeder mit dem Link sie lesen.',
        ],
      },
      {
        title: 'Benachrichtigungen',
        paragraphs: [
          'Push-Nachrichten gibt es nur, wenn du sie im Browser erlaubst. Sie laufen über den Push-Dienst deines Browser-Herstellers (z.\u00a0B. Google, Mozilla, Apple, Microsoft); der Inhalt ist dabei verschlüsselt.',
          'Ohne Push bekommst du bei neuen Runden und Auflösungen eine E-Mail. Jede dieser E-Mails enthält Links, mit denen du alle E-Mail-Benachrichtigungen oder nur die jeweilige Art abbestellen kannst; in den Einstellungen lässt sich alles einzeln ändern.',
        ],
      },
      {
        title: 'Dienstleister',
        paragraphs: [
          'Hosting: Host Europe GmbH, Deutschland (Server in Deutschland).',
          'E-Mail-Versand: Sendinblue SAS (Brevo), Frankreich. Brevo erhält deine E-Mail-Adresse und den Inhalt der E-Mail, um sie zuzustellen.',
          'Mit beiden bestehen Verträge zur Auftragsverarbeitung. Deine Daten verlassen die EU nicht, außer bei Push-Nachrichten über den Dienst deines Browser-Herstellers.',
          'Vorlesen geschieht auf deinem Gerät mit dessen eigener Sprachausgabe. Die gewählte Stimme wird nur auf deinem Gerät gespeichert.',
        ],
      },
      {
        title: 'Wie lange wir speichern',
        paragraphs: [
          'Deine Daten bleiben gespeichert, solange du dein Konto hast. Löschst du dein Konto, entfernen wir Name, E-Mail, Spitznamen, Entwürfe, Kommentare und Reaktionen. Deine Beiträge bleiben in den Geschichten der anderen erhalten, aber ohne Bezug zu dir („ehemaliges Mitglied“).',
          'Datensicherungen werden täglich erstellt und nach 14 Tagen gelöscht; zusätzlich gibt es eine wöchentliche Sicherung des Servers beim Hoster. Gelöschte Daten verschwinden daher spätestens nach einigen Wochen auch aus den Sicherungen.',
        ],
      },
      {
        title: 'Deine Rechte',
        paragraphs: [
          'Du hast das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung, Datenübertragbarkeit und Widerspruch (Art. 15–21 DSGVO). Deine Daten kannst du in den Einstellungen jederzeit herunterladen und dein Konto dort selbst löschen. Für alles andere schreib uns an die oben genannte Adresse.',
          'Du kannst dich außerdem bei einer Datenschutz-Aufsichtsbehörde beschweren, zum Beispiel in dem Land, in dem du wohnst.',
        ],
      },
    ],
  },
  en: {
    title: 'Privacy policy',
    updated: 'Last updated: 23 December 2026',
    intro:
      'Cadavre Exquis is a writing game for groups who know each other. We store only what the game needs. There are no ads, no tracking and no analytics tools.',
    controllerTitle: 'Controller',
    controllerMissing: 'The operator’s details are being added.',
    sections: [
      {
        title: 'What we store',
        paragraphs: [
          'Account: your email address (or the ID from your sign-in provider), a display name and your language.',
          'Game: your nicknames in the groups, your contributions, drafts, comments and reactions, your notification settings, and when you did what (for the activity feed and the deadlines).',
          'Sign-in: a session cookie that keeps you signed in (180 days) and single-use sign-in links (valid for 12 hours). The cookie is technically necessary; we set no other cookies.',
          'On your device: drafts as a backup copy and your language, in the browser’s local storage.',
          'Server logs: each request logs the IP address, time and requested address, to detect errors and abuse. The logs are limited in size, overwritten automatically and deleted whenever the server is updated.',
        ],
      },
      {
        title: 'Why, and on what legal basis',
        paragraphs: [
          'We process your data to provide the game: signing in, playing, notifications (Art. 6(1)(b) GDPR). Server logs and abuse protection are based on our legitimate interest in running the service securely (Art. 6(1)(f) GDPR).',
          'Everyone in a group sees your nickname and – after the reveal – your contributions, comments and reactions. If you share a story by link, anyone with the link can read it.',
        ],
      },
      {
        title: 'Notifications',
        paragraphs: [
          'Push notifications are only sent if you allow them in your browser. They go through your browser maker’s push service (e.g. Google, Mozilla, Apple, Microsoft); their content is encrypted.',
          'Without push, you get an email when a new round starts and when stories are revealed. Every such email has links to unsubscribe from all email notifications or just from that kind; you can change everything in the settings.',
        ],
      },
      {
        title: 'Service providers',
        paragraphs: [
          'Hosting: Host Europe GmbH, Germany (servers in Germany).',
          'Sending email: Sendinblue SAS (Brevo), France. Brevo receives your email address and the email’s content in order to deliver it.',
          'We have data processing agreements with both. Your data does not leave the EU, except for push notifications through your browser maker’s service.',
          'Reading aloud happens on your device with its own speech output. The voice you choose is stored on your device only.',
        ],
      },
      {
        title: 'How long we keep data',
        paragraphs: [
          'Your data is kept for as long as you have an account. If you delete your account, we remove your name, email, nicknames, drafts, comments and reactions. Your contributions stay in other people’s stories, but no longer linked to you (“former member”).',
          'Backups are made daily and deleted after 14 days; the hosting provider also keeps a weekly backup of the server. Deleted data therefore disappears from the backups within a few weeks at the latest.',
        ],
      },
      {
        title: 'Your rights',
        paragraphs: [
          'You have the right of access, rectification, erasure, restriction of processing, data portability and objection (Art. 15–21 GDPR). You can download your data and delete your account yourself at any time in the settings. For anything else, write to the address above.',
          'You can also lodge a complaint with a data protection supervisory authority, for example in the country where you live.',
        ],
      },
    ],
  },
  fr: {
    title: 'Politique de confidentialité',
    updated: 'Mise à jour\u00a0: 23\u00a0décembre 2026',
    intro: `Cadavre Exquis est un jeu d’écriture pour des groupes qui se connaissent. Nous ne conservons que ce dont le jeu a besoin. Pas de publicité, pas de pistage, pas d’outils d’analyse.`,
    controllerTitle: 'Responsable du traitement',
    controllerMissing: 'Les coordonnées de l’exploitant sont en cours d’ajout.',
    sections: [
      {
        title: 'Les données que nous conservons',
        paragraphs: [
          `Compte${NB}: ton adresse e-mail (ou l’identifiant de ton service de connexion), un nom d’affichage et ta langue.`,
          `Jeu${NB}: tes pseudos dans les groupes, tes contributions, brouillons, commentaires et réactions, tes réglages de notification, ainsi que le moment de tes actions (pour le fil d’activité et les échéances).`,
          `Connexion${NB}: un cookie de session qui te garde connecté·e (180${NB}jours) et des liens de connexion à usage unique (valables 12${NB}heures). Ce cookie est techniquement nécessaire${NB}; nous n’en déposons aucun autre.`,
          `Sur ton appareil${NB}: une copie de secours de tes brouillons et ta langue, dans le stockage local du navigateur.`,
          `Journaux du serveur${NB}: chaque requête enregistre l’adresse IP, l’heure et l’adresse demandée, afin de détecter les erreurs et les abus. Ces journaux ont une taille limitée, sont écrasés automatiquement et supprimés à chaque mise à jour du serveur.`,
        ],
      },
      {
        title: 'Pourquoi, et sur quelle base légale',
        paragraphs: [
          `Nous traitons tes données pour te fournir le jeu${NB}: connexion, participation, notifications (art.${NB}6, paragraphe${NB}1, point${NB}b du RGPD). Les journaux du serveur et la protection contre les abus reposent sur notre intérêt légitime à un fonctionnement sûr (art.${NB}6, paragraphe${NB}1, point${NB}f du RGPD).`,
          `Les membres d’un groupe voient ton pseudo et – après la révélation – tes contributions, commentaires et réactions. Si tu partages une histoire par lien, toute personne qui a le lien peut la lire.`,
        ],
      },
      {
        title: 'Notifications',
        paragraphs: [
          `Les notifications push ne sont envoyées que si tu les autorises dans ton navigateur. Elles passent par le service push de l’éditeur de ton navigateur (par ex. Google, Mozilla, Apple, Microsoft)${NB}; leur contenu est chiffré.`,
          `Sans push, tu reçois un e-mail quand une nouvelle manche commence et quand les histoires sont révélées. Chacun de ces e-mails contient des liens pour te désabonner de toutes les notifications par e-mail ou seulement de ce type${NB}; tu peux tout modifier dans les réglages.`,
        ],
      },
      {
        title: 'Prestataires',
        paragraphs: [
          `Hébergement${NB}: Host Europe GmbH, Allemagne (serveurs en Allemagne).`,
          `Envoi des e-mails${NB}: Sendinblue SAS (Brevo), France. Brevo reçoit ton adresse e-mail et le contenu de l’e-mail afin de le distribuer.`,
          `Nous avons conclu un contrat de sous-traitance avec chacun d’eux. Tes données ne quittent pas l’UE, sauf pour les notifications push via le service de l’éditeur de ton navigateur.`,
          `La lecture à voix haute se fait sur ton appareil, avec sa propre synthèse vocale. La voix choisie n’est enregistrée que sur ton appareil.`,
        ],
      },
      {
        title: 'Durée de conservation',
        paragraphs: [
          `Tes données sont conservées tant que tu as un compte. Si tu supprimes ton compte, nous effaçons ton nom, ton e-mail, tes pseudos, brouillons, commentaires et réactions. Tes contributions restent dans les histoires des autres, mais sans lien avec toi («${NB}ancien membre${NB}»).`,
          `Des sauvegardes sont faites chaque jour et supprimées au bout de 14${NB}jours${NB}; l’hébergeur conserve en plus une sauvegarde hebdomadaire du serveur. Les données supprimées disparaissent donc aussi des sauvegardes au plus tard après quelques semaines.`,
        ],
      },
      {
        title: 'Tes droits',
        paragraphs: [
          `Tu as le droit d’accès, de rectification, d’effacement, de limitation du traitement, à la portabilité des données et d’opposition (art.${NB}15 à 21 du RGPD). Tu peux télécharger tes données et supprimer ton compte toi-même à tout moment dans les réglages. Pour tout le reste, écris-nous à l’adresse ci-dessus.`,
          `Tu peux aussi introduire une réclamation auprès d’une autorité de protection des données, par exemple dans le pays où tu vis (en France${NB}: la CNIL).`,
        ],
      },
    ],
  },
};
