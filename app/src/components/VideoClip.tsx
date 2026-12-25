import { useEvent, useEventListener } from 'expo';
import { useVideoPlayer, VideoView, type VideoPlayer } from 'expo-video';
import { useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, StyleSheet, View } from 'react-native';
import { text } from '../text';
import { colors, radius, TOUCH } from '../theme/theme';
import { formatLength } from './PhotoTile';
import { RoundButton } from './RoundButton';
import { Txt } from './Txt';

const words = text.viewer;
/** In seconds, for screen readers. */
const STEP = 5;

type Props = { uri: string; /** Shows the button. */ controls: boolean; /** Gives the player to the `Position` bar, and null when it is gone. */ onPlayer: (player: VideoPlayer | null) => void; onEnd: () => void; onFail: () => void; /** It waits for more of the file. */ onWait: (waits: boolean) => void };

/** Plays a video with sound, as soon as it is on the screen. */
export function VideoClip({ uri, controls, onPlayer, onEnd, onFail, onWait }: Props) {
  const player = useVideoPlayer(uri, made => {
    made.timeUpdateEventInterval = 0.25;
    made.play();
  });
  useEffect(() => {
    onPlayer(player);
    return () => onPlayer(null);
  }, [player, onPlayer]);
  const { isPlaying } = useEvent(player, 'playingChange', { isPlaying: player.playing });
  useEventListener(player, 'playToEnd', onEnd);
  useEventListener(player, 'statusChange', ({ status }) => {
    if (status === 'error') onFail();
    else onWait(status === 'loading');
  });
  const press = () => {
    if (isPlaying) player.pause();
    else if (player.currentTime >= player.duration - 0.1) player.replay();
    else player.play();
  };
  return (
    <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <VideoView player={player} nativeControls={false} contentFit="contain" allowsPictureInPicture={false} allowsVideoFrameAnalysis={false} surfaceType="textureView" style={styles.video} />
      </View>
      {controls && <PlayButton playing={isPlaying} onPress={press} />}
    </View>
  );
}

export function PlayButton({ playing, onPress }: { playing?: boolean; onPress: () => void }) {
  return (
    <View pointerEvents="box-none" style={styles.middle}>
      <RoundButton glass icon={playing ? 'pause' : 'play'} label={playing ? words.pause : words.play} onPress={onPress} style={styles.play} />
    </View>
  );
}

/** Where the video is now. The user can drag it, so it must not be inside the list of pages. */
export function Position({ player }: { player: VideoPlayer }) {
  const { currentTime } = useEvent(player, 'timeUpdate', { currentTime: player.currentTime, currentLiveTimestamp: null, currentOffsetFromLive: null, bufferedPosition: 0 });
  const [dragged, setDragged] = useState<number | null>(null);
  const width = useRef(1);
  const length = player.duration || 0;
  const seek = (to: number) => {
    player.currentTime = Math.min(Math.max(0, to), length);
  };
  const { panHandlers } = useMemo(() => {
    let from = 0;
    const part = (x: number) => Math.min(1, Math.max(0, x / width.current));
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: ({ nativeEvent }) => {
        from = nativeEvent.locationX;
        setDragged(part(from));
      },
      onPanResponderMove: (_, { dx }) => setDragged(part(from + dx)),
      onPanResponderRelease: (_, { dx }) => {
        player.currentTime = part(from + dx) * (player.duration || 0);
        setDragged(null);
      },
      onPanResponderTerminate: () => setDragged(null),
    });
  }, [player]);
  const part = dragged ?? (length ? Math.min(1, currentTime / length) : 0);
  const now = formatLength(part * length);
  return (
    <View style={styles.position}>
      <Txt kind="footnoteStrong" maxFontSizeMultiplier={1.6}>{now}</Txt>
      <View
        {...panHandlers}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={words.position}
        accessibilityValue={{ text: words.of(now, formatLength(length)) }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={({ nativeEvent }) => seek(currentTime + (nativeEvent.actionName === 'increment' ? STEP : -STEP))}
        onLayout={({ nativeEvent }) => { width.current = nativeEvent.layout.width; }}
        style={styles.track}>
        <View pointerEvents="none" style={styles.line}>
          <View style={[styles.done, { width: `${part * 100}%` }]} />
        </View>
      </View>
      <Txt kind="footnoteStrong" maxFontSizeMultiplier={1.6}>{formatLength(length)}</Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  video: { width: '100%', height: '100%' },
  middle: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  play: { width: 64, height: 64 },
  position: { minHeight: TOUCH, flexDirection: 'row', alignItems: 'center', gap: 12 },
  track: { flex: 1, height: TOUCH, justifyContent: 'center' },
  line: { height: 5, borderRadius: radius.round, overflow: 'hidden', backgroundColor: colors.track },
  done: { height: 5, backgroundColor: colors.white },
});
