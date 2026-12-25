import { html, long, pl, num } from '../lib.js';
import { E, I, nomU, triClasse } from '../etat.js';
import { FILIERES, NIVEAUX, PUBLICS, PERIODE_MIN_SEMAINES, semaines } from '../regles.js';
import { puce } from '../fiches.js';
import { PALETTES, MODES, lireTheme } from '../theme.js';

export function reglages() {
  const ad = E.moi.role === 'admin', l = E.lycee;
  return html`<h1>Réglages</h1>
  <section><div class="tete"><h2>Mon compte</h2><div class="boutons"><button data-a="profil">Modifier</button><button data-a="deconnexion">Se déconnecter</button></div></div><p>${nomU(E.moi.id)}, ${E.moi.email}</p></section>
  ${monTheme()}
  <section><div class="tete"><h2>Lycée</h2>${ad && html`<button data-a="lycee">Modifier</button>`}</div><p>${l.nom}<br>${[l.adresse, l.cp, l.ville].filter(Boolean).join(' ') || html`<b class="manquant">Adresse à compléter</b>`}${l.ville && l.lat == null ? html`<br><b class="manquant">Adresse introuvable sur la carte, vérifiez-la.</b>` : ''}</p></section>
  <section><div class="tete"><h2>Périodes de stage</h2><button data-a="periode" ${E.classes.length ? '' : html`disabled`}>Ajouter</button></div>${E.periodes.length ? html`<ul class="lignes">${E.periodes.map((p) => html`<li><span><b>${p.nom}</b>, du ${num(p.debut)} au ${num(p.fin)}, ${pl(semaines(p), 'semaine')}${semaines(p) < PERIODE_MIN_SEMAINES ? html` <b class="manquant">moins de ${PERIODE_MIN_SEMAINES} semaines</b>` : ''}<br><small>${p.classes.map((c) => I.classes.get(c)?.nom).filter(Boolean).join(', ') || 'aucune classe'}</small></span><button data-a="periode" data-id="${p.id}">Modifier</button></li>`)}</ul>` : html`<p class="doux">Aucune période.</p>`}</section>
  <section><div class="tete"><h2>Classes</h2><button data-a="classe">Ajouter</button></div><ul class="lignes">${[...E.classes].sort(triClasse).map((c) => html`<li><span><b>${c.nom}</b> ${puce(c.filiere)} ${NIVEAUX[c.niveau]}${c.pp_id && html`<br><small>Professeur principal : ${nomU(c.pp_id)}</small>`}</span><button data-a="classe" data-id="${c.id}">Modifier</button></li>`)}</ul></section>
  <section><div class="tete"><h2>Semaines obligatoires</h2>${ad && html`<button data-a="regles">Modifier</button>`}</div><ul class="lignes">${Object.entries(FILIERES).map(([k, n]) => html`<li><span><b>${n}</b> : ${E.regles[k].total} semaines sur trois ans<br><small>${E.regles[k].exigences.map((x) => `${x.nom} : ${x.semaines} semaines${x.niveaux?.length ? ` (${x.niveaux.map((y) => NIVEAUX[y].toLowerCase()).join(' et ')})` : ''}`).join(' ; ')}</small></span></li>`)}</ul><p class="doux">Valeurs de départ tirées de l'arrêté du 13 juin 2024 et du guide académique AEPA de Bordeaux (2026). Faites-les confirmer par votre DDFPT ou votre inspection : elles évoluent.</p></section>
  <section><h2>Modèles de textes</h2><ul class="lignes">${Object.entries(E.modeles).map(([k, m]) => html`<li><span>${m.nom}</span>${ad && html`<button data-a="modele" data-cle="${k}">Modifier</button>`}</li>`)}</ul></section>
  ${ad && html`<section><div class="tete"><h2>Comptes</h2><div class="boutons"><button data-a="inviter">Copier le lien d'invitation</button><button data-a="nouveau-code">Changer ce lien</button></div></div><ul class="lignes">${E.users.map((u) => html`<li><span><b>${nomU(u.id)}</b>${u.role === 'admin' && ', administrateur'}${!u.actif && ', désactivé'}<br><small>${u.email}</small></span><button data-a="compte" data-id="${u.id}">Gérer</button></li>`)}</ul></section>
  <section><div class="tete"><h2>Nouvelle année scolaire</h2>${ad && html`<button data-a="annee-suivante" ${E.classes.length ? '' : html`disabled`}>Passer à l'année suivante</button>`}</div><p class="doux">En septembre : les secondes passent en première, les premières en terminale, les terminales sont archivées. Les structures, les contacts et l'historique restent : on sait l'an prochain qui a accueilli nos élèves.</p></section>
  <section><h2>Données personnelles</h2><p>Archivez les élèves qui ont terminé leur formation, puis effacez définitivement leurs données. Les structures et l'historique des contacts restent.</p><button class="danger" data-a="purge">Effacer les élèves archivés</button></section>`}
  <section><h2>Sources</h2><p class="doux">Annuaire du ${long(E.annuaire.date)}, ${E.annuaire.total.toLocaleString('fr-FR')} structures : FINESS (Agence du Numérique en Santé, converti en CSV par Irréductix), Annuaire de l'éducation, Annuaire de l'administration (DILA), sous Licence Ouverte 2.0. Crèches et loisirs : Annuaire des entreprises, © contributeurs OpenStreetMap pour certains téléphones. Cartes, adresses et trajets : IGN Géoplateforme. En Île-de-France : crèches des Départements des Hauts-de-Seine, de la Seine-Saint-Denis et du Val-de-Marne et de Grand Paris Sud Est Avenir, équipements de la Ville de Paris, numéros des sites et guides des mairies, lieux d'OpenStreetMap (ODbL), horaires d'Île-de-France Mobilités (Licence Mobilités).</p></section>`;
}
export { PUBLICS };

// Propre à cet appareil : chacun choisit sans rien changer pour les collègues.
function monTheme() {
  const t = lireTheme();
  return html`<section><div class="tete"><h2>Mon thème</h2></div><p class="doux">Votre choix ne vaut que pour cet appareil : les collègues gardent le leur.</p>
    <div class="nuancier" role="group" aria-label="Couleur">${PALETTES.map(([k, n, c]) => html`<button data-a="theme" data-v="${k}" aria-pressed="${t.palette === k}" style="--c:${c}"><i></i>${n}</button>`)}</div>
    <div class="segments" role="group" aria-label="Clair ou sombre">${MODES.map(([k, n]) => html`<button data-a="theme-mode" data-v="${k}" aria-pressed="${t.mode === k}">${n}</button>`)}</div></section>`;
}
