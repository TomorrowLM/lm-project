const commonjs = require('@rollup/plugin-commonjs');
const json = require('@rollup/plugin-json');
const resolve = require('@rollup/plugin-node-resolve');
const typescript = require('@rollup/plugin-typescript');
const replace = require('@rollup/plugin-replace');

const plugins = [
  resolve({
    browser: true,
    preferBuiltins: false,
    extensions: ['.js', '.ts', '.json'],
  }),
  json({
    preferConst: true,
    compact: true,
    namedExports: false,
  }),
  commonjs({
    extensions: ['.js', '.ts'],
    transformMixedEsModules: true,
    sourceMap: false,
    ignoreDynamicRequires: true,
  }),
  typescript({ tsconfig: './tsconfig.esm.json' }),
  replace({
    preventAssignment: true,
    values: {
      'typeof window': '"object"',
      'typeof process': '"undefined"',
    },
  }),
];

module.exports = [{
  input: ['src/index.ts', 'src/config/index.ts'],
  output: {
    dir: 'lib/esm',
    format: 'esm',
    preserveModules: true,
    preserveModulesRoot: 'src',
    entryFileNames: '[name].js',
    chunkFileNames: '_chunks/[name]-[hash].js',
    exports: 'named',
  },
  plugins,
  external: ['axios', 'js-md5'],
}];
