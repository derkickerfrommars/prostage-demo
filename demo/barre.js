// Barre de la démonstration : didacticiel, changement de collègue, recueil des avis.
import { html, formulaire, confirmer, copier, avis, pl, poster } from '../js/lib.js';
import { COMPTES, VILLE } from './peupler.js';
import { ouvrirDidacticiel, reglerDidacticiel } from '../js/didacticiel.js';

const lire = (c, d) => { try { return JSON.parse(localStorage.getItem(`prostage-demo-${c}`)) ?? d; } catch { return d; } };
const ecrire = (c, v) => { try { localStorage.setItem(`prostage-demo-${c}`, JSON.stringify(v)); } catch { /* sans mémoire */ } };
const ECRANS = { accueil: 'Accueil', trouver: 'Trouver', trajets: 'Trajets', structures: 'Structures', affecter: 'Affecter', suivre: 'Suivre', eleves: 'Élèves', equipe: 'Équipe', reglages: 'Réglages', general: "L'ensemble du site" };
const GAIN = { beaucoup: 'Oui, beaucoup', peu: 'Un peu', non: 'Non' };

export function installerBarre({ ville, changerCompte, recommencer }) {
  const b = document.createElement('aside');
  b.id = 'barre-demo';
  b.setAttribute('aria-label', 'Démonstration');
  document.body.append(b);
  document.body.classList.add('demo');
  const dessiner = () => {
    const n = lire('avis', []).length;
    b.innerHTML = String(html`<p><b>Démonstration</b> <span>Données inventées, visibles par vous seul</span></p><div>
      <button data-d="didacticiel">Didacticiel</button><button data-d="comme">Voir comme…</button><button data-d="options">Ville (${ville})</button><button class="soleil" data-d="avis">Donner mon avis${n ? ` (${n})` : ''}</button></div>`);
  };
  dessiner();

  /* ---------- Avis ---------- */
  function donnerAvis() {
    const l = lire('avis', []), ici = location.hash.slice(1) || 'accueil';
    formulaire({
      titre: 'Votre avis', ok: 'Ajouter cet avis',
      intro: html`<p>Une remarque par écran, autant que vous voulez. Vous les enverrez ensemble à la fin.</p>`,
      champs: [
        { n: 'ecran', l: 'À propos de', t: 'liste', o: Object.entries(ECRANS), v: ECRANS[ici] ? ici : 'general', large: true },
        { n: 'gain', l: 'Est-ce que cela vous ferait gagner du temps ?', t: 'boutons', o: Object.entries(GAIN) },
        { n: 'bien', l: 'Ce qui vous serait utile', t: 'zone', lignes: 2 }, { n: 'manque', l: 'Ce qui manque, gêne ou n’est pas clair', t: 'zone', lignes: 3 },
      ],
      async valider(o) {
        if (!o.gain && !o.bien.trim() && !o.manque.trim()) { avis('Écrivez une remarque ou choisissez une réponse', { erreur: true }); return false; }
        ecrire('avis', [...lire('avis', []), o]);
        dessiner();
        avis('Avis ajouté', { libelle: 'Envoyer mes avis', action: envoyer });
      },
      apres(f, d) {
        if (!l.length) return;
        const x = document.createElement('button');
        x.type = 'button'; x.textContent = `Envoyer (${l.length})`;
        x.onclick = () => { d.remove(); envoyer(); };
        f.querySelector('footer').prepend(x);
      },
    });
  }
  function envoyer() {
    const l = lire('avis', []);
    const texte = (o) => [`Avis sur la démonstration Prostage`, o.nom && `De : ${o.nom}`, o.role && `Fonction : ${o.role}`, o.usage && `L'utiliserait : ${o.usage}`, '',
      ...l.flatMap((a) => [`- ${ECRANS[a.ecran]}`, a.gain && `  Gain de temps : ${GAIN[a.gain]}`, a.bien && `  Utile : ${a.bien}`, a.manque && `  À améliorer : ${a.manque}`, ''])].filter((x) => x != null && x !== false && x !== undefined).filter((x, i, t) => x !== '' || t[i - 1] !== '').join('\n');
    const roles = ['Enseignant ASSP', 'Enseignant Animation', 'Enseignement général', 'DDFPT, direction', 'Autre'], usages = ['Oui', 'Oui, avec des changements', 'Non'];
    formulaire({
      titre: `Envoyer ${pl(l.length, 'avis', 'avis')}`, ok: 'Ouvrir dans ma messagerie', large: true,
      intro: html`<p>Rien ne part automatiquement. Adressez le message à la personne qui vous a transmis ce lien.</p><ul>${l.map((a) => html`<li><b>${ECRANS[a.ecran]}</b> ${[a.gain && `gain de temps : ${GAIN[a.gain].toLowerCase()}`, a.bien, a.manque].filter(Boolean).join(' ; ')}</li>`)}</ul>`,
      champs: [{ n: 'usage', l: 'Utiliseriez-vous un tel site ?', t: 'boutons', o: usages.map((x) => [x, x]) }, { n: 'role', l: 'Vous êtes', t: 'liste', vide: 'Non précisé', o: roles.map((x) => [x, x]) }, { n: 'nom', l: 'Nom (facultatif)' }],
      async valider(o) { location.href = `mailto:?subject=${encodeURIComponent('Avis sur la démonstration Prostage')}&body=${encodeURIComponent(texte(o).replace(/\n/g, '\r\n'))}`; return false; },
      apres(f) {
        const val = () => Object.fromEntries(new FormData(f));
        const x = document.createElement('button');
        x.type = 'button'; x.textContent = 'Copier le texte'; x.onclick = () => copier(texte(val()), 'Avis copiés, à coller dans un message');
        const y = document.createElement('button');
        y.type = 'button'; y.className = 'supprimer'; y.textContent = 'Tout effacer'; y.onclick = () => { ecrire('avis', []); dessiner(); f.closest('dialog').remove(); };
        f.querySelector('footer').prepend(y, x);
      },
    });
  }

  const ACTIONS = {
    didacticiel: () => ouvrirDidacticiel(), avis: donnerAvis,
    comme: () => {
      formulaire({
        titre: 'Voir comme un collègue', ok: 'Changer ici', intro: html`<p>Pour voir le travail à plusieurs, ouvrez un second onglet : ce que vous faites dans l'un apparaît aussitôt dans l'autre.</p><p class="boutons">${COMPTES.map((c, i) => html`<a class="bouton" target="_blank" rel="noopener" href="?qui=${i + 1}${location.hash}">${c.prenom} dans un nouvel onglet</a>`)}</p>`,
        champs: [{ n: 'qui', l: 'Dans cet onglet', t: 'boutons', requis: true, o: COMPTES.map((c, i) => [i, c.prenom]), v: 0 }], async valider(o) { await changerCompte(Number(o.qui)); },
      });
    },
    options: () => {
      formulaire({
        titre: 'Placer la démonstration dans votre ville', ok: 'Installer', intro: html`<p>Les données de la démonstration repartent de zéro. Vos avis sont conservés.</p>`,
        champs: [{ n: 'q', l: 'Ville du lycée', requis: true, large: true, p: 'La Rochelle' }],
        async valider(o) { const r = await poster('adresse', { q: o.q }); await recommencer({ nom: r.nom, lat: r.lat, lon: r.lon }); },
        apres(f, d) { const x = document.createElement('button'); x.type = 'button'; x.textContent = `Remettre à zéro (${VILLE.nom})`; x.onclick = () => { d.remove(); confirmer('Tout recommencer', 'Vos essais dans la démonstration seront effacés.', 'Recommencer', () => recommencer()); }; f.querySelector('footer').prepend(x); },
      });
    },
  };
  document.addEventListener('click', (e) => { const x = e.target.closest('[data-d]'); if (x) ACTIONS[x.dataset.d]?.(); });

  // À la fin du tour, on demande l'avis ; quelques précisions propres à la démonstration.
  reglerDidacticiel({
    fin: (id) => id === 'decouverte' && (donnerAvis(), true),
    notes: {
      'decouverte:0': 'Ici, le lycée et les élèves sont inventés ; l’annuaire des structures, lui, est le vrai.',
      'decouverte:11': 'Pour voir le travail à plusieurs, « Voir comme… », en bas de l’écran, ouvre un second onglet au nom d’un collègue : ce que vous faites dans l’un apparaît dans l’autre.',
      'decouverte:12': 'En terminant, vous pourrez donner votre avis : c’est lui qui décidera de la suite.',
    },
  });

  if (!lire('vu', false) && !location.hash.startsWith('#didacticiel')) {
    ecrire('vu', true);
    formulaire({
      titre: 'Trouver des stages sans y passer ses soirées', ok: 'Faire le tour (5 min)',
      intro: html`<p>Prostage est un <b>projet à l'essai</b> pour les équipes ASSP et Animation : savoir qui appeler, placer les élèves, suivre les stages, et voir ce que font les collègues.</p>
        <p>Dans cette démonstration, le lycée, les élèves et les échanges sont inventés. Tout reste dans votre navigateur : cliquez partout, vous ne pouvez rien casser. <b>N'y saisissez pas de vrais élèves.</b></p><p>Votre avis décidera de la suite : le bouton est en bas de l'écran.</p>`,
      valider() { ouvrirDidacticiel('decouverte'); },
      apres(f) { f.querySelector('footer [data-x]').textContent = 'Explorer seul'; },
    });
  }
}
