import {
  ORIGINES,
  FILIERES, NIVEAUX, PUBLICS, TYPES, STATUTS, CANAUX, RESULTATS, ETAPES, TYPES_SUIVI, CRITERES, NOTES,
  QUAND, anneeScolaire, REGLES_DEFAUT, MODELES_DEFAUT, TRAJET_MAX, aujourdhui, plusJours, semaines,
} from '../js/regles.js';
import { hacher, verifier, jeton, empreinte } from './secrets.js';
import { ouvrirSession, limiteur } from './auth.js';
import { geocoder, trajet, trajets, isochrone, telephone } from './ouvertes.js';
import { proposerAffectations, proposerReferents } from './appariement.js';

export class Erreur extends Error {
  constructor(code, message, detail) {
    super(message);
    this.code = code;
    this.detail = detail;
  }
}
const non = (code, message, detail) => { throw new Erreur(code, message, detail); };
const maintenant = () => new Date().toISOString();
export const DUREE_PRISE = 7; // jours pendant lesquels « je m'en occupe » réserve une structure

/* ---------- Validation ---------- */

const V = {
  texte: (max = 300) => (v) => (v == null || String(v).trim() === '' ? null : String(v).trim().slice(0, max)),
  choix: (o) => (v, c) => (Object.hasOwn(o, v) ? String(v) : non(400, `Valeur inconnue pour « ${c} »`)),
  choixOuNul: (o) => (v, c) => (v == null || v === '' ? null : V.choix(o)(v, c)),
  liste: (o) => (v, c) => (Array.isArray(v) && v.every((x) => Object.hasOwn(o, x)) ? JSON.stringify([...new Set(v)]) : non(400, `Liste invalide pour « ${c} »`)),
  ids: (v, c) => (Array.isArray(v) && v.every(Number.isInteger) ? JSON.stringify([...new Set(v)]) : non(400, `Liste invalide pour « ${c} »`)),
  entier: (min, max) => (v, c) => {
    if (v == null || v === '') return null;
    const n = Number(v);
    return Number.isInteger(n) && n >= min && n <= max ? n : non(400, `« ${c} » doit être un nombre entre ${min} et ${max}`);
  },
  reel: (min, max) => (v, c) => {
    if (v == null || v === '') return null;
    const n = Number(v);
    return Number.isFinite(n) && n >= min && n <= max ? n : non(400, `« ${c} » est hors limites`);
  },
  jour: (v, c) => {
    if (v == null || v === '') return null;
    return /^\d{4}-\d\d-\d\d$/.test(v) && plusJours(v, 0) === v ? v : non(400, `Date invalide pour « ${c} »`);
  },
  bool: (v) => (v ? 1 : 0),
  tel: (v) => telephone(v) || V.texte(40)(v),
  mail: (v) => {
    const s = V.texte(200)(v);
    return !s || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) ? s : non(400, `Adresse e-mail invalide : ${s}`);
  },
};
const id = V.entier(1, 2 ** 40);

const COLS = {
  classes: { nom: V.texte(40), filiere: V.choix(FILIERES), niveau: V.choix(NIVEAUX), pp_id: id },
  eleves: {
    classe_id: id, nom: V.texte(80), prenom: V.texte(80), naissance: V.jour, email: V.mail, tel: V.tel, adresse: V.texte(), cp: V.texte(10),
    ville: V.texte(80), rayon: V.entier(1, 200), voeux: V.liste(PUBLICS), semaines_avant: V.entier(0, 30), notes: V.texte(2000), archive: V.bool,
  },
  periodes: { nom: V.texte(80), debut: V.jour, fin: V.jour, semaines: V.entier(1, 20), classes: V.ids, eleves: V.ids },
  structures: {
    nom: V.texte(160), type: V.choix(TYPES), publics: V.liste(PUBLICS), siret: V.texte(20), ref: V.texte(80), adresse: V.texte(), cp: V.texte(10),
    ville: V.texte(80), lat: V.reel(-90, 90), lon: V.reel(-180, 180), tel: V.tel, email: V.mail, contact_nom: V.texte(120),
    contact_fonction: V.texte(120), statut: V.choix(STATUTS), notes: V.texte(4000), autre_periode: V.bool, autre_annee: V.bool,
  },
  berceaux: { structure_id: id, periode_id: id, places: V.entier(0, 50), service: V.texte(120), filieres: V.liste(FILIERES), note: V.texte(500) },
  affectations: {
    eleve_id: id, periode_id: id, structure_id: id, berceau_id: id, public: V.choixOuNul(PUBLICS), service: V.texte(120), tuteur_nom: V.texte(120),
    tuteur_fonction: V.texte(120), tuteur_tel: V.tel, tuteur_email: V.mail, horaires: V.texte(500), referent_id: id, notes: V.texte(4000), rappel_tuteur: V.texte(500), jours_effectues: V.reel(0, 200),
  },
  suivis: { affectation_id: id, type: V.choix(TYPES_SUIVI), prevu_le: V.jour, fait_le: V.jour, user_id: id, note: V.texte(4000) },
  absences: { affectation_id: id, debut: V.jour, jours: V.reel(0.5, 120), justifiee: V.bool },
  taches: { titre: V.texte(300), pour_id: id, echeance: V.jour, entite: V.texte(20), entite_id: id },
};
const OBLIGATOIRES = {
  classes: ['nom', 'filiere', 'niveau'], eleves: ['classe_id', 'nom', 'prenom'], periodes: ['nom', 'debut', 'fin'], structures: ['nom'],
  berceaux: ['structure_id', 'periode_id', 'places'], affectations: ['eleve_id', 'periode_id', 'structure_id'], suivis: ['affectation_id', 'type'],
  absences: ['affectation_id', 'debut'], taches: ['titre'],
};
const JSONS = ['voeux', 'publics', 'classes', 'filieres', 'eleves'];
// Une période concerne des classes, et parfois seulement certains de leurs élèves.
export const concerne = (p, e) => p.classes.includes(e.classe_id) && (!p.eleves?.length || p.eleves.includes(e.id));
const PARENTS = { classe_id: 'classes', periode_id: 'periodes', structure_id: 'structures', berceau_id: 'berceaux', eleve_id: 'eleves', affectation_id: 'affectations' };
const USERS = ['pp_id', 'referent_id', 'pour_id', 'user_id'];
const NOMS = { classes: 'la classe', eleves: "l'élève", periodes: 'la période', structures: 'la structure', berceaux: 'les places', affectations: "l'affectation", suivis: 'le suivi', absences: "l'absence", taches: 'la tâche' };

const ouvrirJson = (l) => {
  if (l) for (const c of JSONS) if (typeof l[c] === 'string') l[c] = JSON.parse(l[c]);
  return l;
};

export function creerApi({ db, annuaire, diffuser, codeInstallation }) {
  const tentatives = limiteur(10, 15 * 60e3);
  const portails = limiteur(40, 3600e3);

  /* ---------- Accès commun ---------- */

  const lireUn = (table, i) => ouvrirJson(db.un(`SELECT * FROM ${table} WHERE id = ? AND supprime_le IS NULL`, i));
  const exiger = (table, i) => lireUn(table, i) || non(404, `${NOMS[table]} n'existe plus`.replace(/^./, (c) => c.toUpperCase()));
  const tous = (table) => db.tous(`SELECT * FROM ${table} WHERE supprime_le IS NULL`).map(ouvrirJson);
  const nomEleve = (e) => `${e.prenom} ${e.nom}`;

  function journal(u, action, entite, entite_id, texte, detail) {
    db.inserer('journal', { le: maintenant(), user_id: u?.id ?? null, auteur: u ? `${u.prenom} ${u.nom}` : null, action, entite, entite_id, texte, detail: detail ? JSON.stringify(detail) : null });
  }

  function libelle(table, l) {
    if (table === 'eleves') return nomEleve(l);
    if (table === 'taches') return `« ${l.titre} »`;
    if (table === 'berceaux') return `${l.places} place${l.places > 1 ? 's' : ''} à ${db.un('SELECT nom FROM structures WHERE id = ?', l.structure_id)?.nom} (${db.un('SELECT nom FROM periodes WHERE id = ?', l.periode_id)?.nom})`;
    if (table === 'affectations') {
      const e = db.un('SELECT nom, prenom FROM eleves WHERE id = ?', l.eleve_id);
      return `${nomEleve(e)} à ${db.un('SELECT nom FROM structures WHERE id = ?', l.structure_id)?.nom} (${db.un('SELECT nom FROM periodes WHERE id = ?', l.periode_id)?.nom})`;
    }
    if (table === 'suivis' || table === 'absences') {
      const a = db.un('SELECT * FROM affectations WHERE id = ?', l.affectation_id);
      return `${table === 'suivis' ? TYPES_SUIVI[l.type].toLowerCase() : `absence du ${l.debut.split('-').reverse().join('/')}`} pour ${a ? libelle('affectations', a) : 'un stage'}`;
    }
    return l.nom;
  }

  function nettoyer(table, corps, creation) {
    const o = {};
    for (const [c, f] of Object.entries(COLS[table])) if (Object.hasOwn(corps, c)) o[c] = f(corps[c], c);
    for (const c of OBLIGATOIRES[table]) if ((creation || Object.hasOwn(o, c)) && (o[c] == null || o[c] === '')) non(400, `Le champ « ${c.replace('_id', '')} » est obligatoire`);
    for (const c of Object.keys(o)) {
      if (o[c] == null) continue;
      if (PARENTS[c]) exiger(PARENTS[c], o[c]);
      if (USERS.includes(c) && !db.un('SELECT 1 FROM users WHERE id = ?', o[c])) non(400, 'Enseignant inconnu');
    }
    return o;
  }

  /* ---------- Règles propres à certaines tables ---------- */

  const occupants = (berceauId, sauf = 0) =>
    db.tous('SELECT e.nom, e.prenom FROM affectations a JOIN eleves e ON e.id = a.eleve_id WHERE a.berceau_id = ? AND a.id <> ? AND a.supprime_le IS NULL', berceauId, sauf);

  function controler(table, o, avant, force) {
    const l = { ...avant, ...o };
    if (table === 'periodes' && l.fin < l.debut) non(400, 'La fin de la période est avant son début');
    if (table === 'berceaux' && avant && o.places != null && occupants(avant.id).length > o.places) non(409, `${occupants(avant.id).length} élève(s) sont déjà affectés sur ces places`);
    if (table !== 'affectations') return;
    const p = exiger('periodes', l.periode_id);
    const e = exiger('eleves', l.eleve_id);
    if (!p.classes.includes(e.classe_id)) non(400, `La classe de ${nomEleve(e)} n'est pas concernée par ${p.nom}`);
    if (!concerne(p, e)) non(400, `${nomEleve(e)} ne fait pas partie des élèves de ${p.nom}`);
    const autre = db.un('SELECT * FROM affectations WHERE eleve_id = ? AND periode_id = ? AND id <> ? AND supprime_le IS NULL', l.eleve_id, l.periode_id, avant?.id ?? 0);
    if (autre) non(409, `Un collègue a déjà affecté ${libelle('affectations', autre)}`);
    if (l.berceau_id) {
      const b = exiger('berceaux', l.berceau_id);
      if (b.structure_id !== l.structure_id || b.periode_id !== l.periode_id) non(400, 'Ces places concernent une autre structure ou une autre période');
      const pris = occupants(b.id, avant?.id ?? 0);
      if (pris.length >= b.places && !force) non(409, `Plus de place : ${pris.map(nomEleve).join(', ') || 'aucune place ouverte'}`, 'complet');
    }
  }

  /* ---------- Création, modification, corbeille ---------- */

  function creer(table, corps, u, { silencieux, force } = {}) {
    const o = nettoyer(table, corps, true);
    controler(table, o, null, force);
    if (table === 'structures') {
      o.publics = corps.publics?.length ? o.publics : JSON.stringify(TYPES[o.type || 'autre'].publics);
      if (o.ref && db.un('SELECT 1 FROM structures WHERE ref = ? AND supprime_le IS NULL', o.ref)) non(409, `${o.nom} est déjà dans votre carnet`);
    }
    if (table === 'eleves') o.jeton = jeton();
    if (table === 'affectations') {
      o.jeton = jeton();
      o.niveau = exiger('classes', exiger('eleves', o.eleve_id).classe_id).niveau;
    }
    Object.assign(o, { cree_le: maintenant(), cree_par: u?.id ?? null });
    const n = db.inserer(table, o);
    // Une place n'existe que si la structure a dit oui : l'accord est acquis.
    if (table === 'affectations' && o.berceau_id) db.exec('INSERT OR IGNORE INTO jalons VALUES (?, ?, ?, ?)', n, 'accord', u?.id ?? null, maintenant());
    const l = lireUn(table, n);
    if (!silencieux) journal(u, 'creation', table, n, `a ajouté ${libelle(table, l)}`);
    return l;
  }

  function modifier(table, i, corps, u, { force } = {}) {
    const avant = exiger(table, i);
    const o = nettoyer(table, corps, false);
    const egal = (c) => JSON.stringify(avant[c]) === (JSONS.includes(c) ? o[c] : JSON.stringify(o[c]));
    for (const c of Object.keys(o)) if (egal(c)) delete o[c];
    if (!Object.keys(o).length) return avant;
    if (corps.rev && corps.rev !== avant.rev && !force) {
      const qui = db.un('SELECT auteur FROM journal WHERE entite = ? AND entite_id = ? ORDER BY id DESC LIMIT 1', table, i);
      non(409, `${qui?.auteur || 'Un collègue'} a modifié cette fiche pendant que vous la remplissiez.`, 'conflit');
    }
    controler(table, o, avant, force);
    if (table === 'eleves' && (o.cp !== undefined || o.ville !== undefined)) Object.assign(o, { lat: null, lon: null });
    if (table === 'structures' && ['adresse', 'cp', 'ville'].some((c) => o[c] !== undefined) && o.lat === undefined) Object.assign(o, { lat: null, lon: null });
    db.modifier(table, i, { ...o, rev: avant.rev + 1 });
    const l = lireUn(table, i);
    if (table === 'structures' && l.ref && o.tel !== undefined) retenirNumero(l.ref, l.tel, u);
    const detail = Object.fromEntries(Object.keys(o).filter((c) => !['lat', 'lon', 'notes', 'note'].includes(c)).map((c) => [c, [avant[c], l[c]]]));
    journal(u, 'modification', table, i, `a modifié ${libelle(table, l)}`, detail);
    return l;
  }

  // Un numéro saisi vaut pour toute l'équipe et passe avant celui de l'annuaire, même si le lieu quitte le carnet.
  function retenirNumero(ref, tel, u) {
    if (tel) db.exec('INSERT INTO numeros VALUES (?, ?, ?, ?) ON CONFLICT(ref) DO UPDATE SET tel = excluded.tel, user_id = excluded.user_id, le = excluded.le', ref, tel, u?.id, maintenant());
    else db.exec('DELETE FROM numeros WHERE ref = ?', ref);
  }

  function supprimer(table, i, u) {
    const l = exiger(table, i);
    const compte = (t, c) => db.un(`SELECT count(*) n FROM ${t} WHERE ${c} = ? AND supprime_le IS NULL`, i).n;
    if (table === 'structures' && compte('affectations', 'structure_id')) non(409, 'Des élèves sont affectés dans cette structure. Retirez-les ou passez-la « En pause ».');
    if (table === 'berceaux' && compte('affectations', 'berceau_id')) non(409, 'Des élèves occupent ces places. Retirez-les d’abord.');
    if (table === 'classes' && compte('eleves', 'classe_id')) non(409, 'Cette classe contient encore des élèves.');
    if (table === 'periodes' && compte('affectations', 'periode_id')) non(409, 'Des élèves sont affectés sur cette période.');
    const le = maintenant();
    db.modifier(table, i, { supprime_le: le });
    if (table === 'eleves') db.exec('UPDATE affectations SET supprime_le = ? WHERE eleve_id = ? AND supprime_le IS NULL', le, i);
    if (table === 'structures' || table === 'periodes') db.exec(`UPDATE berceaux SET supprime_le = ? WHERE ${table === 'structures' ? 'structure_id' : 'periode_id'} = ? AND supprime_le IS NULL`, le, i);
    journal(u, 'suppression', table, i, `a supprimé ${libelle(table, l)}`);
  }

  function retablir(table, i, u) {
    const l = ouvrirJson(db.un(`SELECT * FROM ${table} WHERE id = ? AND supprime_le IS NOT NULL`, i)) || non(404, 'Déjà rétabli, ou effacé définitivement');
    for (const [c, t] of Object.entries(PARENTS)) if (l[c]) exiger(t, l[c]);
    controler(table, {}, l);
    if (table === 'structures' && l.ref && db.un('SELECT 1 FROM structures WHERE ref = ? AND supprime_le IS NULL', l.ref)) non(409, 'Cette structure a déjà été ajoutée de nouveau');
    db.modifier(table, i, { supprime_le: null });
    if (table === 'eleves') db.exec('UPDATE affectations SET supprime_le = NULL WHERE eleve_id = ? AND supprime_le = ?', i, l.supprime_le);
    if (table === 'structures' || table === 'periodes') db.exec(`UPDATE berceaux SET supprime_le = NULL WHERE ${table === 'structures' ? 'structure_id' : 'periode_id'} = ? AND supprime_le = ?`, i, l.supprime_le);
    journal(u, 'retablissement', table, i, `a rétabli ${libelle(table, l)}`);
  }

  // Un point de départ peut être un domicile : les trajets restent en mémoire, jamais sur le disque.
  const recents = new Map();
  async function ephemere(cle, calcul) {
    if (recents.has(cle)) return recents.get(cle);
    const v = await calcul();
    if (recents.size >= 200) recents.delete(recents.keys().next().value);
    recents.set(cle, v);
    return v;
  }

  /* ---------- Géocodage en arrière-plan ---------- */

  let enCours = false, relancer = false;
  async function localiser() {
    if (enCours) { relancer = true; return; }
    enCours = true;
    const ignores = new Set();
    try {
      for (;;) {
        // Pour un élève, seuls le code postal et la commune sortent du serveur.
        const l =
          db.tous("SELECT id, 'structures' t, trim(coalesce(adresse,'')||' '||coalesce(cp,'')||' '||coalesce(ville,'')) q FROM structures WHERE lat IS NULL AND ville IS NOT NULL AND supprime_le IS NULL")
            .concat(db.tous("SELECT id, 'eleves' t, trim(coalesce(cp,'')||' '||ville) q FROM eleves WHERE lat IS NULL AND ville IS NOT NULL AND supprime_le IS NULL"))
            .find((x) => !ignores.has(x.t + x.id + x.q));
        if (!l) break;
        ignores.add(l.t + l.id + l.q);
        const g = await annuaire.memo(`geo|${l.q.toLowerCase()}`, () => geocoder(l.q));
        if (g) db.exec(`UPDATE ${l.t} SET lat = ?, lon = ? WHERE id = ?`, g.lat, g.lon, l.id);
      }
      if (ignores.size) diffuser();
    } catch (e) {
      console.warn('Géocodage interrompu :', e.message);
    } finally {
      enCours = false;
      if (relancer) { relancer = false; localiser(); }
    }
  }

  /* ---------- État complet envoyé au navigateur ---------- */

  const regles = () => db.reglage('regles', REGLES_DEFAUT);
  const modeles = () => ({ ...MODELES_DEFAUT, ...db.reglage('modeles', {}) });

  function etat(u) {
    const admin = u.role === 'admin';
    return {
      moi: u, jour: aujourdhui(), lycee: db.reglage('lycee', {}), regles: regles(), modeles: modeles(),
      code: admin ? db.reglage('code') : undefined, annuaire: annuaire.infos, duree_prise: DUREE_PRISE,
      users: db.tous(`SELECT id, nom, prenom, email, role, quota, actif FROM users ORDER BY nom, prenom`),
      classes: tous('classes'), eleves: tous('eleves'), periodes: tous('periodes').sort((a, b) => a.debut.localeCompare(b.debut)),
      structures: tous('structures'), berceaux: tous('berceaux'), affectations: tous('affectations'), taches: tous('taches'),
      suivis: tous('suivis'), absences: tous('absences'), jalons: db.tous('SELECT * FROM jalons'),
      bilans: db.tous('SELECT * FROM bilans').map((b) => ({ ...b, notes: JSON.parse(b.notes) })),
      demarches: db.tous('SELECT * FROM demarches ORDER BY le'), commentaires: db.tous('SELECT * FROM commentaires ORDER BY le'),
      numeros: db.tous('SELECT * FROM numeros'),
      journal: db.tous("SELECT * FROM journal WHERE le >= date('now', '-35 days') OR id > (SELECT MAX(id) - 250 FROM journal) ORDER BY id DESC LIMIT 3000"),
    };
  }

  const admin = (u) => u.role === 'admin' || non(403, 'Réservé aux administrateurs');
  const motDePasse = (m) => (typeof m === 'string' && m.length >= 10 && m.length <= 200 ? m : non(400, 'Le mot de passe doit faire au moins 10 caractères'));
  const nouveauCode = () => jeton(9);

  async function inscrire(c, role) {
    const nom = V.texte(80)(c.nom) || non(400, 'Indiquez votre nom'), prenom = V.texte(80)(c.prenom) || non(400, 'Indiquez votre prénom');
    const email = V.mail(c.email) || non(400, 'Indiquez votre e-mail');
    const hash = await hacher(motDePasse(c.mdp));
    if (db.un('SELECT 1 FROM users WHERE email = ?', email)) non(409, 'Un compte existe déjà avec cet e-mail');
    return db.inserer('users', { nom, prenom, email, hash, role, cree_le: maintenant() });
  }

  // Un lieu de l'annuaire devient une structure du carnet (sans doublon).
  function depuisAnnuaire(ref, u) {
    const deja = ouvrirJson(db.un('SELECT * FROM structures WHERE ref = ? AND supprime_le IS NULL', ref));
    if (deja) return deja;
    const l = annuaire.parRef(ref) || non(404, "Ce lieu n'est plus dans l'annuaire");
    const tel = db.un('SELECT tel FROM numeros WHERE ref = ?', ref)?.tel;
    const { gestionnaire, origine, ...o } = l;
    const s = creer('structures', { ...o, tel: tel || o.tel, type: Object.hasOwn(TYPES, o.type) ? o.type : 'autre', email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(o.email || '') ? o.email : null, notes: [gestionnaire && gestionnaire !== o.nom && `Gestionnaire : ${gestionnaire}`, !tel && ORIGINES[origine] && `Numéro : ${ORIGINES[origine]}`].filter(Boolean).join('\n') || null }, u, { silencieux: true });
    journal(u, 'import', 'structures', s.id, `a ajouté ${s.nom} au carnet`);
    return s;
  }

  function noterDemarche(c, u) {
    const s = c.structure_id ? exiger('structures', id(c.structure_id)) : depuisAnnuaire(V.texte(80)(c.ref) || non(400, 'Structure manquante'), u);
    // Un contact noté après coup : daté du jour, ou de la fin de l'année scolaire précédente.
    const quand = V.choixOuNul(QUAND)(c.quand, 'date') || 'jour';
    const le = quand === 'avant' ? `${anneeScolaire(aujourdhui())}-07-01T12:00:00.000Z` : maintenant();
    const p = c.periode_id && c.quand !== 'avant' ? exiger('periodes', id(c.periode_id)) : null;
    const resultat = V.choix(RESULTATS)(c.resultat, 'résultat');
    const relance = ['attente', 'rappeler'].includes(resultat) ? V.jour(c.relance_le, 'relance') : null;
    db.inserer('demarches', {
      structure_id: s.id, user_id: u.id, periode_id: p?.id ?? null, canal: V.choix(CANAUX)(c.canal, 'canal'), resultat,
      note: V.texte(4000)(c.note), relance_le: quand === 'jour' ? relance : null, le,
    });
    const places = resultat === 'oui' && p && quand !== 'avant' ? V.entier(0, 50)(c.places, 'places') : 0;
    if (places) creer('berceaux', { structure_id: s.id, periode_id: p.id, places, service: c.service, filieres: c.filieres || [] }, u);
    const maj = { rev: s.rev + 1 };
    if (resultat === 'oui') Object.assign(maj, { statut: 'partenaire', autre_periode: 0, autre_annee: 0 });
    const ap = V.bool(c.autre_periode), aa = V.bool(c.autre_annee);
    if (resultat === 'non') Object.assign(maj, { statut: ap || aa ? 'pause' : 'refus', autre_periode: ap, autre_annee: aa });
    // Une réponse nette libère la structure ; une attente la garde au nom de l'enseignant.
    if (['oui', 'non'].includes(resultat)) Object.assign(maj, { pris_par: null, pris_le: null });
    else Object.assign(maj, { pris_par: u.id, pris_le: maintenant() });
    if (V.texte()(c.contact_nom)) maj.contact_nom = V.texte(120)(c.contact_nom);
    if (V.texte()(c.tel)) maj.tel = V.tel(c.tel);
    if (V.texte()(c.email)) maj.email = V.mail(c.email);
    db.modifier('structures', s.id, maj);
    if (s.ref && maj.tel && maj.tel !== s.tel) retenirNumero(s.ref, maj.tel, u);
    const suite = resultat === 'non' ? (ap || aa ? `, à recontacter ${[ap && 'pour une autre période', aa && 'une autre année'].filter(Boolean).join(' ou ')}` : ', ne plus solliciter') : '';
    journal(u, 'demarche', 'structures', s.id, `${quand === 'jour' ? 'a contacté' : `a noté un contact ${quand === 'avant' ? "d'une année précédente" : 'plus ancien'} avec`} ${s.nom} : ${RESULTATS[resultat].toLowerCase()}${places ? `, ${places} place${places > 1 ? 's' : ''}` : ''}${suite}`);
    return { structure_id: s.id };
  }

  const reservee = (s) => s.pris_par && Date.now() - Date.parse(s.pris_le) < DUREE_PRISE * 864e5;

  async function contextePropositions(periodeId, filtre) {
    const periode = exiger('periodes', periodeId);
    const classes = new Map(tous('classes').map((c) => [c.id, c]));
    const periodes = new Map(tous('periodes').map((p) => [p.id, p]));
    const structures = new Map(tous('structures').map((s) => [s.id, s]));
    const affectations = tous('affectations');
    const places = new Set(affectations.filter((a) => a.periode_id === periode.id).map((a) => a.eleve_id));
    const passes = new Map();
    for (const a of affectations) {
      if (a.periode_id === periode.id || !periodes.has(a.periode_id)) continue;
      passes.set(a.eleve_id, [...(passes.get(a.eleve_id) || []), { public: a.public, structure_id: a.structure_id, niveau: a.niveau, semaines: semaines(periodes.get(a.periode_id)) }]);
    }
    const eleves = tous('eleves').filter((e) => !e.archive && concerne(periode, e) && !places.has(e.id) && (!filtre || filtre.includes(e.id)));
    const berceaux = tous('berceaux')
      .filter((b) => b.periode_id === periode.id && !['pause', 'refus'].includes(structures.get(b.structure_id)?.statut))
      .map((b) => ({ ...b, libres: b.places - affectations.filter((a) => a.berceau_id === b.id).length }))
      .filter((b) => b.libres > 0);
    const transports = new Map(await Promise.all(eleves.filter((e) => e.lat != null).map(async (e) => [e.id, await annuaire.transports(e, { detail: false }).catch(() => null)])));
    return { eleves, berceaux, structures, classes, periode, passes, regles: regles(), transports };
  }

  const lieu = (o) => {
    const p = { lat: V.reel(-90, 90)(o?.lat, 'latitude'), lon: V.reel(-180, 180)(o?.lon, 'longitude') };
    return p.lat == null || p.lon == null ? non(400, 'Point de départ manquant') : p;
  };

  /* ---------- Portails élève et tuteur ---------- */

  function portailEleve(t) {
    const e = ouvrirJson(db.un('SELECT * FROM eleves WHERE jeton = ? AND supprime_le IS NULL AND archive = 0', t)) || non(404, "Ce lien n'est plus valable. Demandez-en un nouveau à votre professeur.");
    const classe = lireUn('classes', e.classe_id);
    const aff = tous('affectations').filter((a) => a.eleve_id === e.id);
    return {
      e,
      vue: {
        type: 'eleve', lycee: db.reglage('lycee', {}).nom, prenom: e.prenom, classe: classe?.nom, jour: aujourdhui(),
        periodes: tous('periodes').filter((p) => concerne(p, e)).sort((a, b) => a.debut.localeCompare(b.debut)).map((p) => {
          const a = aff.find((x) => x.periode_id === p.id);
          const s = a && lireUn('structures', a.structure_id), r = a?.referent_id && db.un('SELECT nom, prenom, email FROM users WHERE id = ?', a.referent_id);
          // Tant que la structure n'a pas donné son accord, l'élève ne voit pas la proposition.
          const sur = a && db.un("SELECT 1 FROM jalons WHERE affectation_id = ? AND etape = 'accord'", a.id);
          return {
            id: p.id, nom: p.nom, debut: p.debut, fin: p.fin,
            stage: sur ? { structure: s.nom, adresse: [s.adresse, s.cp, s.ville].filter(Boolean).join(' '), lat: s.lat, lon: s.lon, tel: s.tel, service: a.service, tuteur: a.tuteur_nom, horaires: a.horaires, referent: r ? `${r.prenom} ${r.nom}` : null, referent_email: r?.email } : null,
          };
        }),
        demarches: db.tous('SELECT structure_libre, canal, resultat, note, le, periode_id FROM demarches WHERE eleve_id = ? ORDER BY le DESC', e.id),
      },
    };
  }

  function portailTuteur(t) {
    const a = db.un('SELECT * FROM affectations WHERE jeton = ? AND supprime_le IS NULL', t);
    const p = a && lireUn('periodes', a.periode_id);
    if (!p || aujourdhui() > plusJours(p.fin, 45)) non(404, "Ce lien n'est plus valable. Contactez le lycée si besoin.");
    const e = lireUn('eleves', a.eleve_id), s = lireUn('structures', a.structure_id), l = db.reglage('lycee', {});
    const r = a.referent_id && db.un('SELECT nom, prenom, email FROM users WHERE id = ?', a.referent_id);
    const b = db.un('SELECT * FROM bilans WHERE affectation_id = ?', a.id);
    return {
      a, e, s, p,
      vue: {
        type: 'tuteur', lycee: l.nom, lycee_tel: l.tel, eleve: nomEleve(e), classe: lireUn('classes', e.classe_id)?.nom, structure: s.nom, service: a.service, horaires: a.horaires,
        periode: p.nom, debut: p.debut, fin: p.fin, jour: aujourdhui(), referent: r ? `${r.prenom} ${r.nom}` : null, referent_email: r?.email,
        arrive_le: a.arrive_le, rappel: a.rappel_tuteur, bilan: b && { notes: JSON.parse(b.notes), commentaire: b.commentaire },
        absences: db.tous('SELECT debut, jours FROM absences WHERE affectation_id = ? AND supprime_le IS NULL ORDER BY debut', a.id),
      },
    };
  }

  /* ---------- Routes ---------- */

  const routes = {
    // Ouvertes à tous
    'GET /api/depart': ({ u }) => ({ installe: Boolean(db.un('SELECT 1 FROM users')), connecte: Boolean(u), lycee: db.reglage('lycee', {}).nom }),

    'POST /api/installer': async ({ c, session, ip }) => {
      if (db.un('SELECT 1 FROM users')) non(409, 'Le site est déjà installé');
      if (tentatives.bloque(ip)) non(429, 'Trop d’essais, réessayez dans un quart d’heure');
      tentatives.compter(ip);
      if (c.code !== codeInstallation) non(403, "Code d'installation incorrect. Il est affiché dans la fenêtre où le site a été démarré.");
      const lycee = V.texte(160)(c.lycee) || non(400, 'Indiquez le nom du lycée');
      const n = await inscrire(c, 'admin');
      db.regler('lycee', { nom: lycee });
      db.regler('code', nouveauCode());
      journal(db.un('SELECT * FROM users WHERE id = ?', n), 'installation', null, null, `a créé l'espace du ${lycee}`);
      session(ouvrirSession(db, n, false));
    },

    'POST /api/rejoindre': async ({ c, session, ip }) => {
      if (tentatives.bloque(ip)) non(429, 'Trop d’essais, réessayez dans un quart d’heure');
      tentatives.compter(ip);
      if (!db.reglage('code') || c.code !== db.reglage('code')) non(403, "Ce lien d'invitation n'est plus valable. Demandez-en un nouveau à un collègue administrateur.");
      const n = await inscrire(c, 'prof');
      tentatives.oublier(ip);
      journal(db.un('SELECT * FROM users WHERE id = ?', n), 'arrivee', 'users', n, "a rejoint l'équipe");
      session(ouvrirSession(db, n, false));
      diffuser();
    },

    'POST /api/connexion': async ({ c, session, ip }) => {
      const email = String(c.email || '').trim().toLowerCase();
      const cles = [`ip:${ip}`, `mail:${email}`];
      if (cles.some((k) => tentatives.bloque(k))) non(429, 'Trop d’essais, réessayez dans un quart d’heure');
      const u = db.un('SELECT * FROM users WHERE email = ? AND actif = 1', email);
      if (!(await verifier(String(c.mdp || '').slice(0, 200), u?.hash))) {
        cles.forEach(tentatives.compter);
        non(401, 'E-mail ou mot de passe incorrect');
      }
      tentatives.oublier(cles[1]);
      session(ouvrirSession(db, u.id, Boolean(c.rester)));
    },

    'POST /api/nouveau-mdp': async ({ c, session }) => {
      const j = db.un('SELECT * FROM jetons_mdp WHERE hash = ? AND expire > ?', empreinte(String(c.jeton || '')), Date.now()) || non(403, "Ce lien a expiré. Demandez-en un nouveau à l'administrateur.");
      const hash = await hacher(motDePasse(c.mdp));
      db.transaction(() => {
        db.modifier('users', j.user_id, { hash });
        db.exec('DELETE FROM jetons_mdp WHERE user_id = ?', j.user_id);
        db.exec('DELETE FROM sessions WHERE user_id = ?', j.user_id);
      });
      session(ouvrirSession(db, j.user_id, false));
    },

    'GET /api/portail/:t': ({ p }) => {
      const a = db.un('SELECT 1 FROM affectations WHERE jeton = ?', p.t);
      return (a ? portailTuteur : portailEleve)(p.t).vue;
    },
    'POST /api/portail/:t': async ({ p, c }) => {
      if (portails.bloque(p.t)) non(429, 'Trop de messages envoyés, réessayez dans une heure');
      portails.compter(p.t);
      const tuteur = db.un('SELECT 1 FROM affectations WHERE jeton = ?', p.t);
      if (c.action === 'trajet') {
        const v = (tuteur ? null : portailEleve(p.t)) || non(400, 'Action inconnue');
        const s = v.vue.periodes.find((x) => x.id === c.periode_id)?.stage;
        if (!s?.lat) non(404, "L'adresse de la structure n'est pas localisée");
        const de = (await geocoder(V.texte(180)(c.adresse))) || non(404, 'Adresse introuvable');
        const [{ voiture, pied, velo }, tc] = await Promise.all([trajet(de, s), annuaire.transports(de).catch(() => null)]);
        return { depart: de.nom, voiture: voiture.minutes, pied: pied.minutes, velo: velo.minutes, tc: tc?.vers(s) || null };
      }
      const r = db.transaction(() => (tuteur ? actionTuteur(portailTuteur(p.t), c) : actionEleve(portailEleve(p.t), c)));
      diffuser();
      return r;
    },

    // Connecté
    'POST /api/deconnexion': ({ jetonSession, session }) => { db.exec('DELETE FROM sessions WHERE hash = ?', empreinte(jetonSession)); session(null); },
    'GET /api/etat': ({ u }) => etat(u),
    'GET /api/historique': ({ q }) => db.tous('SELECT * FROM journal WHERE entite = ? AND entite_id = ? ORDER BY id DESC LIMIT 100', q.entite, Number(q.id)),

    'POST /api/profil': async ({ u, c, jetonSession }) => {
      const o = { nom: V.texte(80)(c.nom) || u.nom, prenom: V.texte(80)(c.prenom) || u.prenom, quota: V.entier(0, 99)(c.quota, 'maximum de suivis') };
      if (c.mdp) {
        if (!(await verifier(String(c.ancien || ''), db.un('SELECT hash FROM users WHERE id = ?', u.id).hash))) non(403, 'Mot de passe actuel incorrect');
        o.hash = await hacher(motDePasse(c.mdp));
        db.exec('DELETE FROM sessions WHERE user_id = ? AND hash <> ?', u.id, empreinte(jetonSession));
      }
      db.modifier('users', u.id, o);
      diffuser();
    },

    'POST /api/demarches': ({ u, c }) => db.transaction(() => noterDemarche(c, u)),
    'POST /api/demarches/:id/traiter': ({ u, p }) => {
      const d = db.un('SELECT * FROM demarches WHERE id = ?', p.id) || non(404, 'Démarche introuvable');
      db.modifier('demarches', d.id, { traitee: 1 });
      journal(u, 'demarche', 'eleves', d.eleve_id, `a traité la démarche d'élève « ${d.structure_libre} »`);
    },

    // Numéro trouvé par un collègue : pour un lieu de l'annuaire (ref) ou une structure du carnet. Vide : retour à celui de l'annuaire.
    'POST /api/numeros': ({ u, c }) => db.transaction(() => {
      const s = c.structure_id ? exiger('structures', id(c.structure_id)) : c.ref ? ouvrirJson(db.un('SELECT * FROM structures WHERE ref = ? AND supprime_le IS NULL', String(c.ref))) : null;
      const ref = s ? s.ref : V.texte(80)(c.ref), lieu = ref && annuaire.parRef(ref);
      if (!s && !lieu) non(404, "Ce lieu n'est plus dans l'annuaire");
      const saisi = V.texte(40)(c.tel), tel = saisi && (telephone(saisi) || non(400, 'Ce numéro est incomplet. Il faut 10 chiffres, par exemple 01 23 45 67 89.'));
      if (s) {
        modifier('structures', s.id, { tel: tel || lieu?.tel || null }, u);
        if (!tel && ref) retenirNumero(ref, null, u);
        return;
      }
      const avant = db.un('SELECT tel FROM numeros WHERE ref = ?', ref)?.tel || lieu.tel || null;
      if (tel === avant) return;
      retenirNumero(ref, tel, u);
      const nom = [lieu.nom, lieu.ville].filter(Boolean).join(', ');
      journal(u, 'numero', null, null, tel ? `a enregistré le numéro de ${nom} : ${tel}${avant ? ` (avant : ${avant})` : ''}` : `a retiré le numéro saisi pour ${nom} (${avant})`);
    }),

    // « Je m'en occupe », pour soi ou pour un collègue, sur une ou plusieurs structures.
    'POST /api/prises': ({ u, c }) => db.transaction(() => {
      const liste = JSON.parse(V.ids(c.structures, 'structures'));
      const pour = c.pour_id ? db.un('SELECT * FROM users WHERE id = ? AND actif = 1', c.pour_id) || non(400, 'Enseignant inconnu') : null;
      const occupees = [];
      for (const i of liste) {
        const s = exiger('structures', i);
        if (pour && reservee(s) && s.pris_par !== pour.id && !c.force) { occupees.push(s); continue; }
        db.modifier('structures', i, { pris_par: pour?.id ?? null, pris_le: pour ? maintenant() : null });
        journal(u, 'prise', 'structures', i, !pour ? `a libéré ${s.nom}` : pour.id === u.id ? `s'occupe de contacter ${s.nom}` : `a confié ${s.nom} à ${pour.prenom} ${pour.nom}`);
      }
      if (occupees.length && liste.length === 1) {
        const q = db.un('SELECT prenom, nom FROM users WHERE id = ?', occupees[0].pris_par);
        non(409, `${q.prenom} ${q.nom} s'en occupe déjà`, 'prise');
      }
      return { faites: liste.length - occupees.length, occupees: occupees.map((s) => s.nom) };
    }),

    'POST /api/jalons': ({ u, c }) => {
      const a = exiger('affectations', id(c.affectation_id));
      const etape = V.choix(ETAPES)(c.etape, 'étape');
      if (c.fait) db.exec('INSERT OR IGNORE INTO jalons VALUES (?, ?, ?, ?)', a.id, etape, u.id, maintenant());
      else db.exec('DELETE FROM jalons WHERE affectation_id = ? AND etape = ?', a.id, etape);
      journal(u, 'jalon', 'affectations', a.id, `${c.fait ? 'a coché' : 'a décoché'} « ${ETAPES[etape]} » pour ${libelle('affectations', a)}`);
    },

    'POST /api/taches/:id/fait': ({ u, p, c }) => {
      const t = exiger('taches', p.id);
      db.modifier('taches', t.id, { fait_le: c.fait ? maintenant() : null, fait_par: c.fait ? u.id : null, rev: t.rev + 1 });
      journal(u, 'tache', 'taches', t.id, `${c.fait ? 'a terminé' : 'a rouvert'} la tâche « ${t.titre} »`);
    },

    'POST /api/commentaires': ({ u, c }) => {
      const entite = ['eleves', 'structures', 'affectations', 'periodes'].includes(c.entite) ? c.entite : non(400, 'Entité inconnue');
      const l = exiger(entite, id(c.entite_id));
      db.inserer('commentaires', { entite, entite_id: l.id, user_id: u.id, texte: V.texte(4000)(c.texte) || non(400, 'Message vide'), le: maintenant() });
      journal(u, 'message', entite, l.id, `a laissé un message sur ${libelle(entite, l)}`);
    },

    'GET /api/propositions/affectations': async ({ q }) => proposerAffectations(await contextePropositions(Number(q.periode), q.eleves?.split(',').map(Number))),
    'GET /api/propositions/referents': ({ q }) => proposerReferents({
      affectations: tous('affectations').filter((a) => a.periode_id === Number(q.periode)),
      structures: new Map(tous('structures').map((s) => [s.id, s])),
      profs: db.tous('SELECT id, quota FROM users WHERE actif = 1 AND (quota IS NULL OR quota > 0)'),
    }),
    // Une ligne refusée (place prise entre-temps) n'empêche pas les autres.
    'POST /api/propositions/valider': ({ u, c }) => {
      const refus = [];
      let faites = 0;
      for (const l of Array.isArray(c.lignes) ? c.lignes.slice(0, 500) : []) {
        try {
          db.transaction(() => (l.affectation_id ? modifier('affectations', id(l.affectation_id), { referent_id: l.referent_id }, u) : creer('affectations', l, u)));
          faites++;
        } catch (e) {
          if (!(e instanceof Erreur)) throw e;
          refus.push(e.message);
        }
      }
      return { faites, refus };
    },

    'POST /api/import/eleves': ({ u, c }) => db.transaction(() => {
      const bilan = { ajoutes: 0, mis_a_jour: 0, erreurs: [] };
      const classes = new Map(tous('classes').map((x) => [x.nom.toLowerCase(), x.id]));
      const cle = (e) => `${e.nom}|${e.prenom}`.toLocaleLowerCase('fr');
      const connus = Map.groupBy(tous('eleves'), cle);
      (Array.isArray(c.lignes) ? c.lignes.slice(0, 1000) : []).forEach((l, n) => {
        try {
          const classe_id = classes.get(String(l.classe || '').trim().toLowerCase()) || id(c.classe_id) || non(400, `classe « ${l.classe || ''} » inconnue`);
          const o = Object.fromEntries(Object.entries({ ...l, classe_id }).filter(([k, v]) => k !== 'classe' && v !== '' && v != null));
          const memes = connus.get(cle({ nom: String(l.nom || '').trim(), prenom: String(l.prenom || '').trim() })) || [];
          const deja = memes.length === 1 && (!o.naissance || !memes[0].naissance || o.naissance === memes[0].naissance) ? memes[0] : memes.find((m) => m.naissance && m.naissance === o.naissance);
          if (deja) { modifier('eleves', deja.id, { ...o, archive: 0 }, u); bilan.mis_a_jour++; }
          else { creer('eleves', o, u, { silencieux: true }); bilan.ajoutes++; }
        } catch (e) {
          if (!(e instanceof Erreur)) throw e;
          bilan.erreurs.push(`Ligne ${n + 1} : ${e.message}`);
        }
      });
      if (bilan.ajoutes) journal(u, 'import', 'eleves', null, `a importé ${bilan.ajoutes} élèves`);
      return bilan;
    }),

    // Depuis l'annuaire (refs) ou depuis un tableau (lignes).
    'POST /api/import/structures': ({ u, c }) => db.transaction(() => {
      const bilan = { ajoutes: 0, erreurs: [], ids: [] };
      const saisis = new Map(db.tous('SELECT ref, tel FROM numeros').map((x) => [x.ref, x.tel]));
      const lignes = Array.isArray(c.refs)
        ? c.refs.slice(0, 600).map((r) => annuaire.parRef(String(r))).filter(Boolean).map((l) => (saisis.has(l.ref) ? { ...l, tel: saisis.get(l.ref), origine: null } : l)).map(({ gestionnaire, origine, ...l }) => ({ ...l, notes: [gestionnaire && gestionnaire !== l.nom && `Gestionnaire : ${gestionnaire}`, ORIGINES[origine] && `Numéro : ${ORIGINES[origine]}`].filter(Boolean).join('\n') || null }))
        : (Array.isArray(c.lignes) ? c.lignes.slice(0, 1000) : []);
      lignes.forEach((l, n) => {
        try {
          const o = { ...l, type: Object.hasOwn(TYPES, l.type) ? l.type : 'autre' };
          if (l.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(l.email)) delete o.email;
          if (!l.ref && db.un("SELECT 1 FROM structures WHERE lower(nom) = lower(?) AND lower(coalesce(ville,'')) = lower(coalesce(?,'')) AND supprime_le IS NULL", String(l.nom || '').trim(), String(l.ville || '').trim())) non(409, `${l.nom} est déjà dans le carnet`);
          bilan.ids.push(creer('structures', o, u, { silencieux: true }).id);
          bilan.ajoutes++;
        } catch (e) {
          if (!(e instanceof Erreur)) throw e;
          bilan.erreurs.push(c.refs ? e.message : `Ligne ${n + 1} : ${e.message}`);
        }
      });
      if (bilan.ajoutes) journal(u, 'import', 'structures', bilan.ids.length === 1 ? bilan.ids[0] : null, bilan.ajoutes === 1 ? `a ajouté ${lireUn('structures', bilan.ids[0]).nom} au carnet` : `a ajouté ${bilan.ajoutes} structures au carnet`);
      return bilan;
    }),

    /* Annuaire, adresses et trajets : en POST pour que les adresses n'apparaissent dans aucun journal de serveur. */
    'POST /api/annuaire': ({ c }) => annuaire.chercher({
      ...lieu(c), rayon: V.entier(1, 60)(c.rayon, 'rayon') || 20, q: V.texte(80)(c.q), types: JSON.parse(V.liste(TYPES)(c.types, 'types')),
      tc: V.entier(5, 240)(c.tc, 'durée'), tout: c.tout === true,
    }),
    // Durées en transports en commun depuis un point vers plusieurs lieux ; null hors de la zone couverte.
    'POST /api/transports': async ({ c }) => {
      const t = await annuaire.transports(lieu(c.de));
      if (!Array.isArray(c.vers) || c.vers.length > 3000) non(400, 'Liste de lieux invalide');
      return t && { jour: t.jour, trajets: c.vers.map((x) => t.vers(lieu(x))) };
    },
    'POST /api/adresse': async ({ c }) => (await geocoder(V.texte(180)(c.q))) || non(404, 'Adresse introuvable. Ajoutez le code postal ou la commune.'),
    // Pour chaque lieu, les élèves qui peuvent s'y rendre en 1 h 15 au plus depuis leur commune, du plus proche au plus éloigné.
    'POST /api/transports/eleves': async ({ c }) => {
      if (!Array.isArray(c.vers) || c.vers.length > 300 || !Array.isArray(c.eleves) || c.eleves.length > 300) non(400, 'Liste invalide');
      const ids = new Set(c.eleves.map(Number)), lieux = c.vers.map(lieu);
      const departs = await Promise.all(tous('eleves').filter((e) => ids.has(e.id) && e.lat != null).map(async (e) => [e.id, await annuaire.transports(e, { detail: false })]));
      return lieux.map((l) => departs.map(([i, t]) => [i, t?.vers(l)?.minutes]).filter(([, m]) => m <= TRAJET_MAX).sort((x, y) => x[1] - y[1]));
    },
    'POST /api/trajet': ({ c }) => {
      const de = lieu(c.de), a = lieu(c.a);
      const cle = [de.lat, de.lon, a.lat, a.lon].map((x) => x.toFixed(4)).join('|');
      return ephemere(`trajet|${cle}`, async () => {
        const [t, tc] = await Promise.all([trajet(de, a), annuaire.transports(de).catch(() => null)]);
        return { ...t, tc: tc?.vers(a) || null };
      });
    },
    // Voiture ou vélo, vers 20 lieux au plus : un itinéraire calculé pour chacun.
    'POST /api/trajets': async ({ c }) => {
      const de = lieu(c.de), mode = c.mode === 'velo' ? 'velo' : 'voiture';
      if (!Array.isArray(c.vers) || c.vers.length > 20) non(400, 'Liste de lieux invalide');
      return trajets(de, c.vers.map(lieu), mode);
    },
    'POST /api/isochrone': ({ c }) => {
      const de = lieu(c), min = V.entier(5, 60)(c.minutes, 'durée') || 30, profil = c.profil === 'pedestrian' ? 'pedestrian' : 'car';
      return ephemere(`iso|${profil}|${min}|${de.lat.toFixed(4)}|${de.lon.toFixed(4)}`, () => isochrone(de, min, profil));
    },

    // Administration
    'POST /api/reglages': async ({ u, c }) => {
      admin(u);
      if (c.lycee) {
        const l = { nom: V.texte(160)(c.lycee.nom) || non(400, 'Indiquez le nom du lycée'), adresse: V.texte()(c.lycee.adresse), cp: V.texte(10)(c.lycee.cp), ville: V.texte(80)(c.lycee.ville), tel: V.tel(c.lycee.tel), email: V.mail(c.lycee.email), proviseur: V.texte(120)(c.lycee.proviseur) };
        const g = await geocoder([l.adresse, l.cp, l.ville].filter(Boolean).join(' ')).catch(() => null);
        db.regler('lycee', { ...l, lat: g?.lat ?? null, lon: g?.lon ?? null });
      }
      if (c.modele) {
        const { cle, objet, texte } = c.modele;
        if (!Object.hasOwn(MODELES_DEFAUT, cle)) non(400, 'Modèle inconnu');
        const m = db.reglage('modeles', {});
        if (texte == null) delete m[cle];
        else m[cle] = { nom: MODELES_DEFAUT[cle].nom, objet: V.texte(300)(objet) || '', texte: String(texte).slice(0, 60000) };
        db.regler('modeles', m);
      }
      if (c.regles) {
        const r = {};
        for (const f of Object.keys(FILIERES)) {
          r[f] = {
            total: V.entier(1, 40)(c.regles[f]?.total, 'total') || 20,
            exigences: (c.regles[f]?.exigences || []).slice(0, 8).map((e) => ({
              nom: V.texte(80)(e.nom) || non(400, "Nommez l'exigence"), publics: JSON.parse(V.liste(PUBLICS)(e.publics, 'publics')), semaines: V.entier(1, 40)(e.semaines, 'semaines') || 1,
              ...(e.niveaux?.length ? { niveaux: JSON.parse(V.liste(NIVEAUX)(e.niveaux, 'niveaux')) } : {}),
            })),
          };
        }
        db.regler('regles', r);
      }
      if (c.nouveau_code) db.regler('code', nouveauCode());
      journal(u, 'reglage', null, null, 'a modifié les réglages');
    },

    'POST /api/users/:id': ({ u, p, c }) => {
      admin(u);
      const x = db.un('SELECT * FROM users WHERE id = ?', p.id) || non(404, 'Compte introuvable');
      if (c.lien_mdp) {
        const t = jeton();
        db.exec('DELETE FROM jetons_mdp WHERE user_id = ? OR expire < ?', x.id, Date.now());
        db.inserer('jetons_mdp', { hash: empreinte(t), user_id: x.id, expire: Date.now() + 48 * 3600e3 });
        journal(u, 'compte', 'users', x.id, `a créé un lien de nouveau mot de passe pour ${x.prenom} ${x.nom}`);
        return { jeton: t };
      }
      const role = c.role === 'admin' ? 'admin' : c.role === 'prof' ? 'prof' : x.role;
      const actif = c.actif == null ? x.actif : Number(Boolean(c.actif));
      const autres = db.un("SELECT count(*) n FROM users WHERE role = 'admin' AND actif = 1 AND id <> ?", x.id).n;
      if (!autres && (role !== 'admin' || !actif)) non(409, 'Il faut garder au moins un administrateur');
      db.modifier('users', x.id, { role, actif });
      if (!actif) db.exec('DELETE FROM sessions WHERE user_id = ?', x.id);
      journal(u, 'compte', 'users', x.id, `a modifié le compte de ${x.prenom} ${x.nom}`);
    },

    // En septembre : chaque classe passe dans la suivante, les terminales sont archivées. `classes` : { id : classe suivante, ou 0 pour archiver }.
    'POST /api/annee-suivante': ({ u, c }) => {
      admin(u);
      const plan = Object.entries(c.classes || {}).map(([de, vers]) => [exiger('classes', id(Number(de))), Number(vers) ? exiger('classes', id(Number(vers))) : null]);
      if (!plan.length) non(400, 'Aucune classe à faire passer');
      return db.transaction(() => {
        const bilan = { passes: 0, archives: 0 };
        const eleves = plan.map(([de, vers]) => [de, vers, db.tous('SELECT * FROM eleves WHERE classe_id = ? AND archive = 0 AND supprime_le IS NULL', de.id)]);
        for (const [, vers, l] of eleves) for (const e of l) {
          if (vers) db.exec('UPDATE eleves SET classe_id = ?, rev = rev + 1 WHERE id = ?', vers.id, e.id);
          else db.exec('UPDATE eleves SET archive = 1, rev = rev + 1 WHERE id = ?', e.id);
          bilan[vers ? 'passes' : 'archives']++;
        }
        journal(u, 'annee', 'classes', null, `a fait passer les élèves à l'année suivante : ${eleves.map(([de, vers, l]) => `${de.nom} → ${vers ? vers.nom : 'archivés'} (${l.length})`).join(', ')}`);
        return bilan;
      });
    },

    // Effacement définitif (RGPD) : élèves archivés et corbeille. Les structures restent.
    'POST /api/purge': ({ u, c }) => {
      admin(u);
      const ids = db.tous('SELECT id FROM eleves WHERE archive = 1 OR supprime_le IS NOT NULL').map((e) => e.id);
      if (c.confirmer !== ids.length) return { eleves: ids.length };
      db.transaction(() => {
        for (const i of ids) {
          const aff = db.tous('SELECT id FROM affectations WHERE eleve_id = ?', i).map((a) => a.id);
          for (const a of aff) {
            db.exec("DELETE FROM commentaires WHERE entite = 'affectations' AND entite_id = ?", a);
            db.exec("DELETE FROM journal WHERE entite = 'affectations' AND entite_id = ?", a);
            for (const t of ['suivis', 'absences']) {
              db.exec(`DELETE FROM journal WHERE entite = '${t}' AND entite_id IN (SELECT id FROM ${t} WHERE affectation_id = ?)`, a);
            }
          }
          const taches = db.tous("SELECT id FROM taches WHERE (entite = 'eleves' AND entite_id = ?) OR (entite = 'affectations' AND entite_id IN (SELECT id FROM affectations WHERE eleve_id = ?))", i, i);
          for (const t of taches) {
            db.exec("DELETE FROM journal WHERE entite = 'taches' AND entite_id = ?", t.id);
            db.exec('DELETE FROM taches WHERE id = ?', t.id);
          }
          db.exec("DELETE FROM commentaires WHERE entite = 'eleves' AND entite_id = ?", i);
          db.exec("DELETE FROM journal WHERE entite = 'eleves' AND entite_id = ?", i);
          db.exec('DELETE FROM affectations WHERE eleve_id = ?', i);
          db.exec('DELETE FROM eleves WHERE id = ?', i);
        }
        journal(u, 'purge', null, null, `a effacé définitivement les données de ${ids.length} élèves`);
      });
      db.nettoyer();
      return { effaces: ids.length };
    },
  };

  function actionTuteur({ a, e, p, vue }, c) {
    const texteStage = libelle('affectations', a);
    if (c.action === 'arrivee') {
      if (a.arrive_le) return portailTuteur(a.jeton).vue;
      if (aujourdhui() < p.debut) non(400, "Le stage n'a pas encore commencé");
      db.modifier('affectations', a.id, { arrive_le: aujourdhui() });
      journal(null, 'tuteur', 'affectations', a.id, `Le tuteur a confirmé l'arrivée de ${texteStage}`);
    } else if (c.action === 'absence') {
      const debut = V.jour(c.debut, 'date') || non(400, 'Indiquez la date');
      if (debut < p.debut || debut > p.fin) non(400, 'Cette date est en dehors du stage');
      const jours = V.reel(0.5, 120)(c.jours, 'durée') || 1;
      if (vue.absences.some((x) => x.debut === debut)) non(409, 'Une absence est déjà signalée à cette date');
      db.inserer('absences', { affectation_id: a.id, debut, jours, source: 'tuteur', cree_le: maintenant() });
      journal(null, 'tuteur', 'affectations', a.id, `Le tuteur a signalé une absence de ${texteStage}`);
    } else if (c.action === 'rappel') {
      const texte = V.texte(500)(c.texte) || 'Le tuteur souhaite être rappelé.';
      db.modifier('affectations', a.id, { rappel_tuteur: texte });
      journal(null, 'tuteur', 'affectations', a.id, `Le tuteur demande à être rappelé au sujet de ${texteStage}`);
    } else if (c.action === 'bilan') {
      const notes = {};
      for (const k of Object.keys(CRITERES)) if (c.notes?.[k]) notes[k] = Number(V.choix(NOTES)(c.notes[k], CRITERES[k]));
      db.exec('INSERT INTO bilans VALUES (?, ?, ?, ?) ON CONFLICT(affectation_id) DO UPDATE SET notes = excluded.notes, commentaire = excluded.commentaire, le = excluded.le', a.id, JSON.stringify(notes), V.texte(4000)(c.commentaire), maintenant());
      journal(null, 'tuteur', 'affectations', a.id, `Le tuteur a rempli le bilan de ${nomEleve(e)}`);
    } else non(400, 'Action inconnue');
    return portailTuteur(a.jeton).vue;
  }

  function actionEleve({ e, vue }, c) {
    if (c.action !== 'demarche') non(400, 'Action inconnue');
    const nom = V.texte(160)(c.structure) || non(400, 'Indiquez le nom de la structure');
    const periode = c.periode_id ? vue.periodes.find((p) => p.id === c.periode_id) || non(400, 'Période inconnue') : null;
    const resultat = V.choix(RESULTATS)(c.resultat, 'réponse');
    db.inserer('demarches', { structure_libre: nom, eleve_id: e.id, periode_id: periode?.id ?? null, canal: V.choix(CANAUX)(c.canal, 'moyen'), resultat, note: V.texte(1000)(c.note), traitee: resultat === 'oui' ? 0 : 1, le: maintenant() });
    journal(null, 'eleve', 'eleves', e.id, `${nomEleve(e)} a contacté ${nom} : ${RESULTATS[resultat].toLowerCase()}`);
    return portailEleve(e.jeton).vue;
  }

  // Opérations communes à toutes les fiches
  for (const t of Object.keys(COLS)) {
    routes[`POST /api/${t}`] = ({ u, c }) => db.transaction(() => creer(t, c, u, { force: c.force }));
    routes[`POST /api/${t}/:id`] = ({ u, p, c }) => db.transaction(() => modifier(t, p.id, c, u, { force: c.force }));
    routes[`DELETE /api/${t}/:id`] = ({ u, p }) => db.transaction(() => supprimer(t, p.id, u));
    routes[`POST /api/${t}/:id/retablir`] = ({ u, p }) => db.transaction(() => retablir(t, p.id, u));
  }

  const PUBLIQUES = ['/api/depart', '/api/installer', '/api/rejoindre', '/api/connexion', '/api/nouveau-mdp', '/api/portail/'];
  const SANS_EFFET = ['/api/annuaire', '/api/adresse', '/api/trajet', '/api/trajets', '/api/isochrone', '/api/transports', '/api/transports/eleves'];
  const table = Object.entries(routes).map(([cle, f]) => {
    const [methode, chemin] = cle.split(' ');
    return { methode, f, motif: new RegExp(`^${chemin.replace(/:(\w+)/g, (_, n) => `(?<${n}>${n === 'id' ? '\\d+' : '[\\w-]+'})`)}$`), publique: PUBLIQUES.some((x) => chemin.startsWith(x)), poids: chemin.includes(':id') ? 0 : 1 };
  }).sort((a, b) => b.poids - a.poids);

  localiser();
  return {
    localiser,
    async traiter(methode, chemin, ctx) {
      for (const r of table) {
        const m = r.methode === methode && chemin.match(r.motif);
        if (!m) continue;
        if (!r.publique && !ctx.u) non(401, 'Connectez-vous pour continuer');
        const p = { ...m.groups };
        if (p.id) p.id = Number(p.id);
        const res = await r.f({ ...ctx, p });
        if (methode !== 'GET' && !r.publique && !SANS_EFFET.includes(chemin)) { diffuser(); localiser(); }
        return res ?? { ok: true };
      }
      non(404, 'Adresse inconnue');
    },
  };
}
