'use strict';
/* Données inventées pour essayer l'appli. Elles sont rangées à part et n'approchent jamais les vraies. */
const Exemple = (auj) => {
  const e = Coeur.vide();
  const demain = Coeur.plusJours(auj, 1), hier = Coeur.plusJours(auj, -1), debut = Coeur.plusJours(auj, -40);
  e.cabinets = [
    { id: 'exc1', nom: 'A', ville: 'Villexemple', couleur: 1 },
    { id: 'exc2', nom: 'B', ville: 'Villexemple', couleur: 0 },
    { id: 'exc3', nom: 'C', ville: 'Villexemple', couleur: 2 },
  ];
  const noms = ('Abricot Cerise Citron Framboise Myrtille Mirabelle Groseille Cassis Pastèque Papaye Mangue Ananas Kiwi Litchi Datte Figue Châtaigne Noisette Amande Pistache Carotte Courgette Potiron Radis Navet '
    + 'Poireau Brocoli Artichaut Épinard Fenouil Céleri Concombre Poivron Tomate Aubergine Betterave Laitue Endive Cresson Persil Basilic Thym Romarin Sauge Menthe Ciboulette Coriandre Safran Vanille Cannelle '
    + 'Muscade Paprika Curcuma Gingembre Réglisse Caramel Nougat Praline Meringue Biscuit Gaufre Brioche Crêpe Croissant Chouquette Macaron').split(' ');
  const etages = ['rdc', '1er étage', '2e étage', '2e étage', '3e étage', '4e étage', '5e étage', '6e étage', '7e étage'];
  const melange = [['Insuline', 'Médicaments'], ['Pansement simple'], ['Gouttes yeux'], ['Prise de sang'], ['Toilette'], ['Médicaments'], ['Insuline'], ['Injection']];
  let n = 0;
  const ajoute = (cab, adresse, etage, m, a, plus) => {
    const p = { id: `exp${n}`, cab, nom: `${n % 5 < 3 ? 'Mme' : 'M.'} ${noms[n % noms.length]}`, adresse, etage: etage || '', avant: '', m, i: false, a, duree: 'toujours', du: debut, au: null, savoir: '', tel: '', jours: [], tard: [], soins: melange[n % melange.length].map((x) => ({ n: x, m, i: false, a })), ...plus };
    n++; e.patients.push(p); return p;
  };
  const immeubles = [['12 allée des Nuages', 4], ['3 allée des Nuages', 6], ['8 impasse de la Lune', 1], ['27 avenue des Comètes', 9], ['41 rue du Soleil', 1], ['5 rue du Tonnerre', 7],
    ['2 place des Étoiles', 1], ['19 rue de la Pluie', 5], ['60 avenue du Vent', 1], ['7 allée des Planètes', 7], ['15 rue du Brouillard', 1], ['33 rue de la Neige', 3]];
  const groupeB = [];
  for (const [adr, nb] of immeubles) for (let i = 0; i < nb; i++) groupeB.push(ajoute('exc2', adr, nb > 1 ? etages[i] : '', true, n % 6 !== 5));
  const pose = (i, x) => Object.assign(groupeB[i], x);
  const partout = (x) => ({ n: x, m: true, i: true, a: true });
  // Numéros réservés aux fictions : ils n'appartiennent à personne.
  pose(0, { avant: '07:30', i: true, tel: '06 39 98 00 01', soins: [partout('Insuline'), { n: 'Pansement simple', m: true, i: false, a: false }] });
  pose(1, { a: false, soins: [{ n: 'Pansement complexe', m: true, i: false, a: false, r: 2 }] });
  pose(2, { duree: 'jusqu', au: Coeur.plusJours(auj, 16), a: false });
  pose(3, { duree: 'une', du: demain, au: demain, a: false });
  pose(6, { savoir: 'Sonner deux fois', tel: '06 39 98 00 02' });
  pose(13, { i: true, soins: [partout('Insuline')] });
  pose(20, { jours: [1, 3, 5] });
  pose(10, { savoir: 'Prendre l’escalier B' });
  ajoute('exc2', '14 rue du Tonnerre', '', false, true, { du: demain, duree: 'jusqu', au: Coeur.plusJours(auj, 9) });
  for (let i = 0; i < 14; i++) ajoute('exc1', `${3 + i * 7} rue ${['de la Brume', 'du Givre', 'de l’Aurore', 'de l’Éclipse'][i % 4]}`, '', true, i % 2 === 0);
  for (let i = 0; i < 18; i++) ajoute('exc3', `${5 + i * 4} ${['chemin de l’Orage', 'rue de la Rosée', 'rue du Crépuscule'][i % 3]}`, '', i % 3 !== 0, true);

  const ids = (s) => Coeur.listeDe(e, hier, 'exc2', s).map((p) => p.id);
  const matin = ids('m'), aprem = ids('a').reverse();
  Coeur.poseListe(e, hier, 'exc2', 'm', matin);
  Coeur.poseListe(e, hier, 'exc2', 'a', aprem);
  Coeur.metApart(e, hier, 'exc2', 'm', groupeB[2].id);
  Coeur.retire(e, hier, 'exc2', 'm', [groupeB[1].id]);   // son pansement se fait 1 jour sur 2
  const t = Coeur.assureTour(e, hier, 'exc2');
  t.prete = true;
  for (const s of Coeur.SLOTS) { t[s].fini = true; for (const x of t[s].liste) Coeur.coche(e, hier, 'exc2', s, x, true); }
  Coeur.coche(e, hier, 'exc2', 'm', groupeB[10].id, false);
  t.notes[groupeB[4].id] = 'Médicaments à chercher';
  t.notes[groupeB[6].id] = 'Ordonnance à refaire';
  // Quelques journées plus anciennes, pour remplir l'historique.
  [[2, 'exc2'], [5, 'exc1'], [6, 'exc1'], [8, 'exc3'], [9, 'exc3'], [27, 'exc2'], [28, 'exc1']].forEach(([recul, cab]) => {
    const d = Coeur.plusJours(auj, -recul);
    e.choix[d] = cab;
    for (const s of Coeur.SLOTS) {
      Coeur.poseListe(e, d, cab, s, Coeur.listeDe(e, d, cab, s).map((p) => p.id));
      Coeur.listeDe(e, d, cab, s).forEach((p, i) => { if (recul !== 2 || i !== 4) Coeur.coche(e, d, cab, s, p.id, true); });
    }
  });
  e.choix[hier] = 'exc2'; e.choix[auj] = 'exc2'; e.choix[demain] = 'exc2';
  Coeur.archive(e, auj);
  return e;
};
if (typeof module !== 'undefined') module.exports = Exemple;
