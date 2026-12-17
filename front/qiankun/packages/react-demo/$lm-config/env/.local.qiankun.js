import baseConfig from './.env.js';
export default {
  ...baseConfig,
  APP_BASE_API: 'http://127.0.0.1:3600/',
  APP_ENV: "local.qiankun",
  IS_PROD: false,
  IS_QIANKUN: true,
  Build_Path_Qiankun_Assets: `http://localhost:${baseConfig.APP_PORT}`, // 本地微应用资源访问路径
  APP_ROUTER_BASE: "/qiankun/react-app", // 微应用路由根路径
  // APP_ROUTER_BASE_QIANKUN: "/qiankun/react-app/#/", // qiankun访问子应用的路由根路径
}  