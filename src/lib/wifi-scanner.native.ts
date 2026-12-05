// Native bridge for WifiScanner (Expo Modules API)
// Mirrors munim-wifi's HybridObject pattern but using Expo Modules
import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

import type {
  ConnectionOptions,
  ConnectionOutcome,
  ScanOptions,
  ScanResultInfo,
  WifiCapabilityStatus,
  WifiNetwork,
  WifiScanCallback,
  WifiScanErrorCallback,
} from './wifi-scanner';

interface WifiScannerNativeModule {
  isWifiEnabled(): Promise<boolean>;
  requestWifiPermission(): Promise<boolean>;
  scanNetworks(options: ScanOptions): Promise<WifiNetwork[]>;
  startScan(options: ScanOptions, listenerId: string): Promise<boolean>;
  stopScan(): Promise<void>;
  getSSIDs(): Promise<string[]>;
  getCurrentNetwork(): Promise<WifiNetwork | null>;
  getWifiCapabilityStatus(): Promise<WifiCapabilityStatus>;
  getScanThrottleStatus(): Promise<{
    maxScans: number;
    windowMs: number;
    scansInWindow: number;
    nextScanAllowedAt: number;
  }>;
  connectToNetwork(options: ConnectionOptions): Promise<ConnectionOutcome>;
  cancelConnectToNetwork(): Promise<boolean>;
  addListener<T = unknown>(eventName: string, listener: (data: T) => void): { remove(): void };
  removeListeners(eventName?: string): void;
}

function isWifiNetwork(value: unknown): value is WifiNetwork {
  if (value === null || typeof value !== 'object') return false;
  if (!('ssid' in value) || !('bssid' in value) || !('securityType' in value)) return false;
  return (
    typeof value.ssid === 'string' &&
    typeof value.bssid === 'string' &&
    typeof value.securityType === 'string'
  );
}

function isWifiNetworkArray(value: unknown): value is WifiNetwork[] {
  return Array.isArray(value) && value.every(isWifiNetwork);
}

function isScanResultInfo(value: unknown): value is ScanResultInfo {
  if (value === null || typeof value !== 'object') return false;
  if (!('fresh' in value) || !('throttled' in value)) return false;
  return typeof value.fresh === 'boolean' && typeof value.throttled === 'boolean';
}

function isScanNetworksEventData(
  value: unknown
): value is { networks: WifiNetwork[]; info: ScanResultInfo } {
  if (value === null || typeof value !== 'object') return false;
  if (!('networks' in value) || !('info' in value)) return false;
  return isWifiNetworkArray(value.networks) && isScanResultInfo(value.info);
}

function isScanErrorEventData(value: unknown): value is { message?: string } {
  if (value === null || typeof value !== 'object') return false;
  if (!('message' in value)) return true;
  return typeof value.message === 'string';
}

const WifiScanner = requireOptionalNativeModule<WifiScannerNativeModule>('WifiScanner');

console.log('[wifi-scanner.native] WifiScanner module:', WifiScanner);

function requireNative(): WifiScannerNativeModule {
  if (!WifiScanner) {
    const msg =
      'Native module WifiScanner tidak ditemukan dalam binary Android. Pastikan development build sudah termasuk module native wifi-scanner (build ulang via GitHub Actions android-debug.yml).';
    console.error('[wifi-scanner.native] ' + msg);
    throw new Error(msg);
  }
  return WifiScanner;
}

let scanListeners: Map<string, WifiScanCallback> = new Map();
let errorListeners: Map<string, WifiScanErrorCallback> = new Map();
let scanSubscriptions: Map<string, { remove(): void }> = new Map();
let errorSubscriptions: Map<string, { remove(): void }> = new Map();

export function isWifiEnabled(): Promise<boolean> {
  console.log('[wifi-scanner.native] isWifiEnabled called');
  if (Platform.OS !== 'android') {
    console.log('[wifi-scanner.native] isWifiEnabled: not android, returning false');
    return Promise.resolve(false);
  }
  const native = requireNative();
  return native.isWifiEnabled();
}

export function requestWifiPermission(): Promise<boolean> {
  console.log('[wifi-scanner.native] requestWifiPermission called');
  if (Platform.OS !== 'android') {
    console.log('[wifi-scanner.native] requestWifiPermission: not android, returning false');
    return Promise.resolve(false);
  }
  const native = requireNative();
  return native.requestWifiPermission();
}

export function scanNetworks(options?: ScanOptions): Promise<WifiNetwork[]> {
  console.log('[wifi-scanner.native] scanNetworks called with options:', options);
  if (Platform.OS !== 'android') {
    console.log('[wifi-scanner.native] scanNetworks: not android, returning []');
    return Promise.resolve([]);
  }
  const native = requireNative();
  return native
    .scanNetworks(options ?? {})
    .then((networks) => {
      console.log(
        '[wifi-scanner.native] scanNetworks resolved:',
        networks,
        'count:',
        networks.length
      );
      return networks;
    })
    .catch((err) => {
      console.log('[wifi-scanner.native] scanNetworks rejected:', err);
      throw err;
    });
}

export function startScan(
  options?: ScanOptions,
  onNetworks?: WifiScanCallback,
  onError?: WifiScanErrorCallback
): void {
  console.log('[wifi-scanner.native] startScan called');
  if (Platform.OS !== 'android') {
    console.log('[wifi-scanner.native] startScan: not android, returning');
    return;
  }

  const native = requireNative();

  const listenerId = Math.random().toString(36).slice(2);
  console.log('[wifi-scanner.native] startScan: listenerId=', listenerId);

  if (onNetworks) {
    scanListeners.set(listenerId, onNetworks);
    const subscription = native.addListener('onNetworksFound', (data: unknown) => {
      console.log('[wifi-scanner.native] onNetworksFound event received:', data);
      if (isScanNetworksEventData(data)) {
        onNetworks(data.networks, data.info);
      }
    });
    scanSubscriptions.set(listenerId, subscription);
  }

  if (onError) {
    errorListeners.set(listenerId, onError);
    const errorSubscription = native.addListener('onScanError', (data: unknown) => {
      console.log('[wifi-scanner.native] onScanError event received:', data);
      if (isScanErrorEventData(data)) {
        onError(data.message ?? '');
      }
    });
    errorSubscriptions.set(listenerId, errorSubscription);
  }

  console.log('[wifi-scanner.native] startScan: calling WifiScanner.startScan');
  native.startScan(options ?? {}, listenerId).catch((err: unknown) => {
    console.log('[wifi-scanner.native] startScan rejected:', err);
  });
}

export function stopScan(): void {
  console.log('[wifi-scanner.native] stopScan called');
  if (Platform.OS !== 'android') return;
  const native = requireNative();
  void native.stopScan();
  scanListeners.clear();
  errorListeners.clear();
  scanSubscriptions.forEach((sub) => sub.remove());
  errorSubscriptions.forEach((sub) => sub.remove());
  scanSubscriptions.clear();
  errorSubscriptions.clear();
  console.log('[wifi-scanner.native] stopScan: listeners cleared');
}

export function getSSIDs(): Promise<string[]> {
  console.log('[wifi-scanner.native] getSSIDs called');
  if (Platform.OS !== 'android') {
    console.log('[wifi-scanner.native] getSSIDs: not android, returning []');
    return Promise.resolve([]);
  }
  const native = requireNative();
  return native
    .getSSIDs()
    .then((ssids) => {
      console.log('[wifi-scanner.native] getSSIDs resolved:', ssids);
      return ssids;
    })
    .catch((err: unknown) => {
      console.log('[wifi-scanner.native] getSSIDs rejected:', err);
      throw err;
    });
}

export function getCurrentNetwork(): Promise<WifiNetwork | null> {
  console.log('[wifi-scanner.native] getCurrentNetwork called');
  if (Platform.OS !== 'android') {
    console.log('[wifi-scanner.native] getCurrentNetwork: not android, returning null');
    return Promise.resolve(null);
  }
  const native = requireNative();
  return native
    .getCurrentNetwork()
    .then((network) => {
      console.log('[wifi-scanner.native] getCurrentNetwork resolved:', network);
      return network;
    })
    .catch((err: unknown) => {
      console.log('[wifi-scanner.native] getCurrentNetwork rejected:', err);
      throw err;
    });
}

export function getWifiCapabilityStatus(): Promise<WifiCapabilityStatus> {
  console.log('[wifi-scanner.native] getWifiCapabilityStatus called');
  if (Platform.OS !== 'android') {
    console.log('[wifi-scanner.native] getWifiCapabilityStatus: not android');
    return Promise.resolve({
      platform: Platform.OS,
      scan: 'unsupported',
      locationPermission: 'unavailable',
      nearbyWifiPermission: 'unavailable',
      wifiInformationPermission: 'unavailable',
    });
  }
  const native = requireNative();
  return native
    .getWifiCapabilityStatus()
    .then((cap) => {
      console.log('[wifi-scanner.native] getWifiCapabilityStatus resolved:', cap);
      return cap;
    })
    .catch((err: unknown) => {
      console.log('[wifi-scanner.native] getWifiCapabilityStatus rejected:', err);
      throw err;
    });
}

export function getScanThrottleStatus(): Promise<{
  maxScans: number;
  windowMs: number;
  scansInWindow: number;
  nextScanAllowedAt: number;
  cachedResultsAgeMs?: number;
}> {
  console.log('[wifi-scanner.native] getScanThrottleStatus called');
  if (Platform.OS !== 'android') {
    console.log('[wifi-scanner.native] getScanThrottleStatus: not android');
    return Promise.resolve({
      maxScans: 0,
      windowMs: 0,
      scansInWindow: 0,
      nextScanAllowedAt: 0,
    });
  }
  const native = requireNative();
  return native
    .getScanThrottleStatus()
    .then((status) => {
      console.log('[wifi-scanner.native] getScanThrottleStatus resolved:', status);
      return status;
    })
    .catch((err: unknown) => {
      console.log('[wifi-scanner.native] getScanThrottleStatus rejected:', err);
      throw err;
    });
}

export function connectToNetwork(options: ConnectionOptions): Promise<ConnectionOutcome> {
  const callStart = Date.now();
  const timeoutMs = options.timeout ?? 10000;
  console.log('[wifi-scanner.native] connectToNetwork called:', {
    ssid: options.ssid,
    security: options.security,
    passwordProvided: Boolean(options.password),
    traceId: options.traceId,
    timeoutMs,
  });
  if (Platform.OS !== 'android') {
    console.log('[wifi-scanner.native] connectToNetwork: not android');
    return Promise.resolve({ status: 'unsupported', ssid: options.ssid });
  }
  const native = requireNative();
  const nativePromise = native.connectToNetwork(options);
  let timeoutHandle: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_resolve, reject) => {
    timeoutHandle = setTimeout(() => {
      console.log('[wifi-scanner.native] connectToNetwork timeout:', {
        ssid: options.ssid,
        traceId: options.traceId,
        durationMs: Date.now() - callStart,
        timeoutMs,
      });
      reject(new Error(`CONNECT_TIMEOUT: no result from native within ${timeoutMs}ms`));
      void native.cancelConnectToNetwork().catch((cancelError: unknown) => {
        console.error('[wifi-scanner.native] cancel after connection timeout failed:', cancelError);
      });
    }, timeoutMs);
  });
  return Promise.race([nativePromise, timeoutPromise])
    .then((outcome) => {
      console.log('[wifi-scanner.native] connectToNetwork resolved:', {
        ssid: options.ssid,
        traceId: options.traceId,
        durationMs: Date.now() - callStart,
        outcome,
      });
      return outcome;
    })
    .catch((err: unknown) => {
      console.log('[wifi-scanner.native] connectToNetwork rejected:', {
        ssid: options.ssid,
        traceId: options.traceId,
        durationMs: Date.now() - callStart,
        error: err instanceof Error ? err.message : String(err),
      });
      throw err;
    })
    .finally(() => {
      if (timeoutHandle !== undefined) clearTimeout(timeoutHandle);
    });
}

export function cancelConnectToNetwork(): Promise<boolean> {
  console.log('[wifi-scanner.native] cancelConnectToNetwork called');
  if (Platform.OS !== 'android') {
    console.log('[wifi-scanner.native] cancelConnectToNetwork: not android');
    return Promise.resolve(false);
  }
  const native = requireNative();
  return native
    .cancelConnectToNetwork()
    .then((result) => {
      console.log('[wifi-scanner.native] cancelConnectToNetwork resolved:', result);
      return result;
    })
    .catch((err: unknown) => {
      console.log('[wifi-scanner.native] cancelConnectToNetwork rejected:', err);
      throw err;
    });
}

export function subscribeNativeLogs(
  callback: (log: { level: string; message: string; traceId?: string; timestamp: number }) => void
) {
  if (!WifiScanner) {
    console.log('[wifi-scanner.native] subscribeNativeLogs: WifiScanner tidak tersedia');
    return undefined;
  }
  console.log('[wifi-scanner.native] subscribeNativeLogs: memasang listener onNativeLog');
  return WifiScanner.addListener<{ level: string; message: string; traceId?: string; timestamp: number }>(
    'onNativeLog',
    callback
  );
}
