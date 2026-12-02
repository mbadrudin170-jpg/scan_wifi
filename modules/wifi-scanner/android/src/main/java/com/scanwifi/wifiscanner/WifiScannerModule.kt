package com.scanwifi.wifiscanner

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageInfo
import android.content.pm.PackageManager
import android.net.wifi.ScanResult
import android.net.wifi.WifiManager
import android.net.wifi.WifiNetworkSuggestion
import android.os.Build
import android.os.Handler
import android.os.HandlerThread
import android.os.Looper
import android.os.SystemClock
import android.provider.Settings
import android.util.Log
import androidx.activity.result.ActivityResultLauncher
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.ContextCompat
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.types.Promise
import java.util.concurrent.ArrayDeque
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.atomic.AtomicBoolean

class WifiScannerModule : Module() {

  private val TAG = "WifiScannerModule"

  private var scanReceiver: BroadcastReceiver? = null
  private var pendingPermissionPromise: Promise? = null
  private lateinit var permissionLauncher: ActivityResultLauncher<Array<String>>

  private val context: Context get() = appContext

  private val wifiManager: WifiManager by lazy {
    context.applicationContext.getSystemService(Context.WIFI_SERVICE) as WifiManager
  }

  private val workerHandler: Handler by lazy {
    Handler(HandlerThread("wifi-scanner-worker").apply { start() }.looper)
  }

  private val scanStartTimes = ArrayDeque<Long>()

  private const val SCAN_THROTTLE_MAX = 4
  private const val SCAN_THROTTLE_WINDOW_MS = 120_000L

  override fun definition() = ModuleDefinition {
    Name("WifiScanner")
    Events("onNetworksFound", "onScanError")

    RegisterActivityContracts {
      permissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
      ) { results ->
        val allGranted = results.values.all { it == true }
        Log.d(TAG, "requestWifiPermission callback: allGranted=$allGranted")
        pendingPermissionPromise?.resolve(allGranted)
        pendingPermissionPromise = null
      }
    }

    AsyncFunction("isWifiEnabled") { promise: Promise ->
      Log.d(TAG, "isWifiEnabled called")
      val enabled = wifiManager.isWifiEnabled
      Log.d(TAG, "isWifiEnabled result: $enabled")
      promise.resolve(enabled)
    }

    AsyncFunction("requestWifiPermission") { promise: Promise ->
      Log.d(TAG, "requestWifiPermission called")
      val permissions = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        arrayOf(
          android.Manifest.permission.ACCESS_FINE_LOCATION,
          android.Manifest.permission.NEARBY_WIFI_DEVICES
        )
      } else {
        arrayOf(android.Manifest.permission.ACCESS_FINE_LOCATION)
      }

      val allGranted = permissions.all {
        ContextCompat.checkSelfPermission(context, it) == PackageManager.PERMISSION_GRANTED
      }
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
        val uri = android.net.Uri.fromParts("package", context.packageName, null)
        intent.data = uri
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        context.startActivity(intent)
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
      try {
        ensureCanScan()
        val maxResults = normalizedMaxResults(options?.get("maxResults") as? Double)
        val timeoutMs = normalizedTimeout(options?.get("timeout") as? Double)

        val settled = AtomicBoolean(false)
        val receiver = object : BroadcastReceiver() {
          override fun onReceive(receiverContext: Context, intent: Intent) {
            if (intent.action != WifiManager.SCAN_RESULTS_AVAILABLE_ACTION) return
            if (!settled.compareAndSet(false, true)) return
            unregisterReceiverSafely(this)
            try {
              val updated = intent.getBooleanExtra(WifiManager.EXTRA_RESULTS_UPDATED, false)
              if (!updated) {
                promise.reject("SCAN_FAILED", "Wi-Fi scan did not complete; results are cached")
                return
              }
              val results = readNetworks(maxResults, updated = true)
              Log.d(TAG, "scanNetworks: broadcast updated count=${results.size}")
              promise.resolve(results)
            } catch (error: Throwable) {
              Log.e(TAG, "scanNetworks: error reading results", error)
              promise.reject("SCAN_ERROR", error.message ?: "Failed to read scan results", error)
            }
          }
        }

        registerReceiver(receiver)
        val started = startTrackedScan(timeoutMs)
        if (!started && settled.compareAndSet(false, true)) {
          unregisterReceiverSafely(receiver)
          val cached = readNetworks(maxResults, updated = false)
          Log.w(TAG, "scanNetworks: throttled; cached count=${cached.size}")
          promise.resolve(cached)
        }
      } catch (error: Throwable) {
        Log.e(TAG, "scanNetworks: error", error)
        promise.reject("SCAN_ERROR", error.message ?: "Scan failed", error)
      }
    }

    AsyncFunction("startScan") { options: Map<String, Any?>?, listenerId: String, promise: Promise ->
      Log.d(TAG, "startScan (continuous) called with options=$options, listenerId=$listenerId")
      try {
        ensureCanScan()
        val intervalMs = normalizedInterval(options?.get("interval") as? Double)
        val maxResults = normalizedMaxResults(options?.get("maxResults") as? Double)

        stopScan()

        val receiver = object : BroadcastReceiver() {
          override fun onReceive(receiverContext: Context, intent: Intent) {
            if (intent.action != WifiManager.SCAN_RESULTS_AVAILABLE_ACTION) return
            try {
              val updated = intent.getBooleanExtra(WifiManager.EXTRA_RESULTS_UPDATED, false)
              val networks = readNetworks(maxResults, updated = updated)
              Log.d(TAG, "ScanReceiver: results count=${networks.size}, fresh=$updated")
              sendEvent(
                "onNetworksFound",
                mapOf(
                  "networks" to networks,
                  "info" to mapOf("fresh" to updated, "throttled" to !updated)
                )
              )
            } catch (error: Throwable) {
              Log.e(TAG, "ScanReceiver: error", error)
              sendEvent(
                "onScanError",
                mapOf("message" to error.message ?: "Continuous scan failed")
              )
            }
          }
        }

        scanReceiver = receiver
        registerReceiver(receiver)

        lateinit var scanRunnable: Runnable
        scanRunnable = Runnable {
          if (scanReceiver !== receiver) return@Runnable
          try {
            if (!startTrackedScan(intervalMs)) {
              val networks = readNetworks(maxResults, updated = false)
              sendEvent(
                "onNetworksFound",
                mapOf(
                  "networks" to networks,
                  "info" to mapOf("fresh" to false, "throttled" to true)
                )
              )
            }
          } catch (error: Throwable) {
            Log.e(TAG, "startScan: continuous scan failed", error)
            sendEvent(
              "onScanError",
              mapOf("message" to error.message ?: "Continuous scan failed")
            )
          } finally {
            if (scanReceiver === receiver) workerHandler.postDelayed(scanRunnable, intervalMs)
          }
        }
        workerHandler.post(scanRunnable)

        promise.resolve(true)
      } catch (error: Throwable) {
        Log.e(TAG, "startScan: error", error)
        promise.reject("SCAN_ERROR", error.message ?: "Failed to start scanning", error)
      }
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
      try {
        ensureCanScan()
        val results = readNetworks(null, updated = false)
        val ssids = results.mapNotNull { it["ssid"] as? String }.filter { it.isNotBlank() }.distinct()
        Log.d(TAG, "getSSIDs: found ${ssids.size} SSIDs")
        promise.resolve(ssids)
      } catch (error: Throwable) {
        Log.e(TAG, "getSSIDs: error", error)
        promise.resolve(emptyList())
      }
    }

    AsyncFunction("getCurrentNetwork") { promise: Promise ->
      Log.d(TAG, "getCurrentNetwork called")
      try {
        val info = wifiManager.connectionInfo
        Log.d(TAG, "getCurrentNetwork: connectionInfo=$info")
        if (info == null || info.SSID.isNullOrBlank() || info.SSID == "<unknown ssid>") {
          Log.d(TAG, "getCurrentNetwork: no current network")
          promise.resolve(null)
          return@AsyncFunction
        }
        Log.d(TAG, "getCurrentNetwork: current network=${info.SSID}")
        promise.resolve(mapToNetworkMap(info))
      } catch (error: Throwable) {
        Log.e(TAG, "getCurrentNetwork: error", error)
        promise.resolve(null)
      }
    }

    AsyncFunction("getWifiCapabilityStatus") { promise: Promise ->
      Log.d(TAG, "getWifiCapabilityStatus called")
      val locationPerm = if (
        ContextCompat.checkSelfPermission(context, android.Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
      ) "granted" else "notDetermined"
      val nearbyWifiPerm = if (
        ContextCompat.checkSelfPermission(context, android.Manifest.permission.NEARBY_WIFI_DEVICES) == PackageManager.PERMISSION_GRANTED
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
      val now = SystemClock.elapsedRealtime()
      val (count, oldest) = synchronized(scanStartTimes) {
        pruneScanStartTimes(now)
        scanStartTimes.size to scanStartTimes.firstOrNull()
      }
      val throttleEnabled = try {
        wifiManager.isScanThrottleEnabled
      } catch (_: Throwable) {
        false
      }
      val nextAllowedElapsed = if (throttleEnabled && count >= SCAN_THROTTLE_MAX && oldest != null) {
        oldest + SCAN_THROTTLE_WINDOW_MS
      } else {
        now
      }
      promise.resolve(mapOf(
        "maxScans" to SCAN_THROTTLE_MAX,
        "windowMs" to SCAN_THROTTLE_WINDOW_MS,
        "scansInWindow" to count,
        "nextScanAllowedAt" to (System.currentTimeMillis() + (nextAllowedElapsed - now)),
        "throttleEnabled" to throttleEnabled,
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

      try {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
          Log.d(TAG, "connectToNetwork: using WifiNetworkSuggestion (Android Q+)")
          val builder = WifiNetworkSuggestion.Builder().setSsid(ssid)
            .apply {
              if (password != null && password.isNotEmpty()) {
                when (security) {
                  "wpa2", "wpa3" -> {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R && security == "wpa3") {
                      setWpa3Passphrase(password)
                    } else {
                      setWpa2Passphrase(password)
                    }
                  }
                  "wep" -> setWepPassphrase(password)
                  "open" -> Unit
                  else -> setWpa2Passphrase(password)
                }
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
            promise.reject("SUGGESTION_FAILED", "Failed to add network suggestion")
          }
        } else {
          Log.d(TAG, "connectToNetwork: using legacy WifiConfiguration (Android < Q)")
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
      } catch (error: Throwable) {
        Log.e(TAG, "connectToNetwork: error", error)
        promise.reject("CONNECT_ERROR", error.message ?: "Connection failed", error)
      }
    }
  }

  private fun ensureCanScan() {
    check(wifiManager.isWifiEnabled) { "Wi-Fi is disabled" }
    if (!hasWifiScanPermission()) {
      throw SecurityException(
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
          "Nearby Wi-Fi Devices permission is required for Wi-Fi scans"
        } else {
          "Precise location permission is required for Wi-Fi scans"
        }
      )
    }
  }

  private fun hasWifiScanPermission(): Boolean =
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      ContextCompat.checkSelfPermission(context, android.Manifest.permission.NEARBY_WIFI_DEVICES) == PackageManager.PERMISSION_GRANTED &&
        (nearbyWifiIsNeverForLocation() || hasLocationPermission())
    } else {
      hasLocationPermission()
    }

  private fun hasLocationPermission(): Boolean =
    ContextCompat.checkSelfPermission(context, android.Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED ||
      (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q &&
        ContextCompat.checkSelfPermission(context, android.Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED)

  private fun nearbyWifiIsNeverForLocation(): Boolean {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return false
    val info = requestedPermissionsInfo() ?: return false
    val names = info.requestedPermissions ?: return false
    val flags = info.requestedPermissionsFlags ?: return false
    val index = names.indexOf(android.Manifest.permission.NEARBY_WIFI_DEVICES)
    return index >= 0 && index < flags.size &&
      (flags[index] and PackageInfo.REQUESTED_PERMISSION_NEVER_FOR_LOCATION) != 0
  }

  @Suppress("DEPRECATION")
  private fun requestedPermissionsInfo(): PackageInfo? {
    return try {
      context.packageManager.getPackageInfo(context.packageName, PackageManager.GET_PERMISSIONS)
    } catch (_: Throwable) {
      null
    }
  }

  private fun registerReceiver(receiver: BroadcastReceiver) {
    val filter = IntentFilter(WifiManager.SCAN_RESULTS_AVAILABLE_ACTION)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      context.registerReceiver(receiver, filter, null, workerHandler, Context.RECEIVER_NOT_EXPORTED)
    } else {
      @Suppress("DEPRECATION")
      context.registerReceiver(receiver, filter, null, workerHandler)
    }
  }

  private fun unregisterReceiverSafely(receiver: BroadcastReceiver) {
    try {
      context.unregisterReceiver(receiver)
    } catch (_: IllegalArgumentException) {
      // Receiver already removed.
    }
  }

  @Suppress("DEPRECATION")
  private fun startTrackedScan(timeoutMs: Long): Boolean {
    val started = wifiManager.startScan()
    if (started) {
      val now = SystemClock.elapsedRealtime()
      synchronized(scanStartTimes) {
        pruneScanStartTimes(now)
        scanStartTimes.addLast(now)
      }
      workerHandler.postDelayed({ /* timeout handled by BroadcastReceiver */ }, timeoutMs)
    }
    return started
  }

  /** Caller holds the scanStartTimes lock. */
  private fun pruneScanStartTimes(now: Long) {
    while (scanStartTimes.isNotEmpty() && now - scanStartTimes.first() >= SCAN_THROTTLE_WINDOW_MS) {
      scanStartTimes.removeFirst()
    }
  }

  private fun readNetworks(maxResults: Int?, updated: Boolean): List<Map<String, Any?>> {
    ensureCanScan()
    val limit = maxResults ?: Int.MAX_VALUE
    @Suppress("DEPRECATION")
    return wifiManager.scanResults
      .asSequence()
      .filter { it.SSID.isNotBlank() }
      .distinctBy { it.BSSID }
      .sortedByDescending { it.level }
      .take(limit)
      .map { result -> toWifiNetwork(result, updated) }
      .toList()
  }

  private fun toWifiNetwork(result: ScanResult, updated: Boolean): Map<String, Any?> {
    val capabilities = result.capabilities.orEmpty()
    val wifi7 = Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
    return mapOf(
      "ssid" to result.SSID.orEmpty(),
      "bssid" to result.BSSID.orEmpty(),
      "rssi" to result.level,
      "frequency" to result.frequency,
      "channel" to frequencyToChannel(result.frequency),
      "capabilities" to capabilities,
      "isSecure" to isSecure(capabilities),
      "securityType" to securityType(capabilities),
      "timestamp" to lastSeenWallClockMillis(result),
      "bandGhz" to bandGhz(result.frequency),
      "channelWidthMhz" to channelWidthMhz(result.channelWidth),
      "centerFrequency0" to result.centerFreq0.takeIf { it > 0 }?.toDouble(),
      "centerFrequency1" to result.centerFreq1.takeIf { it > 0 }?.toDouble(),
      "wifiStandard" to if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) wifiStandard(result.wifiStandard) else null,
      "rttResponder" to result.is80211mcResponder(),
      "rttNtbResponder" to if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.VANILLA_ICE_CREAM) result.is80211azNtbResponder() else null,
      "apMldMacAddress" to if (wifi7) result.apMldMacAddress?.toString() else null,
      "fresh" to updated,
      "throttled" to !updated,
    )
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

  private fun frequencyToChannel(frequency: Int): Int? = when {
    frequency == 2484 -> 14
    frequency in 2412..2472 -> (frequency - 2407) / 5
    frequency in 5170..5895 -> (frequency - 5000) / 5
    frequency == 5935 -> 2
    frequency in 5955..7115 -> (frequency - 5950) / 5
    frequency in 58_320..70_200 -> (frequency - 56_160) / 2_160
    else -> null
  }

  private fun isSecure(capabilities: String): Boolean {
    return capabilities.contains("WEP", ignoreCase = true) ||
      capabilities.contains("PSK", ignoreCase = true) ||
      capabilities.contains("EAP", ignoreCase = true) ||
      capabilities.contains("SAE", ignoreCase = true) ||
      capabilities.contains("OWE", ignoreCase = true)
  }

  private fun securityType(capabilities: String): String {
    val value = capabilities.uppercase()
    return when {
      "PASSPOINT" in value -> "passpoint"
      "EAP" in value -> "enterprise"
      "SAE" in value || "WPA3" in value -> "wpa3"
      "OWE" in value -> "owe"
      "WEP" in value -> "wep"
      "PSK" in value || "WPA" in value -> "wpa2"
      else -> "open"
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

  private fun channelWidthMhz(width: Int): Double? = when (width) {
    ScanResult.CHANNEL_WIDTH_20MHZ -> 20.0
    ScanResult.CHANNEL_WIDTH_40MHZ -> 40.0
    ScanResult.CHANNEL_WIDTH_80MHZ -> 80.0
    ScanResult.CHANNEL_WIDTH_160MHZ, ScanResult.CHANNEL_WIDTH_80MHZ_PLUS_MHZ -> 160.0
    else -> null
  }

  private fun wifiStandard(standard: Int): String = when (standard) {
    ScanResult.WIFI_STANDARD_LEGACY -> "legacy"
    ScanResult.WIFI_STANDARD_11N -> "wifi4"
    ScanResult.WIFI_STANDARD_11AC -> "wifi5"
    ScanResult.WIFI_STANDARD_11AX -> "wifi6"
    ScanResult.WIFI_STANDARD_11AD -> "wigig"
    else -> "unknown"
  }

  /** ScanResult.timestamp is microseconds since boot; convert to wall-clock ms. */
  private fun lastSeenWallClockMillis(result: ScanResult): Double {
    val now = System.currentTimeMillis()
    if (result.timestamp <= 0L) return now.toDouble()
    val ageMs = SystemClock.elapsedRealtime() - result.timestamp / 1_000L
    return (now - ageMs.coerceAtLeast(0L)).toDouble()
  }

  private fun normalizedMaxResults(value: Double?): Int? {
    if (value == null) return null
    require(value.isFinite() && value > 0 && value % 1.0 == 0.0) {
      "maxResults must be a positive integer"
    }
    return value.coerceAtMost(10_000.0).toInt()
  }

  private fun normalizedTimeout(value: Double?): Long {
    val timeout = value ?: 10_000.0
    require(timeout.isFinite() && timeout in 250.0..30_000.0) {
      "timeout must be between 250 and 30000 milliseconds"
    }
    return timeout.toLong()
  }

  private fun normalizedInterval(value: Double?): Long {
    val interval = value ?: 30_000.0
    require(interval.isFinite() && interval in 10_000.0..600_000.0) {
      "interval must be between 10000 and 600000 milliseconds"
    }
    return interval.toLong()
  }
}
