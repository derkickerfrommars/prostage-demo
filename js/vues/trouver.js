import { html, poster, essayer, avis, km, pl, sansAccent, duree } from '../lib.js';
import { E, I, ui, periode, charger, nomE, reservee, courtU, derniere, places, elevesDe, stage, etatStage } from '../etat.js';
import { TYPES, FILIERES, STATUTS, RESULTATS, distance } from '../regles.js';
import { poser, tracer, dansZone } from '../carte.js';
import { telLien, blocTrajet } from '../fiches.js';

const t = { source: 'annuaire', depart: 'lycee', adresse: null, rayon: 20, types: null, q: '', temps: '', profil: 'car', res: null, iso: null, choix: new Set(), attente: false, trajet: null, n: 0, limite: 60 };
const DEPART = () => (t.depart === 'adresse' ? t.adresse : t.depart === 'lycee' ? (E.lycee.lat ? { ...E.lycee } : null) : (() => { const e = I.eleves.get(Number(t.depart)); return e?.lat ? { lat: e.lat, lon: e.lon, nom: `${nomE(e)}, ${e.ville}` } : null; })());
const filieres = () => new Set((periode()?.classes || []).map((c) => I.classes.get(c)?.filiere).filter(Boolean));
const types = () => (t.types ??= new Set(Object.entries(TYPES).filter(([k, v]) => k !== 'autre' && k !== 'ecole' && k !== 'mairie' && (!filieres().size || v.filieres.some((f) => filieres().has(f)))).map(([k]) => k)));
const COULEURS = { neuf: '#0c5a5e', connu: '#e8a500', partenaire: '#2f8f4e', refus: '#8a8f8f', sans: '#e0452b' };

export async function chercher(rendre) {
  const d = DEPART();
  if (!d || t.source !== 'annuaire' || !types().size) { t.res = null; rendre(); return; }
  const n = ++t.n;
  t.attente = true; t.trajet = null; tracer(null); rendre();
  const r = await essayer(() => poster('annuaire', { lat: d.lat, lon: d.lon, rayon: t.rayon, types: [...types()], q: t.q }));
  if (n !== t.n) return;
  t.attente = false; t.res = r; t.limite = 60; rendre();
}
async function chercherZone(rendre) {
  t.iso = null;
  const d = DEPART();
  if (t.temps && d) t.iso = await essayer(() => poster('isochrone', { lat: d.lat, lon: d.lon, minutes: Number(t.temps), profil: t.profil }));
  if (!t.iso) t.temps = '';
  rendre();
}

function liste() {
  const d = DEPART();
  let l;
  if (t.source === 'annuaire') l = (t.res?.lieux || []).map((x) => ({ ...x, s: I.refs.get(x.ref), cle: x.ref }));
  else {
    const p = periode(), m = sansAccent(t.q);
    const dans = t.source === 'stages' ? new Set((I.affPeriode.get(p?.id) || []).map((a) => a.structure_id)) : null;
    l = E.structures.filter((s) => s.lat != null && (!dans || dans.has(s.id)) && (dans || types().has(s.type) || s.type === 'autre') && (!m || sansAccent(`${s.nom} ${s.ville}`).includes(m)))
      .map((s) => ({ ...s, s, cle: `s${s.id}`, km: distance(d, s) })).filter((x) => dans || x.km == null || x.km <= t.rayon).sort((a, b) => (a.km ?? 999) - (b.km ?? 999));
  }
  return t.iso ? l.filter((x) => dansZone(x, t.iso)) : l;
}

export function trouver() {
  const d = DEPART(), l = liste(), p = periode(), aEleves = E.eleves.filter((e) => e.lat && !e.archive).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
  const choisis = [...t.choix].filter((r) => !I.refs.has(r));
  return html`<div class="trouver"><aside><h1>Trouver un lieu de stage</h1>
    <div class="segments plein">${[['annuaire', 'Annuaire'], ['carnet', 'Nos structures'], ['stages', 'Stages en cours']].map(([k, n]) => html`<button data-a="tr-source" data-v="${k}" aria-pressed="${t.source === k}">${n}</button>`)}</div>
    <label for="tr-depart">Autour de</label><select id="tr-depart" data-c="tr-depart"><option value="lycee" ${t.depart === 'lycee' ? html`selected` : ''}>${E.lycee.nom || 'Le lycée'}</option>${t.adresse && html`<option value="adresse" ${t.depart === 'adresse' ? html`selected` : ''}>${t.adresse.nom}</option>`}<optgroup label="Un élève (sa commune)">${aEleves.map((e) => html`<option value="${e.id}" ${t.depart === String(e.id) ? html`selected` : ''}>${nomE(e)}, ${e.ville}</option>`)}</optgroup></select>
    <form class="ligne" data-f="tr-adresse"><input id="tr-adresse" name="q" data-garde placeholder="Ou une adresse précise" aria-label="Adresse de départ"><button>Aller</button></form>
    <div class="deux"><div><label for="tr-rayon">Dans un rayon de</label><select id="tr-rayon" data-c="tr-rayon">${[5, 10, 20, 30, 50].map((r) => html`<option ${r === t.rayon ? html`selected` : ''} value="${r}">${r} km</option>`)}</select></div>
      <div><label for="tr-temps">Temps de trajet</label><select id="tr-temps" data-c="tr-temps"><option value="">Indifférent</option>${[['car', 'en voiture', [10, 20, 30, 45]], ['pedestrian', 'à pied', [15, 30, 45]]].map(([k, n, m]) => m.map((x) => html`<option value="${k}|${x}" ${t.temps === String(x) && t.profil === k ? html`selected` : ''}>${x} min ${n}</option>`))}</select></div></div>
    <label for="tr-q">Nom ou commune</label><input id="tr-q" type="search" data-i="tr-q" value="${t.q}">
    ${t.source !== 'stages' && html`<details id="tr-types" ${innerWidth > 860 ? html`open` : ''}><summary>Types de structures (${types().size})</summary><div class="choix">${Object.entries(FILIERES).map(([k, n]) => html`<button type="button" class="petit" data-a="tr-filiere" data-v="${k}">${n}</button>`)}<button type="button" class="petit" data-a="tr-filiere" data-v="">Aucun</button></div><div class="choix types">${Object.entries(TYPES).filter(([k]) => k !== 'autre').map(([k, v]) => html`<label><input type="checkbox" data-c="tr-type" value="${k}" ${types().has(k) ? html`checked` : ''}> ${v.nom}</label>`)}</div></details>`}
  </aside><div class="resultats">
    ${!d ? html`<p class="vide">Renseignez l'adresse du lycée dans <a href="#reglages">Réglages</a>, ou saisissez une adresse de départ.</p>` : ''}
    <div id="place-carte"></div>
    ${t.source === 'annuaire' ? html`<p class="cle-carte"><i style="background:${COULEURS.neuf}"></i>Pas encore contactée <i style="background:${COULEURS.connu}"></i>Dans votre carnet <i style="background:${COULEURS.partenaire}"></i>Partenaire <i style="background:${COULEURS.refus}"></i>Ne plus solliciter</p>` : ''}
    ${t.trajet && html`<div class="bandeau"><b>De ${t.trajet.de.nom || 'votre départ'} à ${t.trajet.s.nom}</b>${blocTrajet(t.trajet.r, t.trajet.de, t.trajet.s)}</div>`}
    <div class="tete"><h2>${t.attente ? 'Recherche…' : pl(l.length, 'structure')}${t.res?.total > 600 && t.source === 'annuaire' && !t.attente ? html` <small>(${t.res.total} au total, affinez la recherche)</small>` : ''}</h2>
      ${t.source === 'annuaire' && l.length > 0 && html`<div class="boutons"><button data-a="tr-tout">Tout cocher</button>${choisis.length > 0 && html`<button class="fort" data-a="tr-ajouter">Ajouter ${pl(choisis.length, 'structure')} au carnet</button>`}</div>`}</div>
    ${t.source === 'annuaire' && t.res?.avis.map((a) => html`<p class="bandeau">${a}</p>`)}
    <ul class="lieux">${l.slice(0, t.limite).map((x) => html`<li class="${x.s ? 'connu' : ''}">
      ${t.source === 'annuaire' && (x.s ? html`<span class="coche-vide"></span>` : html`<input type="checkbox" data-c="tr-choix" value="${x.cle}" ${t.choix.has(x.cle) ? html`checked` : ''} aria-label="Choisir ${x.nom}">`)}
      <div><b>${x.s ? html`<button class="lien" data-a="fiche" data-type="structure" data-id="${x.s.id}">${x.s.nom}</button>` : x.nom}</b><span>${TYPES[x.type].nom}, ${x.ville}${x.gestionnaire && x.gestionnaire !== x.nom ? ` (${x.gestionnaire})` : ''}</span>${x.s && html`<span class="doux">${situation(x.s, p)}</span>`}</div>
      <div class="cote">${telLien(x.s?.tel || x.tel) || html`<a class="doux" target="_blank" rel="noopener noreferrer" href="https://www.google.com/search?q=${encodeURIComponent(`${x.nom} ${x.ville} téléphone`)}">Chercher le numéro</a>`}<button class="lien" data-a="tr-trajet" data-cle="${x.cle}">${km(x.km) || 'Trajet'}, voir le trajet</button></div></li>`)}</ul>
    ${l.length > t.limite && html`<button data-a="tr-plus">Afficher la suite</button>`}
    ${!t.attente && d && !l.length ? html`<p class="vide">${types().size || t.source === 'stages' ? 'Aucune structure avec ces critères. Élargissez le rayon ou retirez le temps de trajet.' : 'Cochez au moins un type de structure.'}</p>` : ''}
  </div></div>`;
}
const situation = (s, p) => {
  const d = derniere(s), n = p ? places(s, p.id) : { total: 0 };
  return [STATUTS[s.statut], reservee(s) && `${courtU(reservee(s))} s'en occupe`, d && `dernier contact : ${RESULTATS[d.resultat].toLowerCase()} (${courtU(d.user_id)})`, n.total > 0 && `${n.total - n.prises} place(s) libre(s)`].filter(Boolean).join(' - ');
};

export function apresTrouver(rendre) {
  if (t.source === 'annuaire' && !t.res && !t.attente && DEPART() && types().size) { chercher(rendre); return; }
  const d = DEPART(), p = periode();
  const l = liste().slice(0, 600).map((x) => ({
    lat: x.lat, lon: x.lon, titre: x.nom, id: x.s ? x.s.id : x.ref, action: x.s ? 'fiche-structure' : 'tr-ajouter-un', bouton: x.s ? 'Ouvrir la fiche' : 'Ajouter au carnet',
    sous: [TYPES[x.type].nom, x.ville, x.tel, t.source === 'stages' ? (I.affPeriode.get(p?.id) || []).filter((a) => a.structure_id === x.s.id).map((a) => nomE(I.eleves.get(a.eleve_id))).join(', ') : ''].filter(Boolean).join(' - '),
    couleur: x.s ? (x.s.statut === 'partenaire' ? COULEURS.partenaire : ['refus', 'pause'].includes(x.s.statut) ? COULEURS.refus : COULEURS.connu) : COULEURS.neuf, rayon: x.s ? 9 : 6,
  }));
  const place = document.querySelector('#place-carte');
  if (place) poser(place, { marques: l, depart: d && { ...d, nom: d.nom || 'Départ' }, iso: t.iso, cle: [t.source, d?.lat, d?.lon, t.rayon, [...types()].join(), t.q, t.temps, t.attente, p?.id].join('|') });
  if (t.trajet) tracer(t.trajet.r.voiture.trace);
}

export async function ajouter(refs, rendre) {
  const r = await essayer(() => poster('import/structures', { refs }));
  if (!r) return;
  t.choix.clear();
  await charger();
  avis(`${pl(r.ajoutes, 'structure ajoutée', 'structures ajoutées')} au carnet`, { libelle: "Répartir les appels", action: () => { ui.filtres.statut = 'prospect'; location.hash = 'structures'; } });
  rendre();
}
export const actionsTrouver = (rendre) => ({
  'tr-source': (b) => { t.source = b.dataset.v; t.trajet = null; tracer(null); rendre(); },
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
  'tr-depart': (e) => { t.depart = e.value; t.iso = null; t.temps = ''; chercher(rendre); },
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
    Object.assign(t, { adresse: r, depart: 'adresse', iso: null, temps: '' });
    f.q.value = '';
    chercher(rendre);
  },
});
