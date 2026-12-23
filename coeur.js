'use strict';
/* Règles de l'appli, sans affichage : dates, ordre des tournées, résumé, sauvegarde. */
const Coeur = (() => {
  const SLOTS = ['m', 'a'];
  const JOURS_TOURS = 31;        // détail de travail (ordre, résumé) des journées passées
  const JOURS_HISTORIQUE = 400;  // historique figé des passages : 13 mois
  const JOURS_TERMINES = 90;     // les patients terminés quittent le carnet après ce délai, pas l'historique

  /* ---------- Dates (toujours en heure locale, format AAAA-MM-JJ) ---------- */
  const p2 = (n) => String(n).padStart(2, '0');
  const iso = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
  const versDate = (s) => { const [a, m, j] = s.split('-').map(Number); return new Date(a, m - 1, j, 12); };
  const plusJours = (s, n) => { const d = versDate(s); d.setDate(d.getDate() + n); return iso(d); };
  const estDate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && iso(versDate(s)) === s;
  const fmt = (opts) => { const f = new Intl.DateTimeFormat('fr-FR', opts); return (s) => f.format(versDate(s)).replace(/^1 /, '1er ').replace(/ 1 /, ' 1er '); };
  const jourLong = fmt({ weekday: 'long', day: 'numeric', month: 'long' });
  const jourNum = fmt({ weekday: 'long', day: 'numeric' });
  const dateCourte = fmt({ day: 'numeric', month: 'short' });
  const dateLongue = fmt({ day: 'numeric', month: 'long' });
  const nomJour = fmt({ weekday: 'long' });
  const maj = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const heure = (s) => { const [hh, mm] = s.split(':').map(Number); return mm ? `${hh} h ${p2(mm)}` : `${hh} h`; };

  /* ---------- Textes ---------- */
  const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const CIVILITES = new Set(['m', 'mme', 'mr', 'mlle', 'et', 'dr', 'monsieur', 'madame', 'mademoiselle']);
  const initiales = (nom) => String(nom).trim().split(/\s+/).map((mot) => {
    const n = norm(mot);
    if (CIVILITES.has(n)) return mot;
    return maj(mot.charAt(0)) + '.';
  }).join(' ');
  const minuscule = (s) => (/^.[a-zà-ÿ' ]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s);

  /* ---------- État ---------- */
  let compteur = 0;
  const id = () => Date.now().toString(36) + (compteur++).toString(36) + Math.random().toString(36).slice(2, 6);
  const NOTES_RAPIDES = ['Ordonnance à refaire', 'Médicaments à chercher'];
  const SOINS = ['Insuline', 'Médicaments', 'Gouttes yeux', 'Prise de sang', 'Injection', 'Pansement', 'Toilette', 'Perfusion'];
  const vide = () => ({ v: 1, cabinets: [], patients: [], ordre: {}, choix: {}, tours: {}, reglages: { gps: 'google', rapides: NOTES_RAPIDES.slice(), soins: SOINS.slice() }, hist: { f: [], s: [], j: {} }, sauvegarde: null, modif: null });
  const cleTour = (date, cab) => `${date}|${cab}`;
  const demi = () => ({ liste: null, retires: [], faits: {}, vus: {}, fini: false, pos: null });
  const tour = (e, date, cab) => e.tours[cleTour(date, cab)] || null;
  const assureTour = (e, date, cab) => {
    const k = cleTour(date, cab);
    if (!e.tours[k]) e.tours[k] = { m: demi(), a: demi(), notes: {}, resume: null, prete: false };
    return e.tours[k];
  };

  const actif = (p, date) => p.du <= date && (p.duree === 'toujours' || (!!p.au && date <= p.au));
  const termine = (p, date) => p.duree !== 'toujours' && !!p.au && p.au < date;
  const cleAdresse = (p) => norm(p.adresse) || `sans-adresse ${p.id}`;

  /* Même adresse = même bloc : on regroupe à la place du premier. */
  const regroupe = (liste) => {
    const groupes = new Map();
    for (const p of liste) { const k = cleAdresse(p); if (!groupes.has(k)) groupes.set(k, []); groupes.get(k).push(p); }
    return [...groupes.values()].flat();
  };
  const blocs = (liste) => {
    const res = [];
    for (const p of liste) {
      const k = cleAdresse(p), d = res[res.length - 1];
      if (d && d.cle === k) d.patients.push(p); else res.push({ cle: k, adresse: p.adresse, patients: [p] });
    }
    return res;
  };

  /* Pendant la tournée : les patients sans adresse qui se suivent forment un seul arrêt, une simple liste à cocher. */
  const arrets = (liste) => {
    const res = [];
    for (const b of blocs(liste)) {
      const d = res[res.length - 1], sans = !norm(b.adresse);
      if (d && sans && d.sans) { d.patients.push(...b.patients); d.cles.push(b.cle); } else res.push({ ...b, patients: b.patients.slice(), cles: [b.cle], sans });
    }
    return res;
  };

  const possibles = (e, date, cab, slot) => e.patients.filter((p) => p.cab === cab && p[slot] && actif(p, date));

  /* Liste du jour : ordre du jour s'il existe, sinon dernier ordre connu. Personne n'est oublié en silence. */
  const listeDe = (e, date, cab, slot) => {
    const t = tour(e, date, cab);
    const retires = new Set(t ? t[slot].retires : []);
    const dispo = new Map(possibles(e, date, cab, slot).filter((p) => !retires.has(p.id)).map((p) => [p.id, p]));
    const base = (t && t[slot].liste) || (e.ordre[cab] && e.ordre[cab][slot]) || [];
    const res = [];
    for (const pid of base) if (dispo.has(pid)) { res.push(dispo.get(pid)); dispo.delete(pid); }
    return regroupe([...res, ...dispo.values()]);
  };
  const retiresDe = (e, date, cab, slot) => {
    const t = tour(e, date, cab);
    const r = new Set(t ? t[slot].retires : []);
    return regroupe(possibles(e, date, cab, slot).filter((p) => r.has(p.id)));
  };

  /* Les patients absents ce jour-là gardent leur place dans l'ordre habituel. */
  const fusionneOrdre = (ancien, nouveau) => {
    const res = nouveau.slice(), la = new Set(nouveau);
    ancien.forEach((pid, i) => {
      if (la.has(pid)) return;
      let j = i - 1;
      while (j >= 0 && !la.has(ancien[j])) j--;
      res.splice(j < 0 ? 0 : res.indexOf(ancien[j]) + 1, 0, pid);
      la.add(pid);
    });
    return res;
  };
  const poseListe = (e, date, cab, slot, ids) => {
    assureTour(e, date, cab)[slot].liste = ids.slice();
    if (!e.ordre[cab]) e.ordre[cab] = { m: [], a: [] };
    const connus = new Set(e.patients.map((p) => p.id));
    e.ordre[cab][slot] = fusionneOrdre(e.ordre[cab][slot].filter((x) => connus.has(x)), ids);
  };
  const deplace = (tab, de, vers) => { const r = tab.slice(); const [x] = r.splice(de, 1); r.splice(vers, 0, x); return r; };

  const retire = (e, date, cab, slot, ids) => {
    const reste = listeDe(e, date, cab, slot).map((p) => p.id).filter((x) => !ids.includes(x));
    const t = assureTour(e, date, cab)[slot];
    t.retires = [...new Set([...t.retires, ...ids])];
    for (const x of ids) { delete t.faits[x]; delete t.vus[x]; }
    poseListe(e, date, cab, slot, reste);
  };
  const remet = (e, date, cab, slot, ids) => {
    const avant = listeDe(e, date, cab, slot).map((p) => p.id);
    const t = assureTour(e, date, cab)[slot];
    t.retires = t.retires.filter((x) => !ids.includes(x));
    t.liste = [...avant, ...ids.filter((x) => !avant.includes(x))];
    poseListe(e, date, cab, slot, listeDe(e, date, cab, slot).map((p) => p.id));
  };

  const dernierJour = (e, cab, slot, avantDate) => Object.keys(e.tours)
    .filter((k) => k.endsWith(`|${cab}`) && k.slice(0, 10) < avantDate && e.tours[k][slot].liste)
    .map((k) => k.slice(0, 10)).sort().pop() || null;
  const aHistorique = (e, cab, avantDate) => Object.keys(e.tours)
    .some((k) => k.endsWith(`|${cab}`) && k.slice(0, 10) < avantDate && (e.tours[k].prete || SLOTS.some((s) => Object.keys(e.tours[k][s].faits).length)));

  const supprimePatient = (e, pid) => {
    e.patients = e.patients.filter((p) => p.id !== pid);
    for (const c of Object.values(e.ordre)) for (const s of SLOTS) c[s] = c[s].filter((x) => x !== pid);
    // Les passages déjà cochés restent : ils ont eu lieu et servent à l'historique.
    for (const t of Object.values(e.tours)) for (const s of SLOTS) {
      if (t[s].liste) t[s].liste = t[s].liste.filter((x) => x !== pid);
      t[s].retires = t[s].retires.filter((x) => x !== pid);
    }
  };

  /* ---------- Historique : une photo de chaque passage, qui ne bouge plus ensuite ----------
     hist.f = fiches [nom, adresse, étage], hist.s = listes de soins, hist.j = journées.
     Un passage = [n° de fiche, n° de soins, fait (0 ou 1), note éventuelle] : quelques octets, pour tenir 13 mois. */
  const soinsDe = (p, slot) => (p.soins || []).filter((s) => s[slot]).map((s) => s.n);
  const phraseSoins = (l) => l.map((x, i) => (i ? minuscule(x) : x)).join(', ');
  const rangDans = (table, v) => { const k = JSON.stringify(v), i = table.findIndex((x) => JSON.stringify(x) === k); return i < 0 ? table.push(v) - 1 : i; };
  const photo = (e, p, slot) => [rangDans(e.hist.f, [p.nom, p.adresse, p.etage]), rangDans(e.hist.s, soinsDe(p, slot))];
  const coche = (e, date, cab, slot, pid, fait) => {
    const d = assureTour(e, date, cab)[slot], p = e.patients.find((x) => x.id === pid);
    if (!fait) { delete d.faits[pid]; delete d.vus[pid]; return; }
    d.faits[pid] = Date.now();
    if (p) d.vus[pid] = photo(e, p, slot);
  };
  /* Fiche corrigée le jour même : nom et adresse suivent ; les soins aussi s'ils n'étaient pas encore remplis. */
  const suitFiche = (e, date, p) => {
    const t = tour(e, date, p.cab); if (!t) return;
    for (const s of SLOTS) if (t[s].vus[p.id]) {
      const n = photo(e, p, s);
      t[s].vus[p.id] = [n[0], e.hist.s[t[s].vus[p.id][1]].length ? t[s].vus[p.id][1] : n[1]];
    }
  };
  const instantane = (e, date, cab) => {
    const t = tour(e, date, cab), j = { m: [], a: [] }, notees = new Set();
    if (!t) return j;
    for (const s of SLOTS) {
      const d = t[s], mis = new Set();
      const pousse = (pid, ph, fait) => {
        const n = notees.has(pid) ? '' : (t.notes[pid] || '').trim().replace(/\s*\n+\s*/g, ' ; ');
        if (n) notees.add(pid);
        j[s].push(n ? [ph[0], ph[1], fait, n] : [ph[0], ph[1], fait]);
      };
      for (const p of listeDe(e, date, cab, s)) { mis.add(p.id); pousse(p.id, (d.faits[p.id] && d.vus[p.id]) || photo(e, p, s), d.faits[p.id] ? 1 : 0); }
      for (const pid of Object.keys(d.faits)) if (!mis.has(pid)) {
        const p = e.patients.find((x) => x.id === pid), ph = d.vus[pid] || (p && photo(e, p, s));
        if (ph) pousse(pid, ph, 1);
      }
    }
    return j;
  };
  const nbFaits = (t) => SLOTS.reduce((n, s) => n + Object.keys(t[s].faits).length, 0);
  const travaille = (e, date, cab) => {
    const t = tour(e, date, cab); if (!t) return false;
    const choisi = e.choix[date] === cab || (!e.choix[date] && e.cabinets.length === 1);
    return nbFaits(t) > 0 || (choisi && (t.prete || SLOTS.some((s) => t[s].liste && t[s].liste.length > 0)));
  };
  const archive = (e, auj) => {
    let n = 0;
    for (const [k, t] of Object.entries(e.tours)) {
      const [d, c] = k.split('|');
      if (d >= auj || t.archive) continue;
      t.archive = true; n++;
      if (!e.hist.j[k] && travaille(e, d, c)) { const j = instantane(e, d, c); if (j.m.length + j.a.length) e.hist.j[k] = j; }
    }
    return n;
  };
  /* Retire des tables les fiches et soins que plus aucun passage n'utilise. */
  const compacte = (e) => {
    const table = (nom) => { const vieux = e.hist[nom], neuf = [], ou = new Map(); return { prend: (i) => { if (!ou.has(i)) { ou.set(i, neuf.length); neuf.push(vieux[i]); } return ou.get(i); }, neuf }; };
    const f = table('f'), s = table('s'), change = (r) => { r[0] = f.prend(r[0]); r[1] = s.prend(r[1]); };
    for (const j of Object.values(e.hist.j)) for (const x of SLOTS) j[x].forEach(change);
    for (const t of Object.values(e.tours)) for (const x of SLOTS) Object.values(t[x].vus).forEach(change);
    e.hist.f = f.neuf; e.hist.s = s.neuf;
  };
  const compte = (j) => { const n = (s, v) => j[s].filter((r) => r[2] === v).length; return { m: n('m', 1), a: n('a', 1), manque: n('m', 0) + n('a', 0) }; };
  const moisHistorique = (e, mois, cab, auj) => {
    const res = Object.entries(e.hist.j).map(([k, j]) => ({ k, date: k.slice(0, 10), cab: k.slice(11), ...compte(j) }));
    for (const c of e.cabinets) { const t = tour(e, auj, c.id); if (t && nbFaits(t)) res.push({ k: cleTour(auj, c.id), date: auj, cab: c.id, ...compte(instantane(e, auj, c.id)), jour: true }); }
    return res.filter((r) => r.date.startsWith(mois) && (!cab || r.cab === cab)).sort((x, y) => (x.date < y.date ? 1 : x.date > y.date ? -1 : 0));
  };
  const supprimeCabinet = (e, cab) => {
    e.cabinets = e.cabinets.filter((c) => c.id !== cab);
    e.patients = e.patients.filter((p) => p.cab !== cab);
    delete e.ordre[cab];
    for (const o of [e.tours, e.hist.j]) for (const k of Object.keys(o)) if (k.endsWith(`|${cab}`)) delete o[k];
    compacte(e);
    for (const d of Object.keys(e.choix)) if (e.choix[d] === cab) delete e.choix[d];
  };
  const purge = (e, auj) => {
    archive(e, auj);
    const vieux = plusJours(auj, -JOURS_TOURS), ancien = plusJours(auj, -JOURS_HISTORIQUE), finis = plusJours(auj, -JOURS_TERMINES);
    let n = 0;
    for (const k of Object.keys(e.tours)) if (k.slice(0, 10) < vieux) { delete e.tours[k]; n++; }
    for (const d of Object.keys(e.choix)) if (d < vieux) delete e.choix[d];
    for (const k of Object.keys(e.hist.j)) if (k.slice(0, 10) < ancien) { delete e.hist.j[k]; n++; }
    for (const p of e.patients.filter((x) => termine(x, finis))) { supprimePatient(e, p.id); n++; }
    compacte(e);
    return n;
  };

  /* ---------- Résumé du soir ---------- */
  const nonVus = (e, date, cab, slot) => {
    const t = tour(e, date, cab);
    if (!t) return [];
    const liste = listeDe(e, date, cab, slot), faits = t[slot].faits;
    if (t[slot].fini) return liste.filter((p) => !faits[p.id]);
    let dernier = -1;
    liste.forEach((p, i) => { if (faits[p.id]) dernier = i; });
    return liste.filter((p, i) => i < dernier && !faits[p.id]);
  };
  const passages = (p) => (p.m && p.a ? 'matin et après-midi' : p.m ? 'matin' : 'après-midi');
  const resume = (e, date, cab, complet) => {
    const t = tour(e, date, cab) || { notes: {} };
    const lieu = (p) => [p.adresse, p.etage].filter(Boolean).join(', ');
    const nom = (p) => (complet ? p.nom + (lieu(p) ? ` (${lieu(p)})` : '') : initiales(p.nom));
    const parId = new Map(e.patients.map((p) => [p.id, p]));
    const ordre = [...new Set(SLOTS.flatMap((s) => listeDe(e, date, cab, s)).map((p) => p.id))];
    const rang = (pid) => { const i = ordre.indexOf(pid); return i < 0 ? 1e6 : i; };
    const jour = ordre.map((x) => parId.get(x));
    const sections = [];
    const ajoute = (titre, lignes) => { if (lignes.length) sections.push(`${titre} :\n${lignes.map((l) => `– ${l}`).join('\n')}`); };

    ajoute('À faire demain', Object.keys(t.notes).filter((x) => parId.has(x) && t.notes[x].trim()).sort((x, y) => rang(x) - rang(y))
      .map((x) => `${nom(parId.get(x))} : ${minuscule(t.notes[x].trim().replace(/\s*\n+\s*/g, ' ; '))}`));
    if (aHistorique(e, cab, date)) {
      ajoute('Nouveau', jour.filter((p) => p.du === date && p.duree !== 'une').map((p) => {
        const d = [passages(p), p.duree === 'jusqu' ? `jusqu’au ${dateLongue(p.au)}` : '', p.avant ? `avant ${heure(p.avant)}` : '', complet && p.savoir ? p.savoir : ''];
        return `${nom(p)} : ${d.filter(Boolean).join(', ')}`;
      }));
    }
    ajoute('Terminé', jour.filter((p) => p.duree !== 'toujours' && p.au === date).map((p) => `${nom(p)} : ne plus passer`));
    ajoute('Pas vu aujourd’hui', SLOTS.flatMap((s) => nonVus(e, date, cab, s).map((p) => `${nom(p)} : ${s === 'm' ? 'matin' : 'après-midi'}`)));
    if (!sections.length) sections.push('Rien de particulier à signaler.');
    return ['Bonsoir, voici les infos de la tournée d’aujourd’hui.', ...sections, 'Bonne tournée !'].join('\n\n');
  };

  /* ---------- GPS ---------- */
  const adresseGps = (p, ville) => {
    const a = String(p.adresse || '').trim();
    if (!a) return '';
    return ville && !/,|\b\d{5}\b/.test(a) ? `${a}, ${ville}` : a;
  };
  const liensGps = (gps, adresse) => {
    const q = encodeURIComponent(adresse);
    return {
      google: { nom: 'Google Maps', appli: `comgooglemaps://?daddr=${q}&directionsmode=driving`, web: `https://www.google.com/maps/dir/?api=1&destination=${q}&travelmode=driving` },
      plans: { nom: 'Plans', appli: `maps://?daddr=${q}&dirflg=d`, web: `https://maps.apple.com/?daddr=${q}&dirflg=d` },
      waze: { nom: 'Waze', appli: `waze://?q=${q}&navigate=yes`, web: `https://waze.com/ul?q=${q}&navigate=yes` },
    }[gps];
  };

  /* ---------- Lecture d'un état enregistré ou restauré : on ne garde que ce qui est connu ---------- */
  const texte = (x, max = 300) => (typeof x === 'string' ? x.slice(0, max) : '');
  const soin = (x) => texte(x, 40).trim();
  const estId = (x) => typeof x === 'string' && /^[a-z0-9]{1,40}$/.test(x);
  const nettoie = (brut) => {
    if (!brut || typeof brut !== 'object' || brut.v !== 1 || !Array.isArray(brut.cabinets) || !Array.isArray(brut.patients)) return null;
    const e = vide();
    e.cabinets = brut.cabinets.filter((c) => c && estId(c.id) && texte(c.nom).trim())
      .map((c) => ({ id: c.id, nom: texte(c.nom, 40), ville: texte(c.ville, 80), couleur: Number.isInteger(c.couleur) && c.couleur >= 0 && c.couleur < 6 ? c.couleur : 0 }));
    const cabs = new Set(e.cabinets.map((c) => c.id));
    e.patients = brut.patients.filter((p) => p && estId(p.id) && cabs.has(p.cab) && texte(p.nom).trim() && estDate(p.du)).map((p) => {
      const duree = ['une', 'jusqu', 'toujours'].includes(p.duree) ? p.duree : 'toujours';
      return { id: p.id, cab: p.cab, nom: texte(p.nom, 80), adresse: texte(p.adresse, 160), etage: texte(p.etage, 40), avant: /^\d{2}:\d{2}$/.test(p.avant) ? p.avant : '',
        m: !!p.m, a: !!p.a, duree: duree !== 'toujours' && !estDate(p.au) ? 'toujours' : duree, du: p.du, au: duree !== 'toujours' && estDate(p.au) ? p.au : null, savoir: texte(p.savoir, 300),
        soins: (Array.isArray(p.soins) ? p.soins : []).filter((s) => s && soin(s.n)).slice(0, 20).map((s) => ({ n: soin(s.n), m: !!s.m, a: !!s.a })) };
    });
    const pats = new Set(e.patients.map((p) => p.id));
    const h0 = brut.hist || {};
    if (Array.isArray(h0.f) && Array.isArray(h0.s)) {
      e.hist.f = h0.f.map((x) => [0, 1, 2].map((i) => texte(Array.isArray(x) ? x[i] : '', 160)));
      e.hist.s = h0.s.map((x) => (Array.isArray(x) ? x.map(soin).filter(Boolean) : []));
    }
    const bon = (r) => Array.isArray(r) && Number.isInteger(r[0]) && r[0] >= 0 && r[0] < e.hist.f.length && Number.isInteger(r[1]) && r[1] >= 0 && r[1] < e.hist.s.length;
    for (const [k, j] of Object.entries(h0.j || {})) {
      const [d, c] = k.split('|');
      if (!estDate(d) || !cabs.has(c) || !j) continue;
      e.hist.j[k] = {};
      for (const s of SLOTS) e.hist.j[k][s] = (Array.isArray(j[s]) ? j[s] : []).filter(bon).map((r) => (texte(r[3]) ? [r[0], r[1], r[2] ? 1 : 0, texte(r[3], 1000)] : [r[0], r[1], r[2] ? 1 : 0]));
    }
    const ids = (l) => (Array.isArray(l) ? [...new Set(l.filter((x) => pats.has(x)))] : []);
    for (const c of cabs) { const o = brut.ordre && brut.ordre[c]; if (o) e.ordre[c] = { m: ids(o.m), a: ids(o.a) }; }
    for (const [d, c] of Object.entries(brut.choix || {})) if (estDate(d) && cabs.has(c)) e.choix[d] = c;
    for (const [k, t] of Object.entries(brut.tours || {})) {
      const [d, c] = k.split('|');
      if (!estDate(d) || !cabs.has(c) || !t) continue;
      const n = assureTour(e, d, c);
      n.prete = !!t.prete; if (t.archive) n.archive = true;
      if (t.resume && typeof t.resume.texte === 'string') n.resume = { texte: texte(t.resume.texte, 20000), complet: !!t.resume.complet, base: texte(t.resume.base, 20000) };
      for (const [pid, x] of Object.entries(t.notes || {})) if (estId(pid) && texte(x)) n.notes[pid] = texte(x, 1000);
      for (const s of SLOTS) {
        const o = t[s]; if (!o) continue;
        n[s].liste = Array.isArray(o.liste) ? ids(o.liste) : null;
        n[s].retires = ids(o.retires); n[s].fini = !!o.fini; n[s].pos = typeof o.pos === 'string' ? o.pos : null;
        for (const [pid, v] of Object.entries(o.vus || {})) if (estId(pid) && bon(v)) n[s].vus[pid] = [v[0], v[1]];
        for (const pid of Object.keys(o.faits || {})) if (pats.has(pid) || n[s].vus[pid]) n[s].faits[pid] = Number(o.faits[pid]) || 1;
      }
    }
    const r = brut.reglages || {};
    if (['google', 'plans', 'waze'].includes(r.gps)) e.reglages.gps = r.gps;
    if (Array.isArray(r.rapides)) e.reglages.rapides = r.rapides.map((x) => texte(x, 60).trim()).filter(Boolean).slice(0, 8);
    if (Array.isArray(r.soins)) e.reglages.soins = [...new Set(r.soins.map(soin).filter(Boolean))].slice(0, 20);
    e.sauvegarde = Number(brut.sauvegarde) || null; e.modif = Number(brut.modif) || null;
    return e;
  };

  /* ---------- Sauvegarde chiffrée (AES-GCM, clé tirée du mot de passe) ---------- */
  const TOURS_CLE = 600000;
  const b64 = (buf) => { let s = ''; for (const o of new Uint8Array(buf)) s += String.fromCharCode(o); return btoa(s); };
  const deB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const cle = async (mdp, sel, iterations) => {
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(mdp.normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: sel, iterations }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  };
  const chiffre = async (e, mdp) => {
    const sel = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
    const donnees = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await cle(mdp, sel, TOURS_CLE), new TextEncoder().encode(JSON.stringify(e)));
    return JSON.stringify({ appli: 'tournee', format: 1, date: new Date().toISOString(), iterations: TOURS_CLE, sel: b64(sel), iv: b64(iv), donnees: b64(donnees) });
  };
  const dechiffre = async (contenu, mdp) => {
    let f;
    try { f = JSON.parse(contenu); } catch { throw new Error('fichier'); }
    if (!f || f.appli !== 'tournee' || f.format !== 1 || !(f.iterations >= 1000 && f.iterations <= 5e6)) throw new Error('fichier');
    let clair;
    try { clair = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: deB64(f.iv) }, await cle(mdp, deB64(f.sel), f.iterations), deB64(f.donnees)); } catch { throw new Error('motdepasse'); }
    const e = nettoie(JSON.parse(new TextDecoder().decode(clair)));
    if (!e) throw new Error('fichier');
    return { etat: e, date: f.date };
  };

  return { SLOTS, JOURS_TERMINES, iso, plusJours, estDate, jourLong, jourNum, dateCourte, dateLongue, nomJour, maj, heure, norm, initiales, id, vide, tour, assureTour, actif, termine,
    cleAdresse, blocs, arrets, listeDe, retiresDe, fusionneOrdre, poseListe, deplace, retire, remet, dernierJour, aHistorique, supprimePatient, supprimeCabinet, purge, soinsDe, phraseSoins, rangDans, coche, suitFiche, instantane, archive, compacte, compte, moisHistorique, nbFaits, nonVus, resume,
    adresseGps, liensGps, nettoie, chiffre, dechiffre };
})();
if (typeof module !== 'undefined') module.exports = Coeur;
