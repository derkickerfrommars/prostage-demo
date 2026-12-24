import { html, api, poster, essayer, avis, formulaire, pl, km, court, duree } from '../lib.js';
import { E, I, ui, periode, elevesDe, stage, nomE, nomClasse, etatStage, bilanEleve, charger, nomU, actifs, triClasse } from '../etat.js';
import { PUBLICS, TYPES, distance } from '../regles.js';
import { avatar } from '../icones.js';
import { puce, etiquette } from '../fiches.js';

export const sel = { eleve: null };
// Temps en transports de l'élève choisi vers les places, depuis sa commune (Île-de-France).
let tcEleve = { cle: '', temps: new Map() };
export async function apresAffecter(rendre) {
  const e = I.eleves.get(sel.eleve), l = [...new Set((I.berPeriode.get(periode()?.id) || []).map((b) => I.structures.get(b.structure_id)).filter((s) => s?.lat != null))];
  const cle = e?.lat != null ? `${e.id}|${e.lat}|${l.map((s) => s.id)}` : '';
  if (cle === tcEleve.cle) return;
  tcEleve = { cle, temps: new Map() };
  if (!cle || !l.length) return;
  const r = await poster('transports', { de: { lat: e.lat, lon: e.lon }, vers: l.map((s) => ({ lat: s.lat, lon: s.lon })) }).catch(() => null);
  if (!r || tcEleve.cle !== cle) return;
  tcEleve.temps = new Map(l.map((s, i) => [s.id, r.trajets[i]?.minutes]));
  rendre();
}

export function affecterVue() {
  const p = periode();
  if (!p) return html`<h1>Affecter les élèves</h1><p class="vide">Créez d'abord une période de stage dans <a href="#reglages">Réglages</a>.</p>`;
  const eleves = elevesDe(p), sans = eleves.filter((e) => !stage(e.id, p.id)), cl = ui.filtres.aclasse, classes = p.classes.map((c) => I.classes.get(c)).filter(Boolean).sort(triClasse), liste = classes.some((c) => String(c.id) === cl) ? sans.filter((x) => String(x.classe_id) === cl) : sans, e = sans.find((x) => x.id === sel.eleve), q = (ui.filtres.aq || '').toLowerCase();
  if (!e) sel.eleve = null;
  const passe = new Set(e ? (I.affEleve.get(e.id) || []).map((a) => a.structure_id) : []), filiere = e && I.classes.get(e.classe_id)?.filiere;
  const bers = (I.berPeriode.get(p.id) || []).map((b) => ({ b, s: I.structures.get(b.structure_id), occ: I.affBerceau.get(b.id) || [] })).filter((x) => x.s && (!q || `${x.s.nom} ${x.s.ville}`.toLowerCase().includes(q)))
    .map((x) => ({ ...x, d: distance(e || E.lycee, x.s), tc: e && tcEleve.cle.startsWith(`${e.id}|`) ? tcEleve.temps.get(x.s.id) : undefined, ok: !e || ((x.b.filieres.length ? x.b.filieres.includes(filiere) : TYPES[x.s.type].filieres.includes(filiere)) && x.occ.length < x.b.places) })).sort((a, b) => b.ok - a.ok || (a.tc ?? 999) - (b.tc ?? 999) || (a.d ?? 999) - (b.d ?? 999));
  const libres = bers.reduce((n, x) => n + Math.max(0, x.b.places - x.occ.length), 0);
  const hors = (I.affPeriode.get(p.id) || []).filter((a) => !a.berceau_id && I.eleves.get(a.eleve_id));
  const fiche = (a, retirer) => { const el = I.eleves.get(a.eleve_id); return html`<div class="fiche-t ${etatStage(a)}"><button data-a="fiche" data-type="affectation" data-id="${a.id}">${avatar(el)}<span><b>${nomE(el)}</b><small>${nomClasse(el)}</small></span></button>${retirer}</div>`; };
  const oter = (a) => html`<button class="oter" data-a="retirer" data-id="${a.id}" aria-label="Retirer ${nomE(I.eleves.get(a.eleve_id))}">×</button>`;
  return html`<div class="tete"><div><h1>Affecter les élèves</h1><p>${p.nom} : ${pl(sans.length, 'élève')} sans stage, ${pl(libres, 'place libre', 'places libres')}.</p></div><div class="boutons"><button class="fort" data-a="proposer" ${sans.length && libres ? '' : html`disabled`}>Proposer une répartition</button><button data-a="referents">Répartir les enseignants référents</button></div></div>
  <div class="planning"><section class="attente-t" data-depot="retirer"><div class="tete"><h2>Sans stage <small>${sans.length}</small></h2>${classes.length > 1 && html`<select id="af-classe" class="mini" data-c="filtre" data-n="aclasse" aria-label="Classe"><option value="">Toutes</option>${classes.map((c) => html`<option value="${c.id}" ${String(c.id) === cl ? html`selected` : ''}>${c.nom}</option>`)}</select>`}</div><div id="liste-sans" data-defile>${liste.map((x) => { const b = bilanEleve(x), m = b.exigences.filter((y) => y.reste); return html`<div class="fiche-t sans" draggable="true" data-eleve="${x.id}"><button data-a="choisir-eleve" data-id="${x.id}" aria-pressed="${sel.eleve === x.id}">${avatar(x)}<span><b>${nomE(x)}</b><small>${nomClasse(x)}${x.ville && `, ${x.ville}`}${x.rayon && ` (${x.rayon} km max)`}</small>${x.voeux.length > 0 && html`<small>Souhaite : ${x.voeux.map((v) => PUBLICS[v].toLowerCase()).join(', ')}</small>`}${m.length > 0 && html`<small>Encore à faire : ${m.map((y) => `${y.nom.toLowerCase()} ${y.reste} sem.`).join(', ')}</small>`}</span></button></div>`; })}${!sans.length && html`<p class="vide">${eleves.length ? 'Tous les élèves ont un stage.' : 'Aucun élève dans les classes de cette période.'}</p>`}</div></section>
    <section class="tableau"><div class="tete"><h2>${e ? `Où placer ${nomE(e)} ?` : 'Places de stage'}</h2><input id="af-q" type="search" data-i="filtre" data-n="aq" value="${ui.filtres.aq || ''}" placeholder="Structure ou commune" aria-label="Rechercher une structure"></div>
      ${e ? html`<p class="bandeau">Cliquez sur une place libre. Les plus proches de son domicile sont en premier. <button data-a="affecter-eleve" data-id="${e.id}" data-periode="${p.id}">Choisir une autre structure</button> <button data-a="choisir-eleve" data-id="${e.id}">Annuler</button></p>` : html`<p class="doux">Cliquez sur un élève puis sur une place, ou glissez-le.</p>`}
      ${!bers.length && html`<p class="vide">${q ? 'Aucune structure à ce nom.' : html`Aucune place pour cette période. Les places apparaissent ici quand un collègue note un accord. <a href="#structures">Voir les structures à contacter</a>`}</p>`}
      <div class="rangees">${bers.map(({ b, s, occ, d, ok, tc }) => html`<div class="rangee ${ok ? '' : 'non'}"><div><button class="lien" data-a="fiche" data-type="structure" data-id="${s.id}">${s.nom}</button><small>${TYPES[s.type].nom}${b.service && `, ${b.service}`}</small><small>${s.ville}${tc ? html`, <b>${duree(tc)}</b> en transports` : ''}${d != null && `, ${km(d)}${e ? '' : ' du lycée'}`} ${b.filieres.map(puce)}${passe.has(s.id) ? html` <b class="manquant">déjà venu(e)</b>` : ''}</small></div><div class="emplacements">${occ.map((a) => fiche(a, oter(a)))}${Array.from({ length: Math.max(0, b.places - occ.length) }, () => html`<button class="libre" data-depot="${b.id}" data-a="placer" data-id="${b.id}" ${e && ok ? '' : html`aria-disabled="true"`}>Place libre</button>`)}</div></div>`)}
      ${hors.length > 0 && !q && html`<div class="rangee"><div><b>Trouvés par les élèves</b><small>Hors places enregistrées</small></div><div class="emplacements">${hors.map((a) => html`<div>${fiche(a, oter(a))}<small class="doux">${I.structures.get(a.structure_id)?.nom}</small></div>`)}</div></div>`}</div></section></div>`;
}

export async function placer(eleveId, berceauId) {
  const b = I.berceaux.get(berceauId), s = I.structures.get(b.structure_id), e = I.eleves.get(eleveId), p = periode();
  const r = await essayer(() => poster('affectations', { eleve_id: e.id, periode_id: p.id, structure_id: s.id, berceau_id: b.id, service: b.service, public: s.publics[0] }));
  sel.eleve = null;
  await essayer(charger);
  if (r) avis(`${nomE(e)} est affecté(e) à ${s.nom}`);
}

function valider(titre, intro, lignes, rendu, versLigne, [un, plusieurs]) {
  formulaire({
    titre, large: true, ok: 'Valider la sélection',
    intro: html`${intro}<ul class="propositions">${lignes.map((l, i) => html`<li><label><input type="checkbox" name="ligne" value="${i}" checked> <span>${rendu(l, i)}<small>${l.raisons.join(', ')}</small>${l.alertes.length > 0 && html`<small class="manquant">${l.alertes.join(', ')}</small>`}</span></label></li>`)}</ul>`,
    async valider() {
      const d = document.querySelector('dialog.saisie[open]');
      const choix = [...d.querySelectorAll('[name=ligne]:checked')].map((x) => versLigne(lignes[x.value], x.closest('li')));
      if (!choix.length) return;
      const r = await poster('propositions/valider', { lignes: choix });
      await charger();
      avis(`${pl(r.faites, un, plusieurs)}${r.refus.length ? `. Refusé : ${r.refus.join(' ; ')}` : ''}`, { erreur: r.refus.length > 0 });
    },
  });
}
export async function proposer() {
  const p = periode(), r = await essayer(() => api('GET', `propositions/affectations?periode=${p.id}`));
  if (!r) return;
  if (!r.propositions.length) { avis('Aucune place libre ne convient aux élèves restants', { erreur: true }); return; }
  for (const l of r.propositions) if (E.demarches.some((d) => d.eleve_id === l.eleve_id && !d.traitee)) l.alertes.push('cet élève dit avoir trouvé un stage, à vérifier avant');
  valider('Répartition proposée', html`<p>Elle limite les trajets, évite de renvoyer un élève au même endroit, complète les publics obligatoires et suit les vœux. Décochez ce qui ne convient pas.</p>${r.sans.length > 0 && html`<p class="bandeau">Pas assez de places pour ${r.sans.map((i) => nomE(I.eleves.get(i))).join(', ')}.</p>`}`, r.propositions,
    (l) => html`<b>${nomE(I.eleves.get(l.eleve_id))}</b> à <b>${I.structures.get(l.structure_id).nom}</b>${I.berceaux.get(l.berceau_id)?.service && ` (${I.berceaux.get(l.berceau_id).service})`}`,
    (l) => ({ eleve_id: l.eleve_id, periode_id: p.id, structure_id: l.structure_id, berceau_id: l.berceau_id, public: l.public, service: I.berceaux.get(l.berceau_id)?.service }), ['affectation enregistrée', 'affectations enregistrées']);
}
export async function referents() {
  const p = periode(), l = await essayer(() => api('GET', `propositions/referents?periode=${p.id}`));
  if (!l) return;
  if (!l.length) { avis('Tous les stages ont déjà un enseignant référent'); return; }
  valider('Enseignants référents', html`<p>Une même structure revient à un seul enseignant, et les visites proches sont regroupées. Le maximum de suivis se règle dans son profil.</p>`, l,
    (x) => { const a = I.affectations.get(x.affectation_id); return html`<b>${nomE(I.eleves.get(a.eleve_id))}</b>, ${I.structures.get(a.structure_id).nom} : <select class="mini" aria-label="Référent">${actifs().map((u) => html`<option value="${u.id}" ${u.id === x.referent_id ? html`selected` : ''}>${nomU(u.id)}</option>`)}</select>`; },
    (x, li) => ({ affectation_id: x.affectation_id, referent_id: Number(li.querySelector('select').value) }), ['référent enregistré', 'référents enregistrés']);
}
