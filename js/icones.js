// Icônes au trait et pastilles d'initiales.
import { html } from './lib.js';

const TRACES = {
  accueil: html`<path d="m4 11 8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/>`,
  trouver: html`<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>`,
  trajets: html`<circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="6" r="2.5"/><path d="M8.5 18h6a3 3 0 0 0 0-6h-5a3 3 0 0 1 0-6h6"/>`,
  structures: html`<path d="M5 20V5a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v15M15 10h3a1 1 0 0 1 1 1v9M3 20h18M8.5 8h3M8.5 12h3M8.5 16h3"/>`,
  affecter: html`<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.5-3.8 3-6 6.500-6 1.300 0 2.400.3 3.400.8M15 17.500l2.200 2.200 4.300-4.700"/>`,
  suivre: html`<rect x="4" y="5" width="16" height="15" rx="2.5"/><path d="M4 10h16M8.500 3v4M15.500 3v4M9.500 15l1.800 1.800 3.200-3.600"/>`,
  eleves: html`<path d="M2.500 9.500 12 5l9.500 4.500L12 14zM6.500 11.800V16c0 1.400 2.500 2.700 5.500 2.700s5.500-1.300 5.500-2.700v-4.200"/>`,
  equipe: html`<circle cx="9" cy="8" r="3.200"/><path d="M3 19c.4-3.400 2.900-5.200 6-5.200s5.600 1.800 6 5.200M15.500 5.200a3 3 0 0 1 0 5.600M17.500 14c2 .5 3.200 2.200 3.500 5"/>`,
  reglages: html`<path d="M4 8h9.500M18.500 8H20M4 16h1.500M10.500 16H20"/><circle cx="16" cy="8" r="2.500"/><circle cx="8" cy="16" r="2.500"/>`,
  menu: html`<path d="M4 7h16M4 12h16M4 17h16"/>`,
  urgent: html`<circle cx="12" cy="12" r="8.500"/><path d="M12 7.500v5M12 16v.01"/>`,
  appel: html`<path d="M6.500 4h3L11 8 9 9.500a11 11 0 0 0 5.500 5.500l1.500-2 4 1.500v3a2 2 0 0 1-2 2A14 14 0 0 1 4.500 6a2 2 0 0 1 2-2z"/>`,
  convention: html`<path d="M6.500 3.500h7.500l4 4V20a.5.5 0 0 1-.5.500h-11A.5.5 0 0 1 6 20V4a.5.5 0 0 1 .500-.500zM14 3.500V8h4M9 12.500h6M9 16h4"/>`,
  tache: html`<circle cx="12" cy="12" r="8.500"/><path d="m8.500 12.200 2.400 2.400 4.800-5"/>`,
  eleve: html`<circle cx="12" cy="8" r="3.500"/><path d="M5 20c.6-4 3.400-6 7-6s6.400 2 7 6"/>`,
  tc: html`<rect x="5" y="3.500" width="14" height="13.500" rx="3"/><path d="M5 11.500h14M8.500 14.300v.01M15.500 14.300v.01M8 17l-2 3.500M16 17l2 3.500"/>`,
  voiture: html`<path d="M4 16.500v-4l2-5.500a1.500 1.500 0 0 1 1.400-1h9.200a1.500 1.500 0 0 1 1.400 1l2 5.500v4zM4 12.500h16M5.500 16.500V19M18.500 16.500V19M7.500 14.500v.01M16.500 14.500v.01"/>`,
  velo: html`<circle cx="5.500" cy="16" r="3.500"/><circle cx="18.500" cy="16" r="3.500"/><path d="M5.500 16 9 9h6l3.500 7M9 9l3.500 7H5.500M12.500 16 15 9l-.800-3h2.300M7.500 9H10"/>`,
};
TRACES.visites = html`<path d="M12 21s-6.500-5.600-6.500-11A6.500 6.500 0 0 1 18.500 10c0 5.400-6.500 11-6.500 11z"/><circle cx="12" cy="10" r="2.400"/>`;
TRACES.suivi = TRACES.suivre;
TRACES.aide = html`<circle cx="12" cy="12" r="9"/><path d="M9.6 9.3a2.5 2.5 0 0 1 4.9.7c0 1.7-2.5 2.1-2.5 3.7"/><path d="M12 17.2v.1"/>`;
export const icone = (n) => html`<svg class="icone" viewBox="0 0 24 24" aria-hidden="true">${TRACES[n]}</svg>`;
// La teinte dépend de la personne : on la reconnaît d'un écran à l'autre.
export const avatar = (p, petit) => (p ? html`<span class="avatar ${petit ? 'mini-a' : ''}" style="--a:${(p.id * 137 + 20) % 360}" aria-hidden="true">${p.prenom[0]}${p.nom[0]}</span>` : '');
