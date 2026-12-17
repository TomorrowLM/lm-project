module.exports = {
  root: true,
  env: {
    es6: true,
    node: true
  },
  extends: [
    require.resolve('@lm/config/eslint/vue3')
  ],
  parserOptions: {
    parser: 'babel-eslint'
  }
}
