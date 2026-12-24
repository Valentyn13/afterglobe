import { useEffect } from 'react';
import { StatusBar } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { checkAccount } from './src/data/account';
import { usePhotoChecks } from './src/data/usePhotoChecks';
import { Navigation } from './src/navigation/Navigation';

export default function App() {
  usePhotoChecks();
  useEffect(() => { checkAccount(); }, []);
  return (
    <SafeAreaProvider>
      <StatusBar barStyle="light-content" />
      <Navigation />
    </SafeAreaProvider>
  );
}
