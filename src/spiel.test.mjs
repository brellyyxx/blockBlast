// Starten mit: node src/spiel.test.mjs
import assert from 'node:assert/strict';
import {
  dreiFaire,
  FORMEN,
  leeresFeld,
  loesbar,
  naechsterPlatz,
  passt,
  passtIrgendwo,
  setzen,
  zufallsForm,
} from './spiel.ts';

const eins = { farbe: 1, felder: [[1]] };
const quadrat = { farbe: 5, felder: [[1, 1], [1, 1]] };

// Alle Formen: jede Drehung genau einmal, der einzelne Stein vorne
assert.equal(FORMEN.length, 41);
assert.equal(new Set(FORMEN.map((f) => JSON.stringify(f.felder))).size, 41);
assert.deepEqual(FORMEN[0].felder, [[1]]);

// Rand und belegte Felder
assert(passt(leeresFeld(), quadrat, 6, 6));
assert(!passt(leeresFeld(), quadrat, 7, 6));
assert(!passt(leeresFeld(), quadrat, 0, 7));
assert(!passt(leeresFeld(), quadrat, -1, 0));
assert(!passt(setzen(leeresFeld(), eins, 1, 1).feld, quadrat, 0, 0));

// Volle Reihe und Spalte gleichzeitig: beide weg, der Rest bleibt
const kreuz = leeresFeld().map((_, i) => (i !== 0 && (i < 8 || i % 8 === 0) ? 2 : 0));
kreuz[63] = 3;
const danach = setzen(kreuz, eins, 0, 0);
assert.equal(danach.punkte, 10 + 200 * 4);
assert.deepEqual(danach.feld, leeresFeld().with(63, 3));

assert.equal(danach.weg.length, 15);
assert(!danach.allesLeer);

// Combo wächst mit jeder Linie, hält 3 Züge und ist dann weg
const fastReihe = leeresFeld().map((_, i) => (i > 0 && i < 8 ? 2 : 0)).with(63, 3);
const zwei = setzen(fastReihe, eins, 0, 0, { zahl: 1, zuege: 1 });
assert.deepEqual(zwei.kombo, { zahl: 2, zuege: 3 });
assert.equal(zwei.punkte, 10 + 400);
let kombo = zwei.kombo;
for (const zuege of [2, 1]) {
  kombo = setzen(leeresFeld(), eins, 0, 0, kombo).kombo;
  assert.deepEqual(kombo, { zahl: 2, zuege });
}
assert.deepEqual(setzen(leeresFeld(), eins, 0, 0, kombo).kombo, { zahl: 0, zuege: 0 });

// Komplett leeres Feld gibt 6000 extra
assert.equal(setzen(fastReihe.with(63, 0), eins, 0, 0).punkte, 10 + 200 + 6000);

// Game Over: nur noch ein einzelnes Loch
const fastVoll = leeresFeld().fill(1).with(20, 0);
assert(passtIrgendwo(fastVoll, eins));
assert(!passtIrgendwo(fastVoll, quadrat));

// Einrasten: nimmt den nächsten freien Platz, aber nicht zu weit weg
assert.deepEqual(naechsterPlatz(leeresFeld(), quadrat, -0.8, 3.2), { zeile: 0, spalte: 3 });
assert.equal(naechsterPlatz(leeresFeld(), quadrat, 9, 3), null);
assert.deepEqual(naechsterPlatz(fastVoll, eins, 2.4, 4.9), { zeile: 2, spalte: 4 });

// Lösbar: Reihe löschen macht erst Platz für den nächsten Block
const eng = leeresFeld().fill(1).with(0, 0).with(9, 0).with(18, 0).with(27, 0).with(36, 0).with(45, 0).with(54, 0).with(63, 0);
assert(!passtIrgendwo(eng, quadrat));
assert(!loesbar(eng, [quadrat, quadrat, quadrat]));
assert(loesbar(eng, [eins, eins, quadrat]));

// Ein schlecht spielender Bot bekommt trotzdem immer drei lösbare Blöcke
for (let spiel = 0; spiel < 40; spiel++) {
  let feld = leeresFeld();
  for (let runde = 0; runde < 60; runde++) {
    const drei = dreiFaire(feld);
    assert(loesbar(feld, drei));
    for (const form of drei) {
      const frei = feld.flatMap((_, i) => (passt(feld, form, Math.floor(i / 8), i % 8) ? [i] : []));
      if (frei.length === 0) continue;
      const i = frei[Math.floor(Math.random() * frei.length)];
      feld = setzen(feld, form, Math.floor(i / 8), i % 8).feld;
    }
  }
}

// Zufall: jede Form kommt etwa gleich oft
const anzahl = new Map(FORMEN.map((f) => [f, 0]));
for (let i = 0; i < FORMEN.length * 10000; i++) {
  const f = zufallsForm();
  anzahl.set(f, anzahl.get(f) + 1);
}
for (const n of anzahl.values()) assert(n > 9000 && n < 11000, `unfair: ${n}`);

console.log('Alles ok');
