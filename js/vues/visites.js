// Mes visites : sur le téléphone, devant la structure. Toutes les périodes en cours ou proches, sans passer par le choix de période.
import { html, pl, court } from '../lib.js';
import { E, I, ui, nomE, nomClasse, adresse, contacts, prevus, triNom } from '../etat.js';
import { aujourdhui, ecartJours, phase } from '../regles.js';
import { avatar } from '../icones.js';
import { itineraire } from '../fiches.js';

const tel = (t) => t.replace(/\s/g, '');

function carte(a, v) {
  const e = I.eleves.get(a.eleve_id), s = I.structures.get(a.structure_id), p = I.periodes.get(a.periode_id), J = aujourdhui();
  const faites = contacts(a, 'visite');
  return html`<li class="visite ${v?.prevu_le === J ? 'jour' : ''}">
    <div class="qui">${avatar(e)}<span><button class="lien" data-a="fiche" data-type="affectation" data-id="${a.id}">${nomE(e)}</button><small>${nomClasse(e)}, ${p.nom}</small></span></div>
    <p class="quand">${v ? html`<b>${v.prevu_le === J ? "Aujourd'hui" : court(v.prevu_le)}</b>${v.user_id !== E.moi.id && ` par ${I.users.get(v.user_id)?.prenom || ''}`}` : faites.length ? `Visitée le ${court(faites.at(-1).fait_le)}` : html`<b class="manquant">Visite à programmer</b>`}</p>
    <p><b>${s.nom}</b><br>${adresse(s)}${a.tuteur_nom && html`<br>Tuteur : ${a.tuteur_nom}${a.tuteur_fonction && `, ${a.tuteur_fonction}`}`}</p>
    <div class="boutons gros">
      ${a.tuteur_tel ? html`<a class="bouton" href="tel:${tel(a.tuteur_tel)}">Appeler le tuteur</a>` : s.tel ? html`<a class="bouton" href="tel:${tel(s.tel)}">Appeler</a>` : ''}
      <a class="bouton" href="${itineraire(s)}" target="_blank" rel="noopener">Itinéraire</a>
      <button class="fort" data-a="noter-visite" data-id="${a.id}">Noter la visite</button>
      ${!v && html`<button data-a="prevoir" data-id="${a.id}">Prévoir</button>`}
    </div></li>`;
}

export function visites() {
  const J = aujourdhui(), tous = ui.filtres.vtous === '1';
  // Périodes en cours, qui commencent dans les deux semaines ou finies depuis moins de deux semaines.
  const ps = E.periodes.filter((p) => ecartJours(J, p.debut) <= 14 && ecartJours(p.fin, J) <= 14);
  const l = ps.flatMap((p) => I.affPeriode.get(p.id) || []).filter((a) => I.eleves.get(a.eleve_id) && !I.eleves.get(a.eleve_id).archive && (tous || a.referent_id === E.moi.id));
  const avecDate = l.map((a) => [a, prevus(a).filter((x) => x.type === 'visite').sort((x, y) => x.prevu_le.localeCompare(y.prevu_le))[0]]);
  const prevues = avecDate.filter(([, v]) => v).sort(([, x], [, y]) => x.prevu_le.localeCompare(y.prevu_le));
  const aFaire = avecDate.filter(([a, v]) => !v && !contacts(a, 'visite').length && phase(I.periodes.get(a.periode_id)) !== 'avant').sort(([x], [y]) => triNom(I.eleves.get(x.eleve_id), I.eleves.get(y.eleve_id)));
  const faites = avecDate.filter(([a, v]) => !v && contacts(a, 'visite').length);
  const autres = avecDate.filter(([a, v]) => !v && !contacts(a, 'visite').length && phase(I.periodes.get(a.periode_id)) === 'avant');
  const bloc = (titre, x) => x.length > 0 && html`<section><h2>${titre} <span class="nb">${x.length}</span></h2><ul class="visites">${x.map(([a, v]) => carte(a, v))}</ul></section>`;
  return html`<div class="tete"><div><h1>Mes visites</h1><p>${ps.length ? ps.map((p) => p.nom).join(', ') : 'Aucune période en cours'}</p></div>
    <div class="segments" role="group" aria-label="Élèves"><button data-a="filtre-v" data-v="" aria-pressed="${!tous}">Mes élèves</button><button data-a="filtre-v" data-v="1" aria-pressed="${tous}">Toute l'équipe</button></div></div>
    ${!l.length ? html`<p class="vide">${tous ? 'Aucun stage en cours ou proche.' : html`Aucun élève ne vous est confié en ce moment. <button class="lien" data-a="filtre-v" data-v="1">Voir toute l'équipe</button>`}</p>` : ''}
    ${bloc('Prévues', prevues)}${bloc('À programmer', aFaire)}${bloc('Stages qui commencent bientôt', autres)}${bloc('Déjà visitées', faites)}
    ${l.length > 0 && html`<p class="doux">${pl(l.length, 'stage')}. Le bouton « Itinéraire » ouvre l'application de cartes ; « Appeler » compose le numéro sur le téléphone.</p>`}`;
}
