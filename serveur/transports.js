// Temps de trajet en transports en commun depuis n'importe quelle adresse, calculés sur place à partir des horaires
// préparés par scripts/transports.js. L'adresse ne sort pas de l'application. Fonctionne sur le serveur et dans un navigateur.
import { distance } from '../js/regles.js';

// Kilomètres à vol d'oiseau parcourus à pied en une minute : 4,5 km/h et 30 % de détour.
export const MARCHE = 4.5 / 1.3 / 60;
export const FENETRE = { debut: 7 * 3600, pas: 600, departs: 10, fin: 11 * 3600 };
const LIMITE = 150 * 60, CORRESPONDANCE = 60, ACCES_MAX = 1.5, SORTIE_MAX = 1.2, DIRECT_MAX = 2.5, CASE = 0.01, INF = 1e9;
const TYPES = { i32: Int32Array, u16: Uint16Array, u8: Uint8Array };

/* ---------- Format du fichier : un en-tête JSON, puis les tableaux l'un après l'autre ---------- */
export function emballer(infos, tableaux) {
  const plan = Object.entries(tableaux).map(([nom, t]) => [nom, t instanceof Int32Array ? 'i32' : t instanceof Uint16Array ? 'u16' : 'u8', t.length]);
  const tete = new TextEncoder().encode(JSON.stringify({ ...infos, plan }));
  const taille = (n) => Math.ceil(n / 4) * 4;
  const sortie = new Uint8Array(4 + taille(tete.length) + Object.values(tableaux).reduce((n, t) => n + taille(t.byteLength), 0));
  new DataView(sortie.buffer).setUint32(0, tete.length, true);
  sortie.set(tete, 4);
  let p = 4 + taille(tete.length);
  for (const t of Object.values(tableaux)) { sortie.set(new Uint8Array(t.buffer, t.byteOffset, t.byteLength), p); p += taille(t.byteLength); }
  return sortie;
}
function deballer(octets) {
  const b = octets.byteOffset % 4 ? octets.slice() : octets;
  const n = new DataView(b.buffer, b.byteOffset).getUint32(0, true), infos = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n)));
  let p = b.byteOffset + 4 + Math.ceil(n / 4) * 4;
  const t = {};
  for (const [nom, type, long] of infos.plan) { t[nom] = new TYPES[type](b.buffer, p, long); p += Math.ceil(t[nom].byteLength / 4) * 4; }
  return { infos, t };
}

// Les courses sont rangées par suite d'arrêts (« motif ») et par durées (« profil ») ; on les déroule en tronçons triés par heure.
function preparer(octets) {
  const { infos, t } = deballer(octets), S = t.lat.length;
  const lat = new Float64Array(S), lon = new Float64Array(S);
  for (let i = 0, a = 0, o = 0; i < S; i++) { a += t.lat[i]; o += t.lon[i]; lat[i] = a / 1e5; lon[i] = o / 1e5; }
  const C = t.courseMotif.length, duree = FENETRE.fin - FENETRE.debut + 1, rang = new Int32Array(duree + 1);
  const derouler = (f) => {
    for (let c = 0; c < C; c++) {
      const m = t.courseMotif[c], a = t.motifDebut[m], n = t.motifDebut[m + 1] - a, q = t.profilDebut[t.courseProfil[c]];
      for (let k = 0, h = t.courseHeure[c]; k < n - 1; k++) {
        const arrivee = h + t.roule[q + k];
        if (h >= FENETRE.debut && h <= FENETRE.fin) f(h, arrivee, a + k, c, m);
        h = arrivee + t.attend[q + k];
      }
    }
  };
  derouler((h) => { rang[h - FENETRE.debut + 1]++; });
  for (let i = 1; i <= duree; i++) rang[i] += rang[i - 1];
  const N = rang[duree], place = rang.slice();
  const r = { infos, S, C, N, lat, lon, premier: rang, dep: new Int32Array(N), arr: new Int32Array(N), de: new Uint16Array(N), vers: new Uint16Array(N), course: new Int32Array(N), ligne: new Uint16Array(N), acces: new Uint8Array(N), pDeb: t.piedDebut, pVers: t.piedVers, pT: t.piedTemps };
  derouler((h, a, k, c, m) => {
    const i = place[h - FENETRE.debut]++;
    r.dep[i] = h; r.arr[i] = a; r.de[i] = t.arret[k]; r.vers[i] = t.arret[k + 1]; r.course[i] = c; r.ligne[i] = t.motifLigne[m];
    r.acces[i] = (t.montee[k] & 1) | (t.montee[k + 1] & 2);
  });
  r.grille = new Map();
  for (let i = 0; i < S; i++) { const k = `${Math.floor(lat[i] / CASE)}|${Math.floor(lon[i] / CASE)}`; (r.grille.get(k) || r.grille.set(k, []).get(k)).push(i); }
  return r;
}

function proches(r, p, max) {
  const l = [], y = Math.floor(p.lat / CASE), x = Math.floor(p.lon / CASE), n = Math.ceil(max / 0.72);
  for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) for (const s of r.grille.get(`${y + i}|${x + j}`) || []) {
    const d = distance(p, { lat: r.lat[s], lon: r.lon[s] });
    if (d <= max) l.push([s, d]);
  }
  return l;
}

// Parcours des tronçons dans l'ordre des départs (« connection scan ») : heure d'arrivée au plus tôt à chaque arrêt.
function parcourir(r, acces, depart) {
  const tot = new Int32Array(r.S).fill(INF), monte = new Int32Array(r.C).fill(-1), entree = new Int32Array(r.S).fill(-1), avant = new Int32Array(r.S).fill(-1);
  for (const [s, d] of acces) tot[s] = depart + Math.round((d / MARCHE) * 60);
  const fin = r.premier[Math.min(FENETRE.fin, depart + LIMITE) - FENETRE.debut + 1];
  for (let i = r.premier[depart - FENETRE.debut]; i < fin; i++) {
    const c = r.course[i], a = r.de[i];
    if (monte[c] < 0) { if (!(r.acces[i] & 1) || tot[a] + (entree[a] >= 0 ? CORRESPONDANCE : 0) > r.dep[i]) continue; monte[c] = i; }
    const v = r.vers[i], h = r.arr[i];
    if (!(r.acces[i] & 2) || h >= tot[v]) continue;
    tot[v] = h; entree[v] = monte[c]; avant[v] = -1;
    for (let k = r.pDeb[v]; k < r.pDeb[v + 1]; k++) { const w = r.pVers[k], b = h + r.pT[k]; if (b < tot[w]) { tot[w] = b; avant[w] = v; entree[w] = -1; } }
  }
  return { tot, entree, avant };
}

function calculer(r, depart, detail) {
  const acces = proches(r, depart, ACCES_MAX), D = FENETRE.departs, durees = new Int32Array(r.S * D), chemins = [];
  for (let d = 0; d < D; d++) {
    const h = FENETRE.debut + d * FENETRE.pas, p = parcourir(r, acces, h);
    for (let s = 0; s < r.S; s++) durees[s * D + d] = p.tot[s] - h;
    if (detail) chemins.push(p);
  }
  // Durée médiane des départs, et numéro du départ qui s'en approche le plus pour décrire les lignes.
  const mediane = new Int32Array(r.S), modele = new Uint8Array(r.S), tri = new Int32Array(D);
  for (let s = 0; s < r.S; s++) {
    for (let d = 0; d < D; d++) { const v = durees[s * D + d]; let k = d; while (k > 0 && tri[k - 1] > v) { tri[k] = tri[k - 1]; k--; } tri[k] = v; }
    mediane[s] = tri[D >> 1];
    for (let d = 0; d < D; d++) if (durees[s * D + d] === mediane[s]) { modele[s] = d; break; }
  }
  return { mediane, modele, chemins };
}

function lignes(r, { modele, chemins }, s) {
  const { entree, avant } = chemins[modele[s]], l = [];
  for (let n = 0; n < 12; n++) { if (avant[s] >= 0) s = avant[s]; if (entree[s] < 0) break; l.unshift(r.ligne[entree[s]]); s = r.de[entree[s]]; }
  return l.filter((x, i) => x !== l[i - 1]).map((x) => r.infos.lignes[x]).join(' + ');
}

// `lire()` renvoie les octets du réseau, ou null s'il n'y en a pas.
export function ouvrirTransports(lire) {
  let reseau;
  const charger = () => (reseau ??= lire().then((o) => o && preparer(o)).catch((e) => { reseau = null; throw e; }));
  const memoire = new Map();

  // null hors de la zone couverte, sinon { jour, vers(lieu) -> { minutes, lignes } | null }. `detail: false` si les lignes sont inutiles.
  return async function depuis(depart, { detail = true } = {}) {
    if (depart?.lat == null) return null;
    const r = await charger();
    if (!r || !proches(r, depart, 5).length) return null;
    const cle = `${depart.lat.toFixed(4)}|${depart.lon.toFixed(4)}`;
    let c = memoire.get(cle);
    if (!c || (detail && !c.chemins.length)) {
      c = calculer(r, depart, detail);
      memoire.delete(cle); memoire.set(cle, c);
      if (memoire.size > 40) memoire.delete(memoire.keys().next().value);
      const details = [...memoire.values()].filter((x) => x.chemins.length);
      if (details.length > 6) details[0].chemins = [];
    }
    const { mediane, modele } = c, chemins = c.chemins;
    return {
      jour: r.infos.jour,
      vers(lieu) {
        if (lieu?.lat == null) return null;
        const direct = distance(depart, lieu);
        let m = direct <= DIRECT_MAX ? direct / MARCHE : Infinity, arret = -1;
        for (const [s, d] of proches(r, lieu, SORTIE_MAX)) { const x = mediane[s] / 60 + d / MARCHE; if (mediane[s] < INF / 2 && x < m) { m = x; arret = s; } }
        if (m > 240) return null;
        return { minutes: Math.max(1, Math.round(m)), lignes: arret < 0 ? 'À pied' : chemins.length ? lignes(r, { modele, chemins }, arret) || 'À pied' : '' };
      },
    };
  };
}
