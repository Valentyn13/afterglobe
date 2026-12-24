import { Children, Fragment, type ReactNode } from 'react';
import { StyleSheet, Switch, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors, radius } from '../theme/theme';
import { Icon } from './Icon';
import { Press } from './Press';
import { Txt } from './Txt';

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

/** A settings group: a small heading, rows with lines between them, and a note below. */
export function Group({ heading, note, children }: { heading?: string; note?: string; children: ReactNode }) {
  return (
    <View>
      {heading && <Txt accessibilityRole="header" kind="footnoteStrong" color="textSecondary" style={styles.heading}>{heading}</Txt>}
      <Card>
        {Children.toArray(children).map((row, i) => (
          <Fragment key={i}>
            {i > 0 && <View style={styles.line} />}
            {row}
          </Fragment>
        ))}
      </Card>
      {note && <Txt kind="footnote" color="textSecondary" style={styles.note}>{note}</Txt>}
    </View>
  );
}

type RowProps = { title: string; value?: string; danger?: boolean; onPress?: () => void };

/** With onPress it opens something and shows an arrow. Without it, it only tells something. */
export function Row({ title, value, danger, onPress }: RowProps) {
  const content = (
    <>
      <View style={styles.words}>
        <Txt color={danger ? 'danger' : 'textPrimary'} style={styles.rowTitle}>{title}</Txt>
        {!!value && <Txt kind="subhead" color="textSecondary">{value}</Txt>}
      </View>
      {onPress && !danger && <Icon name="forward" size={18} color="quietIcon" />}
    </>
  );
  if (!onPress) return <View accessible style={styles.row}>{content}</View>;
  return <Press accessibilityLabel={value ? `${title}, ${value}` : title} onPress={onPress} style={styles.row}>{content}</Press>;
}

export function SwitchRow({ title, on, onChange }: { title: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <View style={styles.row}>
      <Txt accessible={false} importantForAccessibility="no" style={styles.title}>{title}</Txt>
      <Switch
        accessibilityLabel={title}
        value={on}
        onValueChange={onChange}
        trackColor={{ true: colors.switchOn, false: colors.switchOff }}
        thumbColor={colors.white}
        ios_backgroundColor={colors.switchOff}
      />
    </View>
  );
}

/** How many memories are kept. Amber, because it is about kept memories. */
export function LimitBar({ title, value, used, limit }: { title: string; value: string; used: number; limit: number }) {
  return (
    <View accessible accessibilityLabel={`${title}, ${value}`} style={styles.limit}>
      <View style={styles.limitText}>
        <Txt kind="subhead">{title}</Txt>
        <Txt kind="subhead" color="textSecondary">{value}</Txt>
      </View>
      <View style={styles.track}>
        <View style={[styles.used, { width: `${Math.min(100, (used / limit) * 100)}%` }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.card, backgroundColor: colors.surface, overflow: 'hidden' },
  heading: { marginLeft: 16, marginRight: 16, marginBottom: 7 },
  note: { marginHorizontal: 16, marginTop: 8 },
  line: { height: 1, marginLeft: 16, backgroundColor: colors.separator },
  row: { minHeight: 49, paddingLeft: 16, paddingRight: 14, paddingVertical: 8, gap: 8, flexDirection: 'row', alignItems: 'center' },
  title: { flex: 1 },
  // When both do not fit on a line, as with large text, the value goes below the title.
  words: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 8 },
  // Not flexShrink: a single text that can also shrink never goes to a line of its own.
  rowTitle: { flexGrow: 1, maxWidth: '100%' },
  limit: { gap: 5 },
  limitText: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 8 },
  track: { height: 4, borderRadius: 2, backgroundColor: colors.separator },
  used: { height: 4, borderRadius: 2, backgroundColor: colors.kept },
});
