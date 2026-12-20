// Propositions automatiques : élèves -> berceaux, puis stages -> enseignants référents.
import { distance, parcours, semaines, PUBLICS, TRAJET_MAX } from '../js/regles.js';

const INTERDIT = 1e6;
const SANS_PLACE = 1e5;

// Algorithme hongrois (coût minimal), lignes <= colonnes. Renvoie la colonne de chaque ligne.
export function hongrois(cout) {
  const n = cout.length;
  if (!n) return [];
  const m = cout[0].length;
  const u = Array(n + 1).fill(0), v = Array(m + 1).fill(0), p = Array(m + 1).fill(0), chemin = Array(m + 1).fill(0);
  for (let i = 1; i <= n; i++) {
    p[0] = i;
    let j0 = 0;
    const min = Array(m + 1).fill(Infinity), vu = Array(m + 1).fill(false);
    do {
      vu[j0] = true;
      const i0 = p[j0];
      let delta = Infinity, j1 = 0;
      for (let j = 1; j <= m; j++) {
        if (vu[j]) continue;
        const c = cout[i0 - 1][j - 1] - u[i0] - v[j];
        if (c < min[j]) { min[j] = c; chemin[j] = j0; }
        if (min[j] < delta) { delta = min[j]; j1 = j; }
      }
      for (let j = 0; j <= m; j++) {
        if (vu[j]) { u[p[j]] += delta; v[j] -= delta; } else min[j] -= delta;
      }
      j0 = j1;
    } while (p[j0] !== 0);
    do { const j1 = chemin[j0]; p[j0] = p[j1]; j0 = j1; } while (j0);
  }
  const res = Array(n).fill(-1);
  for (let j = 1; j <= m; j++) if (p[j]) res[p[j] - 1] = j - 1;
  return res;
}

// Coût d'un couple élève/berceau, avec les raisons affichées à l'enseignant.
export function evaluer(eleve, berceau, structure, { passe, classe, periode, regles, tc }) {
  const raisons = [], alertes = [];
  if (berceau.filieres.length && !berceau.filieres.includes(classe.filiere)) return { cout: INTERDIT, raisons, alertes };

  let cout = 0;
  const km = distance(eleve, structure), transports = tc?.vers(structure);
  if (km == null) { cout += 25; alertes.push('distance inconnue'); }
  else {
    // Quand les horaires sont connus, la durée en transports compte plus que la distance : 2 minutes pour 1 km.
    cout += transports ? transports.minutes / 2 : km;
    if (transports) raisons.push(`${transports.minutes} min en transports`);
    raisons.push(`${km < 10 ? km.toFixed(1).replace('.', ',') : Math.round(km)} km`);
    if (tc && !transports) { cout += 60; alertes.push('mal desservi en transports'); }
    else if (transports?.minutes > TRAJET_MAX) { cout += 30; alertes.push("plus d'1 h 15 de trajet"); }
    if (eleve.rayon && km > eleve.rayon) { cout += 60; alertes.push(`au-delà des ${eleve.rayon} km possibles`); }
  }
  if (passe.some((a) => a.structure_id === structure.id)) { cout += 40; alertes.push('déjà venu dans cette structure'); }

  const bilan = parcours(classe.filiere, passe, regles);
  const n = semaines(periode);
  let meilleur = { gain: -1, public: structure.publics[0] || null, exigence: null, voeu: false };
  for (const pub of structure.publics) {
    const exigence = bilan.exigences.find((e) => e.reste > 0 && e.publics.includes(pub) && (!e.niveaux?.length || e.niveaux.includes(classe.niveau)));
    const voeu = eleve.voeux.includes(pub);
    const gain = (exigence ? 25 + Math.min(exigence.reste, n) : 0) + (voeu ? 15 : 0);
    if (gain > meilleur.gain) meilleur = { gain, public: pub, exigence, voeu };
  }
  cout -= Math.max(0, meilleur.gain);
  if (meilleur.exigence) raisons.push(`avance l'exigence « ${meilleur.exigence.nom} »`);
  if (meilleur.voeu) raisons.push(`vœu : ${PUBLICS[meilleur.public].toLowerCase()}`);
  if (structure.publics.length === 0) alertes.push('public accueilli non renseigné');
  return { cout, raisons, alertes, public: meilleur.public, km };
}

export function proposerAffectations({ eleves, berceaux, structures, classes, periode, passes, regles, transports = new Map() }) {
  const places = berceaux.flatMap((b) => Array(Math.max(0, b.libres)).fill(b));
  if (!eleves.length) return { propositions: [], sans: [] };
  const contexte = (e) => ({ passe: passes.get(e.id) || [], classe: classes.get(e.classe_id), periode, regles, tc: transports.get(e.id) });
  const memo = eleves.map((e) => {
    const vus = new Map();
    for (const b of berceaux) vus.set(b.id, evaluer(e, b, structures.get(b.structure_id), contexte(e)));
    return vus;
  });
  // Une colonne « sans place » par élève : le calcul aboutit même s'il manque des berceaux.
  const cout = eleves.map((_, i) => [...places.map((b) => memo[i].get(b.id).cout), ...eleves.map(() => SANS_PLACE)]);
  const choix = hongrois(cout);

  const propositions = [], sans = [];
  choix.forEach((j, i) => {
    const b = places[j];
    if (!b) { sans.push(eleves[i].id); return; }
    const { raisons, alertes, public: pub } = memo[i].get(b.id);
    propositions.push({ eleve_id: eleves[i].id, berceau_id: b.id, structure_id: b.structure_id, public: pub, raisons, alertes });
  });
  return { propositions, sans };
}

// Une structure = un seul enseignant ; on équilibre la charge en tenant compte de la commune.
export function proposerReferents({ affectations, structures, profs }) {
  const etat = profs.map((p) => ({ ...p, charge: 0, villes: new Set(), lieux: new Set() }));
  const trouver = (id) => etat.find((p) => p.id === id);
  const ajouter = (p, s, n) => { p.charge += n; p.villes.add(s.ville); p.lieux.add(s.id); };
  for (const a of affectations) if (a.referent_id && trouver(a.referent_id)) ajouter(trouver(a.referent_id), structures.get(a.structure_id), 1);

  const groupes = new Map();
  for (const a of affectations) if (!a.referent_id) groupes.set(a.structure_id, [...(groupes.get(a.structure_id) || []), a]);

  const propositions = [];
  for (const [sid, liste] of [...groupes].sort((a, b) => b[1].length - a[1].length || a[0] - b[0])) {
    const s = structures.get(sid);
    const note = (p) =>
      p.charge + (p.quota != null && p.charge + liste.length > p.quota ? 100 : 0)
      - (p.lieux.has(sid) ? 50 : 0) - (s.ville && p.villes.has(s.ville) ? 1.5 : 0);
    const choisi = etat.reduce((m, p) => (!m || note(p) < note(m) ? p : m), null);
    if (!choisi) break;
    const raison = choisi.lieux.has(sid) ? 'suit déjà cette structure' : s.ville && choisi.villes.has(s.ville) ? `déjà en visite à ${s.ville}` : 'équilibre la charge';
    const depasse = choisi.quota != null && choisi.charge + liste.length > choisi.quota;
    ajouter(choisi, s, liste.length);
    for (const a of liste) propositions.push({ affectation_id: a.id, referent_id: choisi.id, raisons: [raison], alertes: depasse ? ['dépasse le maximum fixé'] : [] });
  }
  return propositions;
}
