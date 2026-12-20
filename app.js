{
/* ===== RÉGLAGES =====
   SOURCE : adresse de la liste des vidéos.
   Aujourd'hui : le fichier videos.csv du site.
   Plus tard : l'adresse « Publier sur le Web » (format CSV) du tableau Google Sheets. */
const SOURCE = 'videos.csv';
const VIDEO_ACCUEIL = '548';
const SOUS_THEMES_ORDRE = null; // null = ordre par nombre de vidéos

let modeAccueil = 'recent';
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const MOIS = ['janv.','févr.','mars','avr.','mai','juin','juil.','août','sept.','oct.','nov.','déc.'];

let videos = [];
const etat = { mot:'', theme:'', sous:'', annee:'', duree:'', ordre:'recent' };
const simple = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

if (!/github\.io$/.test(location.hostname)) $('apercu').hidden = false;

/* ----- Lecture du tableau (accepte ; ou , comme séparateur) ----- */
function lireCSV(texte){
  texte = texte.replace(/^\uFEFF/, '');
  const premiere = texte.split(/\r?\n/, 1)[0];
  const sep = (premiere.split(';').length >= premiere.split(',').length) ? ';' : ',';
  const lignes = []; let ligne = [], champ = '', guil = false;
  for (let i = 0; i < texte.length; i++){
    const c = texte[i];
    if (guil){
      if (c === '"' && texte[i+1] === '"'){ champ += '"'; i++; }
      else if (c === '"') guil = false;
      else champ += c;
    } else if (c === '"') guil = true;
    else if (c === sep){ ligne.push(champ); champ = ''; }
    else if (c === '\n' || c === '\r'){
      if (c === '\r' && texte[i+1] === '\n') i++;
      ligne.push(champ); lignes.push(ligne); ligne = []; champ = '';
    } else champ += c;
  }
  if (champ !== '' || ligne.length){ ligne.push(champ); lignes.push(ligne); }
  const tete = lignes.shift().map(t => t.trim().toLowerCase());
  return lignes.filter(l => l.some(x => x.trim())).map(l => Object.fromEntries(tete.map((t, i) => [t, (l[i] ?? '').trim()])));
}

function secondes(d){
  const p = String(d).split(':').map(Number);
  if (p.some(isNaN) || p.length < 2) return null;
  return p.length === 3 ? p[0]*3600 + p[1]*60 + p[2] : p[0]*60 + p[1];
}
function groupeDuree(s){ if (s == null) return ''; return s < 60 ? '1' : s < 180 ? '2' : s < 600 ? '3' : '4'; }
function texteDuree(s){
  if (s == null) return '';
  const m = Math.floor(s/60), r = s % 60;
  return m ? (r ? `${m} min ${String(r).padStart(2,'0')}` : `${m} min`) : `${r} s`;
}
function texteDate(d){
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d);
  return m ? `${+m[3]} ${MOIS[+m[2]-1]} ${m[1]}` : d;
}
function nettoyer(v){ return !v || v === 'INCONNU' ? '' : v; }

/* ----- Lecteur Instagram (code d'intégration officiel de Meta) ----- */
let scriptInsta = null;
function chargerScriptInsta(){
  if (!scriptInsta) scriptInsta = new Promise((ok, ko) => {
    const s = document.createElement('script');
    s.src = 'https://www.instagram.com/embed.js'; s.async = true;
    s.onload = ok; s.onerror = ko; document.body.appendChild(s);
  });
  return scriptInsta;
}
function lienPropre(lien){ return lien.split('?')[0].replace(/\/?$/, '/'); }

function preparerLecteur(boite, v){
  boite.innerHTML = `<button type="button" class="demarrer"><img src="miniatures/${esc(v.numero)}.jpg" alt="" onerror="this.src='logo.png'"><span>▶ Lire la vidéo</span></button>
    <p class="note">La vidéo se lit avec le lecteur d'Instagram.</p>`;
  boite.querySelector('.demarrer').addEventListener('click', () => lancerLecteur(boite, v));
}
function lancerLecteur(boite, v){
  const lien = lienPropre(v.lien);
  boite.innerHTML = `<blockquote class="instagram-media" data-instgrm-captioned data-instgrm-permalink="${esc(lien)}?utm_source=ig_embed" data-instgrm-version="14" style="max-width:540px;width:100%;margin:0 auto;background:#fff;border-radius:12px">
    <a href="${esc(lien)}">Voir cette vidéo sur Instagram</a></blockquote>`;
  const secours = () => {
    if (boite.querySelector('iframe')) return;
    boite.innerHTML = `<p>Le lecteur d'Instagram ne peut pas s'afficher ici.</p>
      <p><a class="bouton" href="${esc(lien)}" target="_blank" rel="noopener">Voir la vidéo sur Instagram</a></p>`;
  };
  chargerScriptInsta().then(() => { window.instgrm?.Embeds.process(); setTimeout(secours, 6000); }).catch(secours);
}

/* ----- Fenêtre d'une vidéo ----- */
const fen = $('fenetre');
function ouvrir(v){
  $('fenetre-titre').textContent = v.titre || `Vidéo du ${texteDate(v.date)}`;
  $('fenetre-infos').textContent = [texteDate(v.date), texteDuree(v.s), v.theme, v.sous_theme].filter(Boolean).join(' · ');
  $('fenetre-description').textContent = v.description || '';
  $('fenetre-description').hidden = !v.description;
  $('fenetre-mots').textContent = v.mots_cles ? 'Mots-clés : ' + v.mots_cles : '';
  $('fenetre-mots').hidden = !v.mots_cles;
  const fb = nettoyer(v.lien_facebook);
  $('fenetre-liens').innerHTML = `<a href="${esc(lienPropre(v.lien))}" target="_blank" rel="noopener">Ouvrir sur Instagram</a>` +
    (fb ? `<a href="${esc(fb)}" target="_blank" rel="noopener">Voir aussi sur Facebook</a>` : '');
  lancerLecteur($('fenetre-lecteur'), v);
  if (fen.showModal) fen.showModal(); else fen.setAttribute('open', '');
}
function fermer(){ $('fenetre-lecteur').innerHTML = ''; fen.close ? fen.close() : fen.removeAttribute('open'); }
$('b-fermer').addEventListener('click', fermer);
fen.addEventListener('close', () => { $('fenetre-lecteur').innerHTML = ''; });
fen.addEventListener('click', e => { if (e.target === fen) fermer(); });

/* ----- Filtres et liste ----- */
function compter(liste, cle){
  const c = new Map();
  liste.forEach(v => { const val = v[cle]; (Array.isArray(val) ? val : [val]).forEach(x => { if (x) c.set(x, (c.get(x) || 0) + 1); }); });
  return [...c].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'fr'));
}
function options(select, paires, premier){
  select.innerHTML = `<option value="">${esc(premier)}</option>` + paires.map(([n, k]) => `<option value="${esc(n)}">${esc(n)} (${k})</option>`).join('');
}
/* Fiche (thème ou sous-thème) : nom, nombre de vidéos, dernière vidéo */
function carte(nom, liste, attributs){
  const k = liste.length;
  const tri = [...liste].sort((a, b) => b.date.localeCompare(a.date) || (+b.numero) - (+a.numero));
  const d = tri[0];
  const img = v => `<img src="miniatures/${esc(v.numero)}.jpg" alt="" loading="lazy" width="320" height="427" onerror="this.onerror=null;this.src='logo.png'">`;
  return `<li><button type="button" class="carte-theme" ${attributs}>
      <span class="ct-images">${tri.slice(0, 3).map(img).join('')}</span>
      <span class="ct-texte">
        <span class="ct-nom">${esc(nom)}</span>
        <span class="ct-nb">${k} vidéo${k > 1 ? 's' : ''}</span>
        <span class="ct-der">Dernière vidéo : ${esc(texteDate(d.date))}</span>
      </span></button></li>`;
}
function remplirFiltres(){
  const themes = compter(videos, 'themes');
  options($('f-theme'), themes, 'Tous les thèmes');
  $('sous-menu').innerHTML = themes.map(([n, k]) => {
    const sous = sousThemesDe(n);
    return `<li${sous.length ? ' class="a-sous"' : ''}><button type="button" data-theme="${esc(n)}">${esc(n)} <span class="sm-nb">${k}${sous.length ? ' ›' : ''}</span></button>` +
      (sous.length ? `<ul class="sous-menu-2">${sous.map(([s, l]) => `<li><button type="button" data-theme="${esc(n)}" data-sous="${esc(s)}">${esc(s)} <span class="sm-nb">${l.length}</span></button></li>`).join('')}</ul>` : '') + '</li>';
  }).join('');
  $('liste-themes').innerHTML = themes.map(([n, k]) => carte(n, videos.filter(v => v.themes.includes(n)), `data-theme="${esc(n)}"`)).join('');
  $('page-themes').innerHTML = $('liste-themes').innerHTML;
  $('nb-themes').textContent = themes.length + ' thèmes. Choisissez un thème.';
  const annees = [...new Set(videos.map(v => v.annee).filter(Boolean))].sort().reverse();
  $('f-annee').innerHTML = '<option value="">Toutes les années</option>' + annees.map(a => `<option>${esc(a)}</option>`).join('');
}
function majSousThemes(){
  const sous = compter(videos.filter(v => v.themes.includes(etat.theme)).map(v => ({ s: v.sousPaires.filter(p => p.t === etat.theme).map(p => p.s) })), 's');
  $('bloc-sous-theme').hidden = !etat.theme || !sous.length;
  sous.sort((x, y) => (x[0] === 'Autre') - (y[0] === 'Autre')); // « Autre » toujours en dernier
  options($('f-sous-theme'), sous, 'Tous les sous-thèmes');
  $('f-sous-theme').value = etat.sous;
}
function filtrer(){
  if (etat.playlist) return etat.playlist.numeros.map(n => videos.find(v => v.numero === n)).filter(Boolean);
  const mots = simple(etat.mot).split(/\s+/).filter(Boolean);
  return videos.filter(v =>
    mots.every(m => v.texte.includes(m)) &&
    (!etat.theme || v.themes.includes(etat.theme)) &&
    (!etat.sous || v.sousPaires.some(p => p.t === etat.theme && p.s === etat.sous)) &&
    (!etat.annee || v.annee === etat.annee) &&
    (!etat.duree || v.groupe === etat.duree)
  ).sort((a, b) => etat.ordre === 'vues' ? (b.vues ?? -1) - (a.vues ?? -1) || b.date.localeCompare(a.date)
    : (etat.ordre === 'recent' ? -1 : 1) * (a.date.localeCompare(b.date) || (+a.numero) - (+b.numero)));
}
let affichees = [];
function afficher(){
  affichees = filtrer();
  $('compte').textContent = affichees.length === 0 ? 'Aucune vidéo ne correspond à ces filtres.' : affichees.length === 1 ? '1 vidéo' : `${affichees.length} vidéos`;
  $('grille').innerHTML = affichees.map((v, i) => `<li><button type="button" class="fiche" data-i="${i}">
      <span class="vignette"><img src="miniatures/${esc(v.numero)}.jpg" alt="" loading="lazy" width="320" height="427" onerror="this.onerror=null;this.src='logo.png'"><span class="duree">${esc(texteDuree(v.s))}</span></span>
      <span class="corps">
        <span class="titre">${esc(v.titre || 'Vidéo du ' + texteDate(v.date))}</span>
        ${v.description ? `<span class="resume">${esc(v.description)}</span>` : ''}
        <span class="meta">${etat.playlist ? 'Partie ' + (i + 1) + ' · ' : ''}${esc(texteDate(v.date))}${etat.ordre === 'vues' && v.vues != null ? ' · ' + nombreFr(v.vues) + ' vues' : ''}</span>
        <span class="etiquettes">${v.themes.map(t => `<span class="pastille lien-theme" data-theme="${esc(t)}" title="Voir le thème « ${esc(t)} »">${esc(t)}</span>`).join('')}</span>
      </span></button></li>`).join('');
  $('b-ordre').textContent = { recent: "Ordre : plus récentes d'abord", ancien: "Ordre : plus anciennes d'abord", vues: "Ordre : plus vues d'abord" }[etat.ordre];
  ['f-mot', 'f-theme', 'f-sous-theme', 'f-annee', 'f-duree'].forEach(id => $(id).classList.toggle('actif', !!$(id).value));
}
$('grille').addEventListener('click', e => {
  const p = e.target.closest('.lien-theme');
  if (p) { // Clic sur une étiquette de thème : page du thème (ou sa liste s'il n'a pas de sous-thème)
    e.preventDefault(); const t = p.dataset.theme;
    location.hash = (sousThemesDe(t).length ? 'theme/' : 'liste/') + encodeURIComponent(t); return;
  }
  const b = e.target.closest('.fiche'); if (b) ouvrir(affichees[+b.dataset.i]);
});
let minuterie;
$('f-mot').addEventListener('input', e => { clearTimeout(minuterie); minuterie = setTimeout(() => { etat.mot = e.target.value; afficher(); }, 250); });
$('filtres').addEventListener('submit', e => { e.preventDefault(); etat.mot = $('f-mot').value; afficher(); $('f-mot').blur(); });
$('f-theme').addEventListener('change', e => { etat.theme = e.target.value; etat.sous = ''; majSousThemes(); afficher(); });
$('f-sous-theme').addEventListener('change', e => { etat.sous = e.target.value; afficher(); });
$('f-annee').addEventListener('change', e => { etat.annee = e.target.value; afficher(); });
$('f-duree').addEventListener('change', e => { etat.duree = e.target.value; afficher(); });
$('b-ordre').addEventListener('click', () => { etat.ordre = { recent: 'ancien', ancien: 'vues', vues: 'recent' }[etat.ordre]; afficher(); });
$('filtres').addEventListener('reset', () => { setTimeout(() => { Object.assign(etat, { mot:'', theme:'', sous:'', annee:'', duree:'' }); majSousThemes(); afficher(); }); });
$('sous-menu').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  b.blur(); const t = b.dataset.theme;
  if (b.dataset.sous) { location.hash = 'liste/' + encodeURIComponent(t) + '/' + encodeURIComponent(b.dataset.sous); return; }
  if (sousThemesDe(t).length) location.hash = 'theme/' + encodeURIComponent(t); else location.hash = 'liste/' + encodeURIComponent(t);
});
function voirVideos(theme, sous){
  Object.assign(etat, { mot:'', theme, sous: sous || '', annee:'', duree:'' });
  $('f-mot').value = ''; $('f-theme').value = etat.theme; $('f-annee').value = ''; $('f-duree').value = '';
  majSousThemes(); afficher(); allerAuxVideos();
}
function sousThemesDe(theme){
  const c = new Map();
  videos.forEach(v => v.sousPaires.forEach(p => { if (p.t === theme) { if (!c.has(p.s)) c.set(p.s, []); c.get(p.s).push(v); } }));
  return [...c].sort((a, b) => (a[0] === 'Autre') - (b[0] === 'Autre') || b[1].length - a[1].length || a[0].localeCompare(b[0], 'fr'));
}
for (const id of ['liste-themes', 'page-themes']) $(id).addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const t = b.dataset.theme;
  if (sousThemesDe(t).length) location.hash = 'theme/' + encodeURIComponent(t); else location.hash = 'liste/' + encodeURIComponent(t);
});
/* Pages « Voir les années » et « Voir une durée » : une fiche par année ou par durée */
const NOMS_DUREES = { '1':'Moins de 1 minute', '2':'De 1 à 3 minutes', '3':'De 3 à 10 minutes', '4':'Plus de 10 minutes' };
function remplirGroupes(type){
  let groupes;
  if (type === 'annees') {
    $('titre-groupes').textContent = 'Les années';
    groupes = [...new Set(videos.map(v => v.annee).filter(Boolean))].sort().reverse()
      .map(a => [a, videos.filter(v => v.annee === a), 'annee/' + a]);
  } else {
    $('titre-groupes').textContent = 'Les durées';
    groupes = Object.keys(NOMS_DUREES).map(k => [NOMS_DUREES[k], videos.filter(v => v.groupe === k), 'duree/' + k]).filter(g => g[1].length);
  }
  $('nb-groupes').textContent = type === 'annees' ? 'Choisissez une année.' : 'Choisissez une durée.';
  $('page-groupes').innerHTML = groupes.map(([n, l, lien]) => carte(n, l, `data-lien="${esc(lien)}"`)).join('');
}
$('page-groupes').addEventListener('click', e => { const b = e.target.closest('button'); if (b) location.hash = b.dataset.lien; });
/* Page d'un thème : la liste de ses sous-thèmes */
function remplirPageTheme(theme){
  const liste = videos.filter(v => v.themes.includes(theme));
  $('titre-theme').textContent = theme;
  $('nb-theme').textContent = `${liste.length} vidéo${liste.length > 1 ? 's' : ''}. Choisissez un sous-thème.`;
  $('liste-sous').innerHTML = sousThemesDe(theme).map(([s, l]) => carte(s, l, `data-theme="${esc(theme)}" data-sous="${esc(s)}"`)).join('');
  $('b-tout-theme').dataset.theme = theme;
}
$('liste-sous').addEventListener('click', e => { const b = e.target.closest('button'); if (b) location.hash = 'liste/' + encodeURIComponent(b.dataset.theme) + '/' + encodeURIComponent(b.dataset.sous); });
let motEnAttente = '';
$('recherche-theme').addEventListener('submit', e => {
  e.preventDefault(); motEnAttente = $('rt-mot').value.trim(); $('rt-mot').value = '';
  location.hash = 'liste/' + encodeURIComponent($('b-tout-theme').dataset.theme);
});
$('b-tout-theme').addEventListener('click', e => { location.hash = 'liste/' + encodeURIComponent(e.currentTarget.dataset.theme); });

/* ----- Loupe du menu : recherche depuis n'importe quelle page ----- */
/* « Voir plus » : affiche ou cache la suite de la présentation */
/* Flèches de la colonne de droite : tout en haut / tout en bas de la page */
const doux = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
$('b-haut').addEventListener('click', () => window.scrollTo({ top: 0, behavior: doux() }));
// La page peut s'allonger pendant le défilement (miniatures chargées au fur et à mesure) : on recommence jusqu'au vrai bas
$('b-bas').addEventListener('click', () => {
  const enBas = () => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'auto' });
  enBas(); [200, 600, 1200].forEach(t => setTimeout(enBas, t));
});
/* Interviews : description longue repliée, avec « Voir plus » */
document.querySelectorAll('#vue-interviews article.conf, #vue-conferences article.conf').forEach(art => {
  const lect = art.querySelector('.lecteur-yt') || art.querySelector('h2'); if (!lect) return;
  const desc = document.createElement('div'); desc.className = 'desc';
  while (lect.nextSibling) desc.appendChild(lect.nextSibling);
  art.appendChild(desc);
  if (desc.textContent.trim().length < 250) return;
  desc.classList.add('replie');
  const b = document.createElement('button'); b.type = 'button'; b.className = 'voir-plus'; b.textContent = 'Voir plus ▾';
  b.setAttribute('aria-expanded', 'false');
  b.addEventListener('click', () => {
    const ouvert = desc.classList.toggle('replie') === false;
    b.textContent = ouvert ? 'Voir moins ▴' : 'Voir plus ▾'; b.setAttribute('aria-expanded', ouvert);
  });
  art.appendChild(b);
});
/* Bouton « Menu » (téléphone) : ouvre ou ferme la liste des pages */
function fermerMenu(){ document.querySelector('.haut').classList.remove('menu-ouvert'); $('b-menu').setAttribute('aria-expanded', 'false'); }
$('b-menu').addEventListener('click', () => {
  const ouvrir = !document.querySelector('.haut').classList.contains('menu-ouvert');
  document.querySelector('.haut').classList.toggle('menu-ouvert', ouvrir); $('b-menu').setAttribute('aria-expanded', ouvrir);
});
$('menu-principal').addEventListener('click', e => { if (e.target.closest('a')) fermerMenu(); });
window.addEventListener('hashchange', fermerMenu);
$('b-loupe').addEventListener('click', () => {
  const ouvrir = $('barre-recherche').hidden;
  $('barre-recherche').hidden = !ouvrir; $('b-loupe').setAttribute('aria-expanded', ouvrir);
  if (ouvrir) $('r-mot').focus();
});
$('barre-recherche').addEventListener('submit', e => {
  e.preventDefault();
  const mot = $('r-mot').value.trim(); if (!mot) return;
  Object.assign(etat, { mot, theme:'', sous:'', annee:'', duree:'' });
  $('f-mot').value = mot; $('f-theme').value = ''; $('f-annee').value = ''; $('f-duree').value = '';
  majSousThemes(); afficher();
  $('barre-recherche').hidden = true; $('b-loupe').setAttribute('aria-expanded', 'false'); $('r-mot').value = '';
  allerAuxVideos();
});

/* ----- Pages : #accueil et #videos ----- */
function route(){
  let nom = location.hash.slice(1), theme = '';
  let sous = '', filtre = null;
  if (nom.startsWith('theme/')) { theme = decodeURIComponent(nom.slice(6)); nom = 'theme'; }
  else if (nom.startsWith('annee/') || nom.startsWith('duree/')) { const [k, val] = nom.split('/'); filtre = { [k]: decodeURIComponent(val || '') }; nom = 'liste'; }
  else if (nom.startsWith('playlist/')) { filtre = { playlist: nom.slice(9) }; nom = 'liste'; }
  else if (nom.startsWith('liste/')) { const m = nom.slice(6).split('/'); theme = decodeURIComponent(m[0] || ''); sous = decodeURIComponent(m[1] || ''); nom = 'liste'; }
  if (!['accueil','presentation','videos','themes','annees','durees','conferences','interviews','contact','theme','liste'].includes(nom)) nom = 'accueil';
  // Page « liste seule » (clic sur un sous-thème) : seulement les vidéos, sans la recherche ni les filtres
  const seule = nom === 'liste';
  $('vue-videos').classList.toggle('liste-seule', seule);
  $('retour-liste').hidden = !seule;
  if (etat.playlist && !(filtre && filtre.playlist)) { etat.playlist = null; if (videos.length) afficher(); }
  etat.playlist = null;
  $('bloc-playlists').hidden = true;
  $('vue-videos').classList.toggle('vue-playlist', !!(filtre && filtre.playlist));
  if (seule && filtre && filtre.playlist) {
    const p = playlists[+filtre.playlist];
    $('titre-videos').textContent = p ? p.nom : 'Playlist';
    $('retour-liste').querySelector('a').href = derniereListe;
    $('retour-liste').querySelector('a').textContent = '← Retour';
    if (p && videos.length) { etat.playlist = p; afficher(); }
  } else if (seule && filtre) {
    const annee = filtre.annee || '', duree = filtre.duree || '';
    $('titre-videos').textContent = annee ? 'Vidéos de ' + annee : (NOMS_DUREES[duree] || '');
    $('retour-liste').querySelector('a').href = annee ? '#annees' : '#durees';
    $('retour-liste').querySelector('a').textContent = annee ? '← Retour aux années' : '← Retour aux durées';
    if (videos.length) {
      Object.assign(etat, { mot:'', theme:'', sous:'', annee, duree });
      $('f-mot').value = ''; $('f-theme').value = ''; $('f-annee').value = annee; $('f-duree').value = duree;
      majSousThemes(); afficher();
    }
  } else if (seule) {
    $('titre-videos').textContent = sous || theme;
    const aSous = videos.length && sousThemesDe(theme).length;
    $('retour-liste').querySelector('a').href = aSous ? '#theme/' + encodeURIComponent(theme) : '#accueil';
    $('retour-liste').querySelector('a').textContent = aSous ? '← Retour à « ' + theme + ' »' : "← Retour à l'accueil";
    if (videos.length) {
      const mot = motEnAttente; motEnAttente = '';
      Object.assign(etat, { mot, theme, sous, annee:'', duree:'' });
      $('f-mot').value = mot; $('f-theme').value = theme; $('f-annee').value = ''; $('f-duree').value = '';
      majSousThemes(); afficher(); majPlaylists(theme, sous);
    }
    derniereListe = location.hash;
  } else $('titre-videos').textContent = nom === 'accueil' ? (modeAccueil === 'vues' ? 'Les vidéos les plus vues' : 'Les dernières vidéos') : 'Toutes les vidéos';
  if (nom === 'theme' && videos.length) {
    if (!videos.some(v => v.themes.includes(theme))) nom = 'accueil'; else remplirPageTheme(theme);
  }
  const accueilEtVideos = nom === 'accueil' || nom === 'videos';
  // Accueil : seulement les 10 dernières vidéos (sans filtres) + « Voir plus » ; #videos : page dédiée complète
  const apercu = nom === 'accueil';
  $('vue-videos').classList.toggle('apercu-accueil', apercu);
  $('voir-plus-videos').hidden = !apercu;
  const ordreAccueil = modeAccueil === 'vues' ? 'vues' : 'recent';
  if (apercu && videos.length && (etat.mot || etat.theme || etat.annee || etat.duree || etat.ordre !== ordreAccueil)) {
    Object.assign(etat, { mot:'', theme:'', sous:'', annee:'', duree:'', ordre:ordreAccueil }); $('filtres').reset();
    setTimeout(() => { majSousThemes(); afficher(); });
  }
  $('vue-accueil').hidden = nom !== 'accueil';
  $('bloc-themes-accueil').hidden = modeAccueil !== 'themes';
  $('vue-videos').hidden = (!accueilEtVideos && !seule) || (apercu && modeAccueil === 'themes');
  $('vue-theme').hidden = nom !== 'theme';
  $('vue-themes').hidden = nom !== 'themes';
  if ((nom === 'annees' || nom === 'durees') && videos.length) remplirGroupes(nom);
  $('vue-groupes').hidden = nom !== 'annees' && nom !== 'durees';
  $('vue-conferences').hidden = nom !== 'conferences';
  $('vue-contact').hidden = nom !== 'contact';
  $('vue-interviews').hidden = nom !== 'interviews';
  $('vue-presentation').hidden = nom !== 'presentation';
  for (const n of ['accueil','presentation','videos','themes','conferences','interviews','contact']){
    if (n === nom) $('nav-' + n).setAttribute('aria-current', 'page'); else $('nav-' + n).removeAttribute('aria-current');
  }
  window.scrollTo(0, 0);
}
/* Accueil : bascule « Dernières vidéos » / « Classement par thème » */

function choisirModeAccueil(m){
  modeAccueil = m;
  $('b-recent').setAttribute('aria-pressed', m === 'recent');
  $('b-par-theme').setAttribute('aria-pressed', m === 'themes');
  $('b-vues').setAttribute('aria-pressed', m === 'vues');
  $('bloc-themes-accueil').hidden = m !== 'themes';
  if (!$('vue-accueil').hidden) {
    $('vue-videos').hidden = m === 'themes';
    if (m !== 'themes') { etat.ordre = m === 'vues' ? 'vues' : 'recent'; afficher(); }
    $('titre-videos').textContent = m === 'vues' ? 'Les vidéos les plus vues' : 'Les dernières vidéos';
  }
}
$('b-recent').addEventListener('click', () => choisirModeAccueil('recent'));
$('b-par-theme').addEventListener('click', () => choisirModeAccueil('themes'));
$('b-vues').addEventListener('click', () => choisirModeAccueil('vues'));
function allerAuxVideos(){ if (location.hash === '#videos') route(); else location.hash = 'videos'; }
/* Lecteur YouTube : chargé seulement au clic (mode sans cookie de YouTube) */
document.querySelectorAll('.lecteur-yt').forEach(b => {
  const id = b.dataset.yt;
  b.classList.add('lecteur');
  // Vignette : copie locale (miniatures-yt/) si elle existe, sinon l'image de YouTube
  b.innerHTML = `<button type="button" class="demarrer"><img src="miniatures-yt/${esc(id)}.jpg" alt="" loading="lazy" width="480" height="360" onerror="if(!this.dataset.e){this.dataset.e=1;this.src='https://i.ytimg.com/vi/${esc(id)}/hqdefault.jpg'}else{this.onerror=null;this.src='logo.png'}"><span>${esc(b.dataset.texte || "▶ Voir l'enregistrement")}</span></button>
    <p class="note">La vidéo se lit avec le lecteur de YouTube. <a href="https://www.youtube.com/watch?v=${esc(id)}" target="_blank" rel="noopener">Ouvrir sur YouTube</a></p>`;
  b.querySelector('button').addEventListener('click', () => {
    b.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${esc(id)}?autoplay=1" title="Enregistrement de la conférence" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>
      <p class="note"><a href="https://www.youtube.com/watch?v=${esc(id)}" target="_blank" rel="noopener">Ouvrir sur YouTube</a></p>`;
  });
});
addEventListener('hashchange', route);

addEventListener('claude:export', e => e.detail.setRows('#grille', affichees.map(v => ({
  'Titre': v.titre, 'Description': v.description, 'Mots-clés': v.mots_cles, 'Date': v.date, 'Durée': texteDuree(v.s), 'Thème': v.theme, 'Sous-thème': v.sous_theme, 'Lien': lienPropre(v.lien)
}))));

/* ----- Playlists (séries et vidéos en plusieurs parties), lues dans playlists.csv ----- */
let playlists = [];
function playlistsDe(theme, sous){
  return playlists.map((p, i) => ({ p, i, liste: p.numeros.map(n => videos.find(v => v.numero === n)).filter(Boolean) }))
    .filter(o => o.liste.some(v => v.themes.includes(theme) && (!sous || v.sousPaires.some(x => x.t === theme && x.s === sous))));
}
function majPlaylists(theme, sous){
  const trouvees = theme ? playlistsDe(theme, sous) : [];
  $('bloc-playlists').hidden = !trouvees.length;
  $('liste-playlists').innerHTML = trouvees.map(o => carte(o.p.nom, o.liste, `data-playlist="${o.i}"`)).join('');
}
$('liste-playlists').addEventListener('click', e => { const b = e.target.closest('button'); if (b) location.hash = 'playlist/' + b.dataset.playlist; });
let derniereListe = '#accueil';
/* ----- Compteur : vidéos, durée totale, abonnés (abonnes.csv, rempli à la main) ----- */
let abonnes = [];
const nombreFr = n => n.toLocaleString('fr-FR');
function remplirCompteurs(){
  const total = videos.reduce((t, v) => t + (v.s || 0), 0);
  const h = Math.floor(total / 3600), m = Math.round((total % 3600) / 60);
  const cases = [[nombreFr(videos.length), 'vidéos'], [`${h} h ${String(m).padStart(2, '0')}`, 'de contenu']];
  const ab = abonnes.filter(a => a.n > 0);
  // Seul le total des abonnés est affiché (choix du 18/12/2026)
  if (ab.length) { const t = ab.reduce((t, a) => t + a.n, 0); cases.push([t >= 10000 ? (Math.round(t / 100) / 10).toLocaleString('fr-FR') + ' k' : nombreFr(t), 'abonnés au total']); }
  document.querySelectorAll('.compteur').forEach(c => {
    c.innerHTML = cases.map(([n, l]) => `<span class="case"><strong>${esc(n)}</strong><span>${esc(l)}</span></span>`).join('');
  });
}
fetch('abonnes.csv', { cache: 'no-cache' }).then(r => r.ok ? r.text() : '').then(t => {
  abonnes = t ? lireCSV(t).map(a => ({ nom: (a.plateforme || '').trim(), n: parseInt(String(a.abonnes || '').replace(/[^0-9]/g, ''), 10) || 0, aff: (a.affichage || '').trim() })) : [];
  if (videos.length) remplirCompteurs();
}).catch(() => {});
/* ----- Démarrage ----- */
route();
$('compte').textContent = 'Chargement de la liste…';
fetch(SOURCE, { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(r.status); return r.text(); }).then(t => {
  videos = lireCSV(t).filter(v => v.numero && v.lien).map(v => {
    v.titre = nettoyer(v.titre); v.theme = nettoyer(v.theme); v.sous_theme = nettoyer(v.sous_theme);
    // Plusieurs thèmes ou sous-thèmes possibles, séparés par « | » dans le tableau
    v.themes = v.theme.split('|').map(x => x.trim()).filter(Boolean); // Sous-thème écrit « Thème : Sous-thème » ; sans préfixe, il appartient à « Handicap et droits »
    v.sousPaires = v.sous_theme.split('|').map(x => x.trim()).filter(Boolean).map(x => { const i = x.indexOf(' : '); return i > 0 ? { t: x.slice(0, i).trim(), s: x.slice(i + 3).trim() } : { t: 'Handicap et droits', s: x }; });
    v.sous = v.sousPaires.map(p => p.s);
    v.theme = v.themes.join(' / '); v.sous_theme = v.sous.join(' / ');
    v.description = nettoyer(v.description); v.mots_cles = nettoyer(v.mots_cles);
    v.texte = simple([v.titre, v.theme, v.sous_theme, v.mots_cles, v.description, v.legende || ''].join(' ')); v.s = secondes(v.duree); v.groupe = groupeDuree(v.s); v.annee = (v.date || '').slice(0, 4); v.vues = /^\d+$/.test(v.vues || '') ? +v.vues : null;
    return v;
  });
  if ($('nb-total')) $('nb-total').textContent = videos.length;
  remplirCompteurs();
  remplirFiltres(); majSousThemes(); afficher();
  const pres = videos.find(v => v.numero === VIDEO_ACCUEIL);
  if (pres) preparerLecteur($('lecteur-accueil'), pres);
  fetch('playlists.csv', { cache: 'no-cache' }).then(r => r.ok ? r.text() : '').catch(() => '').then(t => {
    playlists = t ? lireCSV(t).filter(p => p.nom && p.numeros).map(p => ({ nom: p.nom.trim(), numeros: p.numeros.trim().split(/\s+/) })) : [];
    if (/^#(theme\/|liste\/|annee\/|duree\/|playlist\/|annees$|durees$)/.test(location.hash)) route();
  });
}).catch(() => {
  $('compte').textContent = "La liste des vidéos n'a pas pu être chargée. Réessayez plus tard.";
});
}
/* Adresse e-mail : on réduit la taille du texte jusqu'à ce qu'elle tienne sur une ligne (même si le téléphone agrandit le texte) */
function ajusterAdresses(){
  document.querySelectorAll('.adresse').forEach(a => {
    if (!a.offsetParent) return;
    a.style.fontSize = '';
    const dispo = a.parentElement.clientWidth;
    let t = parseFloat(getComputedStyle(a).fontSize);
    while (a.scrollWidth > dispo && t > 9){ t -= 0.5; a.style.fontSize = t + 'px'; }
  });
}
addEventListener('resize', ajusterAdresses);
addEventListener('hashchange', () => setTimeout(ajusterAdresses, 50));
setTimeout(ajusterAdresses, 300);
