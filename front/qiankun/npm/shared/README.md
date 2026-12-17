# `@lm/shared`

应用运行时共享库，提供通用初始化、HTTP 请求封装、浏览器工具和共享静态资源。

## 安装

```bash
pnpm add @lm/shared
```

## 运行时入口

```ts
import { AppInit, request } from '@lm/shared';
import { request as sharedRequest } from '@lm/shared/utils';

AppInit();
```

样式和静态文件通过 `@lm/shared/assets/*` 子路径引用。构建配置、ESLint 规则与 TypeScript 配置由 `@lm/config` 提供。
