module.exports = {
  root: true,
  // extends: ['@lm/config/eslint/javascript'],
  parserOptions: {
    ecmaVersion: 2020,
    sourceType: 'module',
    ecmaFeatures: {
      jsx: true,
    },
  },
  rules: {
    semi: [0, "never"]
  }
}
