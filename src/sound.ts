import { type AudioSource, createAudioPlayer, setAudioModeAsync } from 'expo-audio';

// Fehler landen im Terminal, wo Expo läuft
const melden = (fehler: unknown) => console.warn('Sound klappt nicht:', fehler);

// Spielt auch, wenn das iPhone auf lautlos steht (dafür gibt es den Ton-Knopf). Eigene Musik läuft weiter.
setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'mixWithOthers' }).catch(melden);

const laden = (quelle: AudioSource) => createAudioPlayer(quelle);

const SOUNDS = {
  heben: laden(require('@/assets/sounds/heben.wav')),
  setzen: laden(require('@/assets/sounds/setzen.wav')),
  zurueck: laden(require('@/assets/sounds/zurueck.wav')),
  neu: laden(require('@/assets/sounds/neu.wav')),
  leer: laden(require('@/assets/sounds/leer.wav')),
  ende: laden(require('@/assets/sounds/ende.wav')),
};

const LINIEN = [
  laden(require('@/assets/sounds/linie1.wav')),
  laden(require('@/assets/sounds/linie2.wav')),
  laden(require('@/assets/sounds/linie3.wav')),
  laden(require('@/assets/sounds/linie4.wav')),
  laden(require('@/assets/sounds/linie5.wav')),
  laden(require('@/assets/sounds/linie6.wav')),
  laden(require('@/assets/sounds/linie7.wav')),
  laden(require('@/assets/sounds/linie8.wav')),
];

let tonAn = true;
export function setzeTon(an: boolean) {
  tonAn = an;
}

function abspielen(player: ReturnType<typeof createAudioPlayer>) {
  if (!tonAn) return;
  if (player.currentTime === 0) {
    player.play();
    return;
  }
  // Erst fertig zurückspulen, dann abspielen. Gleichzeitig bleibt es auf dem iPhone stumm.
  player
    .seekTo(0)
    .then(() => player.play())
    .catch(melden);
}

export const spieleSound = (name: keyof typeof SOUNDS) => abspielen(SOUNDS[name]);

// stufe 1 ist der tiefste Sound, ab 8 wird es nicht mehr höher
export const spieleLinie = (stufe: number) => abspielen(LINIEN[Math.min(stufe, LINIEN.length) - 1]);
