// Lycée, élèves, structures et échanges inventés, placés autour d'une vraie ville.
// Utilisé par « npm run demo » et par la démonstration en ligne.
import { aujourdhui, plusJours, TYPES } from '../js/regles.js';

export const COMPTES = [['Camille', 'Rivière'], ['Nadia', 'Benali'], ['Hugo', 'Lambert']].map(([prenom, nom]) => ({ prenom, nom, email: `${prenom.toLowerCase()}@demo.example` }));
export const MOT_DE_PASSE = 'demonstration';
export const VILLE = { nom: 'Créteil', lat: 48.76974, lon: 2.47117 };

const STRUCTURES = {
  ehpad: ['EHPAD Les Tilleuls', 'EHPAD Le Clos Fleuri', 'EHPAD Les Glycines', 'EHPAD Bel Horizon', 'EHPAD La Roseraie', 'EHPAD Les Magnolias'],
  residence: ['Résidence Les Acacias', 'Résidence du Verger', 'Résidence Les Hortensias'],
  hopital: ['Centre hospitalier de la Vallée', 'Clinique du Grand Parc'],
  handicap_adultes: ["Foyer de vie L'Envol", 'MAS Les Alizés', 'Foyer Les Deux Rives'],
  handicap_enfants: ['IME Les Passerelles'],
  ecole: ['École maternelle Les Coquelicots', 'École primaire du Vieux Chêne', 'École maternelle La Farandole'],
  acm: ['Centre de loisirs Les Galopins', 'Accueil périscolaire Arc-en-Ciel'],
  creche: ['Multi-accueil Les Lutins'],
  social: ['Centre social du Moulin'],
  domicile: ['Aide à domicile Au Fil des Jours', 'Services à la personne Le Trèfle'],
};
const PRENOMS = 'Inès Lucas Chloé Mathis Sarah Enzo Manon Yanis Jade Théo Lina Nathan Emma Amine Louise Noah Zoé Rayan Clara Tom Maëlys Adam Lola Sacha Anaïs Kylian'.split(' ');
const NOMS = 'Garnier Faure Roussel Mercier Blanc Guérin Boyer Chevalier Colin Perrin Morel Fontaine Lemoine Barbier Renard Picard Marchand Dumas Masson Leroux Aubert Caron Vidal Royer Noël Benoit'.split(' ');
const deux = (n) => String(n).padStart(2, '0');

// session() renvoie une fonction (chemin, corps, méthode) qui garde sa propre connexion.
export async function peupler({ db, annuaire, session, portail, code: codeInstallation, centre = VILLE }) {
  const J = aujourdhui(), [a, b, c] = [session(), session(), session()];
  await a('installer', { code: codeInstallation, lycee: 'Lycée de démonstration', ...COMPTES[0], mdp: MOT_DE_PASSE });
  const { code } = await a('etat', null, 'GET');
  await b('rejoindre', { code, ...COMPTES[1], mdp: MOT_DE_PASSE });
  await c('rejoindre', { code, ...COMPTES[2], mdp: MOT_DE_PASSE });
  db.regler('lycee', { nom: 'Lycée de démonstration', ville: centre.nom, tel: '01 99 00 10 00', email: 'lycee@demo.example', proviseur: 'Mme Exemple', lat: centre.lat, lon: centre.lon });

  const classes = [];
  for (const [nom, filiere, niveau, pp_id] of [['1ASSP', 'ASSP', '1', 1], ['1AEPA', 'AEPA', '1', 2], ['TASSP', 'ASSP', 'T', 3]]) classes.push(await a('classes', { nom, filiere, niveau, pp_id }));

  const { lieux } = await a('annuaire', { lat: centre.lat, lon: centre.lon, rayon: 25, types: ['mairie'] });
  const proches = lieux.filter((_, i) => i % 3 === 0).slice(0, 14);
  const communes = proches.length ? proches : [{ cp: '', ville: centre.nom, lat: centre.lat, lon: centre.lon }];
  // Les communes sont déjà situées dans l'annuaire : inutile de les redemander au géocodeur.
  for (const m of communes) await annuaire.memo(`geo|${`${m.cp} ${m.ville}`.trim().toLowerCase()}`, async () => ({ lat: m.lat, lon: m.lon }));
  await a('import/eleves', {
    lignes: PRENOMS.map((prenom, i) => ({ prenom, nom: NOMS[i], classe: classes[i < 10 ? 0 : i < 18 ? 1 : 2].nom, cp: communes[i % communes.length].cp, ville: communes[i % communes.length].ville, rayon: [10, 25, null, 40][i % 4], semaines_avant: i < 18 ? 6 : 14, tel: `06 39 98 00 ${deux(10 + i)}` })),
  });

  const passee = await a('periodes', { nom: 'PFMP 3 (automne)', debut: plusJours(J, -60), fin: plusJours(J, -34), classes: [classes[0].id, classes[1].id] });
  const cours = await a('periodes', { nom: 'PFMP terminale', debut: plusJours(J, -8), fin: plusJours(J, 12), classes: [classes[2].id] });
  const avenir = await a('periodes', { nom: 'PFMP 4 (premières)', debut: plusJours(J, 16), fin: plusJours(J, 43), classes: [classes[0].id, classes[1].id] });

  let n = 0;
  for (const [type, noms] of Object.entries(STRUCTURES)) {
    for (const nom of noms) {
      const m = communes[(n * 5) % communes.length], angle = n * 2.4;
      await b('structures', { nom, type, publics: TYPES[type].publics, adresse: `${3 + n * 2} rue de l'Exemple`, cp: m.cp, ville: m.ville, lat: m.lat + 0.008 * Math.sin(angle), lon: m.lon + 0.011 * Math.cos(angle), tel: `01 99 00 10 ${deux(10 + n)}`, email: `contact${n + 1}@structure.example`, notes: 'Structure inventée pour la démonstration.' });
      n++;
    }
  }
  const e1 = await a('etat', null, 'GET');
  const S = e1.structures, E = (k) => e1.eleves.filter((e) => e.classe_id === classes[k].id), de = (...t) => S.filter((s) => t.includes(s.type));
  const placer = async (qui, eleve, periode, s, jalons = [], plus = {}) => {
    const x = await qui('affectations', { eleve_id: eleve.id, periode_id: periode.id, structure_id: s.id, public: s.publics[0], ...plus });
    for (const etape of jalons) await qui('jalons', { affectation_id: x.id, etape, fait: true });
    return x;
  };
  const TOUT = ['accord', 'envoi', 'structure', 'famille', 'lycee'];
  const pa = de('ehpad', 'residence'), enf = de('ecole', 'acm', 'creche', 'handicap_enfants', 'social');
  for (const [i, e] of E(0).entries()) await placer(a, e, passee, pa[i % pa.length], [...TOUT, ...(i % 4 ? ['attestation'] : [])], { referent_id: 1 + (i % 3) });
  for (const [i, e] of E(1).entries()) await placer(b, e, passee, enf[i % enf.length], [...TOUT, 'attestation'], { referent_id: 2 });
  const adultes = [...de('hopital', 'handicap_adultes'), ...de('ehpad')];
  for (const [i, e] of E(2).entries()) {
    const x = await placer(c, e, cours, adultes[i], i === 2 ? TOUT.slice(0, 3) : TOUT, { referent_id: 1 + (i % 3), tuteur_nom: ['Mme Petit', 'M. Roy', 'Mme Diallo'][i % 3] });
    if (i < 4) await c('suivis', { affectation_id: x.id, type: 'appel', fait_le: plusJours(J, -6), user_id: 1 + (i % 3), note: 'Bonne intégration.' });
    if (i === 1) await c('suivis', { affectation_id: x.id, type: 'visite', prevu_le: plusJours(J, 2), user_id: 2 });
    if (i === 4) await portail(x.jeton, { action: 'rappel', texte: "Question sur les horaires, joignable l'après-midi." });
  }
  const dem = (qui, s, resultat, plus) => qui('demarches', { structure_id: s.id, periode_id: avenir.id, canal: 'tel', resultat, ...plus });
  await dem(a, pa[0], 'oui', { places: 2, service: 'Unité protégée', contact_nom: 'Mme Laurent' });
  await dem(b, pa[1], 'oui', { places: 2 });
  await dem(c, pa[2], 'oui', { places: 1 });
  await dem(a, de('ecole')[0], 'oui', { places: 1, service: 'Petite section' });
  await dem(b, de('acm')[0], 'oui', { places: 2, filieres: ['AEPA'] });
  await dem(c, de('handicap_adultes')[0], 'oui', { places: 2, filieres: ['ASSP'] });
  await dem(b, pa[3], 'attente', { relance_le: plusJours(J, -1), note: 'La cadre de santé revient lundi.' });
  await dem(a, pa[4], 'rappeler', { relance_le: J, note: 'Rappeler avant 11 h.' });
  await dem(c, pa[5], 'non', { note: "Déjà complet, retenter à l'automne." });
  await a('prises', { structures: S.filter((s) => !dejaVues(s, pa, de)).slice(-4, -1).map((s) => s.id), pour_id: 1 });
  const { berceaux } = await a('etat', null, 'GET');
  await placer(a, E(0)[0], avenir, pa[1], ['accord', 'envoi'], { berceau_id: berceaux.find((x) => x.structure_id === pa[1].id).id, referent_id: 1 });
  for (const [i, v] of [['enfants'], ['agees'], ['enfants', 'agees']].entries()) await a(`eleves/${E(1)[i].id}`, { voeux: v });
  await portail(E(0)[3].jeton, { action: 'demarche', structure: 'Crèche Les Petits Pas', canal: 'visite', resultat: 'oui', periode_id: avenir.id, note: 'Mme Simon, directrice' });
  await b('taches', { titre: 'Préparer le courrier aux familles', echeance: plusJours(J, 4) });
  await c('commentaires', { entite: 'structures', entite_id: pa[0].id, texte: 'Se garer derrière le bâtiment, accueil au 1er étage.' });
  return { periode: avenir.id };
}
const dejaVues = (s, pa, de) => [...pa.slice(0, 6), de('ecole')[0], de('acm')[0], de('handicap_adultes')[0]].includes(s);
