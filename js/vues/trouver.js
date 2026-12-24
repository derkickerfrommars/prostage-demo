import { html, poster, essayer, avis, km, pl, sansAccent, duree, csv, telecharger } from '../lib.js';
import { E, I, ui, periode, charger, nomE, reservee, courtU, derniere, places, elevesDe, stage, etatStage, numero, triClasse, etatContact, aRecontacter } from '../etat.js';
import { TYPES, FILIERES, STATUTS, RESULTATS, TRAJET_MAX, distance } from '../regles.js';
import { poser, tracer, dansZone } from '../carte.js';
import { blocTel, origineTel, blocTrajet } from '../fiches.js';

const t = { pour: undefined, dabord: true, source: 'annuaire', depart: 'lycee', adresse: null, rayon: 20, types: null, q: '', temps: String(TRAJET_MAX), profil: 'tc', proches: new Map(), demande: '', tc: null, couvert: null, res: null, iso: null, choix: new Set(), attente: false, trajet: null, n: 0, limite: 60 };
const DEPART = () => (t.depart === 'adresse' ? t.adresse : t.depart === 'lycee' ? (E.lycee.lat ? { ...E.lycee } : null) : (() => { const e = I.eleves.get(Number(t.depart)); return e?.lat ? { lat: e.lat, lon: e.lon, nom: `${nomE(e)}, ${e.ville}` } : null; })());
// On cherche pour une classe à la fois : ses lieux possibles et ses élèves, sans mélanger les filières.
const classesP = () => (periode()?.classes || []).map((c) => I.classes.get(c)).filter(Boolean).sort(triClasse);
const pour = () => I.classes.get(Number(t.pour ?? classesP()[0]?.id));
const filieres = () => new Set(pour() ? [pour().filiere] : classesP().map((c) => c.filiere));
const types = () => (t.types ??= new Set(Object.entries(TYPES).filter(([k, v]) => k !== 'autre' && (!filieres().size || v.filieres.some((f) => filieres().has(f)))).map(([k]) => k)));
// Filtre actif sur la durée en transports en commun (proposé seulement là où les horaires sont connus).
const tcMax = () => (t.profil === 'tc' && t.temps ? Number(t.temps) : null);
const requete = (d, plus) => poster('annuaire', { lat: d.lat, lon: d.lon, rayon: t.rayon, types: [...types()], q: t.q, tc: tcMax(), ...plus });
const COULEURS = { neuf: '#7a3fe0', connu: '#f5a300', partenaire: '#1fa35c', recontacter: '#f2492a', refus: '#9a90a5' };

// Élèves encore sans stage pour qui chaque structure affichée est accessible, depuis leur commune.
const sansStage = () => { const p = periode(), c = pour(); return p ? elevesDe(p).filter((e) => e.lat != null && !stage(e.id, p.id) && (!c || e.classe_id === c.id)) : []; };
async function chercherProches(rendre) {
  const eleves = sansStage(), l = liste().slice(0, t.limite);
  const demande = `${eleves.map((e) => e.id)}|${l.map((x) => x.cle)}`;
  if (!t.couvert || t.attente || !eleves.length || !l.length || demande === t.demande) return;
  t.demande = demande;
  const r = [];
  for (let i = 0; i < l.length; i += 300) r.push(...((await poster('transports/eleves', { eleves: eleves.map((e) => e.id), vers: l.slice(i, i + 300).map((x) => ({ lat: x.lat, lon: x.lon })) }).catch(() => null)) || []));
  if (demande !== t.demande || r.length !== l.length) return;
  t.proches = new Map(l.map((x, i) => [x.cle, r[i]]));
  rendre();
}
function lesPlusProches(x) {
  const l = (t.proches.get(x.cle) || []).filter(([i]) => { const e = I.eleves.get(i); return e && !stage(i, periode()?.id) && TYPES[x.type].filieres.includes(I.classes.get(e.classe_id)?.filiere); });
  return l.length > 0 && html`<span class="doux">Proche de ${l.slice(0, 3).map(([i, m], n) => html`${n ? ', ' : ''}${nomE(I.eleves.get(i))} (${duree(m)})`)}${l.length > 3 ? ` et ${pl(l.length - 3, 'autre élève', 'autres élèves')}` : ''}</span>`;
}

// Depuis la fiche d'un élève : sa classe, sa commune comme départ, ses lieux possibles.
export function chercherPour(e) {
  const c = I.classes.get(e.classe_id), p = periode();
  if (c && p && !p.classes.includes(c.id)) { const autre = E.periodes.find((x) => x.classes.includes(c.id) && !stage(e.id, x.id) && x.fin >= new Date().toISOString().slice(0, 10)); if (autre) ui.periode = autre.id; }
  Object.assign(t, { source: 'annuaire', pour: c ? String(c.id) : '', depart: e.lat != null ? String(e.id) : 'lycee', types: null, demande: '', proches: new Map(), iso: null, res: null, trajet: null, q: '', limite: 60 });
  if (e.lat == null) avis(`L'adresse ${e.prenom ? `de ${e.prenom}` : "de l'élève"} n'est pas renseignée : la recherche part du lycée.`);
}

export async function chercher(rendre) {
  const d = DEPART();
  const n = ++t.n;
  if (d && t.source !== 'annuaire') {
    const l = E.structures.filter((s) => s.lat != null);
    const r = await poster('transports', { de: { lat: d.lat, lon: d.lon }, vers: l.map((s) => ({ lat: s.lat, lon: s.lon })) }).catch(() => null);
    if (n !== t.n) return;
    t.couvert = r; t.tc = r && new Map(l.map((s, i) => [s.id, r.trajets[i]]));
    if (!r && t.profil === 'tc') t.temps = '';
    rendre(); return;
  }
  if (!d || !types().size) { t.res = null; rendre(); return; }
  t.attente = true; t.trajet = null; tracer(null); rendre();
  const r = await essayer(() => requete(d));
  if (n !== t.n) return;
  t.attente = false; t.res = r; t.limite = 60;
  if (r) { t.couvert = r.transports; if (!r.transports && t.profil === 'tc') t.temps = ''; }
  rendre();
}
async function chercherZone(rendre) {
  t.iso = null;
  const d = DEPART();
  if (t.temps && t.profil !== 'tc' && d) t.iso = await essayer(() => poster('isochrone', { lat: d.lat, lon: d.lon, minutes: Number(t.temps), profil: t.profil }));
  if (!t.iso && t.profil !== 'tc') t.temps = '';
  chercher(rendre);
}

function liste() {
  const d = DEPART();
  let l;
  if (t.source === 'annuaire') {
    l = (t.res?.lieux || []).map((x) => ({ ...x, s: I.refs.get(x.ref), cle: x.ref }));
    // Ceux qui ont déjà accueilli nos élèves passent devant, puis les refus à recontacter ; l'ordre de distance est gardé dans chaque groupe.
    const rang = (x) => (!x.s ? 1 : x.s.statut === 'partenaire' ? 0 : aRecontacter(x.s) ? 1 : x.s.statut === 'refus' ? 3 : 2);
    if (t.dabord) l = l.map((x, i) => [x, i]).sort(([a, i], [b, j]) => rang(a) - rang(b) || i - j).map(([x]) => x);
  }
  else {
    const p = periode(), m = sansAccent(t.q);
    const dans = t.source === 'stages' ? new Set((I.affPeriode.get(p?.id) || []).map((a) => a.structure_id)) : null;
    l = E.structures.filter((s) => s.lat != null && (!dans || dans.has(s.id)) && (dans || types().has(s.type) || s.type === 'autre') && (!m || sansAccent(`${s.nom} ${s.ville}`).includes(m)))
      .map((s) => { const r = t.tc?.get(s.id); return { ...s, s, cle: `s${s.id}`, km: distance(d, s), tc: r?.minutes, lignes: r?.lignes }; })
      .filter((x) => (tcMax() && t.tc ? x.tc <= tcMax() : dans || x.km == null || x.km <= t.rayon)).sort((a, b) => (tcMax() ? (a.tc ?? 999) - (b.tc ?? 999) : 0) || (a.km ?? 999) - (b.km ?? 999));
  }
  return t.iso ? l.filter((x) => dansZone(x, t.iso)) : l;
}

export function trouver() {
  const d = DEPART(), l = liste(), p = periode(), c = pour();
  // « Autour de » : les élèves de la classe choisie, ceux encore sans stage d'abord.
  const aEleves = E.eleves.filter((e) => e.lat && !e.archive && (!c || e.classe_id === c.id || t.depart === String(e.id))).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
  const sansP = aEleves.filter((e) => !p || !stage(e.id, p.id)), avecP = aEleves.filter((e) => p && stage(e.id, p.id));
  const optE = (e) => html`<option value="${e.id}" ${t.depart === String(e.id) ? html`selected` : ''}>${nomE(e)}, ${e.ville}</option>`;
  const choisis = [...t.choix].filter((r) => !I.refs.has(r));
  return html`<div class="trouver"><div class="tete"><h1>Trouver un lieu de stage</h1><div class="segments">${[['annuaire', 'Annuaire'], ['carnet', 'Nos structures'], ['stages', 'Stages en cours']].map(([k, n]) => html`<button data-a="tr-source" data-v="${k}" aria-pressed="${t.source === k}">${n}</button>`)}</div></div>
    <div class="panneau-filtres"><div><label for="tr-pour">Pour la classe</label><select id="tr-pour" data-c="tr-pour">${classesP().map((c) => html`<option value="${c.id}" ${pour()?.id === c.id ? html`selected` : ''}>${c.nom}</option>`)}${E.classes.filter((c) => !classesP().includes(c)).sort(triClasse).map((c) => html`<option value="${c.id}" ${pour()?.id === c.id ? html`selected` : ''}>${c.nom} (autre période)</option>`)}<option value="" ${!pour() ? html`selected` : ''}>Toutes les filières</option></select></div><div><label for="tr-depart">Autour de</label><select id="tr-depart" data-c="tr-depart"><option value="lycee" ${t.depart === 'lycee' ? html`selected` : ''}>${E.lycee.nom || 'Le lycée'}</option>${t.adresse && html`<option value="adresse" ${t.depart === 'adresse' ? html`selected` : ''}>${t.adresse.nom}</option>`}${sansP.length > 0 && html`<optgroup label="${c ? `${c.nom} : sans stage` : 'Élèves sans stage'} (depuis leur commune)">${sansP.map(optE)}</optgroup>`}${avecP.length > 0 && html`<optgroup label="${c ? `${c.nom} : déjà placés` : 'Élèves déjà placés'}">${avecP.map(optE)}</optgroup>`}</select></div>
    <form class="double" data-f="tr-adresse"><label for="tr-adresse">Ou une adresse précise</label><div class="ligne"><input id="tr-adresse" name="q" data-garde autocomplete="street-address"><button class="fort">Aller</button></div></form>
    <div><label for="tr-rayon">Dans un rayon de ${tcMax() ? html`<small class="doux">(le temps de trajet suffit)</small>` : ''}</label><select id="tr-rayon" data-c="tr-rayon" ${tcMax() ? html`disabled` : ''}>${[5, 10, 20, 30, 50].map((r) => html`<option ${r === t.rayon ? html`selected` : ''} value="${r}">${r} km</option>`)}</select></div>
      <div><label for="tr-temps">Temps de trajet</label><select id="tr-temps" data-c="tr-temps"><option value="">Indifférent</option>${[...(t.couvert || (t.profil === 'tc' && t.temps) ? [['tc', 'en transports', [30, 45, 60, 75]]] : []), ['car', 'en voiture', [10, 20, 30, 45]], ['pedestrian', 'à pied', [15, 30, 45]]].map(([k, n, m]) => m.map((x) => html`<option value="${k}|${x}" ${t.temps === String(x) && t.profil === k ? html`selected` : ''}>${duree(x)} ${n}</option>`))}</select></div>
    <div class="double"><label for="tr-q">Nom ou commune</label><input id="tr-q" type="search" data-i="tr-q" value="${t.q}"></div>
    ${t.source !== 'stages' && html`<details id="tr-types"><summary>Types de structures (${types().size})</summary><div class="choix">${Object.entries(FILIERES).map(([k, n]) => html`<button type="button" class="petit" data-a="tr-filiere" data-v="${k}">${n}</button>`)}<button type="button" class="petit" data-a="tr-filiere" data-v="">Aucun</button></div><div class="choix types">${Object.entries(TYPES).filter(([k]) => k !== 'autre').map(([k, v]) => html`<label><input type="checkbox" data-c="tr-type" value="${k}" ${types().has(k) ? html`checked` : ''}> ${v.nom}</label>`)}</div></details>`}
  </div>${!d ? html`<p class="vide">Renseignez l'adresse du lycée dans <a href="#reglages">Réglages</a>, ou saisissez une adresse de départ.</p>` : ''}
    <div class="cote-a-cote"><div class="zone-carte" style="grid-area:1/2"><div id="place-carte"></div>${t.source === 'annuaire' ? html`<p class="cle-carte"><i style="background:${COULEURS.neuf}"></i>Pas encore contactée <i style="background:${COULEURS.connu}"></i>Dans nos structures <i style="background:${COULEURS.partenaire}"></i>A déjà accueilli nos élèves <i style="background:${COULEURS.recontacter}"></i>Refus à recontacter maintenant <i style="background:${COULEURS.refus}"></i>A refusé</p>` : ''}</div>
    <div class="resultats">
    ${t.trajet && html`<div class="bandeau"><b>De ${t.trajet.de.nom || 'votre départ'} à ${t.trajet.s.nom}</b>${blocTrajet(t.trajet.r, t.trajet.de, t.trajet.s)}</div>`}
    <div class="tete"><h2>${t.attente ? 'Recherche…' : t.source === 'annuaire' && l.length ? html`Les plus proches d'abord <small>${pl(t.res?.total > t.res?.lieux.length && !t.iso ? t.res.total : l.length, 'lieu possible', 'lieux possibles')}${t.res?.total > t.res?.lieux.length ? `, ${t.res.lieux.length} sur la carte` : ''}</small>` : pl(l.length, 'structure')}</h2>
      ${t.source === 'annuaire' && l.length > 0 && html`<div class="boutons"><button data-a="tr-export">Exporter (tableur)</button><button data-a="tr-tout">Tout cocher</button>${choisis.length > 0 && html`<button class="fort" data-a="tr-ajouter">Ajouter ${pl(choisis.length, 'structure')} à nos structures</button>`}</div>`}</div>
    ${t.source === 'annuaire' && t.res?.avis.map((a) => html`<p class="bandeau">${a}</p>`)}
    ${t.source === 'annuaire' && l.length > 0 && html`<label class="coche"><input type="checkbox" data-c="tr-dabord" ${t.dabord ? html`checked` : ''}> Mettre en premier les lieux qui ont déjà accueilli nos élèves</label>`}
    ${t.couvert && html`<p class="doux">Temps en transports pour un départ ${I.eleves.has(Number(t.depart)) ? 'du centre de sa commune ' : ''}vers 7 h 30, attente et marche comprises (horaires Île-de-France Mobilités).</p>`}
    <ul class="lieux">${l.slice(0, t.limite).map((x) => html`<li class="${x.s ? 'connu' : ''}">
      ${t.source === 'annuaire' && (x.s ? html`<span class="coche-vide"></span>` : html`<input type="checkbox" data-c="tr-choix" value="${x.cle}" ${t.choix.has(x.cle) ? html`checked` : ''} aria-label="Choisir ${x.nom}">`)}
      <div><b>${x.s ? html`<button class="lien" data-a="fiche" data-type="structure" data-id="${x.s.id}">${x.s.nom}</button>` : x.nom}</b><span>${TYPES[x.type].nom}, ${x.ville}${x.gestionnaire && x.gestionnaire !== x.nom ? ` (${x.gestionnaire})` : ''}</span>${x.adresse && html`<span class="doux">${x.adresse}</span>`}${x.s && html`<span class="doux">${situation(x.s, p)}</span>`}${lesPlusProches(x)}</div>
      <div class="cote">${blocTel(x)}${x.tc && html`<span class="temps-tc"><b>${duree(x.tc)}</b> ${x.lignes === 'À pied' ? 'à pied' : 'en transports'}</span>${x.lignes && x.lignes !== 'À pied' && html`<small class="doux">${x.lignes}</small>`}`}${x.s ? html`<button class="lien discret" data-a="demarche" data-id="${x.s.id}">Noter un contact</button>` : html`<button class="lien discret" data-a="noter-lieu" data-ref="${x.ref}" data-nom="${x.nom}" data-tel="${numero(x).tel || ''}">Noter un contact</button>`}<button class="lien" data-a="tr-trajet" data-cle="${x.cle}">${km(x.km) || 'Trajet'}, voir le trajet</button></div></li>`)}</ul>
    ${l.length > t.limite && html`<button data-a="tr-plus">Afficher la suite</button>`}
    ${!t.attente && d && !l.length ? html`<p class="vide">${types().size || t.source === 'stages' ? 'Aucune structure avec ces critères. Élargissez le rayon ou retirez le temps de trajet.' : 'Cochez au moins un type de structure.'}</p>` : ''}
  </div></div></div>`;
}
const situation = (s, p) => {
  const d = derniere(s), n = p ? places(s, p.id) : { total: 0 };
  return [etatContact(s), reservee(s) && `${courtU(reservee(s))} s'en occupe`, d && `dernier contact : ${RESULTATS[d.resultat].toLowerCase()} (${courtU(d.user_id)})`, n.total > 0 && `${n.total - n.prises} place(s) libre(s)`].filter(Boolean).join(' - ');
};

export function apresTrouver(rendre) {
  if (t.source === 'annuaire' && !t.res && !t.attente && DEPART() && types().size) { chercher(rendre); return; }
  chercherProches(rendre);
  const d = DEPART(), p = periode();
  const l = liste().map((x) => ({
    lat: x.lat, lon: x.lon, titre: x.nom, id: x.s ? x.s.id : x.ref, action: x.s ? 'fiche-structure' : 'tr-ajouter-un', bouton: x.s ? 'Ouvrir la fiche' : 'Ajouter à nos structures',
    sous: [TYPES[x.type].nom, x.ville, numero(x).tel, t.source === 'stages' ? (I.affPeriode.get(p?.id) || []).filter((a) => a.structure_id === x.s.id).map((a) => nomE(I.eleves.get(a.eleve_id))).join(', ') : ''].filter(Boolean).join(' - '),
    couleur: x.s ? (x.s.statut === 'partenaire' ? COULEURS.partenaire : aRecontacter(x.s) ? COULEURS.recontacter : ['refus', 'pause'].includes(x.s.statut) ? COULEURS.refus : COULEURS.connu) : COULEURS.neuf, rayon: x.s ? 9 : 6,
  }));
  const place = document.querySelector('#place-carte');
  if (place) poser(place, { marques: l, depart: d && { ...d, nom: d.nom || 'Départ' }, iso: t.iso, cle: [t.source, d?.lat, d?.lon, t.rayon, [...types()].join(), t.q, t.temps, t.attente, p?.id, t.pour].join('|') });
  if (t.trajet) tracer(t.trajet.r.voiture.trace);
}

export async function ajouter(refs, rendre) {
  const r = await essayer(() => poster('import/structures', { refs }));
  if (!r) return;
  t.choix.clear();
  await charger();
  avis(`${pl(r.ajoutes, 'structure ajoutée', 'structures ajoutées')} à nos structures`, { libelle: "Répartir les appels", action: () => { ui.filtres.statut = 'prospect'; location.hash = 'structures'; } });
  rendre();
}
export const actionsTrouver = (rendre) => ({
  'tr-source': (b) => { t.source = b.dataset.v; t.trajet = null; tracer(null); chercher(rendre); },
  'tr-export': async () => {
    const d = DEPART(), r = await essayer(() => requete(d, { tout: true }));
    if (!r) return;
    const l = t.iso ? r.lieux.filter((x) => dansZone(x, t.iso)) : r.lieux;
    telecharger('lieux-de-stage.csv', csv([['Type', 'Filières', 'Nom', 'Gestionnaire', 'Adresse', 'Code postal', 'Commune', 'Téléphone', 'Origine du numéro', 'E-mail', 'Minutes en transports', 'Lignes', 'Km'],
      ...l.map((x) => ({ ...x, s: I.refs.get(x.ref) })).map((x) => [TYPES[x.type].nom, TYPES[x.type].filieres.join(', '), x.nom, x.gestionnaire, x.adresse, x.cp, x.ville, numero(x).tel, origineTel(x), x.email, x.tc ?? '', x.lignes, x.km.toFixed(1).replace('.', ',')])]));
  },
  'tr-filiere': (b) => { t.types = new Set(Object.entries(TYPES).filter(([k, v]) => k !== 'autre' && v.filieres.includes(b.dataset.v)).map(([k]) => k)); chercher(rendre); },
  'tr-plus': () => { t.limite += 100; rendre(); },
  'tr-tout': () => { const l = liste().filter((x) => !x.s); const tous = l.every((x) => t.choix.has(x.cle)); l.forEach((x) => (tous ? t.choix.delete(x.cle) : t.choix.add(x.cle))); rendre(); },
  'tr-ajouter': () => ajouter([...t.choix], rendre),
  'tr-ajouter-un': (b) => ajouter([b.dataset.id], rendre),
  'tr-trajet': async (b) => {
    const s = liste().find((x) => x.cle === b.dataset.cle), de = DEPART();
    if (!de) { avis('Choisissez un point de départ', { erreur: true }); return; }
    const r = await essayer(() => poster('trajet', { de: { lat: de.lat, lon: de.lon }, a: { lat: s.lat, lon: s.lon } }));
    if (!r) return;
    t.trajet = { r, de, s }; rendre();
    document.querySelector('.resultats').scrollIntoView({ block: 'start' });
  },
});
export const changementsTrouver = (rendre) => ({
  'tr-dabord': (e) => { t.dabord = e.checked; rendre(); },
  'tr-pour': (e) => { t.pour = e.value; t.types = null; t.demande = ''; t.proches = new Map(); chercher(rendre); },
  'tr-depart': (e) => { t.depart = e.value; t.iso = null; if (t.profil !== 'tc') t.temps = ''; chercher(rendre); },
  'tr-rayon': (e) => { t.rayon = Number(e.value); chercher(rendre); },
  'tr-type': (e) => { types()[e.checked ? 'add' : 'delete'](e.value); chercher(rendre); },
  'tr-choix': (e) => { t.choix[e.checked ? 'add' : 'delete'](e.value); rendre(); },
  'tr-temps': (e) => { [t.profil, t.temps] = e.value ? e.value.split('|') : ['car', '']; chercherZone(rendre); },
});
let attenteQ;
export const saisiesTrouver = (rendre) => ({ 'tr-q': (e) => { t.q = e.value; clearTimeout(attenteQ); attenteQ = setTimeout(() => chercher(rendre), 300); } });
export const envoisTrouver = (rendre) => ({
  'tr-adresse': async (f) => {
    const q = f.q.value.trim();
    if (!q) return;
    const r = await essayer(() => poster('adresse', { q }));
    if (!r) return;
    Object.assign(t, { adresse: r, depart: 'adresse', iso: null, temps: t.profil === 'tc' ? t.temps : '' });
    f.q.value = '';
    chercher(rendre);
  },
});
