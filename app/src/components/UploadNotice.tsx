import { StyleSheet, View } from 'react-native';
import { useLibrary, type Item } from '../data/library';
import { percentOf, tryAgain, uploadAll, uploadStateOf, uploadStatus } from '../data/uploads';
import { text } from '../text';
import { Notice } from './Messages';
import { WIDEST } from './useRoom';

const words = text.uploads;
const run = (work: () => Promise<void>) => () => { work().catch(error => console.warn('Uploading did not start', error)); };

/** How many kept memories are not in the account yet. `quiet`: a number would say how many are in hidden areas. */
export function useUploadCounts() {
  const status = uploadStatus.use();
  const quiet = useLibrary().areas.length > 0;
  const counts = { local: 0, failed: 0, sending: 0 };
  for (const id of status.missing.keys()) {
    const state = uploadStateOf(id, status);
    if (state) counts[state === 'local' || state === 'failed' ? state : 'sending'] += 1;
  }
  return { ...counts, quiet, waitsFor: status.waitsFor, coming: status.coming, comingWaitsFor: status.comingWaitsFor };
}

/** Says when something is not in the account and does not get there by itself. The same for pictures that do not come from the account. While it is uploaded, there is nothing to do, so then this is empty. */
export function UploadNotice() {
  const { local, failed, sending, quiet, waitsFor, coming, comingWaitsFor } = useUploadCounts();
  if (!local && !failed && !(sending && waitsFor) && !(coming && comingWaitsFor)) return null;
  return (
    <View style={styles.notices}>
      {failed > 0 && <Notice kind="error" {...words.failedMany(quiet ? null : failed)} action={{ title: text.tryAgain, onPress: run(tryAgain) }} />}
      {local > 0 && <Notice icon="phone" {...words.localMany(quiet ? null : local)} action={{ title: words.upload, onPress: run(uploadAll) }} />}
      {sending > 0 && waitsFor && <Notice icon="waiting" {...words.waitingMany(quiet ? null : sending, waitsFor)} />}
      {coming > 0 && comingWaitsFor && <Notice icon="waiting" {...words.comingMany(quiet ? null : coming, comingWaitsFor)} />}
    </View>
  );
}

/** The same about one kept memory, in full screen. Nothing when it is safe in the account. */
export function UploadStateNotice({ item: { id, video, large, phoneId } }: { item: Item }) {
  const status = uploadStatus.use();
  const state = uploadStateOf(id, status);
  if (!state) return null;
  if (state === 'failed') {
    const { again, ...problem } = words.problem(status.missing.get(id)!.problem, video);
    return <Notice kind="error" {...problem} action={again ? { title: text.tryAgain, onPress: run(tryAgain) } : undefined} />;
  }
  const { icon, title } = {
    local: { icon: 'phone', title: words.local } as const,
    waiting: { icon: 'waiting', title: words.waiting[status.waitsFor ?? 'turn'] } as const,
    preparing: { icon: 'upload', title: video ? words.preparingVideo : words.uploading() } as const,
    uploading: { icon: 'upload', title: words.uploading(percentOf(status)) } as const,
  }[state];
  const body = [state === 'local' && words.localHint, phoneId && words.keepOriginal, large && words.quality].filter(Boolean).join(' ');
  return <Notice icon={icon} title={title} body={body} />;
}

const styles = StyleSheet.create({ notices: { maxWidth: WIDEST, gap: 10, marginTop: 14 } });
