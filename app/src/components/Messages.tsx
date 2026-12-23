import { StyleSheet, View } from 'react-native';
import { colors, radius } from '../theme/theme';
import { Button } from './Button';
import { Icon, type IconName } from './Icon';
import { Txt } from './Txt';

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

type NoticeProps = { kind?: 'info' | 'error'; icon?: IconName; title: string; body: string; action?: Action };

/** A short message at the top, for example "No internet". Errors can have a way to try again. */
export function Notice({ kind = 'info', icon = 'alert', title, body, action }: NoticeProps) {
  return (
    <View accessibilityLiveRegion="polite" accessibilityRole="alert" style={styles.notice}>
      <Icon name={icon} size={22} color={kind === 'error' ? 'danger' : 'textPrimary'} />
      <View style={styles.noticeText}>
        <Txt kind="subheadStrong">{title}</Txt>
        <Txt kind="footnote" color="textSecondary">{body}</Txt>
      </View>
      {action && <Button small kind="quiet" title={action.title} onPress={action.onPress} />}
    </View>
  );
}

const styles = StyleSheet.create({
  empty: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24, paddingVertical: 32, gap: 8 },
  centered: { textAlign: 'center' },
  emptyButton: { marginTop: 16, alignSelf: 'stretch' },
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
});
