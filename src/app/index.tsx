import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { type ComponentRef, useEffect, useRef, useState } from 'react';
import {
  type GestureResponderEvent,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import Animated, {
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
  ZoomIn,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Block, Stein } from '@/components/block';
import {
  Asche,
  Blitz,
  Explosion,
  Hintergrund,
  Huepfer,
  type Knall,
  Konfetti,
  Landung,
  Leuchten,
  useWackeln,
  wuchtVon,
  Zaehler,
} from '@/components/effekte';
import { BRETT, GOLD, LEERES_FELD } from '@/farben';
import { setzeTon, spieleLinie, spieleSound } from '@/sound';
import {
  dreiFaire,
  type Form,
  GEDULD,
  GROESSE,
  KEINE_KOMBO,
  leeresFeld,
  naechsterPlatz,
  passtIrgendwo,
  plaetze,
  setzen,
} from '@/spiel';

const ABSTAND_FINGER = 50; // so weit schwebt der Block über dem Finger
const RAHMEN = 7; // Rand vom Spielfeld bis zum ersten Feld
const REKORD = 'rekord';
const TON = 'ton';
const SPIELSTAND = 'spielstand';

// Lange Formen werden in der Auswahl kleiner, damit sie sich nicht berühren
const kleiner = (form: Form) => Math.min(0.6, 2.4 / Math.max(form.felder.length, form.felder[0].length));

// Vibration ist nur ein Extra: Wenn das Gerät keine kann, passiert einfach nichts
const vibriere = (vibration: Promise<void>) => vibration.catch(() => {});

// Mehrere Schläge kurz hintereinander, passend zur Explosion
function rattern(schlaege: number) {
  for (let n = 0; n < schlaege; n++) {
    setTimeout(() => vibriere(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy)), n * 70);
  }
}

function Knopf({ text, grau, onPress }: { text: string; grau?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.knopf, grau && styles.knopfGrau, pressed && styles.knopfGedrueckt]}>
      <Text style={styles.knopfText}>{text}</Text>
    </Pressable>
  );
}

export default function App() {
  const fenster = useWindowDimensions();
  const rand = useSafeAreaInsets();
  const zelle = Math.floor(Math.min(fenster.width - 32, fenster.height * 0.55, 480) / GROESSE);
  const breite = zelle * GROESSE;

  const [feld, setFeld] = useState(leeresFeld);
  const [auswahl, setAuswahl] = useState<(Form | null)[]>(() => dreiFaire(leeresFeld()));
  const [runde, setRunde] = useState(0);
  const [punkte, setPunkte] = useState(0);
  const [rekord, setRekord] = useState(0);
  const [kombo, setKombo] = useState(KEINE_KOMBO);
  const [knall, setKnall] = useState<Knall | null>(null);
  const [landung, setLandung] = useState<{ id: number; felder: number[] } | null>(null);
  const [konfetti, setKonfetti] = useState(0); // 0 = keins, sonst das wievielte
  const [ton, setTon] = useState(true);
  const [gefeiert, setGefeiert] = useState(false); // neuer Rekord wird pro Spiel nur einmal gefeiert
  const [pause, setPause] = useState(false);
  const [geladen, setGeladen] = useState(false); // erst laden, dann speichern: sonst wäre der alte Stand weg
  // platz: wo der Block landen würde, null = passt hier nicht
  const [zug, setZug] = useState<{ nummer: number; platz: { zeile: number; spalte: number } | null } | null>(null);
  const finger = useRef<number | null>(null); // nur der erste Finger zählt

  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const groesse = useSharedValue(1);
  const { stil: wackelStil, wackeln } = useWackeln();

  // Wo das Spielfeld auf dem Bildschirm liegt
  const brett = useRef<ComponentRef<typeof View>>(null);
  const ecke = useRef({ x: 0, y: 0 });
  const messen = () =>
    brett.current?.measureInWindow((bx, by) => (ecke.current = { x: bx + RAHMEN, y: by + RAHMEN }));

  useEffect(() => {
    AsyncStorage.getItem(REKORD)
      .then((wert) => setRekord((jetzt) => Math.max(jetzt, Number(wert) || 0)))
      .catch(() => {});
    AsyncStorage.getItem(TON)
      .then((wert) => {
        setTon(wert !== 'aus');
        setzeTon(wert !== 'aus');
      })
      .catch(() => {});
    AsyncStorage.getItem(SPIELSTAND)
      .then((wert) => {
        if (!wert) return;
        const stand = JSON.parse(wert);
        setFeld(stand.feld);
        setAuswahl(stand.auswahl);
        setPunkte(stand.punkte);
        setKombo(stand.kombo);
        setGefeiert(stand.gefeiert);
      })
      .catch(() => {}) // kaputter Spielstand: einfach neues Spiel
      .finally(() => setGeladen(true));
  }, []);

  // Nach jedem Zug speichern, damit auch beim Wegwischen der App nichts verloren geht
  useEffect(() => {
    if (!geladen) return;
    AsyncStorage.setItem(SPIELSTAND, JSON.stringify({ feld, auswahl, punkte, kombo, gefeiert })).catch(() => {});
  }, [geladen, feld, auswahl, punkte, kombo, gefeiert]);

  function tonUmschalten() {
    setTon(!ton);
    setzeTon(!ton);
    spieleSound('neu'); // beim Einschalten hört man gleich, ob es klappt
    AsyncStorage.setItem(TON, ton ? 'aus' : 'an').catch(() => {});
  }

  const vorbei = !auswahl.some((form) => form && passtIrgendwo(feld, form));

  // Rechnet die Fingerposition um: wo der Block schwebt und wo er landen würde
  function ziel(form: Form, e: GestureResponderEvent) {
    const links = e.nativeEvent.pageX - (form.felder[0].length * zelle) / 2;
    const oben = e.nativeEvent.pageY - form.felder.length * zelle - ABSTAND_FINGER;
    const platz = naechsterPlatz(feld, form, (oben - ecke.current.y) / zelle, (links - ecke.current.x) / zelle);
    return { links, oben, platz };
  }

  function ziehen(nummer: number, e: GestureResponderEvent) {
    const form = auswahl[nummer];
    if (!form || e.nativeEvent.identifier !== finger.current) return;
    const { links, oben, platz } = ziel(form, e);
    x.set(links);
    y.set(oben);
    const gleich = zug?.platz?.zeile === platz?.zeile && zug?.platz?.spalte === platz?.spalte;
    if (zug?.nummer === nummer && gleich) return;
    if (platz && zug) vibriere(Haptics.selectionAsync()); // kleines Klicken von Feld zu Feld
    setZug({ nummer, platz });
  }

  function hochheben(nummer: number, e: GestureResponderEvent) {
    const form = auswahl[nummer];
    if (!form) return;
    finger.current = e.nativeEvent.identifier;
    messen();
    groesse.set(withSequence(withTiming(kleiner(form), { duration: 0 }), withSpring(1, { duration: 250 })));
    spieleSound('heben');
    vibriere(Haptics.selectionAsync());
    ziehen(nummer, e);
  }

  function loslassen(nummer: number, e: GestureResponderEvent) {
    setZug(null);
    const form = auswahl[nummer];
    if (!form) return;
    // Hebt ein anderer Finger zuletzt ab, gilt der Platz, den die Vorschau gezeigt hat
    const platz = e.nativeEvent.identifier === finger.current ? ziel(form, e).platz : zug?.platz;
    if (!platz) {
      spieleSound('zurueck');
      return;
    }
    const { zeile, spalte } = platz;

    const ergebnis = setzen(feld, form, zeile, spalte, kombo);
    const rest = auswahl.map((f, i) => (i === nummer ? null : f));
    const leer = !rest.some(Boolean);
    const naechste = leer ? dreiFaire(ergebnis.feld) : rest;
    const neuePunkte = punkte + ergebnis.punkte;

    setFeld(ergebnis.feld);
    setAuswahl(naechste);
    if (leer) {
      setRunde(runde + 1);
      spieleSound('neu');
    }
    setKombo(ergebnis.kombo);
    setPunkte(neuePunkte);
    const feiern = neuePunkte > rekord && rekord > 0 && !gefeiert;
    if (feiern) setGefeiert(true);
    if (feiern || ergebnis.allesLeer) {
      setKonfetti(konfetti + 1);
      spieleSound('leer');
    }
    if (neuePunkte > rekord) {
      setRekord(neuePunkte);
      AsyncStorage.setItem(REKORD, String(neuePunkte)).catch(() => {});
    }

    spieleSound('setzen');
    if (ergebnis.linien > 0) {
      const wucht = wuchtVon(ergebnis);
      setKnall({ ...ergebnis, id: (knall?.id ?? 0) + 1, zeile, spalte });
      wackeln(Math.min(3 + wucht * 2, 14));
      spieleLinie(wucht);
      rattern(Math.min(1 + wucht, 6));
    } else {
      setLandung({
        id: (landung?.id ?? 0) + 1,
        felder: plaetze(form, zeile, spalte).map((p) => p.zeile * GROESSE + p.spalte),
      });
      vibriere(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium));
    }

    if (!naechste.some((f) => f && passtIrgendwo(ergebnis.feld, f))) {
      spieleSound('ende');
      vibriere(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error));
    }
  }

  function neuesSpiel() {
    setFeld(leeresFeld());
    setAuswahl(dreiFaire(leeresFeld()));
    setRunde(runde + 1);
    setPunkte(0);
    setKombo(KEINE_KOMBO);
    setKnall(null);
    setLandung(null);
    setKonfetti(0);
    setGefeiert(false);
    setPause(false);
  }

  // Vorschau: wo der Block landet und welche Linien dabei verschwinden würden
  const gezogen = zug && auswahl[zug.nummer];
  const platz = zug?.platz;
  const schatten =
    gezogen && platz
      ? plaetze(gezogen, platz.zeile, platz.spalte).map((p) => p.zeile * GROESSE + p.spalte)
      : [];
  const leuchtet =
    gezogen && platz ? setzen(feld, gezogen, platz.zeile, platz.spalte).weg.map((w) => w.i) : [];

  const schwebeStil = useAnimatedStyle(() => ({
    transform: [{ translateX: x.get() }, { translateY: y.get() }, { scale: groesse.get() }],
  }));

  if (!geladen) return <Hintergrund kombo={0} />;

  return (
    <View style={styles.seite}>
      <Hintergrund kombo={kombo.zahl} />
      <Pressable
        accessibilityRole="switch"
        accessibilityLabel="Ton"
        aria-checked={ton}
        onPress={tonUmschalten}
        style={[styles.eckknopf, styles.rechts, { top: rand.top + 8 }]}>
        <Text style={styles.tonText}>{ton ? '🔊' : '🔇'}</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Pause"
        onPress={() => setPause(true)}
        style={[styles.eckknopf, styles.links, { top: rand.top + 8 }]}>
        <View style={styles.pauseStrich} />
        <View style={styles.pauseStrich} />
      </Pressable>
      <Text style={styles.rekord}>Rekord {rekord.toLocaleString('de-DE')}</Text>
      <Huepfer bei={punkte}>
        <Zaehler wert={punkte} style={styles.punkte} />
      </Huepfer>

      <View style={styles.kombo}>
        {kombo.zahl > 0 && (
          <Huepfer bei={kombo.zahl}>
            <View style={styles.komboInhalt} accessibilityLabel={`Combo ${kombo.zahl}, noch ${kombo.zuege} Züge`}>
              <Text style={styles.komboText}>Combo x{kombo.zahl}</Text>
              {[...Array(GEDULD).keys()].map((n) => (
                <View key={n} style={[styles.punkt, n >= kombo.zuege && styles.punktLeer]} />
              ))}
            </View>
          </Huepfer>
        )}
      </View>

      {/* Die äußere View wackelt nicht mit, damit die gemessene Position immer stimmt */}
      <View ref={brett} collapsable={false} onLayout={messen}>
        <Animated.View style={[styles.rahmen, kombo.zahl > 1 && styles.rahmenKombo, wackelStil]}>
          <View
            style={[styles.brett, { width: breite, height: breite }]}>
            {feld.map((wert, i) => {
              const istSchatten = schatten.includes(i);
              const farbe = gezogen && (istSchatten || leuchtet.includes(i)) ? gezogen.farbe : wert;
              return (
                <View key={i} style={{ width: zelle, height: zelle }}>
                  <View style={styles.leer} />
                  {farbe > 0 && (
                    <View style={istSchatten && !leuchtet.includes(i) && styles.schatten}>
                      <Stein farbe={farbe} zelle={zelle} />
                    </View>
                  )}
                </View>
              );
            })}
            {leuchtet.length > 0 && <Leuchten felder={leuchtet} zelle={zelle} />}
            {landung && <Landung key={landung.id} felder={landung.felder} zelle={zelle} />}
            {knall && <Explosion key={knall.id} knall={knall} zelle={zelle} />}
            {vorbei && <Asche zelle={zelle} />}
          </View>
        </Animated.View>
      </View>

      <View style={[styles.auswahl, { width: breite, height: zelle * 2.8 }]}>
        {auswahl.map((form, nummer) => (
          <View
            key={nummer}
            style={styles.platz}
            onStartShouldSetResponder={() => form !== null && !vorbei}
            onResponderTerminationRequest={() => false}
            onResponderGrant={(e) => hochheben(nummer, e)}
            onResponderMove={(e) => ziehen(nummer, e)}
            onResponderRelease={(e) => loslassen(nummer, e)}
            onResponderTerminate={() => setZug(null)}>
            {form && (
              <Animated.View
                key={runde}
                entering={ZoomIn.delay(nummer * 70).duration(220)}
                style={styles.nichtAntippbar}>
                <View style={zug?.nummer === nummer && styles.unsichtbar}>
                  <Block form={form} zelle={zelle * kleiner(form)} />
                </View>
              </Animated.View>
            )}
          </View>
        ))}
      </View>

      {knall && wuchtVon(knall) > 1 && (
        <Blitz key={`blitz${knall.id}`} staerke={Math.min(wuchtVon(knall) * 0.07, 0.4)} />
      )}

      {/* Immer da, auch wenn leer: sonst blitzt der Block beim Hochheben kurz an der alten Stelle auf */}
      <Animated.View style={[styles.schwebend, schwebeStil]}>
        {gezogen && <Block form={gezogen} zelle={zelle} />}
      </Animated.View>

      {konfetti > 0 && <Konfetti key={konfetti} breite={fenster.width} hoehe={fenster.height} />}

      {vorbei && (
        <Animated.View entering={FadeIn.delay(1100).duration(400)} style={styles.ende}>
          <Text style={styles.endeText}>Game Over</Text>
          <Text style={styles.endePunkte}>{punkte.toLocaleString('de-DE')}</Text>
          <Text style={styles.rekord}>
            {punkte > 0 && punkte === rekord ? 'Neuer Rekord!' : `Rekord ${rekord.toLocaleString('de-DE')}`}
          </Text>
          <Knopf text="Nochmal" onPress={neuesSpiel} />
        </Animated.View>
      )}

      {pause && (
        <Animated.View entering={FadeIn.duration(150)} style={styles.ende}>
          <Text style={styles.endeText}>Pause</Text>
          <Knopf text="Weiterspielen" onPress={() => setPause(false)} />
          <Knopf text="Neu starten" grau onPress={neuesSpiel} />
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  seite: { flex: 1, justifyContent: 'center', alignItems: 'center', userSelect: 'none', overflow: 'hidden' },
  eckknopf: {
    position: 'absolute',
    flexDirection: 'row',
    gap: 5,
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.25)',
  },
  links: { left: 16 },
  rechts: { right: 16 },
  pauseStrich: { width: 5, height: 18, borderRadius: 2, backgroundColor: 'white' },
  tonText: { fontSize: 22 },
  punkte: { color: 'white', fontSize: 60, fontWeight: '900', fontVariant: ['tabular-nums'] },
  rekord: { color: GOLD, fontSize: 18, fontWeight: '700' },
  kombo: { height: 44, justifyContent: 'center' },
  komboInhalt: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  komboText: { color: 'white', fontSize: 20, fontWeight: '900', marginRight: 4 },
  punkt: { width: 10, height: 10, borderRadius: 5, backgroundColor: GOLD },
  punktLeer: { backgroundColor: 'rgba(255,255,255,0.2)' },
  rahmen: { padding: 5, borderRadius: 10, borderWidth: 2, borderColor: BRETT, backgroundColor: BRETT },
  rahmenKombo: { borderColor: GOLD },
  brett: { flexDirection: 'row', flexWrap: 'wrap' },
  leer: { ...StyleSheet.absoluteFill, margin: 1, borderRadius: 4, backgroundColor: LEERES_FELD },
  schatten: { opacity: 0.45 },
  auswahl: { flexDirection: 'row', marginTop: 24 },
  platz: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  unsichtbar: { opacity: 0 },
  nichtAntippbar: { pointerEvents: 'none' },
  schwebend: { position: 'absolute', left: 0, top: 0, pointerEvents: 'none' },
  ende: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(12,16,44,0.88)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  endeText: { color: 'white', fontSize: 40, fontWeight: '900' },
  endePunkte: { color: 'white', fontSize: 72, fontWeight: '900' },
  knopf: {
    marginTop: 28,
    backgroundColor: '#2fc95b',
    paddingVertical: 16,
    paddingHorizontal: 44,
    borderRadius: 14,
    borderBottomWidth: 5,
    borderBottomColor: 'rgba(0,0,0,0.3)',
  },
  knopfGrau: { backgroundColor: '#5a6390' },
  knopfGedrueckt: { transform: [{ translateY: 3 }] },
  knopfText: { color: 'white', fontSize: 22, fontWeight: '900' },
});
