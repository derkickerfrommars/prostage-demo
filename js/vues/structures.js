import { html, sansAccent, pl, quand, court, km } from '../lib.js';
import { E, I, ui, periode, reservee, derniere, relanceDue, aRecontacter, etatContact, classeContact, places, kmLycee, courtU, nomU, actifs } from '../etat.js';
import { TYPES, STATUTS, RESULTATS } from '../regles.js';
import { avatar } from '../icones.js';
import { telLien, saisirLien } from '../fiches.js';

export const choisies = new Set();
export function filtrees() {
  const f = ui.filtres, m = sansAccent(f.q), p = periode();
  return E.structures
    .filter((s) => (!m || sansAccent(`${s.nom} ${s.ville} ${s.contact_nom} ${s.notes}`).includes(m)) && (!f.type || s.type === f.type) && (!f.statut || s.statut === f.statut))
    .filter((s) => !f.suivi || (f.suivi === 'moi' ? reservee(s) === E.moi.id : f.suivi === 'relance' ? relanceDue(s) : f.suivi === 'recontacter' ? aRecontacter(s) : f.suivi === 'accueilli' ? s.statut === 'partenaire' : f.suivi === 'jamais' ? !derniere(s) && s.statut === 'prospect' : f.suivi === 'libres' ? p && places(s, p.id).total > places(s, p.id).prises : !reservee(s) && (s.statut === 'prospect' || aRecontacter(s))))
    .map((s) => ({ s, d: kmLycee(s) }))
    .sort((a, b) => (f.tri === 'nom' ? a.s.nom.localeCompare(b.s.nom, 'fr') : (a.d ?? 9e9) - (b.d ?? 9e9)));
}
export function structures() {
  const f = ui.filtres, l = filtrees(), p = periode(), vus = l.slice(0, ui.limite || 100);
  for (const id of choisies) if (!I.structures.has(id)) choisies.delete(id);
  const sel = (n, o, v) => html`<select id="st-${n}" data-c="filtre" data-n="${n}" aria-label="${o[0][1]}">${o.map(([k, t]) => html`<option value="${k}" ${k === (v || '') ? html`selected` : ''}>${t}</option>`)}</select>`;
  return html`<div class="tete"><h1>Nos structures</h1><div class="boutons"><a class="bouton fort" href="#trouver">Chercher dans l'annuaire</a><button data-a="nouvelle-structure">Saisir à la main</button><button data-a="import-structures">Importer un tableau</button></div></div>
  ${!E.structures.length ? html`<p class="vide">Aucune structure pour l'instant. Ouvrez l'annuaire pour y choisir les structures à appeler, ou importez le tableau que l'équipe utilise déjà.</p>` : html`
  <div class="filtres"><input id="st-q" type="search" data-i="filtre" data-n="q" value="${f.q || ''}" placeholder="Nom, commune, contact…" aria-label="Rechercher">
    ${sel('suivi', [['', 'Contacts : tous'], ['moi', "Je m'en occupe"], ['personne', "Personne ne s'en occupe"], ['jamais', 'Jamais contactées'], ['relance', 'À relancer maintenant'], ['recontacter', 'Refus à recontacter maintenant'], ['accueilli', 'Ont déjà accueilli nos élèves'], ['libres', 'Places libres sur la période']], f.suivi)}${sel('statut', [['', 'Historique : tous'], ...Object.entries(STATUTS)], f.statut)}${sel('type', [['', 'Tous les types'], ...Object.entries(TYPES).map(([k, t]) => [k, t.nom])], f.type)}${sel('tri', [['', 'Plus proches du lycée'], ['nom', 'Ordre alphabétique']], f.tri)}</div>
  <div class="barre-choix">${choisies.size ? html`<b>${pl(choisies.size, 'cochée')}</b><label for="st-pour">Confier les appels à</label><select id="st-pour" data-garde><option value="tous">toute l'équipe, à parts égales</option>${actifs().map((u) => html`<option value="${u.id}">${nomU(u.id)}</option>`)}</select><button class="fort" data-a="confier">Confier</button><button data-a="decocher">Décocher</button>` : html`<span class="doux">${pl(l.length, 'structure')}. Cochez-en plusieurs pour répartir les appels entre collègues.</span>`}</div>
  <div class="scroll"><table class="large cartes"><thead><tr><th><input type="checkbox" data-c="cocher-tout" aria-label="Tout cocher" ${l.length && l.every((x) => choisies.has(x.s.id)) ? html`checked` : ''}></th><th>Structure</th><th>Téléphone</th><th>Dernier contact</th><th>Qui s'en occupe</th><th>Places ${p ? p.nom : ''}</th><th></th></tr></thead><tbody>
  ${vus.map(({ s, d }) => { const x = derniere(s), q = reservee(s), n = p ? places(s, p.id) : null; return html`<tr><td><input type="checkbox" data-c="cocher" value="${s.id}" ${choisies.has(s.id) ? html`checked` : ''} aria-label="Cocher ${s.nom}"></td>
    <td><button class="lien" data-a="fiche" data-type="structure" data-id="${s.id}">${s.nom}</button><small>${TYPES[s.type].nom}${s.ville && `, ${s.ville}`}${d != null && ` (${km(d)})`}${s.statut !== 'prospect' ? html` <b class="rep ${classeContact(s)}">${etatContact(s)}</b>` : ''}</small></td>
    <td data-l="Téléphone">${telLien(s.tel) || saisirLien({ ...s, s })}</td><td data-l="Dernier contact">${x ? html`<b class="rep ${x.resultat}">${RESULTATS[x.resultat]}</b><small>${courtU(x.user_id)}, ${quand(x.le)}${x.relance_le && html`<br>${relanceDue(s) ? html`<b class="manquant">à relancer depuis le ${court(x.relance_le)}</b>` : `relance le ${court(x.relance_le)}`}`}</small>` : html`<span class="doux">jamais</span>`}</td>
    <td data-l="Qui s’en occupe">${q ? html`<span class="qui">${avatar(I.users.get(q), true)}${q === E.moi.id ? html`<b>Moi</b>` : courtU(q)}</span>` : html`<button data-a="prendre" data-id="${s.id}">Je m'en occupe</button>`}</td><td data-l="Places">${n?.total ? `${n.total - n.prises} libre(s) sur ${n.total}` : ''}</td><td><button data-a="demarche" data-id="${s.id}">Noter un contact</button></td></tr>`; })}</tbody></table></div>
  ${l.length > vus.length && html`<button data-a="plus">Afficher la suite (${l.length - vus.length})</button>`}${!l.length && html`<p class="vide">Aucune structure avec ces filtres.</p>`}`}`;
}
