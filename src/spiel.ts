// Die Spielregeln. Hier ist nichts vom Aussehen drin.

export const GROESSE = 8;

export type Feld = number[]; // 64 Zahlen: 0 = leer, sonst die Farbnummer
export type Form = { felder: number[][]; farbe: number }; // felder: 1 = Block, 0 = Loch

// Eigene Form? Einfach eine Zeile dazuschreiben, alle Drehungen entstehen von selbst.
// farbe ist die Nummer aus BLOCKFARBEN in farben.ts.
const GRUNDFORMEN: Form[] = [
  { farbe: 1, felder: [[1]] }, // muss ganz oben bleiben, dreiFaire braucht den einzelnen Stein
  // Stangen
  { farbe: 2, felder: [[1, 1]] },
  { farbe: 3, felder: [[1, 1, 1]] },
  { farbe: 4, felder: [[1, 1, 1, 1]] },
  { farbe: 5, felder: [[1, 1, 1, 1, 1]] },
  // Klötze
  { farbe: 5, felder: [[1, 1], [1, 1]] },
  { farbe: 6, felder: [[1, 1, 1], [1, 1, 1]] },
  { farbe: 1, felder: [[1, 1, 1], [1, 1, 1], [1, 1, 1]] },
  // Ecken, klein und groß
  { farbe: 6, felder: [[1, 0], [1, 1]] },
  { farbe: 4, felder: [[1, 0, 0], [1, 0, 0], [1, 1, 1]] },
  // L und gespiegeltes L
  { farbe: 2, felder: [[1, 0], [1, 0], [1, 1]] },
  { farbe: 5, felder: [[0, 1], [0, 1], [1, 1]] },
  // T
  { farbe: 6, felder: [[1, 1, 1], [0, 1, 0]] },
  // Z und S
  { farbe: 1, felder: [[1, 1, 0], [0, 1, 1]] },
  { farbe: 4, felder: [[0, 1, 1], [1, 1, 0]] },
  // Schräge
  { farbe: 3, felder: [[1, 0], [0, 1]] },
  { farbe: 2, felder: [[1, 0, 0], [0, 1, 0], [0, 0, 1]] },
];

// Eine Vierteldrehung im Uhrzeigersinn
const drehen = (felder: number[][]) => felder[0].map((_, s) => felder.map((reihe) => reihe[s]).reverse());

// Alle Drehungen einer Form, ohne die, die gleich aussehen
function drehungen(form: Form): Form[] {
  const alle = [form.felder];
  while (alle.length < 4) alle.push(drehen(alle[alle.length - 1]));
  const verschieden = new Map(alle.map((felder) => [JSON.stringify(felder), felder]));
  return [...verschieden.values()].map((felder) => ({ farbe: form.farbe, felder }));
}

export const FORMEN = GRUNDFORMEN.flatMap(drehungen);

export const leeresFeld = (): Feld => Array(GROESSE * GROESSE).fill(0);

// Der faire Zufall: Jede Form aus der Liste hat genau die gleiche Chance.
export const zufallsForm = (formen = FORMEN): Form => formen[Math.floor(Math.random() * formen.length)];

// Welche Plätze im Feld belegt die Form, wenn ihre linke obere Ecke bei zeile/spalte liegt?
export function plaetze(form: Form, zeile: number, spalte: number) {
  return form.felder.flatMap((reihe, z) =>
    reihe.flatMap((an, s) => (an ? [{ zeile: zeile + z, spalte: spalte + s }] : [])),
  );
}

export function passt(feld: Feld, form: Form, zeile: number, spalte: number) {
  return plaetze(form, zeile, spalte).every(
    (p) =>
      p.zeile >= 0 &&
      p.zeile < GROESSE &&
      p.spalte >= 0 &&
      p.spalte < GROESSE &&
      feld[p.zeile * GROESSE + p.spalte] === 0,
  );
}

export function passtIrgendwo(feld: Feld, form: Form) {
  return feld.some((_, i) => passt(feld, form, Math.floor(i / GROESSE), i % GROESSE));
}

// Der Platz, der am nächsten an der Fingerposition liegt (Kommazahlen erlaubt), höchstens etwa ein Feld weg
export function naechsterPlatz(feld: Feld, form: Form, zeile: number, spalte: number) {
  const z0 = Math.round(zeile);
  const s0 = Math.round(spalte);
  let bester: { zeile: number; spalte: number } | null = null;
  let abstand = 1.1;
  for (let z = z0 - 1; z <= z0 + 1; z++) {
    for (let s = s0 - 1; s <= s0 + 1; s++) {
      const d = Math.hypot(z - zeile, s - spalte);
      if (d < abstand && passt(feld, form, z, s)) {
        bester = { zeile: z, spalte: s };
        abstand = d;
      }
    }
  }
  return bester;
}

// --- Drei Blöcke, die immer lösbar sind ---
// Zum schnellen Durchprobieren ist jede Zeile hier eine Zahl, bei der jedes Bit ein Feld ist.
const VOLL = 2 ** GROESSE - 1;
const alsBits = (reihe: number[]) => reihe.reduce((bits, an, s) => (an ? bits | (1 << s) : bits), 0);

function legen(brett: number[], maske: number[], zeile: number, spalte: number) {
  if (maske.some((m, z) => brett[zeile + z] & (m << spalte))) return null;
  const neu = [...brett];
  maske.forEach((m, z) => (neu[zeile + z] |= m << spalte));
  const spalten = neu.reduce((a, b) => a & b, VOLL);
  return neu.map((b) => (b === VOLL ? 0 : b & ~spalten));
}

// Gibt es eine Reihenfolge, in der alle Formen ins Feld passen?
// shortcut: gibt nach 400 Versuchen auf und sagt dann nein, dreiFaire zieht in dem Fall einfach neu
export function loesbar(feld: Feld, formen: Form[]) {
  let versuche = 400;
  function suche(brett: number[], rest: Form[]): boolean {
    if (rest.length === 0) return true;
    return rest.some((form, n) => {
      if (rest.indexOf(form) !== n) return false; // gleiche Form nicht doppelt probieren
      const maske = form.felder.map(alsBits);
      const uebrig = rest.filter((_, i) => i !== n);
      for (let z = 0; z <= GROESSE - maske.length; z++) {
        for (let s = 0; s <= GROESSE - form.felder[0].length; s++) {
          const danach = legen(brett, maske, z, s);
          if (!danach) continue;
          if (versuche-- <= 0) return false;
          if (suche(danach, uebrig)) return true;
        }
      }
      return false;
    });
  }
  const brett = [...Array(GROESSE).keys()].map((z) => alsBits(feld.slice(z * GROESSE, (z + 1) * GROESSE)));
  return suche(brett, formen);
}

// Zieht drei zufällige Formen, bis man alle drei schaffen kann.
export function dreiFaire(feld: Feld): Form[] {
  const passende = FORMEN.filter((form) => passtIrgendwo(feld, form));
  for (let n = 0; n < 60; n++) {
    const formen = n < 30 ? FORMEN : passende; // wird es eng, nur noch Formen, die gerade passen
    const drei = [zufallsForm(formen), zufallsForm(formen), zufallsForm(formen)];
    if (loesbar(feld, drei)) return drei;
  }
  // Drei einzelne Steine gehen immer, weil in jeder Reihe mindestens ein Loch ist
  return [FORMEN[0], FORMEN[0], FORMEN[0]];
}

// Combo: Jeder Zug, der Linien löscht, macht den Bonus fetter. Für den nächsten hast du GEDULD Züge Zeit.
export const GEDULD = 3;
export type Kombo = { zahl: number; zuege: number }; // zuege: wie viele Züge noch bleiben
export const KEINE_KOMBO: Kombo = { zahl: 0, zuege: 0 };

// Setzt die Form, löscht volle Reihen und Spalten und zählt die Punkte.
export function setzen(feld: Feld, form: Form, zeile: number, spalte: number, kombo = KEINE_KOMBO) {
  const neu = [...feld];
  const belegt = plaetze(form, zeile, spalte);
  belegt.forEach((p) => (neu[p.zeile * GROESSE + p.spalte] = form.farbe));

  const nummern = [...Array(GROESSE).keys()];
  const zeilen = nummern.filter((z) => nummern.every((s) => neu[z * GROESSE + s] !== 0));
  const spalten = nummern.filter((s) => nummern.every((z) => neu[z * GROESSE + s] !== 0));
  const linien = zeilen.length + spalten.length;

  // Alle Felder, die verschwinden, mit ihrer Farbe (für die Explosion)
  const weg = neu.flatMap((farbe, i) =>
    zeilen.includes(Math.floor(i / GROESSE)) || spalten.includes(i % GROESSE) ? [{ i, farbe }] : [],
  );
  weg.forEach(({ i }) => (neu[i] = 0));

  let neueKombo = KEINE_KOMBO;
  if (linien > 0) neueKombo = { zahl: kombo.zahl + 1, zuege: GEDULD };
  else if (kombo.zuege > 1) neueKombo = { zahl: kombo.zahl, zuege: kombo.zuege - 1 };

  const allesLeer = linien > 0 && neu.every((wert) => wert === 0);
  const bonus = 200 * linien * linien * neueKombo.zahl + (allesLeer ? 6000 : 0);

  return { feld: neu, zeilen, spalten, linien, weg, kombo: neueKombo, allesLeer, punkte: belegt.length * 10 + bonus };
}
