# `@lm/shared`

应用运行时共享库，提供应用初始化、qiankun 公共路径设置、HTTP 请求封装、浏览器工具和共享静态资源。

## 安装

```bash
pnpm add @lm/shared
```

## 目录约定

- `src/`：运行时代码；`src/config/` 负责应用初始化和 qiankun 公共路径。
- `src/assets/`：样式、图片和第三方浏览器资源。
- `lib/`：构建生成目录，不手工维护。

## 运行时入口

```ts
import { AppInit, request } from '@lm/shared';
import { request as sharedRequest } from '@lm/shared/utils';

AppInit();
```

`@lm/shared/config` 汇总运行时初始化 API；`@lm/shared/utils` 提供请求和浏览器工具。样式和静态文件通过 `@lm/shared/assets/*` 子路径引用。Webpack、Vue CLI、Vite 构建配置及 ESLint、TypeScript 配置由 `@lm/config` 提供。
