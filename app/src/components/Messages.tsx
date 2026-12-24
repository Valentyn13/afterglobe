import { StyleSheet, View } from 'react-native';
import { text } from '../text';
import { colors, radius } from '../theme/theme';
import { Button } from './Button';
import { Icon, type IconName } from './Icon';
import { Txt } from './Txt';
import { WIDEST } from './useRoom';

type Action = { title: string; onPress: () => void };

/** For a screen or list with nothing in it: what will be here, and how to fill it. */
export function EmptyState({ icon, title, body, action }: { icon: IconName; title: string; body: string; action?: Action }) {
  return (
    <View style={styles.empty}>
      <Icon name={icon} size={32} color="textSecondary" />
      <Txt accessibilityRole="header" kind="title" style={styles.centered}>{title}</Txt>
      <Txt color="textSecondary" style={styles.centered}>{body}</Txt>
      {action && <Button title={action.title} onPress={action.onPress} style={styles.emptyButton} />}
    </View>
  );
}

type NoticeProps = { kind?: 'info' | 'error' | 'kept'; icon?: IconName; title: string; body?: string; action?: Action };

/** A short message at the top, for example "No internet". Errors can have a way to try again. */
export function Notice({ kind = 'info', icon = 'alert', title, body, action }: NoticeProps) {
  return (
    <View accessibilityLiveRegion="polite" accessibilityRole="alert" style={styles.notice}>
      <Icon name={icon} size={22} color={kind === 'error' ? 'danger' : kind === 'kept' ? 'kept' : 'textPrimary'} />
      <View style={styles.noticeText}>
        <Txt kind="subheadStrong">{title}</Txt>
        {body && <Txt kind="footnote" color="textSecondary">{body}</Txt>}
      </View>
      {action && <Button small kind="quiet" title={action.title} onPress={action.onPress} />}
    </View>
  );
}

type ProgressProps = { title: string; done: number; total: number; /** Without the numbers, because they count photos in hidden areas too. */ quiet?: boolean };

/** "Placing your photos, 31 of 48" with a bar. */
export function Progress({ title, done, total, quiet }: ProgressProps) {
  const value = text.globe.of(done, total);
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={quiet ? title : `${title}, ${value}`} style={styles.progress}>
      <View style={styles.progressText}>
        <Txt kind="footnoteStrong">{title}</Txt>
        {!quiet && <Txt kind="footnote" color="textSecondary">{value}</Txt>}
      </View>
      <View style={styles.track}>
        <View style={[styles.done, { width: `${total ? Math.min(100, (done / total) * 100) : 0}%` }]} />
      </View>
    </View>
  );
}

/** The same, over the globe. */
export function ProgressNotice(props: ProgressProps) {
  return <View style={styles.notice}><Progress {...props} /></View>;
}

const styles = StyleSheet.create({
  empty: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24, paddingVertical: 32, gap: 8 },
  centered: { textAlign: 'center' },
  emptyButton: { marginTop: 16, width: '100%', maxWidth: WIDEST },
  notice: {
    minHeight: 60,
    paddingLeft: 17,
    paddingRight: 11,
    paddingVertical: 9,
    gap: 12,
    borderRadius: radius.notice,
    borderWidth: 1,
    borderColor: colors.glassEdge,
    backgroundColor: colors.surfaceOverGlobe,
    flexDirection: 'row',
    alignItems: 'center',
  },
  noticeText: { flex: 1 },
  progress: { flex: 1, paddingRight: 6, gap: 10 },
  progressText: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 12 },
  track: { height: 4, borderRadius: 2, overflow: 'hidden', backgroundColor: colors.track },
  done: { height: 4, borderRadius: 2, backgroundColor: colors.white },
});
