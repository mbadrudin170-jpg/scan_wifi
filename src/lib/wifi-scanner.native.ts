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

console.log('[wifi-scanner.native] WifiScanner NativeModules:', WifiScanner)

function requireNative() {
  if (!WifiScanner) {
    const msg = 'Native module WifiScanner is not available. Pastikan development build sudah termasuk module native wifi-scanner (build ulang via GitHub Actions android-debug.yml).'
    console.error('[wifi-scanner.native] ' + msg)
    throw new Error(msg)
  }
  return WifiScanner
}

const eventEmitter = new NativeEventEmitter()

let scanListeners: Map<string, WifiScanCallback> = new Map()
let errorListeners: Map<string, WifiScanErrorCallback> = new Map()

export function isWifiEnabled(): Promise<boolean> {
  console.log('[wifi-scanner.native] isWifiEnabled called')
  if (Platform.OS !== 'android') {
    console.log('[wifi-scanner.native] isWifiEnabled: not android, returning false')
    return Promise.resolve(false)
  }
  requireNative()
  const result = WifiScanner.isWifiEnabled()
  console.log('[wifi-scanner.native] isWifiEnabled result:', result)
  return result
}

export function requestWifiPermission(): Promise<boolean> {
  console.log('[wifi-scanner.native] requestWifiPermission called')
  if (Platform.OS !== 'android') {
    console.log('[wifi-scanner.native] requestWifiPermission: not android, returning false')
    return Promise.resolve(false)
  }
  requireNative()
  const result = WifiScanner.requestWifiPermission()
  console.log('[wifi-scanner.native] requestWifiPermission result:', result)
  return result
}

export function scanNetworks(options?: ScanOptions): Promise<WifiNetwork[]> {
  console.log('[wifi-scanner.native] scanNetworks called with options:', options)
  if (Platform.OS !== 'android') {
    console.log('[wifi-scanner.native] scanNetworks: not android, returning []')
    return Promise.resolve([])
  }
  requireNative()
  const result = WifiScanner.scanNetworks(options ?? {})
  console.log('[wifi-scanner.native] scanNetworks promise returned')
  return result.then((networks: any) => {
    console.log('[wifi-scanner.native] scanNetworks resolved:', networks, 'count:', networks?.length)
    return networks
  }).catch((err: any) => {
    console.log('[wifi-scanner.native] scanNetworks rejected:', err)
    throw err
  })
}

export function startScan(
  options?: ScanOptions,
  onNetworks?: WifiScanCallback,
  onError?: WifiScanErrorCallback
): void {
  console.log('[wifi-scanner.native] startScan called')
  if (Platform.OS !== 'android') {
    console.log('[wifi-scanner.native] startScan: not android, returning')
    return
  }

  requireNative()

  const listenerId = Math.random().toString(36).slice(2)
  console.log('[wifi-scanner.native] startScan: listenerId=', listenerId)

  if (onNetworks) {
    scanListeners.set(listenerId, onNetworks)
    const subscription = eventEmitter.addListener(
      'WifiScanner.onNetworksFound',
      (data: any) => {
        console.log('[wifi-scanner.native] onNetworksFound event received:', data)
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
        console.log('[wifi-scanner.native] onScanError event received:', data)
        onError(data.message)
      }
    )
    ;(errorSubscription as any)._listenerId = listenerId
  }

  console.log('[wifi-scanner.native] startScan: calling WifiScanner.startScan')
  WifiScanner.startScan(options ?? {}, listenerId)
}

export function stopScan(): void {
  console.log('[wifi-scanner.native] stopScan called')
  if (Platform.OS !== 'android') return
  requireNative()
  WifiScanner.stopScan()
  scanListeners.clear()
  errorListeners.clear()
  console.log('[wifi-scanner.native] stopScan: listeners cleared')
}

export function getSSIDs(): Promise<string[]> {
  console.log('[wifi-scanner.native] getSSIDs called')
  if (Platform.OS !== 'android') {
    console.log('[wifi-scanner.native] getSSIDs: not android, returning []')
    return Promise.resolve([])
  }
  requireNative()
  const result = WifiScanner.getSSIDs()
  console.log('[wifi-scanner.native] getSSIDs promise returned')
  return result.then((ssids: any) => {
    console.log('[wifi-scanner.native] getSSIDs resolved:', ssids)
    return ssids
  }).catch((err: any) => {
    console.log('[wifi-scanner.native] getSSIDs rejected:', err)
    throw err
  })
}

export function getCurrentNetwork(): Promise<any | null> {
  console.log('[wifi-scanner.native] getCurrentNetwork called')
  if (Platform.OS !== 'android') {
    console.log('[wifi-scanner.native] getCurrentNetwork: not android, returning null')
    return Promise.resolve(null)
  }
  requireNative()
  const result = WifiScanner.getCurrentNetwork()
  console.log('[wifi-scanner.native] getCurrentNetwork promise returned')
  return result.then((network: any) => {
    console.log('[wifi-scanner.native] getCurrentNetwork resolved:', network)
    return network
  }).catch((err: any) => {
    console.log('[wifi-scanner.native] getCurrentNetwork rejected:', err)
    throw err
  })
}

export function getWifiCapabilityStatus(): Promise<WifiCapabilityStatus> {
  console.log('[wifi-scanner.native] getWifiCapabilityStatus called')
  if (Platform.OS !== 'android') {
    console.log('[wifi-scanner.native] getWifiCapabilityStatus: not android')
    return Promise.resolve({
      platform: Platform.OS,
      scan: 'unsupported',
      locationPermission: 'unavailable',
      nearbyWifiPermission: 'unavailable',
      wifiInformationPermission: 'unavailable',
    })
  }
  requireNative()
  const result = WifiScanner.getWifiCapabilityStatus()
  console.log('[wifi-scanner.native] getWifiCapabilityStatus promise returned')
  return result.then((cap: any) => {
    console.log('[wifi-scanner.native] getWifiCapabilityStatus resolved:', cap)
    return cap
  }).catch((err: any) => {
    console.log('[wifi-scanner.native] getWifiCapabilityStatus rejected:', err)
    throw err
  })
}

export function getScanThrottleStatus(): Promise<{
  maxScans: number
  windowMs: number
  scansInWindow: number
  nextScanAllowedAt: number
  cachedResultsAgeMs?: number
}> {
  console.log('[wifi-scanner.native] getScanThrottleStatus called')
  if (Platform.OS !== 'android') {
    console.log('[wifi-scanner.native] getScanThrottleStatus: not android')
    return Promise.resolve({
      maxScans: 0,
      windowMs: 0,
      scansInWindow: 0,
      nextScanAllowedAt: 0,
    })
  }
  requireNative()
  const result = WifiScanner.getScanThrottleStatus()
  console.log('[wifi-scanner.native] getScanThrottleStatus promise returned')
  return result.then((status: any) => {
    console.log('[wifi-scanner.native] getScanThrottleStatus resolved:', status)
    return status
  }).catch((err: any) => {
    console.log('[wifi-scanner.native] getScanThrottleStatus rejected:', err)
    throw err
  })
}

export function connectToNetwork(options: ConnectionOptions): Promise<ConnectionOutcome> {
  console.log('[wifi-scanner.native] connectToNetwork called with:', options)
  if (Platform.OS !== 'android') {
    console.log('[wifi-scanner.native] connectToNetwork: not android')
    return Promise.resolve({ status: 'unsupported', ssid: options.ssid })
  }
  requireNative()
  const result = WifiScanner.connectToNetwork(options)
  console.log('[wifi-scanner.native] connectToNetwork promise returned')
  return result.then((outcome: any) => {
    console.log('[wifi-scanner.native] connectToNetwork resolved:', outcome)
    return outcome
  }).catch((err: any) => {
    console.log('[wifi-scanner.native] connectToNetwork rejected:', err)
    throw err
  })
}
