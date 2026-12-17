const { buildConfig } = require('@lm/config/build');
const WebpackBaseBuilder = buildConfig.WebpackBaseBuilder;

module.exports = () => {
  const builder = new WebpackBaseBuilder({
    define: {},
    plugins: [],
  });

  return builder.createConfig();
};
