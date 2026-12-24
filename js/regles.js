// Règles métier partagées par le serveur et le navigateur. Aucune dépendance.

export const FILIERES = { ASSP: 'ASSP', AEPA: 'Animation (AEPA)' };
export const NIVEAUX = { 2: 'Seconde', 1: 'Première', T: 'Terminale' };

export const PUBLICS = {
  enfants: 'Enfants',
  agees: 'Personnes âgées',
  adultes: 'Adultes malades ou handicapés',
};

// `naf` : activités cherchées en direct dans l'annuaire des entreprises, pour les types absents de l'annuaire embarqué.
export const TYPES = {
  ehpad: { nom: 'EHPAD', publics: ['agees'], naf: [], filieres: ['ASSP', 'AEPA'] },
  residence: { nom: 'Résidence autonomie, foyer', publics: ['agees'], naf: [], filieres: ['ASSP', 'AEPA'] },
  hopital: { nom: 'Hôpital, clinique', publics: ['adultes', 'agees'], naf: [], filieres: ['ASSP'] },
  handicap_adultes: { nom: 'Handicap adultes (MAS, FAM, foyer)', publics: ['adultes'], naf: [], filieres: ['ASSP'] },
  handicap_enfants: { nom: 'Handicap enfants (IME)', publics: ['enfants'], naf: [], filieres: ['ASSP', 'AEPA'] },
  domicile: { nom: 'Aide et soins à domicile', publics: ['agees', 'adultes'], naf: [], filieres: ['ASSP'] },
  jour: { nom: 'Accueil de jour', publics: ['agees', 'adultes'], naf: [], filieres: ['ASSP', 'AEPA'] },
  creche: { nom: 'Crèche, halte-garderie', publics: ['enfants'], naf: ['88.91A'], filieres: ['ASSP', 'AEPA'] },
  ecole: { nom: 'École maternelle ou primaire', publics: ['enfants'], naf: [], filieres: ['ASSP', 'AEPA'] },
  acm: { nom: 'Centre de loisirs, périscolaire (ACM)', publics: ['enfants'], naf: ['88.99A', '93.29Z'], filieres: ['AEPA'] },
  mairie: { nom: 'Mairie (enfance, périscolaire, ACM)', publics: ['enfants'], naf: [], filieres: ['AEPA'] },
  protection: { nom: "Protection de l'enfance (MECS, foyer)", publics: ['enfants'], naf: [], filieres: ['AEPA', 'ASSP'] },
  social: { nom: 'Centre social, association, MJC', publics: ['enfants', 'agees'], naf: ['88.99B'], filieres: ['AEPA'] },
  autre: { nom: 'Autre', publics: [], naf: [], filieres: ['ASSP', 'AEPA'] },
};

// Quand l'annuaire n'a pas la ligne directe d'un lieu.
export const ORIGINES = { groupe: 'standard du gestionnaire', mairie: 'standard de la mairie' };

export const STATUTS = {
  prospect: 'À contacter',
  partenaire: 'A déjà accueilli nos élèves',
  pause: 'A refusé, à recontacter',
  refus: 'A refusé, ne plus solliciter',
};

export const CANAUX = { tel: 'Téléphone', mail: 'E-mail', visite: 'Sur place', courrier: 'Courrier' };
export const RESULTATS = {
  attente: 'En attente de réponse',
  rappeler: 'À rappeler',
  oui: 'Accord',
  non: 'Refus ou impossible',
};

// Quand a eu lieu un contact noté après coup.
export const QUAND = { jour: "Aujourd'hui", annee: 'Plus tôt cette année scolaire', avant: 'Une année précédente' };
// L'année scolaire commence le 1er septembre : 2026 pour 2026-2027.
export const anneeScolaire = (jour) => Number(jour.slice(0, 4)) - (jour.slice(5) < '09-01' ? 1 : 0);

export const ETAPES = {
  accord: 'Accord de la structure',
  envoi: 'Convention envoyée',
  structure: 'Signée par la structure',
  famille: 'Signée par la famille',
  lycee: 'Signée par le lycée',
  attestation: 'Attestation reçue',
};
export const ETAPES_AVANT = ['accord', 'envoi', 'structure', 'famille', 'lycee'];

export const TYPES_SUIVI = { appel: 'Appel', visite: 'Visite', mail: 'E-mail', incident: 'Difficulté signalée' };

export const CRITERES = {
  assiduite: 'Assiduité et ponctualité',
  relation: 'Relation avec les personnes accueillies',
  equipe: "Intégration dans l'équipe",
  initiative: 'Prise d’initiative',
  consignes: 'Respect des consignes et du secret professionnel',
};
export const NOTES = { 1: 'Insuffisant', 2: 'Fragile', 3: 'Satisfaisant', 4: 'Très satisfaisant' };

// Valeurs de départ, modifiables dans Réglages.
// ASSP : arrêté du 2 février 2022 modifié par l'arrêté du 13 juin 2024 (annexe V).
// AEPA : arrêté du 22 juillet 2019 modifié par le même texte, et guide académique de Bordeaux (2026).
export const REGLES_DEFAUT = {
  ASSP: { total: 20, exigences: [{ nom: 'Adultes non autonomes', publics: ['agees', 'adultes'], semaines: 8, niveaux: ['1', 'T'] }] },
  AEPA: {
    total: 20,
    exigences: [
      { nom: 'Enfants', publics: ['enfants'], semaines: 6 },
      { nom: 'Personnes âgées', publics: ['agees'], semaines: 6 },
    ],
  },
};
export const PERIODE_MIN_SEMAINES = 3;

/* ---------- Dates : toujours des jours locaux 'AAAA-MM-JJ' ---------- */

const deux = (n) => String(n).padStart(2, '0');
export const iso = (d) => `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}`;
export const aujourdhui = () => iso(new Date());
export const versDate = (s) => {
  const [a, m, j] = s.slice(0, 10).split('-').map(Number);
  return new Date(a, m - 1, j, 12);
};
export const plusJours = (s, n) => {
  const d = versDate(s);
  d.setDate(d.getDate() + n);
  return iso(d);
};
export const ecartJours = (a, b) => Math.round((versDate(b) - versDate(a)) / 864e5);

export const semaines = (p) => p.semaines || Math.max(1, Math.ceil((ecartJours(p.debut, p.fin) + 1) / 7));

// Jours fériés en France métropolitaine (Pâques par l'algorithme de Meeus).
export function feries(an) {
  const a = an % 19, b = Math.floor(an / 100), c = an % 100, d = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const e = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - d - (c % 4)) % 7, m = Math.floor((a + 11 * d + 22 * e) / 451);
  const mois = Math.floor((d + e - 7 * m + 114) / 31), jour = ((d + e - 7 * m + 114) % 31) + 1;
  const paques = `${an}-${String(mois).padStart(2, '0')}-${String(jour).padStart(2, '0')}`;
  return new Set([...['01-01', '05-01', '05-08', '07-14', '08-15', '11-01', '11-11', '12-25'].map((x) => `${an}-${x}`), plusJours(paques, 1), plusJours(paques, 39), plusJours(paques, 50)]);
}
// Du lundi au vendredi, jours fériés retirés.
export function joursOuvres(debut, fin) {
  let n = 0;
  const f = new Set([...feries(Number(debut.slice(0, 4))), ...feries(Number(fin.slice(0, 4)))]);
  for (let j = debut; j <= fin; j = plusJours(j, 1)) if (![0, 6].includes(versDate(j).getDay()) && !f.has(j)) n++;
  return n;
}

export const phase = (p, jour = aujourdhui()) => (jour < p.debut ? 'avant' : jour > p.fin ? 'apres' : 'pendant');

/* ---------- Distance à vol d'oiseau ---------- */

// Durée acceptable en transports en commun, en minutes.
export const TRAJET_MAX = 75;

export function distance(a, b) {
  if (a?.lat == null || b?.lat == null) return null;
  const r = Math.PI / 180;
  const h =
    Math.sin(((b.lat - a.lat) * r) / 2) ** 2 +
    Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lon - a.lon) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

/* ---------- Parcours d'un élève sur les trois ans ---------- */

// `stages` : [{ public, semaines, niveau, structure_id }]
export function parcours(filiere, stages, regles = REGLES_DEFAUT) {
  const regle = regles[filiere] || { total: 0, exigences: [] };
  const fait = stages.reduce((n, s) => n + s.semaines, 0);
  const exigences = regle.exigences.map((e) => {
    const n = stages
      .filter((s) => e.publics.includes(s.public) && (!e.niveaux?.length || !s.niveau || e.niveaux.includes(s.niveau)))
      .reduce((t, s) => t + s.semaines, 0);
    return { ...e, fait: n, reste: Math.max(0, e.semaines - n) };
  });
  return { total: regle.total, fait, reste: Math.max(0, regle.total - fait), exigences };
}

/* ---------- Modèles de texte : {{variable}} ---------- */

export const remplir = (modele, v) =>
  modele.replace(/\{\{\s*([a-z_]+)\s*\}\}/g, (_, c) => (v[c] == null || v[c] === '' ? '…………' : String(v[c])));

export const VARIABLES = [
  'lycee', 'lycee_adresse', 'lycee_tel', 'lycee_email', 'proviseur', 'eleve', 'eleve_naissance', 'eleve_adresse', 'eleve_tel',
  'classe', 'filiere', 'periode', 'debut', 'fin', 'semaines', 'structure', 'structure_adresse', 'structure_tel',
  'structure_siret', 'contact', 'service', 'tuteur', 'tuteur_fonction', 'tuteur_tel', 'tuteur_email', 'horaires',
  'referent', 'referent_email', 'professeur', 'professeur_email', 'lien_tuteur', 'absences', 'jours_presence', 'aujourdhui',
];

export const MODELES_DEFAUT = {
  demande: {
    nom: 'E-mail : demande de places',
    objet: 'Accueil de stagiaires {{filiere}} du {{debut}} au {{fin}}',
    texte: `Bonjour,

Je suis enseignant(e) au {{lycee}}. Nos élèves de {{filiere}} seront en période de formation en milieu professionnel du {{debut}} au {{fin}} ({{semaines}} semaines).

Pourriez-vous accueillir un ou plusieurs élèves au sein de {{structure}} sur cette période ? Si oui, pouvez-vous m'indiquer le nombre de places, le service concerné et le nom de la personne qui serait tutrice ?

Un enseignant assurera le suivi de chaque élève et restera votre interlocuteur pendant tout le stage.

Je reste à votre disposition pour en parler.

Bien cordialement,
{{professeur}}
{{professeur_email}}
{{lycee}} - {{lycee_tel}}`,
  },
  relance: {
    nom: 'E-mail : relance',
    objet: 'Relance : stagiaires {{filiere}} du {{debut}} au {{fin}}',
    texte: `Bonjour,

Je me permets de revenir vers vous au sujet de l'accueil de stagiaires {{filiere}} à {{structure}}, du {{debut}} au {{fin}}.

Avez-vous pu regarder si une place était possible ? Une réponse, même négative, nous aide à organiser la recherche de nos élèves.

Merci d'avance,
{{professeur}}
{{professeur_email}}
{{lycee}} - {{lycee_tel}}`,
  },
  confirmation: {
    nom: 'E-mail : confirmation au tuteur',
    objet: 'Stage {{de_eleve}} du {{debut}} au {{fin}}',
    texte: `Bonjour,

Merci d'accueillir {{eleve}} ({{classe}}) du {{debut}} au {{fin}}.

{{referent}} assurera le suivi du stage : {{referent_email}}.

Cette page vous permet de confirmer l'arrivée de l'élève, de signaler une absence ou de demander un appel, sans créer de compte :
{{lien_tuteur}}

Bien cordialement,
{{professeur}}
{{lycee}} - {{lycee_tel}}`,
  },
  merci: {
    nom: 'E-mail : remerciement',
    objet: "Merci pour l'accueil de {{eleve}}",
    texte: `Bonjour,

Le stage de {{eleve}} est terminé. Toute l'équipe vous remercie pour le temps que vous lui avez consacré.

Si ce n'est pas déjà fait, pourriez-vous nous retourner l'attestation de stage signée ?

Seriez-vous d'accord pour que nous vous recontactions pour les prochaines périodes ?

Bien cordialement,
{{professeur}}
{{lycee}}`,
  },
  convention: {
    nom: 'Document : fiche pour la convention',
    objet: 'Renseignements pour la convention de stage',
    texte: `ÉTABLISSEMENT
{{lycee}}
{{lycee_adresse}}
Téléphone : {{lycee_tel}} - E-mail : {{lycee_email}}
Représenté par : {{proviseur}}

ÉLÈVE
{{eleve}}, né(e) le {{eleve_naissance}}
Classe : {{classe}} - Formation : bac pro {{filiere}}
Adresse : {{eleve_adresse}}
Téléphone : {{eleve_tel}}

STRUCTURE D'ACCUEIL
{{structure}} - SIRET : {{structure_siret}}
{{structure_adresse}}
Téléphone : {{structure_tel}}
Responsable : {{contact}}
Service d'accueil : {{service}}

TUTEUR OU TUTRICE
{{tuteur}}, {{tuteur_fonction}}
Téléphone : {{tuteur_tel}} - E-mail : {{tuteur_email}}

PÉRIODE
{{periode}} : du {{debut}} au {{fin}} ({{semaines}} semaines)
Horaires : {{horaires}}

SUIVI
Enseignant référent : {{referent}} - {{referent_email}}`,
  },
  visite: {
    nom: 'Document : grille de visite',
    objet: 'Visite de stage : {{eleve}}, {{classe}}',
    texte: `Structure : {{structure}}, {{structure_adresse}}
Tuteur ou tutrice : {{tuteur}} {{tuteur_tel}}
Période : {{periode}}, du {{debut}} au {{fin}}. Service : {{service}}. Horaires : {{horaires}}
Enseignant(e) : {{referent}}. Visite du ………………………

Avec le tuteur
- Assiduité et ponctualité :                     ☐ très bien   ☐ bien   ☐ à améliorer   ☐ insuffisant
- Relation avec les personnes accueillies :     ☐ très bien   ☐ bien   ☐ à améliorer   ☐ insuffisant
- Intégration dans l'équipe :                    ☐ très bien   ☐ bien   ☐ à améliorer   ☐ insuffisant
- Prise d'initiative :                           ☐ très bien   ☐ bien   ☐ à améliorer   ☐ insuffisant
- Respect des consignes et du secret professionnel : ☐ très bien   ☐ bien   ☐ à améliorer   ☐ insuffisant

Activités confiées à l'élève :
……………………………………………………………………………………………
……………………………………………………………………………………………

Avec l'élève : ce qui se passe bien, ce qui est difficile
……………………………………………………………………………………………
……………………………………………………………………………………………

Points à revoir, suites à donner :
……………………………………………………………………………………………

Absences signalées : {{absences}}`,
  },
  famille: {
    nom: 'Document : lettre aux familles',
    objet: 'Stage {{de_eleve}} du {{debut}} au {{fin}}',
    texte: `Madame, Monsieur,

{{eleve}} ({{classe}}) effectuera sa période de formation en milieu professionnel du {{debut}} au {{fin}} :

{{structure}}
{{structure_adresse}}
Service : {{service}}
Horaires : {{horaires}}
Tuteur ou tutrice : {{tuteur}}

Le stage fait partie de la formation et compte pour le diplôme : la présence est obligatoire chaque jour. En cas d'absence, prévenez le jour même la structure et le lycée ({{lycee_tel}}).

L'enseignant(e) qui suit le stage est {{referent}} ({{referent_email}}). N'hésitez pas à nous contacter pour toute question.

Ce stage ouvre droit à l'allocation de PFMP versée par l'État, à condition que la structure remette l'attestation de fin de stage.

Bien cordialement,
{{professeur}}
{{lycee}}`,
  },
  attestation: {
    nom: 'Document : attestation de stage',
    objet: 'Attestation de période de formation en milieu professionnel',
    texte: `Je soussigné(e) ……………………………………, représentant {{structure}}, {{structure_adresse}},

atteste que {{eleve}}, élève de {{classe}} au {{lycee}}, préparant le bac pro {{filiere}},

a effectué une période de formation en milieu professionnel du {{debut}} au {{fin}}, soit {{semaines}} semaines, dans le service : {{service}}.

Absences : {{absences}}
Jours de présence effective : {{jours_presence}}

Activités réalisées :
……………………………………………………………………………………………
……………………………………………………………………………………………

Fait à …………………………, le …………………

Signature du tuteur ou de la tutrice                              Cachet de la structure`,
  },
};

/* ---------- Voiture et vélo ---------- */
// Durée estimée d'après la distance à vol d'oiseau (relevé sur 80 itinéraires IGN en Île-de-France), affichée avant le calcul réel.
const PALIERS = { voiture: [[0, 2], [2, 11], [4.3, 18], [8, 26], [13, 34], [20, 40], [29, 52], [60, 95]], velo: [[0, 1], [60, 300]] };
export function estimer(mode, km) {
  const p = PALIERS[mode], i = Math.max(1, p.findIndex(([d]) => d >= km)), [a, x] = p[i], [b, y] = p[i - 1];
  return Math.round(y + ((x - y) * (km - b)) / (a - b));
}
// Distance à vol d'oiseau au-delà de laquelle un lieu est sûrement trop loin.
export const porteeMax = (mode, minutes) => { let km = 1; while (km < 60 && estimer(mode, km) < minutes * 1.35) km++; return km; };
