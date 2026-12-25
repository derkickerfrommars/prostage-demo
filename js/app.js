import { html, de, api, poster, essayer, avis, formulaire, confirmer, copier, remplacer, lireCsv, sansAccent, pl } from './lib.js';
import { E, I, ui, charger, ecrireLocal, periode, elevesDe, stage, relanceDue, nomE, nomU, actifs, variables, lienPortail, lienSite, triClasse } from './etat.js';
import * as F from './fiches.js';
import { FILIERES, NIVEAUX, PUBLICS, TYPES, VARIABLES, MODELES_DEFAUT } from './regles.js';
import { accueil } from './vues/accueil.js';
import { trouver, apresTrouver, actionsTrouver, changementsTrouver, saisiesTrouver, envoisTrouver, chercherPour } from './vues/trouver.js';
import { trajets, apresTrajets, actionsTrajets, changementsTrajets, saisiesTrajets, envoisTrajets } from './vues/trajets.js';
import { structures, filtrees, choisies } from './vues/structures.js';
import { affecterVue, placer, proposer, referents, sel, apresAffecter } from './vues/affecter.js';
import { suivre, stagesFiltres } from './vues/suivre.js';
import { visites } from './vues/visites.js';
import { eleves } from './vues/eleves.js';
import { equipe } from './vues/equipe.js';
import { reglages } from './vues/reglages.js';
import { icone, avatar } from './icones.js';
import { ouvrirDidacticiel, masquerInvitation } from './didacticiel.js';
import { choisirTheme } from './theme.js';
import { imprimer, exporterStages, exporterVisites, exporterAllocation } from './documents.js';

const VUES = { accueil: ['Accueil', accueil], trouver: ['Trouver', trouver], trajets: ['Temps de trajet', trajets], structures: ['Nos structures', structures], affecter: ['Affecter', affecterVue], suivre: ['Suivre', suivre], visites: ['Mes visites', visites], eleves: ['Élèves', eleves], equipe: ['Équipe', equipe], reglages: ['Réglages', reglages] };
// Sur téléphone : les quatre rubriques du quotidien, le reste dans « Menu ».
const PRINCIPALES = ['accueil', 'trouver', 'visites', 'suivre'], SUITES = ['affecter', 'equipe'];
const AVEC_PERIODE = ['accueil', 'trouver', 'structures', 'affecter', 'suivre', 'eleves', 'equipe'];
const app = document.querySelector('#app');
const vue = () => (Object.hasOwn(VUES, location.hash.slice(1)) ? location.hash.slice(1) : 'accueil');
let precedente = null;

function rendre() {
  if (!E) return;
  const v = vue();
  if (!document.querySelector('#page')) {
    app.innerHTML = String(html`<a class="saut" href="#page">Aller au contenu</a><header class="haut"><a class="marque" href="#accueil"><img src="icone.svg" alt="" width="34" height="34"> Prostage</a><div id="choix-periode"></div><nav aria-label="Rubriques"></nav><a class="moi" href="#reglages" title="Mon compte">${avatar(E.moi)}<span>${E.moi.prenom} ${E.moi.nom}<small>${E.lycee.nom}</small></span></a><div id="menu" popover></div></header><p id="coupure" hidden>Connexion perdue. Les changements des collègues n'arrivent plus, nouvelle tentative en cours…</p><main id="page" tabindex="-1"></main>`);
  }
  const p = periode(), compte = { affecter: elevesDe(p).filter((e) => !stage(e.id, p.id)).length, structures: E.structures.filter(relanceDue).length };
  const TITRES = { affecter: 'élèves sans stage', structures: 'structures à relancer aujourd’hui' };
  const lien = ([k, [n]]) => html`<a href="#${k}" class="${PRINCIPALES.includes(k) ? '' : 'second'} ${SUITES.includes(k) ? 'suite' : ''}" ${k === v ? html`aria-current="page"` : ''}>${icone(k)}${n}${compte[k] > 0 && html`<span class="compte-nav" title="${compte[k]} ${TITRES[k]}" aria-label="${compte[k]} ${TITRES[k]}">${compte[k]}</span>`}</a>`;
  const aide = html`<button class="second aide-nav" data-a="didacticiel">${icone('aide')}Didacticiel</button>`;
  document.querySelector('.haut nav').innerHTML = String(html`${Object.entries(VUES).map(lien)}${aide}<button popovertarget="menu">${icone('menu')}Menu</button>`);
  document.querySelector('#menu').innerHTML = String(html`${Object.entries(VUES).map(lien)}${aide}`);
  remplacer(document.querySelector('#choix-periode'), AVEC_PERIODE.includes(v) && E.periodes.length ? html`<label for="periode">Période</label><select id="periode" data-c="periode">${E.periodes.map((p) => html`<option value="${p.id}" ${p.id === ui.periode ? html`selected` : ''}>${p.nom}</option>`)}</select>` : '');
  const page = document.querySelector('#page');
  page.className = `vue-${v}`;
  remplacer(page, VUES[v][1]());
  document.title = `${VUES[v][0]} - Prostage`;
  if (v === 'trouver') apresTrouver(() => { if (vue() === 'trouver') rendre(); });
  if (v === 'trajets') apresTrajets(() => { if (vue() === 'trajets') rendre(); });
  if (v === 'affecter') apresAffecter(() => { if (vue() === 'affecter') rendre(); });
  if (v !== precedente) { if (precedente) { scrollTo(0, 0); page.focus({ preventScroll: true }); } precedente = v; document.querySelector('#menu').hidePopover(); }
  F.rafraichir();
}
const recharger = async () => { await charger(); rendre(); };
const faire = async (f, message) => { const r = await essayer(f, message); await essayer(recharger); return r; };

/* ---------- Actions des boutons ---------- */
const st = (b) => I.structures.get(Number(b.dataset.id)), af = (b) => I.affectations.get(Number(b.dataset.id)), el = (b) => I.eleves.get(Number(b.dataset.id));
const lienInvitation = () => copier(lienSite(`rejoindre=${E.code}`), "Lien d'invitation copié. Envoyez-le à vos collègues.");

const ACTIONS = {
  fiche: (b) => F.ouvrir(b.dataset.type, b.dataset.id),
  'fiche-structure': (b) => F.ouvrir('structure', b.dataset.id),
  'fermer-fiche': F.fermer,
  numero: (b) => F.saisirNumero(b.dataset, recharger),
  'ouvrir-lien': (b) => {
    const [type, id] = b.dataset.lien.split(':');
    if (type === 'tache') F.editerTache(I_tache(id)); else if (type === 'demarche') F.traiterDemarche(E.demarches.find((d) => d.id === Number(id))); else F.ouvrir(type, id);
  },
  'accueil-tous': (b) => { ui.filtres.accueilTous = Boolean(b.dataset.v); rendre(); },
  'journal-tout': () => { ui.filtres.jquand = 'tout'; rendre(); },
  'annee-suivante': anneeSuivante,
  'filtre-v': (b) => { ui.filtres.vtous = b.dataset.v; rendre(); },
  'choisir-periode': (b) => { ui.periode = Number(b.dataset.id); ecrireLocal('periode', ui.periode); sel.eleve = null; rendre(); },
  prevoir: (b) => F.editerSuivi(af(b), null, 'prevoir'),
  'noter-visite': (b) => F.editerSuivi(af(b), null, 'visite'),
  'export-allocation': () => { const p = periode(); if (p) exporterAllocation(p, stagesFiltres()); },
  'chercher-pour': (b) => { const e = el(b); F.fermer(); location.hash = 'trouver'; chercherPour(e); },
  prendre: async (b) => {
    const s = st(b), envoi = (force) => poster('prises', { structures: [s.id], pour_id: E.moi.id, force });
    try { await envoi(); await recharger(); avis(`Vos collègues voient que vous vous occupez de ${s.nom}`); } catch (e) {
      if (e.detail === 'prise') confirmer('Déjà pris en charge', `${e.message}. Voulez-vous reprendre ce contact à votre nom ?`, 'Reprendre', async () => { await envoi(true); await recharger(); }, false);
      else avis(e.message, { erreur: true });
    }
  },
  liberer: (b) => faire(() => poster('prises', { structures: [st(b).id] })),
  confier: async () => {
    const ids = [...choisies], v = document.querySelector('#st-pour').value, us = actifs();
    const parts = v === 'tous' ? us.map((u, i) => [u.id, ids.filter((_, n) => n % us.length === i)]).filter((x) => x[1].length) : [[Number(v), ids]];
    const occupees = [];
    const ok = await faire(async () => { for (const [pour_id, liste] of parts) { const r = await poster('prises', { structures: liste, pour_id }); occupees.push(...r.occupees); } });
    if (ok) { choisies.clear(); rendre(); avis(occupees.length ? `Réparti, sauf ${occupees.join(', ')} : un collègue s'en occupe déjà` : 'Appels répartis. Chacun voit les siens sur son accueil.'); }
  },
  decocher: () => { choisies.clear(); rendre(); },
  plus: () => { ui.limite = (ui.limite || 100) + 200; rendre(); },
  demarche: (b) => F.noterDemarche(st(b)), 'noter-lieu': (b) => F.noterDemarche({ nom: b.dataset.nom, ref: b.dataset.ref, tel: b.dataset.tel || null }), trajet: (b) => F.trajet(st(b)), 'mail-structure': (b) => F.mailStructure(st(b)), 'editer-structure': (b) => F.editerStructure(st(b)), 'nouvelle-structure': () => F.editerStructure(null),
  'ajouter-places': (b) => F.editerPlaces(null, Number(b.dataset.id)), 'editer-places': (b) => F.editerPlaces(I.berceaux.get(Number(b.dataset.id))),
  eleve: () => F.editerEleve(null), 'editer-eleve': (b) => F.editerEleve(el(b)),
  'lien-eleve': (b) => copier(lienPortail(el(b).jeton), "Lien copié. Il est personnel : envoyez-le seulement à cet élève."),
  'liens-classe': (b) => copier(E.eleves.filter((e) => e.classe_id === Number(b.dataset.id) && !e.archive).map((e) => `${nomE(e)}\t${e.email || ''}\t${lienPortail(e.jeton)}`).join('\n'), 'Liens copiés, à coller dans un tableur ou un publipostage'),
  'affecter-eleve': (b) => F.affecter(el(b), I.periodes.get(Number(b.dataset.periode))),
  'choisir-eleve': (b) => { const id = Number(b.dataset.id); sel.eleve = sel.eleve === id ? null : id; rendre(); if (sel.eleve && innerWidth < 800) document.querySelector('.tableau').scrollIntoView(); },
  placer: async (b) => { if (!sel.eleve) { avis("Choisissez d'abord un élève dans la liste « Sans stage »"); return; } if (b.ariaDisabled === 'true') return; await placer(sel.eleve, Number(b.dataset.id)); rendre(); },
  retirer: async (b) => { const a = af(b); await F.supprimer('affectations', a.id, `Stage ${de(nomE(I.eleves.get(a.eleve_id)))}`); rendre(); },
  proposer, referents,
  jalon: (b) => faire(() => poster('jalons', { affectation_id: Number(b.dataset.id), etape: b.dataset.etape, fait: b.ariaPressed !== 'true' })),
  suivi: (b) => F.editerSuivi(af(b)), 'editer-suivi': (b) => { const x = E.suivis.find((y) => y.id === Number(b.dataset.id)); F.editerSuivi(I.affectations.get(x.affectation_id), x); },
  absence: (b) => F.editerAbsence(af(b)), 'editer-absence': (b) => { const x = E.absences.find((y) => y.id === Number(b.dataset.id)); F.editerAbsence(I.affectations.get(x.affectation_id), x); },
  'editer-stage': (b) => F.editerStage(af(b)),
  'rappel-fait': (b) => faire(() => poster(`affectations/${b.dataset.id}`, { rappel_tuteur: null }), 'Demande traitée'),
  'lien-tuteur': (b) => copier(lienPortail(af(b).jeton), 'Lien copié : envoyez-le au tuteur par e-mail. Il y confirme l’arrivée, signale une absence et remplit le bilan, sans mot de passe.'),
  'mail-tuteur': (b) => {
    const a = af(b), p = I.periodes.get(a.periode_id), s = I.structures.get(a.structure_id);
    F.ecrire(p.fin < E.jour ? 'merci' : 'confirmation', variables({ structure: s, affectation: a, periode: p }), { vers: a.tuteur_email || s.email, titre: 'Écrire au tuteur', apres: () => poster('suivis', { affectation_id: a.id, type: 'mail', fait_le: E.jour, user_id: E.moi.id }) });
  },
  imprimer: (b) => imprimer([af(b)]), 'imprimer-tous': () => imprimer(stagesFiltres()), export: () => exporterStages(periode(), stagesFiltres()), agenda: exporterVisites,
  tache: (b) => F.editerTache(b.dataset.id && I_tache(b.dataset.id)),
  retablir: (b) => faire(() => poster(`${b.dataset.table}/${b.dataset.id}/retablir`), 'Rétabli'),
  inviter: lienInvitation, 'import-eleves': () => importer('eleves'), 'import-structures': () => importer('structures'),
  classe: (b) => editerClasse(I.classes.get(Number(b.dataset.id))), periode: (b) => editerPeriode(I.periodes.get(Number(b.dataset.id))),
  lycee: () => {
    const l = E.lycee;
    formulaire({ titre: 'Lycée', champs: [{ n: 'nom', l: 'Nom', requis: true, v: l.nom, large: true }, { n: 'adresse', l: 'Adresse', v: l.adresse, large: true }, { n: 'cp', l: 'Code postal', v: l.cp, requis: true }, { n: 'ville', l: 'Commune', v: l.ville, requis: true }, { n: 'tel', l: 'Téléphone', t: 'tel', v: l.tel }, { n: 'email', l: 'E-mail', t: 'email', v: l.email }, { n: 'proviseur', l: "Chef d'établissement", v: l.proviseur, large: true }], async valider(o) { await poster('reglages', { lycee: o }); await recharger(); } });
  },
  regles: () => {
    const r = E.regles, champs = Object.entries(FILIERES).flatMap(([k, n]) => [{ t: 'titre', l: n }, { n: `${k}_total`, l: 'Semaines au total', t: 'number', min: 1, max: 40, v: r[k].total, requis: true, large: true }, ...[0, 1, 2].flatMap((i) => { const x = r[k].exigences[i]; return [{ n: `${k}_nom${i}`, l: `Exigence ${i + 1}`, v: x?.nom }, { n: `${k}_sem${i}`, l: 'Semaines minimum', t: 'number', min: 1, max: 40, v: x?.semaines }, { n: `${k}_pub${i}`, l: 'Publics qui comptent', t: 'cases', o: Object.entries(PUBLICS), v: x?.publics || [] }, { n: `${k}_niv${i}`, l: 'Seulement en', t: 'cases', o: Object.entries(NIVEAUX), v: x?.niveaux || [], a: 'Sans choix, les trois années comptent.' }]; })]);
    formulaire({ titre: 'Semaines obligatoires', large: true, champs, async valider(o) { await poster('reglages', { regles: Object.fromEntries(Object.keys(FILIERES).map((k) => [k, { total: o[`${k}_total`], exigences: [0, 1, 2].filter((i) => o[`${k}_nom${i}`]).map((i) => ({ nom: o[`${k}_nom${i}`], semaines: o[`${k}_sem${i}`], publics: o[`${k}_pub${i}`], niveaux: o[`${k}_niv${i}`] })) }])) }); await recharger(); } });
  },
  modele: (b) => {
    const cle = b.dataset.cle, m = E.modeles[cle];
    formulaire({
      titre: m.nom, large: true, intro: html`<p>Les mots entre doubles accolades sont remplacés automatiquement. Disponibles : <small>${VARIABLES.map((v) => `{{${v}}}`).join(' ')}</small></p>${cle === 'convention' && html`<p class="bandeau">Ce texte rassemble les renseignements utiles. La convention elle-même doit suivre le modèle voté par votre conseil d'administration : vous pouvez le coller ici.</p>`}`,
      champs: [{ n: 'objet', l: 'Titre ou objet', v: m.objet, large: true }, { n: 'texte', l: 'Texte', t: 'zone', lignes: 18, v: m.texte }], async valider(o) { await poster('reglages', { modele: { cle, ...o } }); await recharger(); },
      apres(f) { const x = document.createElement('button'); x.type = 'button'; x.textContent = "Remettre le texte d'origine"; x.onclick = () => { f.objet.value = MODELES_DEFAUT[cle].objet; f.texte.value = MODELES_DEFAUT[cle].texte; }; f.querySelector('footer').prepend(x); },
    });
  },
  'nouveau-code': () => confirmer("Changer le lien d'invitation", "L'ancien lien ne fonctionnera plus. Les comptes déjà créés ne changent pas.", 'Changer', async () => { await poster('reglages', { nouveau_code: true }); await recharger(); await lienInvitation(); }, false),
  compte: (b) => {
    const u = I.users.get(Number(b.dataset.id));
    formulaire({
      titre: nomU(u.id), champs: [{ n: 'role', l: 'Rôle', t: 'liste', o: [['prof', 'Enseignant'], ['admin', 'Administrateur']], v: u.role }, { n: 'actif', l: 'Compte actif', t: 'case', v: u.actif }], async valider(o) { await poster(`users/${u.id}`, o); await recharger(); },
      apres(f) { const x = document.createElement('button'); x.type = 'button'; x.textContent = 'Mot de passe oublié'; x.onclick = async () => { const r = await essayer(() => poster(`users/${u.id}`, { lien_mdp: true })); if (r) copier(lienSite(`mdp=${r.jeton}`), 'Lien copié, valable 48 heures'); }; f.querySelector('footer').prepend(x); },
    });
  },
  profil: () => formulaire({ titre: 'Mon compte', champs: [{ n: 'prenom', l: 'Prénom', v: E.moi.prenom, requis: true }, { n: 'nom', l: 'Nom', v: E.moi.nom, requis: true }, { n: 'quota', l: 'Nombre maximum d’élèves à suivre', t: 'number', min: 0, max: 99, v: E.moi.quota, large: true, a: 'Utilisé pour répartir les référents. Vide : pas de limite.' }, { t: 'titre', l: 'Changer de mot de passe' }, { n: 'ancien', l: 'Mot de passe actuel', t: 'password', auto: 'current-password' }, { n: 'mdp', l: 'Nouveau (10 caractères minimum)', t: 'password', auto: 'new-password' }], async valider(o) { await poster('profil', o); await recharger(); avis('Compte modifié'); } }),
  deconnexion: async () => { await essayer(() => poster('deconnexion')); location.hash = ''; location.reload(); },
  purge: async () => {
    const r = await essayer(() => poster('purge'));
    if (!r) return;
    if (!r.eleves) { avis('Aucun élève archivé ou supprimé'); return; }
    confirmer('Effacement définitif', `${pl(r.eleves, 'élève archivé ou supprimé', 'élèves archivés ou supprimés')} vont être effacés avec leurs stages, suivis et messages. Cette action ne peut pas être annulée. Les sauvegardes automatiques les contiennent encore pendant 14 jours d'utilisation.`, 'Effacer définitivement', async () => { await poster('purge', { confirmer: r.eleves }); await recharger(); avis('Données effacées'); });
  },
};
const I_tache = (id) => E.taches.find((t) => t.id === Number(id));

const CHANGEMENTS = {
  periode: (e) => { ui.periode = Number(e.value); ecrireLocal('periode', ui.periode); sel.eleve = null; rendre(); },
  filtre: (e) => { ui.filtres[e.dataset.n] = e.value; ui.limite = 0; rendre(); },
  cocher: (e) => { choisies[e.checked ? 'add' : 'delete'](Number(e.value)); rendre(); },
  'cocher-tout': (e) => { for (const { s } of filtrees()) choisies[e.checked ? 'add' : 'delete'](s.id); rendre(); },
  jalon: (e) => faire(() => poster('jalons', { affectation_id: Number(e.dataset.id), etape: e.dataset.etape, fait: e.checked })),
  referent: (e) => faire(() => poster(`affectations/${e.dataset.id}`, { referent_id: Number(e.value) || null })),
  tache: (e) => faire(() => poster(`taches/${e.dataset.id}/fait`, { fait: e.checked })),
};
const SAISIES = { filtre: (e) => { ui.filtres[e.dataset.n] = e.value; ui.limite = 0; rendre(); } };
const ENVOIS = { commenter: async (f) => { const texte = f.texte.value; if (!texte.trim()) return; const ok = await essayer(() => poster('commentaires', { entite: f.dataset.entite, entite_id: Number(f.dataset.id), texte })); if (ok) { f.texte.value = ''; await essayer(recharger); } } };
Object.assign(ACTIONS, actionsTrouver(rendre), actionsTrajets(rendre), {
  didacticiel: (b) => { document.querySelector('#menu').hidePopover?.(); ouvrirDidacticiel(b.dataset.v); },
  theme: (b) => { choisirTheme({ palette: b.dataset.v }); rendre(); },
  'theme-mode': (b) => { choisirTheme({ mode: b.dataset.v }); rendre(); },
  'didacticiel-masquer': () => { masquerInvitation(); document.querySelector('.invite-didac')?.remove(); },
});
// « …#didacticiel » ou « …#didacticiel=trouver » : un lien qui ouvre le didacticiel, à envoyer à un collègue.
function lienDidacticiel() {
  const [, id] = /^#didacticiel(?:=(\w+))?$/.exec(location.hash) || [];
  if (id === undefined && location.hash !== '#didacticiel') return false;
  history.replaceState(null, '', `${location.pathname}${location.search}#${precedente || 'accueil'}`);
  ouvrirDidacticiel(id);
  return true;
}
Object.assign(CHANGEMENTS, changementsTrouver(rendre), changementsTrajets(rendre));
Object.assign(SAISIES, saisiesTrouver(rendre), saisiesTrajets(rendre));
Object.assign(ENVOIS, envoisTrouver(rendre), envoisTrajets(rendre));

/* ---------- Classes, périodes, imports ---------- */
const avecSuppression = (d, table, l) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'supprimer'; b.textContent = 'Supprimer'; b.onclick = async () => { if (await F.supprimer(table, l.id, l.nom)) { d.remove(); rendre(); } }; d.querySelector('footer').prepend(b); };
function editerClasse(c) {
  const d = formulaire({ titre: c ? `Modifier ${c.nom}` : 'Nouvelle classe', champs: [{ n: 'nom', l: 'Nom', requis: true, v: c?.nom, p: '1ASSP' }, { n: 'filiere', l: 'Filière', t: 'liste', o: Object.entries(FILIERES), v: c?.filiere }, { n: 'niveau', l: 'Niveau', t: 'liste', o: [['2', 'Seconde'], ['1', 'Première'], ['T', 'Terminale']], v: c?.niveau }, { n: 'pp_id', l: 'Professeur principal', t: 'liste', nombre: true, vide: 'Non précisé', o: actifs().map((u) => [u.id, nomU(u.id)]), v: c?.pp_id }], async valider(o, force) { await poster(c ? `classes/${c.id}` : 'classes', { ...o, rev: c?.rev, force }); await recharger(); } });
  if (c) avecSuppression(d, 'classes', c);
}
// En septembre : chaque classe passe dans la suivante (même nom, niveau suivant), les terminales sont archivées.
function anneeSuivante() {
  const SUIV = { 2: '1', 1: 'T' }, sans = (c) => c.nom.replace(/^(2nde|2de|1re|1ère|Tle|2|1|T)\s*/i, '');
  const suivante = (c) => { const l = E.classes.filter((x) => x.filiere === c.filiere && x.niveau === SUIV[c.niveau]); return c.niveau === 'T' ? 0 : (l.find((x) => sans(x) === sans(c)) || l[0])?.id ?? 0; };
  const cl = [...E.classes].sort(triClasse);
  formulaire({
    titre: "Passer à l'année suivante", ok: 'Faire passer les élèves', large: true,
    intro: html`<p>Chaque élève change de classe. Vérifiez les correspondances : <b>cela ne s'annule pas d'un clic</b>. Importez ensuite les nouveaux élèves de seconde, puis créez les périodes de l'année.</p>`,
    champs: cl.map((c) => ({ n: `c${c.id}`, l: `${c.nom} (${pl(E.eleves.filter((e) => e.classe_id === c.id && !e.archive).length, 'élève')}) devient`, t: 'liste', o: [['0', 'Archivés (fin de formation)'], ...cl.filter((x) => x.id !== c.id).map((x) => [String(x.id), x.nom])], v: String(suivante(c)) })),
    async valider(o) {
      const r = await poster('annee-suivante', { classes: Object.fromEntries(cl.map((c) => [c.id, Number(o[`c${c.id}`])])) });
      await recharger();
      avis(`${pl(r.passes, 'élève a changé', 'élèves ont changé')} de classe, ${pl(r.archives, 'élève archivé', 'élèves archivés')}. Importez maintenant les nouvelles secondes.`);
    },
  });
}

function editerPeriode(p) {
  const d = formulaire({ titre: p ? `Modifier ${p.nom}` : 'Nouvelle période', champs: [{ n: 'nom', l: 'Nom', requis: true, v: p?.nom, p: 'PFMP 3 - première ASSP', large: true }, { n: 'debut', l: 'Premier jour', t: 'date', requis: true, v: p?.debut }, { n: 'fin', l: 'Dernier jour', t: 'date', requis: true, v: p?.fin }, { n: 'semaines', l: 'Nombre de semaines', t: 'number', min: 1, max: 20, v: p?.semaines, a: 'À remplir seulement si des vacances coupent la période' }, { n: 'classes', l: 'Classes concernées', t: 'cases', nombres: true, o: [...E.classes].sort(triClasse).map((c) => [c.id, c.nom]), v: p?.classes || [] },
    { n: 'certains', l: 'Seulement certains élèves de ces classes (par exemple les deux semaines de fin de terminale)', t: 'case', v: Boolean(p?.eleves?.length) },
    { n: 'eleves', l: 'Élèves concernés', t: 'cases', nombres: true, o: E.eleves.filter((e) => !e.archive).sort((a, b) => triClasse(I.classes.get(a.classe_id), I.classes.get(b.classe_id)) || a.nom.localeCompare(b.nom, 'fr')).map((e) => [e.id, `${nomE(e)} (${I.classes.get(e.classe_id)?.nom || ''})`]), v: p?.eleves || [] }],
    async valider({ certains, ...o }, force) { const n = await poster(p ? `periodes/${p.id}` : 'periodes', { ...o, eleves: certains ? o.eleves : [], rev: p?.rev, force }); ui.periode = n.id; await recharger(); },
    apres(f) {
      // Seuls les élèves des classes cochées sont proposés.
      const maj = () => {
        const cl = new Set([...f.querySelectorAll('[name=classes]:checked')].map((x) => Number(x.value))), bloc = f.querySelector('[name=eleves]')?.closest('fieldset');
        if (!bloc) return;
        bloc.hidden = !f.certains.checked;
        for (const x of bloc.querySelectorAll('[name=eleves]')) x.closest('label').hidden = !cl.has(I.eleves.get(Number(x.value))?.classe_id);
      };
      f.addEventListener('change', maj); maj();
    } });
  if (p) avecSuppression(d, 'periodes', p);
}

const COLONNES = {
  eleves: { nom: ['nom', 'nom de famille', 'nom eleve'], prenom: ['prenom', 'prenom eleve', 'prenom usuel'], classe: ['classe', 'division', 'code classe'], naissance: ['date de naissance', 'naissance', 'ne(e) le', 'ne le'], tel: ['telephone', 'tel', 'portable', 'mobile', 'tel portable'], email: ['email', 'e-mail', 'mail', 'courriel', 'adresse e-mail'], adresse: ['adresse', 'adresse 1', 'rue'], cp: ['code postal', 'cp'], ville: ['ville', 'commune'] },
  structures: { nom: ['nom', 'structure', 'entreprise', 'etablissement', 'raison sociale'], type: ['type', 'categorie'], adresse: ['adresse', 'rue'], cp: ['code postal', 'cp'], ville: ['ville', 'commune'], tel: ['telephone', 'tel'], email: ['email', 'e-mail', 'mail', 'courriel'], contact_nom: ['contact', 'responsable', 'tuteur', 'directeur', 'interlocuteur'], contact_fonction: ['fonction'], siret: ['siret'], notes: ['notes', 'remarques', 'observations', 'commentaire'] },
};
function lireTableau(table, texte) {
  const [entete, ...l] = lireCsv(texte);
  const titres = (entete || []).map((x) => sansAccent(x).trim());
  const cols = Object.fromEntries(Object.entries(COLONNES[table]).map(([c, noms]) => [c, titres.findIndex((t) => noms.includes(t))]));
  return {
    cols, entete, lignes: l.map((x) => {
      const o = Object.fromEntries(Object.entries(cols).filter(([, i]) => i >= 0).map(([c, i]) => [c, x[i] || '']));
      const m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(o.naissance || '');
      if (m) o.naissance = `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
      if (table === 'structures') { const t = sansAccent(o.type), nom = sansAccent(o.nom); o.type = Object.keys(TYPES).find((k) => t && (k === t || sansAccent(TYPES[k].nom) === t)) || (/ehpad|retraite/.test(t + nom) ? 'ehpad' : /creche|halte|multi.?accueil/.test(t + nom) ? 'creche' : /ecole|maternelle/.test(t + nom) ? 'ecole' : /hopital|clinique|hospitalier/.test(t + nom) ? 'hopital' : /loisir|periscolaire/.test(t + nom) ? 'acm' : /centre social|mjc/.test(t + nom) ? 'social' : 'autre'); }
      return o;
    }).filter((o) => o.nom),
  };
}
function importer(table) {
  const el = table === 'eleves', noms = el ? 'Nom, Prénom, Classe, Date de naissance, Téléphone, E-mail, Adresse, Code postal, Commune' : 'Nom, Type, Adresse, Code postal, Commune, Téléphone, E-mail, Contact, Notes';
  formulaire({
    titre: el ? 'Importer des élèves' : 'Importer des structures', large: true, ok: 'Importer',
    intro: html`<p>Copiez le tableau depuis votre tableur <b>avec sa ligne de titres</b>, puis collez-le ci-dessous. Titres reconnus : ${noms}.</p>${el && html`<p class="doux">Un élève déjà présent est mis à jour, pas dupliqué. Pratique à chaque rentrée.</p>`}<p><label for="f-csv">Ou choisissez un fichier CSV</label><input id="f-csv" type="file" accept=".csv,.txt,text/csv"></p>`,
    champs: [{ n: 'texte', l: 'Tableau', t: 'zone', lignes: 8, requis: true }, ...(el ? [{ n: 'classe_id', l: 'Classe, si le tableau ne la précise pas', t: 'liste', nombre: true, vide: '-', o: E.classes.map((c) => [c.id, c.nom]) }] : []), { t: 'info', l: '' }],
    async valider(o) {
      const { lignes, cols } = lireTableau(table, o.texte);
      if (cols.nom < 0 || (el && cols.prenom < 0)) { avis(`Je ne trouve pas la colonne « ${cols.nom < 0 ? 'Nom' : 'Prénom'} ». La première ligne doit contenir les titres.`, { erreur: true }); return false; }
      const r = await poster(`import/${table}`, { lignes, classe_id: o.classe_id });
      await recharger();
      const texte = `${pl(r.ajoutes, 'ajout')}${r.mis_a_jour ? `, ${pl(r.mis_a_jour, 'mise à jour', 'mises à jour')}` : ''}`;
      if (r.erreurs.length) formulaire({ titre: texte, ok: 'Fermer', intro: html`<p>${pl(r.erreurs.length, 'ligne ignorée', 'lignes ignorées')} :</p><ul>${r.erreurs.slice(0, 50).map((x) => html`<li>${x}</li>`)}</ul>`, valider() {} });
      else avis(texte);
    },
    apres(f) {
      const info = f.querySelector('.aide');
      const voir = () => { const { lignes, cols } = lireTableau(table, f.texte.value); info.textContent = f.texte.value.trim() ? `${pl(lignes.length, 'ligne lue', 'lignes lues')}. Colonnes reconnues : ${Object.entries(cols).filter(([, i]) => i >= 0).map(([c]) => ({ cp: 'code postal', tel: 'téléphone', contact_nom: 'contact', prenom: 'prénom' })[c] || c).join(', ') || 'aucune'}.` : ''; };
      f.texte.addEventListener('input', voir);
      f.querySelector('#f-csv').addEventListener('change', async (e) => {
        const b = await e.target.files[0]?.arrayBuffer();
        if (!b) return;
        // Les exports français sont souvent en Windows-1252.
        try { f.texte.value = new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { f.texte.value = new TextDecoder('windows-1252').decode(b); }
        voir();
      });
    },
  });
}

/* ---------- Écoute des événements ---------- */
const ecouter = (type, attribut, table) => document.addEventListener(type, (e) => { const b = e.target.closest?.(`[data-${attribut}]`); if (b && Object.hasOwn(table, b.dataset[attribut])) { if (type === 'submit') e.preventDefault(); table[b.dataset[attribut]](b, e); } });
ecouter('click', 'a', ACTIONS); ecouter('change', 'c', CHANGEMENTS); ecouter('input', 'i', SAISIES); ecouter('submit', 'f', ENVOIS);

let glisse = null;
document.addEventListener('dragstart', (e) => { const c = e.target.closest?.('[data-eleve]'); if (c) { glisse = Number(c.dataset.eleve); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', ''); } });
document.addEventListener('dragover', (e) => { const c = glisse && e.target.closest?.('.libre'); document.querySelector('.survol')?.classList.remove('survol'); if (c) { e.preventDefault(); c.classList.add('survol'); } });
document.addEventListener('drop', async (e) => { const c = glisse && e.target.closest?.('.libre'); if (c) { e.preventDefault(); await placer(glisse, Number(c.dataset.id)); rendre(); } });
document.addEventListener('dragend', () => { glisse = null; document.querySelector('.survol')?.classList.remove('survol'); });

/* ---------- Connexion ---------- */
const PORTES = {
  connexion: { titre: 'Connexion', ok: 'Se connecter', chemin: 'connexion', champs: [{ n: 'email', l: 'E-mail', t: 'email', auto: 'username', requis: true, large: true }, { n: 'mdp', l: 'Mot de passe', t: 'password', auto: 'current-password', requis: true, large: true, a: 'Oublié ? Un collègue administrateur peut vous envoyer un lien.' }, { n: 'rester', l: 'Rester connecté 30 jours (pas sur un ordinateur partagé)', t: 'case' }] },
  installer: { titre: 'Créer votre espace', ok: 'Créer', chemin: 'installer', champs: [{ n: 'lycee', l: 'Nom du lycée', requis: true, large: true }] },
  rejoindre: { titre: "Rejoindre l'équipe", ok: 'Créer mon compte', chemin: 'rejoindre', champs: [] },
  mdp: { titre: 'Nouveau mot de passe', ok: 'Enregistrer', chemin: 'nouveau-mdp', champs: [{ n: 'mdp', l: 'Mot de passe (10 caractères minimum)', t: 'password', auto: 'new-password', requis: true, large: true }] },
};
const IDENTITE = [{ n: 'prenom', l: 'Prénom', requis: true, auto: 'given-name' }, { n: 'nom', l: 'Nom', requis: true, auto: 'family-name' }, { n: 'email', l: 'E-mail', t: 'email', requis: true, auto: 'username', large: true }, { n: 'mdp', l: 'Mot de passe (10 caractères minimum)', t: 'password', requis: true, auto: 'new-password', large: true }];
function porte(nom, code, lycee) {
  const p = PORTES[nom], champs = ['installer', 'rejoindre'].includes(nom) ? [...p.champs, ...IDENTITE] : p.champs;
  app.innerHTML = String(html`<main class="porte"><div><p class="marque"><img src="icone.svg" alt="" width="44" height="44"> Prostage</p><div><p class="accroche">Un stage pour chaque élève.</p>${lycee && html`<p class="gros">${lycee}</p>`}</div>
    <svg class="ligne-metro" viewBox="0 0 640 190" aria-hidden="true"><path d="M-20 150H120L210 60H400L470 130H680" fill="none" stroke="#1c1326" stroke-width="15" stroke-linejoin="round"/><g fill="#fff" stroke="#1c1326" stroke-width="7"><circle cx="90" cy="150" r="15"/><circle cx="305" cy="60" r="15"/><circle cx="530" cy="130" r="15"/></g><g fill="#1c1326" font-size="25" font-weight="700" text-anchor="middle"><text x="90" y="112">Trouver</text><text x="305" y="23">Placer</text><text x="530" y="177">Suivre</text></g></svg></div><div id="formulaire-porte"></div></main>`);
  const d = formulaire({
    titre: p.titre, ok: p.ok, champs: nom === 'installer' && !code ? [{ n: 'code', l: "Code d'installation", requis: true, large: true, a: 'Affiché dans la fenêtre où le site a été démarré' }, ...champs] : champs,
    async valider(o) { await poster(p.chemin, { ...(nom === 'mdp' ? { jeton: code } : code ? { code } : {}), ...o }); history.replaceState(null, '', location.pathname); await demarrer(); },
  });
  // Même formulaire que partout, mais posé dans la page au lieu d'une fenêtre.
  d.close(); d.remove();
  const f = d.querySelector('form');
  f.querySelectorAll('[data-x]').forEach((x) => x.remove());
  document.querySelector('#formulaire-porte').append(f);
  f.querySelector('input')?.focus();
}

let flux;
function ecouterCollegues() {
  flux?.close();
  flux = new EventSource('/api/direct');
  let premier = true;
  flux.onmessage = () => { document.querySelector('#coupure')?.setAttribute('hidden', ''); if (premier) { premier = false; return; } recharger().catch((e) => { if (e.code === 401) location.reload(); }); };
  flux.onerror = () => { premier = false; document.querySelector('#coupure')?.removeAttribute('hidden'); if (flux.readyState === EventSource.CLOSED) api('GET', 'etat').then(ecouterCollegues, (e) => { if (e.code === 401) location.reload(); else setTimeout(ecouterCollegues, 5000); }); };
}
async function demarrer() {
  const [, cle, code] = /^#(installer|rejoindre|mdp)=([\w-]+)$/.exec(location.hash) || [];
  try {
    const d = await api('GET', 'depart');
    if (!d.installe) { porte('installer', cle === 'installer' ? code : null); return; }
    if (cle && cle !== 'installer' && (cle === 'mdp' || !d.connecte)) { porte(cle, code, d.lycee); return; }
    if (!d.connecte) { porte('connexion', null, d.lycee); return; }
    await recharger();
    ecouterCollegues();
    lienDidacticiel();
  } catch (e) {
    console.error(e);
    app.innerHTML = String(html`<p class="attente">${e.message} <button data-recharger>Réessayer</button></p>`);
    app.querySelector('[data-recharger]').onclick = () => location.reload();
  }
}
addEventListener('hashchange', () => { if (E && document.querySelector('#page')) { if (lienDidacticiel()) return; if (location.hash === '#page') return; F.fermer(); rendre(); } else demarrer(); });
demarrer();
