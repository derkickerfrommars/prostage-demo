// Lycée, élèves, structures et échanges inventés, placés autour d'une vraie ville.
// Utilisé par « npm run demo » et par la démonstration en ligne.
import { aujourdhui, plusJours, versDate, TYPES } from '../js/regles.js';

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
// Noms inventés, assemblés pour ressembler à ceux d'un lycée professionnel d'Île-de-France. Dix élèves par classe.
const ELEVES = [
  ['Aïssatou', 'Diallo', '2ASSP1'], ['Inès', 'Benamar', '2ASSP1'], ['Maëva', 'Gomis', '2ASSP1'], ['Fatoumata', 'Traoré', '2ASSP1'], ['Kenza', 'Haddad', '2ASSP1'],
  ['Océane', 'Jean-Baptiste', '2ASSP1'], ['Lina', 'Boudjemaa', '2ASSP1'], ['Priya', 'Selvarajah', '2ASSP1'], ['Mariama', 'Camara', '2ASSP1'], ['Chloé', 'Moreau', '2ASSP1'],
  ['Yasmine', 'Cherif', '2ASSP2'], ['Djeneba', 'Coulibaly', '2ASSP2'], ['Sarah', 'Mansouri', '2ASSP2'], ['Grâce', 'Ilunga', '2ASSP2'], ['Elif', 'Yildiz', '2ASSP2'],
  ['Clara', 'Martins', '2ASSP2'], ['Andreea', 'Popescu', '2ASSP2'], ['Rokia', 'Doumbia', '2ASSP2'], ['Manon', 'Lefèvre', '2ASSP2'], ['Leïla', 'Amrani', '2ASSP2'],
  ['Souleymane', 'Bathily', '2AEPA'], ['Rayan', 'Belkacem', '2AEPA'], ['Shaïna', 'Jean-Louis', '2AEPA'], ['Enzo', 'Ferreira', '2AEPA'], ['Naomi', 'Mbemba', '2AEPA'],
  ['Adam', 'Khelifi', '2AEPA'], ['Kevin', 'Nguyen', '2AEPA'], ['Melissa', 'Hamidi', '2AEPA'], ['Lucas', 'Petitjean', '2AEPA'], ['Awa', 'Cissé', '2AEPA'],
  ['Assia', 'Bensaïd', '1ASSP1'], ['Hawa', 'Sow', '1ASSP1'], ['Jade', 'Fontaine', '1ASSP1'], ['Khadija', 'El Idrissi', '1ASSP1'], ['Laetitia', 'Sainte-Rose', '1ASSP1'],
  ['Mélina', 'Pereira', '1ASSP1'], ['Nour', 'Hammami', '1ASSP1'], ['Sabrina', 'Kanté', '1ASSP1'], ['Thuy', 'Tran', '1ASSP1'], ['Ornella', 'Kabeya', '1ASSP1'],
  ['Bintou', 'Fofana', '1ASSP2'], ['Camille', 'Robin', '1ASSP2'], ['Dounia', 'Rahmani', '1ASSP2'], ['Esther', 'Mabiala', '1ASSP2'], ['Hind', 'Bouzid', '1ASSP2'],
  ['Jennifer', 'Da Costa', '1ASSP2'], ['Kadiatou', 'Barry', '1ASSP2'], ['Louna', 'Marchal', '1ASSP2'], ['Myriam', 'Taleb', '1ASSP2'], ['Rania', 'Saïdi', '1ASSP2'],
  ['Bilal', 'Zerrouki', '1AEPA'], ['Coumba', 'Ndiaye', '1AEPA'], ['Ethan', 'Lopes', '1AEPA'], ['Ilyès', 'Mekki', '1AEPA'], ['Joana', 'Tavares', '1AEPA'],
  ['Kylian', 'Morin', '1AEPA'], ['Mohamed', 'Benhamou', '1AEPA'], ['Nesrine', 'Lakhdar', '1AEPA'], ['Samy', 'Ouali', '1AEPA'], ['Tracy', 'Mukendi', '1AEPA'],
  ['Amina', 'Diakhaby', 'TASSP1'], ['Célia', 'Benkirane', 'TASSP1'], ['Divine', 'Nzuzi', 'TASSP1'], ['Emma', 'Girard', 'TASSP1'], ['Farah', 'Lahlou', 'TASSP1'],
  ['Habibatou', 'Sylla', 'TASSP1'], ['Imane', 'Kaddour', 'TASSP1'], ['Maryam', 'Raza', 'TASSP1'], ['Noémie', 'Clément', 'TASSP1'], ['Salimata', 'Konaté', 'TASSP1'],
  ['Anaïs', 'Lacroix', 'TASSP2'], ['Aya', 'Benali-Saïd', 'TASSP2'], ['Christelle', 'Pierre-Louis', 'TASSP2'], ['Fanta', 'Diarra', 'TASSP2'], ['Ikram', 'Ait Ahmed', 'TASSP2'],
  ['Kimberley', 'Mendes', 'TASSP2'], ['Lou', 'Garnier', 'TASSP2'], ['Mounia', 'Belhadj', 'TASSP2'], ['Sirine', 'Gharbi', 'TASSP2'], ['Yuna', 'Lin', 'TASSP2'],
  ['Abdoulaye', 'Keita', 'TAEPA'], ['Dylan', 'Teixeira', 'TAEPA'], ['Hamza', 'Boukhari', 'TAEPA'], ['Inaya', 'Charles', 'TAEPA'], ['Jordan', 'Moussa', 'TAEPA'],
  ['Kenzo', 'Lambert', 'TAEPA'], ['Mehdi', 'Saadi', 'TAEPA'], ['Nawel', 'Ferhat', 'TAEPA'], ['Siaka', 'Dembélé', 'TAEPA'], ['Yanis', 'Chaouch', 'TAEPA'],
];
const CLASSES = [['2ASSP1', 'ASSP', '2'], ['2ASSP2', 'ASSP', '2'], ['2AEPA', 'AEPA', '2'], ['1ASSP1', 'ASSP', '1'], ['1ASSP2', 'ASSP', '1'], ['1AEPA', 'AEPA', '1'], ['TASSP1', 'ASSP', 'T'], ['TASSP2', 'ASSP', 'T'], ['TAEPA', 'AEPA', 'T']];
const deux = (n) => String(n).padStart(2, '0');

// session() renvoie une fonction (chemin, corps, méthode) qui garde sa propre connexion.
export async function peupler({ db, annuaire, session, portail, code: codeInstallation, centre = VILLE }) {
  const J = aujourdhui(), [a, b, c] = [session(), session(), session()];
  await a('installer', { code: codeInstallation, lycee: 'Lycée de démonstration', ...COMPTES[0], mdp: MOT_DE_PASSE });
  const { code } = await a('etat', null, 'GET');
  await b('rejoindre', { code, ...COMPTES[1], mdp: MOT_DE_PASSE });
  await c('rejoindre', { code, ...COMPTES[2], mdp: MOT_DE_PASSE });
  db.regler('lycee', { nom: 'Lycée de démonstration', ville: centre.nom, tel: '01 99 00 10 00', email: 'lycee@demo.example', proviseur: 'Mme Exemple', lat: centre.lat, lon: centre.lon });

  // En ASSP, deux classes par niveau ; en Animation, une seule.
  const classes = [];
  for (const [i, [nom, filiere, niveau]] of CLASSES.entries()) classes.push(await a('classes', { nom, filiere, niveau, pp_id: 1 + (i % 3) }));
  const niveau = (n) => classes.filter((c) => c.niveau === n);

  const { lieux } = await a('annuaire', { lat: centre.lat, lon: centre.lon, rayon: 25, types: ['mairie'] });
  const proches = lieux.filter((_, i) => i % 3 === 0).slice(0, 14);
  const communes = proches.length ? proches : [{ cp: '', ville: centre.nom, lat: centre.lat, lon: centre.lon }];
  // Les communes sont déjà situées dans l'annuaire : inutile de les redemander au géocodeur.
  for (const m of communes) await annuaire.memo(`geo|${`${m.cp} ${m.ville}`.trim().toLowerCase()}`, async () => ({ lat: m.lat, lon: m.lon }));
  await a('import/eleves', {
    lignes: ELEVES.map(([prenom, nom, classe], i) => ({ prenom, nom, classe, cp: communes[(i * 7) % communes.length].cp, ville: communes[(i * 7) % communes.length].ville, rayon: [10, 25, null, 40][i % 4], semaines_avant: { 2: 0, 1: 6, T: 14 }[classe[0]], tel: `06 39 98 ${deux(10 + Math.floor(i / 50))} ${deux(10 + (i % 50))}` })),
  });

  const ids = (n) => niveau(n).map((c) => c.id);
  // Les périodes commencent un lundi et finissent un vendredi, comme au lycée.
  const lundi = plusJours(J, -((versDate(J).getDay() + 6) % 7)), sem = (n) => plusJours(lundi, 7 * n), fin = (debut, n) => plusJours(debut, 7 * n - 3);
  const passee = await a('periodes', { nom: 'PFMP 3 (premières)', debut: sem(-9), fin: fin(sem(-9), 4), classes: ids('1') });
  const cours = await a('periodes', { nom: 'PFMP terminales', debut: sem(-1), fin: fin(sem(-1), 4), classes: ids('T') });
  const avenir = await a('periodes', { nom: 'PFMP 4 (premières)', debut: sem(3), fin: fin(sem(3), 4), classes: ids('1') });
  await a('periodes', { nom: 'PFMP 1 (secondes)', debut: sem(10), fin: fin(sem(10), 3), classes: ids('2') });

  let n = 0;
  for (const [type, noms] of Object.entries(STRUCTURES)) {
    for (const nom of noms) {
      const m = communes[(n * 5) % communes.length], angle = n * 2.4;
      await b('structures', { nom, type, publics: TYPES[type].publics, adresse: `${3 + n * 2} rue de l'Exemple`, cp: m.cp, ville: m.ville, lat: m.lat + 0.008 * Math.sin(angle), lon: m.lon + 0.011 * Math.cos(angle), tel: `01 99 00 10 ${deux(10 + n)}`, email: `contact${n + 1}@structure.example`, notes: 'Structure inventée pour la démonstration.' });
      n++;
    }
  }
  const e1 = await a('etat', null, 'GET');
  const S = e1.structures, E = (n, f) => e1.eleves.filter((e) => niveau(n).some((c) => c.id === e.classe_id && c.filiere === f)), de = (...t) => S.filter((s) => t.includes(s.type));
  const placer = async (qui, eleve, periode, s, jalons = [], plus = {}) => {
    const x = await qui('affectations', { eleve_id: eleve.id, periode_id: periode.id, structure_id: s.id, public: s.publics[0], ...plus });
    for (const etape of jalons) await qui('jalons', { affectation_id: x.id, etape, fait: true });
    return x;
  };
  const TOUT = ['accord', 'envoi', 'structure', 'famille', 'lycee'];
  const pa = de('ehpad', 'residence'), enf = de('ecole', 'acm', 'creche', 'handicap_enfants', 'social');
  for (const [i, e] of E('1', 'ASSP').entries()) await placer([b, c][i % 2], e, passee, pa[i % pa.length], [...TOUT, ...(i % 7 ? ['attestation'] : [])], { referent_id: 1 + (i % 3) });
  for (const [i, e] of E('1', 'AEPA').entries()) await placer(b, e, passee, enf[i % enf.length], [...TOUT, 'attestation'], { referent_id: 2 });
  const adultes = [...de('hopital', 'handicap_adultes'), ...de('ehpad'), ...de('residence', 'domicile')];
  const terminales = [...E('T', 'ASSP').map((e, i) => [e, adultes[i % adultes.length]]), ...E('T', 'AEPA').map((e, i) => [e, enf[i % enf.length]])];
  for (const [i, [e, s]] of terminales.entries()) {
    const x = await placer(c, e, cours, s, i % 9 === 2 ? TOUT.slice(0, 3) : TOUT, { referent_id: 1 + (i % 3), tuteur_nom: ['Mme Petit', 'M. Roy', 'Mme Fernandes', 'M. Haddou'][i % 4], tuteur_fonction: ['Infirmière coordinatrice', 'Éducateur spécialisé', 'Directrice adjointe', 'Animateur référent'][i % 4], ...(i % 3 ? { tuteur_tel: `06 99 00 20 ${deux(10 + i)}` } : {}) });
    if (i % 6) await c('suivis', { affectation_id: x.id, type: 'appel', fait_le: plusJours(J, -6 + (i % 3)), user_id: 1 + (i % 3), note: 'Bonne intégration.' });
    if (i % 4 === 0) await c('suivis', { affectation_id: x.id, type: 'visite', fait_le: plusJours(J, -2), user_id: 1 + (i % 3) });
    else if (i % 4 !== 3) await c('suivis', { affectation_id: x.id, type: 'visite', prevu_le: plusJours(J, 2 + (i % 5)), user_id: 1 + (i % 3) });
    if (i === 4) await portail(x.jeton, { action: 'rappel', texte: "Question sur les horaires, joignable l'après-midi." });
  }
  const dem = (qui, s, resultat, plus) => qui('demarches', { structure_id: s.id, periode_id: avenir.id, canal: 'tel', resultat, ...plus });
  await dem(a, pa[0], 'oui', { places: 3, service: 'Unité protégée', contact_nom: 'Mme Laurent' });
  await dem(b, pa[1], 'oui', { places: 2 });
  await dem(c, pa[2], 'oui', { places: 1 });
  await dem(a, de('ecole')[0], 'oui', { places: 1, service: 'Petite section' });
  await dem(b, de('acm')[0], 'oui', { places: 2, filieres: ['AEPA'] });
  await dem(c, de('handicap_adultes')[0], 'oui', { places: 2, filieres: ['ASSP'] });
  await dem(b, pa[3], 'attente', { relance_le: plusJours(J, -1), note: 'La cadre de santé revient lundi.' });
  await dem(a, pa[4], 'rappeler', { relance_le: J, note: 'Rappeler avant 11 h.' });
  await dem(c, pa[5], 'non', { note: "Déjà complet cette année, retenter l'an prochain.", autre_annee: true });
  await dem(b, de('hopital')[1], 'non', { periode_id: passee.id, autre_periode: true, note: 'Pas de stagiaire en automne, possible au printemps.' });
  // Des lieux réels de l'annuaire, notés après coup : ceux qui ont accueilli nos élèves les années passées, ceux qui ont refusé.
  const connus = (await a('annuaire', { lat: centre.lat, lon: centre.lon, rayon: 6, types: ['ehpad', 'creche', 'handicap_adultes'] })).lieux.filter((_, i) => i % 4 === 1).slice(0, 5);
  for (const [i, l] of connus.entries()) await [a, b, c][i % 3]('demarches', { ref: l.ref, canal: 'tel', quand: 'avant', ...[{ resultat: 'oui', note: 'A accueilli deux élèves en 2024-2025.' }, { resultat: 'non', autre_annee: true, note: 'Travaux en cours, rappeler à la rentrée prochaine.' }, { resultat: 'oui', note: 'Tutrice très investie.' }, { resultat: 'non', note: 'Ne prend plus de stagiaires de lycée.' }, { resultat: 'oui' }][i] });
  await a('prises', { structures: S.filter((s) => !dejaVues(s, pa, de)).slice(-4, -1).map((s) => s.id), pour_id: 1 });
  const { berceaux } = await a('etat', null, 'GET');
  // Quelques premières déjà placées pour la PFMP 4, à différents stades.
  const premieres = E('1', 'ASSP'), animation = E('1', 'AEPA');
  const deja = [[premieres[0], pa[0], ['accord', 'envoi', 'structure', 'famille', 'lycee']], [premieres[11], pa[0], ['accord', 'envoi']], [premieres[5], pa[1], ['accord']], [premieres[14], pa[1], []],
    [premieres[2], pa[2], ['accord', 'envoi', 'structure']], [premieres[17], de('ecole')[0], ['accord']], [animation[1], de('acm')[0], ['accord', 'envoi', 'structure', 'famille', 'lycee']], [animation[6], de('acm')[0], []]];
  for (const [i, [e, s, j]] of deja.entries()) await placer([b, c, a][i % 3], e, avenir, s, j, { berceau_id: berceaux.find((x) => x.structure_id === s.id)?.id, referent_id: 1 + (i % 3) });
  for (const [i, v] of [['enfants'], ['agees'], ['enfants', 'agees']].entries()) await a(`eleves/${animation[i + 2].id}`, { voeux: v });
  await portail(premieres[3].jeton, { action: 'demarche', structure: 'Crèche Les Petits Pas', canal: 'visite', resultat: 'oui', periode_id: avenir.id, note: 'Mme Simon, directrice' });
  await b('taches', { titre: 'Préparer le courrier aux familles', echeance: plusJours(J, 4) });
  // Fin de terminale : deux semaines de stage pour les élèves qui ne poursuivent pas d'études.
  const fins = E('T', 'ASSP').filter((_, i) => i % 3 === 0).concat(E('T', 'AEPA').filter((_, i) => i % 3 === 1));
  await c('periodes', { nom: 'Fin de terminale (insertion)', debut: sem(22), fin: fin(sem(22), 2), classes: ids('T'), eleves: fins.map((e) => e.id) });
  await c('commentaires', { entite: 'structures', entite_id: pa[0].id, texte: 'Se garer derrière le bâtiment, accueil au 1er étage.' });
  // Tout vient d'être créé : on étale l'activité sur les semaines passées, pour un historique et un « Cette semaine » crédibles.
  const { n: nj, max } = db.un('SELECT count(*) AS n, max(id) AS max FROM journal');
  db.exec("UPDATE journal SET le = strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-' || ((? - id) * 50.0 / ?) || ' days') WHERE id < ? - 12", max, nj, max);
  db.exec("UPDATE jalons SET le = strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-' || (7 + (affectation_id * 13 + length(etape)) % 34) || ' days') WHERE affectation_id % 15 <> 0");
  db.exec("UPDATE affectations SET cree_le = strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-' || (8 + id % 30) || ' days') WHERE id % 6 <> 0");
  db.exec("UPDATE demarches SET le = strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-' || (id % 12) || ' days') WHERE le > date('now', '-1 day') AND id % 4 <> 0");
  return { periode: avenir.id };
}
const dejaVues = (s, pa, de) => [...pa.slice(0, 6), de('ecole')[0], de('acm')[0], de('handicap_adultes')[0]].includes(s);
