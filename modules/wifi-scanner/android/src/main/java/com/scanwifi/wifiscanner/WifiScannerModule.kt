package com.scanwifi.wifiscanner

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.net.wifi.ScanResult
import android.net.wifi.WifiManager
import android.net.wifi.WifiNetworkSuggestion
import android.os.Build
import android.provider.Settings
import android.util.Log
import androidx.activity.result.ActivityResultLauncher
import androidx.activity.result.contract.ActivityResultContracts
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.types.Promise

class WifiScannerModule : Module() {

  private val TAG = "WifiScannerModule"

  private var scanReceiver: BroadcastReceiver? = null
  private var pendingPermissionPromise: Promise? = null
  private lateinit var permissionLauncher: ActivityResultLauncher<Array<String>>

  override fun definition() = ModuleDefinition {
    Name("WifiScanner")
    Events("onNetworksFound", "onScanError")

    RegisterActivityContracts {
      permissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
      ) { results ->
        val granted = results[android.Manifest.permission.ACCESS_FINE_LOCATION] == true
        Log.d(TAG, "requestWifiPermission callback: fineLocationGranted=$granted")
        pendingPermissionPromise?.resolve(granted)
        pendingPermissionPromise = null
      }
    }

    AsyncFunction("isWifiEnabled") { promise: Promise ->
      Log.d(TAG, "isWifiEnabled called")
      val wifiManager = appContext.getSystemService(Context.WIFI_SERVICE) as WifiManager
      val enabled = wifiManager.isWifiEnabled
      Log.d(TAG, "isWifiEnabled result: $enabled")
      promise.resolve(enabled)
    }

    AsyncFunction("requestWifiPermission") { promise: Promise ->
      Log.d(TAG, "requestWifiPermission called")
      // Wi-Fi scanning requires ACCESS_FINE_LOCATION on Android versions including 13+.
      val permissions = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        arrayOf(
          android.Manifest.permission.ACCESS_FINE_LOCATION,
          android.Manifest.permission.NEARBY_WIFI_DEVICES
        )
      } else {
        arrayOf(android.Manifest.permission.ACCESS_FINE_LOCATION)
      }
      val allGranted = appContext.checkSelfPermission(
        android.Manifest.permission.ACCESS_FINE_LOCATION
      ) == PackageManager.PERMISSION_GRANTED
      Log.d(TAG, "requestWifiPermission: allGranted=$allGranted")

      if (allGranted) {
        Log.d(TAG, "requestWifiPermission: all permissions already granted")
        promise.resolve(true)
        return@AsyncFunction
      }

      val activity = appContext.currentActivity
      if (activity == null) {
        Log.e(TAG, "requestWifiPermission: no activity available, opening settings")
        val intent = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS)
        val uri = android.net.Uri.fromParts("package", appContext.packageName, null)
        intent.data = uri
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        appContext.startActivity(intent)
        promise.resolve(false)
        return@AsyncFunction
      }

      if (!::permissionLauncher.isInitialized) {
        promise.reject("PERMISSION_LAUNCHER_UNAVAILABLE", "Permission launcher is not ready")
        return@AsyncFunction
      }
      pendingPermissionPromise = promise
      permissionLauncher.launch(permissions)
    }

    AsyncFunction("scanNetworks") { options: Map<String, Any?>?, promise: Promise ->
      Log.d(TAG, "scanNetworks called with options=$options")
      val wifiManager = appContext.getSystemService(Context.WIFI_SERVICE) as WifiManager

      Log.d(TAG, "scanNetworks: isWifiEnabled=${wifiManager.isWifiEnabled}")
      if (!wifiManager.isWifiEnabled) {
        Log.e(TAG, "scanNetworks: Wi-Fi is not enabled")
        promise.reject("WIFI_DISABLED", "Wi-Fi is not enabled")
        return@AsyncFunction
      }

      val hasLocation = appContext.checkSelfPermission(
        android.Manifest.permission.ACCESS_FINE_LOCATION
      ) == PackageManager.PERMISSION_GRANTED
      val hasNearbyWifi = appContext.checkSelfPermission(
        android.Manifest.permission.NEARBY_WIFI_DEVICES
      ) == PackageManager.PERMISSION_GRANTED

      Log.d(TAG, "scanNetworks: ACCESS_FINE_LOCATION=$hasLocation, NEARBY_WIFI_DEVICES=$hasNearbyWifi")

      if (!hasLocation) {
        Log.e(TAG, "scanNetworks: ACCESS_FINE_LOCATION is required")
        promise.reject("PERMISSION_DENIED", "Precise location permission is required to scan Wi-Fi networks")
        return@AsyncFunction
      }

      // Scan results arrive asynchronously. Immediate reads may return stale cache.
      val receiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context?, intent: Intent?) {
          if (intent?.action != WifiManager.SCAN_RESULTS_AVAILABLE_ACTION) return
          val updated = intent.getBooleanExtra(WifiManager.EXTRA_RESULTS_UPDATED, false)
          try { appContext.unregisterReceiver(this) } catch (error: Exception) {
            Log.w(TAG, "scanNetworks: receiver cleanup failed", error)
          }
          val results = try {
            wifiManager.scanResults
          } catch (error: SecurityException) {
            promise.reject("SCAN_PERMISSION_DENIED", error.message ?: "Cannot read Wi-Fi scan results", error)
            return
          }
          Log.d(TAG, "scanNetworks: scan broadcast updated=$updated count=${results.size}")
          promise.resolve(mapScanResults(results, throttled = !updated, fresh = updated))
        }
      }
      val filter = IntentFilter(WifiManager.SCAN_RESULTS_AVAILABLE_ACTION)
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        appContext.registerReceiver(receiver, filter, Context.RECEIVER_NOT_EXPORTED)
      } else {
        @Suppress("DEPRECATION")
        appContext.registerReceiver(receiver, filter)
      }

      val started = try {
        wifiManager.startScan()
      } catch (error: SecurityException) {
        try { appContext.unregisterReceiver(receiver) } catch (_: Exception) {}
        promise.reject("SCAN_PERMISSION_DENIED", error.message ?: "Wi-Fi scan permission denied", error)
        return@AsyncFunction
      }
      if (!started) {
        try { appContext.unregisterReceiver(receiver) } catch (_: Exception) {}
        val results = wifiManager.scanResults
        Log.w(TAG, "scanNetworks: request throttled/rejected; cached count=${results.size}")
        promise.resolve(mapScanResults(results, throttled = true, fresh = false))
      }
    }

    AsyncFunction("startScan") { options: Map<String, Any?>?, listenerId: String, promise: Promise ->
      Log.d(TAG, "startScan (continuous) called with options=$options, listenerId=$listenerId")
      val wifiManager = appContext.getSystemService(Context.WIFI_SERVICE) as WifiManager

      Log.d(TAG, "startScan: isWifiEnabled=${wifiManager.isWifiEnabled}")
      if (!wifiManager.isWifiEnabled) {
        Log.e(TAG, "startScan: Wi-Fi is not enabled")
        promise.reject("WIFI_DISABLED", "Wi-Fi is not enabled")
        return@AsyncFunction
      }

      val hasLocation = appContext.checkSelfPermission(
        android.Manifest.permission.ACCESS_FINE_LOCATION
      ) == PackageManager.PERMISSION_GRANTED
      val hasNearbyWifi = appContext.checkSelfPermission(
        android.Manifest.permission.NEARBY_WIFI_DEVICES
      ) == PackageManager.PERMISSION_GRANTED

      if (!hasLocation) {
        Log.e(TAG, "startScan: ACCESS_FINE_LOCATION is required")
        promise.reject("PERMISSION_DENIED", "Precise location permission is required to scan Wi-Fi networks")
        return@AsyncFunction
      }

      // Register BroadcastReceiver for scan results
      val receiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context?, intent: Intent?) {
          Log.d(TAG, "ScanReceiver: SCAN_RESULTS_AVAILABLE_ACTION received")
          val wm = appContext.getSystemService(Context.WIFI_SERVICE) as WifiManager
          val results = wm.scanResults
          Log.d(TAG, "ScanReceiver: results count=${results.size}")
          val networks = mapScanResults(results, throttled = false, fresh = true)
          sendEvent(
            "onNetworksFound",
            mapOf(
              "networks" to networks,
              "info" to mapOf("fresh" to true, "throttled" to false)
            )
          )
        }
      }

      scanReceiver = receiver
      val filter = IntentFilter(WifiManager.SCAN_RESULTS_AVAILABLE_ACTION)
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        appContext.registerReceiver(receiver, filter, Context.RECEIVER_NOT_EXPORTED)
      } else {
        @Suppress("DEPRECATION")
        appContext.registerReceiver(receiver, filter)
      }
      Log.d(TAG, "startScan: BroadcastReceiver registered")

      Log.d(TAG, "startScan: calling wifiManager.startScan()")
      val success = wifiManager.startScan()
      Log.d(TAG, "startScan: startScan returned $success")
      promise.resolve(success)
    }

    AsyncFunction("stopScan") { promise: Promise ->
      Log.d(TAG, "stopScan called")
      scanReceiver?.let { receiver ->
        appContext.unregisterReceiver(receiver)
        scanReceiver = null
        Log.d(TAG, "stopScan: BroadcastReceiver unregistered")
      }
      promise.resolve()
    }

    AsyncFunction("getSSIDs") { promise: Promise ->
      Log.d(TAG, "getSSIDs called")
      val wifiManager = appContext.getSystemService(Context.WIFI_SERVICE) as WifiManager
      val results = wifiManager.scanResults
      val ssids = results.mapNotNull { it.SSID }.distinct()
      Log.d(TAG, "getSSIDs: found ${ssids.size} SSIDs: $ssids")
      promise.resolve(ssids)
    }

    AsyncFunction("getCurrentNetwork") { promise: Promise ->
      Log.d(TAG, "getCurrentNetwork called")
      val wifiManager = appContext.getSystemService(Context.WIFI_SERVICE) as WifiManager
      val info = wifiManager.connectionInfo
      Log.d(TAG, "getCurrentNetwork: connectionInfo=$info")
      if (info == null || info.SSID.isNullOrBlank() || info.SSID == "<unknown ssid>") {
        Log.d(TAG, "getCurrentNetwork: no current network")
        promise.resolve(null)
        return@AsyncFunction
      }
      Log.d(TAG, "getCurrentNetwork: current network=${info.SSID}")
      promise.resolve(mapToNetworkMap(info))
    }

    AsyncFunction("getWifiCapabilityStatus") { promise: Promise ->
      Log.d(TAG, "getWifiCapabilityStatus called")
      val locationPerm = if (
        appContext.checkSelfPermission(
          android.Manifest.permission.ACCESS_FINE_LOCATION
        ) == PackageManager.PERMISSION_GRANTED
      ) "granted" else "notDetermined"
      val nearbyWifiPerm = if (
        appContext.checkSelfPermission(
          android.Manifest.permission.NEARBY_WIFI_DEVICES
        ) == PackageManager.PERMISSION_GRANTED
      ) "granted" else "notDetermined"
      Log.d(TAG, "getWifiCapabilityStatus: location=$locationPerm, nearbyWifi=$nearbyWifiPerm")
      promise.resolve(mapOf(
        "platform" to "android",
        "scan" to "supported",
        "locationPermission" to locationPerm,
        "nearbyWifiPermission" to nearbyWifiPerm,
        "wifiInformationPermission" to "notDetermined",
      ))
    }

    AsyncFunction("getScanThrottleStatus") { promise: Promise ->
      Log.d(TAG, "getScanThrottleStatus called")
      promise.resolve(mapOf(
        "maxScans" to 4,
        "windowMs" to 120000,
        "scansInWindow" to 0,
        "nextScanAllowedAt" to System.currentTimeMillis(),
      ))
    }

    AsyncFunction("connectToNetwork") { options: Map<String, Any?>?, promise: Promise ->
      Log.d(TAG, "connectToNetwork called (credentials redacted)")
      val ssid = options?.get("ssid") as? String ?: ""
      val password = options?.get("password") as? String
      val security = options?.get("security") as? String ?: "wpa2"

      Log.d(TAG, "connectToNetwork: ssid='$ssid', password=${if (password != null) "provided" else "null"}, security=$security")

      if (ssid.isBlank()) {
        Log.e(TAG, "connectToNetwork: SSID is blank")
        promise.reject("INVALID_SSID", "SSID is required")
        return@AsyncFunction
      }

      val wifiManager = appContext.getSystemService(Context.WIFI_SERVICE) as WifiManager

      Log.d(TAG, "connectToNetwork: isWifiEnabled=${wifiManager.isWifiEnabled}")
      if (!wifiManager.isWifiEnabled) {
        Log.e(TAG, "connectToNetwork: Wi-Fi is not enabled")
        promise.reject("WIFI_DISABLED", "Wi-Fi is not enabled")
        return@AsyncFunction
      }

      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        Log.d(TAG, "connectToNetwork: using WifiNetworkSuggestion (Android Q+)")
        val builder = WifiNetworkSuggestion.Builder()
          .setSsid(ssid)
        Log.d(TAG, "connectToNetwork: setSsid($ssid)")
          .apply {
            if (password != null && password.isNotEmpty()) {
              Log.d(TAG, "connectToNetwork: setting passphrase with security=$security")
              when (security) {
                "wpa2" -> {
                  Log.d(TAG, "connectToNetwork: setWpa2Passphrase")
                  setWpa2Passphrase(password)
                }
                "wpa3" -> {
                  if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                    Log.d(TAG, "connectToNetwork: setWpa3Passphrase")
                    setWpa3Passphrase(password)
                  } else {
                    throw IllegalArgumentException("WPA3 suggestions require Android 11 or newer")
                  }
                }
                "wep" -> {
                  Log.d(TAG, "connectToNetwork: setWepPassphrase")
                  setWepPassphrase(password)
                }
                "open" -> {
                  Log.d(TAG, "connectToNetwork: open network, no passphrase")
                }
                else -> {
                  Log.d(TAG, "connectToNetwork: default setWpa2Passphrase")
                  setWpa2Passphrase(password)
                }
              }
            } else {
              Log.d(TAG, "connectToNetwork: no password provided")
            }
          }
          .build()

        Log.d(TAG, "connectToNetwork: calling wifiManager.addNetworkSuggestions()")
        val success = wifiManager.addNetworkSuggestions(listOf(builder))
        Log.d(TAG, "connectToNetwork: addNetworkSuggestions returned $success")
        if (success) {
          promise.resolve(mapOf(
            "status" to "presented",
            "ssid" to ssid,
            "message" to "System dialog shown to confirm connection",
          ))
        } else {
          Log.e(TAG, "connectToNetwork: addNetworkSuggestions failed")
          promise.reject("SUGGESTION_FAILED", "Failed to add network suggestion")
        }
      } else {
        Log.d(TAG, "connectToNetwork: using legacy WifiConfiguration (Android < Q)")
        val config = android.net.wifi.WifiConfiguration().apply {
          this.SSID = "\"$ssid\""
          Log.d(TAG, "connectToNetwork: legacy SSID=\"$ssid\"")
          if (password != null && password.isNotEmpty()) {
            this.preSharedKey = "\"$password\""
            this.allowedKeyManagement.set(android.net.wifi.WifiConfiguration.KeyMgmt.WPA_PSK)
            Log.d(TAG, "connectToNetwork: legacy WPA_PSK set")
          } else {
            this.allowedKeyManagement.set(android.net.wifi.WifiConfiguration.KeyMgmt.NONE)
            Log.d(TAG, "connectToNetwork: legacy NONE key mgmt")
          }
        }
        Log.d(TAG, "connectToNetwork: calling wifiManager.addNetwork()")
        val netId = wifiManager.addNetwork(config)
        Log.d(TAG, "connectToNetwork: addNetwork returned netId=$netId")
        if (netId != -1) {
          wifiManager.disconnect()
          wifiManager.enableNetwork(netId, true)
          wifiManager.reconnect()
          Log.d(TAG, "connectToNetwork: legacy connect sequence executed")
          promise.resolve(mapOf(
            "status" to "connected",
            "ssid" to ssid,
            "message" to "Connected to $ssid",
          ))
        } else {
          Log.e(TAG, "connectToNetwork: addNetwork returned -1")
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
    Log.d(TAG, "mapScanResults: mapping ${results.size} results, throttled=$throttled, fresh=$fresh")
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
    Log.d(TAG, "mapToNetworkMap: SSID=${info.SSID}, BSSID=${info.BSSID}")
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
    if (capabilities.isNullOrBlank()) return false
    // Capability strings are bracketed tokens, e.g. [WPA2-PSK-CCMP][ESS].
    return capabilities.contains("WEP", ignoreCase = true) ||
      capabilities.contains("PSK", ignoreCase = true) ||
      capabilities.contains("EAP", ignoreCase = true) ||
      capabilities.contains("SAE", ignoreCase = true) ||
      capabilities.contains("OWE", ignoreCase = true)
  }

  private fun securityType(capabilities: String?): String {
    return when {
      capabilities == null || capabilities.isEmpty() -> "unknown"
      capabilities.contains("EAP", ignoreCase = true) -> "enterprise"
      capabilities.contains("SAE", ignoreCase = true) || capabilities.contains("WPA3", ignoreCase = true) -> "wpa3"
      capabilities.contains("WEP", ignoreCase = true) -> "wep"
      capabilities.contains("OWE", ignoreCase = true) -> "owe"
      capabilities.contains("PASSPOINT", ignoreCase = true) -> "passpoint"
      capabilities.contains("PSK", ignoreCase = true) || capabilities.contains("WPA2", ignoreCase = true) || capabilities.contains("WPA", ignoreCase = true) -> "wpa2"
      capabilities.contains("[ESS]") -> "open"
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
