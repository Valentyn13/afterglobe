import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { EmptyState } from '../components/Messages';
import { PushedScreen } from '../components/Screen';
import { useLibrary } from '../data/library';
import type { RootParams } from '../navigation/routes';
import { text } from '../text';

type Props<Name extends keyof RootParams> = NativeStackScreenProps<RootParams, Name>;

/** Task 7. */
export function UnplacedScreen({ navigation }: Props<'Unplaced'>) {
  const { unplaced } = useLibrary();
  return (
    <PushedScreen title={text.unplaced.title} onBack={navigation.goBack}>
      {unplaced > 0 ? <EmptyState icon="unplaced" {...text.later} /> : <EmptyState icon="pin" {...text.unplaced.empty} />}
    </PushedScreen>
  );
}
