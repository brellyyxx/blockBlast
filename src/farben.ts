// Hier kannst du alles umfärben. Licht und Schatten der Blöcke kommen automatisch dazu.
export const BLOCKFARBEN = [
  'transparent', // 0 = leeres Feld
  '#f5423f', // 1
  '#ff8a1f', // 2
  '#ffc61a', // 3
  '#2fc95b', // 4
  '#2f8dff', // 5
  '#a24bff', // 6
];

// Hintergrund (oben, unten). Je höher die Combo, desto weiter hinten in der Liste.
export const HINTERGRUND = [
  ['#3b4fa8', '#232c6b'], // normal
  ['#6a3fb5', '#2c2470'], // ab Combo x3
  ['#b5367f', '#43206b'], // ab Combo x5
  ['#d9562b', '#5e1f55'], // ab Combo x8
] as const;
export const KOMBO_STUFEN = [3, 5, 8];
export const BRETT = '#161c45';
export const LEERES_FELD = '#1e2657';
export const GOLD = '#ffd84d';
