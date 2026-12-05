package com.scanwifi.wifiscanner

import android.Manifest
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.location.LocationManager
import android.net.ConnectivityManager
import android.net.MacAddress
import android.net.Network
import android.net.NetworkCapabilities
import android.net.NetworkRequest
import android.net.wifi.ScanResult
import android.net.wifi.WifiInfo
import android.net.wifi.WifiManager
import android.net.wifi.WifiNetworkSpecifier
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import androidx.core.content.ContextCompat
import androidx.core.location.LocationManagerCompat
import expo.modules.interfaces.permissions.PermissionsResponseListener
import expo.modules.interfaces.permissions.PermissionsStatus
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.util.ArrayDeque

private const val MAX_SCAN_REQUESTS = 4
private const val SCAN_WINDOW_MS = 120_000L
private const val DEFAULT_SCAN_TIMEOUT_MS = 10_000L
private const val MIN_SCAN_TIMEOUT_MS = 500L
private const val MAX_SCAN_TIMEOUT_MS = 30_000L
private const val DEFAULT_SCAN_INTERVAL_MS = 30_000L
private const val MIN_SCAN_INTERVAL_MS = 30_000L
private const val MAX_SCAN_INTERVAL_MS = 600_000L
private const val MAX_SCAN_RESULTS = 1_000

class WifiScannerModule : Module() {

  private val context: Context
    get() = requireNotNull(appContext.reactContext) {
      "React Application Context is null"
    }

  private val wifiManager: WifiManager
    get() = context.applicationContext.getSystemService(Context.WIFI_SERVICE) as WifiManager

  private val mainHandler = Handler(Looper.getMainLooper())
  private val scanStartTimes = ArrayDeque<Long>()

  private var scanReceiver: BroadcastReceiver? = null
  private var pendingScanPromise: Promise? = null
  private var pendingScanMaxResults: Int? = null
  private var pendingScanAllowCached = true
  private var pendingScanTimeout: Runnable? = null

  private val connectionLock = Any()
  private var pendingConnectPromise: Promise? = null
  private var activeNetworkCallback: ConnectivityManager.NetworkCallback? = null
  private var activeConnectivityManager: ConnectivityManager? = null

  private var continuousScanActive = false
  private var continuousScanMaxResults: Int? = null
  private var continuousScanIntervalMs = DEFAULT_SCAN_INTERVAL_MS
  private var continuousScanRunnable: Runnable? = null

  private fun sendNativeLog(
    level: String,
    message: String,
    traceId: String? = null
  ) {
    sendEvent(
      "onNativeLog",
      mapOf(
        "level" to level,
        "message" to message,
        "traceId" to traceId,
        "timestamp" to System.currentTimeMillis()
      )
    )
  }

  override fun definition() = ModuleDefinition {
    Name("WifiScanner")
    Events("onNetworksFound", "onScanError", "onNativeLog")

    AsyncFunction("isWifiEnabled") { promise: Promise ->
      try {
        promise.resolve(wifiManager.isWifiEnabled)
      } catch (error: Exception) {
        sendNativeLog("ERROR", "isWifiEnabled failed: ${error.message ?: error}", null)
        promise.reject("WIFI_STATUS_ERROR", error.message ?: "Unable to read Wi-Fi state", error)
      }
    }

    AsyncFunction("requestWifiPermission") { promise: Promise ->
      val requestedPermissions = buildList {
        add(Manifest.permission.ACCESS_FINE_LOCATION)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
          add(Manifest.permission.NEARBY_WIFI_DEVICES)
        }
      }

      val permissionsManager = appContext.permissions
      if (permissionsManager == null) {
        promise.reject(
          "PERMISSIONS_UNAVAILABLE",
          "Expo Permissions manager is unavailable",
          null
        )
        return@AsyncFunction
      }

      try {
        permissionsManager.askForPermissions(
          PermissionsResponseListener { results ->
            val locationGranted =
              results[Manifest.permission.ACCESS_FINE_LOCATION]?.status == PermissionsStatus.GRANTED
            val nearbyGranted =
              Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU ||
                results[Manifest.permission.NEARBY_WIFI_DEVICES]?.status == PermissionsStatus.GRANTED

            sendNativeLog(
              "DEBUG",
              "requestWifiPermission completed: location=$locationGranted, nearbyWifi=$nearbyGranted",
              null
            )
            // Wi-Fi scanning specifically requires ACCESS_FINE_LOCATION.
            // NEARBY_WIFI_DEVICES is requested too for Android 13+ connection workflows.
            promise.resolve(locationGranted)
          },
          *requestedPermissions.toTypedArray()
        )
      } catch (error: Exception) {
        sendNativeLog("ERROR", "requestWifiPermission failed: ${error.message ?: error}", null)
        promise.reject("PERMISSION_REQUEST_FAILED", error.message ?: "Unable to request Wi-Fi permissions", error)
      }
    }

    AsyncFunction("scanNetworks") { options: Map<String, Any?>?, promise: Promise ->
      try {
        ensureCanScan()

        if (pendingScanPromise != null) {
          promise.reject("SCAN_IN_PROGRESS", "A Wi-Fi scan request is already in progress", null)
          return@AsyncFunction
        }

        val maxResults = normalizedMaxResults(options?.get("maxResults"))
        val timeoutMs = normalizedTimeout(options?.get("timeout"))
        val allowCached = options?.get("allowCached") as? Boolean ?: true

        pendingScanPromise = promise
        pendingScanMaxResults = maxResults
        pendingScanAllowCached = allowCached

        ensureScanReceiverRegistered()

        val timeout = Runnable {
          if (pendingScanPromise !== promise) return@Runnable
          val cachedAllowed = pendingScanAllowCached
          val resultLimit = pendingScanMaxResults
          clearPendingScan()

          if (cachedAllowed) {
            try {
              promise.resolve(readNetworks(resultLimit, updated = false))
            } catch (error: Exception) {
              sendNativeLog("ERROR", "scanNetworks timeout fallback failed: ${error.message ?: error}", null)
              promise.reject("SCAN_TIMEOUT", error.message ?: "Wi-Fi scan timed out", error)
            }
          } else {
            promise.reject("SCAN_TIMEOUT", "Wi-Fi scan timed out before fresh results arrived", null)
          }
          unregisterReceiverIfIdle()
        }

        pendingScanTimeout = timeout
        mainHandler.postDelayed(timeout, timeoutMs)

        if (!startTrackedScan()) {
          finishPendingScanWithCachedResults()
        }
      } catch (error: Exception) {
        sendNativeLog("ERROR", "scanNetworks failed: ${error.message ?: error}", null)
        if (pendingScanPromise === promise) {
          clearPendingScan()
          unregisterReceiverIfIdle()
        }
        promise.reject("SCAN_ERROR", error.message ?: "Wi-Fi scan failed", error)
      }
    }

    AsyncFunction("startScan") { options: Map<String, Any?>?, listenerId: String, promise: Promise ->
      try {
        ensureCanScan()

        val intervalMs = normalizedInterval(options?.get("interval"))
        val maxResults = normalizedMaxResults(options?.get("maxResults"))

        stopScanInternal(cancelPendingScan = true)
        ensureScanReceiverRegistered()

        continuousScanActive = true
        continuousScanMaxResults = maxResults
        continuousScanIntervalMs = intervalMs

        val runnable = object : Runnable {
          override fun run() {
            if (!continuousScanActive) return

            try {
              if (!startTrackedScan()) {
                val cached = readNetworks(continuousScanMaxResults, updated = false)
                sendNetworksEvent(cached, fresh = false, throttled = true)
              }
            } catch (error: Exception) {
              sendNativeLog("ERROR", "continuous Wi-Fi scan failed: ${error.message ?: error}", null)
              sendEvent(
                "onScanError",
                mapOf("message" to (error.message ?: "Continuous Wi-Fi scan failed"))
              )
            } finally {
              if (continuousScanActive) {
                mainHandler.postDelayed(this, continuousScanIntervalMs)
              }
            }
          }
        }

        continuousScanRunnable = runnable
        mainHandler.post(runnable)
        sendNativeLog("DEBUG", "Continuous scan started: intervalMs=$intervalMs, listenerId=$listenerId", null)
        promise.resolve(true)
      } catch (error: Exception) {
        sendNativeLog("ERROR", "startScan failed: ${error.message ?: error}", null)
        stopScanInternal(cancelPendingScan = true)
        promise.reject("SCAN_ERROR", error.message ?: "Unable to start Wi-Fi scanning", error)
      }
    }

    AsyncFunction("stopScan") { promise: Promise ->
      stopScanInternal(cancelPendingScan = true)
      promise.resolve()
    }

    AsyncFunction("getSSIDs") { promise: Promise ->
      try {
        ensureCanScan()
        val ssids = readNetworks(maxResults = null, updated = false)
          .mapNotNull { it["ssid"] as? String }
          .filter { it.isNotBlank() }
          .distinct()
        promise.resolve(ssids)
      } catch (error: Exception) {
        sendNativeLog("ERROR", "getSSIDs failed: ${error.message ?: error}", null)
        promise.reject("SSID_READ_FAILED", error.message ?: "Unable to read Wi-Fi scan results", error)
      }
    }

    AsyncFunction("getCurrentNetwork") { promise: Promise ->
      try {
        ensureCanReadConnectionInfo()
        @Suppress("DEPRECATION")
        val info = wifiManager.connectionInfo

        val currentSsid = info?.getSSID()
        if (
          info == null ||
          currentSsid.isNullOrBlank() ||
          currentSsid == WifiManager.UNKNOWN_SSID
        ) {
          promise.resolve(null)
          return@AsyncFunction
        }

        promise.resolve(mapToNetworkMap(info))
      } catch (error: Exception) {
        sendNativeLog("ERROR", "getCurrentNetwork failed: ${error.message ?: error}", null)
        promise.reject("CURRENT_NETWORK_ERROR", error.message ?: "Unable to read current Wi-Fi network", error)
      }
    }

    AsyncFunction("getWifiCapabilityStatus") { promise: Promise ->
      val locationGranted = hasPermission(Manifest.permission.ACCESS_FINE_LOCATION)
      val nearbyGranted =
        Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
          hasPermission(Manifest.permission.NEARBY_WIFI_DEVICES)

      promise.resolve(
        mapOf(
          "platform" to "android",
          "scan" to if (locationGranted) "supported" else "restricted",
          "locationPermission" to if (locationGranted) "granted" else "notDetermined",
          "nearbyWifiPermission" to when {
            Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU -> "unavailable"
            nearbyGranted -> "granted"
            else -> "notDetermined"
          },
          "wifiInformationPermission" to when {
            locationGranted || nearbyGranted -> "granted"
            else -> "notDetermined"
          }
        )
      )
    }

    AsyncFunction("getScanThrottleStatus") { promise: Promise ->
      val nowElapsed = SystemClock.elapsedRealtime()
      val (count, oldest) = synchronized(scanStartTimes) {
        pruneScanStartTimes(nowElapsed)
        scanStartTimes.size to scanStartTimes.peekFirst()
      }
      val nextAllowedElapsed =
        if (count >= MAX_SCAN_REQUESTS && oldest != null) {
          oldest + SCAN_WINDOW_MS
        } else {
          nowElapsed
        }

      promise.resolve(
        mapOf(
          "maxScans" to MAX_SCAN_REQUESTS,
          "windowMs" to SCAN_WINDOW_MS,
          "scansInWindow" to count,
          "nextScanAllowedAt" to (System.currentTimeMillis() + (nextAllowedElapsed - nowElapsed))
        )
      )
    }

    AsyncFunction("connectToNetwork") { options: Map<String, Any?>?, promise: Promise ->
      val ssid = options?.get("ssid") as? String ?: ""
      val password = options?.get("password") as? String
      val security = (options?.get("security") as? String ?: "wpa2").lowercase()
      val bssid = options?.get("bssid") as? String
      val traceId = options?.get("traceId") as? String
      val connectStart = System.currentTimeMillis()

      sendNativeLog(
        "DEBUG",
        "connectToNetwork called: traceId=$traceId ssid=$ssid security=$security bssid=$bssid passwordProvided=${password != null}",
        traceId
      )

      if (ssid.isBlank()) {
        promise.reject("INVALID_SSID", "SSID is required", null)
        return@AsyncFunction
      }
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
        promise.reject("UNSUPPORTED_ANDROID_VERSION", "Wi-Fi connection requires Android 10 or newer", null)
        return@AsyncFunction
      }

      val reserved = synchronized(connectionLock) {
        if (pendingConnectPromise != null || activeNetworkCallback != null) false
        else {
          pendingConnectPromise = promise
          true
        }
      }
      if (!reserved) {
        promise.reject("CONNECT_IN_PROGRESS", "A Wi-Fi connection request is already active. Cancel it before starting another request.", null)
        return@AsyncFunction
      }

      requestNearbyPermissionIfRequired(promise) {
        if (!isPendingConnection(promise)) {
          sendNativeLog("DEBUG", "connectToNetwork ignored after cancellation: traceId=$traceId ssid=$ssid", traceId)
          return@requestNearbyPermissionIfRequired
        }

        try {
          if (!wifiManager.isWifiEnabled) {
            if (clearConnectionRequest(expectedPromise = promise) === promise) {
              promise.reject("WIFI_DISABLED", "Wi-Fi is disabled", null)
            }
            return@requestNearbyPermissionIfRequired
          }

          val builder = WifiNetworkSpecifier.Builder().setSsid(ssid)
          when (security) {
            "wpa2" -> builder.setWpa2Passphrase(
              password ?: throw IllegalArgumentException("A password is required for WPA2 networks")
            )
            "wpa3" -> builder.setWpa3Passphrase(
              password ?: throw IllegalArgumentException("A password is required for WPA3 networks")
            )
            "open" -> require(password.isNullOrEmpty()) { "Open networks must not include a password" }
            "owe" -> {
              require(password.isNullOrEmpty()) { "Enhanced Open networks must not include a password" }
              builder.setIsEnhancedOpen(true)
            }
            "wep" -> throw IllegalArgumentException(
              "WEP is not supported by WifiNetworkSpecifier. Select a supported network security type."
            )
            "enterprise", "passpoint" -> throw IllegalArgumentException(
              "Enterprise and Passpoint networks require additional configuration that is not available."
            )
            else -> throw IllegalArgumentException("Unsupported Wi-Fi security type: $security")
          }
          if (!bssid.isNullOrBlank()) builder.setBssid(MacAddress.fromString(bssid))

          val request = NetworkRequest.Builder()
            .addTransportType(NetworkCapabilities.TRANSPORT_WIFI)
            .setNetworkSpecifier(builder.build())
            .build()
          val connectivityManager =
            context.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager

          val callback = object : ConnectivityManager.NetworkCallback() {
            override fun onAvailable(network: Network) {
              super.onAvailable(network)
              val pendingPromise = synchronized(connectionLock) {
                if (activeNetworkCallback !== this) return
                pendingConnectPromise.also { pendingConnectPromise = null }
              }
              sendNativeLog("INFO", "Tersambung ke jaringan: ssid=$ssid traceId=$traceId", traceId)
              sendNativeLog(
                "DEBUG",
                "connectToNetwork onAvailable: traceId=$traceId ssid=$ssid durationMs=${System.currentTimeMillis() - connectStart}",
                traceId
              )
              // Keep the callback registered; requestNetwork owns the connection
              // until unregisterNetworkCallback() is called.
              pendingPromise?.resolve(
                mapOf("status" to "connected", "ssid" to ssid, "message" to "Tersambung ke $ssid")
              )
            }

            override fun onUnavailable() {
              super.onUnavailable()
              val pendingPromise = clearConnectionRequest(expectedCallback = this)
              if (pendingPromise != null) {
                sendNativeLog(
                  "WARN",
                  "connectToNetwork onUnavailable: traceId=$traceId ssid=$ssid durationMs=${System.currentTimeMillis() - connectStart}",
                  traceId
                )
                pendingPromise.reject("CONNECT_ERROR", "Gagal menyambungkan ke $ssid", null)
              }
            }

            override fun onLost(network: Network) {
              super.onLost(network)
              val pendingPromise = clearConnectionRequest(expectedCallback = this)
              sendNativeLog(
                "WARN",
                "connectToNetwork onLost: traceId=$traceId ssid=$ssid durationMs=${System.currentTimeMillis() - connectStart}",
                traceId
              )
              pendingPromise?.reject(
                "CONNECT_LOST",
                "Koneksi ke $ssid terputus sebelum proses koneksi selesai",
                null
              )
            }
          }

           sendNativeLog("DEBUG", "connectToNetwork registering NetworkCallback: traceId=$traceId ssid=$ssid", traceId)
          val requestStarted = synchronized(connectionLock) {
            if (pendingConnectPromise !== promise) false
            else {
              activeConnectivityManager = connectivityManager
              activeNetworkCallback = callback
               sendNativeLog("DEBUG", "connectToNetwork calling requestNetwork: traceId=$traceId ssid=$ssid", traceId)
              connectivityManager.requestNetwork(request, callback)
              true
            }
          }
          if (!requestStarted) {
            sendNativeLog("DEBUG", "connectToNetwork request skipped after cancellation: traceId=$traceId ssid=$ssid", traceId)
          } else {
            sendNativeLog("INFO", "Meminta koneksi ke native: ssid=$ssid security=$security traceId=$traceId", traceId)
          }
        } catch (error: Exception) {
          val pendingPromise = clearConnectionRequest(expectedPromise = promise)
          if (pendingPromise === promise) {
            sendNativeLog(
              "ERROR",
              "connectToNetwork failed: traceId=$traceId ssid=$ssid durationMs=${System.currentTimeMillis() - connectStart}: ${error.message ?: error}",
              traceId
            )
            promise.reject("CONNECT_ERROR", error.message ?: "Unable to connect to Wi-Fi", error)
          }
        }
      }
    }

    AsyncFunction("cancelConnectToNetwork") { promise: Promise ->
      sendNativeLog("DEBUG", "cancelConnectToNetwork called", null)
      clearConnectionRequest(
        rejectPending = true,
        rejectionCode = "CONNECT_CANCELLED",
        rejectionMessage = "Connect attempt cancelled by user"
      )
      promise.resolve(true)
    }

    OnDestroy {
      stopScanInternal(cancelPendingScan = true)
      clearConnectionRequest(
        rejectPending = true,
        rejectionCode = "MODULE_DESTROYED",
        rejectionMessage = "Wi-Fi scanner module was destroyed"
      )
    }
  }

  private fun isPendingConnection(promise: Promise): Boolean =
    synchronized(connectionLock) { pendingConnectPromise === promise }

  private fun clearConnectionRequest(
    expectedCallback: ConnectivityManager.NetworkCallback? = null,
    expectedPromise: Promise? = null,
    rejectPending: Boolean = false,
    rejectionCode: String = "CONNECT_CANCELLED",
    rejectionMessage: String = "Connect attempt cancelled by user"
  ): Promise? {
    val state = synchronized(connectionLock) {
      if (
        (expectedCallback != null && activeNetworkCallback !== expectedCallback) ||
        (expectedPromise != null && pendingConnectPromise !== expectedPromise)
      ) return null

      val current = Triple(pendingConnectPromise, activeNetworkCallback, activeConnectivityManager)
      pendingConnectPromise = null
      activeNetworkCallback = null
      activeConnectivityManager = null
      current
    }

    val (pendingPromise, callback, connectivityManager) = state
    if (callback != null && connectivityManager != null) {
      try {
        connectivityManager.unregisterNetworkCallback(callback)
      } catch (_: IllegalArgumentException) {
        sendNativeLog("DEBUG", "Network callback was already unregistered", null)
      } catch (error: Exception) {
        sendNativeLog(
          "WARN",
          "Unable to unregister Wi-Fi network callback: ${error.message ?: error}",
          null
        )
      }
    }
    if (rejectPending) pendingPromise?.reject(rejectionCode, rejectionMessage, null)
    return pendingPromise
  }

  private fun hasPermission(permission: String): Boolean =
    ContextCompat.checkSelfPermission(context, permission) == PackageManager.PERMISSION_GRANTED

  private fun ensureCanScan() {
    check(wifiManager.isWifiEnabled) { "Wi-Fi is disabled" }
    check(hasPermission(Manifest.permission.ACCESS_FINE_LOCATION)) {
      "ACCESS_FINE_LOCATION permission is required to scan Wi-Fi networks"
    }

    val locationManager = context.getSystemService(Context.LOCATION_SERVICE) as? LocationManager
    check(locationManager != null && LocationManagerCompat.isLocationEnabled(locationManager)) {
      "Location services must be enabled to scan Wi-Fi networks"
    }
  }

  private fun ensureCanReadConnectionInfo() {
    val permitted = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      hasPermission(Manifest.permission.NEARBY_WIFI_DEVICES) ||
        hasPermission(Manifest.permission.ACCESS_FINE_LOCATION)
    } else {
      hasPermission(Manifest.permission.ACCESS_FINE_LOCATION)
    }
    check(permitted) { "A Wi-Fi or location permission is required to read connection information" }
  }

  private fun requestNearbyPermissionIfRequired(promise: Promise, onGranted: () -> Unit) {
    if (
      Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU ||
      hasPermission(Manifest.permission.NEARBY_WIFI_DEVICES)
    ) {
      sendNativeLog("DEBUG", "requestNearbyPermissionIfRequired: already granted, proceeding", null)
      onGranted()
      return
    }

    sendNativeLog("DEBUG", "requestNearbyPermissionIfRequired: NEARBY_WIFI_DEVICES not granted, asking user", null)

    val permissionsManager = appContext.permissions
    if (permissionsManager == null) {
      sendNativeLog("ERROR", "requestNearbyPermissionIfRequired: permissions manager unavailable", null)
      if (clearConnectionRequest(expectedPromise = promise) === promise) {
        promise.reject("PERMISSIONS_UNAVAILABLE", "Expo Permissions manager is unavailable", null)
      }
      return
    }

    try {
      permissionsManager.askForPermissions(
        PermissionsResponseListener { results ->
          if (isPendingConnection(promise)) {
            val granted =
              results[Manifest.permission.NEARBY_WIFI_DEVICES]?.status == PermissionsStatus.GRANTED
            sendNativeLog(
              "DEBUG",
              "requestNearbyPermissionIfRequired callback: granted=$granted",
              null
            )
            if (granted) {
              onGranted()
            } else {
              sendNativeLog("WARN", "requestNearbyPermissionIfRequired: permission denied by user", null)
              if (clearConnectionRequest(expectedPromise = promise) === promise) {
                promise.reject(
                  "PERMISSION_DENIED",
                  "NEARBY_WIFI_DEVICES permission is required to manage Wi-Fi connections",
                  null
                )
              }
            }
          } else {
            sendNativeLog("DEBUG", "Ignoring stale nearby Wi-Fi permission result", null)
          }
        },
        Manifest.permission.NEARBY_WIFI_DEVICES
      )
    } catch (error: Exception) {
      sendNativeLog("ERROR", "Unable to request nearby Wi-Fi permission: ${error.message ?: error}", null)
      if (clearConnectionRequest(expectedPromise = promise) === promise) {
        promise.reject("PERMISSION_REQUEST_FAILED", error.message ?: "Unable to request nearby Wi-Fi permission", error)
      }
    }
  }

  private fun ensureScanReceiverRegistered() {
    if (scanReceiver != null) return

    val receiver = object : BroadcastReceiver() {
      override fun onReceive(receiverContext: Context?, intent: Intent?) {
        if (intent?.action != WifiManager.SCAN_RESULTS_AVAILABLE_ACTION) return

        val updated = intent.getBooleanExtra(WifiManager.EXTRA_RESULTS_UPDATED, false)
        val resultLimit = pendingScanMaxResults ?: continuousScanMaxResults

        val networks = try {
          readNetworks(resultLimit, updated)
        } catch (error: Exception) {
          sendNativeLog("ERROR", "Unable to read Wi-Fi scan results: ${error.message ?: error}", null)
          pendingScanPromise?.let { promise ->
            clearPendingScan()
            promise.reject("SCAN_RESULTS_ERROR", error.message ?: "Unable to read scan results", error)
          }
          if (continuousScanActive) {
            sendEvent(
              "onScanError",
              mapOf("message" to (error.message ?: "Unable to read Wi-Fi scan results"))
            )
          }
          unregisterReceiverIfIdle()
          return
        }

        pendingScanPromise?.let { promise ->
          val allowCached = pendingScanAllowCached
          clearPendingScan()
          if (updated || allowCached) {
            promise.resolve(networks)
          } else {
            promise.reject(
              "SCAN_NOT_UPDATED",
              "Android returned cached Wi-Fi results instead of a fresh scan",
              null
            )
          }
        }

        if (continuousScanActive) {
          sendNetworksEvent(networks, fresh = updated, throttled = !updated)
        }

        unregisterReceiverIfIdle()
      }
    }

    val filter = IntentFilter(WifiManager.SCAN_RESULTS_AVAILABLE_ACTION)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      context.registerReceiver(
        receiver,
        filter,
        null,
        mainHandler,
        Context.RECEIVER_NOT_EXPORTED
      )
    } else {
      @Suppress("DEPRECATION")
      context.registerReceiver(receiver, filter, null, mainHandler)
    }

    scanReceiver = receiver
  }

  private fun unregisterReceiverIfIdle() {
    if (continuousScanActive || pendingScanPromise != null) return
    val receiver = scanReceiver ?: return
    scanReceiver = null
    try {
      context.unregisterReceiver(receiver)
    } catch (_: IllegalArgumentException) {
      sendNativeLog("WARN", "Scan receiver was already unregistered", null)
    } catch (error: Exception) {
      sendNativeLog("WARN", "Unable to unregister scan receiver: ${error.message ?: error}", null)
    }
  }

  private fun finishPendingScanWithCachedResults() {
    val promise = pendingScanPromise ?: return
    val allowCached = pendingScanAllowCached
    val maxResults = pendingScanMaxResults
    clearPendingScan()

    if (allowCached) {
      try {
        promise.resolve(readNetworks(maxResults, updated = false))
      } catch (error: Exception) {
        promise.reject("SCAN_RESULTS_ERROR", error.message ?: "Unable to read cached Wi-Fi results", error)
      }
    } else {
      promise.reject("SCAN_THROTTLED", "Android did not start a fresh Wi-Fi scan", null)
    }

    unregisterReceiverIfIdle()
  }

  private fun clearPendingScan() {
    pendingScanTimeout?.let(mainHandler::removeCallbacks)
    pendingScanTimeout = null
    pendingScanPromise = null
    pendingScanMaxResults = null
    pendingScanAllowCached = true
  }

  private fun stopScanInternal(cancelPendingScan: Boolean) {
    continuousScanActive = false
    continuousScanRunnable?.let(mainHandler::removeCallbacks)
    continuousScanRunnable = null
    continuousScanMaxResults = null

    if (cancelPendingScan) {
      pendingScanPromise?.reject("SCAN_CANCELLED", "Wi-Fi scan was cancelled", null)
      clearPendingScan()
    }

    unregisterReceiverIfIdle()
  }

  @Suppress("DEPRECATION")
  private fun startTrackedScan(): Boolean {
    synchronized(scanStartTimes) {
      val now = SystemClock.elapsedRealtime()
      pruneScanStartTimes(now)
      if (scanStartTimes.size >= MAX_SCAN_REQUESTS) {
        return false
      }

      val started = wifiManager.startScan()
      if (started) {
        scanStartTimes.addLast(now)
      }
      return started
    }
  }

  /** Must be called while holding the scanStartTimes monitor. */
  private fun pruneScanStartTimes(nowElapsed: Long) {
    while (
      scanStartTimes.isNotEmpty() &&
      nowElapsed - scanStartTimes.peekFirst() >= SCAN_WINDOW_MS
    ) {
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
      .map { toWifiNetwork(it, updated) }
      .toList()
  }

  private fun sendNetworksEvent(
    networks: List<Map<String, Any?>>,
    fresh: Boolean,
    throttled: Boolean
  ) {
    sendEvent(
      "onNetworksFound",
      mapOf(
        "networks" to networks,
        "info" to mapOf("fresh" to fresh, "throttled" to throttled)
      )
    )
  }

  private fun toWifiNetwork(result: ScanResult, updated: Boolean): Map<String, Any?> {
    val capabilities = result.capabilities.orEmpty()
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
      "wifiStandard" to if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
        wifiStandard(result.wifiStandard)
      } else {
        null
      },
      "rttResponder" to result.is80211mcResponder(),
      "rttNtbResponder" to if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.VANILLA_ICE_CREAM) {
        result.is80211azNtbResponder()
      } else {
        null
      },
      "apMldMacAddress" to if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        result.apMldMacAddress?.toString()
      } else {
        null
      },
      "fresh" to updated,
      "throttled" to !updated
    )
  }

  private fun mapToNetworkMap(info: WifiInfo): Map<String, Any?> =
    mapOf(
      "ssid" to info.getSSID().orEmpty().replace("\"", ""),
      "bssid" to info.getBSSID(),
      "rssi" to info.rssi,
      "frequency" to info.frequency,
      "channel" to frequencyToChannel(info.frequency),
      "capabilities" to null,
      "isSecure" to null,
      "securityType" to "unknown",
      "timestamp" to System.currentTimeMillis().toDouble(),
      "bandGhz" to bandGhz(info.frequency)
    )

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
    val value = capabilities.uppercase()
    return listOf("WEP", "PSK", "EAP", "SAE", "OWE", "WPA").any { it in value }
  }

  private fun securityType(capabilities: String): String {
    val value = capabilities.uppercase()
    return when {
      value.isBlank() -> "unknown"
      "PASSPOINT" in value -> "passpoint"
      "EAP" in value -> "enterprise"
      "SAE" in value || "WPA3" in value -> "wpa3"
      "OWE" in value -> "owe"
      "WEP" in value -> "wep"
      "PSK" in value || "WPA" in value -> "wpa2"
      else -> "open"
    }
  }

  private fun bandGhz(frequency: Int?): Double? = when (frequency) {
    null -> null
    in 2412..2484 -> 2.4
    in 5170..5895 -> 5.0
    in 5955..7115 -> 6.0
    in 58_320..70_200 -> 60.0
    else -> null
  }

  private fun channelWidthMhz(width: Int): Double? = when (width) {
    ScanResult.CHANNEL_WIDTH_20MHZ -> 20.0
    ScanResult.CHANNEL_WIDTH_40MHZ -> 40.0
    ScanResult.CHANNEL_WIDTH_80MHZ -> 80.0
    ScanResult.CHANNEL_WIDTH_160MHZ,
    ScanResult.CHANNEL_WIDTH_80MHZ_PLUS_MHZ -> 160.0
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

  /** ScanResult.timestamp is microseconds since boot; convert it to wall-clock milliseconds. */
  private fun lastSeenWallClockMillis(result: ScanResult): Double {
    val nowWallClock = System.currentTimeMillis()
    if (result.timestamp <= 0L) return nowWallClock.toDouble()
    val ageMs = SystemClock.elapsedRealtime() - result.timestamp / 1_000L
    return (nowWallClock - ageMs.coerceAtLeast(0L)).toDouble()
  }

  private fun normalizedMaxResults(value: Any?): Int? {
    if (value == null) return null
    val number = value as? Number ?: throw IllegalArgumentException("maxResults must be a number")
    val numericValue = number.toDouble()
    require(numericValue.isFinite() && numericValue > 0.0 && numericValue % 1.0 == 0.0) {
      "maxResults must be a positive integer"
    }
    return numericValue.coerceAtMost(MAX_SCAN_RESULTS.toDouble()).toInt()
  }

  private fun normalizedTimeout(value: Any?): Long {
    if (value == null) return DEFAULT_SCAN_TIMEOUT_MS
    val number = value as? Number ?: throw IllegalArgumentException("timeout must be a number")
    val timeout = number.toDouble()
    require(timeout.isFinite() && timeout in MIN_SCAN_TIMEOUT_MS.toDouble()..MAX_SCAN_TIMEOUT_MS.toDouble()) {
      "timeout must be between $MIN_SCAN_TIMEOUT_MS and $MAX_SCAN_TIMEOUT_MS milliseconds"
    }
    return timeout.toLong()
  }

  private fun normalizedInterval(value: Any?): Long {
    if (value == null) return DEFAULT_SCAN_INTERVAL_MS
    val number = value as? Number ?: throw IllegalArgumentException("interval must be a number")
    val interval = number.toDouble()
    require(interval.isFinite() && interval in MIN_SCAN_INTERVAL_MS.toDouble()..MAX_SCAN_INTERVAL_MS.toDouble()) {
      "interval must be between $MIN_SCAN_INTERVAL_MS and $MAX_SCAN_INTERVAL_MS milliseconds"
    }
    return interval.toLong()
  }
}
