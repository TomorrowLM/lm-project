import viteBuilderMod from '@lm/config/build/vite/index.builder.mjs';
// import { createRequire } from 'node:module'
// const require = createRequire(import.meta.url)
// console.log('require:', require)
// const { buildConfig } = require('@lm/shared')
// console.log('buildConfig:', buildConfig)
// const ViteBuilder = buildConfig.viteBuilderMod

export default ({ mode }) => new viteBuilderMod().createConfig({ mode })