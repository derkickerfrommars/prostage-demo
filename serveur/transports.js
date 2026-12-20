// Temps de trajet en transports en commun, à partir des tableaux préparés par scripts/transports.js.
// Fonctionne sur le serveur et dans un navigateur : `lire(nom)` renvoie { json(), octets() }.
import { distance } from '../js/regles.js';

// Kilomètres à vol d'oiseau parcourus à pied en une minute : 4,5 km/h et 30 % de détour.
export const MARCHE = 4.5 / 1.3 / 60;
const DEPART_MAX = 2.5, MARCHE_MAX = 1.2, CASE = 0.01;

export function ouvrirTransports(lire) {
  let index;
  const tableaux = new Map();
  const charger = () => (index ??= (async () => {
    const d = await lire('index.json');
    if (!d) return null;
    const grille = new Map();
    for (let i = 0; i < d.arrets.length / 2; i++) {
      const a = { i, lat: d.arrets[2 * i] / 1e5, lon: d.arrets[2 * i + 1] / 1e5 }, k = `${Math.floor(a.lat / CASE)}|${Math.floor(a.lon / CASE)}`;
      (grille.get(k) || grille.set(k, []).get(k)).push(a);
    }
    return { jour: d.jour, grille, origines: d.origines.map(([nom, cp, lat, lon], n) => ({ n, nom, cp, lat, lon })) };
  })().catch((e) => { index = null; throw e; }));
  const tableau = (nom) => tableaux.get(nom) || tableaux.set(nom, lire(nom).catch((e) => { tableaux.delete(nom); throw e; })).get(nom);

  // Renvoie null hors de la zone couverte, sinon { depuis, exact, vers(lieu) -> { minutes, lignes } | null }.
  return async function depuis(depart) {
    const ix = await charger();
    if (!ix || depart?.lat == null) return null;
    const o = ix.origines.map((x) => ({ ...x, d: distance(x, depart) })).sort((a, b) => a.d - b.d)[0];
    if (!o || o.d > DEPART_MAX) return null;
    const minutes = await tableau(`${o.n}.bin`), lignes = o.n === 0 ? await tableau('lignes.json') : null;
    return {
      depuis: o.nom, exact: o.d < 0.2, jour: ix.jour,
      vers(lieu) {
        if (lieu?.lat == null) return null;
        const direct = distance(depart, lieu);
        let m = direct <= 2.5 ? direct / MARCHE : Infinity, arret = -1;
        const y = Math.floor(lieu.lat / CASE), x = Math.floor(lieu.lon / CASE);
        for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (const a of ix.grille.get(`${y + i}|${x + j}`) || []) {
          if (minutes[a.i] === 255) continue;
          const d = distance(a, lieu), t = minutes[a.i] + d / MARCHE;
          if (d <= MARCHE_MAX && t < m) { m = t; arret = a.i; }
        }
        if (m === Infinity) return null;
        const l = arret < 0 ? 'À pied' : lignes?.trajets[arret]?.split(',').filter(Boolean).map((n) => lignes.noms[n]).join(' + ');
        return { minutes: Math.max(1, Math.round(m)), lignes: l || (lignes ? 'À pied' : '') };
      },
    };
  };
}
