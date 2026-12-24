// Impression des documents et exports.
import { html, formulaire, csv, telecharger, avis, num } from './lib.js';
import { E, I, nomE, nomClasse, nomU, variables, texteModele, etatStage, ETATS, jalon, jAbsence, presence, limiteAllocation, adresse, prevus } from './etat.js';
import { ETAPES, PUBLICS, semaines, plusJours, joursOuvres } from './regles.js';

const DOCS = { convention: 'Fiche pour la convention', famille: 'Lettre aux familles', visite: 'Grille de visite', attestation: 'Attestation de stage' };
export function imprimer(liste) {
  if (!liste.length) { avis('Aucun stage à imprimer', { erreur: true }); return; }
  formulaire({
    titre: liste.length > 1 ? `Documents pour ${liste.length} stages` : 'Documents', ok: 'Imprimer ou enregistrer en PDF',
    intro: html`<p>Les textes se modifient dans Réglages, Modèles.</p>`,
    champs: [{ n: 'docs', l: 'Documents', t: 'cases', o: Object.entries(DOCS), v: ['convention'] }],
    async valider(o) {
      if (!o.docs.length) return false;
      document.querySelector('#papier').innerHTML = String(html`${liste.flatMap((a) => o.docs.map((cle) => {
        const m = texteModele(cle, variables({ structure: I.structures.get(a.structure_id), affectation: a, periode: I.periodes.get(a.periode_id) }));
        return html`<article><h1>${m.objet}</h1><div>${m.texte}</div></article>`;
      }))}`);
      setTimeout(() => window.print(), 60);
    },
  });
}

export function exporterStages(p, liste) {
  const l = liste.map((a) => {
    const e = I.eleves.get(a.eleve_id), s = I.structures.get(a.structure_id);
    return [e.nom, e.prenom, nomClasse(e), s.nom, adresse(s), s.tel, a.service, PUBLICS[a.public], a.tuteur_nom, a.tuteur_tel, a.tuteur_email, nomU(a.referent_id), ETATS[etatStage(a)],
      ...Object.keys(ETAPES).map((k) => num(jalon(a, k)?.le)), semaines(p), String(jAbsence(a)).replace('.', ','), String(presence(a)).replace('.', ',')];
  });
  telecharger(`stages-${p.nom.replace(/[^\w-]+/g, '-')}.csv`, csv([['Nom', 'Prénom', 'Classe', 'Structure', 'Adresse', 'Téléphone', 'Service', 'Public', 'Tuteur', 'Tél. tuteur', 'E-mail tuteur', 'Référent', 'État', ...Object.values(ETAPES), 'Semaines', "Jours d'absence", 'Jours de présence'], ...l]));
}

// Allocation de PFMP : de quoi remplir ApLyPro, stage par stage (jours effectués d'après l'attestation, ou calculés).
export function exporterAllocation(p, liste) {
  const f = (x) => (x == null ? '' : String(x).replace('.', ','));
  const l = liste.map((a) => {
    const e = I.eleves.get(a.eleve_id), s = I.structures.get(a.structure_id), att = jalon(a, 'attestation');
    return [e.nom, e.prenom, nomClasse(e), p.nom, num(p.debut), num(p.fin), s.nom, f(joursOuvres(p.debut, p.fin)), f(jAbsence(a)), f(presence(a)), a.jours_effectues != null ? 'attestation' : 'calcul', att ? num(att.le) : 'non', num(limiteAllocation(p))];
  });
  telecharger(`allocation-${p.nom.replace(/[^\w-]+/g, '-')}.csv`, csv([['Nom', 'Prénom', 'Classe', 'Période', 'Début', 'Fin', 'Structure', 'Jours ouvrés', "Jours d'absence", 'Jours effectués', 'Jours : source', 'Attestation reçue le', 'Saisie avant le'], ...l]));
}

export function exporterVisites() {
  const ech = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/([,;])/g, '\\$1').replace(/\n/g, '\\n');
  const jour = (s) => s.replace(/-/g, '');
  const v = E.affectations.flatMap((a) => prevus(a).filter((x) => (x.user_id || a.referent_id) === E.moi.id).map((x) => ({ a, x })));
  if (!v.length) { avis('Aucune visite prévue à votre nom. Prévoyez-en depuis « Mes visites ».', { erreur: true }); return; }
  avis('Ouvrez le fichier téléchargé : Outlook, Google Agenda ou l’agenda du téléphone l’ajoutent à votre agenda.');
  const maintenant = new Date().toISOString().replace(/[-:]|\.\d+/g, '');
  const corps = v.map(({ a, x }) => {
    const s = I.structures.get(a.structure_id);
    return ['BEGIN:VEVENT', `UID:suivi-${x.id}@prostage`, `DTSTAMP:${maintenant}`, `DTSTART;VALUE=DATE:${jour(x.prevu_le)}`, `DTEND;VALUE=DATE:${jour(plusJours(x.prevu_le, 1))}`, `SUMMARY:${ech(`${x.type === 'visite' ? 'Visite' : 'Suivi'} de stage : ${nomE(I.eleves.get(a.eleve_id))}`)}`, `LOCATION:${ech(`${s.nom}, ${adresse(s)}`)}`, `DESCRIPTION:${ech([s.tel, a.tuteur_nom].filter(Boolean).join(' - '))}`, 'END:VEVENT'];
  });
  telecharger('visites.ics', ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Prostage//FR', ...corps.flat(), 'END:VCALENDAR', ''].join('\r\n'), 'text/calendar');
}
