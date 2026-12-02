package com.scanwifi.wifiscanner

import android.content.Context
import android.content.pm.PackageManager
import android.net.wifi.ScanResult
import android.net.wifi.WifiManager
import android.net.wifi.WifiNetworkSuggestion
import android.os.Build
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.types.Promise

class WifiScannerModule : Module() {

  override fun definition() = ModuleDefinition {
    Name("WifiScanner")

    AsyncFunction("isWifiEnabled") { promise: Promise ->
      val wifiManager = appContext.getSystemService(Context.WIFI_SERVICE) as WifiManager
      promise.resolve(wifiManager.isWifiEnabled)
    }

    AsyncFunction("requestWifiPermission") { promise: Promise ->
      val hasLocation = appContext.checkSelfPermission(
        android.Manifest.permission.ACCESS_FINE_LOCATION
      ) == PackageManager.PERMISSION_GRANTED
      val hasNearbyWifi = appContext.checkSelfPermission(
        android.Manifest.permission.NEARBY_WIFI_DEVICES
      ) == PackageManager.PERMISSION_GRANTED
      promise.resolve(hasLocation || hasNearbyWifi)
    }

    AsyncFunction("scanNetworks") { options: Map<String, Any?>?, promise: Promise ->
      val wifiManager = appContext.getSystemService(Context.WIFI_SERVICE) as WifiManager

      if (!wifiManager.isWifiEnabled) {
        promise.reject("WIFI_DISABLED", "Wi-Fi is not enabled")
        return@AsyncFunction
      }

      val hasLocation = appContext.checkSelfPermission(
        android.Manifest.permission.ACCESS_FINE_LOCATION
      ) == PackageManager.PERMISSION_GRANTED
      val hasNearbyWifi = appContext.checkSelfPermission(
        android.Manifest.permission.NEARBY_WIFI_DEVICES
      ) == PackageManager.PERMISSION_GRANTED

      if (!hasLocation && !hasNearbyWifi) {
        promise.reject("PERMISSION_DENIED", "Location or Nearby Wi-Fi permission required")
        return@AsyncFunction
      }

      val success = wifiManager.startScan()

      if (!success) {
        val results = wifiManager.scanResults
        promise.resolve(mapScanResults(results, throttled = true, fresh = false))
        return@AsyncFunction
      }

      val results = wifiManager.scanResults
      promise.resolve(mapScanResults(results, throttled = false, fresh = success))
    }

    AsyncFunction("startScan") { options: Map<String, Any?>?, listenerId: String, promise: Promise ->
      val wifiManager = appContext.getSystemService(Context.WIFI_SERVICE) as WifiManager

      if (!wifiManager.isWifiEnabled) {
        promise.reject("WIFI_DISABLED", "Wi-Fi is not enabled")
        return@AsyncFunction
      }

      val success = wifiManager.startScan()
      promise.resolve(success)
    }

    AsyncFunction("stopScan") { promise: Promise ->
      promise.resolve()
    }

    AsyncFunction("getSSIDs") { promise: Promise ->
      val wifiManager = appContext.getSystemService(Context.WIFI_SERVICE) as WifiManager
      val results = wifiManager.scanResults
      val ssids = results.mapNotNull { it.SSID }.distinct()
      promise.resolve(ssids)
    }

    AsyncFunction("getCurrentNetwork") { promise: Promise ->
      val wifiManager = appContext.getSystemService(Context.WIFI_SERVICE) as WifiManager
      val info = wifiManager.connectionInfo
      if (info == null || info.SSID.isNullOrBlank() || info.SSID == "<unknown ssid>") {
        promise.resolve(null)
        return@AsyncFunction
      }
      promise.resolve(mapToNetworkMap(info))
    }

    AsyncFunction("getWifiCapabilityStatus") { promise: Promise ->
      promise.resolve(mapOf(
        "platform" to "android",
        "scan" to "supported",
        "locationPermission" to if (
          appContext.checkSelfPermission(
            android.Manifest.permission.ACCESS_FINE_LOCATION
          ) == PackageManager.PERMISSION_GRANTED
        ) "granted" else "notDetermined",
        "nearbyWifiPermission" to if (
          appContext.checkSelfPermission(
            android.Manifest.permission.NEARBY_WIFI_DEVICES
          ) == PackageManager.PERMISSION_GRANTED
        ) "granted" else "notDetermined",
        "wifiInformationPermission" to "notDetermined",
      ))
    }

    AsyncFunction("getScanThrottleStatus") { promise: Promise ->
      promise.resolve(mapOf(
        "maxScans" to 4,
        "windowMs" to 120000,
        "scansInWindow" to 0,
        "nextScanAllowedAt" to System.currentTimeMillis(),
      ))
    }

    AsyncFunction("connectToNetwork") { options: Map<String, Any?>?, promise: Promise ->
      val ssid = options?.get("ssid") as? String ?: ""
      val password = options?.get("password") as? String
      val security = options?.get("security") as? String ?: "wpa2"

      if (ssid.isBlank()) {
        promise.reject("INVALID_SSID", "SSID is required")
        return@AsyncFunction
      }

      val wifiManager = appContext.getSystemService(Context.WIFI_SERVICE) as WifiManager

      if (!wifiManager.isWifiEnabled) {
        promise.reject("WIFI_DISABLED", "Wi-Fi is not enabled")
        return@AsyncFunction
      }

      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        val suggestion = WifiNetworkSuggestion.Builder()
          .setSsid(ssid)
          .apply {
            if (password != null && password.isNotEmpty()) {
              when (security) {
                "wpa2", "wpa3" -> setWpa2Passphrase(password)
                "wep" -> setWepPassphrase(password)
                "open" -> {}
                else -> setWpa2Passphrase(password)
              }
            }
          }
          .build()

        val success = wifiManager.addNetworkSuggestions(listOf(suggestion))
        if (success) {
          promise.resolve(mapOf(
            "status" to "presented",
            "ssid" to ssid,
            "message" to "System dialog shown to confirm connection",
          ))
        } else {
          promise.reject("SUGGESTION_FAILED", "Failed to add network suggestion")
        }
      } else {
        val config = android.net.wifi.WifiConfiguration().apply {
          this.SSID = "\"$ssid\""
          if (password != null && password.isNotEmpty()) {
            this.preSharedKey = "\"$password\""
            this.allowedKeyManagement.set(android.net.wifi.WifiConfiguration.KeyMgmt.WPA_PSK)
          } else {
            this.allowedKeyManagement.set(android.net.wifi.WifiConfiguration.KeyMgmt.NONE)
          }
        }
        val netId = wifiManager.addNetwork(config)
        if (netId != -1) {
          wifiManager.disconnect()
          wifiManager.enableNetwork(netId, true)
          wifiManager.reconnect()
          promise.resolve(mapOf(
            "status" to "connected",
            "ssid" to ssid,
            "message" to "Connected to $ssid",
          ))
        } else {
          promise.reject("CONNECT_FAILED", "Failed to add network configuration")
        }
      }
    }
  }

  private fun mapScanResults(
    results: List<ScanResult>,
    throttled: Boolean,
    fresh: Boolean
  ): List<Map<String, Any?>> {
    return results.map { result ->
      mapOf(
        "ssid" to result.SSID,
        "bssid" to result.BSSID,
        "rssi" to result.level,
        "frequency" to result.frequency,
        "channel" to frequencyToChannel(result.frequency),
        "capabilities" to result.capabilities,
        "isSecure" to isSecure(result.capabilities),
        "securityType" to securityType(result.capabilities),
        "timestamp" to result.timestamp,
        "bandGhz" to bandGhz(result.frequency),
        "channelWidthMhz" to null,
        "centerFrequency0" to null,
        "centerFrequency1" to null,
        "wifiStandard" to null,
        "rttResponder" to null,
        "rttNtbResponder" to null,
        "apMldMacAddress" to null,
        "fresh" to fresh,
        "throttled" to throttled,
      )
    }
  }

  private fun mapToNetworkMap(info: android.net.wifi.WifiInfo): Map<String, Any?> {
    return mapOf(
      "ssid" to info.SSID.replace("\"", ""),
      "bssid" to info.BSSID,
      "rssi" to info.rssi,
      "frequency" to info.frequency,
      "channel" to frequencyToChannel(info.frequency),
      "capabilities" to null,
      "isSecure" to null,
      "securityType" to "unknown",
      "timestamp" to System.currentTimeMillis(),
      "bandGhz" to bandGhz(info.frequency),
    )
  }

  private fun frequencyToChannel(frequency: Int): Int? {
    return when {
      frequency in 2412..2484 -> (frequency - 2412) / 5 + 1
      frequency in 5170..5895 -> (frequency - 5170) / 5 + 1
      frequency in 5955..7115 -> (frequency - 5955) / 5 + 1
      else -> null
    }
  }

  private fun isSecure(capabilities: String?): Boolean {
    return capabilities?.isNotEmpty() == true && capabilities !~ Regex("^\\[.*\\]$")
  }

  private fun securityType(capabilities: String?): String {
    return when {
      capabilities == null || capabilities.isEmpty() -> "unknown"
      capabilities.contains("WPA3") -> "wpa3"
      capabilities.contains("WPA2") -> "wpa2"
      capabilities.contains("WEP") -> "wep"
      capabilities.contains("EAP") -> "enterprise"
      capabilities.contains("OWE") -> "owe"
      capabilities.contains("PASSPOINT") -> "passpoint"
      capabilities.contains("[ESS]") && !capabilities.contains("WPA") -> "open"
      else -> "unknown"
    }
  }

  private fun bandGhz(frequency: Int?): Double? {
    return if (frequency == null) null else when {
      frequency in 2412..2484 -> 2.4
      frequency in 5170..5895 -> 5.0
      frequency in 5955..7115 -> 6.0
      else -> null
    }
  }
}
