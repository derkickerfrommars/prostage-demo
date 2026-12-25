// « Mon thème » : une couleur et un mode, propres à chaque appareil. Rien ne part au serveur.
const CLE = 'prostage-theme';
export const PALETTES = [
  ['lilas', 'Lilas', '#c8a6f6'], ['ocean', 'Océan', '#9fd8f5'], ['sapin', 'Sapin', '#a8e0b8'], ['peche', 'Pêche', '#ffc2a8'],
  ['soleil', 'Soleil', '#ffd96b'], ['bonbon', 'Bonbon', '#f9b4d4'], ['ardoise', 'Ardoise', '#c9d2e0'],
];
export const MODES = [['auto', 'Comme l’appareil'], ['clair', 'Clair'], ['sombre', 'Sombre']];
export function lireTheme() {
  try { return { palette: 'lilas', mode: 'auto', ...JSON.parse(localStorage.getItem(CLE)) }; } catch { return { palette: 'lilas', mode: 'auto' }; }
}
export function choisirTheme(o) {
  const t = { ...lireTheme(), ...o }, h = document.documentElement;
  try { localStorage.setItem(CLE, JSON.stringify(t)); } catch { /* sans mémoire : pour cette visite seulement */ }
  if (t.palette === 'lilas') delete h.dataset.palette; else h.dataset.palette = t.palette;
  h.style.colorScheme = t.mode === 'clair' ? 'light' : t.mode === 'sombre' ? 'dark' : '';
  return t;
}
