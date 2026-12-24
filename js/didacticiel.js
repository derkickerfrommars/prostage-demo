// Didacticiel : des parcours courts qui emmènent sur les vrais écrans et entourent ce dont on parle.
// Il ne fait que naviguer : rien n'est enregistré ni modifié, sur la démonstration comme sur le vrai site.
import { html, formulaire, copier, avis, pl } from './lib.js';

const CLE = 'prostage-didacticiel';
const lireEtat = () => { try { return JSON.parse(localStorage.getItem(CLE)) || {}; } catch { return {}; } };
const noter = (o) => { try { localStorage.setItem(CLE, JSON.stringify({ ...lireEtat(), ...o })); } catch { /* sans mémoire */ } };
export const didacticielVu = () => Boolean(lireEtat().vu);
export const masquerInvitation = () => noter({ vu: true });

// La section qui contient un élément (Réglages : un bouton désigne sa rubrique).
const section = (sel) => () => document.querySelector(sel)?.closest('section');
const dans = (sel) => `#page ${sel}`;

/* Chaque étape : v (écran), c (ce qu'on entoure : sélecteur ou fonction), t (titre), x (texte),
   essai (« click » ou « change » sur c, puis on avance tout seul) et faire (la consigne). */
export const PARCOURS = {
  decouverte: {
    titre: 'Le tour en 5 minutes', pour: 'Tout ce que le site sait faire, écran par écran.', duree: '5 min',
    etapes: [
      { v: 'accueil', c: dans('.classes'), t: 'Qui a un stage, qui n’en a pas', x: 'Chaque pastille est un élève, classe par classe. Sa couleur dit où en est son stage : sans stage, accord obtenu, convention signée, en stage.' },
      { v: 'accueil', c: dans('.cases .case'), t: 'La fiche d’un élève', x: 'Un clic sur un élève ouvre sa fiche : sa commune, ses vœux, son stage, et « Chercher des lieux près de chez lui ».', essai: 'click', faire: 'cliquez sur un élève, puis refermez sa fiche.' },
      { v: 'accueil', c: () => document.querySelector('#page .taches')?.closest('section'), t: 'Ce qu’il reste à faire', x: 'Les relances du jour, les conventions à envoyer, les visites à programmer, les attestations à récupérer. « Pour moi » ou « Toute l’équipe ».' },
      { v: 'accueil', c: '#choix-periode', t: 'Une période à la fois', x: 'Tout le site montre une période de PFMP. Changez-la ici : les élèves, les stages et les tâches suivent.' },
      { v: 'trouver', c: dans('.panneau-filtres'), t: 'Qui appeler ?', x: 'Plus de 125 000 structures réelles d’Île-de-France, presque toutes avec leur téléphone. On cherche pour une classe : seuls les lieux de sa filière s’affichent, au plus à 1 h 15 en transports.' },
      { v: 'trouver', c: dans('.lieux li'), t: 'Un lieu de stage', x: 'Le numéro, le temps de trajet et, s’il y en a, ce que les collègues ont déjà noté. Après l’appel, « Noter un contact » : la réponse est gardée pour toute l’équipe.' },
      { v: 'structures', c: dans('table'), t: 'Nos structures', x: 'Toutes les structures déjà appelées : qui a appelé, la réponse, la date de relance. On n’appelle plus deux fois au même endroit.' },
      { v: 'affecter', c: dans('#liste-sans'), t: 'Placer les élèves', x: 'Les élèves sans stage. Cliquez sur un élève puis sur une place, ou glissez-le sur la place.' },
      { v: 'affecter', c: dans('[data-a=proposer]'), t: 'Une répartition toute prête', x: 'Le site propose une répartition qui tient compte du trajet, des vœux et des publics obligatoires. Vous validez, ou vous changez ce que vous voulez.' },
      { v: 'suivre', c: dans('table'), t: 'Suivre les conventions', x: 'Une ligne par stage. Un clic coche une étape (envoyée, signée par la structure, la famille, le lycée, attestation), avec votre nom et la date.' },
      { v: 'visites', c: dans('.visites'), t: 'Mes visites', x: 'Pensé pour le téléphone : l’itinéraire, l’appel au tuteur, et la visite notée sur place.' },
      { v: 'equipe', c: dans('.semaine'), t: 'Qui a fait quoi, et quand', x: 'Le résumé de la semaine, collègue par collègue. Plus bas, l’historique complet : tout est daté et signé, et une suppression s’annule.' },
      { c: null, t: 'Vous avez fait le tour', x: 'Ce didacticiel reste dans le menu, sous « Didacticiel ». Des parcours plus détaillés vous y attendent : trouver, placer, suivre, travailler à plusieurs, préparer l’année.' },
    ],
  },
  trouver: {
    titre: 'Trouver un lieu de stage', pour: 'Chercher, appeler, garder la réponse.', duree: '3 min',
    etapes: [
      { v: 'trouver', c: dans('#tr-pour'), t: 'D’abord, la classe', x: 'Une recherche par classe : une seconde AEPA ne cherche pas comme une terminale ASSP. Les types de lieux de la filière sont choisis pour vous.', essai: 'change', faire: 'choisissez une autre classe.' },
      { v: 'trouver', c: dans('#tr-depart'), t: 'Autour de qui ?', x: 'Le lycée, ou un élève : la recherche part alors de sa commune. Depuis la fiche d’un élève, « Chercher des lieux près de chez… » fait la même chose en un clic.' },
      { v: 'trouver', c: dans('#tr-temps'), t: 'Le temps de trajet', x: 'Calculé avec les horaires Île-de-France Mobilités pour un départ vers 7 h 30, attente et marche comprises. Voiture et vélo sont dans « Temps de trajet ».' },
      { v: 'trouver', c: dans('#tr-types'), t: 'Les types de structures', x: 'Crèches, EHPAD, accueils de loisirs, handicap… Décochez ce qui ne convient pas pour cette période.' },
      { v: 'trouver', c: dans('.lieux li'), t: 'Appeler et noter', x: 'Le numéro est cliquable sur téléphone. Il manque ou il est faux ? « Corriger » : toute l’équipe profite de la correction. Ceux qui ont déjà accueilli nos élèves passent en tête.' },
      { v: 'trouver', c: dans('.lieux li [data-a=noter-lieu], .lieux li [data-a=demarche]'), t: 'Noter un contact', x: 'Accord, refus, à rappeler : en cas de refus, cochez si l’on peut rappeler pour une autre période ou l’an prochain. La structure reviendra d’elle-même au bon moment.' },
      { v: 'trouver', c: dans('.zone-carte'), t: 'La carte', x: 'Les mêmes lieux sur la carte, avec les élèves sans stage. Un clic sur un point ouvre le lieu.' },
      { v: 'trajets', c: dans('.recherche-trajet'), t: 'Temps de trajet depuis une adresse', x: 'Une adresse, un mode (transports, voiture, vélo) : les lieux s’affichent du plus rapide au plus long. Pratique pour un élève qui habite loin du lycée.' },
      { v: 'structures', c: dans('[data-a=prendre]'), t: 'Prévenir les collègues', x: '« Je m’en occupe » réserve une structure : les autres savent que vous l’appelez et ne la rappellent pas.' },
    ],
  },
  placer: {
    titre: 'Placer les élèves', pour: 'Des places obtenues aux élèves affectés.', duree: '3 min',
    etapes: [
      { v: 'eleves', c: dans('[data-a=import-eleves]'), t: 'Les élèves', x: 'On les importe en une fois depuis un tableur (export Pronote ou liste de classe). Commune et vœux aident ensuite à proposer des lieux proches.' },
      { v: 'affecter', c: dans('#af-classe'), t: 'Une classe à la fois', x: 'Choisissez la classe à placer. Les places obtenues pour cette période s’affichent à côté.' },
      { v: 'affecter', c: dans('#liste-sans'), t: 'Les élèves sans stage', x: 'Cliquez sur un élève : les places qui lui conviennent s’éclairent. Puis cliquez sur la place, ou glissez l’élève dessus.' },
      { v: 'affecter', c: dans('.planning'), t: 'Les places', x: 'Chaque structure avec ses places et ses dates. Placer un élève coche l’accord de la structure ; l’élève voit son stage sur son lien personnel.' },
      { v: 'affecter', c: dans('[data-a=proposer]'), t: 'Proposer une répartition', x: 'Le site répartit les élèves restants selon le trajet, les vœux et les publics à voir dans l’année. Rien n’est enregistré avant que vous validiez.' },
      { v: 'affecter', c: dans('[data-a=referents]'), t: 'Les référents', x: 'Un enseignant référent par stage, réparti selon les lieux et la charge de chacun. Modifiable stage par stage.' },
    ],
  },
  suivre: {
    titre: 'Suivre les stages', pour: 'Conventions, visites, absences, allocation.', duree: '3 min',
    etapes: [
      { v: 'suivre', c: dans('table .pas'), t: 'Les étapes de la convention', x: 'Accord, envoi, signatures de la structure, de la famille et du lycée, puis attestation. Un clic coche une étape, avec votre nom et la date.' },
      { v: 'suivre', c: dans('table [data-a=suivi]'), t: 'Appels et visites', x: '« Noter » garde la trace d’un appel ou d’une visite. Ce qu’il reste à faire apparaît sur l’accueil de chacun.' },
      { v: 'suivre', c: dans('[data-a=imprimer-tous]'), t: 'Les documents', x: 'Fiche pour la convention, lettre aux familles, grille de visite, attestation : remplis pour chaque élève, prêts à imprimer.' },
      { v: 'suivre', c: dans('[data-a=export-allocation]'), t: 'L’allocation de PFMP', x: 'Les jours effectués, sans les jours fériés et moins les absences, dans un tableur : de quoi remplir ApLyPro. L’accueil prévient avant la fin du délai de deux mois.' },
      { v: 'suivre', c: dans('[data-a=agenda]'), t: 'Dans votre agenda', x: 'Vos visites prévues s’ajoutent à votre agenda (téléphone, Outlook, Google).' },
      { v: 'visites', c: dans('.visite'), t: 'Le jour de la visite', x: 'Sur le téléphone : « Itinéraire » ouvre le GPS, « Appeler le tuteur » prévient de votre arrivée, « Noter la visite » se fait sur place.' },
      { v: 'visites', c: dans('.segments'), t: 'Mes élèves ou toute l’équipe', x: 'Vos visites seulement, ou celles de toute l’équipe pour vous relayer.' },
    ],
  },
  equipe: {
    titre: 'Travailler à plusieurs', pour: 'Se répartir le travail sans réunion.', duree: '2 min',
    etapes: [
      { v: 'accueil', c: dans('.fil'), t: 'L’équipe en direct', x: 'Ce que les collègues viennent de faire s’affiche aussitôt, sans recharger la page.' },
      { v: 'equipe', c: dans('.semaine'), t: 'Cette semaine', x: 'Contacts notés, accords, élèves placés, visites : collègue par collègue, depuis lundi.' },
      { v: 'equipe', c: dans('table'), t: 'Qui fait quoi', x: 'Le nombre d’élèves suivis par chacun, les visites faites et les structures que chacun appelle.' },
      { v: 'equipe', c: dans('[data-a=tache]'), t: 'Les tâches communes', x: '« Aller chercher les conventions au secrétariat », « Appeler la mairie »… Une tâche a une personne et une date, et s’affiche sur son accueil.' },
      { v: 'equipe', c: dans('.filtres-mini'), t: 'L’historique', x: 'Tout ce qui a été fait, par qui et quand, jour par jour. Une suppression se rétablit d’un clic.' },
      { v: 'equipe', c: dans('[data-a=inviter]'), t: 'Inviter un collègue', x: 'Un lien d’invitation suffit : le collègue choisit son mot de passe et retrouve tout le travail de l’équipe.' },
    ],
  },
  annee: {
    titre: 'Préparer une période ou une année', pour: 'Pour la personne qui organise les PFMP.', duree: '2 min',
    etapes: [
      { v: 'reglages', c: section(dans('[data-a=periode]')), t: 'Les périodes de PFMP', x: 'Dates et classes de chaque période. Une période peut ne concerner que certains élèves, par exemple les deux semaines de fin de terminale.' },
      { v: 'reglages', c: section(dans('[data-a=classe]')), t: 'Les classes', x: 'Le nom, la filière et le niveau de chaque classe : ils décident des lieux proposés et des semaines obligatoires.' },
      { v: 'reglages', c: section(dans('[data-a=regles]')), t: 'Les semaines obligatoires', x: 'Les publics à voir pendant la formation (petite enfance, personnes âgées, handicap…). Le site prévient quand un élève risque de ne pas les avoir.' },
      { v: 'reglages', c: section(dans('[data-a=modele]')), t: 'Les modèles de textes', x: 'Les messages aux structures et les documents, à votre façon. Les noms, dates et lieux se remplissent tout seuls.' },
      { v: 'eleves', c: dans('[data-a=liens-classe]'), t: 'Les liens des élèves', x: 'Chaque élève a un lien personnel, sans mot de passe : il y voit son stage, ses dates et son tuteur.' },
      { v: 'reglages', c: section(dans('[data-a=annee-suivante]')), t: 'Changer d’année', x: 'Au 1er septembre : les secondes passent en première, les premières en terminale, les terminales sont archivées. Les structures et l’historique restent.' },
    ],
  },
};

let options = { fin: null, notes: {} };
export function reglerDidacticiel(o) { options = { ...options, ...o }; }

/* ---------- Choisir un parcours ---------- */
export function ouvrirDidacticiel(id) {
  if (PARCOURS[id]) { lancer(id); return; }
  const faits = lireEtat().faits || [];
  formulaire({
    titre: 'Didacticiel', ok: 'Fermer', large: true,
    intro: html`<p>Chaque parcours vous emmène sur les vrais écrans et entoure ce dont il parle. Il ne modifie rien : quittez quand vous voulez.</p>
      <div class="parcours">${Object.entries(PARCOURS).map(([k, p]) => html`<button type="button" data-p="${k}" class="${k === 'decouverte' ? 'premier' : ''}"><b>${p.titre}</b><span>${p.pour}</span><small>${pl(p.etapes.length, 'étape')} · ${p.duree}${faits.includes(k) ? html` · <em>fait</em>` : ''}</small></button>`)}</div>
      <p class="doux">Pour le faire découvrir à un collègue : <button type="button" class="lien" data-lien>copier le lien du didacticiel</button>.</p>`,
    valider() {},
    apres(f, d) {
      d.addEventListener('click', (e) => {
        const b = e.target.closest('[data-p]');
        if (b) { d.close(); d.remove(); lancer(b.dataset.p); }
        if (e.target.closest('[data-lien]')) copier(`${location.origin}${location.pathname}#didacticiel`, 'Lien copié : il ouvre le didacticiel');
      });
    },
  });
}

/* ---------- Le parcours ---------- */
let P = null, i = 0, debut = 0, defile = false, reussi = 0, tourne = false, bulle, halo;

function preparer() {
  if (bulle) return;
  halo = document.createElement('div');
  halo.id = 'didac-halo';
  halo.hidden = true;
  bulle = document.createElement('div');
  bulle.id = 'didac-bulle';
  bulle.setAttribute('role', 'dialog');
  bulle.setAttribute('aria-label', 'Didacticiel');
  bulle.hidden = true;
  document.body.append(halo, bulle);
  bulle.addEventListener('click', (e) => {
    const b = e.target.closest('[data-dd]');
    if (b) ({ suivant, precedent, quitter, menu: () => { quitter(); ouvrirDidacticiel(); } })[b.dataset.dd]();
  });
  addEventListener('keydown', (e) => {
    if (!P || modale()) return;
    if (e.key === 'Escape') quitter();
    else if (!e.target.closest('input, select, textarea')) {
      if (e.key === 'ArrowRight') suivant();
      else if (e.key === 'ArrowLeft' && i > 0) precedent();
    }
  });
  // Une étape « à vous » avance quand on a fait le geste demandé.
  const geste = (type) => (e) => {
    const x = P?.etapes[i];
    if (x?.essai === type && !bulle.contains(e.target) && cible(x)?.contains(e.target)) reussi = performance.now();
  };
  addEventListener('click', geste('click'), true);
  addEventListener('change', geste('change'), true);
}

const modale = () => [...document.querySelectorAll('dialog[open]')].some((d) => d.matches(':modal'));
const visible = (el) => el && el.getClientRects().length > 0 && el.getBoundingClientRect().width > 0;
function cible(x) {
  if (!x.c) return null;
  const el = typeof x.c === 'function' ? x.c() : document.querySelector(x.c);
  return visible(el) ? el : null;
}

function lancer(id) {
  preparer();
  P = { id, ...PARCOURS[id] };
  noter({ vu: true });
  document.querySelector('.invite-didac')?.remove();
  aller(0);
  if (!tourne) { tourne = true; requestAnimationFrame(boucle); }
}

function aller(n) {
  i = n; debut = performance.now(); defile = false; reussi = 0;
  const x = P.etapes[i], dernier = i === P.etapes.length - 1;
  if (x.v && location.hash !== `#${x.v}`) location.hash = x.v;
  bulle.innerHTML = String(html`<div class="tete-d"><p>${P.titre} · ${i + 1} sur ${P.etapes.length}</p><button class="fermer" data-dd="quitter" aria-label="Quitter le didacticiel">×</button></div>
    <div class="progres" aria-hidden="true"><i style="width:${((i + 1) / P.etapes.length) * 100}%"></i></div>
    <h2 tabindex="-1">${x.t}</h2><p>${x.x}</p>${options.notes[`${P.id}:${i}`] && html`<p class="note">${options.notes[`${P.id}:${i}`]}</p>`}
    ${x.essai && html`<p class="essai"><b>À vous :</b> ${x.faire}</p>`}
    <div class="boutons">${i > 0 && html`<button data-dd="precedent">Retour</button>`}${dernier && P.id === 'decouverte' && html`<button data-dd="menu">Voir les parcours</button>`}<button class="fort" data-dd="suivant">${dernier ? 'Terminer' : x.essai ? 'Passer' : 'Suivant'}</button></div>`);
  bulle.hidden = false;
  bulle.style.visibility = 'hidden';
  setTimeout(() => bulle.querySelector('h2')?.focus({ preventScroll: true }), 80);
}
function suivant() {
  if (i + 1 < P.etapes.length) { aller(i + 1); return; }
  const id = P.id;
  noter({ faits: [...new Set([...(lireEtat().faits || []), id])] });
  quitter();
  if (options.fin?.(id)) return;
  avis('Parcours terminé', { libelle: 'Autres parcours', action: () => ouvrirDidacticiel() });
}
function precedent() { aller(i - 1); }
function quitter() { P = null; bulle.hidden = true; halo.hidden = true; }

function boucle() {
  if (!P) { tourne = false; return; }
  const x = P.etapes[i];
  if (modale()) { bulle.hidden = halo.hidden = true; requestAnimationFrame(boucle); return; }
  bulle.hidden = false;
  if (reussi && performance.now() - reussi > 350) { suivant(); requestAnimationFrame(boucle); return; }
  const el = cible(x), attendre = x.c && !el && performance.now() - debut < 2500;
  if (el && !defile) {
    defile = true;
    const r = el.getBoundingClientRect();
    if (r.top < 80 || r.bottom > innerHeight - 120) el.scrollIntoView({ block: r.height > innerHeight * 0.55 ? 'start' : 'center' });
  }
  placer(el);
  bulle.style.visibility = attendre ? 'hidden' : '';
  requestAnimationFrame(boucle);
}

function placer(el) {
  const W = bulle.offsetWidth, H = bulle.offsetHeight, bas = document.body.classList.contains('demo') && innerWidth >= 1000 ? 96 : innerWidth < 1000 ? 88 : 16;
  const pos = {};
  if (!el) {
    halo.hidden = true;
    Object.assign(pos, { left: `${Math.max(10, (innerWidth - W) / 2)}px`, top: `${Math.max(10, (innerHeight - H) / 2)}px` });
  } else {
    const r = el.getBoundingClientRect();
    const g = Math.max(r.left - 6, 4), h = Math.max(r.top - 6, 4), d = Math.min(r.right + 6, innerWidth - 4), b = Math.min(r.bottom + 6, innerHeight - 4);
    halo.hidden = b - h < 4;
    Object.assign(halo.style, { left: `${g}px`, top: `${h}px`, width: `${d - g}px`, height: `${Math.max(b - h, 0)}px` });
    const gauche = Math.min(Math.max(g, 10), innerWidth - W - 10);
    if (innerWidth < 700) {
      // Sur téléphone, la bulle prend la moitié de l'écran où n'est pas ce qu'elle montre.
      Object.assign(pos, { left: '10px', top: (h + b) / 2 > innerHeight / 2 ? `${Math.max(10, (document.querySelector('.haut')?.getBoundingClientRect().bottom || 0) + 8)}px` : `${innerHeight - bas - H}px` });
    } else if (innerHeight - bas - b >= H + 14) Object.assign(pos, { left: `${gauche}px`, top: `${b + 12}px` });
    else if (h >= H + 14) Object.assign(pos, { left: `${gauche}px`, top: `${h - 12 - H}px` });
    else if (innerWidth - d >= W + 24) Object.assign(pos, { left: `${d + 14}px`, top: `${Math.min(Math.max(h, 10), innerHeight - bas - H)}px` });
    else Object.assign(pos, { left: `${innerWidth - W - 24}px`, top: `${innerHeight - bas - H}px` });
  }
  for (const [k, v] of Object.entries(pos)) if (bulle.style[k] !== v) bulle.style[k] = v;
}
