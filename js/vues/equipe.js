import { html, pl, quand, court, long } from '../lib.js';
import { E, I, ui, periode, nomU, courtU, actifs, reservee, contacts, alertes } from '../etat.js';
import { aujourdhui, plusJours, versDate } from '../regles.js';
import { avatar } from '../icones.js';
import { ligneJournal } from '../fiches.js';

// Lundi de la semaine en cours.
const lundi = () => { const J = aujourdhui(); return plusJours(J, -((versDate(J).getDay() + 6) % 7)); };
const DUREES = { semaine: 'Cette semaine', mois: '30 derniers jours', tout: 'Tout' };

function semaine() {
  const L = lundi(), depuis = (x) => x && x.slice(0, 10) >= L;
  const parU = actifs().map((u) => {
    const dem = E.demarches.filter((d) => d.user_id === u.id && depuis(d.le));
    return {
      u, contacts: dem.length, accords: dem.filter((d) => d.resultat === 'oui').length,
      places: E.affectations.filter((a) => a.cree_par === u.id && depuis(a.cree_le)).length,
      suivis: E.suivis.filter((s) => s.user_id === u.id && depuis(s.fait_le)).length,
      etapes: E.jalons.filter((j) => j.user_id === u.id && depuis(j.le)).length,
    };
  });
  const rien = parU.every((x) => !x.contacts && !x.places && !x.suivis && !x.etapes);
  const ligne = (x) => [x.contacts && pl(x.contacts, 'contact noté', 'contacts notés') + (x.accords ? `, dont ${pl(x.accords, 'accord')}` : ''), x.places && pl(x.places, 'élève placé', 'élèves placés'), x.suivis && pl(x.suivis, 'appel ou visite de suivi', 'appels ou visites de suivi'), x.etapes && pl(x.etapes, 'étape de convention cochée', 'étapes de convention cochées')].filter(Boolean).join(' · ');
  const reste = alertes(E.moi.id).length;
  return html`<section class="semaine"><h2>Cette semaine <small>depuis le ${long(L)}</small></h2>
    ${rien ? html`<p class="doux">Rien de noté depuis lundi.</p>` : html`<ul class="lignes">${parU.filter((x) => ligne(x)).map((x) => html`<li><span class="qui">${avatar(x.u)}<span><b>${x.u.id === E.moi.id ? 'Moi' : nomU(x.u.id)}</b><br><small>${ligne(x)}</small></span></span></li>`)}</ul>`}
    <p>${reste ? html`Il vous reste <a href="#accueil"><b>${pl(reste, 'chose à faire', 'choses à faire')}</b></a>.` : 'Rien ne vous attend : tout est à jour.'}</p></section>`;
}

export function equipe() {
  const p = periode(), J = aujourdhui(), qui = ui.filtres.jqui, duree = ui.filtres.jquand || 'semaine', stages = p ? I.affPeriode.get(p.id) || [] : [];
  const ouvertes = E.taches.filter((t) => !t.fait_le).sort((a, b) => (a.echeance || '9').localeCompare(b.echeance || '9')), faites = E.taches.filter((t) => t.fait_le).sort((a, b) => b.fait_le.localeCompare(a.fait_le)).slice(0, 15);
  const demP = (u) => E.demarches.filter((d) => d.user_id === u.id && (!p || d.periode_id === p.id));
  const charge = actifs().map((u) => { const s = stages.filter((a) => a.referent_id === u.id); return { u, suivis: s.length, visites: s.filter((a) => contacts(a, 'visite').length).length, appels: E.structures.filter((x) => reservee(x) === u.id).length, dem: demP(u).length, oui: demP(u).filter((d) => d.resultat === 'oui').length }; });
  const max = Math.max(1, ...charge.map((c) => c.suivis));
  const depuis = duree === 'semaine' ? lundi() : duree === 'mois' ? plusJours(J, -30) : '';
  const j = E.journal.filter((x) => (!qui || String(x.user_id) === qui) && x.le.slice(0, 10) >= depuis).slice(0, 300);
  // Regroupé par jour, le plus récent en haut.
  const jours = Map.groupBy(j, (x) => x.le.slice(0, 10));
  const annuler = (x) => x.action === 'suppression' && !E.journal.some((y) => y.id > x.id && y.entite === x.entite && y.entite_id === x.entite_id && y.action === 'retablissement') && html`<li><button data-a="retablir" data-table="${x.entite}" data-id="${x.entite_id}">Annuler cette suppression</button></li>`;
  return html`<div class="tete"><h1>L'équipe</h1><div class="boutons">${E.moi.role === 'admin' && html`<button data-a="inviter">Inviter un collègue</button>`}<button class="fort" data-a="tache">Nouvelle tâche</button></div></div>
  ${semaine()}
  <section><h2>Qui fait quoi${p && html` <small>${p.nom}</small>`}</h2><div class="scroll"><table class="large charge cartes"><thead><tr><th>Enseignant</th><th>Élèves suivis</th><th>Visites faites</th><th>Structures qu'il ou elle appelle</th><th>Contacts notés pour la période</th></tr></thead><tbody>${charge.map((c) => html`<tr><td><span class="qui">${avatar(c.u)}<b>${nomU(c.u.id)}</b></span></td><td data-l="Élèves suivis"><i class="jauge"><u style="width:${(c.suivis / max) * 100}%"></u></i> ${c.suivis}${c.u.quota != null && ` (max. ${c.u.quota})`}</td><td data-l="Visites faites">${c.visites} sur ${c.suivis}</td><td data-l="Structures qu'il ou elle appelle">${c.appels}</td><td data-l="Contacts notés pour la période">${c.dem}${c.oui > 0 && `, dont ${pl(c.oui, 'accord')}`}</td></tr>`)}</tbody></table></div></section>
  <div class="colonnes"><section><h2>Tâches communes</h2>${ouvertes.length ? html`<ul class="lignes">${ouvertes.map((t) => html`<li><label><input type="checkbox" data-c="tache" data-id="${t.id}"> <span><b>${t.titre}</b><br><small>${t.pour_id ? nomU(t.pour_id) : "Toute l'équipe"}${t.echeance && html`, <span class="${t.echeance < J ? 'manquant' : ''}">avant le ${court(t.echeance)}</span>`}</small></span></label><button data-a="tache" data-id="${t.id}">Modifier</button></li>`)}</ul>` : html`<p class="vide">Aucune tâche en attente.</p>`}
    ${faites.length > 0 && html`<details id="faites"><summary>Terminées récemment</summary><ul class="lignes">${faites.map((t) => html`<li><label><input type="checkbox" checked data-c="tache" data-id="${t.id}"> <span>${t.titre}<br><small>${courtU(t.fait_par)}, ${quand(t.fait_le)}</small></span></label></li>`)}</ul></details>`}</section>
    <section><div class="tete"><h2>Qui a fait quoi, et quand</h2><div class="filtres-mini"><select id="jquand" data-c="filtre" data-n="jquand" aria-label="Période">${Object.entries(DUREES).map(([k, n]) => html`<option value="${k}" ${k === duree ? html`selected` : ''}>${n}</option>`)}</select><select id="jqui" data-c="filtre" data-n="jqui" aria-label="Filtrer par collègue"><option value="">Tout le monde</option>${E.users.map((u) => html`<option value="${u.id}" ${qui === String(u.id) ? html`selected` : ''}>${nomU(u.id)}</option>`)}</select></div></div>
      ${!j.length ? html`<p class="vide">Rien sur cette durée.${duree !== 'tout' ? html` <button class="lien" data-a="journal-tout">Tout afficher</button>` : ''}</p>` : [...jours].map(([d, l]) => html`<h3 class="jour">${d === J ? "Aujourd'hui" : long(d)}</h3><ul class="fil">${l.map((x) => html`${ligneJournal(x)}${annuler(x)}`)}</ul>`)}</section></div>`;
}
