# Qiankun 主应用

主应用基于 React、qiankun 和 Vite 8，负责注册和加载 Vue2、Vue3 与 React 子应用。

## 环境要求

- Node.js 20.19+ 或 22.12+
- pnpm

## 命令

在仓库根目录安装依赖并构建 `@lm/shared` 和 `@lm/react-ui`，再执行：

```bash
pnpm --filter base-react-app serve  # 启动开发服务器，默认端口 3500
pnpm --filter base-react-app build  # 构建主应用
pnpm --filter base-react-app preview
```

环境配置位于 `$lm-config/env`。开发时将子应用 API 路径代理到配置中的 `APP_BASE_API`；生产构建使用 `/qiankun/` 资源前缀，输出到 `packages/dist/qiankun`。该目录与子应用共享，构建主应用时不会清空目录，因此旧的主应用资源需要按部署流程清理。
