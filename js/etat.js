// Données du lycée et tout ce qu'on en déduit (avancement, alertes, textes).
import { api, de } from './lib.js';
import { ETAPES_AVANT, ETAPES, FILIERES, STATUTS, anneeScolaire, aujourdhui, plusJours, ecartJours, semaines, phase, parcours, joursOuvres, distance, remplir } from './regles.js';

export let E = null;
export let I = {};
export const ui = { periode: null, filtres: {} };

const par = (l, c) => Map.groupBy(l, (x) => x[c]);
export async function charger() {
  const e = await api('GET', 'etat');
  const index = (l) => new Map(l.map((x) => [x.id, x]));
  I = {
    users: index(e.users), classes: index(e.classes), eleves: index(e.eleves), periodes: index(e.periodes), structures: index(e.structures),
    berceaux: index(e.berceaux), affectations: index(e.affectations), refs: new Map(e.structures.filter((s) => s.ref).map((s) => [s.ref, s])),
    affEleve: par(e.affectations, 'eleve_id'), affPeriode: par(e.affectations, 'periode_id'), affStructure: par(e.affectations, 'structure_id'), affBerceau: par(e.affectations, 'berceau_id'),
    jalons: par(e.jalons, 'affectation_id'), suivis: par(e.suivis, 'affectation_id'), absences: par(e.absences, 'affectation_id'), bilans: new Map(e.bilans.map((b) => [b.affectation_id, b])),
    demStructure: par(e.demarches.filter((d) => d.structure_id), 'structure_id'), berStructure: par(e.berceaux, 'structure_id'), berPeriode: par(e.berceaux, 'periode_id'),
    numeros: new Map(e.numeros.map((n) => [n.ref, n])),
    commentaires: Map.groupBy(e.commentaires, (c) => `${c.entite}|${c.entite_id}`),
  };
  E = e;
  if (!I.periodes.has(ui.periode)) {
    const memo = Number(lireLocal('periode'));
    const p = I.periodes.get(memo) || e.periodes.find((x) => x.fin >= aujourdhui()) || e.periodes.at(-1);
    ui.periode = p?.id ?? null;
  }
}
export const lireLocal = (c) => { try { return localStorage.getItem(`prostage-${c}`); } catch { return null; } };
export const ecrireLocal = (c, v) => { try { localStorage.setItem(`prostage-${c}`, v); } catch { /* navigation privée */ } };

/* ---------- Noms ---------- */
// Le site peut être servi dans un sous-dossier (démonstration) : les liens partent de la page.
export const lienPortail = (jeton) => new URL((document.documentElement.dataset.portail || 's/') + jeton, location.href.split(/[?#]/)[0]).href;
export const lienSite = (ancre) => `${location.href.split(/[?#]/)[0]}#${ancre}`;
export const nomU = (id) => { const u = I.users.get(id); return u ? `${u.prenom} ${u.nom}` : ''; };
export const courtU = (id) => { const u = I.users.get(id); return u ? `${u.prenom} ${u.nom[0]}.` : ''; };
export const nomE = (e) => (e ? `${e.prenom} ${e.nom}` : '');
export const nomClasse = (e) => I.classes.get(e?.classe_id)?.nom || '';
export const actifs = () => E.users.filter((u) => u.actif);
export const periode = () => I.periodes.get(ui.periode);
// Une période concerne des classes, et parfois seulement certains de leurs élèves.
export const concerne = (p, e) => p.classes.includes(e.classe_id) && (!p.eleves?.length || p.eleves.includes(e.id));
export const elevesDe = (p) => (p ? E.eleves.filter((e) => !e.archive && concerne(p, e)).sort(triNom) : []);
export const triNom = (a, b) => a.nom.localeCompare(b.nom, 'fr') || a.prenom.localeCompare(b.prenom, 'fr');
// De la seconde à la terminale.
export const triClasse = (a, b) => '21T'.indexOf(a.niveau) - '21T'.indexOf(b.niveau) || b.filiere.localeCompare(a.filiere) || a.nom.localeCompare(b.nom, 'fr', { numeric: true });
export const stage = (eleveId, periodeId) => I.affEleve.get(eleveId)?.find((a) => a.periode_id === periodeId);
export const adresse = (s) => [s.adresse, [s.cp, s.ville].filter(Boolean).join(' ')].filter(Boolean).join(', ');

/* ---------- Avancement d'un stage ---------- */
export const jalon = (a, etape) => I.jalons.get(a.id)?.find((j) => j.etape === etape);
export const signee = (a) => ETAPES_AVANT.every((e) => jalon(a, e));
export const ETATS = { sans: 'Sans stage', propose: 'Placé, accord à confirmer', accord: 'Accord obtenu', pret: 'Convention signée', cours: 'En stage', fini: 'Terminé' };
export function etatStage(a) {
  if (!a) return 'sans';
  if (!jalon(a, 'accord')) return 'propose';
  const f = phase(I.periodes.get(a.periode_id));
  if (f === 'apres') return 'fini';
  if (!signee(a)) return 'accord';
  return f === 'pendant' ? 'cours' : 'pret';
}
export const jAbsence = (a) => (I.absences.get(a.id) || []).reduce((n, x) => n + x.jours, 0);
export const presence = (a) => { const p = I.periodes.get(a.periode_id); return a.jours_effectues ?? Math.max(0, joursOuvres(p.debut, p.fin) - jAbsence(a)); };
// Allocation de PFMP : l'état liquidatif part dans les deux mois après la fin de la période.
export const limiteAllocation = (p) => plusJours(p.fin, 61);
export const contacts = (a, type) => (I.suivis.get(a.id) || []).filter((s) => s.fait_le && (!type || s.type === type));
export const prevus = (a) => (I.suivis.get(a.id) || []).filter((s) => !s.fait_le && s.prevu_le);

export function bilanEleve(e) {
  const classe = I.classes.get(e.classe_id);
  const stages = (I.affEleve.get(e.id) || []).filter((a) => I.periodes.has(a.periode_id)).map((a) => ({ public: a.public, niveau: a.niveau, structure_id: a.structure_id, semaines: semaines(I.periodes.get(a.periode_id)) }));
  const b = parcours(classe?.filiere, stages, E.regles);
  const avant = e.semaines_avant || 0;
  return { ...b, fait: b.fait + avant, reste: Math.max(0, b.reste - avant), avant };
}

/* ---------- Structures ---------- */
export const reservee = (s) => (s.pris_par && Date.now() - Date.parse(s.pris_le) < E.duree_prise * 864e5 ? s.pris_par : null);
export const derniere = (s) => I.demStructure.get(s.id)?.at(-1);
export const relanceDue = (s) => { const d = derniere(s); return Boolean(d?.relance_le && d.relance_le <= aujourdhui() && ['prospect', 'partenaire'].includes(s.statut)); };
// Numéro à appeler pour un lieu de l'annuaire ou du carnet (`s`) : celui saisi par l'équipe passe avant celui de l'annuaire.
export function numero(x) {
  const n = I.numeros.get(x.ref);
  if (x.s?.tel) return { tel: x.s.tel, saisi: n?.tel === x.s.tel ? n : null };
  return n ? { tel: n.tel, saisi: n } : { tel: x.tel, origine: x.origine };
}
// Après un refus : faut-il la rappeler maintenant ? Pour une autre période que celle du refus, ou une autre année scolaire.
export const dernierRefus = (s) => (I.demStructure.get(s.id) || []).findLast((d) => d.resultat === 'non');
export function aRecontacter(s) {
  if (s.statut !== 'pause') return false;
  const d = dernierRefus(s), p = periode();
  if (!d) return true;
  return Boolean((s.autre_periode && p && d.periode_id !== p.id) || (s.autre_annee && anneeScolaire(d.le.slice(0, 10)) < anneeScolaire(aujourdhui())));
}
export function etatContact(s) {
  if (s.statut !== 'pause') return STATUTS[s.statut];
  const d = dernierRefus(s), p = d && I.periodes.get(d.periode_id);
  const quand = [s.autre_periode && 'pour une autre période', s.autre_annee && "l'année suivante"].filter(Boolean).join(' ou ');
  return `${aRecontacter(s) ? 'À recontacter maintenant' : 'A refusé'}${p ? ` (refus pour ${p.nom})` : ''}${quand && !aRecontacter(s) ? `, à recontacter ${quand}` : ''}`;
}
export const classeContact = (s) => (s.statut === 'partenaire' ? 'oui' : aRecontacter(s) ? 'attente' : ['pause', 'refus'].includes(s.statut) ? 'non' : '');
export const kmLycee = (s) => distance(E.lycee, s);
export function places(s, periodeId) {
  const l = (I.berStructure.get(s.id) || []).filter((b) => b.periode_id === periodeId);
  return { total: l.reduce((n, b) => n + b.places, 0), prises: l.reduce((n, b) => n + (I.affBerceau.get(b.id)?.length || 0), 0), berceaux: l };
}

/* ---------- Ce qui demande une action, du plus urgent au moins urgent ---------- */
export function alertes(filtreUser) {
  const l = [], J = aujourdhui();
  let periodeEnCours = null;
  const ajouter = (poids, type, texte, detail, lien, qui) => l.push({ poids, type, texte, detail, lien, qui, periode: periodeEnCours });
  for (const p of E.periodes) {
    periodeEnCours = E.periodes.length > 1 ? p.nom : null;
    const f = phase(p), avant = ecartJours(J, p.debut), apres = ecartJours(p.fin, J);
    if (avant > 60 || apres > 30) continue;
    for (const a of I.affPeriode.get(p.id) || []) {
      const e = I.eleves.get(a.eleve_id), s = I.structures.get(a.structure_id);
      if (!e || e.archive || !s) continue;
      const lien = `affectation:${a.id}`, nom = nomE(e), qui = a.referent_id;
      if (a.rappel_tuteur) ajouter(0, 'urgent', `${s.nom} demande à être rappelé`, `${nom} : ${a.rappel_tuteur}`, lien, qui);
      if (f === 'pendant') {
        if (!signee(a)) ajouter(1, 'urgent', `${nom} est en stage sans convention complète`, `Manque : ${ETAPES_AVANT.filter((x) => !jalon(a, x)).map((x) => ETAPES[x].toLowerCase()).join(', ')}`, lien, qui);
        if (!a.arrive_le && !contacts(a).length && ecartJours(p.debut, J) >= 2) ajouter(3, 'suivi', `Appel de début de stage à faire pour ${nom}`, `${s.nom}${s.tel ? `, ${s.tel}` : ''}`, lien, qui);
        if (!contacts(a, 'visite').length && !prevus(a).some((x) => x.type === 'visite') && ecartJours(p.debut, J) >= 5) ajouter(6, 'suivi', `Visite à programmer pour ${nom}`, `${s.nom}, ${s.ville || ''}`, lien, qui);
      } else if (f === 'avant' && avant <= 21) {
        if (!signee(a)) ajouter(avant <= 7 ? 2 : 5, avant <= 7 ? 'urgent' : 'convention', `Convention ${de(nom)} à terminer`, `Départ ${avant === 0 ? "aujourd'hui" : `dans ${avant} j`}. Manque : ${ETAPES_AVANT.filter((x) => !jalon(a, x)).map((x) => ETAPES[x].toLowerCase()).join(', ')}`, lien, qui);
        if (!a.referent_id) ajouter(5, 'suivi', `${nom} n'a pas d'enseignant référent`, `${p.nom}, ${s.nom}`, lien, null);
      } else if (f === 'apres' && !jalon(a, 'attestation') && jalon(a, 'accord')) { const reste = ecartJours(J, limiteAllocation(p)); ajouter(reste <= 15 ? 1 : 4, reste <= 15 ? 'urgent' : 'convention', `Attestation ${de(nom)} à récupérer`, `${s.nom}. Sans elle, pas d'allocation : saisie avant le ${limiteAllocation(p).split('-').reverse().slice(0, 2).join('/')}`, lien, qui); }
      for (const v of prevus(a)) if (v.prevu_le <= J) ajouter(2, 'suivi', `${v.type === 'visite' ? 'Visite prévue' : 'Contact prévu'} ${v.prevu_le === J ? "aujourd'hui" : 'et non noté'} : ${nom}`, s.nom, lien, v.user_id || qui);
    }
  }
  periodeEnCours = null;
  for (const s of E.structures) if (relanceDue(s)) ajouter(3, 'appel', `Relancer ${s.nom}`, [s.tel, derniere(s).note].filter(Boolean).join(' - '), `structure:${s.id}`, reservee(s) || derniere(s).user_id);
  for (const d of E.demarches) if (d.eleve_id && !d.traitee) ajouter(1, 'eleve', `${nomE(I.eleves.get(d.eleve_id))} a trouvé : ${d.structure_libre}`, [I.periodes.get(d.periode_id)?.nom, d.note].filter(Boolean).join(' - '), `demarche:${d.id}`, I.classes.get(I.eleves.get(d.eleve_id)?.classe_id)?.pp_id);
  for (const t of E.taches) if (!t.fait_le && (!t.echeance || t.echeance <= plusJours(J, 7))) ajouter(t.echeance && t.echeance < J ? 2 : 4, 'tache', t.titre, t.echeance ? `Pour le ${t.echeance.split('-').reverse().slice(0, 2).join('/')}` : '', `tache:${t.id}`, t.pour_id);
  return l.filter((x) => filtreUser === undefined || x.qui === filtreUser || x.qui == null).sort((a, b) => a.poids - b.poids);
}

/* ---------- Modèles de texte ---------- */
export function variables({ structure: s, affectation: a, periode: p, filiere }) {
  const d = (x) => (x ? x.split('-').reverse().join('/') : '');
  const l = E.lycee, e = a && I.eleves.get(a.eleve_id), r = a && I.users.get(a.referent_id), c = e && I.classes.get(e.classe_id), n = a ? jAbsence(a) : 0;
  return {
    lycee: l.nom, lycee_adresse: adresse(l), lycee_tel: l.tel, lycee_email: l.email, proviseur: l.proviseur, professeur: nomU(E.moi.id), professeur_email: E.moi.email,
    structure: s?.nom, structure_adresse: s && adresse(s), structure_tel: s?.tel, structure_siret: s?.siret, contact: [s?.contact_nom, s?.contact_fonction].filter(Boolean).join(', '),
    periode: p?.nom, debut: d(p?.debut), fin: d(p?.fin), semaines: p && semaines(p), filiere: c ? FILIERES[c.filiere] : filiere,
    eleve: nomE(e), de_eleve: e ? de(nomE(e)) : '', eleve_naissance: d(e?.naissance), eleve_adresse: e && adresse(e), eleve_tel: e?.tel, classe: c?.nom, service: a?.service,
    tuteur: a?.tuteur_nom, tuteur_fonction: a?.tuteur_fonction, tuteur_tel: a?.tuteur_tel, tuteur_email: a?.tuteur_email, horaires: a?.horaires,
    referent: r && `${r.prenom} ${r.nom}`, referent_email: r?.email, lien_tuteur: a && lienPortail(a.jeton),
    absences: a && (n ? `${String(n).replace('.', ',')} jour${n > 1 ? 's' : ''}` : 'aucune'), jours_presence: a && String(presence(a)).replace('.', ','), aujourdhui: d(aujourdhui()),
  };
}
export const texteModele = (cle, v) => ({ objet: remplir(E.modeles[cle].objet, v), texte: remplir(E.modeles[cle].texte, v) });
