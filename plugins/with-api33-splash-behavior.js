const path = require('node:path');
const { XML, withAndroidStyles } = require('expo/config-plugins');

const SPLASH_STYLE_NAME = 'Theme.App.SplashScreen';
const SPLASH_STYLE_PARENT = 'Theme.SplashScreen';
const API_33_ATTRIBUTE = 'android:windowSplashScreenBehavior';

/**
 * Pindahkan atribut splash screen khusus API 33 dari resource dasar
 * ke values-v33 agar Android API 24-32 tidak terkena NewApi lint.
 */
function withApi33SplashBehavior(config) {
  return withAndroidStyles(config, async (modConfig) => {
    const styles = modConfig.modResults;
    const splashStyle = styles.resources?.style?.find(
      (style) =>
        style.$?.name === SPLASH_STYLE_NAME &&
        style.$?.parent === SPLASH_STYLE_PARENT
    );

    if (!splashStyle?.item) {
      return modConfig;
    }

    const behaviorItem = splashStyle.item.find(
      (item) => item.$?.name === API_33_ATTRIBUTE
    );

    if (!behaviorItem) {
      return modConfig;
    }

    // Simpan style lengkap untuk API 33+, sebelum atribut dihapus dari base.
    const api33Style = JSON.parse(JSON.stringify(splashStyle));

    splashStyle.item = splashStyle.item.filter(
      (item) => item.$?.name !== API_33_ATTRIBUTE
    );

    const versionedResources = {
      resources: {
        ...(styles.resources.$ ? { $: { ...styles.resources.$ } } : {}),
        style: [api33Style],
      },
    };

    const versionedStylesPath = path.join(
      modConfig.modRequest.platformProjectRoot,
      'app',
      'src',
      'main',
      'res',
      'values-v33',
      'styles.xml'
    );

    await XML.writeXMLAsync({
      path: versionedStylesPath,
      xml: versionedResources,
    });

    return modConfig;
  });
}

module.exports = withApi33SplashBehavior;
