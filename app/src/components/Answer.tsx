import { Image, StyleSheet, View, type ImageSourcePropType } from 'react-native';
import { colors, radius } from '../theme/theme';
import { Fade } from './Fade';
import { Press } from './Press';
import { Tick } from './Tick';
import { Txt } from './Txt';

type Props = { title: string; selected: boolean; onPress: () => void };

export function AnswerRow({ title, note, selected, onPress }: Props & { note?: string }) {
  return (
    <Press accessibilityRole="radio" accessibilityLabel={note ? `${title}, ${note}` : title} accessibilityState={{ checked: selected }} onPress={onPress} style={[styles.row, selected && styles.rowSelected]}>
      <View style={styles.rowTitle}>
        <Txt>{title}</Txt>
        {note && <Txt kind="footnote" color="textSecondary">{note}</Txt>}
      </View>
      <Tick state={selected ? 'selected' : 'empty'} />
    </Press>
  );
}

export function AnswerPhoto({ title, selected, onPress, photo }: Props & { photo: ImageSourcePropType }) {
  return (
    <Press accessibilityRole="radio" accessibilityLabel={title} accessibilityState={{ checked: selected }} onPress={onPress} style={styles.photo}>
      <Image source={photo} resizeMode="cover" style={styles.fill} />
      <Fade stops={[[0, 0], [1, 0.88]]} style={styles.fade} />
      <Txt kind="headline" style={styles.photoTitle}>
        {title}
      </Txt>
      {selected && <View style={styles.edge} />}
      <Tick state={selected ? 'selected' : 'empty'} style={styles.photoTick} />
    </Press>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 56,
    paddingHorizontal: 17,
    paddingVertical: 10,
    gap: 12,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.separator,
    backgroundColor: colors.surface,
    flexDirection: 'row',
    alignItems: 'center',
  },
  // The thicker border takes one point from the padding, so the text does not move.
  rowSelected: { borderWidth: 2, paddingHorizontal: 16, paddingVertical: 9, borderColor: colors.white, backgroundColor: colors.surfaceRaised },
  rowTitle: { flex: 1 },
  photo: { flex: 1, borderRadius: radius.answerPhoto, overflow: 'hidden', backgroundColor: colors.surface, justifyContent: 'flex-end' },
  fill: { position: 'absolute', width: '100%', height: '100%' },
  fade: { bottom: 0, height: 120 },
  photoTitle: { margin: 14, marginBottom: 11 },
  edge: { ...StyleSheet.absoluteFill, borderWidth: 3, borderColor: colors.white, borderRadius: radius.answerPhoto },
  photoTick: { position: 'absolute', top: 12, right: 12 },
});
