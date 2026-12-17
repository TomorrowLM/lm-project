# `@lm/config`

LM 应用共用的工程配置包，包含构建器、ESLint/Prettier 配置、TypeScript 配置和全局类型声明。

## 入口

- `@lm/config/build`：Webpack、Vue CLI 和 Vite 构建配置。
- `@lm/config/eslint/react`、`@lm/config/eslint/vue`：按项目使用的 ESLint 配置。
- `@lm/config/tsconfig/react.json`、`@lm/config/tsconfig/vue2.json`：TypeScript 配置。
- `@lm/config/declare/react`、`@lm/config/declare/vue2`：全局类型声明。

构建配置仅在 Node.js 构建环境使用；浏览器运行时工具和资源继续由 `@lm/shared` 提供。
