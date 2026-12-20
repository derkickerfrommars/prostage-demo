import { html, de, pl, court, sansAccent } from '../lib.js';
import { E, I, ui, periode, nomE, nomClasse, courtU, etatStage, jalon, signee, contacts, prevus, jAbsence, triNom } from '../etat.js';
import { ETAPES, ETAPES_AVANT, TYPES_SUIVI } from '../regles.js';
import { avatar } from '../icones.js';
import { etiquette, telLien } from '../fiches.js';

const ABREGES = { accord: 'Accord', envoi: 'Envoi', structure: 'Structure', famille: 'Famille', lycee: 'Lycée', attestation: 'Attest.' };
export function stagesFiltres() {
  const p = periode(), f = ui.filtres, m = sansAccent(f.sq);
  return (p ? I.affPeriode.get(p.id) || [] : []).filter((a) => I.eleves.get(a.eleve_id))
    .filter((a) => (!f.squi || (f.squi === 'moi' ? a.referent_id === E.moi.id : !a.referent_id)) && (!f.sclasse || String(I.eleves.get(a.eleve_id).classe_id) === f.sclasse) && (!f.squoi || (f.squoi === 'convention' ? !signee(a) : f.squoi === 'visite' ? !contacts(a, 'visite').length : !jalon(a, 'attestation'))) && (!m || sansAccent(`${nomE(I.eleves.get(a.eleve_id))} ${I.structures.get(a.structure_id).nom}`).includes(m)))
    .sort((a, b) => triNom(I.eleves.get(a.eleve_id), I.eleves.get(b.eleve_id)));
}
export function suivre() {
  const p = periode(), l = stagesFiltres(), f = ui.filtres;
  const s = (n, o) => html`<select id="su-${n}" data-c="filtre" data-n="${n}" aria-label="${o[0][1]}">${o.map(([k, t]) => html`<option value="${k}" ${k === (f[n] || '') ? html`selected` : ''}>${t}</option>`)}</select>`;
  if (!p) return html`<h1>Suivre les stages</h1><p class="vide">Aucune période de stage.</p>`;
  return html`<div class="tete"><div><h1>Suivre les stages</h1><p>${p.nom}, du ${court(p.debut)} au ${court(p.fin)}</p></div><div class="boutons"><button data-a="imprimer-tous">Imprimer les documents</button><button data-a="export">Exporter (tableur)</button><button data-a="agenda">Mes visites dans mon agenda</button></div></div>
  <div class="filtres"><input id="su-q" type="search" data-i="filtre" data-n="sq" value="${f.sq || ''}" placeholder="Élève ou structure" aria-label="Rechercher">${s('squi', [['', 'Tous les référents'], ['moi', 'Mes élèves'], ['aucun', 'Sans référent']])}${s('squoi', [['', 'Tous les stages'], ['convention', 'Convention à terminer'], ['visite', 'Pas encore visités'], ['attestation', 'Attestation manquante']])}${s('sclasse', [['', 'Toutes les classes'], ...p.classes.map((c) => [String(c), I.classes.get(c)?.nom || ''])])}</div>
  ${!l.length ? html`<p class="vide">${(I.affPeriode.get(p.id) || []).length ? 'Aucun stage avec ces filtres.' : html`Aucun élève affecté sur cette période. <a href="#affecter">Affecter les élèves</a>`}</p>` : html`<div class="scroll"><table class="large suivi"><thead><tr><th>Élève</th><th>Structure</th><th>Référent</th><th>Convention et attestation</th><th>Suivi</th><th>Abs.</th></tr></thead><tbody>${l.map((a) => {
    const e = I.eleves.get(a.eleve_id), st = I.structures.get(a.structure_id), c = contacts(a), v = prevus(a)[0], n = jAbsence(a);
    return html`<tr><td><div class="qui">${avatar(e)}<span><button class="lien" data-a="fiche" data-type="affectation" data-id="${a.id}">${nomE(e)}</button><small>${nomClasse(e)} ${etiquette(etatStage(a))}</small>${a.rappel_tuteur && html`<small class="manquant">Le tuteur attend un appel</small>`}</span></div></td>
      <td><button class="lien" data-a="fiche" data-type="structure" data-id="${st.id}">${st.nom}</button><small>${st.ville} ${telLien(a.tuteur_tel || st.tel)}</small></td>
      <td><select class="mini" data-c="referent" data-id="${a.id}" aria-label="Référent ${de(nomE(e))}"><option value="">À désigner</option>${E.users.filter((u) => u.actif || u.id === a.referent_id).map((u) => html`<option value="${u.id}" ${u.id === a.referent_id ? html`selected` : ''}>${courtU(u.id)}</option>`)}</select></td>
      <td><div class="pas">${[...ETAPES_AVANT, 'attestation'].map((k) => { const j = jalon(a, k); return html`<button data-a="jalon" data-id="${a.id}" data-etape="${k}" aria-pressed="${Boolean(j)}" title="${ETAPES[k]}${j ? ` : ${courtU(j.user_id)}` : ''}">${ABREGES[k]}</button>`; })}</div></td>
      <td>${c.length ? html`${pl(contacts(a, 'appel').length, 'appel')}, ${pl(contacts(a, 'visite').length, 'visite')}` : html`<span class="doux">rien</span>`}${v && html`<small>${TYPES_SUIVI[v.type]} le ${court(v.prevu_le)}</small>`} <button data-a="suivi" data-id="${a.id}">Noter</button></td><td>${n ? String(n).replace('.', ',') : '-'}</td></tr>`;
  })}</tbody></table></div>`}`;
}
