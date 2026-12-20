import { html, pl, sansAccent } from '../lib.js';
import { E, I, ui, bilanEleve, nomE, triNom, triClasse, periode, stage, etatStage } from '../etat.js';
import { PUBLICS, NIVEAUX } from '../regles.js';
import { avatar } from '../icones.js';
import { barres, puce, etiquette } from '../fiches.js';

export function eleves() {
  const m = sansAccent(ui.filtres.eq), arch = ui.filtres.earch === '1', p = periode(), cl = ui.filtres.eclasse;
  const classes = [...E.classes].sort(triClasse);
  const l = E.eleves.filter((e) => Boolean(e.archive) === arch && (!m || sansAccent(nomE(e)).includes(m))).sort(triNom);
  return html`<div class="tete"><h1>Élèves</h1><div class="boutons"><button class="fort" data-a="import-eleves" ${E.classes.length ? '' : html`disabled`}>Importer une liste</button><button data-a="eleve" ${E.classes.length ? '' : html`disabled`}>Ajouter un élève</button><button data-a="classe">Ajouter une classe</button></div></div>
  ${!E.classes.length ? html`<p class="vide">Commencez par créer une classe.</p>` : html`<div class="filtres"><input id="el-q" type="search" data-i="filtre" data-n="eq" value="${ui.filtres.eq || ''}" placeholder="Nom d'un élève" aria-label="Rechercher"><select id="el-classe" data-c="filtre" data-n="eclasse" aria-label="Classe"><option value="">Toutes les classes</option>${classes.map((c) => html`<option value="${c.id}" ${String(c.id) === cl ? html`selected` : ''}>${c.nom}</option>`)}</select><select id="el-arch" data-c="filtre" data-n="earch" aria-label="Archives"><option value="">Élèves actuels</option><option value="1" ${arch ? html`selected` : ''}>Archives</option></select></div>
  ${classes.filter((c) => !cl || String(c.id) === cl).map((c) => { const es = l.filter((e) => e.classe_id === c.id); if (!es.length && (m || arch)) return ''; return html`<section class="classe"><div class="tete"><h2>${c.nom} ${puce(c.filiere)} <small>${NIVEAUX[c.niveau]}, ${pl(es.length, 'élève')}</small></h2><div class="boutons"><button data-a="liens-classe" data-id="${c.id}">Copier les liens des élèves</button><button data-a="classe" data-id="${c.id}">Modifier</button></div></div>
    <div class="scroll"><table class="large"><thead><tr><th>Élève</th><th>Commune</th><th>Vœux</th><th>Semaines de stage</th><th>${p?.classes.includes(c.id) ? p.nom : ''}</th></tr></thead><tbody>${es.map((e) => { const a = p && stage(e.id, p.id); return html`<tr><td><span class="qui">${avatar(e)}<button class="lien" data-a="fiche" data-type="eleve" data-id="${e.id}">${nomE(e)}</button></span></td><td>${e.ville || html`<span class="manquant">à compléter</span>`}${e.ville && e.lat == null ? html`<small class="doux">non localisée</small>` : ''}</td><td>${e.voeux.map((v) => PUBLICS[v]).join(', ') || '-'}</td><td>${barres(bilanEleve(e))}</td><td>${p?.classes.includes(c.id) && etiquette(etatStage(a))}</td></tr>`; })}</tbody></table></div></section>`; })}`}`;
}
