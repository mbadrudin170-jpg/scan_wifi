// app.config.ts — solusi lengkap dengan slug di-override (belum diterapkan)
import type { ConfigContext, ExpoConfig } from 'expo/config';

export default ({ config }: ConfigContext): ExpoConfig => {
  const isDevelopment = process.env.APP_VARIANT === 'development';
  const packageName = config.android?.package ?? 'com.bsmcoc1.scan_wifi';

  const android: ExpoConfig['android'] = {
    ...config.android,
    package: isDevelopment ? `${packageName}.dev` : packageName,
  };

  const name: ExpoConfig['name'] = isDevelopment
    ? `${config.name ?? 'scan_wifi'} Dev`
    : (config.name ?? 'scan_wifi');

  const slug: string = config.slug ?? 'scan_wifi';

  const result = {
    ...config,
    name,
    slug,
    android,
  } satisfies ExpoConfig;

  return result;
};
