// Wi-Fi security types (mirrors munim-wifi reference)
export type WifiSecurityType =
  | 'open'
  | 'owe'
  | 'wep'
  | 'wpa2'
  | 'wpa3'
  | 'enterprise'
  | 'passpoint'
  | 'unknown'

// One scanned access point (mirrors munim-wifi WifiNetwork)
export interface WifiNetwork {
  ssid: string
  bssid: string
  rssi?: number
  frequency?: number
  channel?: number
  capabilities?: string
  isSecure?: boolean
  securityType: WifiSecurityType
  timestamp?: number
  bandGhz?: number
  channelWidthMhz?: number
  centerFrequency0?: number
  centerFrequency1?: number
  wifiStandard?: string
  rttResponder?: boolean
  rttNtbResponder?: boolean
  apMldMacAddress?: string
}

// Scan options (mirrors munim-wifi ScanOptions)
export interface ScanOptions {
  maxResults?: number
  timeout?: number
  interval?: number
  allowCached?: boolean
  maxAge?: number
}

// Scan result metadata (mirrors munim-wifi ScanResultInfo)
export interface ScanResultInfo {
  fresh: boolean
  throttled: boolean
  message?: string
}

// Capability status (mirrors munim-wifi WifiCapabilityStatus)
export interface WifiCapabilityStatus {
  platform: string
  scan: 'supported' | 'unsupported' | 'restricted' | 'unknown'
  locationPermission: 'granted' | 'denied' | 'notDetermined' | 'restricted' | 'unavailable'
  nearbyWifiPermission: 'granted' | 'denied' | 'notDetermined' | 'restricted' | 'unavailable'
  wifiInformationPermission: 'granted' | 'denied' | 'notDetermined' | 'restricted' | 'unavailable'
}

// Callback types
export type WifiScanCallback = (networks: WifiNetwork[], info: ScanResultInfo) => void
export type WifiScanErrorCallback = (message: string) => void

// Connection options (mirrors munim-wifi ConnectionOptions)
export interface ConnectionOptions {
  ssid: string
  password?: string
  security?: WifiSecurityType
  bssid?: string
  timeout?: number
  /** ID korelasi untuk instrumentasi debugging (TS <-> native). Opsional, hanya untuk log. */
  traceId?: string
}

// Connection outcome (mirrors munim-wifi ConnectionOutcome)
export interface ConnectionOutcome {
  status: 'connected' | 'configured' | 'presented' | 'released' | 'unsupported' | 'cancelled' | 'failed'
  ssid?: string
  message?: string
}

// Public API interface (mirrors munim-wifi MunimWifi hybrid object)
export interface WifiScanner {
  isWifiEnabled(): Promise<boolean>
  requestWifiPermission(): Promise<boolean>
  scanNetworks(options?: ScanOptions): Promise<WifiNetwork[]>
  startScan(
    options?: ScanOptions,
    onNetworks?: WifiScanCallback,
    onError?: WifiScanErrorCallback
  ): void
  stopScan(): void
  getSSIDs(): Promise<string[]>
  getCurrentNetwork(): Promise<WifiNetwork | null>
  getWifiCapabilityStatus(): Promise<WifiCapabilityStatus>
  getScanThrottleStatus(): Promise<{
    maxScans: number
    windowMs: number
    scansInWindow: number
    nextScanAllowedAt: number
    cachedResultsAgeMs?: number
  }>
  connectToNetwork(options: ConnectionOptions): Promise<ConnectionOutcome>
  cancelConnectToNetwork(): Promise<boolean>
  subscribeNativeLogs(callback: (log: {
    level: string
    message: string
    traceId?: string
    timestamp: number
  }) => void): { remove(): void } | undefined
}

// Re-export native implementations (platform-specific)
export {
  isWifiEnabled,
  requestWifiPermission,
  scanNetworks,
  startScan,
  stopScan,
  getSSIDs,
  getCurrentNetwork,
  getWifiCapabilityStatus,
  getScanThrottleStatus,
  connectToNetwork,
  cancelConnectToNetwork,
  subscribeNativeLogs,
} from './wifi-scanner.native';
