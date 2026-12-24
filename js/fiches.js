// Panneaux latéraux (structure, élève, stage) et fenêtres de saisie associées.
import { html, de, poster, api, ErreurApi, avis, essayer, formulaire, confirmer, copier, remplacer, court, num, quand, pl, km, duree } from './lib.js';
import { E, I, ui, charger, concerne, nomU, courtU, nomE, nomClasse, actifs, periode, elevesDe, stage, adresse, jalon, etatStage, ETATS, jAbsence, presence, limiteAllocation, bilanEleve, reservee, derniere, places, kmLycee, numero, etatContact, variables, texteModele } from './etat.js';
import { QUAND, ORIGINES, TYPES, PUBLICS, STATUTS, CANAUX, RESULTATS, ETAPES, TYPES_SUIVI, FILIERES, CRITERES, NOTES, aujourdhui, plusJours, distance, phase, joursOuvres } from './regles.js';
import { avatar } from './icones.js';

const opt = (o) => Object.entries(o);
const optTypes = opt(TYPES).map(([k, t]) => [k, t.nom]);
const optProfs = () => actifs().map((u) => [u.id, nomU(u.id)]);
const optPeriodes = () => E.periodes.map((p) => [p.id, `${p.nom} (${court(p.debut)} - ${court(p.fin)})`]);
export const puce = (filiere) => html`<span class="puce ${filiere}">${filiere === 'AEPA' ? 'Animation' : 'ASSP'}</span>`;
export const etiquette = (etat) => html`<span class="etat ${etat}">${ETATS[etat]}</span>`;
export const telLien = (t) => t && html`<a class="tel" href="tel:${t.replace(/\s/g, '')}">${t}</a>`;
// Itinéraire dans l'application de cartes du téléphone ou de l'ordinateur.
export const itineraire = (s) => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(s.lat != null ? `${s.lat},${s.lon}` : adresse(s))}`;
const prevuLe = (x) => (x.type === 'visite' || x.type === 'incident' ? 'prévue' : 'prévu');
export const chercherTel = (x) => html`<a class="doux" target="_blank" rel="noopener noreferrer" href="https://www.google.com/search?q=${encodeURIComponent(`${x.nom} ${x.ville} téléphone`)}">Chercher le numéro</a>`;
export const saisirLien = (x, tel) => html`<button class="lien discret" data-a="numero" data-ref="${x.ref || ''}" data-id="${x.s?.id || ''}" data-nom="${x.nom}" data-tel="${tel || ''}" aria-label="${tel ? 'Corriger' : 'Saisir'} le numéro de ${x.nom}">${tel ? 'Corriger' : 'Saisir le numéro'}</button>`;
export const origineTel = (x) => { const n = numero(x); return n.saisi ? `saisi par ${courtU(n.saisi.user_id)}` : ORIGINES[n.origine] || ''; };
// Le numéro, d'où il vient, et de quoi le compléter.
export function blocTel(x) {
  const n = numero(x);
  return html`${telLien(n.tel) || chercherTel(x)}<small class="doux">${origineTel(x)} ${saisirLien(x, n.tel)}</small>`;
}
export const saisirNumero = ({ ref, id, nom, tel }, apres) => formulaire({
  titre: tel ? 'Corriger le numéro' : 'Saisir le numéro', intro: html`<p><b>${nom}</b></p><p>Toute l'équipe verra ce numéro, dans les listes et les exports.</p>`,
  champs: [{ n: 'tel', l: 'Téléphone', t: 'tel', v: tel, p: '01 23 45 67 89', large: true, a: tel ? "Videz la case pour revenir au numéro de l'annuaire." : '' }],
  async valider(o) {
    if (!tel && !o.tel) throw new ErreurApi('Saisissez un numéro.');
    await poster('numeros', { ref: ref || null, structure_id: Number(id) || null, tel: o.tel });
    await apres();
    avis(o.tel ? 'Numéro enregistré' : 'Numéro retiré');
  },
});

/* ---------- Panneau ---------- */
let ouverte = null;
const panneau = () => document.querySelector('#fiche');
export function ouvrir(type, id) {
  ouverte = { type, id: Number(id), historique: null };
  let d = panneau();
  if (!d) {
    d = document.createElement('dialog');
    d.id = 'fiche';
    document.body.append(d);
    d.addEventListener('close', () => { ouverte = null; });
    d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  }
  rafraichir();
  if (!d.open) d.showModal();
  d.scrollTop = 0;
  const f = ouverte;
  const entite = { structure: 'structures', eleve: 'eleves', affectation: 'affectations' }[type];
  api('GET', `historique?entite=${entite}&id=${id}`).then((h) => { if (ouverte === f) { f.historique = h; rafraichir(); } }).catch(() => {});
}
export const fermer = () => panneau()?.close();
export function rafraichir() {
  if (!ouverte) return;
  const l = { structure: I.structures, eleve: I.eleves, affectation: I.affectations }[ouverte.type].get(ouverte.id);
  if (!l) { fermer(); return; }
  remplacer(panneau(), html`<button class="fermer" data-a="fermer-fiche" aria-label="Fermer">×</button>${{ structure: ficheStructure, eleve: ficheEleve, affectation: ficheStage }[ouverte.type](l)}${discussion(ouverte.type, l)}`);
}

function discussion(type, l) {
  const entite = { structure: 'structures', eleve: 'eleves', affectation: 'affectations' }[type];
  const c = I.commentaires.get(`${entite}|${l.id}`) || [];
  return html`<section><h3>Messages entre collègues</h3>
    ${c.map((m) => html`<p class="message"><b>${courtU(m.user_id)}</b> <small>${quand(m.le)}</small><br>${m.texte}</p>`)}
    <form class="ligne" data-f="commenter" data-entite="${entite}" data-id="${l.id}"><input id="message" name="texte" data-garde placeholder="Écrire à l'équipe" aria-label="Message" required maxlength="4000"><button>Envoyer</button></form></section>
    <details id="histo"><summary>Historique : qui a fait quoi, quand</summary>${ouverte.historique ? html`<ul class="fil">${ouverte.historique.map(ligneJournal)}</ul>` : 'Chargement…'}</details>`;
}
export const ligneJournal = (j) => html`<li>${avatar(I.users.get(j.user_id))}<span><b>${j.auteur || ''}</b> ${j.texte} <small>${quand(j.le)}</small>${j.detail && html`<small class="detail">${detail(JSON.parse(j.detail))}</small>`}</span></li>`;
const LIB = { voeux: 'vœux', publics: 'publics', public: 'public', jours_effectues: 'jours effectués', tuteur_fonction: 'fonction du tuteur', horaires: 'horaires', service: 'service', rayon: 'distance maximale', semaines_avant: 'semaines déjà faites', autre_periode: 'recontacter une autre période', autre_annee: 'recontacter une autre année', referent_id: 'référent', structure_id: 'structure', pp_id: 'professeur principal', tuteur_nom: 'tuteur', tuteur_tel: 'tél. tuteur', tuteur_email: 'e-mail tuteur', contact_nom: 'contact', tel: 'téléphone', classe_id: 'classe', pour_id: 'pour' };
const valeur = (c, v) => (v == null || v === '' || v?.length === 0 ? 'vide' : ['referent_id', 'pp_id', 'pour_id'].includes(c) ? nomU(v) : c === 'structure_id' ? I.structures.get(v)?.nom : c === 'classe_id' ? I.classes.get(v)?.nom : Array.isArray(v) ? v.map((x) => PUBLICS[x] || FILIERES[x] || x).join(', ') : c === 'public' ? PUBLICS[v] || v : c === 'statut' ? STATUTS[v] : typeof v === 'boolean' || ['autre_periode', 'autre_annee', 'archive'].includes(c) ? (v ? 'oui' : 'non') : v);
const detail = (d) => Object.entries(d).map(([c, [a, b]]) => `${LIB[c] || c} : ${valeur(c, a)} → ${valeur(c, b)}`).join(' ; ');

/* ---------- Structure ---------- */
function ficheStructure(s) {
  const dem = [...(I.demStructure.get(s.id) || [])].reverse(), qui = reservee(s), d = kmLycee(s);
  const stages = (I.affStructure.get(s.id) || []).map((a) => ({ a, e: I.eleves.get(a.eleve_id), p: I.periodes.get(a.periode_id) })).filter((x) => x.e && x.p).sort((x, y) => y.p.debut.localeCompare(x.p.debut));
  const bers = (I.berStructure.get(s.id) || []).map((b) => ({ b, p: I.periodes.get(b.periode_id) })).filter((x) => x.p).sort((x, y) => y.p.debut.localeCompare(x.p.debut));
  return html`<header><p class="sur">${TYPES[s.type].nom} - ${etatContact(s)}</p><h2>${s.nom}</h2>
      <p>${adresse(s)}${d != null && html` <span class="doux">(${km(d)} du lycée)</span>`}</p></header>
    <div class="boutons"><button class="fort" data-a="demarche" data-id="${s.id}">Noter un contact</button>
      ${qui === E.moi.id ? html`<button data-a="liberer" data-id="${s.id}">Je ne m'en occupe plus</button>` : html`<button data-a="prendre" data-id="${s.id}">Je m'en occupe</button>`}
      <button data-a="mail-structure" data-id="${s.id}">Écrire</button><button data-a="trajet" data-id="${s.id}">Temps de trajet</button><button data-a="editer-structure" data-id="${s.id}">Modifier</button></div>
    ${qui && html`<p class="bandeau">${qui === E.moi.id ? 'Vous vous en occupez' : `${nomU(qui)} s'en occupe`} depuis ${quand(s.pris_le)}.</p>`}
    <dl class="infos"><dt>Téléphone</dt><dd>${blocTel({ ...s, s })}</dd><dt>E-mail</dt><dd>${s.email || '-'}</dd>
      <dt>Contact</dt><dd>${[s.contact_nom, s.contact_fonction].filter(Boolean).join(', ') || '-'}</dd><dt>Publics</dt><dd>${s.publics.map((p) => PUBLICS[p]).join(', ') || '-'}</dd>${s.notes && html`<dt>Notes</dt><dd class="multi">${s.notes}</dd>`}</dl>
    <section><h3>Places de stage</h3>${bers.length ? html`<ul class="lignes">${bers.map(({ b, p }) => { const n = I.affBerceau.get(b.id)?.length || 0; return html`<li><span><b>${p.nom}</b> : ${pl(b.places, 'place')}, ${n === 0 ? 'aucune occupée' : `${n} occupée${n > 1 ? 's' : ''}`}${b.service && ` (${b.service})`} ${b.filieres.map(puce)}</span><span><button data-a="editer-places" data-id="${b.id}">Modifier</button></span></li>`; })}</ul>` : html`<p class="doux">Aucune place enregistrée.</p>`}
      <button data-a="ajouter-places" data-id="${s.id}">Ajouter des places</button></section>
    <section><h3>Contacts (${dem.length})</h3>${dem.length ? html`<ul class="fil simple">${dem.map((x) => html`<li><b>${courtU(x.user_id)}</b> ${CANAUX[x.canal].toLowerCase()} : <b class="rep ${x.resultat}">${RESULTATS[x.resultat]}</b> <small>${quand(x.le)}</small>${x.note && html`<br>${x.note}`}${x.relance_le && html`<br><small>Relance prévue le ${court(x.relance_le)}</small>`}</li>`)}</ul>` : html`<p class="doux">Personne n'a encore contacté cette structure.</p>`}</section>
    ${stages.length > 0 && html`<section><h3>Élèves accueillis</h3><ul class="lignes">${stages.map(({ a, e, p }) => html`<li><button class="lien" data-a="fiche" data-type="affectation" data-id="${a.id}">${nomE(e)}</button><span class="doux">${nomClasse(e)}, ${p.nom}</span>${etiquette(etatStage(a))}</li>`)}</ul></section>`}`;
}

export function editerStructure(s, defauts = {}) {
  const v = s || { type: 'autre', statut: 'prospect', publics: [], ...defauts };
  const champs = [
    { n: 'nom', l: 'Nom', requis: true, v: v.nom, large: true }, { n: 'type', l: 'Type', t: 'liste', o: optTypes, v: v.type }, { n: 'statut', l: 'Situation', t: 'liste', o: opt(STATUTS), v: v.statut }, { n: 'autre_periode', l: 'Après un refus : la recontacter pour une autre période', t: 'case', v: v.autre_periode }, { n: 'autre_annee', l: 'Après un refus : la recontacter une autre année', t: 'case', v: v.autre_annee },
    { n: 'adresse', l: 'Adresse', v: v.adresse, large: true }, { n: 'cp', l: 'Code postal', v: v.cp }, { n: 'ville', l: 'Commune', v: v.ville, a: 'Nécessaire pour la carte' },
    { n: 'tel', l: 'Téléphone', t: 'tel', v: v.tel }, { n: 'email', l: 'E-mail', t: 'email', v: v.email }, { n: 'contact_nom', l: 'Personne à contacter', v: v.contact_nom }, { n: 'contact_fonction', l: 'Fonction', v: v.contact_fonction },
    { n: 'publics', l: 'Publics accueillis', t: 'cases', o: opt(PUBLICS), v: v.publics, a: 'Sans choix, ceux du type sont repris.' }, { n: 'siret', l: 'SIRET', v: v.siret }, { n: 'notes', l: 'Notes', t: 'zone', v: v.notes, p: 'Parking, tenue, dates de réponse…' },
  ];
  const d = formulaire({
    titre: s ? `Modifier ${s.nom}` : 'Nouvelle structure', champs, large: true,
    async valider(o, force) {
      if (s) { await poster(`structures/${s.id}`, { ...o, rev: s.rev, force }); await charger(); return; }
      const n = await poster('structures', o);
      await defauts.apres?.(n);
      await charger();
      if (!defauts.apres) ouvrir('structure', n.id);
    },
  });
  if (s) boutonSupprimer(d, 'structures', s.id, s.nom);
}

function boutonSupprimer(d, table, id, nom) {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'supprimer'; b.textContent = 'Supprimer';
  b.onclick = async () => { if (await supprimer(table, id, nom)) { d.close(); d.remove(); } };
  d.querySelector('footer').prepend(b);
}
export async function supprimer(table, id, nom) {
  const r = await essayer(() => api('DELETE', `${table}/${id}`));
  if (!r) return false;
  await charger();
  avis(`${nom} : supprimé`, { libelle: 'Annuler', action: () => essayer(async () => { await poster(`${table}/${id}/retablir`); await charger(); }, 'Rétabli') });
  return true;
}

export function noterDemarche(s, canal = 'tel') {
  const p = periode();
  formulaire({
    titre: s.id ? `Contact avec ${s.nom}` : `Noter un contact : ${s.nom}`, ok: 'Enregistrer',
    intro: html`${s.tel && html`<p class="gros-tel">${telLien(s.tel)}</p>`}${s.contact_nom && html`<p>Demander ${s.contact_nom}${s.contact_fonction && `, ${s.contact_fonction}`}</p>`}`,
    champs: [
      { n: 'resultat', l: 'Réponse', t: 'boutons', o: opt(RESULTATS), requis: true }, { n: 'quand', l: 'Quand', t: 'boutons', o: opt(QUAND), v: 'jour' },
      { n: 'autre_periode', l: 'On peut la recontacter pour une autre période', t: 'case' }, { n: 'autre_annee', l: 'On peut la recontacter une autre année', t: 'case' },
      { n: 'canal', l: 'Moyen', t: 'liste', o: opt(CANAUX), v: canal }, { n: 'periode_id', l: 'Période', t: 'liste', vide: 'Aucune en particulier', o: optPeriodes(), v: p?.id, nombre: true },
      { n: 'places', l: 'Nombre de places', t: 'number', min: 0, max: 50, v: 1 }, { n: 'service', l: 'Service', p: 'Unité protégée, petite section…' }, { n: 'filieres', l: 'Places réservées à', t: 'cases', o: opt(FILIERES), v: [], a: 'Sans choix, toutes les filières.' },
      { n: 'relance_le', l: 'Relancer le', t: 'date', v: plusJours(aujourdhui(), 7) },
      { n: 'contact_nom', l: 'Interlocuteur', v: s.contact_nom }, { n: 'tel', l: 'Téléphone direct', t: 'tel', v: s.tel }, { n: 'note', l: 'Notes', t: 'zone', lignes: 3 },
    ],
    async valider(o) { await poster('demarches', { ...o, structure_id: s.id, ref: s.ref }); await charger(); avis(s.id ? 'Contact enregistré' : `${s.nom} est ajoutée à nos structures avec ce contact`); },
    apres(f) {
      const voir = () => {
        const r = f.resultat.value, jour = f.quand.value === 'jour';
        for (const n of ['places', 'service']) f.elements[n].closest('div').hidden = r !== 'oui' || f.quand.value === 'avant';
        f.querySelector('[name=filieres]').closest('fieldset').hidden = r !== 'oui' || f.quand.value === 'avant';
        f.elements.relance_le.closest('div').hidden = !jour || !['attente', 'rappeler'].includes(r);
        for (const n of ['autre_periode', 'autre_annee']) f.elements[n].closest('label').hidden = r !== 'non';
      };
      f.addEventListener('change', voir);
      voir();
    },
  });
}

export function editerPlaces(b, structureId) {
  const s = I.structures.get(b?.structure_id ?? structureId);
  const d = formulaire({
    titre: `Places à ${s.nom}`,
    champs: [{ n: 'periode_id', l: 'Période', t: 'liste', o: optPeriodes(), v: b?.periode_id ?? ui.periode, nombre: true, requis: true }, { n: 'places', l: 'Nombre de places', t: 'number', min: 0, max: 50, v: b?.places ?? 1, requis: true }, { n: 'service', l: 'Service', v: b?.service }, { n: 'note', l: 'Précision', v: b?.note }, { n: 'filieres', l: 'Réservées à', t: 'cases', o: opt(FILIERES), v: b?.filieres || [], a: 'Sans choix, toutes les filières.' }],
    async valider(o, force) { await poster(b ? `berceaux/${b.id}` : 'berceaux', { ...o, structure_id: s.id, rev: b?.rev, force }); await charger(); },
  });
  if (b) boutonSupprimer(d, 'berceaux', b.id, 'Places');
}

/* ---------- Courriers ---------- */
export function ecrire(cle, v, { vers, apres, titre }) {
  const m = texteModele(cle, v);
  formulaire({
    titre: titre || E.modeles[cle].nom.replace('E-mail : ', ''), large: true, ok: 'Ouvrir ma messagerie',
    intro: html`<p class="doux">Avec la messagerie académique ou Pronote : copiez le texte, puis collez-le dans un nouveau message.</p>`,
    champs: [{ n: 'vers', l: 'Destinataire', t: 'email', v: vers, large: true }, { n: 'objet', l: 'Objet', v: m.objet, large: true }, { n: 'texte', l: 'Message', t: 'zone', lignes: 14, v: m.texte }],
    async valider(o) {
      location.href = `mailto:${encodeURIComponent(o.vers || '')}?subject=${encodeURIComponent(o.objet)}&body=${encodeURIComponent(o.texte.replace(/\n/g, '\r\n'))}`;
      if (apres) avis("L'e-mail est-il parti ?", { libelle: 'Oui, le noter', action: () => essayer(async () => { await apres(); await charger(); }, 'Noté') });
    },
    apres(f) {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = 'Copier le texte'; b.className = 'fort';
      b.onclick = () => { copier(`${f.objet.value}\n\n${f.texte.value}`, 'Texte copié : collez-le dans un nouveau message'); if (apres) avis("L'e-mail est-il parti ?", { libelle: 'Oui, le noter', action: () => essayer(async () => { await apres(); await charger(); }, 'Noté') }); };
      f.querySelector('footer').prepend(b);
    },
  });
}
export function mailStructure(s) {
  const p = periode(), d = derniere(s);
  const filiere = p ? [...new Set(p.classes.map((c) => I.classes.get(c)?.filiere).filter(Boolean))].map((f) => FILIERES[f]).join(' et ') : '';
  ecrire(d && ['attente', 'rappeler'].includes(d.resultat) ? 'relance' : 'demande', variables({ structure: s, periode: p, filiere }), {
    vers: s.email, titre: `Écrire à ${s.nom}`,
    apres: () => poster('demarches', { structure_id: s.id, periode_id: p?.id, canal: 'mail', resultat: 'attente', relance_le: plusJours(aujourdhui(), 7) }),
  });
}

/* ---------- Trajet ---------- */
export function trajet(s, depuis) {
  if (s.lat == null) { avis("Cette structure n'est pas encore localisée. Complétez son adresse.", { erreur: true }); return; }
  const departs = [...(E.lycee.lat ? [['lycee', `Le lycée (${E.lycee.ville || ''})`]] : []), ...E.eleves.filter((e) => e.lat && !e.archive).map((e) => [`e${e.id}`, `${nomE(e)} (${e.ville})`])];
  formulaire({
    titre: `Aller à ${s.nom}`, ok: 'Calculer',
    champs: [{ n: 'depart', l: 'Depuis', t: 'liste', o: departs, v: depuis || 'lycee', vide: 'Une autre adresse', large: true }, { n: 'adresse', l: 'Adresse exacte (facultatif)', large: true, p: '12 rue des Lilas 79000 Niort', a: "Si elle est remplie, elle remplace le choix ci-dessus. Elle sert au calcul et n'est pas enregistrée." }],
    async valider(o) {
      const de = o.adresse ? await poster('adresse', { q: o.adresse }) : o.depart === 'lycee' ? E.lycee : I.eleves.get(Number(o.depart?.slice(1)));
      if (!de) { avis('Choisissez un départ ou saisissez une adresse', { erreur: true }); return false; }
      const t = await poster('trajet', { de: { lat: de.lat, lon: de.lon }, a: { lat: s.lat, lon: s.lon } });
      document.querySelector('dialog.saisie[open] .intro')?.remove();
      const i = document.createElement('div');
      i.className = 'intro';
      i.innerHTML = String(blocTrajet(t, de, s));
      document.querySelector('dialog.saisie[open] .corps').prepend(i);
      return false;
    },
  });
}
export const blocTrajet = (t, de, s) => html`<ul class="trajets">${t.tc && html`<li><b>${duree(t.tc.minutes)}</b> en transports <small>${t.tc.lignes}</small></li>`}<li><b>${duree(t.voiture.minutes)}</b> en voiture <small>${km(t.voiture.km)}</small></li><li><b>${duree(t.velo.minutes)}</b> à vélo <small>estimation</small></li><li><b>${duree(t.pied.minutes)}</b> à pied <small>${km(t.pied.km)}</small></li></ul>
  <p><a target="_blank" rel="noopener noreferrer" href="https://www.google.com/maps/dir/?api=1&amp;travelmode=transit&amp;origin=${de.lat.toFixed(3)},${de.lon.toFixed(3)}&amp;destination=${s.lat},${s.lon}">Voir les transports en commun</a> <small class="doux">(s'ouvre dans Google Maps, départ approximatif)</small></p>`;

/* ---------- Élève ---------- */
export function barres(b) {
  const pct = (n, t) => Math.min(100, (n / Math.max(1, t)) * 100);
  return html`<div class="barres"><div><span>Total</span><i><u style="width:${pct(b.fait, b.total)}%"></u></i><span>${b.fait}/${b.total} sem.</span></div>${b.exigences.map((e) => html`<div class="${e.reste ? 'manque' : 'ok'}"><span>${e.nom}</span><i><u style="width:${pct(e.fait, e.semaines)}%"></u></i><span>${e.fait}/${e.semaines} sem.</span></div>`)}</div>`;
}
function ficheEleve(e) {
  const c = I.classes.get(e.classe_id), b = bilanEleve(e);
  const ps = E.periodes.filter((p) => concerne(p, e) || stage(e.id, p.id));
  const sansStage = ps.some((p) => !stage(e.id, p.id) && phase(p) !== 'apres');
  const dem = E.demarches.filter((d) => d.eleve_id === e.id).reverse();
  return html`<header><p class="sur">${c?.nom} ${c && puce(c.filiere)}</p><h2>${nomE(e)}</h2><p>${[e.cp, e.ville].filter(Boolean).join(' ') || 'Commune non renseignée'}${e.rayon && `, se déplace jusqu'à ${e.rayon} km`}</p></header>
    <div class="boutons">${sansStage && html`<button class="fort" data-a="chercher-pour" data-id="${e.id}">Chercher des lieux près de chez ${e.prenom}</button>`}<button data-a="lien-eleve" data-id="${e.id}" title="Un lien sans mot de passe : l'élève y voit son stage et note ses recherches">Copier son lien personnel</button><button data-a="editer-eleve" data-id="${e.id}">Modifier</button></div>
    <dl class="infos"><dt>Téléphone</dt><dd>${telLien(e.tel) || '-'}</dd><dt>E-mail</dt><dd>${e.email || '-'}</dd><dt>Né(e) le</dt><dd>${num(e.naissance) || '-'}</dd><dt>Vœux</dt><dd>${e.voeux.map((v) => PUBLICS[v]).join(', ') || '-'}</dd>${e.notes && html`<dt>Notes</dt><dd class="multi">${e.notes}</dd>`}</dl>
    <section><h3>Parcours de stages</h3>${barres(b)}<small class="doux">Stages prévus compris.</small>
      <ul class="lignes">${ps.map((p) => { const a = stage(e.id, p.id); return html`<li><span><b>${p.nom}</b><br>${a ? html`<button class="lien" data-a="fiche" data-type="affectation" data-id="${a.id}">${I.structures.get(a.structure_id)?.nom}</button>` : phase(p) === 'apres' ? 'Aucun stage enregistré' : html`<button data-a="affecter-eleve" data-id="${e.id}" data-periode="${p.id}">Affecter</button>`}</span>${etiquette(etatStage(a))}</li>`; })}</ul></section>
    ${dem.length > 0 && html`<section><h3>Ses propres démarches</h3><ul class="fil simple">${dem.map((d) => html`<li><b>${d.structure_libre}</b> : ${RESULTATS[d.resultat]} <small>${quand(d.le)}</small>${d.note && html`<br>${d.note}`}</li>`)}</ul></section>`}`;
}
export function editerEleve(e, classeId) {
  const v = e || { classe_id: classeId, voeux: [] };
  const d = formulaire({
    titre: e ? `Modifier ${nomE(e)}` : 'Nouvel élève', large: true,
    champs: [
      { n: 'prenom', l: 'Prénom', requis: true, v: v.prenom }, { n: 'nom', l: 'Nom', requis: true, v: v.nom }, { n: 'classe_id', l: 'Classe', t: 'liste', requis: true, nombre: true, o: E.classes.map((c) => [c.id, c.nom]), v: v.classe_id }, { n: 'naissance', l: 'Date de naissance', t: 'date', v: v.naissance },
      { n: 'tel', l: 'Téléphone', t: 'tel', v: v.tel }, { n: 'email', l: 'E-mail', t: 'email', v: v.email }, { n: 'adresse', l: 'Adresse', v: v.adresse, large: true, a: 'Utile pour la convention. Elle ne sort pas du site.' }, { n: 'cp', l: 'Code postal', v: v.cp }, { n: 'ville', l: 'Commune', v: v.ville },
      { n: 'rayon', l: 'Distance maximale (km)', t: 'number', min: 1, max: 200, v: v.rayon, a: 'Selon ses moyens de transport' }, { n: 'semaines_avant', l: 'Semaines déjà faites', t: 'number', min: 0, max: 30, v: v.semaines_avant, a: 'Avant l’utilisation de ce site' },
      { n: 'voeux', l: 'Publics souhaités', t: 'cases', o: opt(PUBLICS), v: v.voeux }, { n: 'notes', l: 'Notes', t: 'zone', lignes: 3, v: v.notes, p: 'N’écrivez aucune information de santé ou familiale sensible.' }, ...(e ? [{ n: 'archive', l: 'Archiver (a quitté la formation)', t: 'case', v: e.archive }] : []),
    ],
    async valider(o, force) { const n = await poster(e ? `eleves/${e.id}` : 'eleves', { ...o, rev: e?.rev, force }); await charger(); if (!e) ouvrir('eleve', n.id); },
  });
  if (e) boutonSupprimer(d, 'eleves', e.id, nomE(e));
}

/* ---------- Affecter un élève ---------- */
export function affecter(e, p, dansStructure) {
  const classe = I.classes.get(e.classe_id), passe = new Set((I.affEleve.get(e.id) || []).map((a) => a.structure_id));
  const options = (I.berPeriode.get(p.id) || [])
    .map((b) => ({ b, s: I.structures.get(b.structure_id), libres: b.places - (I.affBerceau.get(b.id)?.length || 0) }))
    .filter((x) => x.s && x.libres > 0 && (!x.b.filieres.length || x.b.filieres.includes(classe.filiere)))
    .map((x) => ({ ...x, d: distance(e, x.s) })).sort((x, y) => (x.d ?? 999) - (y.d ?? 999));
  const poids = (x) => [`b${x.b.id}`, `${x.s.nom}${x.b.service ? `, ${x.b.service}` : ''} - ${[km(x.d), pl(x.libres, 'place'), passe.has(x.s.id) && 'déjà venu(e)'].filter(Boolean).join(', ')}`];
  const autres = [...E.structures].filter((s) => s.statut !== 'refus').sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
  formulaire({
    titre: `Affecter ${nomE(e)}`, ok: 'Affecter', intro: html`<p>${p.nom}, du ${court(p.debut)} au ${court(p.fin)}</p>`,
    champs: [
      { n: 'choix', l: 'Place disponible', t: 'liste', vide: options.length ? 'Choisir une place' : 'Aucune place enregistrée pour cette période', o: options.map(poids), v: dansStructure ? '' : options[0] && `b${options[0].b.id}`, large: true, a: 'Les plus proches de l’élève en premier.' },
      { n: 'structure_id', l: 'Ou une de nos structures, trouvée par l’élève', t: 'liste', nombre: true, vide: '-', o: autres.map((s) => [s.id, `${s.nom}${s.ville ? `, ${s.ville}` : ''}`]), v: dansStructure, large: true },
      { n: 'public', l: 'Public suivi', t: 'liste', vide: 'Selon la structure', o: opt(PUBLICS) },
      { n: 'accord', l: 'La structure a déjà donné son accord pour cet élève', t: 'case' },
    ],
    async valider(o, force) {
      const b = o.structure_id ? null : I.berceaux.get(Number(o.choix.slice(1)));
      if (!b && !o.structure_id) { avis('Choisissez une place ou une structure', { erreur: true }); return false; }
      const s = I.structures.get(b?.structure_id || o.structure_id);
      const a = await poster('affectations', { eleve_id: e.id, periode_id: p.id, structure_id: s.id, berceau_id: b?.id, service: b?.service, public: o.public || s.publics[0], force });
      if (o.accord) await poster('jalons', { affectation_id: a.id, etape: 'accord', fait: true });
      await charger();
      avis(`${nomE(e)} est affecté(e) à ${s.nom}`);
    },
  });
}

/* ---------- Stage ---------- */
function ficheStage(a) {
  const e = I.eleves.get(a.eleve_id), s = I.structures.get(a.structure_id), p = I.periodes.get(a.periode_id), c = I.classes.get(e.classe_id), b = I.bilans.get(a.id), n = jAbsence(a);
  const suivis = [...(I.suivis.get(a.id) || [])].sort((x, y) => (y.fait_le || y.prevu_le).localeCompare(x.fait_le || x.prevu_le));
  return html`<header><p class="sur">${p.nom}, du ${court(p.debut)} au ${court(p.fin)}</p><h2><button class="lien" data-a="fiche" data-type="eleve" data-id="${e.id}">${nomE(e)}</button></h2>
      <p>${c?.nom} à <button class="lien" data-a="fiche" data-type="structure" data-id="${s.id}">${s.nom}</button> ${etiquette(etatStage(a))}</p></header>
    ${a.rappel_tuteur && html`<p class="bandeau alerte">Le tuteur demande : ${a.rappel_tuteur} <button data-a="rappel-fait" data-id="${a.id}">C'est fait</button></p>`}
    <div class="boutons gros">${a.tuteur_tel ? html`<a class="bouton fort" href="tel:${a.tuteur_tel.replace(/\s/g, '')}">Appeler le tuteur</a>` : s.tel ? html`<a class="bouton fort" href="tel:${s.tel.replace(/\s/g, '')}">Appeler la structure</a>` : ''}<a class="bouton" href="${itineraire(s)}" target="_blank" rel="noopener">Itinéraire</a></div>
    <div class="boutons"><button class="fort" data-a="suivi" data-id="${a.id}">Noter un appel ou une visite</button><button data-a="prevoir" data-id="${a.id}">Prévoir une visite</button><button data-a="absence" data-id="${a.id}">Absence</button><button data-a="mail-tuteur" data-id="${a.id}">Écrire au tuteur</button><button data-a="lien-tuteur" data-id="${a.id}" title="Un lien sans mot de passe : le tuteur y confirme l'arrivée, signale une absence et remplit le bilan">Lien pour le tuteur</button><button data-a="imprimer" data-id="${a.id}">Documents</button><button data-a="editer-stage" data-id="${a.id}">Modifier</button></div>
    <section><h3>Étapes</h3><ul class="etapes">${opt(ETAPES).map(([k, l]) => { const j = jalon(a, k); return html`<li><label><input type="checkbox" data-c="jalon" data-id="${a.id}" data-etape="${k}" ${j ? html`checked` : ''}> ${l}</label>${j && html`<small>${courtU(j.user_id)}, ${quand(j.le)}</small>`}</li>`; })}</ul></section>
    <dl class="infos"><dt>Enseignant référent</dt><dd>${nomU(a.referent_id) || html`<b class="manquant">à désigner</b>`}</dd><dt>Service</dt><dd>${a.service || '-'}</dd><dt>Tuteur</dt><dd>${[a.tuteur_nom, a.tuteur_fonction].filter(Boolean).join(', ') || '-'}<br>${telLien(a.tuteur_tel)} ${a.tuteur_email}</dd><dt>Téléphone</dt><dd>${telLien(s.tel) || '-'}</dd><dt>Adresse</dt><dd>${adresse(s)}</dd><dt>Horaires</dt><dd>${a.horaires || '-'}</dd><dt>Public</dt><dd>${PUBLICS[a.public] || html`<b class="manquant">à préciser</b>`}</dd><dt>Arrivée</dt><dd>${a.arrive_le ? `confirmée par le tuteur le ${court(a.arrive_le)}` : 'non confirmée'}</dd>${a.notes && html`<dt>Notes</dt><dd class="multi">${a.notes}</dd>`}</dl>
    <section><h3>Suivi</h3>${suivis.length ? html`<ul class="lignes">${suivis.map((x) => html`<li><span><b>${TYPES_SUIVI[x.type]}</b> ${x.fait_le ? `le ${court(x.fait_le)}` : `${prevuLe(x)} le ${court(x.prevu_le)}`}, ${courtU(x.user_id)}${x.note && html`<br>${x.note}`}</span><button data-a="editer-suivi" data-id="${x.id}">${x.fait_le ? 'Modifier' : 'Compléter'}</button></li>`)}</ul>` : html`<p class="doux">Aucun appel ni visite pour le moment.</p>`}</section>
    <section><h3>Absences et allocation</h3><p>${n ? `${pl(n, 'jour')} d'absence, ` : 'Aucune absence, '}${pl(presence(a), 'jour')} de présence${a.jours_effectues != null ? ' (relevés sur l’attestation)' : html` sur la période <small class="doux">(du lundi au vendredi, jours fériés retirés)</small>`}</p>
      ${phase(p) === 'apres' && html`<p class="${jalon(a, 'attestation') ? 'doux' : 'manquant'}">${jalon(a, 'attestation') ? 'Attestation reçue : les jours peuvent être saisis pour l’allocation.' : `Attestation à récupérer avant le ${court(limiteAllocation(p))} pour l’allocation.`} <button class="lien" data-a="editer-stage" data-id="${a.id}">Jours effectués</button></p>`}<ul class="lignes">${(I.absences.get(a.id) || []).map((x) => html`<li><span>${court(x.debut)}, ${pl(x.jours, 'jour')}${x.source === 'tuteur' && ' (signalée par le tuteur)'}${x.justifiee ? ', justifiée' : ''}</span><button data-a="editer-absence" data-id="${x.id}">Modifier</button></li>`)}</ul></section>
    ${b && html`<section><h3>Bilan du tuteur</h3><dl class="infos">${opt(CRITERES).map(([k, l]) => html`<dt>${l}</dt><dd>${NOTES[b.notes[k]] || '-'}</dd>`)}</dl>${b.commentaire && html`<p class="message">${b.commentaire}</p>`}</section>`}`;
}
export function editerStage(a) {
  const e = I.eleves.get(a.eleve_id), s = I.structures.get(a.structure_id);
  const d = formulaire({
    titre: `Stage ${de(nomE(e))}`, large: true,
    champs: [
      { n: 'referent_id', l: 'Enseignant référent', t: 'liste', nombre: true, vide: 'À désigner', o: optProfs(), v: a.referent_id }, { n: 'public', l: 'Public suivi', t: 'liste', vide: 'À préciser', o: opt(PUBLICS), v: a.public, a: 'Compte dans les semaines obligatoires' },
      { n: 'service', l: 'Service', v: a.service }, { n: 'horaires', l: 'Horaires', v: a.horaires, p: 'Lun-ven 8 h-12 h, 13 h-16 h' }, { n: 'tuteur_nom', l: 'Tuteur ou tutrice', v: a.tuteur_nom }, { n: 'tuteur_fonction', l: 'Fonction', v: a.tuteur_fonction },
      { n: 'tuteur_tel', l: 'Téléphone du tuteur', t: 'tel', v: a.tuteur_tel }, { n: 'tuteur_email', l: 'E-mail du tuteur', t: 'email', v: a.tuteur_email },
      { n: 'jours_effectues', l: 'Jours effectués, d’après l’attestation', t: 'number', min: 0, v: a.jours_effectues, a: `Vide : calculé (${pl(Math.max(0, joursOuvres(I.periodes.get(a.periode_id).debut, I.periodes.get(a.periode_id).fin) - jAbsence(a)), 'jour')})` },
      { n: 'notes', l: "Notes de l'équipe", t: 'zone', v: a.notes },
    ],
    async valider(o, force) { await poster(`affectations/${a.id}`, { ...o, rev: a.rev, force }); await charger(); },
  });
  boutonSupprimer(d, 'affectations', a.id, `Stage ${de(nomE(e))} à ${s.nom}`);
}
// `mode` : « noter » ce qui est fait (aujourd'hui par défaut), « prevoir » une visite ou un appel, « visite » pour noter une visite.
export function editerSuivi(a, x, mode = 'noter') {
  const J = aujourdhui(), p = I.periodes.get(a.periode_id), nom = de(nomE(I.eleves.get(a.eleve_id)));
  const prevoir = !x && mode === 'prevoir';
  const champs = [{ n: 'type', l: 'Type', t: 'boutons', o: opt(TYPES_SUIVI), v: x?.type || (mode === 'noter' ? 'appel' : 'visite'), requis: true }];
  if (x) champs.push({ n: 'fait_le', l: 'Fait le', t: 'date', v: x.fait_le || J, a: x.fait_le ? '' : 'Videz si ce n’est pas encore fait' }, { n: 'prevu_le', l: 'Prévu le', t: 'date', v: x.prevu_le });
  else if (prevoir) champs.push({ n: 'prevu_le', l: 'Le', t: 'date', requis: true, min: J, v: J < p.debut ? plusJours(p.debut, 7) : plusJours(J, 3) });
  else champs.push({ n: 'fait_le', l: 'Fait le', t: 'date', requis: true, v: J });
  champs.push({ n: 'user_id', l: 'Par', t: 'liste', nombre: true, o: optProfs(), v: x?.user_id || E.moi.id }, { n: 'note', l: prevoir ? 'Note' : 'Compte rendu', t: 'zone', v: x?.note });
  const d = formulaire({
    titre: x ? 'Compléter le suivi' : prevoir ? `Prévoir le suivi ${nom}` : `Suivi ${nom}`, ok: prevoir ? 'Prévoir' : 'Enregistrer',
    intro: prevoir && html`<p class="doux">La date apparaît dans « Mes visites » et dans l'agenda exporté.</p>`,
    champs,
    async valider(o, force) {
      if (!o.fait_le && !o.prevu_le) { avis('Indiquez une date', { erreur: true }); return false; }
      await poster(x ? `suivis/${x.id}` : 'suivis', { ...o, affectation_id: a.id, rev: x?.rev, force }); await charger();
    },
  });
  if (x) boutonSupprimer(d, 'suivis', x.id, 'Suivi');
}
export function editerAbsence(a, x) {
  const p = I.periodes.get(a.periode_id), J = aujourdhui();
  const d = formulaire({
    titre: `Absence ${de(nomE(I.eleves.get(a.eleve_id)))}`, intro: html`<p class="doux">Ne notez pas le motif médical.</p>`,
    champs: [{ n: 'debut', l: 'Premier jour', t: 'date', requis: true, min: p.debut, max: p.fin, v: x?.debut || (J >= p.debut && J <= p.fin ? J : p.debut) }, { n: 'jours', l: 'Nombre de jours', t: 'number', min: 0.5, v: x?.jours || 1, requis: true }, { n: 'justifiee', l: 'Justifiée', t: 'case', v: x?.justifiee }],
    async valider(o, force) { await poster(x ? `absences/${x.id}` : 'absences', { ...o, affectation_id: a.id, rev: x?.rev, force }); await charger(); },
    apres: (f) => { f.jours.step = 0.5; },
  });
  if (x) boutonSupprimer(d, 'absences', x.id, 'Absence');
}

/* ---------- Tâches ---------- */
export function editerTache(t) {
  const d = formulaire({
    titre: t ? 'Modifier la tâche' : 'Nouvelle tâche',
    champs: [{ n: 'titre', l: 'À faire', requis: true, v: t?.titre, large: true }, { n: 'pour_id', l: 'Pour', t: 'liste', nombre: true, vide: "Toute l'équipe", o: optProfs(), v: t ? t.pour_id : E.moi.id }, { n: 'echeance', l: 'Avant le', t: 'date', v: t?.echeance }],
    async valider(o, force) { await poster(t ? `taches/${t.id}` : 'taches', { ...o, rev: t?.rev, force }); await charger(); },
  });
  if (t) boutonSupprimer(d, 'taches', t.id, 'Tâche');
}

/* ---------- Démarche signalée par un élève ---------- */
export function traiterDemarche(d) {
  const e = I.eleves.get(d.eleve_id), p = I.periodes.get(d.periode_id) || periode();
  const connue = E.structures.find((s) => s.nom.toLowerCase() === d.structure_libre.toLowerCase());
  const finir = async (s) => { await poster(`demarches/${d.id}/traiter`); await charger(); if (p && !stage(e.id, p.id)) affecter(e, p, s.id); };
  formulaire({
    titre: `${nomE(e)} a trouvé une structure`, ok: connue ? 'Affecter' : 'Créer la structure', intro: html`<p><b>${d.structure_libre}</b>${d.note && html`<br>${d.note}`}</p><p>Vérifiez l'accord par téléphone, puis affectez l'élève.</p>`,
    async valider() { if (connue) await finir(connue); else editerStructure(null, { nom: d.structure_libre, notes: d.note, apres: finir }); },
    apres(f) {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = 'Déjà traité';
      b.onclick = () => essayer(async () => { await poster(`demarches/${d.id}/traiter`); await charger(); f.closest('dialog').remove(); });
      f.querySelector('footer').prepend(b);
    },
  });
}
export { confirmer };
