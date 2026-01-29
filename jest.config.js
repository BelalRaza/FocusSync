module.exports = {
  preset: 'react-native',
  transformIgnorePatterns: [
    'node_modules/(?!(jest-)?react-native|@react-native|@react-navigation|uuid)',
  ],
  setupFiles: ['./jest.setup.js'],
};
