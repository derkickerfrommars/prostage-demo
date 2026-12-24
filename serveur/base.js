// Schéma et accès à la base, sans rien de propre à Node : la démonstration l'utilise aussi dans le navigateur.

const COMMUN = `rev INTEGER NOT NULL DEFAULT 1, cree_le TEXT NOT NULL, cree_par INTEGER, supprime_le TEXT`;

const MIGRATIONS = [
  `
CREATE TABLE reglages (cle TEXT PRIMARY KEY, valeur TEXT NOT NULL);
CREATE TABLE users (
  id INTEGER PRIMARY KEY, nom TEXT NOT NULL, prenom TEXT NOT NULL, email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  hash TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'prof', quota INTEGER, actif INTEGER NOT NULL DEFAULT 1, cree_le TEXT NOT NULL);
CREATE TABLE sessions (hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, expire INTEGER NOT NULL);
CREATE TABLE jetons_mdp (hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, expire INTEGER NOT NULL);

CREATE TABLE classes (id INTEGER PRIMARY KEY, nom TEXT NOT NULL, filiere TEXT NOT NULL, niveau TEXT NOT NULL, pp_id INTEGER, ${COMMUN});
CREATE TABLE eleves (
  id INTEGER PRIMARY KEY, classe_id INTEGER NOT NULL REFERENCES classes(id), nom TEXT NOT NULL, prenom TEXT NOT NULL,
  naissance TEXT, email TEXT, tel TEXT, adresse TEXT, cp TEXT, ville TEXT, lat REAL, lon REAL,
  rayon INTEGER, voeux TEXT NOT NULL DEFAULT '[]', semaines_avant INTEGER, notes TEXT, archive INTEGER NOT NULL DEFAULT 0,
  jeton TEXT UNIQUE, ${COMMUN});
CREATE TABLE periodes (
  id INTEGER PRIMARY KEY, nom TEXT NOT NULL, debut TEXT NOT NULL, fin TEXT NOT NULL, semaines INTEGER,
  classes TEXT NOT NULL DEFAULT '[]', ${COMMUN});
CREATE TABLE structures (
  id INTEGER PRIMARY KEY, nom TEXT NOT NULL, type TEXT NOT NULL DEFAULT 'autre', publics TEXT NOT NULL DEFAULT '[]', siret TEXT, ref TEXT,
  adresse TEXT, cp TEXT, ville TEXT, lat REAL, lon REAL, tel TEXT, email TEXT, contact_nom TEXT, contact_fonction TEXT,
  statut TEXT NOT NULL DEFAULT 'prospect', notes TEXT, pris_par INTEGER, pris_le TEXT, ${COMMUN});
CREATE UNIQUE INDEX structures_ref ON structures(ref) WHERE ref IS NOT NULL AND supprime_le IS NULL;
CREATE TABLE berceaux (
  id INTEGER PRIMARY KEY, structure_id INTEGER NOT NULL REFERENCES structures(id), periode_id INTEGER NOT NULL REFERENCES periodes(id),
  places INTEGER NOT NULL DEFAULT 1, service TEXT, filieres TEXT NOT NULL DEFAULT '[]', note TEXT, ${COMMUN});
CREATE TABLE affectations (
  id INTEGER PRIMARY KEY, eleve_id INTEGER NOT NULL REFERENCES eleves(id), periode_id INTEGER NOT NULL REFERENCES periodes(id),
  structure_id INTEGER NOT NULL REFERENCES structures(id), berceau_id INTEGER REFERENCES berceaux(id), niveau TEXT, public TEXT, service TEXT,
  tuteur_nom TEXT, tuteur_fonction TEXT, tuteur_tel TEXT, tuteur_email TEXT, horaires TEXT, referent_id INTEGER, notes TEXT,
  arrive_le TEXT, rappel_tuteur TEXT, jeton TEXT UNIQUE, ${COMMUN});
CREATE UNIQUE INDEX une_affectation ON affectations(eleve_id, periode_id) WHERE supprime_le IS NULL;
CREATE TABLE jalons (affectation_id INTEGER NOT NULL REFERENCES affectations(id) ON DELETE CASCADE, etape TEXT NOT NULL, user_id INTEGER, le TEXT NOT NULL, PRIMARY KEY (affectation_id, etape));
CREATE TABLE suivis (
  id INTEGER PRIMARY KEY, affectation_id INTEGER NOT NULL REFERENCES affectations(id) ON DELETE CASCADE, type TEXT NOT NULL,
  prevu_le TEXT, fait_le TEXT, user_id INTEGER, note TEXT, ${COMMUN});
CREATE TABLE absences (
  id INTEGER PRIMARY KEY, affectation_id INTEGER NOT NULL REFERENCES affectations(id) ON DELETE CASCADE, debut TEXT NOT NULL,
  jours REAL NOT NULL DEFAULT 1, justifiee INTEGER NOT NULL DEFAULT 0, source TEXT NOT NULL DEFAULT 'prof', ${COMMUN});
CREATE TABLE bilans (affectation_id INTEGER PRIMARY KEY REFERENCES affectations(id) ON DELETE CASCADE, notes TEXT NOT NULL, commentaire TEXT, le TEXT NOT NULL);
CREATE TABLE demarches (
  id INTEGER PRIMARY KEY, structure_id INTEGER REFERENCES structures(id) ON DELETE CASCADE, structure_libre TEXT, user_id INTEGER,
  eleve_id INTEGER REFERENCES eleves(id) ON DELETE CASCADE, periode_id INTEGER, canal TEXT NOT NULL, resultat TEXT NOT NULL, note TEXT,
  relance_le TEXT, traitee INTEGER NOT NULL DEFAULT 1, le TEXT NOT NULL);
CREATE TABLE taches (
  id INTEGER PRIMARY KEY, titre TEXT NOT NULL, pour_id INTEGER, echeance TEXT, fait_le TEXT, fait_par INTEGER,
  entite TEXT, entite_id INTEGER, ${COMMUN});
CREATE TABLE commentaires (
  id INTEGER PRIMARY KEY, entite TEXT NOT NULL, entite_id INTEGER NOT NULL, user_id INTEGER NOT NULL, texte TEXT NOT NULL, le TEXT NOT NULL);
CREATE TABLE journal (
  id INTEGER PRIMARY KEY, le TEXT NOT NULL, user_id INTEGER, auteur TEXT, action TEXT NOT NULL, entite TEXT, entite_id INTEGER,
  texte TEXT NOT NULL, detail TEXT);
CREATE INDEX journal_entite ON journal(entite, entite_id);
CREATE INDEX commentaires_entite ON commentaires(entite, entite_id);
`,
  // Numéros saisis par l'équipe pour un lieu de l'annuaire, qu'il soit ou non dans le carnet.
  'CREATE TABLE numeros (ref TEXT PRIMARY KEY, tel TEXT NOT NULL, user_id INTEGER, le TEXT NOT NULL)',
  // Après un refus : peut-on recontacter la structure pour une autre période, une autre année ?
  'ALTER TABLE structures ADD COLUMN autre_periode INTEGER NOT NULL DEFAULT 0; ALTER TABLE structures ADD COLUMN autre_annee INTEGER NOT NULL DEFAULT 0',
  // Une période peut ne concerner que certains élèves (deux semaines de fin de terminale) ; jours notés sur l'attestation (allocation).
  "ALTER TABLE periodes ADD COLUMN eleves TEXT NOT NULL DEFAULT '[]'; ALTER TABLE affectations ADD COLUMN jours_effectues REAL",
];


// `bas` fournit tous(q, p), un(q, p), exec(q, p) et script(q).
export function creerBase(bas) {
  bas.script('PRAGMA foreign_keys = ON;');
  const version = bas.un('PRAGMA user_version', []).user_version;
  for (let v = version; v < MIGRATIONS.length; v++) {
    bas.script(`BEGIN; ${MIGRATIONS[v]}; PRAGMA user_version = ${v + 1}; COMMIT;`);
  }

  const propre = (p) => p.map((v) => (v === undefined ? null : typeof v === 'boolean' ? Number(v) : v));
  let profondeur = 0;

  const db = {
    tous: (q, ...p) => bas.tous(q, propre(p)).map((l) => ({ ...l })),
    un: (q, ...p) => {
      const l = bas.un(q, propre(p));
      return l ? { ...l } : null;
    },
    exec: (q, ...p) => bas.exec(q, propre(p)),
    inserer(table, o) {
      const c = Object.keys(o);
      const r = db.exec(`INSERT INTO ${table} (${c.join(',')}) VALUES (${c.map(() => '?').join(',')})`, ...Object.values(o));
      return Number(r.lastInsertRowid);
    },
    modifier(table, id, o) {
      const c = Object.keys(o);
      db.exec(`UPDATE ${table} SET ${c.map((k) => `${k} = ?`).join(',')} WHERE id = ?`, ...Object.values(o), id);
    },
    transaction(f) {
      if (profondeur) return f();
      bas.script('BEGIN IMMEDIATE');
      profondeur++;
      try {
        const r = f();
        bas.script('COMMIT');
        return r;
      } catch (e) {
        bas.script('ROLLBACK');
        throw e;
      } finally {
        profondeur--;
      }
    },
    reglage(cle, defaut = null) {
      const l = db.un('SELECT valeur FROM reglages WHERE cle = ?', cle);
      return l ? JSON.parse(l.valeur) : defaut;
    },
    regler(cle, valeur) {
      db.exec('INSERT INTO reglages VALUES (?, ?) ON CONFLICT(cle) DO UPDATE SET valeur = excluded.valeur', cle, JSON.stringify(valeur));
    },
    nettoyer: () => bas.script('VACUUM;'),
  };
  return db;
}
