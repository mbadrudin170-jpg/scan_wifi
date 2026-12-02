// Native bridge for WifiScanner (Expo Modules API)
// Mirrors munim-wifi's HybridObject pattern but using Expo Modules
import { NativeEventEmitter, NativeModules, Platform } from 'react-native'
import type {
  WifiNetwork,
  ScanOptions,
  ScanResultInfo,
  WifiCapabilityStatus,
  WifiScanCallback,
  WifiScanErrorCallback,
  ConnectionOptions,
  ConnectionOutcome,
} from './wifi-scanner'

const { WifiScanner } = NativeModules

const eventEmitter = new NativeEventEmitter()

let scanListeners: Map<string, WifiScanCallback> = new Map()
let errorListeners: Map<string, WifiScanErrorCallback> = new Map()

export function isWifiEnabled(): Promise<boolean> {
  if (Platform.OS !== 'android') {
    return Promise.resolve(false)
  }
  return WifiScanner.isWifiEnabled()
}

export function requestWifiPermission(): Promise<boolean> {
  if (Platform.OS !== 'android') {
    return Promise.resolve(false)
  }
  return WifiScanner.requestWifiPermission()
}

export function scanNetworks(options?: ScanOptions): Promise<WifiNetwork[]> {
  if (Platform.OS !== 'android') {
    return Promise.resolve([])
  }
  return WifiScanner.scanNetworks(options ?? {})
}

export function startScan(
  options?: ScanOptions,
  onNetworks?: WifiScanCallback,
  onError?: WifiScanErrorCallback
): void {
  if (Platform.OS !== 'android') return

  const listenerId = Math.random().toString(36).slice(2)

    if (onNetworks) {
      scanListeners.set(listenerId, onNetworks)
      const subscription = eventEmitter.addListener(
        'WifiScanner.onNetworksFound',
        (data: any) => {
          onNetworks(data.networks, data.info)
        }
      )
      ;(subscription as any)._listenerId = listenerId
    }

    if (onError) {
      errorListeners.set(listenerId, onError)
      const errorSubscription = eventEmitter.addListener(
        'WifiScanner.onScanError',
        (data: any) => {
          onError(data.message)
        }
      )
      ;(errorSubscription as any)._listenerId = listenerId
    }

  WifiScanner.startScan(options ?? {}, listenerId)
}

export function stopScan(): void {
  if (Platform.OS !== 'android') return
  WifiScanner.stopScan()
  scanListeners.clear()
  errorListeners.clear()
}

export function getSSIDs(): Promise<string[]> {
  if (Platform.OS !== 'android') {
    return Promise.resolve([])
  }
  return WifiScanner.getSSIDs()
}

export function getCurrentNetwork(): Promise<any | null> {
  if (Platform.OS !== 'android') {
    return Promise.resolve(null)
  }
  return WifiScanner.getCurrentNetwork()
}

export function getWifiCapabilityStatus(): Promise<WifiCapabilityStatus> {
  if (Platform.OS !== 'android') {
    return Promise.resolve({
      platform: Platform.OS,
      scan: 'unsupported',
      locationPermission: 'unavailable',
      nearbyWifiPermission: 'unavailable',
      wifiInformationPermission: 'unavailable',
    })
  }
  return WifiScanner.getWifiCapabilityStatus()
}

export function getScanThrottleStatus(): Promise<{
  maxScans: number
  windowMs: number
  scansInWindow: number
  nextScanAllowedAt: number
  cachedResultsAgeMs?: number
}> {
  if (Platform.OS !== 'android') {
    return Promise.resolve({
      maxScans: 0,
      windowMs: 0,
      scansInWindow: 0,
      nextScanAllowedAt: 0,
    })
  }
  return WifiScanner.getScanThrottleStatus()
}

export function connectToNetwork(options: ConnectionOptions): Promise<ConnectionOutcome> {
  if (Platform.OS !== 'android') {
    return Promise.resolve({ status: 'unsupported', ssid: options.ssid })
  }
  return WifiScanner.connectToNetwork(options)
}
