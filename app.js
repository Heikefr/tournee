'use strict';
(() => {
  const VERSION = '1.1.1';
  const CLE = 'tournee.v1', CLE_EX = 'tournee.exemple', CLE_MODE = 'tournee.mode', CLE_VUE = 'tournee.vue';
  const $app = document.getElementById('app'), $toast = document.getElementById('toast'), $dlg = document.getElementById('dialogue');
  const C = Coeur;
  const iOS = /iPhone|iPad|iPod/.test(navigator.userAgent);
  const installee = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;

  /* ---------- Stockage : uniquement sur cet appareil ---------- */
  const lis = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
  const ecris = (k, v) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); return true; } catch { return false; } };
  let exemple = lis(CLE_MODE) === 'exemple';
  let illisible = false;
  const charge = () => {
    const brut = lis(exemple ? CLE_EX : CLE);
    if (!brut) return exemple ? Exemple(C.iso(new Date())) : C.vide();
    try { const e = C.nettoie(JSON.parse(brut)); if (e) return e; } catch { /* signalé plus bas */ }
    if (exemple) return Exemple(C.iso(new Date()));
    illisible = true;               // on n'écrase pas : la copie abîmée est mise de côté
    ecris(`${CLE}.abime`, brut);
    return C.vide();
  };
  let etat = charge();
  const sauve = (modifie = true) => {
    if (modifie) etat.modif = Date.now();
    if (!ecris(exemple ? CLE_EX : CLE, JSON.stringify(etat))) toast('Enregistrement impossible : la mémoire de l’iPhone est pleine.');
  };

  /* ---------- Contexte d'affichage ---------- */
  const auj = () => C.iso(new Date());
  const ui = { date: null, slot: 'm', ouverts: new Set(), note: null, form: null, q: '', carnet: null, complet: true, edition: null, rappel: true, mois: null, hcab: '', jour: null, jslot: 'm', jedit: false };
  let vue = 'prep', profondeur = 0, jourAffiche = auj();
  const defilements = {};

  const cabinet = (idc) => etat.cabinets.find((c) => c.id === idc) || null;
  const cabDuJour = (date) => cabinet(etat.choix[date]) || (etat.cabinets.length === 1 ? etat.cabinets[0] : null);
  const patient = (idp) => etat.patients.find((p) => p.id === idp) || null;
  const liste = (slot = ui.slot) => { const c = cabDuJour(ui.date); return c ? C.listeDe(etat, ui.date, c.id, slot) : []; };
  const enCours = (date) => { const c = cabDuJour(date), t = c && C.tour(etat, date, c.id); return !!t && !(t.m.fini && t.a.fini) && (t.prete || C.SLOTS.some((s) => Object.keys(t[s].faits).length > 0)); };
  const choisitJour = () => {
    const a = auj();
    ui.date = enCours(a) && new Date().getHours() < 21 ? a : C.plusJours(a, 1);
    const c = cabDuJour(ui.date), t = c && C.tour(etat, ui.date, c.id);
    ui.slot = t && t.m.fini ? 'a' : 'm';
    jourAffiche = a;
  };
  const nomRelatif = (d) => (d === auj() ? 'aujourd’hui' : d === C.plusJours(auj(), 1) ? 'demain' : C.jourNum(d));
  const nomSlot = (s) => (s === 'm' ? 'matin' : 'après-midi');

  /* ---------- Petites briques ---------- */
  const h = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const svg = (d, t = 20, e = 2.4, plus = '') => `<svg aria-hidden="true" width="${t}" height="${t}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${e}" stroke-linecap="round" stroke-linejoin="round" ${plus}>${d}</svg>`;
  const I = {
    retour: svg('<path d="M14.500 5.500L8 12l6.500 6.500"/>', 18, 2.8), suivant: svg('<path d="M9.500 5.500L16 12l-6.500 6.500"/>', 18, 2.8),
    poignee: svg('<path d="M4 8h16M4 16h16"/>'), bas: svg('<path d="M6 9.500l6 6 6-6"/>'), haut: svg('<path d="M6 14.500l6-6 6 6"/>'),
    ok: svg('<path d="M5 12.500l4.500 4.500L19 7.500"/>', 17, 3),
    carnet: svg('<circle cx="9" cy="8" r="3.500"/><path d="M2.500 20c.6-3.600 3.200-5.500 6.500-5.500s5.900 1.900 6.500 5.500"/><path d="M16 4.800a3.500 3.500 0 0 1 0 6.400M18.500 15.200c1.700.9 2.700 2.500 3 4.800"/>', 22, 2),
    reglages: svg('<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2.300"/><circle cx="8" cy="17" r="2.300"/>', 22, 2),
    histo: svg('<path d="M4 12a8 8 0 1 0 2.600-5.900L4 8.500M4 4v4.500h4.500M12 8v4.500l3 2"/>', 22, 2),
    gps: '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M20.500 3.500L3 10.700l7.700 2.600 2.600 7.700z"/></svg>',
    croix: svg('<path d="M7 7l10 10M17 7L7 17"/>', 18, 2.6),
    crayon: svg('<path d="M4 20l1-4.500L16.500 4 20 7.500 8.500 19z"/>', 17, 2.3), envoi: svg('<path d="M12 15V3.500M7.500 7.500L12 3l4.500 4.500M6 11.500H5V21h14v-9.500h-1"/>', 20, 2.3),
    fait: '<svg aria-hidden="true" width="28" height="28" viewBox="0 0 28 28" fill="none"><circle cx="14" cy="14" r="13" fill="#0E6B62"/><path d="M8 14.500l4 4 8-8.500" stroke="#fff" stroke-width="2.800" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    afaire: '<svg aria-hidden="true" width="28" height="28" viewBox="0 0 28 28" fill="none"><circle cx="14" cy="14" r="12.500" stroke="#5F8883" stroke-width="2.500"/></svg>',
  };
  const seg = (nom, val, choix, cl = '') => `<div class="seg ${cl}" role="group">${choix.map(([v, t]) => `<button type="button" data-a="seg" data-champ="${nom}" data-v="${v}" aria-pressed="${v === val}">${h(t)}</button>`).join('')}</div>`;
  const pluriel = (n, s, p) => `${n} ${n > 1 ? p || `${s}s` : s}`;
  const tags = (p, date) => {
    const r = [];
    if (p.avant) r.push(`<span class="tag h">avant ${C.heure(p.avant)}</span>`);
    if (p.duree === 'une') r.push(`<span class="tag d">${date === auj() ? 'aujourd’hui seulement' : date === C.plusJours(auj(), 1) ? 'demain seulement' : 'une seule fois'}</span>`);
    if (p.duree === 'jusqu') r.push(`<span class="tag d">${p.au === date ? 'dernier jour' : `jusqu’au ${C.dateCourte(p.au)}`}</span>`);
    if (p.m && p.a) r.push('<span class="tag">2 passages</span>');
    return r.length ? `<span class="tags">${r.join('')}</span>` : '';
  };

  let minuterie = 0;
  function toast(texte, action) {
    clearTimeout(minuterie);
    $toast.innerHTML = `<span>${h(texte)}</span>${action ? `<button type="button">${h(action.t)}</button>` : ''}`;
    if (action) $toast.querySelector('button').onclick = () => { $toast.classList.remove('vu'); action.f(); };
    $toast.classList.add('vu');
    minuterie = setTimeout(() => $toast.classList.remove('vu'), action ? 7000 : 3200);
  }
  /* Toute suppression passe par ici : on peut toujours revenir en arrière. */
  const avecAnnulation = (texte, f, puis = rendu) => {
    const avant = JSON.stringify(etat);
    f(); sauve(); puis();
    toast(texte, { t: 'Annuler', f: () => { etat = JSON.parse(avant); sauve(); rendu(); } });
  };

  let reponse = null;
  const fenetre = (html) => { if ($dlg.open) $dlg.close(); $dlg.innerHTML = `<div class="pile">${html}</div>`; $dlg.showModal(); };
  const ferme = (v = null) => { const r = reponse; reponse = null; if ($dlg.open) $dlg.close(); $dlg.innerHTML = ''; if (r) r(v); };
  const demande = (titre, texte, boutons) => new Promise((res) => {
    fenetre(`<h2>${h(titre)}</h2>${texte}<div class="actions">${boutons.map(([v, t, cl]) => `<button type="button" class="btn ${cl || ''}" data-a="repond" data-v="${v}">${h(t)}</button>`).join('')}</div>`);
    reponse = res;
  });
  $dlg.addEventListener('cancel', (e) => { e.preventDefault(); ferme(); });
  $dlg.addEventListener('click', (e) => { if (e.target === $dlg) ferme(); });

  /* ---------- Navigation (le geste « retour » de l'iPhone fonctionne aussi) ---------- */
  history.scrollRestoration = 'manual';
  const memoVue = () => ecris(CLE_VUE, JSON.stringify({ vue, date: ui.date, slot: ui.slot }));
  const va = (v) => { $toast.classList.remove('vu'); defilements[profondeur] = scrollY; profondeur++; vue = v; history.pushState({ vue, n: profondeur }, ''); memoVue(); rendu(); scrollTo(0, 0); };
  const accueil = () => { vue = 'prep'; history.replaceState({ vue, n: profondeur }, ''); memoVue(); rendu(); scrollTo(0, 0); };
  const recule = () => { if (profondeur > 0) history.back(); else accueil(); };
  addEventListener('popstate', (e) => {
    const s = e.state || { vue: 'prep', n: 0 };
    vue = s.vue; profondeur = s.n || 0;
    if (vue === 'form' && !ui.form) vue = 'prep';
    if (vue === 'jour' && !ui.jour) vue = 'histo';
    ui.jedit = false; ui.edition = null; if ($dlg.open) ferme();
    memoVue(); rendu(); scrollTo(0, defilements[profondeur] || 0);
  });

  /* ================= Écran 1 : préparer ================= */
  const enteteExemple = () => (exemple ? `<div class="bandeau"><span>Exemple, patients inventés</span><button type="button" data-a="quitte-exemple">Quitter</button></div>` : '');
  const rappelSauvegarde = () => {
    if (exemple || !ui.rappel || etat.patients.length < 5) return '';
    const jours = etat.sauvegarde ? Math.floor((Date.now() - etat.sauvegarde) / 864e5) : null;
    if (jours !== null && (jours < 7 || (etat.modif || 0) <= etat.sauvegarde)) return '';
    return `<div class="bandeau"><span>${jours === null ? 'Aucune sauvegarde pour l’instant' : `Dernière sauvegarde il y a ${jours} jours`}</span><button type="button" data-a="sauvegarder">Sauvegarder</button></div>`;
  };

  const lieuDe = (p) => [p.adresse, p.etage].filter(Boolean).join(', ');
  /* Sous le nom : l'adresse, ou à défaut les soins, pour s'y retrouver. */
  const sousNom = (p, slot) => { const x = p.adresse ? lieuDe(p) : [p.etage, C.phraseSoins(C.soinsDe(p, slot))].filter(Boolean).join(', '); return x ? `<span class="det">${h(x)}</span>` : ''; };
  const vuePrep = () => {
    const a = auj(), demain = C.plusJours(a, 1), date = ui.date, cab = cabDuJour(date), passe = date < a;
    const entete = `${enteteExemple()}<header class="tete"><div>
      <div class="jours" role="group" aria-label="Jour"><button type="button" data-a="jour" data-v="${a}" aria-pressed="${date === a}">Aujourd’hui</button><button type="button" data-a="jour" data-v="${demain}" aria-pressed="${date === demain}">Demain</button></div>
      <div class="date"><h1>${h(C.maj(C.jourLong(date)))}</h1><input type="date" data-i="date" value="${date}" aria-label="Choisir un autre jour"></div></div>
      <button type="button" class="icone" data-a="carnet" aria-label="Carnet des patients">${I.carnet}</button></header>`;
    const cabs = `<div class="cabs" role="group" aria-label="Cabinet">${etat.cabinets.map((c) => `<button type="button" class="cab c${c.couleur}" data-a="cab" data-v="${c.id}" aria-pressed="${!!cab && cab.id === c.id}">${cab && cab.id === c.id ? I.ok : ''}${h(c.nom)}</button>`).join('')}</div>`;
    if (!cab) return `${entete}${cabs}<div class="videtxt"><b>Quel cabinet ${h(nomRelatif(date))} ?</b><span>La liste des patients s’affiche ensuite.</span></div>`;

    const t = C.tour(etat, date, cab.id), l = liste(), bl = C.blocs(l), faits = t ? t[ui.slot].faits : {}, hors = C.blocs(C.retiresDe(etat, date, cab.id, ui.slot));
    const dernier = C.dernierJour(etat, cab.id, ui.slot, date);
    const info = passe ? 'Journée passée' : t && t[ui.slot].liste ? `Ordre du ${nomSlot(ui.slot)} enregistré` : dernier ? `Ordre du ${nomSlot(ui.slot)} repris du ${C.jourNum(dernier)}` : `Ordre du ${nomSlot(ui.slot)}`;
    const onglets = `<div class="onglets" role="group" aria-label="Demi-journée">${C.SLOTS.map((s) => `<button type="button" data-a="slot" data-v="${s}" aria-pressed="${s === ui.slot}">${s === 'm' ? 'Matin' : 'Après-midi'} · ${liste(s).length}</button>`).join('')}</div>`;
    const ligne = l.length ? `<div class="ligne"><span>${h(info)}</span>${passe ? '' : '<button type="button" class="lien" data-a="zero">Partir de zéro</button>'}</div>` : '';

    const poignee = (type, cle, nom) => (passe ? '' : `<button type="button" class="poignee" data-drag="${type}" data-a="position" data-type="${type}" data-cle="${h(cle)}" aria-label="Déplacer ${h(nom)}">${I.poignee}</button>`);
    const corps = bl.map((b, i) => {
      const complet = b.patients.every((p) => faits[p.id]), num = `<span class="num">${complet ? I.ok : i + 1}</span>`;
      if (b.patients.length === 1) {
        const p = b.patients[0];
        return `<div class="bloc ${complet ? 'fait' : ''}" data-cle="${h(b.cle)}"><div class="bt">${num}<button type="button" class="qui" data-a="modifier" data-id="${p.id}"><span><span class="nom">${h(p.nom)}</span>${sousNom(p, ui.slot)}</span>${tags(p, date)}</button>${poignee('bloc', b.cle, p.nom)}</div></div>`;
      }
      const ouvert = ui.ouverts.has(b.cle), reste = b.patients.filter((p) => !faits[p.id]).length;
      return `<div class="bloc ${complet ? 'fait' : ''}" data-cle="${h(b.cle)}"><div class="bt immeuble">${num}<button type="button" class="qui" data-a="ouvre" data-cle="${h(b.cle)}" aria-expanded="${ouvert}"><span><span class="nom">${h(b.adresse)}</span><span class="det">${b.patients.length} patients${reste < b.patients.length && reste ? `, reste ${reste}` : ''}</span></span><span class="chev">${ouvert ? I.haut : I.bas}</span></button>${poignee('bloc', b.cle, `le ${b.adresse}`)}</div>
        ${ouvert ? `<div class="rangs">${b.patients.map((p) => `<div class="rang ${faits[p.id] ? 'fait' : ''}" data-cle="${p.id}"><button type="button" class="qui" data-a="modifier" data-id="${p.id}"><span class="nom">${h(p.nom)} <small>${h(p.etage)}</small></span>${tags(p, date)}</button>${poignee('rang', p.id, p.nom)}</div>`).join('')}</div>` : ''}</div>`;
    }).join('');

    const horsListe = hors.length && !passe ? `<section class="horsliste"><h2>Pas dans la tournée · ${hors.reduce((n, b) => n + b.patients.length, 0)}</h2><div class="puces">${hors.map((b) => `<button type="button" class="puce" data-a="remet" data-ids="${b.patients.map((p) => p.id).join(' ')}">+ ${h(b.patients.length > 1 ? `${b.adresse} (${b.patients.length})` : b.patients[0].nom)}</button>`).join('')}</div></section>` : '';
    const vide = !l.length && !hors.length ? `<div class="videtxt"><b>Aucun patient ${h(nomRelatif(date))} ${ui.slot === 'm' ? 'matin' : 'après-midi'}</b><span>« + Patient » ajoute le premier.</span></div>` : '';
    const nbFaits = t ? C.SLOTS.reduce((n, s) => n + Object.keys(t[s].faits).length, 0) : 0;
    const fini = t && t.m.fini && t.a.fini;
    let principal;
    if (passe && etat.hist.j[`${date}|${cab.id}`]) principal = '<button type="button" class="btn clair" data-a="resume">Résumé</button><button type="button" class="btn" data-a="voir-jour">Voir la journée</button>';
    else if (passe || fini) principal = '<button type="button" class="btn" data-a="resume">Voir le résumé</button>';
    else if (date === a) principal = `<button type="button" class="btn" data-a="commence" ${l.length ? '' : 'disabled'}>${nbFaits ? 'Continuer la tournée' : 'Commencer la tournée'}</button>`;
    else principal = `<button type="button" class="btn" data-a="prete" ${liste('m').length + liste('a').length ? '' : 'disabled'}>${t && t.prete ? `${I.ok}Tournée prête` : 'La tournée est prête'}</button>`;
    return `${entete}${rappelSauvegarde()}${cabs}${onglets}${ligne}<div class="liste" id="liste">${corps}</div>${vide}${horsListe}
      <footer class="bas"><div>${passe ? '' : '<button type="button" class="btn clair" data-a="nouveau">+ Patient</button>'}${principal}</div></footer>`;
  };

  /* ================= Écran 2 : ajouter ou modifier un patient ================= */
  const formVide = (cab) => ({ id: null, cab, nom: '', adresse: '', etage: '', avant: '', passage: ui.slot, duree: 'toujours', au: '', savoir: '', soins: [], erreur: '' });
  const formDe = (p) => {
    const t = C.termine(p, ui.date);
    return { id: p.id, cab: p.cab, nom: p.nom, adresse: p.adresse, etage: p.etage, avant: p.avant, passage: p.m && p.a ? 'd' : p.m ? 'm' : 'a', duree: t ? 'une' : p.duree, au: p.duree === 'jusqu' && !t ? p.au : '', savoir: p.savoir, soins: p.soins.map((s) => ({ n: s.n, m: s.m || !p.m, a: s.a || !p.a })), erreur: '' };
  };
  const suggNoms = (f) => {
    const q = C.norm(f.nom); if (f.id || q.length < 2) return '';
    return etat.patients.filter((p) => p.cab === f.cab && C.norm(p.nom).includes(q)).slice(0, 3)
      .map((p) => `<button type="button" data-a="existe" data-id="${p.id}">${h(p.nom)} <small>${h([p.adresse, 'déjà dans le carnet'].filter(Boolean).join(', '))}</small></button>`).join('');
  };
  const suggAdresses = (f) => {
    const q = C.norm(f.adresse), vus = new Map();
    for (let i = etat.patients.length - 1; i >= 0; i--) {
      const p = etat.patients[i], k = C.norm(p.adresse);
      if (p.cab === f.cab && k && p.id !== f.id) { const o = vus.get(k) || { adresse: p.adresse, n: 0 }; o.n++; vus.set(k, o); }
    }
    if (vus.has(q)) return '';
    return [...vus].filter(([k, o]) => (q ? k.includes(q) : o.n > 1)).slice(0, q ? 3 : 2)
      .map(([, o]) => `<button type="button" data-a="adresse" data-v="${h(o.adresse)}">${h(o.adresse)} <small>${pluriel(o.n, 'patient')}</small></button>`).join('');
  };
  const boutonsSoins = (choisis) => `<div class="soins">${[...new Set([...etat.reglages.soins, ...choisis])].map((n) => `<button type="button" data-a="soin" data-v="${h(n)}" aria-pressed="${choisis.includes(n)}">${h(n)}</button>`).join('')}</div>`;
  const carteSoins = (f) => `<section class="carte"><div class="titre"><h2>Soins</h2><span>plusieurs choix possibles</span></div>${boutonsSoins(f.soins.map((s) => s.n))}<button type="button" class="ajout" data-a="autre-soin">+ Autre soin</button></section>
    ${f.passage === 'd' && f.soins.length ? `<section class="carte"><h2>Quel soin à quel passage ?</h2><div class="quand">${f.soins.map((s, i) => `<span>${h(s.n)}</span>${C.SLOTS.map((x) => `<button type="button" data-a="soin-quand" data-i="${i}" data-s="${x}" aria-pressed="${s[x]}" aria-label="${h(s.n)}, ${nomSlot(x)}">${x === 'm' ? 'Matin' : 'Après-midi'}</button>`).join('')}`).join('')}</div></section>` : ''}`;
  const vueForm = () => {
    const f = ui.form, cab = cabinet(f.cab), date = ui.date;
    const champ = (cle, nom, attrs = '') => `<div class="champ"><label for="f-${cle}">${nom}</label><input id="f-${cle}" data-i="form" data-champ="${cle}" value="${h(f[cle])}" autocomplete="off" autocorrect="off" spellcheck="false" ${attrs}></div>`;
    // Heure et date : on affiche notre propre texte, le sélecteur de l'iPhone est posé dessus (invisible). L'alignement ne dépend plus de lui.
    const natif = (cle, nom, type, texte, vide, attrs = '') => `<div class="champ"><label for="f-${cle}">${nom}</label><div class="natif"><span id="v-${cle}" class="${texte ? '' : 'vide'}">${h(texte || vide)}</span><input id="f-${cle}" type="${type}" data-i="form" data-champ="${cle}" value="${h(f[cle])}" ${attrs}>${type === 'time' ? `<button type="button" id="x-${cle}" data-a="vide-heure" aria-label="Effacer l’heure" ${texte ? '' : 'hidden'}>${I.croix}</button>` : ''}</div></div>`;
    const dans = f.id && liste().some((p) => p.id === f.id);
    const libelleUne = f.id && patient(f.id).duree === 'une' && !C.termine(patient(f.id), date) ? patient(f.id).au : date;
    return `${enteteExemple()}<button type="button" class="retour" data-a="recule">${I.retour}Annuler</button>
      <header><h1>${f.id ? 'Modifier le patient' : 'Ajouter un patient'}</h1><p class="sous">Cabinet ${h(cab.nom)}. Seul le nom est obligatoire.</p></header>
      <section class="carte">${champ('nom', 'Nom', 'type="text" autocapitalize="words" placeholder="Nom du patient" enterkeyhint="next"')}<div class="sugg" id="s-nom">${suggNoms(f)}</div>
        ${champ('adresse', 'Adresse, facultatif', `type="text" autocapitalize="sentences" placeholder="Numéro et rue" enterkeyhint="next"`)}<div class="sugg" id="s-adresse">${suggAdresses(f)}</div>
        ${cab.ville ? `<p class="sous" style="margin-top:-4px;font-size:14px">Ville ajoutée pour le GPS : ${h(cab.ville)}. Pour une autre ville, l’écrire ici après une virgule.</p>` : ''}
        <div class="deux">${champ('etage', 'Étage', 'type="text" placeholder="Étage"')}${natif('avant', 'À voir avant', 'time', f.avant && C.heure(f.avant), 'Heure')}</div></section>
      <section class="carte"><div class="champ"><div class="lab">Passage</div>${seg('passage', f.passage, [['m', 'Matin'], ['a', 'Après-midi'], ['d', 'Les deux']])}</div>
        <div class="champ"><div class="lab">Pendant combien de temps</div>${seg('duree', f.duree, [['une', 'Une fois'], ['jusqu', f.duree === 'jusqu' && f.au ? `Jusqu’au ${C.dateCourte(f.au)}` : 'Jusqu’à une date'], ['toujours', 'Toujours']], 'dur')}</div>
        ${f.duree === 'jusqu' ? natif('au', 'Dernier jour de passage', 'date', C.estDate(f.au) && C.maj(C.jourLong(f.au)), 'Choisir une date', `min="${date}"`) : ''}${f.duree === 'une' ? `<p class="sous">Seulement ${h(C.jourLong(libelleUne))}</p>` : ''}</section>
      ${carteSoins(f)}
      <section class="carte"><div class="champ"><label for="f-savoir">Bon à savoir</label><textarea id="f-savoir" data-i="form" data-champ="savoir" rows="1" placeholder="Consigne pour la visite">${h(f.savoir)}</textarea></div></section>
      ${f.id ? `<div>${dans ? `<button type="button" class="lien" data-a="retire" data-id="${f.id}">Retirer ${date === auj() ? 'd’' : date === C.plusJours(auj(), 1) ? 'de ' : 'du '}${h(nomRelatif(date))} ${nomSlot(ui.slot)} seulement</button><br>` : ''}<button type="button" class="lien rouge" data-a="supprime" data-id="${f.id}">Supprimer du carnet</button></div>` : ''}
      <footer class="bas">${f.erreur ? `<p class="erreur" role="alert" style="text-align:center;padding-bottom:10px">${h(f.erreur)}</p>` : ''}<div>${f.id ? '' : '<button type="button" class="btn clair" data-a="enregistre" data-suite="1">Enregistrer + un autre</button>'}<button type="button" class="btn" data-a="enregistre">Enregistrer</button></div></footer>`;
  };
  const afficheHeure = () => {
    const x = ui.form.avant, v = document.getElementById('v-avant');
    v.textContent = x ? C.heure(x) : 'Heure'; v.classList.toggle('vide', !x); document.getElementById('x-avant').hidden = !x;
  };
  const enregistre = (suite) => {
    const f = ui.form, date = ui.date, nom = f.nom.trim().replace(/\s+/g, ' ');
    const refuse = (m, champ) => { f.erreur = m; rendu(); const c = document.getElementById(`f-${champ}`); if (c) c.focus(); };
    if (!nom) return refuse('Il manque le nom.', 'nom');
    if (f.duree === 'jusqu' && !C.estDate(f.au)) return refuse('Il manque le dernier jour de passage.', 'au');
    if (f.duree === 'jusqu' && f.au < date) return refuse('Le dernier jour est déjà passé.', 'au');
    const ancien = f.id ? patient(f.id) : null;
    const p = ancien || { id: C.id(), cab: f.cab, du: date };
    const reprise = ancien && (C.termine(ancien, date) || ancien.du > date);
    const au = f.duree === 'toujours' ? null : f.duree === 'jusqu' ? f.au : ancien && ancien.duree === 'une' && !reprise ? ancien.au : date;
    Object.assign(p, { nom, adresse: f.adresse.trim().replace(/\s+/g, ' '), etage: f.etage.trim(), avant: f.avant, m: f.passage !== 'a', a: f.passage !== 'm', duree: f.duree, au, savoir: f.savoir.trim(),
      soins: f.soins.map((s) => ({ n: s.n, m: f.passage === 'd' ? s.m : f.passage === 'm', a: f.passage === 'd' ? s.a : f.passage === 'a' })) });
    if (reprise) p.du = date;
    if (!ancien) etat.patients.push(p); else C.suitFiche(etat, auj(), p);
    const duJour = cabDuJour(date);
    if (duJour && duJour.id === p.cab && date >= auj()) {
      for (const s of C.SLOTS) if (p[s] && C.actif(p, date)) {
        const t = C.tour(etat, date, p.cab);
        if (reprise && t) t[s].retires = t[s].retires.filter((x) => x !== p.id);
        C.poseListe(etat, date, p.cab, s, C.listeDe(etat, date, p.cab, s).map((x) => x.id));
      }
    }
    sauve();
    const voisins = p.adresse ? etat.patients.filter((x) => x.id !== p.id && x.cab === p.cab && C.cleAdresse(x) === C.cleAdresse(p)).length : 0;
    toast(ancien ? `${p.nom} : modifié` : `${p.nom} : ajouté${/^(mme|mlle)\b/i.test(p.nom) ? 'e' : ''}${voisins ? `, rangé${/^(mme|mlle)\b/i.test(p.nom) ? 'e' : ''} au ${p.adresse}` : ''}`);
    if (suite) { const passage = f.passage; ui.form = { ...formVide(f.cab), passage }; rendu(); scrollTo(0, 0); document.getElementById('f-nom').focus(); } else recule();
  };

  /* ================= Écran 3 : pendant la tournée ================= */
  const contexteLive = () => {
    const cab = cabDuJour(ui.date), t = C.assureTour(etat, ui.date, cab.id), d = t[ui.slot], l = liste(), bl = C.arrets(l);
    const reste = (b) => b.patients.some((p) => !d.faits[p.id]);
    let i = bl.findIndex((b) => b.cles.includes(d.pos));
    if (i < 0) i = bl.findIndex(reste);
    if (i < 0) i = bl.length - 1;
    const suivant = bl.findIndex((b, j) => j > i && reste(b));
    return { cab, t, d, l, bl, i, suivant };
  };
  const nbNotes = (t) => Object.values(t.notes).filter((x) => x.trim()).length;
  const lignesNote = (x) => String(x || '').split('\n').map((s) => s.trim()).filter(Boolean);
  const vueLive = () => {
    const { cab, t, d, l, bl, i, suivant } = contexteLive();
    if (!bl.length) return `<button type="button" class="retour" data-a="recule">${I.retour}Liste</button><div class="videtxt"><b>Aucun patient ${nomSlot(ui.slot)}</b></div>`;
    const b = bl[i], faits = l.filter((p) => d.faits[p.id]).length, n = nbNotes(t), groupe = b.sans && b.patients.length > 1;
    // Dans une liste sans adresse, rien ne s'ouvre tout seul : les lignes ne bougent pas quand on coche à la suite.
    const courant = ui.note || (groupe ? {} : b.patients.find((p) => !d.faits[p.id]) || {}).id;
    const visites = b.patients.map((p) => {
      const fait = !!d.faits[p.id], ouverte = p.id === courant, note = t.notes[p.id] || '';
      const coche = `<button type="button" class="coche" data-a="coche" data-id="${p.id}" aria-pressed="${fait}" aria-label="${h(p.nom)} : ${fait ? 'fait' : 'marquer comme fait'}">${fait ? I.fait : I.afaire}</button>`;
      const infos = [p.avant ? `<span class="tag h">avant ${C.heure(p.avant)}</span>` : '', p.duree !== 'toujours' && p.au === ui.date ? '<span class="tag d">dernier jour</span>' : ''].join('');
      const txt = `<div class="txt"><span class="nom">${h(p.nom)} <small>${h(p.etage)}</small></span>${C.soinsDe(p, ui.slot).length ? `<span class="det fort">${h(C.phraseSoins(C.soinsDe(p, ui.slot)))}</span>` : ''}${p.savoir ? `<span class="det">${h(p.savoir)}</span>` : ''}${!ouverte && note.trim() ? `<span class="apercu">${h(lignesNote(note).join(' ; '))}</span>` : ''}</div>`;
      return `<div class="visite ${fait ? 'faite' : ''} ${ouverte ? 'ouverte' : ''}"><div class="haut">${coche}${txt}${infos}${ouverte ? '' : `<button type="button" class="noter" data-a="note" data-id="${p.id}" aria-label="Noter pour ${h(p.nom)}">${note.trim() ? 'Note' : 'Noter'}</button>`}</div>
        ${ouverte ? `<div class="note"><div class="champ"><label for="note">Note pour demain</label><textarea id="note" data-i="note" data-id="${p.id}" rows="1" placeholder="Rien de particulier">${h(note)}</textarea></div><div class="puces">${etat.reglages.rapides.map((r) => `<button type="button" class="puce" data-a="rapide" data-id="${p.id}" data-v="${h(r)}" aria-pressed="${lignesNote(note).includes(r)}">${h(r)}</button>`).join('')}</div></div>` : ''}</div>`;
    }).join('');
    const gps = C.liensGps(etat.reglages.gps, '').nom;
    let bas;
    if (suivant >= 0) {
      const s = bl[suivant], p = s.patients[0];
      bas = `<div class="suite"><span>Ensuite</span><b>${h(s.patients.length > 1 ? `${s.adresse || 'Sans adresse'}, ${s.patients.length} patients` : [p.nom, p.adresse].filter(Boolean).join(', '))}</b></div><div><button type="button" class="btn" data-a="suivant" data-v="${suivant}">${s.adresse ? `${I.gps}Y aller avec ${gps}` : 'Passer à la suite'}</button></div>`;
    } else bas = `<div class="suite"><span>${bl.length > 1 ? 'Dernier arrêt' : 'Avancement'}</span><b>${faits} sur ${l.length} faits</b></div><div><button type="button" class="btn" data-a="termine">Terminer ${ui.slot === 'm' ? 'le matin' : 'l’après-midi'}</button></div>`;
    return `${enteteExemple()}<div class="barre"><button type="button" class="retour" data-a="recule">${I.retour}Liste ${ui.slot === 'm' ? 'du matin' : 'de l’après-midi'}</button><button type="button" class="pastille" data-a="resume">Résumé${n ? ` · ${pluriel(n, 'note')}` : ''}</button></div>
      <div class="avance"><div role="progressbar" aria-label="Avancement" aria-valuemin="0" aria-valuemax="${l.length}" aria-valuenow="${faits}"><div style="width:${(faits / l.length) * 100}%"></div></div>${faits} ${faits > 1 ? 'faits' : 'fait'} sur ${l.length}</div>
      <header class="lieu"><div>${bl.length > 1 ? `<div class="sous">Arrêt ${i + 1} sur ${bl.length}</div>` : ''}<h1>${h(b.adresse || (groupe ? (bl.length > 1 ? 'Sans adresse' : `Tournée ${ui.slot === 'm' ? 'du matin' : 'de l’après-midi'}`) : b.patients[0].nom))}</h1></div>${b.adresse ? `<button type="button" class="icone" data-a="gps" data-id="${b.patients[0].id}" aria-label="Itinéraire vers cette adresse avec ${gps}" style="color:var(--vert)">${I.gps}</button>` : ''}</header>
      <div class="visites">${visites}</div>
      ${bl.length > 1 ? `<div class="barre" style="margin-top:0"><button type="button" class="lien" data-a="pos" data-v="${i - 1}" ${i ? '' : 'disabled style="visibility:hidden"'}>Arrêt précédent</button><button type="button" class="lien" data-a="pos" data-v="${i + 1}" ${i < bl.length - 1 ? '' : 'disabled style="visibility:hidden"'}>Arrêt suivant</button></div>` : ''}
      <footer class="bas">${bas}</footer>`;
  };
  const ouvreGps = (p) => {
    const adr = C.adresseGps(p, (cabinet(p.cab) || {}).ville); if (!adr) return;
    const l = C.liensGps(etat.reglages.gps, adr);
    if (!iOS) { window.open(l.web, '_blank', 'noopener'); return; }
    const lien = document.createElement('a'); lien.href = l.appli; lien.click();
    setTimeout(() => { if (!document.hidden && document.hasFocus()) toast(`${l.nom} ne s’ouvre pas ?`, { t: 'Ouvrir sur le web', f: () => window.open(l.web, '_blank', 'noopener') }); }, 2500);
  };

  /* ================= Écran 4 : résumé ================= */
  const gras = (txt) => h(txt).split('\n').map((l) => (/^[^–].{0,40} :$/.test(l) ? `<b>${l}</b>` : l)).join('\n');
  const resumeActuel = () => {
    const cab = cabDuJour(ui.date), t = C.tour(etat, ui.date, cab.id);
    if (t && t.resume) return { texte: t.resume.texte, modifie: true, perime: t.resume.base !== C.resume(etat, ui.date, cab.id, t.resume.complet), complet: t.resume.complet };
    return { texte: C.resume(etat, ui.date, cab.id, ui.complet), modifie: false, perime: false, complet: ui.complet };
  };
  const vueResume = () => {
    const cab = cabDuJour(ui.date), t = C.tour(etat, ui.date, cab.id), r = resumeActuel(), edition = ui.edition !== null;
    const reste = ui.date === auj() ? C.SLOTS.filter((s) => liste(s).length && !(t && t[s].fini)).reduce((n, s) => n + liste(s).filter((p) => !(t && t[s].faits[p.id])).length, 0) : 0;
    return `${enteteExemple()}<button type="button" class="retour" data-a="recule">${I.retour}Retour</button>
      <header><h1>Résumé de la journée</h1><p class="sous">Cabinet ${h(cab.nom)}, ${h(C.jourLong(ui.date))}</p></header>
      <div class="onglets" role="group" aria-label="Noms dans le message"><button type="button" data-a="complet" data-v="1" aria-pressed="${r.complet}">Noms et adresses</button><button type="button" data-a="complet" data-v="" aria-pressed="${!r.complet}">Initiales</button></div>
      ${reste ? `<p class="sous">Tournée en cours : ${pluriel(reste, 'passage')} pas encore ${reste > 1 ? 'cochés' : 'coché'}.</p>` : ''}
      ${r.perime && !edition ? '<div class="bandeau"><span>Les notes ont changé depuis la modification</span><button type="button" data-a="refait">Refaire</button></div>' : ''}
      <section class="carte msg"><div class="ligne"><h2 class="lab" style="font-size:14px;color:var(--gris2)">Message pour demain</h2><span>${edition ? '<button type="button" class="lien" data-a="fin-edition">Terminé</button>' : `${r.modifie && !r.perime ? '<button type="button" class="lien" data-a="refait" style="margin-right:14px">Refaire</button>' : ''}<button type="button" class="lien" data-a="edite" style="display:inline-flex;align-items:center;gap:6px;vertical-align:middle">${I.crayon}Modifier</button>`}</span></div>
      ${edition ? `<textarea id="edition" data-i="edition" aria-label="Message pour demain">${h(ui.edition)}</textarea>` : `<div class="message">${gras(r.texte)}</div>`}</section>
      <footer class="bas"><div><button type="button" class="btn clair" data-a="copie" style="min-width:120px">Copier</button><button type="button" class="btn" data-a="envoie">${I.envoi}Envoyer</button></div></footer>`;
  };
  const gardeEdition = () => {
    if (ui.edition === null) return;
    const cab = cabDuJour(ui.date), r = resumeActuel(), txt = ui.edition.trim();
    if (txt && txt !== r.texte) { C.assureTour(etat, ui.date, cab.id).resume = { texte: txt, complet: r.complet, base: C.resume(etat, ui.date, cab.id, r.complet) }; sauve(); }
    ui.edition = null;
  };
  const copie = async (txt) => {
    try { await navigator.clipboard.writeText(txt); } catch {
      const z = document.createElement('textarea'); z.value = txt; z.style.cssText = 'position:fixed;opacity:0'; document.body.append(z); z.select(); document.execCommand('copy'); z.remove();
    }
    toast('Message copié');
  };

  /* ================= Carnet et réglages ================= */
  const listeCarnet = () => {
    const q = C.norm(ui.q), a = auj();
    const tous = etat.patients.filter((p) => p.cab === ui.carnet && (!q || C.norm(`${p.nom} ${p.adresse}`).includes(q)));
    const tri = (l) => l.sort((x, y) => C.norm(x.nom.replace(/^(m\.?|mme|mlle|mr) /i, '')).localeCompare(C.norm(y.nom.replace(/^(m\.?|mme|mlle|mr) /i, ''))));
    const fiche = (p) => `<button type="button" class="rangee" data-a="modifier" data-id="${p.id}"><span style="flex:1;min-width:0;padding:8px 0"><span class="nom">${h(p.nom)}</span>${lieuDe(p) ? `<span class="det">${h(lieuDe(p))}</span>` : ''}${p.soins.length ? `<span class="det fort">${h(C.phraseSoins(p.soins.map((s) => s.n)))}</span>` : ''}</span>${tags(p, '')}</button>`;
    const suivis = tri(tous.filter((p) => !C.termine(p, a))), finis = tri(tous.filter((p) => C.termine(p, a)));
    if (!tous.length) return `<div class="videtxt"><b>${q ? 'Personne à ce nom' : 'Aucun patient dans ce cabinet'}</b></div>`;
    return `${suivis.map(fiche).join('')}${finis.length ? `<h2 style="font-size:16px;margin:10px 0 2px">Terminés</h2><p class="sous" style="font-size:14px;margin-bottom:4px">Effacés tout seuls ${C.JOURS_TERMINES} jours après leur dernier passage.</p>${finis.map(fiche).join('')}` : ''}`;
  };
  const vueCarnet = () => {
    if (!cabinet(ui.carnet)) ui.carnet = (cabDuJour(ui.date) || etat.cabinets[0]).id;
    return `${enteteExemple()}<div class="barre"><button type="button" class="retour" data-a="recule">${I.retour}Retour</button><span class="droite"><button type="button" class="pastille" data-a="histo">${I.histo}Historique</button><button type="button" class="icone" data-a="reglages" aria-label="Réglages">${I.reglages}</button></span></div><h1>Carnet des patients</h1>
      ${etat.cabinets.length > 1 ? `<div class="cabs" role="group" aria-label="Cabinet">${etat.cabinets.map((c) => `<button type="button" class="cab c${c.couleur}" data-a="cab-carnet" data-v="${c.id}" aria-pressed="${c.id === ui.carnet}">${h(c.nom)}</button>`).join('')}</div>` : ''}
      <div class="champ"><label for="q" class="sr">Chercher un patient</label><input id="q" type="search" data-i="cherche" value="${h(ui.q)}" placeholder="Chercher un nom ou une adresse" autocomplete="off" autocorrect="off" style="background:#fff"></div>
      <div class="liste" id="carnet">${listeCarnet()}</div><footer class="bas"><div><button type="button" class="btn" data-a="nouveau-carnet">+ Patient</button></div></footer>`;
  };
  /* ================= Historique ================= */
  const moisDecale = (m, n) => { const [a, b] = m.split('-').map(Number), d = new Date(a, b - 1 + n, 1, 12); return C.iso(d).slice(0, 7); };
  const nomMois = (m) => C.maj(new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' }).format(new Date(+m.slice(0, 4), +m.slice(5) - 1, 1, 12)));
  const vueHisto = () => {
    const a = auj(), l = C.moisHistorique(etat, ui.mois, ui.hcab, a), total = l.reduce((n, r) => n + r.m + r.a, 0);
    const premier = Object.keys(etat.hist.j).map((k) => k.slice(0, 7)).sort()[0] || ui.mois;
    const jours = new Set(l.map((r) => r.date)).size;
    return `${enteteExemple()}<button type="button" class="retour" data-a="recule">${I.retour}Retour</button><h1>Historique</h1>
      <div class="mois"><button type="button" data-a="mois" data-v="-1" aria-label="Mois précédent" ${ui.mois > premier ? '' : 'disabled'}>${I.retour}</button><h2 aria-live="polite">${h(nomMois(ui.mois))}</h2><button type="button" data-a="mois" data-v="1" aria-label="Mois suivant" ${ui.mois < a.slice(0, 7) ? '' : 'disabled'}>${I.suivant}</button></div>
      ${etat.cabinets.length > 1 ? `<div class="cabs serre" role="group" aria-label="Cabinet"><button type="button" class="cab tous" data-a="cab-histo" data-v="" aria-pressed="${!ui.hcab}">Tous</button>${etat.cabinets.map((c) => `<button type="button" class="cab c${c.couleur}" data-a="cab-histo" data-v="${c.id}" aria-pressed="${ui.hcab === c.id}">${h(c.nom)}</button>`).join('')}</div>` : ''}
      ${l.length ? `<div class="total"><b>${pluriel(total, 'passage')}</b><span>${jours > 1 ? `${jours} jours travaillés` : '1 jour travaillé'}</span></div>
      <div class="liste">${l.map((r) => { const c = cabinet(r.cab), [js, jn] = [new Intl.DateTimeFormat('fr-FR', { weekday: 'short' }).format(new Date(`${r.date}T12:00`)), +r.date.slice(8)];
        return `<button type="button" class="rangee c${c.couleur}" data-a="ouvre-jour" data-k="${r.k}"><span class="jourbloc"><small>${h(js)}</small>${jn}</span><span style="flex:1;min-width:0"><span class="nom">Cabinet ${h(c.nom)}</span><span class="det ${r.manque && !r.jour ? 'oubli' : ''}">${r.jour ? 'En cours aujourd’hui' : r.manque ? `${pluriel(r.manque, 'passage')} pas ${r.manque > 1 ? 'cochés' : 'coché'}` : `${r.m} matin, ${r.a} après-midi`}</span></span><b class="nb">${r.m + r.a}</b><span style="color:#6B827F;padding-right:4px">${I.suivant}</span></button>`; }).join('')}</div>`
    : `<div class="videtxt"><b>Rien ce mois-ci</b><span>Une journée apparaît ici dès qu’un patient est coché pendant la tournée.</span></div>`}`;
  };
  const donneesJour = () => { const [d, c] = ui.jour.split('|'); return etat.hist.j[ui.jour] || C.instantane(etat, d, c); };
  const ligneJour = (s = ui.jslot) => donneesJour()[s];
  const vueJour = () => {
    const [date, idc] = ui.jour.split('|'), fige = !!etat.hist.j[ui.jour], j = donneesJour(), n = C.compte(j), c = cabinet(idc), l = j[ui.jslot], ed = ui.jedit && fige;
    const groupes = new Map();
    l.forEach((r, i) => { const f = etat.hist.f[r[0]], k = C.norm(f[1]) || 'sans adresse'; if (!groupes.has(k)) groupes.set(k, { adresse: f[1], rangs: [] }); groupes.get(k).rangs.push([r, i, f]); });
    const rang = ([r, i, f]) => {
      const soins = etat.hist.s[r[1]], fait = r[2] === 1;
      const icone = ed ? `<button type="button" class="coche" data-a="jour-coche" data-i="${i}" aria-pressed="${fait}" aria-label="${h(f[0])} : ${fait ? 'fait' : 'pas fait'}">${fait ? I.fait : I.afaire}</button>` : `<span class="coche" role="img" aria-label="${fait ? 'Fait' : 'Pas coché'}">${fait ? I.fait : I.afaire}</span>`;
      return `<div class="passe ${fait ? '' : 'non'}">${icone}<div class="txt"><span class="nom">${h(f[0])} <small>${h(f[2])}</small></span><span class="det">${fait || ed ? h(soins.length ? C.phraseSoins(soins) : 'Soin non précisé') : 'Pas coché'}</span>${r[3] ? `<span class="apercu">Note : ${h(r[3])}</span>` : ''}</div>${ed ? `<button type="button" class="noter" data-a="jour-soins" data-i="${i}" aria-label="Changer les soins de ${h(f[0])}">Soins</button>` : !fait && fige ? `<button type="button" class="oui" data-a="jour-coche" data-i="${i}">C’était fait</button>` : ''}</div>`;
    };
    return `${enteteExemple()}<button type="button" class="retour" data-a="recule">${I.retour}Retour</button>
      <header><h1>${h(C.maj(C.jourLong(date)))}</h1><p class="sous">Cabinet ${h(c.nom)}, ${pluriel(n.m + n.a, 'passage')} ${n.m + n.a > 1 ? 'faits' : 'fait'} sur ${n.m + n.a + n.manque}</p></header>
      <div class="onglets" role="group" aria-label="Demi-journée">${C.SLOTS.map((s) => `<button type="button" data-a="jour-slot" data-v="${s}" aria-pressed="${s === ui.jslot}">${s === 'm' ? 'Matin' : 'Après-midi'} · ${n[s]}</button>`).join('')}</div>
      ${fige && n.manque > 3 && !ed ? `<div class="bandeau"><span>${pluriel(n.manque, 'passage')} pas cochés</span><button type="button" data-a="jour-tout">Tout était fait</button></div>` : ''}
      ${l.length ? `<div class="liste">${[...groupes.values()].map((g) => `<section class="bloc">${g.adresse || groupes.size > 1 ? `<h2 class="lieu-passe">${h(g.adresse || 'Sans adresse')}</h2>` : ''}${g.rangs.map(rang).join('')}</section>`).join('')}</div>` : `<div class="videtxt"><b>Aucun passage ${ui.jslot === 'm' ? 'le matin' : 'l’après-midi'}</b></div>`}
      ${ed ? '<div><button type="button" class="lien" data-a="jour-ajoute">+ Ajouter un passage</button><br><button type="button" class="lien rouge" data-a="jour-supprime">Supprimer cette journée</button></div>' : ''}
      <footer class="bas"><div>${!fige ? '<button type="button" class="btn" data-a="jour-direct">Ouvrir la tournée du jour</button>' : ed ? '<button type="button" class="btn" data-a="jour-edite">Terminé</button>' : '<button type="button" class="btn clair" style="flex:1" data-a="jour-edite">Corriger cette journée</button>'}</div></footer>`;
  };
  const demandeSoin = () => new Promise((res) => {
    fenetre('<h2>Autre soin</h2><div class="champ"><label for="n-soin">Nom du soin</label><input id="n-soin" maxlength="40" autocomplete="off" autocapitalize="sentences"></div><p class="sous">Il devient un bouton pour tous les patients. La liste se modifie dans les réglages.</p><div class="actions"><button type="button" class="btn" id="n-ok">Ajouter</button><button type="button" class="btn clair" data-a="ferme">Annuler</button></div>');
    reponse = res; const champ = document.getElementById('n-soin'); champ.focus();
    document.getElementById('n-ok').onclick = () => {
      const brut = champ.value.trim().replace(/\s+/g, ' '); if (!brut) { champ.focus(); return; }
      const n = etat.reglages.soins.find((x) => C.norm(x) === C.norm(brut)) || C.maj(brut);
      if (!etat.reglages.soins.includes(n)) { etat.reglages.soins.push(n); sauve(); }
      ferme(n);
    };
  });
  const choisitSoins = (nom, actuels) => new Promise((res) => {
    const l = actuels.slice();
    fenetre(`<h2>Soins de ${h(nom)}</h2>${boutonsSoins(l).replaceAll('data-a="soin"', 'data-soin')}<div class="actions"><button type="button" class="btn" id="s-ok">Valider</button><button type="button" class="btn clair" data-a="ferme">Annuler</button></div>`);
    reponse = res;
    $dlg.querySelectorAll('[data-soin]').forEach((b) => { b.onclick = () => { const n = b.dataset.v, i = l.indexOf(n); if (i < 0) l.push(n); else l.splice(i, 1); b.setAttribute('aria-pressed', String(i < 0)); }; });
    document.getElementById('s-ok').onclick = () => ferme(l);
  });

  const vueReglages = () => `${enteteExemple()}<button type="button" class="retour" data-a="recule">${I.retour}Retour</button><h1>Réglages</h1>
    <section class="liste"><h2 style="font-size:16px">Cabinets</h2>${etat.cabinets.map((c) => `<button type="button" class="rangee c${c.couleur}" data-a="cabinet" data-v="${c.id}"><span class="point"></span><span style="flex:1;min-width:0"><span class="nom">${h(c.nom)}</span><span class="det">${h(c.ville || 'Sans ville, utile seulement au GPS')}</span></span><span style="color:var(--vert);padding:0 10px">${I.crayon}</span></button>`).join('')}<button type="button" class="btn clair" data-a="cabinet" data-v="">+ Cabinet</button></section>
    <section class="carte"><h2>GPS</h2>${seg('gps', etat.reglages.gps, [['google', 'Google Maps'], ['plans', 'Plans'], ['waze', 'Waze']])}</section>
    <section class="carte"><div class="champ"><label for="rapides">Notes rapides, une par ligne</label><textarea id="rapides" data-i="rapides" rows="3">${h(etat.reglages.rapides.join('\n'))}</textarea></div></section>
    <section class="carte"><div class="champ"><label for="lsoins">Boutons de soins, un par ligne</label><textarea id="lsoins" data-i="lsoins" rows="8">${h(etat.reglages.soins.join('\n'))}</textarea></div><p class="sous" style="font-size:14px">Enlever un bouton ne change pas les fiches ni l’historique.</p></section>
    <section class="carte"><h2>Sauvegarde</h2><p class="sous">Les patients et l’historique (gardé 13 mois) sont uniquement sur cet appareil. Le fichier de sauvegarde est protégé par un mot de passe.${etat.sauvegarde ? ` Dernière : ${h(C.dateLongue(C.iso(new Date(etat.sauvegarde))))}.` : ''}</p><button type="button" class="btn" data-a="sauvegarder" ${exemple ? 'disabled' : ''}>Sauvegarder</button><button type="button" class="btn clair" data-a="restaurer" ${exemple ? 'disabled' : ''}>Restaurer un fichier</button></section>
    <div>${exemple ? '' : '<button type="button" class="lien" data-a="exemple">Essayer avec des patients inventés</button><br><button type="button" class="lien rouge" data-a="efface">Tout effacer</button>'}<p class="sous" style="font-size:14px;margin-top:8px">Version ${VERSION}</p></div>`;

  const vueInstall = () => `<header style="padding-top:24px"><h1>Installer l’appli Tournée</h1></header><section class="carte"><p>À faire une seule fois, dans Safari :</p><p><b>1.</b> Toucher le bouton <b>Partager</b> (il peut être caché derrière les trois points).</p><p><b>2.</b> Choisir <b>Sur l’écran d’accueil</b>, puis <b>Ajouter</b>.</p><p><b>3.</b> Ouvrir l’appli avec sa nouvelle icône.</p></section><p class="sous">Les patients se saisissent uniquement dans l’appli installée : Safari a sa propre mémoire, qui peut être vidée.</p><button type="button" class="btn clair" data-a="exemple">Voir un exemple avec des patients inventés</button>`;
  const vueDebut = () => `<header style="padding-top:24px"><h1>Bienvenue dans Tournée</h1></header>${illisible ? '<p class="erreur">Les données enregistrées sont illisibles. Une copie a été mise de côté ; restaurer la dernière sauvegarde est le plus sûr.</p>' : ''}<section class="carte"><p>Pour commencer, créer le premier cabinet. Les patients s’ajoutent ensuite.</p><button type="button" class="btn" data-a="cabinet" data-v="">Créer un cabinet</button><button type="button" class="btn clair" data-a="restaurer">Restaurer une sauvegarde</button></section><button type="button" class="lien" data-a="exemple">Voir un exemple avec des patients inventés</button><p class="sous">Tout reste sur cet appareil. Rien n’est envoyé sur internet.</p>`;

  /* ---------- Affichage ---------- */
  const agrandit = (z) => { z.style.height = 'auto'; z.style.height = `${z.scrollHeight + 4}px`; };
  function rendu() {
    if (iOS && !installee && !exemple) $app.innerHTML = vueInstall();
    else if (!etat.cabinets.length) $app.innerHTML = vueDebut();
    else {
      if (!ui.date) choisitJour();
      if ((vue === 'live' || vue === 'resume') && !cabDuJour(ui.date)) vue = 'prep';
      if (vue === 'form' && !ui.form) vue = 'prep';
      $app.innerHTML = ({ prep: vuePrep, histo: vueHisto, jour: vueJour, form: vueForm, live: vueLive, resume: vueResume, carnet: vueCarnet, reglages: vueReglages }[vue] || vuePrep)();
    }
    $app.querySelectorAll('.champ textarea').forEach(agrandit);
    const bas = $app.querySelector('.bas');
    $app.style.paddingBottom = bas ? `${bas.offsetHeight + 24}px` : '';
  }

  const fenetreCabinet = (idc) => {
    const c = cabinet(idc), n = c ? etat.patients.filter((p) => p.cab === idc).length : 0;
    ui.couleur = c ? c.couleur : etat.cabinets.length % 6;
    const noms = ['Vert', 'Orange', 'Violet', 'Bleu', 'Rose', 'Jaune'];
    fenetre(`<h2>${c ? 'Modifier le cabinet' : 'Nouveau cabinet'}</h2><div class="champ"><label for="c-nom">Nom</label><input id="c-nom" value="${h(c ? c.nom : '')}" placeholder="Nom du cabinet" maxlength="40" autocomplete="off"></div><div class="champ"><label for="c-ville">Ville, pour le GPS</label><input id="c-ville" value="${h(c ? c.ville : '')}" placeholder="Ville" maxlength="80" autocomplete="off"></div>
      <div class="champ"><div class="lab">Couleur</div><div class="nuancier">${noms.map((x, i) => `<button type="button" class="c${i}" data-a="couleur" data-v="${i}" aria-label="${x}" aria-pressed="${i === ui.couleur}"></button>`).join('')}</div></div><p class="erreur" id="c-err" role="alert"></p>
      <div class="actions"><button type="button" class="btn" data-a="enregistre-cabinet" data-v="${c ? c.id : ''}">Enregistrer</button>${c ? `<button type="button" class="lien rouge" data-a="supprime-cabinet" data-v="${c.id}">Supprimer ce cabinet${n ? ` et ses ${pluriel(n, 'patient')}` : ''}</button>` : ''}</div>`);
  };

  /* ---------- Sauvegarde ---------- */
  let fichierPret = null;
  const fenetreSauvegarde = () => {
    fenetre(`<h2>Sauvegarder</h2><p>Choisir un mot de passe d’au moins 8 caractères. Sans lui, le fichier est impossible à rouvrir : le noter en lieu sûr.</p>
      <div class="champ"><label for="mdp">Mot de passe</label><input id="mdp" type="password" autocomplete="new-password"></div><div class="champ"><label for="mdp2">Le même, une deuxième fois</label><input id="mdp2" type="password" autocomplete="new-password"></div><p class="erreur" id="mdp-err" role="alert"></p>
      <div class="actions"><button type="button" class="btn" data-a="prepare-fichier">Préparer le fichier</button><button type="button" class="btn clair" data-a="ferme">Annuler</button></div>`);
  };
  const marqueSauvegarde = () => { etat.sauvegarde = Date.now(); sauve(false); ferme(); rendu(); toast('Sauvegarde enregistrée'); };
  const choisitFichier = () => {
    const c = document.createElement('input'); c.type = 'file';
    c.onchange = async () => {
      const f = c.files[0]; if (!f) return;
      const contenu = await f.text();
      fenetre(`<h2>Restaurer</h2><p>${h(f.name)}</p><div class="champ"><label for="mdp">Mot de passe de la sauvegarde</label><input id="mdp" type="password" autocomplete="off"></div><p class="erreur" id="mdp-err" role="alert"></p><div class="actions"><button type="button" class="btn" id="ouvrir">Ouvrir</button><button type="button" class="btn clair" data-a="ferme">Annuler</button></div>`);
      document.getElementById('ouvrir').onclick = async (ev) => {
        const b = ev.currentTarget, err = document.getElementById('mdp-err'); b.disabled = true; err.textContent = '';
        try {
          const r = await C.dechiffre(contenu, document.getElementById('mdp').value);
          const ok = await demande('Remplacer les données ?', `<p>La sauvegarde du ${h(C.dateLongue(C.iso(new Date(r.date))))} contient ${pluriel(r.etat.cabinets.length, 'cabinet')} et ${pluriel(r.etat.patients.length, 'patient')}. Elle remplace ce qui est dans l’appli (${pluriel(etat.patients.length, 'patient')}).</p>`, [['oui', 'Remplacer'], ['', 'Annuler', 'clair']]);
          if (ok === 'oui') avecAnnulation('Sauvegarde restaurée', () => { etat = r.etat; etat.sauvegarde = Date.now(); illisible = false; ui.date = null; vue = 'prep'; });
        } catch (x) { b.disabled = false; err.textContent = x.message === 'motdepasse' ? 'Mot de passe incorrect.' : 'Ce fichier n’est pas une sauvegarde de Tournée.'; }
      };
    };
    c.click();
  };

  /* ---------- Actions des boutons ---------- */
  const change = (f) => { f(); sauve(); rendu(); };
  const cabJour = () => cabDuJour(ui.date).id;
  const figeOrdre = () => { const c = cabJour(); for (const s of C.SLOTS) C.poseListe(etat, ui.date, c, s, C.listeDe(etat, ui.date, c, s).map((p) => p.id)); };
  const A = {
    recule, ferme: () => ferme(), repond: (d) => ferme(d.v),
    jour: (d) => { ui.date = d.v; ui.ouverts.clear(); memoVue(); rendu(); },
    cab: (d) => change(() => { etat.choix[ui.date] = d.v; ui.ouverts.clear(); }),
    slot: (d) => { ui.slot = d.v; ui.ouverts.clear(); memoVue(); rendu(); },
    ouvre: (d) => { if (!ui.ouverts.delete(d.cle)) ui.ouverts.add(d.cle); rendu(); },
    zero: async () => {
      const l = liste(); if (!l.length) return;
      const r = await demande('Partir de zéro ?', `<p>La liste du ${nomSlot(ui.slot)} se vide. Il suffit ensuite de toucher les adresses dans l’ordre voulu.</p>`, [['oui', 'Vider la liste'], ['', 'Annuler', 'clair']]);
      if (r === 'oui') avecAnnulation('Liste vidée', () => C.retire(etat, ui.date, cabJour(), ui.slot, l.map((p) => p.id)));
    },
    remet: (d) => change(() => C.remet(etat, ui.date, cabJour(), ui.slot, d.ids.split(' '))),
    nouveau: () => { ui.form = formVide(cabJour()); va('form'); },
    'nouveau-carnet': () => { ui.form = formVide(ui.carnet); va('form'); },
    modifier: (d) => { ui.form = formDe(patient(d.id)); va('form'); },
    existe: (d) => {
      const p = patient(d.id), dj = cabDuJour(ui.date), hors = dj && dj.id === p.cab && C.retiresDe(etat, ui.date, p.cab, ui.slot).some((x) => x.id === p.id);
      if (hors) { C.remet(etat, ui.date, p.cab, ui.slot, [p.id]); sauve(); toast(`${p.nom} : remis dans la tournée`); recule(); return; }
      ui.form = formDe(p); rendu(); scrollTo(0, 0);
    },
    adresse: (d) => { ui.form.adresse = d.v; rendu(); },
    seg: (d) => {
      if (d.champ === 'passage' && d.v === 'd' && ui.form.passage !== 'd') for (const s of ui.form.soins) { s.m = true; s.a = true; }
      if (d.champ === 'gps') { change(() => { etat.reglages.gps = d.v; }); return; }
      ui.form[d.champ] = d.v; ui.form.erreur = ''; rendu();
    },
    'vide-heure': () => { ui.form.avant = ''; document.getElementById('f-avant').value = ''; afficheHeure(); },
    enregistre: (d) => enregistre(!!d.suite),
    retire: (d) => { const p = patient(d.id), q = `${p.nom} : pas ${nomRelatif(ui.date)} ${nomSlot(ui.slot)}`; ui.form = null; avecAnnulation(q, () => C.retire(etat, ui.date, p.cab, ui.slot, [p.id]), recule); },
    supprime: async (d) => {
      const p = patient(d.id);
      const r = await demande(`Supprimer ${p.nom} ?`, '<p>La fiche quitte le carnet et les prochaines tournées. Les passages déjà faits restent dans l’historique.</p>', [['oui', 'Supprimer', 'rouge'], ['', 'Annuler', 'clair']]);
      if (r === 'oui') { ui.form = null; avecAnnulation(`${p.nom} : supprimé du carnet`, () => C.supprimePatient(etat, p.id), recule); }
    },
    position: (d, el) => {
      const rang = d.type === 'rang', freres = [...el.closest(rang ? '.rangs' : '#liste').children].map((x) => x.dataset.cle), i = freres.indexOf(d.cle);
      fenetre(`<h2>${h(el.getAttribute('aria-label'))}</h2><p>Glisser la poignée, ou choisir une place :</p><div class="champ"><label for="place">Place, de 1 à ${freres.length}</label><input id="place" type="text" inputmode="numeric" value="${i + 1}"></div><div class="actions"><button type="button" class="btn" data-a="place" data-type="${d.type}" data-de="${i}" data-n="${freres.length}" data-cle="${h(rang ? el.closest('.bloc').dataset.cle : '')}">Placer</button><button type="button" class="btn clair" data-a="ferme">Annuler</button></div>`);
      document.getElementById('place').select();
    },
    place: (d) => { const v = Math.min(+d.n, Math.max(1, parseInt(document.getElementById('place').value, 10) || +d.de + 1)) - 1; ferme(); range(d.type, d.cle, +d.de, v); },
    prete: async () => {
      const c = cabJour(); figeOrdre(); C.assureTour(etat, ui.date, c).prete = true; sauve(); rendu();
      const sans = [...new Set(C.SLOTS.flatMap((s) => liste(s)))].filter((p) => !p.adresse), toutes = [...liste('m'), ...liste('a')].some((p) => p.adresse);
      await demande(`Tournée de ${C.nomJour(ui.date)} prête`, `<p>${pluriel(liste('m').length, 'passage')} le matin, ${liste('a').length} l’après-midi. Ce jour-là, l’appli s’ouvrira directement dessus.</p>${sans.length && toutes ? `<p>Sans adresse, donc sans GPS : ${h(sans.map((p) => p.nom).join(', '))}</p>` : ''}`, [['', 'C’est bon']]);
    },
    commence: () => { const c = cabJour(); figeOrdre(); C.assureTour(etat, ui.date, c).prete = true; sauve(); ui.note = null; va('live'); },
    coche: (d) => change(() => { const { cab, d: dj, bl, i } = contexteLive(); C.coche(etat, ui.date, cab.id, ui.slot, d.id, !dj.faits[d.id]); dj.pos = bl[i].cle; dj.fini = false; ui.note = null; }),
    note: (d) => { ui.note = d.id; rendu(); document.getElementById('note').focus(); },
    rapide: (d) => change(() => {
      const { t, d: dj, bl, i } = contexteLive(), l = lignesNote(t.notes[d.id]);
      t.notes[d.id] = (l.includes(d.v) ? l.filter((x) => x !== d.v) : [...l, d.v]).join('\n');
      if (!t.notes[d.id]) delete t.notes[d.id];
      dj.pos = bl[i].cle; ui.note = d.id;
    }),
    pos: (d) => { change(() => { const { d: dj, bl } = contexteLive(); dj.pos = bl[+d.v].cle; ui.note = null; }); scrollTo(0, 0); },
    suivant: (d) => {
      const { bl, i, d: dj } = contexteLive(), oublies = bl[i].patients.filter((p) => !dj.faits[p.id]).length, s = bl[+d.v];
      change(() => { dj.pos = s.cle; ui.note = null; }); scrollTo(0, 0);
      if (oublies) toast(`${pluriel(oublies, 'patient')} pas ${oublies > 1 ? 'cochés' : 'coché'} à l’arrêt précédent`);
      if (s.adresse) ouvreGps(s.patients[0]);
    },
    gps: (d) => ouvreGps(patient(d.id)),
    termine: async () => {
      const { d: dj, l, bl } = contexteLive(), reste = l.filter((p) => !dj.faits[p.id]);
      if (reste.length) {
        const r = await demande(`${pluriel(reste.length, 'passage')} pas ${reste.length > 1 ? 'cochés' : 'coché'}`, `<p>${h(reste.slice(0, 8).map((p) => p.nom).join(', '))}${reste.length > 8 ? '…' : ''}</p><p>Ils apparaîtront dans « Pas vu aujourd’hui ».</p>`, [['oui', 'Terminer quand même'], ['revoir', 'Y retourner', 'clair']]);
        if (r === 'revoir') { change(() => { dj.pos = bl.find((b) => b.patients.some((p) => !dj.faits[p.id])).cle; ui.note = null; }); scrollTo(0, 0); }
        if (r !== 'oui') return;
      }
      dj.fini = true; dj.pos = null; ui.note = null; sauve();
      if (ui.slot === 'm' && liste('a').length) { ui.slot = 'a'; recule(); toast('Matin terminé'); } else { if (!liste('a').length || ui.slot === 'a') C.tour(etat, ui.date, cabJour()).a.fini = true; sauve(); va('resume'); }
    },
    resume: () => { ui.complet = true; ui.edition = null; va('resume'); },
    complet: async (d) => {
      const cab = cabJour(), t = C.tour(etat, ui.date, cab); gardeEdition();
      if (t && t.resume) {
        if (t.resume.complet === !!d.v) { rendu(); return; }
        const r = await demande('Refaire le message ?', '<p>Les modifications faites à la main seront perdues.</p>', [['oui', 'Refaire'], ['', 'Garder mon texte', 'clair']]);
        if (r !== 'oui') { rendu(); return; }
        t.resume = null; sauve();
      }
      ui.complet = !!d.v; rendu();
    },
    edite: () => { ui.edition = resumeActuel().texte; rendu(); const z = document.getElementById('edition'); z.focus(); z.setSelectionRange(z.value.length, z.value.length); },
    'fin-edition': () => { gardeEdition(); rendu(); },
    refait: () => avecAnnulation('Message refait', () => { const t = C.tour(etat, ui.date, cabJour()); ui.complet = t.resume.complet; t.resume = null; }),
    copie: () => { gardeEdition(); rendu(); copie(resumeActuel().texte); },
    envoie: async () => {
      gardeEdition(); const txt = resumeActuel().texte; rendu();
      if (!navigator.share) { copie(txt); return; }
      try { await navigator.share({ text: txt }); } catch (e) { if (e.name !== 'AbortError') copie(txt); }
    },
    soin: (d) => {
      const l = ui.form.soins, i = l.findIndex((s) => s.n === d.v);
      if (i < 0) l.push({ n: d.v, m: true, a: true }); else l.splice(i, 1);
      rendu();
    },
    'soin-quand': (d) => {
      const s = ui.form.soins[+d.i], autre = d.s === 'm' ? 'a' : 'm';
      s[d.s] = !s[d.s]; if (!s[d.s] && !s[autre]) s[autre] = true;   // un soin garde toujours au moins un passage
      rendu();
    },
    'autre-soin': async () => {
      const n = await demandeSoin(); if (!n) return;
      if (!ui.form.soins.some((s) => s.n === n)) ui.form.soins.push({ n, m: true, a: true });
      rendu();
    },
    histo: () => { ui.mois = auj().slice(0, 7); ui.hcab = ''; va('histo'); },
    mois: (d) => { ui.mois = moisDecale(ui.mois, +d.v); rendu(); },
    'cab-histo': (d) => { ui.hcab = d.v; rendu(); },
    'ouvre-jour': (d) => { ui.jour = d.k; ui.jslot = 'm'; ui.jedit = false; if (!ligneJour('m').length) ui.jslot = 'a'; va('jour'); },
    'voir-jour': () => { ui.jour = `${ui.date}|${cabJour()}`; ui.jslot = ui.slot; ui.jedit = false; va('jour'); },
    'jour-slot': (d) => { ui.jslot = d.v; rendu(); },
    'jour-edite': () => { ui.jedit = !ui.jedit; rendu(); },
    'jour-coche': (d) => change(() => { const r = ligneJour()[+d.i]; r[2] = r[2] ? 0 : 1; }),
    'jour-tout': () => avecAnnulation('Tout est coché', () => { for (const s of C.SLOTS) ligneJour(s).forEach((r) => { r[2] = 1; }); }),
    'jour-soins': async (d) => {
      const r = ligneJour()[+d.i], choisis = await choisitSoins(etat.hist.f[r[0]][0], etat.hist.s[r[1]]);
      if (choisis) change(() => { r[1] = C.rangDans(etat.hist.s, choisis); });
    },
    'jour-ajoute': () => {
      const cab = ui.jour.slice(11), noms = etat.patients.filter((p) => p.cab === cab);
      fenetre(`<h2>Ajouter un passage</h2><p>${h(C.maj(C.jourLong(ui.jour.slice(0, 10))))}, ${nomSlot(ui.jslot)}</p><div class="champ"><label for="aj-nom">Nom du patient</label><input id="aj-nom" list="aj-liste" autocomplete="off" autocorrect="off" spellcheck="false"><datalist id="aj-liste">${noms.map((p) => `<option value="${h(p.nom)}">`).join('')}</datalist></div><p class="erreur" id="aj-err" role="alert"></p><div class="actions"><button type="button" class="btn" data-a="jour-ajoute-ok">Ajouter</button><button type="button" class="btn clair" data-a="ferme">Annuler</button></div>`);
    },
    'jour-ajoute-ok': () => {
      const nom = document.getElementById('aj-nom').value.trim().replace(/\s+/g, ' ').slice(0, 80);
      if (!nom) { document.getElementById('aj-err').textContent = 'Il manque le nom.'; return; }
      const p = etat.patients.find((x) => x.cab === ui.jour.slice(11) && C.norm(x.nom) === C.norm(nom));
      ferme();
      change(() => ligneJour().push([C.rangDans(etat.hist.f, p ? [p.nom, p.adresse, p.etage] : [nom, '', '']), C.rangDans(etat.hist.s, p ? p.soins.map((s) => s.n) : []), 1]));
      toast(`${p ? p.nom : nom} : passage ajouté`);
    },
    'jour-supprime': async () => {
      const r = await demande('Supprimer cette journée ?', '<p>À utiliser si la tournée n’a pas été faite. Elle ne comptera plus dans l’historique.</p>', [['oui', 'Supprimer', 'rouge'], ['', 'Annuler', 'clair']]);
      if (r === 'oui') avecAnnulation('Journée supprimée de l’historique', () => { delete etat.hist.j[ui.jour]; }, recule);
    },
    'jour-direct': () => { const [d, c] = ui.jour.split('|'); ui.date = d; etat.choix[d] = c; ui.slot = ui.jslot; sauve(); accueil(); },
    carnet: () => { const c = cabDuJour(ui.date); ui.carnet = c ? c.id : etat.cabinets[0].id; ui.q = ''; va('carnet'); },
    'cab-carnet': (d) => { ui.carnet = d.v; rendu(); },
    reglages: () => va('reglages'),
    cabinet: (d) => fenetreCabinet(d.v),
    couleur: (d, el) => { ui.couleur = +d.v; el.parentNode.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === el))); },
    'enregistre-cabinet': (d) => {
      const nom = document.getElementById('c-nom').value.trim(), ville = document.getElementById('c-ville').value.trim();
      if (!nom) { document.getElementById('c-err').textContent = 'Il manque le nom.'; return; }
      const c = cabinet(d.v);
      if (c) Object.assign(c, { nom, ville, couleur: ui.couleur }); else etat.cabinets.push({ id: C.id(), nom, ville, couleur: ui.couleur });
      ferme(); sauve(); rendu();
    },
    'supprime-cabinet': async (d) => {
      const c = cabinet(d.v);
      const r = await demande(`Supprimer ${c.nom} ?`, '<p>Le cabinet, ses patients, ses notes et tout son historique sont effacés de cet appareil.</p>', [['oui', 'Supprimer', 'rouge'], ['', 'Annuler', 'clair']]);
      if (r === 'oui') avecAnnulation(`Cabinet ${c.nom} supprimé`, () => C.supprimeCabinet(etat, c.id));
    },
    sauvegarder: fenetreSauvegarde, restaurer: choisitFichier,
    'prepare-fichier': async (d, el) => {
      const m = document.getElementById('mdp').value, err = document.getElementById('mdp-err');
      if (m.length < 8) { err.textContent = 'Il faut au moins 8 caractères.'; return; }
      if (m !== document.getElementById('mdp2').value) { err.textContent = 'Les deux mots de passe sont différents.'; return; }
      el.disabled = true; el.textContent = 'Préparation…';
      const contenu = await C.chiffre(etat, m);
      fichierPret = new File([contenu], `tournee-sauvegarde-${auj()}.json`, { type: 'application/json' });
      fenetre(`<h2>Fichier prêt</h2><p>${h(fichierPret.name)}</p><p>Choisir ensuite « Enregistrer dans Fichiers ».</p><div class="actions"><button type="button" class="btn" data-a="donne-fichier">Enregistrer le fichier</button><button type="button" class="btn clair" data-a="ferme">Annuler</button></div>`);
    },
    'donne-fichier': async () => {
      if (iOS && navigator.canShare && navigator.canShare({ files: [fichierPret] })) {
        try { await navigator.share({ files: [fichierPret] }); marqueSauvegarde(); return; } catch (e) { if (e.name === 'AbortError') return; }
      }
      const u = URL.createObjectURL(fichierPret), a = document.createElement('a'); a.href = u; a.download = fichierPret.name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 60000);
      marqueSauvegarde();
    },
    exemple: () => { ecris(CLE_MODE, 'exemple'); ecris(CLE_EX, null); ecris(CLE_VUE, null); location.reload(); },
    'quitte-exemple': () => { ecris(CLE_MODE, null); ecris(CLE_EX, null); ecris(CLE_VUE, null); location.reload(); },
    efface: async () => {
      const r = await demande('Tout effacer ?', `<p>${pluriel(etat.cabinets.length, 'cabinet')} et ${pluriel(etat.patients.length, 'patient')} seront effacés de cet appareil. Les fichiers de sauvegarde ne bougent pas.</p>`, [['oui', 'Tout effacer', 'rouge'], ['', 'Annuler', 'clair']]);
      if (r === 'oui') avecAnnulation('Tout est effacé', () => { etat = C.vide(); vue = 'prep'; ui.date = null; });
    },
  };
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-a]'); if (!b || b.disabled) return;
    if (glisse.ignore) { glisse.ignore = false; e.preventDefault(); return; }
    const f = A[b.dataset.a]; if (f) f(b.dataset, b);
  });
  if (!iOS) document.addEventListener('click', (e) => { if (e.target.matches('.natif input') && e.target.showPicker) try { e.target.showPicker(); } catch { /* saisie au clavier */ } });
  document.addEventListener('input', (e) => {
    const c = e.target, i = c.dataset.i; if (!i) return;
    if (c.tagName === 'TEXTAREA' && c.id !== 'edition') agrandit(c);
    if (i === 'form') {
      ui.form[c.dataset.champ] = c.value;
      if (c.dataset.champ === 'nom') document.getElementById('s-nom').innerHTML = suggNoms(ui.form);
      if (c.dataset.champ === 'avant') afficheHeure();
      if (c.dataset.champ === 'au') {
        const ok = C.estDate(c.value), v = document.getElementById('v-au');
        v.textContent = ok ? C.maj(C.jourLong(c.value)) : 'Choisir une date'; v.classList.toggle('vide', !ok);
        $app.querySelector('[data-champ=duree][data-v=jusqu]').textContent = ok ? `Jusqu’au ${C.dateCourte(c.value)}` : 'Jusqu’à une date';
      }
      if (c.dataset.champ === 'adresse') document.getElementById('s-adresse').innerHTML = suggAdresses(ui.form);
    } else if (i === 'cherche') { ui.q = c.value; document.getElementById('carnet').innerHTML = listeCarnet(); } else if (i === 'edition') ui.edition = c.value;
    else if (i === 'lsoins') { etat.reglages.soins = [...new Set(c.value.split('\n').map((x) => x.trim().slice(0, 40)).filter(Boolean))].slice(0, 20); sauve(); } else if (i === 'rapides') { etat.reglages.rapides = [...new Set(c.value.split('\n').map((x) => x.trim().slice(0, 60)).filter(Boolean))].slice(0, 8); sauve(); } else if (i === 'note') {
      const { t } = contexteLive();
      if (c.value.trim()) t.notes[c.dataset.id] = c.value; else delete t.notes[c.dataset.id];
      sauve();
      const l = lignesNote(c.value), n = nbNotes(t);
      $app.querySelectorAll('[data-a=rapide]').forEach((b) => b.setAttribute('aria-pressed', String(l.includes(b.dataset.v))));
      $app.querySelector('.pastille').textContent = `Résumé${n ? ` · ${pluriel(n, 'note')}` : ''}`;
    }
  });
  document.addEventListener('change', (e) => {
    const c = e.target;
    if (c.dataset.i === 'date' && C.estDate(c.value)) { ui.date = c.value; ui.ouverts.clear(); memoVue(); rendu(); }
  });

  /* ---------- Glisser-déposer au doigt ---------- */
  const range = (type, cleBloc, de, vers) => {
    if (de === vers) { rendu(); return; }
    const bl = C.blocs(liste());
    const nouveaux = type === 'rang' ? bl.map((b) => (b.cle === cleBloc ? { ...b, patients: C.deplace(b.patients, de, vers) } : b)) : C.deplace(bl, de, vers);
    change(() => C.poseListe(etat, ui.date, cabJour(), ui.slot, nouveaux.flatMap((b) => b.patients.map((p) => p.id))));
  };
  const glisse = { g: null, ignore: false };
  const suit = () => {
    const g = glisse.g; if (!g) return;
    const haut = g.haut + (g.y + scrollY - g.y0), bas = haut + g.H;
    g.el.style.transform = `translateY(${haut - g.haut}px) rotate(-1deg)`;
    let vers = 0;
    g.places.forEach((r, j) => {
      if (j === g.i) return;
      const milieu = r.haut + r.h / 2, passe = j > g.i ? bas > milieu : haut >= milieu;
      if (passe) vers++;
      const dec = j > g.i ? (passe ? -(g.H + g.ecart) : 0) : (passe ? 0 : g.H + g.ecart);
      g.freres[j].style.transform = dec ? `translateY(${dec}px)` : '';
    });
    g.vers = vers;
  };
  const boucle = () => {
    const g = glisse.g; if (!g || !g.actif) return;
    const h1 = 110, h2 = innerHeight - 150, v = g.y < h1 ? (g.y - h1) / 7 : g.y > h2 ? (g.y - h2) / 7 : 0;
    if (v) { scrollBy(0, Math.max(-18, Math.min(18, v))); suit(); }
    requestAnimationFrame(boucle);
  };
  document.addEventListener('pointerdown', (e) => {
    glisse.ignore = false;
    const p = e.target.closest('[data-drag]'); if (!p || glisse.g || (e.pointerType === 'mouse' && e.button)) return;
    const rang = p.dataset.drag === 'rang', el = p.closest(rang ? '.rang' : '.bloc'), boite = el.parentNode, freres = [...boite.children];
    glisse.g = { p, id: e.pointerId, el, boite, freres, rang, y: e.clientY, y0: e.clientY + scrollY, cy: e.clientY, i: freres.indexOf(el), actif: false };
    try { p.setPointerCapture(e.pointerId); } catch { /* sans conséquence */ }
  });
  document.addEventListener('pointermove', (e) => {
    const g = glisse.g; if (!g || e.pointerId !== g.id) return;
    g.y = e.clientY;
    if (!g.actif) {
      if (Math.abs(e.clientY - g.cy) < 5) return;
      g.actif = true;
      g.places = g.freres.map((x) => { const r = x.getBoundingClientRect(); return { haut: r.top + scrollY, h: r.height }; });
      g.haut = g.places[g.i].haut; g.H = g.places[g.i].h; g.ecart = g.rang ? 0 : 8; g.vers = g.i;
      document.body.classList.add('glisse-actif'); g.el.classList.add('tenu'); if (g.rang) g.el.closest('.bloc').classList.add('deborde');
      requestAnimationFrame(boucle);
    }
    e.preventDefault(); suit();
  }, { passive: false });
  const lache = (e) => {
    const g = glisse.g; if (!g || e.pointerId !== g.id) return;
    glisse.g = null; if (!g.actif) return;
    document.body.classList.remove('glisse-actif');
    if (e.type === 'pointerup') { glisse.ignore = true; setTimeout(() => { glisse.ignore = false; }, 80); range(g.rang ? 'rang' : 'bloc', g.rang ? g.el.closest('.bloc').dataset.cle : '', g.i, g.vers); } else rendu();
  };
  document.addEventListener('pointerup', lache);
  document.addEventListener('pointercancel', lache);
  document.addEventListener('contextmenu', (e) => { if (e.target.closest('[data-drag]')) e.preventDefault(); });

  /* ---------- Démarrage ---------- */
  if (C.purge(etat, auj())) sauve(false);
  choisitJour();
  try {
    const m = JSON.parse(lis(CLE_VUE) || 'null');
    history.replaceState({ vue: 'prep', n: 0 }, '');
    if (m && m.date === auj() && cabDuJour(m.date) && (m.vue === 'live' || m.vue === 'prep')) {
      ui.date = m.date; ui.slot = m.slot === 'a' ? 'a' : 'm';
      if (m.vue === 'live' && enCours(m.date)) { profondeur = 1; vue = 'live'; history.pushState({ vue, n: 1 }, ''); }
    }
  } catch { /* on repart de l'écran principal */ }
  rendu();
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (vue === 'resume') gardeEdition(); return; }
    if (vue === 'resume' && ui.edition === null) rendu();
    if (jourAffiche !== auj() && C.archive(etat, auj())) sauve(false);
    if (jourAffiche !== auj() && vue !== 'form') { choisitJour(); accueil(); }
    if (maj) maj.update().catch(() => {});
  });
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  let maj = null;
  if ('serviceWorker' in navigator && isSecureContext) {
    const deja = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('sw.js').then((r) => { maj = r; }).catch(() => {});
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (deja) toast('Nouvelle version prête', { t: 'Recharger', f: () => location.reload() }); });
  }
})();
