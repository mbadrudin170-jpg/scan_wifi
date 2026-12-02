const { withAndroidManifest, withMainApplication } = require('@expo/config-plugins')

const withWifiScanner = (config) => {
  config = withAndroidManifest(config, (config) => {
    const manifest = config.modResults

    // Add uses-permission for WiFi scanning
    if (!manifest['uses-permission']) {
      manifest['uses-permission'] = []
    }

    const permissions = [
      'android.permission.ACCESS_WIFI_STATE',
      'android.permission.CHANGE_WIFI_STATE',
      'android.permission.ACCESS_FINE_LOCATION',
      'android.permission.NEARBY_WIFI_DEVICES',
    ]

    for (const perm of permissions) {
      if (!manifest['uses-permission'].some((p) => p['$']['android:name'] === perm)) {
        manifest['uses-permission'].push({ '$': { 'android:name': perm } })
      }
    }

    return config
  })

  config = withMainApplication(config, (config) => {
    // MainApplication modifications would go here if needed
    // For Expo Modules auto-discovery via META-INF/services, no MainApplication changes needed
    return config
  })

  return config
}

module.exports = withWifiScanner
