// Une seule carte, réutilisée d'un affichage à l'autre. Fond IGN.
import * as L from '../vendor/leaflet/leaflet-src.esm.js';
import { html } from './lib.js';

const boite = document.createElement('div');
boite.className = 'carte';
boite.setAttribute('aria-label', 'Carte des structures');
let carte, points, zone, trace, cadre = '';

function creer() {
  carte = L.map(boite, { zoomControl: true, preferCanvas: true }).setView([46.6, 2.4], 6);
  carte.attributionControl.setPrefix(false);
  L.tileLayer('https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2&STYLE=normal&FORMAT=image/png&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}', { maxZoom: 18, attribution: '© IGN Géoplateforme' }).addTo(carte);
  zone = L.layerGroup().addTo(carte);
  trace = L.layerGroup().addTo(carte);
  points = L.layerGroup().addTo(carte);
}

// marques : [{ lat, lon, couleur, rayon, titre, sous, action, id, carre }]
export function poser(emplacement, { marques, depart, iso, cle }) {
  emplacement.replaceWith(boite);
  if (!carte) creer();
  carte.invalidateSize();
  points.clearLayers();
  zone.clearLayers();
  trace.clearLayers();
  if (iso) L.geoJSON(iso, { style: { color: '#0c5a5e', weight: 2, fillOpacity: 0.1 }, interactive: false }).addTo(zone);
  for (const m of marques) {
    L.circleMarker([m.lat, m.lon], { radius: m.rayon || 7, color: '#fff', weight: 1.5, fillColor: m.couleur, fillOpacity: 0.95 })
      .bindPopup(String(html`<b>${m.titre}</b><br>${m.sous}<br><button data-a="${m.action}" data-id="${m.id}">${m.bouton || 'Ouvrir'}</button>`))
      .addTo(points);
  }
  if (depart) L.marker([depart.lat, depart.lon], { icon: L.divIcon({ className: 'depart', html: '', iconSize: [22, 22] }), title: depart.nom, keyboard: false }).bindPopup(String(html`<b>${depart.nom}</b>`)).addTo(points);
  // On recadre seulement quand la recherche change, pas à chaque mise à jour d'un collègue.
  if (cle !== cadre) {
    cadre = cle;
    const l = [...marques, ...(depart ? [depart] : [])].map((m) => [m.lat, m.lon]);
    if (l.length) carte.fitBounds(l, { padding: [30, 30], maxZoom: 14 });
  }
}
export function tracer(coords) {
  trace?.clearLayers();
  if (!coords?.length) return;
  const ligne = L.polyline(coords.map(([x, y]) => [y, x]), { color: '#e0452b', weight: 5, opacity: 0.85, interactive: false }).addTo(trace);
  carte.fitBounds(ligne.getBounds(), { padding: [30, 30] });
}

export function dansZone(p, geometrie) {
  const anneau = (a) => {
    let d = false;
    for (let i = 0, j = a.length - 1; i < a.length; j = i++) {
      const [xi, yi] = a[i], [xj, yj] = a[j];
      if (yi > p.lat !== yj > p.lat && p.lon < ((xj - xi) * (p.lat - yi)) / (yj - yi) + xi) d = !d;
    }
    return d;
  };
  const poly = (c) => anneau(c[0]) && !c.slice(1).some(anneau);
  return geometrie.type === 'Polygon' ? poly(geometrie.coordinates) : geometrie.coordinates.some(poly);
}
