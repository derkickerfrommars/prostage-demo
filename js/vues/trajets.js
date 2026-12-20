// Onglet « Trajets » : depuis une adresse saisie, tous les lieux de stage atteignables, par mode de transport.
import { html, poster, essayer, avis, km, duree, pl, csv, telecharger } from '../lib.js';
import { E, I, nomE, numero } from '../etat.js';
import { TYPES, FILIERES, TRAJET_MAX, distance, estimer, porteeMax } from '../regles.js';
import { poser, tracer } from '../carte.js';
import { icone } from '../icones.js';
import { blocTel, origineTel, blocTrajet } from '../fiches.js';

const MODES = {
  tc: { nom: 'Transports en commun', court: 'en transports', durees: [15, 30, 45, 60, TRAJET_MAX, 90], max: TRAJET_MAX },
  voiture: { nom: 'Voiture', court: 'en voiture', durees: [10, 15, 20, 30, 45, 60], max: 30 },
  velo: { nom: 'Vélo', court: 'à vélo', durees: [10, 15, 20, 30, 45, 60], max: 30 },
};
const PAS = 20, SUR_CARTE = 600, COULEURS = ['#1fa35c', '#f5a300', '#f2492a'];
const t = { de: null, mode: 'tc', max: Object.fromEntries(Object.entries(MODES).map(([k, m]) => [k, m.max])), quoi: 'ASSP', q: '', lieux: null, total: 0, jour: null, horsZone: false, avis: [], exacts: new Map(), limite: PAS, attente: false, calcul: false, trajet: null, n: 0 };

const typesDe = () => (t.quoi === 'carnet' ? Object.keys(TYPES) : Object.hasOwn(FILIERES, t.quoi) ? Object.keys(TYPES).filter((k) => !['autre', 'ecole', 'mairie'].includes(k) && TYPES[k].filieres.includes(t.quoi)) : [t.quoi]);
// Le carnet a pu changer depuis le calcul.
const frais = (l) => l.map((x) => ({ ...x, s: x.ref ? I.refs.get(x.ref) : I.structures.get(x.s?.id) })).filter((x) => x.s || x.cle === x.ref);
const point = (x) => ({ lat: x.lat, lon: x.lon });
const cherche = (x) => { const m = t.q.toLocaleLowerCase('fr').split(/\s+/).filter(Boolean), n = `${x.nom} ${x.gestionnaire || ''} ${x.ville || ''}`.toLocaleLowerCase('fr'); return m.every((y) => n.includes(y)); };

export async function calculer(rendre) {
  const n = ++t.n;
  t.trajet = null; tracer(null);
  if (!t.de) { t.lieux = null; rendre(); return; }
  const de = point(t.de), max = t.max[t.mode];
  Object.assign(t, { attente: true, limite: PAS, exacts: new Map(), avis: [] });
  rendre();
  let lieux, total, horsZone = false, jour = null, notes = [];
  if (t.quoi === 'carnet') {
    const l = E.structures.filter((s) => s.lat != null && cherche(s)).map((s) => ({ ...s, s, cle: `s${s.id}`, km: distance(de, s) }));
    if (t.mode === 'tc') {
      const r = await essayer(() => poster('transports', { de, vers: l.map(point) }));
      horsZone = !r; jour = r?.jour;
      lieux = r ? l.map((x, i) => ({ ...x, minutes: r.trajets[i]?.minutes, lignes: r.trajets[i]?.lignes })).filter((x) => x.minutes <= max) : [];
    } else lieux = l.filter((x) => x.km <= porteeMax(t.mode, max));
    total = lieux.length;
  } else {
    const r = await essayer(() => poster('annuaire', { ...de, rayon: t.mode === 'tc' ? 20 : porteeMax(t.mode, max), types: typesDe(), q: t.q, tc: t.mode === 'tc' ? max : null, tout: true }));
    if (n !== t.n) return;
    if (!r) { t.attente = false; t.lieux = null; rendre(); return; }
    horsZone = t.mode === 'tc' && !r.transports; jour = r.transports?.jour; notes = r.avis;
    lieux = horsZone ? [] : r.lieux.map((x) => ({ ...x, s: I.refs.get(x.ref), cle: x.ref, minutes: t.mode === 'tc' ? x.tc : undefined }));
    total = lieux.length;
  }
  if (n !== t.n) return;
  // En voiture et à vélo : une estimation d'abord, remplacée par le calcul réel pour les lieux affichés.
  if (t.mode !== 'tc') lieux = lieux.map((x) => ({ ...x, estime: estimer(t.mode, x.km) })).filter((x) => x.estime <= max * 1.2);
  Object.assign(t, { lieux: lieux.sort((a, b) => (a.minutes ?? a.estime) - (b.minutes ?? b.estime)), total: t.mode === 'tc' ? total : lieux.length, horsZone, jour, avis: notes, attente: false });
  rendre();
}

// Les lieux affichés sont calculés par paquets de 10, les plus proches en premier.
async function preciser(rendre) {
  if (t.mode === 'tc' || !t.lieux || t.calcul) return;
  const n = t.n, aFaire = t.lieux.slice(0, t.limite).filter((x) => !t.exacts.has(x.cle)).slice(0, 10);
  if (!aFaire.length) return;
  t.calcul = true;
  const r = await poster('trajets', { de: point(t.de), mode: t.mode, vers: aFaire.map(point) }).catch(() => null);
  t.calcul = false;
  if (n === t.n) aFaire.forEach((x, i) => t.exacts.set(x.cle, r?.[i] || null));
  rendre();
}
function affiches() {
  const max = t.max[t.mode];
  return frais((t.lieux || []).slice(0, t.limite)).map((x) => { const e = t.exacts.get(x.cle); return { ...x, exact: t.mode === 'tc' || Boolean(e), duree: e?.minutes ?? x.minutes ?? x.estime, route: e?.km }; })
    .filter((x) => x.duree <= max).sort((a, b) => a.duree - b.duree);
}

export function trajets() {
  const l = affiches(), m = MODES[t.mode], max = t.max[t.mode], eleves = E.eleves.filter((e) => e.lat && !e.archive).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
  const option = (v, n) => html`<option value="${v}" ${t.quoi === v ? html`selected` : ''}>${n}</option>`;
  const enCours = t.mode !== 'tc' && t.lieux?.slice(0, t.limite).some((x) => !t.exacts.has(x.cle));
  return html`<form class="recherche-trajet" data-f="tj-adresse"><h1>Combien de temps pour y aller ?</h1>
    <div class="large"><label for="tj-adresse">Adresse de départ</label><div class="ligne"><input id="tj-adresse" name="q" data-garde required autocomplete="street-address" placeholder="12 rue de la Paix 94000 Créteil"><button class="fort">Calculer</button></div>
      <p class="raccourcis"><span>Ou partir</span> ${E.lycee.lat != null && html`<button type="button" class="petit" data-a="tj-lycee">du lycée</button>`}${eleves.length > 0 && html`<label class="cache" for="tj-eleve">D'un élève</label><select id="tj-eleve" class="mini" data-c="tj-eleve"><option value="">de la commune d'un élève</option>${eleves.map((e) => html`<option value="${e.id}" ${t.de?.eleve === e.id ? html`selected` : ''}>${nomE(e)}, ${e.ville}</option>`)}</select>`}</p></div>
    <fieldset><legend>Mode de transport</legend><div class="segments">${Object.entries(MODES).map(([k, x]) => html`<button type="button" data-a="tj-mode" data-v="${k}" aria-pressed="${t.mode === k}">${icone(k)}${x.nom}</button>`)}</div></fieldset>
    <div><label for="tj-max">Temps maximum</label><select id="tj-max" data-c="tj-max">${m.durees.map((x) => html`<option value="${x}" ${x === max ? html`selected` : ''}>${duree(x)}</option>`)}</select></div>
    <div><label for="tj-quoi">Vers quels lieux ?</label><select id="tj-quoi" data-c="tj-quoi">${Object.entries(FILIERES).map(([k, n]) => option(k, `Lieux de stage ${n}`))}${option('carnet', 'Nos structures (carnet)')}<optgroup label="Un seul type">${Object.entries(TYPES).filter(([k]) => k !== 'autre').map(([k, v]) => option(k, v.nom))}</optgroup></select></div>
    <div><label for="tj-q">Nom ou commune du lieu</label><input id="tj-q" type="search" data-i="tj-q" value="${t.q}"></div>
  </form>
  ${t.de ? html`<p class="bandeau">Départ : <b>${t.de.nom}</b>${t.de.eleve ? ' (centre de la commune)' : ''}</p>` : html`<p class="vide">Saisissez une adresse pour voir les lieux de stage les plus rapides à rejoindre. Elle sert au calcul et n'est pas enregistrée.</p>`}
  ${t.trajet && html`<div class="bandeau"><b>De ${t.trajet.de.nom} à ${t.trajet.s.nom}</b>${blocTrajet(t.trajet.r, t.trajet.de, t.trajet.s)}</div>`}
  ${t.de ? html`<div class="cote-a-cote"><div class="zone-carte" style="grid-area:1/2"><div id="place-carte"></div>
    <p class="cle-carte">${COULEURS.map((c, i) => html`<i style="background:${c}"></i>${i < 2 ? `${duree(Math.round((max * (i + 1)) / 3))} au plus` : `jusqu'à ${duree(max)}`} `)}${t.lieux?.length > SUR_CARTE && html`<span class="doux">La carte montre les ${SUR_CARTE} lieux les plus rapides.</span>`}</p></div><div class="resultats">
    <div class="tete"><h2 aria-live="polite">${t.attente ? 'Calcul…' : html`${t.mode !== 'tc' && t.total > t.limite ? 'Environ ' : ''}${pl(t.mode !== 'tc' && t.total <= t.limite ? l.length : t.total, 'lieu', 'lieux')} à ${duree(max)} au plus ${m.court}`}</h2>${t.mode === 'tc' && l.length > 0 && html`<div class="boutons"><button data-a="tj-export">Exporter (tableur)</button></div>`}</div>
    ${t.avis.map((a) => html`<p class="bandeau">${a}</p>`)}
    <p class="doux">${{ tc: t.jour && `Durée médiane pour un départ entre 7 h et 8 h 30, attente et marche comprises. Horaires du ${t.jour.split('-').reverse().join('/')}, Île-de-France Mobilités, sans retards ni travaux.`, voiture: "Itinéraire IGN sans les embouteillages : comptez nettement plus aux heures de pointe.", velo: "Estimation à 15 km/h sur l'itinéraire piéton de l'IGN, qui ne connaît pas les pistes cyclables." }[t.mode] || ''}${enCours ? ' Calcul précis en cours…' : ''}</p>
    ${t.horsZone ? html`<p class="vide">Les horaires de transports ne couvrent que l'Île-de-France. Choisissez la voiture ou le vélo.</p>` : ''}
    <ul class="lieux temps">${l.map((x) => html`<li class="${x.s ? 'connu' : ''}">
      <div class="minutes"><b>${x.exact ? '' : html`<small>environ</small> `}${duree(x.duree)}</b>${x.route ? html`<small>${km(x.route)}</small>` : ''}</div>
      <div><b>${x.s ? html`<button class="lien" data-a="fiche" data-type="structure" data-id="${x.s.id}">${x.s.nom}</button>` : x.nom}</b><span>${TYPES[x.type].nom}</span><span>${[x.adresse, `${x.cp || ''} ${x.ville || ''}`.trim()].filter(Boolean).join(', ')}</span>${t.mode === 'tc' && x.lignes && html`<small class="doux">${x.lignes}</small>`}</div>
      <div class="cote">${blocTel(x)}<button class="lien" data-a="tj-comparer" data-cle="${x.cle}">Comparer les modes</button></div></li>`)}</ul>
    ${t.lieux?.length > t.limite ? html`<button data-a="tj-plus">Afficher la suite</button>` : ''}
    ${!t.attente && t.lieux && !l.length && !t.horsZone && !enCours ? html`<p class="vide">Aucun lieu avec ces critères. Augmentez le temps maximum ou changez de type de lieu.</p>` : ''}</div></div>` : ''}`;
}

export function apresTrajets(rendre) {
  const place = document.querySelector('#place-carte');
  if (place) {
    const max = t.max[t.mode], vus = new Map(affiches().map((x) => [x.cle, x]));
    const marques = frais((t.lieux || []).slice(0, SUR_CARTE)).map((x) => ({ ...x, duree: vus.get(x.cle)?.duree ?? x.minutes ?? x.estime })).filter((x) => x.duree <= max).map((x) => ({
      lat: x.lat, lon: x.lon, titre: x.nom, id: x.s ? x.s.id : x.ref, action: x.s ? 'fiche-structure' : 'tr-ajouter-un', bouton: x.s ? 'Ouvrir la fiche' : 'Ajouter au carnet',
      sous: [`${vus.get(x.cle)?.exact || t.mode === 'tc' ? '' : 'environ '}${duree(x.duree)}`, TYPES[x.type].nom, x.ville, numero(x).tel].filter(Boolean).join(' - '), couleur: COULEURS[Math.min(2, Math.floor((x.duree * 3 - 1) / max))], rayon: x.s ? 9 : 6,
    }));
    poser(place, { marques, depart: t.de, cle: ['trajets', t.n, t.attente].join('|') });
    if (t.trajet) tracer(t.trajet.r[t.mode === 'velo' ? 'velo' : 'voiture'].trace);
  }
  preciser(rendre);
}

const partir = (de, rendre) => { t.de = de; calculer(rendre); };
export const actionsTrajets = (rendre) => ({
  'tj-lycee': () => partir({ ...point(E.lycee), nom: E.lycee.nom || 'Le lycée' }, rendre),
  'tj-mode': (b) => { t.mode = b.dataset.v; calculer(rendre); },
  'tj-plus': () => { t.limite += PAS; rendre(); },
  'tj-comparer': async (b) => {
    const s = t.lieux.find((x) => x.cle === b.dataset.cle), de = t.de, r = await essayer(() => poster('trajet', { de: point(de), a: point(s) }));
    if (!r) return;
    t.trajet = { r, de, s }; rendre();
    document.querySelector('.vue-trajets .trajets')?.closest('.bandeau').scrollIntoView({ block: 'start' });
  },
  'tj-export': () => {
    telecharger('temps-de-trajet.csv', csv([[`Minutes ${MODES[t.mode].court}`, 'Lignes', 'Type', 'Nom', 'Gestionnaire', 'Adresse', 'Code postal', 'Commune', 'Téléphone', 'Origine du numéro', 'E-mail'],
      ...frais(t.lieux).map((x) => [x.minutes, x.lignes, TYPES[x.type].nom, x.nom, x.gestionnaire, x.adresse, x.cp, x.ville, numero(x).tel, origineTel(x), x.s?.email || x.email])]));
    avis(`${pl(t.lieux.length, 'lieu exporté', 'lieux exportés')}`);
  },
});
export const changementsTrajets = (rendre) => ({
  'tj-max': (e) => { t.max[t.mode] = Number(e.value); calculer(rendre); },
  'tj-quoi': (e) => { t.quoi = e.value; calculer(rendre); },
  'tj-eleve': (e) => { const x = I.eleves.get(Number(e.value)); if (x) partir({ ...point(x), nom: `${nomE(x)}, ${x.ville}`, eleve: x.id }, rendre); },
});
let attenteQ;
export const saisiesTrajets = (rendre) => ({ 'tj-q': (e) => { t.q = e.value; clearTimeout(attenteQ); attenteQ = setTimeout(() => calculer(rendre), 300); } });
export const envoisTrajets = (rendre) => ({
  'tj-adresse': async (f) => {
    const q = f.q.value.trim();
    if (!q) return;
    const r = await essayer(() => poster('adresse', { q }));
    if (r) partir(r, rendre);
  },
});
