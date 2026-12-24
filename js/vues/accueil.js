import { html, pl, quand, court } from '../lib.js';
import { E, I, ui, periode, elevesDe, stage, etatStage, ETATS, nomE, alertes, reservee, derniere, courtU, triClasse } from '../etat.js';
import { aujourdhui, ecartJours, phase, semaines } from '../regles.js';
import { icone } from '../icones.js';
import { ligneJournal, puce, telLien, saisirLien } from '../fiches.js';
import { didacticielVu } from '../didacticiel.js';

export function accueil() {
  if (!E.classes.length || !E.periodes.length || !E.eleves.length) return demarrage();
  const p = periode(), eleves = elevesDe(p), places = eleves.filter((e) => stage(e.id, p.id)).length, J = aujourdhui(), f = phase(p);
  const parEtat = Object.keys(ETATS).map((k) => [k, eleves.filter((e) => etatStage(stage(e.id, p.id)) === k).length]).filter(([, n]) => n);
  const moi = ui.filtres.accueilTous ? undefined : E.moi.id, l = alertes(moi), appels = E.structures.filter((s) => reservee(s) === E.moi.id);
  const quandP = f === 'avant' ? `Départ dans ${pl(ecartJours(J, p.debut), 'jour')}` : f === 'pendant' ? `En cours, retour dans ${pl(ecartJours(J, p.fin) + 1, 'jour')}` : `Terminée depuis ${pl(ecartJours(p.fin, J), 'jour')}`;
  return html`<section class="mur">${!didacticielVu() && html`<aside class="invite-didac">${icone('aide')}<p><b>Nouveau sur Prostage ?</b> Le tour en 5 minutes montre, sur les vrais écrans, tout ce que le site sait faire.</p><div class="boutons"><button class="fort" data-a="didacticiel" data-v="decouverte">Faire le tour</button><button data-a="didacticiel">Choisir un parcours</button></div><button class="fermer" data-a="didacticiel-masquer" aria-label="Ne plus proposer" title="Ne plus proposer">×</button></aside>`}<div class="titre"><div><h1>${eleves.length - places ? html`${pl(eleves.length - places, 'élève')} sans stage` : eleves.length ? 'Tout le monde a un stage' : 'Aucun élève dans cette période'}</h1>
      <p>${p.nom}, du ${court(p.debut)} au ${court(p.fin)} (${pl(semaines(p), 'semaine')}). ${quandP}.</p></div>
      ${eleves.length > places && html`<a class="bouton fort" href="#trouver">Trouver des lieux de stage</a>`}</div>
    ${parEtat.length > 0 && html`<div class="repartition" aria-hidden="true">${parEtat.map(([k, n]) => html`<i class="${k}" style="--n:${n}"></i>`)}</div><p class="cle">${parEtat.map(([k, n]) => html`<span class="${k}"><b>${n}</b> ${ETATS[k].toLowerCase()}</span>`)}</p>`}
    <div class="classes">${p.classes.map((id) => I.classes.get(id)).filter(Boolean).sort(triClasse).map((c) => { const es = eleves.filter((e) => e.classe_id === c.id); return html`<div><h2>${c.nom} ${puce(c.filiere)} <small>${es.filter((e) => stage(e.id, p.id)).length}/${es.length}</small></h2><div class="cases">${es.map((e) => { const a = stage(e.id, p.id), t = etatStage(a); return html`<button class="case ${t}" data-a="fiche" data-type="${a ? 'affectation' : 'eleve'}" data-id="${a ? a.id : e.id}" title="${nomE(e)} : ${ETATS[t]}${a ? `, ${I.structures.get(a.structure_id)?.nom}` : ''}">${e.prenom} ${e.nom[0]}.</button>`; })}</div></div>`; })}</div></section>
  <div class="colonnes"><section><div class="tete"><h2>À faire</h2><div class="segments"><button data-a="accueil-tous" data-v="" aria-pressed="${!ui.filtres.accueilTous}">Pour moi</button><button data-a="accueil-tous" data-v="1" aria-pressed="${Boolean(ui.filtres.accueilTous)}">Toute l'équipe</button></div></div>
      ${l.length ? html`<ul class="taches">${l.slice(0, 40).map((x) => html`<li class="${x.type}"><i class="rond">${icone(x.type)}</i><button data-a="ouvrir-lien" data-lien="${x.lien}"><b>${x.texte}</b><span>${x.detail}</span></button><small>${x.qui ? courtU(x.qui) : 'À prendre'}${x.periode && html`<br><span class="doux">${x.periode}</span>`}</small></li>`)}</ul>${l.length > 40 && html`<p class="doux">Et ${l.length - 40} autres.</p>`}` : html`<p class="vide">Rien d'urgent. Les relances, conventions et visites à faire s'afficheront ici.</p>`}
      <button data-a="tache">Ajouter une tâche</button></section>
    <section>${appels.length > 0 && html`<h2>Mes structures à contacter (${appels.length})</h2><ul class="lignes">${appels.slice(0, 12).map((s) => html`<li><span><button class="lien" data-a="fiche" data-type="structure" data-id="${s.id}">${s.nom}</button><br>${telLien(s.tel) || saisirLien({ ...s, s })}${derniere(s)?.relance_le && html` <small>relance le ${court(derniere(s).relance_le)}</small>`}</span><button data-a="demarche" data-id="${s.id}">Noter</button></li>`)}</ul>`}
      <h2>L'équipe en direct</h2><ul class="fil">${E.journal.slice(0, 14).map(ligneJournal)}</ul><a href="#equipe">Tout l'historique</a></section></div>`;
}

function demarrage() {
  const admin = E.moi.role === 'admin', sans = E.classes.length === 0;
  const etapes = [
    [Boolean(E.lycee.ville), 'Situer le lycée', 'Son adresse sert de point de départ pour les distances et les courriers.', admin && html`<a class="bouton" href="#reglages">Compléter</a>`],
    [!sans, 'Créer les classes', 'Par exemple 1ASSP ou TAEPA.', html`<button data-a="classe">Ajouter une classe</button>`],
    [E.eleves.length > 0, 'Importer les élèves', 'Copiez-collez la liste depuis Pronote, SIECLE ou un tableur.', !sans && html`<button data-a="import-eleves">Importer</button>`],
    [E.periodes.length > 0, 'Créer les périodes de stage', 'Dates et classes concernées.', !sans && html`<button data-a="periode">Ajouter une période</button>`],
    [E.structures.length > 0, 'Trouver des structures à appeler', `L'annuaire contient ${E.annuaire.total.toLocaleString('fr-FR')} structures en France, presque toutes avec leur téléphone.`, html`<a class="bouton" href="#trouver">Ouvrir l'annuaire</a>`],
    [E.users.length > 1, 'Inviter les collègues', 'Un lien à leur envoyer suffit.', admin && html`<button data-a="inviter">Copier le lien</button>`],
  ];
  const suivante = etapes.findIndex((x) => !x[0]);
  return html`<section class="demarrage"><h1>Mettons en place votre espace</h1><ol>${etapes.map(([fait, t, d, b], i) => html`<li class="${fait ? 'fait' : i === suivante ? 'suivante' : ''}"><div><h2>${t}</h2><p>${d}</p></div>${fait ? html`<span class="etat pret">Fait</span>` : b}</li>`)}</ol></section>`;
}
