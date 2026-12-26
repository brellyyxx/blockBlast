import { useEffect, useState } from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, Text, type TextStyle, View } from 'react-native';
import Animated, {
  Easing,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { Stein } from '@/components/block';
import { BLOCKFARBEN, GOLD, HINTERGRUND, KOMBO_STUFEN } from '@/farben';
import { GROESSE, type setzen } from '@/spiel';

export type Knall = ReturnType<typeof setzen> & { id: number; zeile: number; spalte: number };

const LOB = ['', '', 'Stark!', 'Mega!', 'Brutal!', 'UNFASSBAR!'];

// Läuft einmal von 0 bis 1
function useZeit(dauer: number) {
  const zeit = useSharedValue(0);
  useEffect(() => {
    zeit.set(withTiming(1, { duration: dauer, easing: Easing.linear }));
  }, [zeit, dauer]);
  return zeit;
}

// Wie heftig war der Zug? Combo und mehrere Linien zählen zusammen.
export const wuchtVon = (e: ReturnType<typeof setzen>) => e.kombo.zahl + e.linien - 1;

// Alles, was beim Löschen einer Linie über dem Spielfeld passiert
export function Explosion({ knall, zelle }: { knall: Knall; zelle: number }) {
  const zeit = useZeit(1000);
  const kraft = 1 + Math.min(wuchtVon(knall), 8) * 0.12; // Splitter fliegen bei Combos weiter

  const breite = zelle * GROESSE;
  const splitter = knall.weg.length > 16 ? 2 : 5; // bei vielen Steinen weniger, damit es flüssig bleibt
  const lob = knall.allesLeer ? 'ALLES LEER!' : LOB[Math.min(knall.linien, LOB.length - 1)];

  return (
    <View style={styles.ebene}>
      <Druckwelle zeit={zeit} zelle={zelle} oben={(knall.zeile + 1) * zelle} links={(knall.spalte + 1) * zelle} />
      {knall.zeilen.map((z) => (
        <Strahl key={`z${z}`} zeit={zeit} oben={z * zelle} links={0} breite={breite} hoehe={zelle} />
      ))}
      {knall.spalten.map((s) => (
        <Strahl key={`s${s}`} zeit={zeit} oben={0} links={s * zelle} breite={zelle} hoehe={breite} />
      ))}
      {knall.weg.map(({ i, farbe }) => {
        const zeile = Math.floor(i / GROESSE);
        const spalte = i % GROESSE;
        // Die Explosion breitet sich von deinem Block nach außen aus
        const start = Math.hypot(zeile - knall.zeile, spalte - knall.spalte) * 0.035;
        return (
          <View key={i} style={{ position: 'absolute', left: spalte * zelle, top: zeile * zelle }}>
            <Kachel zeit={zeit} start={start} farbe={farbe} zelle={zelle} />
            {[...Array(splitter).keys()].map((n) => (
              <Splitter
                key={n}
                zeit={zeit}
                start={start}
                farbe={n % 2 === 0 ? BLOCKFARBEN[farbe] : 'white'}
                zelle={zelle}
                winkel={(i * splitter + n) * 2.4}
                weite={zelle * kraft * (1 + ((i * 7 + n * 5) % 10) / 5)}
              />
            ))}
          </View>
        );
      })}
      <Schwebetext zeit={zeit} oben={Math.min(Math.max(knall.zeile, 2), 5) * zelle - 40}>
        {lob !== '' && <Text style={[styles.text, styles.lob]}>{lob}</Text>}
        {knall.kombo.zahl > 1 && (
          <Text style={[styles.text, { fontSize: Math.min(28 + knall.kombo.zahl * 3, 54) }]}>
            Combo x{knall.kombo.zahl}
          </Text>
        )}
        <Text style={[styles.text, styles.plus]}>+{knall.punkte.toLocaleString('de-DE')}</Text>
      </Schwebetext>
    </View>
  );
}

// Wie weit ist ein Teil, das erst bei `start` losgeht? 0 = noch nicht, 1 = fertig
function fortschritt(zeit: number, start: number) {
  'worklet';
  return Math.min(Math.max((zeit - start) / 0.6, 0), 1);
}

function Druckwelle(props: { zeit: SharedValue<number>; oben: number; links: number; zelle: number }) {
  const { zeit, oben, links, zelle } = props;
  const radius = zelle * 4;
  const stil = useAnimatedStyle(() => {
    const p = Math.min(zeit.get() / 0.5, 1);
    return { opacity: 0.7 * (1 - p), transform: [{ scale: 1 - (1 - p) * (1 - p) }] };
  });
  return (
    <Animated.View
      style={[
        styles.welle,
        { top: oben - radius, left: links - radius, width: radius * 2, height: radius * 2, borderRadius: radius },
        stil,
      ]}
    />
  );
}

function Strahl(props: { zeit: SharedValue<number>; oben: number; links: number; breite: number; hoehe: number }) {
  const { zeit, oben, links, breite, hoehe } = props;
  const quer = breite > hoehe;
  const stil = useAnimatedStyle(() => {
    const p = Math.min(zeit.get() / 0.35, 1);
    const dick = 1 - p;
    return { opacity: 1 - p * p, transform: [{ scaleX: quer ? 1 : dick }, { scaleY: quer ? dick : 1 }] };
  });
  return (
    <Animated.View style={[styles.strahl, { top: oben, left: links, width: breite, height: hoehe }, stil]} />
  );
}

function Kachel(props: { zeit: SharedValue<number>; start: number; farbe: number; zelle: number }) {
  const { zeit, start, farbe, zelle } = props;
  const stil = useAnimatedStyle(() => {
    const p = fortschritt(zeit.get(), start);
    const groesse = p < 0.2 ? 1 + p : 1.2 * (1 - (p - 0.2) / 0.8);
    return { opacity: 1 - p, transform: [{ scale: groesse }, { rotate: `${p * 90}deg` }] };
  });
  return (
    <Animated.View style={stil}>
      <Stein farbe={farbe} zelle={zelle} />
    </Animated.View>
  );
}

function Splitter(props: {
  zeit: SharedValue<number>;
  start: number;
  farbe: string;
  zelle: number;
  winkel: number;
  weite: number;
}) {
  const { zeit, start, farbe, zelle, winkel, weite } = props;
  const stil = useAnimatedStyle(() => {
    const p = fortschritt(zeit.get(), start);
    const raus = 1 - (1 - p) * (1 - p); // erst schnell, dann langsam
    return {
      opacity: p === 0 ? 0 : 1 - p,
      transform: [
        { translateX: Math.cos(winkel) * weite * raus },
        { translateY: Math.sin(winkel) * weite * raus + p * p * zelle * 1.5 }, // fällt nach unten
        { rotate: `${p * 270}deg` },
        { scale: 1 - p * 0.6 },
      ],
    };
  });
  const groesse = zelle * 0.24;
  return (
    <Animated.View
      style={[
        styles.splitter,
        { width: groesse, height: groesse, left: zelle * 0.38, top: zelle * 0.38, backgroundColor: farbe },
        stil,
      ]}
    />
  );
}

function Schwebetext(props: { zeit: SharedValue<number>; oben: number; children: React.ReactNode }) {
  const { zeit, oben, children } = props;
  const stil = useAnimatedStyle(() => {
    const t = zeit.get();
    const rein = Math.min(t / 0.15, 1);
    return {
      opacity: t < 0.65 ? rein : (1 - t) / 0.35,
      transform: [{ translateY: -30 * t }, { scale: t < 0.15 ? 0.4 + rein * 0.8 : Math.max(1.2 - (t - 0.15), 1) }],
    };
  });
  return <Animated.View style={[styles.schwebetext, { top: oben }, stil]}>{children}</Animated.View>;
}

// Lässt den Inhalt kurz hüpfen, wenn sich `bei` ändert
export function Huepfer({ bei, children }: { bei: number; children: React.ReactNode }) {
  const groesse = useSharedValue(1);
  useEffect(() => {
    if (bei > 0) groesse.set(withSequence(withTiming(1.2, { duration: 80 }), withSpring(1)));
  }, [bei, groesse]);
  const stil = useAnimatedStyle(() => ({ transform: [{ scale: groesse.get() }] }));
  return <Animated.View style={stil}>{children}</Animated.View>;
}

// Zählt schnell zur neuen Zahl hoch, statt zu springen
export function Zaehler({ wert, style }: { wert: number; style: TextStyle }) {
  const [zeigt, setZeigt] = useState(wert);
  useEffect(() => {
    if (zeigt === wert) return;
    const id = requestAnimationFrame(() =>
      setZeigt(wert < zeigt ? wert : zeigt + Math.ceil((wert - zeigt) / 8)),
    );
    return () => cancelAnimationFrame(id);
  }, [wert, zeigt]);
  return <Text style={style}>{zeigt.toLocaleString('de-DE')}</Text>;
}

// Wackelt und drückt das Spielfeld kurz nach außen
export function useWackeln() {
  const x = useSharedValue(0);
  const groesse = useSharedValue(1);
  const stil = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }, { scale: groesse.get() }] }));
  function wackeln(staerke: number) {
    const hin = (weite: number) => withTiming(weite, { duration: 45 });
    x.set(withDelay(40, withSequence(hin(staerke), hin(-staerke), hin(staerke / 2), hin(-staerke / 2), hin(0))));
    groesse.set(withSequence(withTiming(1 + staerke * 0.004, { duration: 70 }), withTiming(1, { duration: 220 })));
  }
  return { stil, wackeln };
}

// Kurzes weißes Aufblitzen auf den Steinen, die du gerade abgelegt hast
export function Landung({ felder, zelle }: { felder: number[]; zelle: number }) {
  const zeit = useZeit(260);
  const stil = useAnimatedStyle(() => ({
    opacity: 0.75 * (1 - zeit.get()),
    transform: [{ scale: 1 + 0.3 * zeit.get() }],
  }));
  return (
    <View style={styles.ebene}>
      {felder.map((i) => (
        <Animated.View
          key={i}
          style={[
            styles.weiss,
            { left: (i % GROESSE) * zelle, top: Math.floor(i / GROESSE) * zelle, width: zelle, height: zelle },
            stil,
          ]}
        />
      ))}
    </View>
  );
}

// Lässt die Linien pulsieren, die gleich verschwinden würden
export function Leuchten({ felder, zelle }: { felder: number[]; zelle: number }) {
  const puls = useSharedValue(0.1);
  useEffect(() => {
    puls.set(withRepeat(withTiming(0.55, { duration: 260 }), -1, true));
  }, [puls]);
  const stil = useAnimatedStyle(() => ({ opacity: puls.get() }));
  return (
    <Animated.View style={[styles.ebene, stil]}>
      {felder.map((i) => (
        <View
          key={i}
          style={[
            styles.weiss,
            { left: (i % GROESSE) * zelle, top: Math.floor(i / GROESSE) * zelle, width: zelle, height: zelle },
          ]}
        />
      ))}
    </Animated.View>
  );
}

// Der ganze Bildschirm leuchtet kurz auf
export function Blitz({ staerke }: { staerke: number }) {
  const zeit = useZeit(350);
  const stil = useAnimatedStyle(() => ({ opacity: staerke * (1 - zeit.get()) }));
  return <Animated.View style={[styles.ebene, styles.blitz, stil]} />;
}

// Der Hintergrund wird mit der Combo immer heißer
export function Hintergrund({ kombo }: { kombo: number }) {
  const stufe = KOMBO_STUFEN.filter((ab) => kombo >= ab).length;
  return HINTERGRUND.map((farben, n) => <Schicht key={n} farben={farben} an={n <= stufe} />);
}

function Schicht({ farben, an }: { farben: readonly [string, string]; an: boolean }) {
  const sichtbar = useSharedValue(an ? 1 : 0);
  useEffect(() => {
    sichtbar.set(withTiming(an ? 1 : 0, { duration: 500 }));
  }, [an, sichtbar]);
  const stil = useAnimatedStyle(() => ({ opacity: sichtbar.get() }));
  return (
    <Animated.View style={[styles.ebene, stil]}>
      <LinearGradient colors={farben} style={styles.ebene} />
    </Animated.View>
  );
}

// Konfetti über den ganzen Bildschirm, für neue Rekorde und ein leeres Feld
export function Konfetti({ breite, hoehe }: { breite: number; hoehe: number }) {
  const zeit = useZeit(2200);
  return (
    <View style={styles.ebene}>
      {[...Array(36).keys()].map((n) => (
        <Schnipsel key={n} n={n} zeit={zeit} breite={breite} hoehe={hoehe} />
      ))}
    </View>
  );
}

function Schnipsel(props: { n: number; zeit: SharedValue<number>; breite: number; hoehe: number }) {
  const { n, zeit, breite, hoehe } = props;
  const start = ((n * 7) % 10) * 0.03;
  const stil = useAnimatedStyle(() => {
    const p = Math.min(Math.max((zeit.get() - start) / 0.7, 0), 1);
    return {
      opacity: p === 0 ? 0 : Math.min((1 - p) * 4, 1),
      transform: [
        { translateY: p * hoehe * 1.1 },
        { translateX: Math.sin(p * 9 + n) * 25 },
        { rotate: `${p * 720 + n * 40}deg` },
      ],
    };
  });
  return (
    <Animated.View
      style={[
        styles.schnipsel,
        { left: ((n * 0.618) % 1) * breite, backgroundColor: BLOCKFARBEN[1 + (n % (BLOCKFARBEN.length - 1))] },
        stil,
      ]}
    />
  );
}

// Beim Game Over wird das Feld Reihe für Reihe grau
export function Asche({ zelle }: { zelle: number }) {
  const zeit = useZeit(700);
  return (
    <View style={styles.ebene}>
      {[...Array(GROESSE).keys()].map((z) => (
        <AscheReihe key={z} z={z} zeit={zeit} zelle={zelle} />
      ))}
    </View>
  );
}

function AscheReihe({ z, zeit, zelle }: { z: number; zeit: SharedValue<number>; zelle: number }) {
  const ab = (GROESSE - 1 - z) / GROESSE; // von unten nach oben
  const stil = useAnimatedStyle(() => ({
    opacity: 0.75 * Math.min(Math.max((zeit.get() - ab) * GROESSE, 0), 1),
  }));
  return <Animated.View style={[styles.asche, { top: z * zelle, height: zelle, width: zelle * GROESSE }, stil]} />;
}

const styles = StyleSheet.create({
  ebene: { ...StyleSheet.absoluteFill, pointerEvents: 'none' },
  weiss: { position: 'absolute', backgroundColor: 'white', borderRadius: 6 },
  blitz: { backgroundColor: 'white' },
  welle: { position: 'absolute', borderWidth: 6, borderColor: 'white' },
  schnipsel: { position: 'absolute', top: -20, width: 9, height: 15, borderRadius: 2 },
  asche: { position: 'absolute', backgroundColor: '#3a3f55' },
  strahl: { position: 'absolute', backgroundColor: 'white', borderRadius: 8 },
  splitter: { position: 'absolute', borderRadius: 3 },
  schwebetext: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  text: {
    color: 'white',
    fontWeight: '900',
    textShadowColor: 'rgba(0,0,0,0.6)',
    textShadowOffset: { width: 0, height: 3 },
    textShadowRadius: 6,
  },
  lob: { fontSize: 38, color: GOLD },
  plus: { fontSize: 36 },
});
