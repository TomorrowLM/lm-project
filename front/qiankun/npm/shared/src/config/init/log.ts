declare const GLOBAL_INFO: {
  APP_NAME: string;
  [key: string]: any;
};

export function log() {
  const poweredByQiankun = typeof window !== 'undefined'
    && Boolean((window as Window & { __POWERED_BY_QIANKUN__?: boolean }).__POWERED_BY_QIANKUN__);

  console.log(`${GLOBAL_INFO.APP_NAME}环境变量====>>>>>`, GLOBAL_INFO, poweredByQiankun);
}