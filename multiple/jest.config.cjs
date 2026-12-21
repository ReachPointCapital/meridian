// Runs the model-maths tests (Jest style) without the old React app's test setup.
module.exports = {
  rootDir: '..',
  roots: ['<rootDir>/multiple'],
  testMatch: ['<rootDir>/multiple/test/model/*.test.js'],
  transform: { '^.+\\.js$': ['babel-jest', { presets: ['babel-preset-react-app'] }] },
  testEnvironment: 'node',
};
