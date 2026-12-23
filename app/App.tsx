import { StatusBar } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GlobeScreen } from './src/screens/GlobeScreen';

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar barStyle="light-content" />
      <GlobeScreen />
    </SafeAreaProvider>
  );
}
