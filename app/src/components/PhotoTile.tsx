import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import type { Picture } from '../data/library';
import type { UploadState } from '../data/uploads';
import { colors, radius } from '../theme/theme';
import { text } from '../text';
import { Icon } from './Icon';
import { PhotoImage } from './PhotoImage';
import { Press } from './Press';
import { Tick } from './Tick';
import { Txt } from './Txt';

export type TileProps = {
  photo: Picture;
  /** Loads a sharper copy, for a tile wider than half the screen. */
  large?: boolean;
  /** What the picture is, for screen readers. For example "Photo, 14 May 2025". */
  label: string;
  /** What holding it does, for screen readers. */
  hint?: string;
  /** Empty means that it can be selected, and off that it can't. */
  state?: 'normal' | 'empty' | 'off' | 'selected' | 'kept';
  /** The length of a video. */
  seconds?: number;
  /** The original is gone from the phone. */
  previewOnly?: boolean;
  /** For a kept memory that is not in the account yet. */
  upload?: UploadState;
  /** In percent, while it is uploaded. */
  percent?: number;
  /** How many more are behind this one, for example "+11". */
  more?: number;
  onPress?: () => void;
  onLongPress?: () => void;
  style?: StyleProp<ViewStyle>;
};

/** A little shorter than normal, because holding is the way to keep a photo. */
const HOLD = 350;

const UPLOAD_ICONS = { local: 'phone', waiting: 'waiting', preparing: 'upload', uploading: 'upload', failed: 'alert' } as const;

export const formatLength = (seconds: number) => {
  const whole = Math.round(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
};

export function PhotoTile({ photo, large, label, hint, state = 'normal', seconds, previewOnly, upload, percent, more, onPress, onLongPress, style }: TileProps) {
  const says = [
    label,
    state === 'kept' && text.tile.kept,
    seconds != null && text.tile.video(formatLength(seconds)),
    previewOnly && text.tile.previewOnly,
    upload && text.tile.upload[upload],
    more && text.tile.more(more),
  ];
  const Tile = onPress ? Press : View;
  return (
    <Tile
      accessible
      accessibilityRole={onPress ? 'button' : 'image'}
      accessibilityLabel={says.filter(Boolean).join(', ')}
      accessibilityHint={hint}
      accessibilityState={{ selected: state === 'selected' }}
      {...(onPress && { onPress, onLongPress, delayLongPress: HOLD })}
      style={[styles.tile, state === 'off' && styles.off, style]}>
      <PhotoImage photo={photo} large={large} style={styles.fill} />
      {(state === 'selected' || state === 'kept') && <View style={[styles.edge, state === 'kept' ? styles.kept : styles.selected]} />}
      {seconds != null && (
        <View style={[styles.chip, styles.length]}>
          <Txt kind="small" maxFontSizeMultiplier={1.6}>{formatLength(seconds)}</Txt>
        </View>
      )}
      {previewOnly && (
        <View style={[styles.chip, styles.preview]}>
          <Icon name="imageOff" size={14} />
        </View>
      )}
      {upload && (
        <View style={[styles.chip, styles.upload]}>
          <Icon name={UPLOAD_ICONS[upload]} size={14} color={upload === 'failed' ? 'danger' : 'textPrimary'} />
          {!!percent && <Txt kind="small" maxFontSizeMultiplier={1.6}>{`${percent}%`}</Txt>}
        </View>
      )}
      {state !== 'normal' && state !== 'off' && <Tick state={state} style={styles.tick} />}
      {!!more && (
        <View style={styles.more}>
          <Txt kind="title" maxFontSizeMultiplier={1.6}>{`+${more}`}</Txt>
        </View>
      )}
    </Tile>
  );
}

const styles = StyleSheet.create({
  off: { opacity: 0.45 },
  tile: { aspectRatio: 1, borderRadius: radius.photo, overflow: 'hidden', backgroundColor: colors.surface },
  fill: { position: 'absolute', width: '100%', height: '100%' },
  edge: { ...StyleSheet.absoluteFill, borderWidth: 3, borderRadius: radius.photo },
  selected: { borderColor: colors.white },
  kept: { borderColor: colors.kept, backgroundColor: colors.keptTint },
  tick: { position: 'absolute', right: 8, bottom: 8 },
  chip: { position: 'absolute', left: 8, minHeight: 20, paddingHorizontal: 6, borderRadius: radius.round, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.glass },
  length: { bottom: 10 },
  preview: { top: 8, width: 26, height: 26 },
  upload: { top: 8, left: undefined, right: 8, minWidth: 26, minHeight: 26, flexDirection: 'row', gap: 3 },
  more: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.moreShade },
});
