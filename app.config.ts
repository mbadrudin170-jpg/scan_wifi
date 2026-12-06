import type { ExpoConfig, ConfigContext } from 'expo/config';

export default ({ config }: ConfigContext): ExpoConfig => {
  const isDevelopment = process.env.APP_VARIANT === 'development';
  const packageName = config.android?.package ?? 'com.bsmcoc1.scan_wifi';

  return {
    ...config,
    name: isDevelopment ? `${config.name} Dev` : config.name,
    android: {
      ...config.android,
      package: isDevelopment ? `${packageName}.dev` : packageName,
    },
  };
};
