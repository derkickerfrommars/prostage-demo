// Outils communs : gabarits échappés, appels serveur, fenêtres, dates.
import { versDate, aujourdhui, ecartJours } from './regles.js';

class Sur { constructor(s) { this.s = s; } toString() { return this.s; } }
const ECH = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const rendu = (v) => (v == null || v === false || v === true ? '' : v instanceof Sur ? v.s : Array.isArray(v) ? v.map(rendu).join('') : String(v).replace(/[&<>"']/g, (c) => ECH[c]));
// Tout ce qui est inséré est échappé, sauf un autre gabarit.
// Un booléen ne s'affiche pas, sauf dans un attribut aria-* où « true » et « false » ont un sens.
export const html = (m, ...v) => new Sur(m.reduce((s, x, i) => s + (typeof v[i - 1] === 'boolean' && /aria-[a-z]+="$/.test(m[i - 1]) ? v[i - 1] : rendu(v[i - 1])) + x));

export class ErreurApi extends Error { constructor(m, code, detail) { super(m); this.code = code; this.detail = detail; } }
export async function api(methode, chemin, corps) {
  let r;
  try {
    r = await fetch(`/api/${chemin}`, { method: methode, headers: corps ? { 'content-type': 'application/json' } : {}, body: corps && JSON.stringify(corps) });
  } catch { throw new ErreurApi('Pas de connexion au site. Vérifiez votre réseau.', 0); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new ErreurApi(j.erreur || 'Erreur du site', r.status, j.detail);
  return j;
}
export const poster = (chemin, corps = {}) => api('POST', chemin, corps);

/* ---------- Dates ---------- */
const F = (o) => new Intl.DateTimeFormat('fr-FR', o);
const COURT = F({ day: 'numeric', month: 'short' }), LONG = F({ day: 'numeric', month: 'long', year: 'numeric' }), NUM = F({ day: '2-digit', month: '2-digit', year: 'numeric' }), H = F({ hour: '2-digit', minute: '2-digit' });
export const court = (s) => (s ? COURT.format(versDate(s)) : '');
export const long = (s) => (s ? LONG.format(versDate(s)) : '');
export const num = (s) => (s ? NUM.format(versDate(s)) : '');
export const jourDe = (horodatage) => { const d = new Date(horodatage); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export function quand(horodatage) {
  const n = ecartJours(jourDe(horodatage), aujourdhui());
  const h = H.format(new Date(horodatage));
  return n === 0 ? `aujourd'hui ${h}` : n === 1 ? `hier ${h}` : n < 7 ? `il y a ${n} jours` : `le ${court(jourDe(horodatage))}`;
}
// « de Lucas », « d’Amina »
export const de = (nom) => `${/^[aeiouyàâäéèêëîïôöûüœ]/i.test(nom || '') ? 'd’' : 'de '}${nom}`;
export const pl = (n, mot, plusieurs = `${mot}s`) => `${n} ${n > 1 ? plusieurs : mot}`;
export const duree = (m) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`);
export const km = (n) => (n == null ? '' : n < 10 ? `${n.toFixed(1).replace('.', ',')} km` : `${Math.round(n)} km`);
export const sansAccent = (s) => (s || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/* ---------- Messages ---------- */
export function avis(texte, { erreur, action, libelle } = {}) {
  const b = document.querySelector('#avis');
  const d = document.createElement('div');
  d.className = erreur ? 'erreur' : '';
  d.setAttribute('role', erreur ? 'alert' : 'status');
  d.append(texte);
  if (action) {
    const x = document.createElement('button');
    x.textContent = libelle;
    x.onclick = () => { d.remove(); action(); };
    d.append(x);
  }
  b.append(d);
  // Trois messages au plus : les plus anciens laissent la place.
  while (b.children.length > 3) b.firstElementChild.remove();
  // Au-dessus d'une fenêtre ouverte, il faut remonter dans la couche supérieure.
  try { b.hidePopover?.(); b.showPopover?.(); } catch { /* affichage normal */ }
  setTimeout(() => { d.remove(); if (!b.children.length) try { b.hidePopover(); } catch { /* déjà fermé */ } }, erreur || action ? 9000 : 4000);
}
export async function essayer(f, reussite) {
  try {
    const r = await f();
    if (reussite) avis(reussite);
    return r ?? true;
  } catch (e) {
    if (!(e instanceof ErreurApi)) console.error(e);
    avis(e.message, { erreur: true });
    return null;
  }
}
export async function copier(texte, message = 'Copié') {
  try { await navigator.clipboard.writeText(texte); avis(message); } catch {
    formulaire({ titre: 'À copier', champs: [{ n: 't', l: 'Sélectionnez puis copiez', t: 'zone', v: texte, large: true }], ok: 'Fermer', valider() {} });
  }
}
export function telecharger(nom, contenu, type = 'text/csv;charset=utf-8') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([contenu], { type }));
  a.download = nom;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
// Une cellule commençant par = + - @ serait exécutée comme une formule par un tableur.
export const csv = (lignes) => `\uFEFF${lignes.map((l) => l.map((v) => { const s = String(v ?? ''); return `"${(/^[=+\-@\t]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`; }).join(';')).join('\r\n')}`;
export function lireCsv(texte) {
  const t = texte.replace(/^\uFEFF/, '');
  const un = t.split(/\r?\n/, 1)[0];
  const sep = ['\t', ';', ','].reduce((m, s) => (un.split(s).length > un.split(m).length ? s : m));
  const lignes = [[]];
  let v = '', dans = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (dans) { if (c === '"') { if (t[i + 1] === '"') { v += '"'; i++; } else dans = false; } else v += c; }
    else if (c === '"' && !v) dans = true;
    else if (c === sep) { lignes.at(-1).push(v.trim()); v = ''; }
    else if (c === '\n') { lignes.at(-1).push(v.trim()); v = ''; lignes.push([]); }
    else if (c !== '\r') v += c;
  }
  lignes.at(-1).push(v.trim());
  return lignes.filter((l) => l.some(Boolean));
}

/* ---------- Remplacement d'un morceau de page sans perdre la saisie ---------- */
export function remplacer(el, contenu) {
  const actif = document.activeElement;
  const garde = el.contains(actif) && actif.id ? { id: actif.id, d: actif.selectionStart, f: actif.selectionEnd } : null;
  const saisies = [...el.querySelectorAll('[data-garde]')].map((x) => [x.id, x.value]);
  const defile = [...el.querySelectorAll('[data-defile]')].map((x) => [x.id, x.scrollTop, x.scrollLeft]);
  const ouverts = [...el.querySelectorAll('details[id]')].map((x) => [x.id, x.open]);
  el.innerHTML = String(contenu);
  for (const [id, v] of saisies) { const x = document.getElementById(id); if (x) x.value = v; }
  for (const [id, h, g] of defile) { const x = document.getElementById(id); if (x) { x.scrollTop = h; x.scrollLeft = g; } }
  for (const [id, o] of ouverts) { const x = document.getElementById(id); if (x) x.open = o; }
  if (garde) {
    const x = document.getElementById(garde.id);
    x?.focus({ preventScroll: true });
    try { if (garde.d != null) x.setSelectionRange(garde.d, garde.f); } catch { /* champ sans curseur */ }
  }
}

/* ---------- Fenêtres de saisie ---------- */
const champ = (c) => {
  const i = `f-${c.n}`, r = c.requis ? 'required' : '';
  const v = c.v ?? '';
  if (c.t === 'titre') return html`<h3 class="large">${c.l}</h3>`;
  if (c.t === 'info') return html`<p class="large aide">${c.l}</p>`;
  if (c.t === 'cases') return html`<fieldset class="large"><legend>${c.l}</legend><div class="choix">${c.o.map(([k, l]) => html`<label><input type="checkbox" name="${c.n}" value="${k}" ${v.includes?.(k) ? html`checked` : ''}> ${l}</label>`)}</div>${c.a && html`<small>${c.a}</small>`}</fieldset>`;
  if (c.t === 'case') return html`<label class="large coche"><input type="checkbox" name="${c.n}" ${v ? html`checked` : ''}> ${c.l}</label>`;
  if (c.t === 'boutons') return html`<fieldset class="large"><legend>${c.l}</legend><div class="segments">${c.o.map(([k, l]) => html`<label><input type="radio" name="${c.n}" value="${k}" ${String(v) === String(k) ? html`checked` : ''} ${html`${c.requis ? 'required' : ''}`}><span>${l}</span></label>`)}</div></fieldset>`;
  const corps = c.t === 'zone' ? html`<textarea id="${i}" name="${c.n}" rows="${c.lignes || 4}" ${html`${r}`} placeholder="${c.p || ''}">${v}</textarea>`
    : c.t === 'liste' ? html`<select id="${i}" name="${c.n}" ${html`${r}`}>${c.vide != null && html`<option value="">${c.vide}</option>`}${c.o.map(([k, l]) => html`<option value="${k}" ${String(v) === String(k) ? html`selected` : ''}>${l}</option>`)}</select>`
    : html`<input id="${i}" name="${c.n}" type="${c.t || 'text'}" value="${v}" ${html`${r}`} placeholder="${c.p || ''}" ${c.min != null ? html`min="${c.min}"` : ''} ${c.max != null ? html`max="${c.max}"` : ''} autocomplete="${c.auto || 'off'}">`;
  return html`<div class="${c.large || c.t === 'zone' ? 'large' : ''}"><label for="${i}">${c.l}</label>${corps}${c.a && html`<small>${c.a}</small>`}</div>`;
};

export function lireFormulaire(f, champs) {
  const d = new FormData(f), o = {};
  for (const c of champs) {
    if (!c.n) continue;
    const v = d.get(c.n);
    o[c.n] = c.t === 'cases' ? d.getAll(c.n).map((x) => (c.nombres ? Number(x) : x)) : c.t === 'case' ? Boolean(v) : c.t === 'number' || c.nombre ? (v ? Number(v) : null) : v;
  }
  return o;
}

// valider(valeurs, forcer) : une erreur « conflit », « complet » ou « prise » propose de passer outre.
export function formulaire({ titre, intro, champs = [], ok = 'Enregistrer', valider, danger, apres, large }) {
  const d = document.createElement('dialog');
  d.className = `saisie ${large ? 'grande' : ''}`;
  d.innerHTML = String(html`<form method="dialog" novalidate><header><h2>${titre}</h2><button type="button" class="fermer" data-x aria-label="Fermer">×</button></header>
    <div class="corps">${intro && html`<div class="intro">${intro}</div>`}<div class="champs">${champs.map(champ)}</div><p class="refus" role="alert" hidden></p></div>
    <footer>${ok !== 'Fermer' && html`<button type="button" data-x>Annuler</button>`}<button class="${danger ? 'danger' : 'fort'}">${ok}</button></footer></form>`);
  document.body.append(d);
  const f = d.querySelector('form'), refus = d.querySelector('.refus'), bouton = d.querySelector('footer button:last-child');
  const fermer = () => { d.close(); d.remove(); };
  d.addEventListener('cancel', (e) => { e.preventDefault(); fermer(); });
  d.addEventListener('click', (e) => { if (e.target.closest('[data-x]')) fermer(); });
  async function envoyer(forcer) {
    if (!f.reportValidity()) return;
    bouton.disabled = true;
    refus.hidden = true;
    try {
      const garder = await valider(lireFormulaire(f, champs), forcer);
      if (garder !== false) fermer();
    } catch (e) {
      if (!(e instanceof ErreurApi)) console.error(e);
      refus.textContent = e.message;
      if (['conflit', 'complet', 'prise'].includes(e.detail)) {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = e.detail === 'conflit' ? 'Remplacer par ma version' : 'Continuer quand même';
        b.onclick = () => envoyer(true);
        refus.append(' ', b);
      }
      refus.hidden = false;
      refus.scrollIntoView({ block: 'nearest' });
    }
    bouton.disabled = false;
  }
  f.addEventListener('submit', (e) => { e.preventDefault(); envoyer(false); });
  d.showModal();
  apres?.(f, d);
  // Le curseur va dans le premier champ, pas sur la croix de fermeture.
  (f.querySelector('.champs :is(input, select, textarea):not([hidden])') || bouton).focus({ preventScroll: true });
  return d;
}
export const confirmer = (titre, texte, ok, f, danger = true) => formulaire({ titre, intro: html`<p>${texte}</p>`, ok, danger, valider: f });
