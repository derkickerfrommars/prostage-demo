// Fait tourner le serveur de Prostage dans le navigateur : même API et même base SQLite, en WebAssembly.
// La base est gardée dans ce navigateur et partagée entre ses onglets.
import { creerBase } from '../serveur/base.js';
import { creerApi, Erreur } from '../serveur/api.js';
import { utilisateurDe } from '../serveur/auth.js';
import { rechercher } from '../serveur/ouvertes.js';
import { ouvrirTransports } from '../serveur/transports.js';
import { aujourdhui, ecartJours } from '../js/regles.js';
import { peupler, COMPTES, MOT_DE_PASSE, VILLE } from './peupler.js';

const CODE = 'demo';
// À augmenter quand les données de départ changent : les copies déjà installées repartent alors de zéro.
const EDITION = 2;
const SQL = await globalThis.initSqlJs({ locateFile: (f) => new URL(`../vendor/sqljs/${f}`, import.meta.url).href });

/* ---------- Conservation ---------- */
const promesse = (r) => new Promise((ok, ko) => { r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
const ouverture = indexedDB.open('prostage-demo', 1);
ouverture.onupgradeneeded = () => ouverture.result.createObjectStore('base');
// En navigation privée stricte, la démonstration marche quand même, sans mémoire.
const idb = await promesse(ouverture).catch(() => null);
const magasinIdb = (mode) => idb.transaction('base', mode).objectStore('base');
const lireCopie = async () => (idb ? promesse(magasinIdb('readonly').get('copie')) : null);
const ecrireCopie = async (c) => { if (idb) await promesse(magasinIdb('readwrite').put(c, 'copie')); };

// `ecrit` : la base a changé (une connexion, par exemple). `modifie` : les autres onglets doivent en plus se rafraîchir.
let sql, numero = -1, fiche = {}, ecrit = false, modifie = false;
const brancher = (octets) => { sql?.close(); sql = new SQL.Database(octets); sql.exec('PRAGMA foreign_keys = ON;'); };
const lignes = (q, p) => {
  const s = sql.prepare(q), l = [];
  try { s.bind(p); while (s.step()) l.push(s.getAsObject()); } finally { s.free(); }
  return l;
};
const bas = {
  tous: lignes, un: (q, p) => lignes(q, p)[0], script: (q) => sql.exec(q),
  exec(q, p) { sql.run(q, p); ecrit ||= sql.getRowsModified() > 0; return { lastInsertRowid: sql.exec('SELECT last_insert_rowid()')[0].values[0][0] }; },
};
async function garder() {
  ecrit = false;
  numero = (numero < 0 ? Date.now() : numero) + 1;
  const octets = sql.export();
  sql.exec('PRAGMA foreign_keys = ON;'); // l'export réinitialise la connexion
  await ecrireCopie({ octets, numero, fiche });
}

/* ---------- Annuaire, découpé en carrés d'un degré ---------- */
const reseau = globalThis.fetch.bind(globalThis);
const DOSSIER = new URL('../annuaire/', import.meta.url);
const [infos, tuiles] = await Promise.all(['infos.json', 'tuiles.json'].map((f) => fetch(new URL(f, DOSSIER)).then((r) => r.json())));
const existantes = new Set(tuiles), chargees = new Map(), enPlus = new Map(), zones = new Map(), memoire = new Map(), parRef = new Map();
const tuile = (nom) => chargees.get(nom) || chargees.set(nom, fetch(new URL(`${nom}.tsv`, DOSSIER)).then((r) => { if (!r.ok) throw new Error('annuaire'); return r.text(); }).then((t) => t.trimEnd().split('\n').map((l) => {
  const [ref, type, n, gestionnaire, adresse, cp, ville, lat, lon, tel, email, siret, origine] = l.split('\t');
  const o = { ref, type, nom: n, gestionnaire: gestionnaire || null, adresse: adresse || null, cp, ville, lat: Number(lat), lon: Number(lon), tel: tel || null, email: email || null, siret: siret || null, origine: origine || null };
  parRef.set(ref, o);
  return o;
})).catch((e) => { chargees.delete(nom); throw e; })).get(nom);
const transports = ouvrirTransports(async () => {
  const r = await reseau(new URL('transports.bin.gz', DOSSIER));
  if (!r.ok) throw new Error('transports');
  // Certains serveurs décompressent déjà le fichier en route.
  const o = new Uint8Array(await r.arrayBuffer());
  return o[0] === 0x1f && o[1] === 0x8b ? new Uint8Array(await new Response(new Blob([o]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()) : o;
});
const annuaire = {
  infos, transports,
  chercher: (p) => rechercher({
    infos, transports,
    zone: (cle) => zones.get(cle),
    garder(cle, lieux, incomplet) { zones.set(cle, { incomplet }); for (const l of lieux) { enPlus.set(l.ref, l); parRef.set(l.ref, l); } },
    async dans(types, b) {
      const noms = [];
      for (let y = Math.floor(b.sud); y <= Math.floor(b.nord); y++) for (let x = Math.floor(b.ouest); x <= Math.floor(b.est); x++) if (existantes.has(`${y}_${x}`)) noms.push(`${y}_${x}`);
      return [...(await Promise.all(noms.map(tuile))).flat(), ...enPlus.values()].filter((l) => types.includes(l.type));
    },
  }, p),
  parRef: (ref) => parRef.get(ref),
  async memo(cle, calcul) { if (!memoire.has(cle)) memoire.set(cle, await calcul()); return memoire.get(cle); },
};

/* ---------- Onglets : ce que fait l'un apparaît dans l'autre ---------- */
const canal = new BroadcastChannel('prostage-demo'), flux = new Set();
const prevenir = () => { for (const f of flux) f.onmessage?.({ data: numero }); };
canal.onmessage = (e) => { if (e.data === 'recommencer') location.reload(); else prevenir(); };
globalThis.EventSource = class {
  static CLOSED = 2;
  readyState = 1;
  constructor() { flux.add(this); setTimeout(() => this.onmessage?.({ data: numero })); }
  close() { this.readyState = 2; flux.delete(this); }
};

let silence = true, enRequete = false;
const diffuser = () => {
  if (silence) return;
  modifie = true;
  // Le géocodage en arrière-plan écrit en dehors d'une requête : il faut aussi l'enregistrer.
  if (!enRequete) setTimeout(() => { if (modifie && !enRequete) exclusif(async () => {}); });
};
async function exclusif(f) {
  return navigator.locks.request('prostage-demo', async () => {
    const copie = await lireCopie();
    if (copie && copie.numero !== numero && !(modifie && copie.numero < numero)) { brancher(copie.octets); numero = copie.numero; fiche = copie.fiche; }
    enRequete = true;
    try { return await f(); } finally {
      enRequete = false;
      const annoncer = modifie;
      modifie = false;
      if (ecrit || annoncer) await garder();
      if (annoncer) { canal.postMessage(numero); setTimeout(prevenir); }
    }
  });
}

/* ---------- Mise en place ---------- */
let api, db;
const traiter = async (methode, chemin, corps, jetonSession, session) => {
  const url = new URL(chemin, 'http://demo');
  return api.traiter(methode, url.pathname, { u: utilisateurDe(db, jetonSession), c: corps || {}, q: Object.fromEntries(url.searchParams), session, jetonSession, ip: 'demo' });
};
async function preparer(centre) {
  silence = true;
  brancher();
  db = creerBase(bas);
  api = creerApi({ db, annuaire, diffuser, codeInstallation: CODE });
  const { periode } = await peupler({
    db, annuaire, code: CODE, centre,
    session() { let j; return (chemin, corps, methode = 'POST') => traiter(methode, `/api/${chemin}`, corps, j, (s) => { j = s?.jeton; }); },
    portail: (j, corps) => traiter('POST', `/api/portail/${j}`, corps),
  });
  fiche = { edition: EDITION, jour: aujourdhui(), ville: centre.nom, periode };
  await garder();
}
await navigator.locks.request('prostage-demo', async () => {
  const copie = await lireCopie();
  // Les dates de la démonstration sont relatives : au bout d'une semaine, elle n'aurait plus de sens.
  if (copie?.fiche.edition === EDITION && Math.abs(ecartJours(copie.fiche.jour, aujourdhui())) <= 7) {
    brancher(copie.octets); numero = copie.numero; fiche = copie.fiche;
    db = creerBase(bas);
    api = creerApi({ db, annuaire, diffuser, codeInstallation: CODE });
  } else await preparer(VILLE);
});
silence = false;

/* ---------- Remplace le réseau pour /api/ ---------- */
const CLE = 'prostage-demo-session';
const SANS_BASE = /^\/api\/(annuaire|adresse|trajets?|isochrone|transports)$/;
globalThis.fetch = async (url, o = {}) => {
  if (typeof url !== 'string' || !url.startsWith('/api/')) return reseau(url, o);
  const methode = o.method || 'GET';
  const session = (s) => (s ? sessionStorage.setItem(CLE, s.jeton) : sessionStorage.removeItem(CLE));
  const f = () => traiter(methode, url, o.body && JSON.parse(o.body), sessionStorage.getItem(CLE), session);
  try {
    return Response.json(await (SANS_BASE.test(url) ? f() : exclusif(f)));
  } catch (e) {
    const connu = e instanceof Erreur || e.code === 502, coupure = e.name === 'TimeoutError' || e instanceof TypeError && /fetch|network|load/i.test(e.message);
    if (!connu && !coupure) console.error(e);
    return Response.json({ erreur: connu ? e.message : coupure ? 'Le service public en ligne ne répond pas, réessayez dans un instant.' : 'Erreur de la démonstration. Essayez « Recommencer ».', detail: e.detail }, { status: connu ? e.code : coupure ? 502 : 500 });
  }
};

const portail = document.querySelector('#portail');
if (portail) await import('../js/portail.js');
else {
  const compte = COMPTES[Number(new URLSearchParams(location.search).get('qui')) - 1];
  if (compte || !(await exclusif(async () => utilisateurDe(db, sessionStorage.getItem(CLE))))) {
    await fetch('/api/connexion', { method: 'POST', body: JSON.stringify({ email: (compte || COMPTES[0]).email, mdp: MOT_DE_PASSE }) });
  }
  try { localStorage.getItem('prostage-periode') || localStorage.setItem('prostage-periode', fiche.periode); } catch { /* sans mémoire */ }
  await import('../js/app.js');
  const { installerBarre } = await import('./barre.js');
  installerBarre({
    ville: fiche.ville,
    async changerCompte(i) { await fetch('/api/connexion', { method: 'POST', body: JSON.stringify({ email: COMPTES[i].email, mdp: MOT_DE_PASSE }) }); history.replaceState(null, '', location.pathname + location.hash); location.reload(); },
    async recommencer(centre = VILLE) {
      await navigator.locks.request('prostage-demo', () => preparer(centre));
      try { localStorage.removeItem('prostage-periode'); } catch { /* sans mémoire */ }
      sessionStorage.removeItem(CLE);
      canal.postMessage('recommencer');
      location.reload();
    },
  });
}
