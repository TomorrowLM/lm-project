module.exports = {
  root: true,
  env: {
    es6: true,
    node: true
  },
  extends: [
    require.resolve('@lm/config/eslint/vue')
  ],
  parserOptions: {
    parser: 'babel-eslint'
  }
}
