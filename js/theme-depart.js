// Lu avant l'affichage, pour éviter un éclair de l'ancien thème : les couleurs choisies sur cet appareil
// (Réglages, « Mon thème »). Le reste est dans theme.js.
try {
  const t = JSON.parse(localStorage.getItem('prostage-theme')) || {};
  const h = document.documentElement;
  if (t.palette && t.palette !== 'lilas') h.dataset.palette = t.palette;
  if (t.mode === 'clair' || t.mode === 'sombre') h.style.colorScheme = t.mode === 'clair' ? 'light' : 'dark';
} catch { /* sans mémoire : thème par défaut */ }
