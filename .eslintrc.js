module.exports = {
  root: true,
  extends: '@react-native',
  overrides: [
    {
      // Jest setup/config files run inside Jest but don't match the
      // *.test.* / __tests__ globs that @react-native already covers.
      files: ['jest.setup.js', 'jest.config.js'],
      env: {
        jest: true,
      },
    },
  ],
};
