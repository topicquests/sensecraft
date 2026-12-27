process.env.TS_NODE_PROJECT = './tsconfig_cucumber.json';

let common = [
  'features/**/*.feature', // Specify our feature files
  '--import ./tsx-register.js src/tests/features/**/*.feature', // Load TypeScript module
  '--require src/tests/stepDefinitions/**/*.ts', // Load step definitions
  '--format progress-bar', // Load custom formatter
  // '--format @cucumber/pretty-formatter', // Load custom formatter
].join(' ');
export default common;
