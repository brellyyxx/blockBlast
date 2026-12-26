# blockBlast

Ein Block-Puzzle für iPhone, gebaut mit [Expo](https://expo.dev). Drei neue Blöcke sind immer lösbar, Combos machen den Bonus fetter. Inspiriert von Block Blast, aber kein offizielles Produkt davon.

## Installieren

1. Unter **Releases** die neueste `.ipa` herunterladen.
2. Mit [Sideloadly](https://sideloadly.io) oder [AltStore](https://altstore.io) aufs iPhone installieren. Die IPA ist unsigniert, das Signieren übernehmen diese Programme.

## Entwickeln

```bash
npm install
npx expo start
```

- `src/farben.ts`: Farben
- `src/spiel.ts`: Regeln, Formen und Punkte (Test: `node src/spiel.test.mjs`)
- `src/components/effekte.tsx`: Explosionen und andere Effekte
- `scripts/sounds.mjs`: erzeugt die Sounds

Jeder Push auf `main` baut automatisch eine neue IPA und veröffentlicht sie als Release.
