import { useNavigation } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Button } from '../components/Button';
import { EmptyState } from '../components/Messages';
import { PushedScreen } from '../components/Screen';
import { useLibrary } from '../data/library';
import type { RootParams } from '../navigation/routes';
import { text } from '../text';

type Props<Name extends keyof RootParams> = NativeStackScreenProps<RootParams, Name>;

/** Task 7. */
export function UnplacedScreen({ navigation }: Props<'Unplaced'>) {
  const { unplaced } = useLibrary();
  const button = <Button title={text.unplaced.button} onPress={() => navigation.navigate('PlaceOnMap')} />;
  return (
    <PushedScreen title={text.unplaced.title} onBack={navigation.goBack} footer={unplaced > 0 && button}>
      {unplaced > 0 ? <EmptyState icon="unplaced" {...text.later} /> : <EmptyState icon="pin" {...text.unplaced.empty} />}
    </PushedScreen>
  );
}

/** Task 7. */
export function PlaceOnMapScreen() {
  const { goBack } = useNavigation();
  return (
    <PushedScreen title={text.placeOnMap.title} onBack={goBack}>
      <EmptyState icon="pin" {...text.later} />
    </PushedScreen>
  );
}

/** Task 6. */
export function ChoosePhotosScreen() {
  const { goBack } = useNavigation();
  return (
    <PushedScreen title={text.choosePhotos.title} onBack={goBack}>
      <EmptyState icon="images" {...text.later} />
    </PushedScreen>
  );
}

/** Task 6. Everything from one place. */
export function PlaceScreen({ navigation, route }: Props<'Place'>) {
  const place = useLibrary().places.find(({ id }) => id === route.params.id);
  const open = { title: text.photo, onPress: () => navigation.navigate('Viewer', { id: 'example' }) };
  return (
    <PushedScreen title={place?.place ?? ''} onBack={navigation.goBack}>
      <EmptyState icon="images" {...text.later} action={open} />
    </PushedScreen>
  );
}

/** Task 6. One photo or video in full screen. */
export function ViewerScreen({ navigation }: Props<'Viewer'>) {
  return (
    <PushedScreen title={text.photo} onBack={navigation.goBack}>
      <EmptyState icon="images" {...text.later} />
    </PushedScreen>
  );
}
