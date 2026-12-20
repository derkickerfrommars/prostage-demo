// Données publiques : recherche de structures, géocodage et temps de trajet. Fonctionne sur le serveur et dans un navigateur.
import { TYPES, distance } from '../js/regles.js';

const ANNUAIRE = 'https://recherche-entreprises.api.gouv.fr/near_point';
const GEOPF = 'https://data.geopf.fr';
const OVERPASS = 'https://overpass-api.de/api/interpreter';

async function lire(url, options = {}) {
  if (globalThis.process?.env.HORS_LIGNE) throw Object.assign(new Error('Mode hors ligne'), { code: 502 });
  const r = await fetch(url, { signal: AbortSignal.timeout(20000), ...options, headers: { accept: 'application/json', ...(globalThis.process ? { 'user-agent': 'application-scolaire' } : {}), ...options.headers } });
  if (!r.ok) throw Object.assign(new Error(`Service public indisponible (${r.status})`), { code: 502 });
  return r.json();
}

/* ---------- Mise en forme ---------- */

const PETITS = new Set(['de', 'du', 'des', 'la', 'le', 'les', 'et', 'en', 'sur', 'sous', 'aux', 'au', 'a', 'd', 'l', 'pour', 'par']);
const SIGLES = new Set(
  'ehpad ehpa mas fam ime itep esat ssiad saad sad chu chru ch hl usld ssr sessad camsp ccas cias mecs mapad mapa admr adapei apei udaf apf apajh vyv korian sa sas sarl scic gcsms eam eanm iem has cias msa iii ii iv'.split(' '),
);
export const casse = (s) =>
  (s || '').toLocaleLowerCase('fr').replace(/[\p{L}\d]+/gu, (m, i) =>
    SIGLES.has(m) ? m.toLocaleUpperCase('fr') : i && PETITS.has(m) ? m : m[0].toLocaleUpperCase('fr') + m.slice(1)).trim();

export function telephone(v) {
  let n = String(v || '').replace(/[^\d+]/g, '').replace(/^(\+|00)33\(?0?\)?/, '0');
  if (/^[1-9]\d{8}$/.test(n)) n = `0${n}`;
  return /^0[1-9]\d{8}$/.test(n) ? n.replace(/(\d\d)(?=\d)/g, '$1 ') : '';
}

/* ---------- Annuaire ---------- */

// `origine` : vide si le numéro est celui du lieu, « groupe » pour le standard de l'organisme gestionnaire, « mairie » pour celui de la commune.
export const COLONNES = ['ref', 'type', 'nom', 'gestionnaire', 'adresse', 'cp', 'ville', 'lat', 'lon', 'tel', 'email', 'siret', 'origine'];

// `magasin` : infos, zone(cle), garder(cle, lieux, incomplet), dans(types, bornes) et transports(depart).
// `tc` : durée maximale en transports en commun ; elle remplace alors le rayon. `tout` : sans limite, pour un export.
export async function rechercher(magasin, { lat, lon, rayon, types, q, tc, tout }) {
  const centre = { lat, lon };
  const avis = [];
  const transports = await magasin.transports?.(centre).catch(() => null);
  if (tc && transports) rayon = Math.min(60, 2 + tc * 0.9); // aucun trajet ne dépasse 54 km/h de moyenne à vol d'oiseau
  const complets = await typesComplets(magasin, centre);
  for (const type of types) {
    if (!TYPES[type].naf.length || complets.has(type)) continue;
    const cle = `${type}|${lat.toFixed(2)}|${lon.toFixed(2)}|${rayon}`;
    let incomplet = magasin.zone(cle)?.incomplet;
    if (!magasin.zone(cle)) {
      try {
        const r = await enDirect(type, centre, rayon);
        magasin.garder(cle, r.lieux, r.incomplet);
        incomplet = r.incomplet;
      } catch {
        avis.push(`${TYPES[type].nom} : la recherche en direct n'a pas répondu, réessayez dans un instant.`);
      }
    }
    if (incomplet) avis.push(`${TYPES[type].nom} : liste partielle, réduisez le rayon pour tout voir.`);
  }
  const dLat = rayon / 111, dLon = rayon / (111 * Math.cos((lat * Math.PI) / 180));
  const mots = (q || '').toLocaleLowerCase('fr').split(/\s+/).filter(Boolean);
  const lieux = (await magasin.dans(types, { sud: lat - dLat, nord: lat + dLat, ouest: lon - dLon, est: lon + dLon }))
    .map((l) => ({ ...l, km: distance(centre, l) }))
    .filter((l) => l.km <= rayon && mots.every((m) => `${l.nom} ${l.gestionnaire || ''} ${l.ville}`.toLocaleLowerCase('fr').includes(m)))
    .sort((x, y) => x.km - y.km);
  let l = lieux;
  if (transports) {
    l = l.map((x) => { const r = transports.vers(x); return r ? { ...x, tc: r.minutes, lignes: r.lignes } : x; });
    if (tc) l = l.filter((x) => x.tc <= tc).sort((x, y) => x.tc - y.tc || x.km - y.km);
  }
  return { total: l.length, lieux: tout ? l : l.slice(0, 8000), avis, transports: transports && { jour: transports.jour } };
}

// Dans certaines régions, l'annuaire embarqué contient déjà les crèches et les centres de loisirs (scripts/region.js).
async function typesComplets(magasin, centre) {
  const c = magasin.infos?.complets;
  if (!c) return new Set();
  const mairies = await magasin.dans(['mairie'], { sud: centre.lat - 0.15, nord: centre.lat + 0.15, ouest: centre.lon - 0.2, est: centre.lon + 0.2 });
  const proche = mairies.map((m) => ({ cp: m.cp, d: distance(centre, m) })).sort((a, b) => a.d - b.d)[0];
  return new Set(proche && c.departements.includes(proche.cp.slice(0, 2)) ? c.types : []);
}

// Crèches, centres de loisirs et centres sociaux : absents des annuaires de l'État, cherchés dans Sirene.
async function enDirect(type, centre, rayon) {
  const naf = TYPES[type].naf;
  const lieux = [];
  let pages = 1;
  for (let page = 1; page <= Math.min(pages, 6); page++) {
    const d = await lire(`${ANNUAIRE}?lat=${centre.lat}&long=${centre.lon}&radius=${Math.min(50, rayon)}&activite_principale=${naf}&per_page=25&page=${page}&limite_matching_etablissements=100`);
    pages = d.total_pages || 1;
    lieux.push(...lireEtablissements(d.results || [], naf, type, centre, rayon));
  }
  if (type === 'creche') await completerAvecOsm(lieux, centre, rayon).catch(() => {});
  return { lieux, incomplet: pages > 6 };
}

const A_DOMICILE = /nounou|nanny|nannies|baby ?-?sitt|babychou|family sphere|kinougarde|kangourou kids|a domicile/i;
export function lireEtablissements(resultats, naf, type, centre, rayon) {
  const liste = [];
  for (const r of resultats) {
    // Garde d'enfants par un particulier ou à domicile : ce n'est pas une crèche, et l'adresse est souvent personnelle.
    if (type === 'creche' && (r.nature_juridique === '1000' || A_DOMICILE.test(r.nom_complet))) continue;
    for (const e of r.matching_etablissements || []) {
      if (e.etat_administratif !== 'A' || !naf.includes(e.activite_principale)) continue;
      if (e.statut_diffusion_etablissement && e.statut_diffusion_etablissement !== 'O') continue;
      const enseigne = e.nom_commercial || e.liste_enseignes?.[0];
      // Sans salarié, il n'y a personne pour être tuteur. Sirene se trompe toutefois pour des crèches et des centres
      // sociaux rattachés à un organisme : une enseigne, ou un nom explicite, suffit alors.
      if (e.caractere_employeur !== 'O' && !((type === 'creche' && enseigne) || (type === 'social' && /centre soci/i.test(`${enseigne} ${r.nom_complet}`)))) continue;
      const lieu = { lat: Number(e.latitude), lon: Number(e.longitude) };
      if (!lieu.lat || !lieu.lon || distance(centre, lieu) > rayon) continue;
      const fin = e.adresse?.lastIndexOf(` ${e.code_postal} `) ?? -1;
      liste.push({
        ref: `sirene:${e.siret}`, siret: e.siret, type, ...lieu, nom: casse(enseigne || r.nom_complet), gestionnaire: enseigne ? casse(r.nom_complet) : '',
        adresse: casse(fin > 0 ? e.adresse.slice(0, fin) : e.adresse), cp: e.code_postal, ville: casse(e.libelle_commune),
      });
    }
  }
  return liste;
}

// OpenStreetMap apporte parfois le téléphone d'une crèche : on le reprend si elle est à moins de 80 m.
async function completerAvecOsm(lieux, centre, rayon) {
  const q = `[out:json][timeout:12];nwr(around:${rayon * 1000},${centre.lat},${centre.lon})[amenity~"^(childcare|kindergarten)$"][~"^(contact:)?phone$"~"."];out center tags 400;`;
  const d = await lire(OVERPASS, { method: 'POST', body: new URLSearchParams({ data: q }), signal: AbortSignal.timeout(14000) });
  for (const e of d.elements || []) {
    const ici = { lat: e.lat ?? e.center?.lat, lon: e.lon ?? e.center?.lon };
    const l = lieux.find((x) => !x.tel && distance(x, ici) < 0.08);
    if (l) l.tel = telephone((e.tags.phone || e.tags['contact:phone']).split(';')[0]);
  }
}

/* ---------- Géocodage et trajets (IGN, Géoplateforme) ---------- */

// « La Rochelle » seul désigne la ville, pas une rue ou un hameau du même nom ailleurs en France.
const simple = (s) => s.normalize('NFD').replace(/\p{M}|\d/gu, '').toLowerCase().replace(/[^a-z]+/g, ' ').trim();
export const meilleurLieu = (q, lieux = []) =>
  lieux.find((f) => f.properties.type === 'municipality' && simple(f.properties.label) === simple(q)) || lieux[0];

export async function geocoder(q) {
  if (!q?.trim()) return null;
  const d = await lire(`${GEOPF}/geocodage/search?limit=10&q=${encodeURIComponent(q.trim().slice(0, 180))}`);
  const f = meilleurLieu(q, d.features);
  if (!f || f.properties.score < 0.4) return null;
  return { lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0], nom: f.properties.label };
}

const point = (p) => `${p.lon.toFixed(5)},${p.lat.toFixed(5)}`;

// L'IGN accepte 5 itinéraires par seconde : on les espace.
let prochain = 0;
async function itineraire(de, a, profil) {
  const attente = Math.max(0, prochain - Date.now());
  prochain = Date.now() + attente + 210;
  if (attente) await new Promise((r) => setTimeout(r, attente));
  const d = await lire(`${GEOPF}/navigation/itineraire?resource=bdtopo-osrm&start=${point(de)}&end=${point(a)}&profile=${profil}&optimization=fastest&getSteps=false&timeUnit=minute&distanceUnit=kilometer&geometryFormat=geojson`);
  return { minutes: Math.max(1, Math.round(d.duration)), km: Math.round(d.distance * 10) / 10, trace: d.geometry.coordinates };
}
// Le service ne calcule pas le vélo : estimation sur le parcours piéton, à 15 km/h.
const aVelo = (pied) => ({ minutes: Math.max(1, Math.round(pied.km * 4)), km: pied.km, trace: pied.trace });

export async function trajet(de, a) {
  const [voiture, pied] = await Promise.all([itineraire(de, a, 'car'), itineraire(de, a, 'pedestrian')]);
  return { voiture, pied, velo: aVelo(pied) };
}
// Durées depuis une adresse vers plusieurs lieux ; null pour ceux que le service n'a pas su calculer.
export const trajets = (de, vers, mode) => Promise.all(vers.map(async (a) => {
  const r = await itineraire(de, a, mode === 'velo' ? 'pedestrian' : 'car').catch(() => null);
  const { minutes, km } = (r && mode === 'velo' ? aVelo(r) : r) || {};
  return r && { minutes, km };
}));

export async function isochrone(de, minutes, profil) {
  const d = await lire(`${GEOPF}/navigation/isochrone?resource=bdtopo-valhalla&point=${point(de)}&costType=time&costValue=${minutes * 60}&profile=${profil}&direction=departure&geometryFormat=geojson`);
  return d.geometry;
}
