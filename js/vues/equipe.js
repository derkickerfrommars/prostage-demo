import { html, pl, quand, court } from '../lib.js';
import { E, I, ui, periode, nomU, courtU, actifs, reservee, contacts } from '../etat.js';
import { aujourdhui } from '../regles.js';
import { avatar } from '../icones.js';
import { ligneJournal } from '../fiches.js';

export function equipe() {
  const p = periode(), J = aujourdhui(), qui = ui.filtres.jqui, stages = p ? I.affPeriode.get(p.id) || [] : [];
  const ouvertes = E.taches.filter((t) => !t.fait_le).sort((a, b) => (a.echeance || '9').localeCompare(b.echeance || '9')), faites = E.taches.filter((t) => t.fait_le).sort((a, b) => b.fait_le.localeCompare(a.fait_le)).slice(0, 15);
  const charge = actifs().map((u) => { const s = stages.filter((a) => a.referent_id === u.id); return { u, suivis: s.length, visites: s.filter((a) => contacts(a, 'visite').length).length, appels: E.structures.filter((x) => reservee(x) === u.id).length, dem: E.demarches.filter((d) => d.user_id === u.id).length, oui: E.demarches.filter((d) => d.user_id === u.id && d.resultat === 'oui').length }; });
  const max = Math.max(1, ...charge.map((c) => c.suivis));
  const j = E.journal.filter((x) => !qui || String(x.user_id) === qui);
  return html`<div class="tete"><h1>L'équipe</h1><div class="boutons">${E.moi.role === 'admin' && html`<button data-a="inviter">Inviter un collègue</button>`}<button class="fort" data-a="tache">Nouvelle tâche</button></div></div>
  <section><h2>Qui fait quoi${p && html` <small>${p.nom}</small>`}</h2><div class="scroll"><table class="large charge"><thead><tr><th>Enseignant</th><th>Élèves suivis</th><th>Visites faites</th><th>Structures à contacter</th><th>Contacts notés</th></tr></thead><tbody>${charge.map((c) => html`<tr><td><span class="qui">${avatar(c.u)}<b>${nomU(c.u.id)}</b></span></td><td><i class="jauge"><u style="width:${(c.suivis / max) * 100}%"></u></i> ${c.suivis}${c.u.quota != null && ` (max. ${c.u.quota})`}</td><td>${c.visites} sur ${c.suivis}</td><td>${c.appels}</td><td>${c.dem}${c.oui > 0 && `, dont ${pl(c.oui, 'accord')}`}</td></tr>`)}</tbody></table></div></section>
  <div class="colonnes"><section><h2>Tâches communes</h2>${ouvertes.length ? html`<ul class="lignes">${ouvertes.map((t) => html`<li><label><input type="checkbox" data-c="tache" data-id="${t.id}"> <span><b>${t.titre}</b><br><small>${t.pour_id ? nomU(t.pour_id) : "Toute l'équipe"}${t.echeance && html`, <span class="${t.echeance < J ? 'manquant' : ''}">avant le ${court(t.echeance)}</span>`}</small></span></label><button data-a="tache" data-id="${t.id}">Modifier</button></li>`)}</ul>` : html`<p class="vide">Aucune tâche en attente.</p>`}
    ${faites.length > 0 && html`<details id="faites"><summary>Terminées récemment</summary><ul class="lignes">${faites.map((t) => html`<li><label><input type="checkbox" checked data-c="tache" data-id="${t.id}"> <span>${t.titre}<br><small>${courtU(t.fait_par)}, ${quand(t.fait_le)}</small></span></label></li>`)}</ul></details>`}</section>
    <section><div class="tete"><h2>Qui a fait quoi, et quand</h2><select id="jqui" data-c="filtre" data-n="jqui" aria-label="Filtrer par collègue"><option value="">Tout le monde</option>${E.users.map((u) => html`<option value="${u.id}" ${qui === String(u.id) ? html`selected` : ''}>${nomU(u.id)}</option>`)}</select></div>
      <ul class="fil">${j.slice(0, 120).map((x, i) => html`${ligneJournal(x)}${x.action === 'suppression' && !E.journal.some((y) => y.id > x.id && y.entite === x.entite && y.entite_id === x.entite_id && y.action === 'retablissement') && html`<li><button data-a="retablir" data-table="${x.entite}" data-id="${x.entite_id}">Annuler cette suppression</button></li>`}`)}</ul></section></div>`;
}
