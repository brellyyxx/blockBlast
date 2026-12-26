import { StyleSheet, View } from 'react-native';

import { BLOCKFARBEN } from '@/farben';
import type { Form } from '@/spiel';

// Ein einzelner Stein: helle Kante oben, dunkle Kante unten, dadurch wirkt er 3D
export function Stein({ farbe, zelle }: { farbe: number; zelle: number }) {
  return (
    <View
      style={[
        styles.stein,
        {
          width: zelle - 2,
          height: zelle - 2,
          borderWidth: zelle * 0.13,
          backgroundColor: BLOCKFARBEN[farbe],
        },
      ]}
    />
  );
}

export function Block({ form, zelle }: { form: Form; zelle: number }) {
  return (
    <View>
      {form.felder.map((reihe, z) => (
        <View key={z} style={styles.reihe}>
          {reihe.map((an, s) => (
            <View key={s} style={{ width: zelle, height: zelle }}>
              {an === 1 && <Stein farbe={form.farbe} zelle={zelle} />}
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  reihe: { flexDirection: 'row' },
  stein: {
    margin: 1,
    borderRadius: 4,
    borderTopColor: 'rgba(255,255,255,0.5)',
    borderLeftColor: 'rgba(255,255,255,0.22)',
    borderRightColor: 'rgba(0,0,0,0.14)',
    borderBottomColor: 'rgba(0,0,0,0.32)',
  },
});
