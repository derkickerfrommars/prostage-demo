import { jeton, empreinte } from './secrets.js';

const HEURE = 3600e3;
export function ouvrirSession(db, userId, longue) {
  const t = jeton(32);
  const duree = longue ? 30 * 24 * HEURE : 12 * HEURE;
  db.exec('DELETE FROM sessions WHERE expire < ?', Date.now());
  db.inserer('sessions', { hash: empreinte(t), user_id: userId, expire: Date.now() + duree });
  return { jeton: t, maxAge: longue ? duree / 1000 : null };
}

export const utilisateurDe = (db, t) =>
  t &&
  db.un(
    `SELECT u.id, u.nom, u.prenom, u.email, u.role, u.quota FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.hash = ? AND s.expire > ? AND u.actif = 1`,
    empreinte(t), Date.now(),
  );

// Limiteur en mémoire : `max` essais par fenêtre.
export function limiteur(max, fenetreMs) {
  const essais = new Map();
  return {
    bloque(cle) {
      const e = essais.get(cle);
      return Boolean(e && e.fin > Date.now() && e.n >= max);
    },
    compter(cle) {
      if (essais.size > 5000) for (const [k, v] of essais) if (v.fin < Date.now()) essais.delete(k);
      const e = essais.get(cle);
      if (!e || e.fin < Date.now()) essais.set(cle, { n: 1, fin: Date.now() + fenetreMs });
      else e.n++;
    },
    oublier: (cle) => essais.delete(cle),
  };
}
