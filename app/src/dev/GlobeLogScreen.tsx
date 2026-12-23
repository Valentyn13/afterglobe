import { useNavigation } from '@react-navigation/native';
import { PushedScreen } from '../components/Screen';
import { Txt } from '../components/Txt';
import { readLog } from './log';

/** Test options: how the globe started the last times. */
export function GlobeLogScreen() {
  const { goBack } = useNavigation();
  return (
    <PushedScreen title="Globe log" onBack={goBack}>
      <Txt selectable kind="footnote">{readLog().join('\n') || 'Empty'}</Txt>
    </PushedScreen>
  );
}
