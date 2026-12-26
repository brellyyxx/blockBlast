// Baut alle Sounds aus reiner Mathematik. Starten mit: node scripts/sounds.mjs
import { writeFileSync } from 'node:fs';

const RATE = 44100;
const { sin, exp, PI, floor, random, max, abs, min } = Math;

// Ein Sound ist eine Liste von Tönen: { ab, dauer, ton(t) }
// hall: wie laut das Echo ist (0 = trocken)
function speichern(name, sekunden, toene, hall = 0) {
  const werte = new Float64Array(floor(RATE * sekunden));
  for (const { ab = 0, ton } of toene) {
    for (let n = floor(ab * RATE); n < werte.length; n++) werte[n] += ton(n / RATE - ab);
  }
  for (const zeit of hall ? [0.083, 0.127, 0.191] : []) {
    const versatz = floor(zeit * RATE);
    for (let n = versatz; n < werte.length; n++) werte[n] += werte[n - versatz] * hall;
  }
  const spitze = werte.reduce((a, w) => max(a, abs(w)), 0);
  const wav = Buffer.alloc(44 + werte.length * 2);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(36 + werte.length * 2, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(RATE, 24);
  wav.writeUInt32LE(RATE * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(werte.length * 2, 40);
  werte.forEach((w, n) => {
    const ausblenden = min(1, (werte.length - n) / (RATE * 0.03)); // kein Knacken am Ende
    wav.writeInt16LE(floor((w / spitze) * 0.8 * ausblenden * 32767), 44 + n * 2);
  });
  writeFileSync(new URL(`../assets/sounds/${name}.wav`, import.meta.url), wav);
}

const note = (halbtoene) => 523.25 * 2 ** (halbtoene / 12); // 0 = C5
const anschlag = (t) => min(1, t / 0.003);

// Klingt wie ein Glockenspiel
const glocke = (hz, laut = 1, laenge = 0.25) => (t) =>
  laut * anschlag(t) * (sin(2 * PI * hz * t) * exp(-t / laenge) +
    0.35 * sin(2 * PI * hz * 2 * t) * exp(-t / (laenge * 0.6)) +
    0.2 * sin(2 * PI * hz * 4 * t) * exp(-t / 0.04));

// Dumpfer Schlag, dessen Ton nach unten fällt
const wumms = (von, bis, laut, laenge) => (t) =>
  laut * anschlag(t) * exp(-t / laenge) * sin(2 * PI * (bis * t + (von - bis) * 0.03 * (1 - exp(-t / 0.03))));

const rauschen = (laut, laenge) => (t) => laut * anschlag(t) * exp(-t / laenge) * (random() * 2 - 1);

// Helles Glitzern: viele winzige hohe Glöckchen kurz hintereinander
const glitzer = (ab, anzahl) =>
  [...Array(anzahl).keys()].map((n) => ({
    ab: ab + n * 0.035,
    ton: glocke(note([24, 31, 28, 36, 33, 40][n % 6]), 0.13, 0.07),
  }));

speichern('heben', 0.09, [{ ton: wumms(500, 900, 1, 0.025) }]);
speichern('setzen', 0.24, [
  { ton: wumms(420, 130, 1, 0.055) },
  { ton: glocke(note(-5), 0.25, 0.05) },
  { ton: rauschen(0.3, 0.006) },
]);
speichern('zurueck', 0.22, [{ ton: wumms(260, 120, 1, 0.06) }]);
speichern('neu', 0.4, [0, 7, 12].map((h, n) => ({ ab: n * 0.07, ton: glocke(note(h), 0.5, 0.06) })));

// linie1 bis linie8: Je höher die Combo, desto höher, länger und glitzernder
const LEITER = [0, 4, 7, 12, 16, 19, 24];
const STUFEN = [0, 2, 4, 5, 7, 9, 11, 12];
STUFEN.forEach((stufe, i) => {
  const toene = LEITER.slice(0, min(3 + floor(i / 2), LEITER.length));
  const schluss = toene.length * 0.055;
  speichern(
    `linie${i + 1}`,
    1.1 + schluss,
    [
      { ton: wumms(260, 48, 1.1, 0.16) }, // Bass
      { ton: rauschen(0.3, 0.06) }, // Zerspringen
      ...toene.map((h, n) => ({ ab: n * 0.055, ton: glocke(note(stufe + h), 0.7) })),
      ...[0, 7, 12].map((h) => ({ ab: schluss, ton: glocke(note(stufe + h), 0.3, 0.35) })), // Akkord
      ...glitzer(0.05, 4 + i * 2),
    ],
    0.18,
  );
});

speichern(
  'leer',
  2.2,
  [
    ...[0, 4, 7, 12, 7, 12, 16, 19].map((h, n) => ({ ab: n * 0.08, ton: glocke(note(h), 0.6) })),
    ...[0, 4, 7, 12, 24].map((h) => ({ ab: 0.68, ton: glocke(note(h), 0.5, 0.45) })),
    { ab: 0.68, ton: wumms(200, 45, 1, 0.25) },
    ...glitzer(0.7, 20),
  ],
  0.2,
);
speichern('ende', 1.5, [0, -3, -7, -12].map((h, n) => ({ ab: n * 0.17, ton: glocke(note(h - 5), 0.8, 0.35) })), 0.15);
