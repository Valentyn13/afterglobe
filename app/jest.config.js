const preset = require('@react-native/jest-preset/jest-preset');

module.exports = {
  preset: '@react-native/jest-preset',
  transform: { ...preset.transform, '\\.mjs$': 'babel-jest' },
  // These packages are not ready to run in tests, so Jest changes them first, like our own code.
  transformIgnorePatterns: ['node_modules/(?!((jest-)?react-native|@react-native(-community)?|@react-navigation|lucide-react-native|expo.*)/)'],
};
