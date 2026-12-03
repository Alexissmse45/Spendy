/** Jest config for Firestore Security Rules tests (needs the Firestore emulator). */
module.exports = {
  preset: 'jest-expo/node',
  testMatch: ['<rootDir>/tests-rules/**/*.test.ts'],
  testTimeout: 30000,
};
