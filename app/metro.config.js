const { getDefaultConfig } = require('expo/metro-config');
const { mergeConfig } = require('@react-native/metro-config');

const expoConfig = getDefaultConfig(__dirname);

/**
 * Metro configuration
 * https://reactnative.dev/docs/metro
 *
 * @type {import('@react-native/metro-config').MetroConfig}
 */
const config = {
  serializer: {
    // Expo replaces fetch, and its own fetch needs streams. Only Expo's build command adds them, and this app is built with the one from React Native.
    getPolyfills: options => [...expoConfig.serializer.getPolyfills(options), require.resolve('expo/virtual/streams.js')],
  },
};

module.exports = mergeConfig(expoConfig, config);
