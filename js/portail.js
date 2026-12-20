// Page sans compte pour un élève ou un tuteur, ouverte par un lien personnel.
import { html, de, api, essayer, formulaire, long, court, pl, duree, quand } from './lib.js';
import { CANAUX, RESULTATS, CRITERES, NOTES, phase } from './regles.js';

const jeton = location.search.slice(1) || location.pathname.split('/').pop();
const page = document.querySelector('#portail');
let V;
const agir = async (corps, message) => { const r = await essayer(() => api('POST', `portail/${jeton}`, corps), message); if (r) { V = r; rendre(); } return r; };

function tuteur() {
  const p = phase(V, V.jour);
  return html`<header class="haut-portail"><p>${V.lycee}</p><h1>Stage ${de(V.eleve)}</h1><p>${V.classe}, du ${long(V.debut)} au ${long(V.fin)}<br>${V.structure}${V.service && `, ${V.service}`}</p></header>
    ${V.referent && html`<section><h2>Votre interlocuteur</h2><p><b>${V.referent}</b><br><a href="mailto:${V.referent_email}">${V.referent_email}</a>${V.lycee_tel && html`<br>Lycée : <a class="tel" href="tel:${V.lycee_tel.replace(/\s/g, '')}">${V.lycee_tel}</a>`}</p></section>`}
    ${p !== 'avant' && html`<section><h2>Arrivée de l'élève</h2>${V.arrive_le ? html`<p>Confirmée le ${long(V.arrive_le)}. Merci.</p>` : html`<button class="fort" data-a="arrivee">L'élève est bien arrivé(e)</button>`}</section>
    <section><h2>Absences</h2>${V.absences.length ? html`<ul>${V.absences.map((a) => html`<li>${long(a.debut)}, ${pl(a.jours, 'jour')}</li>`)}</ul>` : html`<p>Aucune absence signalée.</p>`}<button data-a="absence">Signaler une absence</button></section>`}
    ${p === 'avant' && html`<section><p>Le stage commence le ${long(V.debut)}. Gardez ce lien : vous pourrez y confirmer l'arrivée et signaler une absence.</p></section>`}
    <section><h2>Une question, une difficulté ?</h2>${V.rappel ? html`<p>Votre demande est transmise : « ${V.rappel} »</p>` : html`<button data-a="rappel">Demander à être rappelé(e)</button>`}</section>
    ${p !== 'avant' && html`<section><h2>Bilan du stage</h2><p>${V.bilan ? 'Merci, votre bilan est enregistré.' : "Deux minutes suffisent. Il aide l'équipe, et ne remplace pas l'évaluation officielle."}</p><button data-a="bilan">${V.bilan ? 'Modifier le bilan' : 'Remplir le bilan'}</button></section>`}`;
}
function eleve() {
  return html`<header class="haut-portail"><p>${V.lycee}</p><h1>Bonjour ${V.prenom}</h1><p>${V.classe}</p></header>
    ${V.periodes.filter((p) => p.fin >= V.jour).map((p) => html`<section><h2>${p.nom}</h2><p>Du ${long(p.debut)} au ${long(p.fin)}</p>${p.stage ? html`<p class="gros"><b>${p.stage.structure}</b></p><dl class="infos"><dt>Adresse</dt><dd>${p.stage.adresse || '-'}</dd><dt>Téléphone</dt><dd>${p.stage.tel ? html`<a class="tel" href="tel:${p.stage.tel.replace(/\s/g, '')}">${p.stage.tel}</a>` : '-'}</dd><dt>Service</dt><dd>${p.stage.service || '-'}</dd><dt>Tuteur</dt><dd>${p.stage.tuteur || '-'}</dd><dt>Horaires</dt><dd>${p.stage.horaires || '-'}</dd><dt>Professeur</dt><dd>${p.stage.referent || '-'}${p.stage.referent_email && html`<br><a href="mailto:${p.stage.referent_email}">${p.stage.referent_email}</a>`}</dd></dl>${p.stage.lat != null && html`<button data-a="trajet" data-id="${p.id}">Calculer mon temps de trajet</button><div id="trajet-${p.id}"></div>`}` : html`<p>Pas encore de stage confirmé.</p>`}</section>`)}
    <section><h2>Mes recherches</h2><p>Note chaque structure contactée : tes professeurs le voient et n'appelleront pas au même endroit.</p><button class="fort" data-a="demarche">J'ai contacté une structure</button>
      <ul class="fil simple">${V.demarches.map((d) => html`<li><b>${d.structure_libre}</b> : ${RESULTATS[d.resultat]} <small>${quand(d.le)}</small>${d.note && html`<br>${d.note}`}</li>`)}</ul></section>`;
}
const rendre = () => { page.innerHTML = String(html`${V.type === 'tuteur' ? tuteur() : eleve()}<footer><p class="doux">Cette page est personnelle, ne partagez pas son lien. Les informations sont réservées à l'équipe du lycée.</p></footer>`); };
const opt = (o) => Object.entries(o);
const ACTIONS = {
  arrivee: () => agir({ action: 'arrivee' }, 'Merci, le lycée est prévenu'),
  absence: () => formulaire({ titre: 'Signaler une absence', ok: 'Envoyer', champs: [{ n: 'debut', l: 'Premier jour', t: 'date', requis: true, min: V.debut, max: V.fin, v: V.jour > V.fin ? V.fin : V.jour }, { n: 'jours', l: 'Nombre de jours', t: 'number', min: 1, max: 60, v: 1, requis: true }], async valider(o) { V = await api('POST', `portail/${jeton}`, { action: 'absence', ...o }); rendre(); } }),
  rappel: () => formulaire({ titre: 'Être rappelé(e)', ok: 'Envoyer', champs: [{ n: 'texte', l: 'À quel sujet, et quand vous joindre ?', t: 'zone' }], async valider(o) { V = await api('POST', `portail/${jeton}`, { action: 'rappel', ...o }); rendre(); } }),
  bilan: () => formulaire({ titre: `Bilan ${de(V.eleve)}`, ok: 'Envoyer', large: true, champs: [...opt(CRITERES).map(([k, l]) => ({ n: k, l, t: 'boutons', o: opt(NOTES), v: V.bilan?.notes[k] })), { n: 'commentaire', l: 'Commentaire', t: 'zone', v: V.bilan?.commentaire }], async valider({ commentaire, ...notes }) { V = await api('POST', `portail/${jeton}`, { action: 'bilan', notes, commentaire }); rendre(); } }),
  demarche: () => formulaire({ titre: 'Structure contactée', ok: 'Enregistrer', champs: [{ n: 'structure', l: 'Nom et commune', requis: true, large: true, p: 'Crèche Les Lutins, Niort' }, { n: 'resultat', l: 'Réponse', t: 'boutons', o: opt(RESULTATS), requis: true }, { n: 'canal', l: 'Moyen', t: 'liste', o: opt(CANAUX) }, { n: 'periode_id', l: 'Pour', t: 'liste', nombre: true, o: V.periodes.filter((p) => p.fin >= V.jour).map((p) => [p.id, `${p.nom} (${court(p.debut)})`]) }, { n: 'note', l: 'Nom et téléphone de la personne', t: 'zone', lignes: 2 }], async valider(o) { V = await api('POST', `portail/${jeton}`, { action: 'demarche', ...o }); rendre(); } }),
  trajet: (b) => formulaire({ titre: 'Mon temps de trajet', ok: 'Calculer', champs: [{ n: 'adresse', l: 'Adresse de départ', requis: true, large: true, p: '12 rue des Lilas 79000 Niort', a: "Elle sert au calcul et n'est pas enregistrée." }], async valider(o) { const r = await api('POST', `portail/${jeton}`, { action: 'trajet', periode_id: Number(b.dataset.id), ...o }); document.querySelector(`#trajet-${b.dataset.id}`).innerHTML = String(html`<p class="doux">Depuis ${r.depart}</p><ul class="trajets">${r.tc && html`<li><b>${duree(r.tc.minutes)}</b> en transports <small>${r.tc.lignes}</small></li>`}<li><b>${duree(r.voiture)}</b> en voiture</li><li><b>${duree(r.velo)}</b> à vélo (estimation)</li><li><b>${duree(r.pied)}</b> à pied</li></ul>`); } }),
};
document.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (b) ACTIONS[b.dataset.a]?.(b); });
try { V = await api('GET', `portail/${jeton}`); rendre(); } catch (e) { page.innerHTML = String(html`<p class="attente">${e.message}</p>`); }
