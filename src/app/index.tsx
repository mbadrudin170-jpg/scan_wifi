import { FlashList } from '@shopify/flash-list';
import * as Clipboard from 'expo-clipboard';
import { hasServicesEnabledAsync } from 'expo-location';
import * as SecureStore from 'expo-secure-store';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  AppStateStatus,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { validasiPanjangSandi } from '@/lib/pembuat-sandi';
import {
  addCandidatePassword,
  addFailedPassword,
  getFailedPasswords,
  getGlobalCandidatePasswords,
  hapusSemuaSandiGlobal,
  passwordKey,
  saveCandidatePasswords,
  saveCandidateSsid,
  tambahSatuSandiGlobal,
} from '@/lib/storage';
import { showToast } from '@/lib/toast';
import type {
  ConnectionOptions,
  ConnectionOutcome,
  WifiNetwork,
} from '@/lib/wifi-scanner';
import {
  cancelConnectToNetwork,
  connectToNetwork,
  getCurrentNetwork,
  getWifiCapabilityStatus,
  isWifiEnabled,
  requestWifiPermission,
  scanNetworks,
} from '@/lib/wifi-scanner';

function isWifiNetwork(value: unknown): value is WifiNetwork {
  return (
    value !== null && typeof value === 'object' && 'ssid' in value && 'bssid' in value
  );
}

/* ===== Debug instrumentation (auto-connect / background) ===== */
let autoConnectInvocationId: string | null = null;

export async function saveWifiPassword(ssid: string, password: string) {
  await SecureStore.setItemAsync(passwordKey(ssid), password);
}

export async function getWifiPassword(ssid: string): Promise<string | null> {
  return await SecureStore.getItemAsync(passwordKey(ssid));
}

export async function removeWifiPassword(ssid: string) {
  await SecureStore.deleteItemAsync(passwordKey(ssid));
}

function debugId(): string {
  return `wc-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function appStateLabel(state: AppStateStatus): string {
  switch (state) {
    case 'active':
      return 'foreground';
    case 'background':
      return 'background';
    case 'inactive':
      return 'inactive';
    case 'extension':
      return 'extension';
    case 'unknown':
      return 'unknown';
    default:
      return state;
  }
}

export default function HomeScreen() {
  const MAX_DEBUG_LOGS = 1000;

  const theme = useTheme();
  const inset = useSafeAreaInsets();
  const styles = useMemo(() => homeScreenStyles(theme, inset), [theme, inset]);
  const [networks, setNetworks] = useState<WifiNetwork[]>([]);
  const [scanning, setScanning] = useState(false);
  const [permissionGranted, setPermissionGranted] = useState<boolean | null>(null);
  const [wifiEnabled, setWifiEnabled] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [capability, setCapability] = useState<{
    scan: string;
    locationPermission: string;
    nearbyWifiPermission: string;
  } | null>(null);
  const [selectedNetwork, setSelectedNetwork] = useState<WifiNetwork | null>(null);
  const [password, setPassword] = useState('');
  const [rememberPassword, setRememberPassword] = useState(true);
  const [candidatePasswords, setCandidatePasswords] = useState<string[]>([]);
  const [newCandidatePassword, setNewCandidatePassword] = useState('');
  const [showAllCandidates, setShowAllCandidates] = useState(false);
  const [candidateOffset, setCandidateOffset] = useState(0);
  const [autoConnecting, setAutoConnecting] = useState(false);
  const [currentTryingIndex, setCurrentTryingIndex] = useState(0);
  const [connecting, setConnecting] = useState(false);
  const [connectResult, setConnectResult] = useState<ConnectionOutcome | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showNewCandidatePassword, setShowNewCandidatePassword] = useState(false);
  const [currentNetwork, setCurrentNetwork] = useState<WifiNetwork | null>(null);
  const [debugLogs, setDebugLogs] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);
  const [autoConnectTimeout, setAutoConnectTimeout] = useState(10000); // default 10 detik
  const [timeoutInput, setTimeoutInput] = useState('10000'); // input teks dari pengguna

  const appStateRef = useRef<AppStateStatus | null>(null);
  const autoConnectRef = useRef<{ invocationId: string; startedAt: number } | null>(null);
  const cancelAutoConnectRef = useRef(false);

  const debugLog = useCallback(
    (tag: string, event: string, extra?: Record<string, unknown>) => {
      const fields = {
        event,
        ts: new Date().toISOString(),
        ...extra,
      };
      const line = `[${tag}] ${JSON.stringify(fields)}`;
      console.log(`[${tag}]`, JSON.stringify(fields));
      setDebugLogs((prev) => [line, ...prev].slice(0, MAX_DEBUG_LOGS));
    },
    []
  );

  const requestPermissions = useCallback(async () => {
    const invocationId = debugId();
    debugLog('HomeScreen', 'call_requested', {
      function: 'requestPermissions',
      invocationId,
    });
    console.log('[HomeScreen] requestPermissions called');
    setError(null);
    const startedAt = Date.now();
    debugLog('HomeScreen', 'started', { function: 'requestPermissions', invocationId });
    try {
      console.log('[HomeScreen] calling requestWifiPermission()');
      debugLog('HomeScreen', 'call_requested', {
        function: 'requestWifiPermission',
        parentInvocationId: invocationId,
      });
      const permStart = Date.now();
      const granted = await requestWifiPermission();
      debugLog('HomeScreen', 'completed', {
        function: 'requestWifiPermission',
        parentInvocationId: invocationId,
        durationMs: Date.now() - permStart,
        result: granted,
      });
      console.log('[HomeScreen] requestWifiPermission result:', granted);

      console.log('[HomeScreen] calling isWifiEnabled()');
      debugLog('HomeScreen', 'call_requested', {
        function: 'isWifiEnabled',
        parentInvocationId: invocationId,
      });
      const enabledStart = Date.now();
      const enabled = await isWifiEnabled();
      debugLog('HomeScreen', 'completed', {
        function: 'isWifiEnabled',
        parentInvocationId: invocationId,
        durationMs: Date.now() - enabledStart,
        result: enabled,
      });
      console.log('[HomeScreen] isWifiEnabled result:', enabled);
      setPermissionGranted(granted);
      setWifiEnabled(enabled);
      debugLog('HomeScreen', 'completed', {
        function: 'requestPermissions',
        invocationId,
        durationMs: Date.now() - startedAt,
        result: { granted, enabled },
      });
    } catch (err) {
      debugLog('HomeScreen', 'failed', {
        function: 'requestPermissions',
        invocationId,
        durationMs: Date.now() - startedAt,
        exception: err instanceof Error ? err.message : String(err),
      });
      console.log('[HomeScreen] requestPermissions error:', err);
      setError(err instanceof Error ? err.message : String(err));
    }
  }, []);

  const loadCapability = useCallback(async () => {
    const invocationId = debugId();
    debugLog('HomeScreen', 'call_requested', {
      function: 'loadCapability',
      invocationId,
    });
    console.log('[HomeScreen] loadCapability called');
    try {
      console.log('[HomeScreen] calling getWifiCapabilityStatus()');
      debugLog('HomeScreen', 'call_requested', {
        function: 'getWifiCapabilityStatus',
        parentInvocationId: invocationId,
      });
      const capStart = Date.now();
      const cap = await getWifiCapabilityStatus();
      debugLog('HomeScreen', 'completed', {
        function: 'getWifiCapabilityStatus',
        parentInvocationId: invocationId,
        durationMs: Date.now() - capStart,
        result: cap,
      });
      console.log('[HomeScreen] getWifiCapabilityStatus result:', cap);
      setCapability({
        scan: cap.scan,
        locationPermission: cap.locationPermission,
        nearbyWifiPermission: cap.nearbyWifiPermission,
      });
      debugLog('HomeScreen', 'completed', {
        function: 'loadCapability',
        invocationId,
        durationMs: Date.now() - capStart,
        result: {
          scan: cap.scan,
          locationPermission: cap.locationPermission,
          nearbyWifiPermission: cap.nearbyWifiPermission,
        },
      });
    } catch {
      debugLog('HomeScreen', 'failed', {
        function: 'loadCapability',
        invocationId,
        reason: 'getWifiCapabilityStatus threw (informational only)',
      });
      console.log('[HomeScreen] loadCapability error (informational only)');
    }
  }, []);

  const loadCurrentNetwork = useCallback(async () => {
    const invocationId = debugId();
    debugLog('HomeScreen', 'call_requested', {
      function: 'loadCurrentNetwork',
      invocationId,
    });
    console.log('[HomeScreen] loadCurrentNetwork called');
    try {
      console.log('[HomeScreen] calling getCurrentNetwork()');
      debugLog('HomeScreen', 'call_requested', {
        function: 'getCurrentNetwork',
        parentInvocationId: invocationId,
      });
      const start = Date.now();
      const rawNetwork: unknown = await getCurrentNetwork();
      const network = isWifiNetwork(rawNetwork) ? rawNetwork : null;
      debugLog('HomeScreen', 'completed', {
        function: 'getCurrentNetwork',
        parentInvocationId: invocationId,
        durationMs: Date.now() - start,
        result: network,
      });
      console.log('[HomeScreen] getCurrentNetwork result:', network);
      setCurrentNetwork(network);
      debugLog('HomeScreen', 'completed', {
        function: 'loadCurrentNetwork',
        invocationId,
        durationMs: Date.now() - start,
        result: network,
      });
    } catch {
      debugLog('HomeScreen', 'failed', {
        function: 'loadCurrentNetwork',
        invocationId,
        reason: 'getCurrentNetwork threw (informational only)',
      });
      console.log('[HomeScreen] loadCurrentNetwork error (informational only)');
    }
  }, []);

  const handleScan = useCallback(async () => {
    const invocationId = debugId();
    debugLog('HomeScreen', 'call_requested', { function: 'handleScan', invocationId });
    console.log('[HomeScreen] handleScan called');
    setError(null);
    setScanning(true);
    const startedAt = Date.now();
    try {
      const servicesEnabled = await hasServicesEnabledAsync();
      if (!servicesEnabled) {
        showToast(
          'error',
          'Lokasi tidak aktif',
          'Aktifkan GPS/lokasi di pengaturan perangkat'
        );
        setScanning(false);
        return;
      }
      console.log('[HomeScreen] calling scanNetworks()');
      debugLog('HomeScreen', 'call_requested', {
        function: 'scanNetworks',
        parentInvocationId: invocationId,
        options: { allowCached: false, maxAge: 0 },
      });
      const scanStart = Date.now();
      const result = await scanNetworks({ allowCached: false, maxAge: 0 });
      debugLog('HomeScreen', 'completed', {
        function: 'scanNetworks',
        parentInvocationId: invocationId,
        durationMs: Date.now() - scanStart,
        resultCount: result.length,
      });
      console.log('[HomeScreen] scanNetworks result:', result, 'count:', result.length);
      setNetworks(result);
      setDaftarWifi(result);
      debugLog('HomeScreen', 'completed', {
        function: 'handleScan',
        invocationId,
        durationMs: Date.now() - startedAt,
        resultCount: result.length,
      });
    } catch (err) {
      debugLog('HomeScreen', 'failed', {
        function: 'handleScan',
        invocationId,
        durationMs: Date.now() - startedAt,
        exception: err instanceof Error ? err.message : String(err),
      });
      console.log('[HomeScreen] handleScan error:', err);
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      console.log('[HomeScreen] handleScan finally: setting scanning=false');
      setScanning(false);
      debugLog('HomeScreen', 'completed', {
        function: 'handleScan',
        invocationId,
        status: 'finally_scanning_false',
        durationMs: Date.now() - startedAt,
      });
    }
  }, []);

  const tryConnectWithPasswords = useCallback(
    async (passwords: string[]) => {
      const invocationId = debugId();
      autoConnectInvocationId = invocationId;
      autoConnectRef.current = { invocationId, startedAt: Date.now() };
      cancelAutoConnectRef.current = false;
      debugLog('HomeScreen', 'call_requested', {
        function: 'tryConnectWithPasswords',
        invocationId,
        passwordCount: passwords.length,
        selectedNetworkSsid: selectedNetwork?.ssid ?? null,
        appState:
          appStateRef.current === null ? 'unknown' : appStateLabel(appStateRef.current),
      });
      console.log(
        '[HomeScreen] tryConnectWithPasswords called, count=',
        passwords.length
      );
      if (!selectedNetwork) {
        debugLog('HomeScreen', 'skipped', {
          function: 'tryConnectWithPasswords',
          invocationId,
          reason: 'no selectedNetwork',
          appState:
            appStateRef.current === null ? 'unknown' : appStateLabel(appStateRef.current),
        });
        console.log(
          '[HomeScreen] tryConnectWithPasswords: no selectedNetwork, returning'
        );
        if (autoConnectRef.current?.invocationId === invocationId) {
          autoConnectInvocationId = null;
          autoConnectRef.current = null;
        }
        return;
      }
      try {
        await saveCandidateSsid(selectedNetwork.ssid);
      } catch (ssidErr) {
        console.warn('[HomeScreen] saveCandidateSsid failed:', ssidErr);
      }
      if (passwords.length === 0) {
        console.log('[HomeScreen] tryConnectWithPasswords: no passwords to try');
        setError('Tidak ada sandi yang dicoba');
        setConnecting(false);
        setAutoConnecting(false);
        debugLog('HomeScreen', 'completed', {
          function: 'tryConnectWithPasswords',
          invocationId,
          status: 'no_passwords',
          errorSet: 'Tidak ada sandi yang dicoba',
        });
        if (autoConnectRef.current?.invocationId === invocationId) {
          autoConnectInvocationId = null;
          autoConnectRef.current = null;
        }
        return;
      }

      const stateBefore = { autoConnecting, connecting, currentTryingIndex };
      setAutoConnecting(true);
      setCurrentTryingIndex(0);
      debugLog('HomeScreen', 'started', {
        function: 'tryConnectWithPasswords',
        invocationId,
        stateBefore,
        stateAfter: { autoConnecting: true, connecting, currentTryingIndex: 0 },
      });

      // autoConnectTimeout membatasi setiap percobaan koneksi, bukan seluruh daftar kandidat.
      let failedPasswords: string[] = [];
      try {
        failedPasswords = await getFailedPasswords(selectedNetwork.bssid);
      } catch (err) {
        debugLog('HomeScreen', 'failed', {
          function: 'getFailedPasswords',
          parentInvocationId: invocationId,
          reason: err instanceof Error ? err.message : String(err),
          fallback: 'continue_without_failed_password_cache',
        });
        console.warn(
          '[HomeScreen] getFailedPasswords failed; continuing without cache:',
          err
        );
      }
      const failedSet = new Set(failedPasswords);
      if (
        Boolean(cancelAutoConnectRef.current) ||
        autoConnectRef.current?.invocationId !== invocationId
      ) {
        setAutoConnecting(false);
        setConnecting(false);
        if (autoConnectRef.current?.invocationId === invocationId) {
          autoConnectInvocationId = null;
          autoConnectRef.current = null;
        }
        return;
      }
      let lastResult: ConnectionOutcome | null = null;
      for (let i = 0; i < passwords.length; i++) {
        if (
          cancelAutoConnectRef.current ||
          autoConnectRef.current?.invocationId !== invocationId
        ) {
          console.log(
            '[HomeScreen] tryConnectWithPasswords cancelled before iteration',
            i
          );
          debugLog('HomeScreen', 'cancelled', {
            function: 'tryConnectWithPasswords',
            invocationId,
            cancelledAtIteration: i,
            reason:
              autoConnectRef.current?.invocationId !== invocationId
                ? 'superseded_by_new_auto_connect'
                : 'cancel_requested',
          });
          setAutoConnecting(false);
          setConnecting(false);
          if (autoConnectRef.current?.invocationId === invocationId) {
            autoConnectInvocationId = null;
            autoConnectRef.current = null;
          }
          return;
        }
        const pwd = passwords[i];
        if (failedSet.has(pwd)) {
          console.log('[HomeScreen] skipping already-failed password index=', i);
          continue;
        }
        const iterStart = Date.now();
        const connectInvocationId = debugId();
        console.log('[HomeScreen] trying password index=', i, 'password= <redacted>');
        debugLog('HomeScreen', 'iteration_started', {
          function: 'tryConnectWithPasswords',
          invocationId,
          iteration: i,
          passwordIndex: i,
          passwordProvided: Boolean(pwd || undefined),
          connectInvocationId,
          appState:
            appStateRef.current === null ? 'unknown' : appStateLabel(appStateRef.current),
          stateBeforeIteration: { autoConnecting, connecting, currentTryingIndex },
        });
        setCurrentTryingIndex(i);
        setPassword(pwd);

        const options: ConnectionOptions = {
          ssid: selectedNetwork.ssid,
          password: pwd || undefined,
          security: selectedNetwork.securityType,
          bssid: selectedNetwork.bssid,
          traceId: connectInvocationId,
          timeout: autoConnectTimeout,
        };
        console.log('[HomeScreen] calling connectToNetwork() with password index=', i);
        debugLog('HomeScreen', 'call_requested', {
          function: 'connectToNetwork',
          parentInvocationId: invocationId,
          invocationId: connectInvocationId,
          iteration: i,
          ssid: selectedNetwork.ssid,
          security: selectedNetwork.securityType,
          bssid: selectedNetwork.bssid,
          passwordProvided: Boolean(options.password),
          appState:
            appStateRef.current === null ? 'unknown' : appStateLabel(appStateRef.current),
        });
        try {
          const connectStart = Date.now();
          const result: ConnectionOutcome = await connectToNetwork(options);
          const connectDuration = Date.now() - connectStart;
          console.log('[HomeScreen] connectToNetwork result for index', i, ':', result);
          debugLog('HomeScreen', 'completed', {
            function: 'connectToNetwork',
            parentInvocationId: invocationId,
            invocationId: connectInvocationId,
            iteration: i,
            durationMs: connectDuration,
            result,
            appState:
              appStateRef.current === null
                ? 'unknown'
                : appStateLabel(appStateRef.current),
          });
          setConnectResult(result);
          lastResult = result;

          if (result.status === 'connected') {
            console.log('[HomeScreen] connection succeeded with password index=', i);
            debugLog('HomeScreen', 'completed', {
              function: 'tryConnectWithPasswords',
              invocationId,
              status: 'connected',
              successIteration: i,
              totalDurationMs:
                Date.now() - (autoConnectRef.current?.startedAt ?? Date.now()),
              lastResult,
            });
            await saveWifiPassword(selectedNetwork.ssid, pwd);
            await saveCandidatePasswords(selectedNetwork.ssid, passwords);
            setRememberPassword(true);
            setAutoConnecting(false);
            setConnecting(false);
            debugLog('HomeScreen', 'completed', {
              function: 'tryConnectWithPasswords',
              invocationId,
              status: 'connected_saved',
              successIteration: i,
            });
            if (autoConnectRef.current?.invocationId === invocationId) {
              autoConnectInvocationId = null;
              autoConnectRef.current = null;
            }
            return;
          } else if (result.status === 'cancelled') {
            debugLog('HomeScreen', 'cancelled', {
              function: 'tryConnectWithPasswords',
              invocationId,
              iteration: i,
              reason: 'native_connection_cancelled',
            });
            setAutoConnecting(false);
            setConnecting(false);
            if (autoConnectRef.current?.invocationId === invocationId) {
              autoConnectInvocationId = null;
              autoConnectRef.current = null;
            }
            return;
          } else if (result.status === 'failed') {
            console.log(
              '[HomeScreen] connection failed with password index=',
              i,
              ', trying next'
            );
            await addFailedPassword(selectedNetwork.bssid, pwd);
            failedSet.add(pwd);
            debugLog('HomeScreen', 'iteration_completed', {
              function: 'tryConnectWithPasswords',
              invocationId,
              iteration: i,
              status: 'failed',
              durationMs: Date.now() - iterStart,
              result,
              appState:
                appStateRef.current === null
                  ? 'unknown'
                  : appStateLabel(appStateRef.current),
            });
            const allRemainingFailed = passwords
              .slice(i + 1)
              .every((p) => failedSet.has(p));
            if (allRemainingFailed) {
              console.log('[HomeScreen] all passwords exhausted');
              setError('Semua sandi gagal mencoba terhubung');
              setAutoConnecting(false);
              setConnecting(false);
              debugLog('HomeScreen', 'completed', {
                function: 'tryConnectWithPasswords',
                invocationId,
                status: 'all_passwords_exhausted',
                durationMs: Date.now() - (autoConnectRef.current.startedAt ?? Date.now()),
                lastResult,
              });
              if (autoConnectRef.current.invocationId === invocationId) {
                autoConnectInvocationId = null;
                autoConnectRef.current = null;
              }
            }
          } else {
            console.log(
              '[HomeScreen] unexpected status:',
              result.status,
              ', treating as failure'
            );
            debugLog('HomeScreen', 'iteration_completed', {
              function: 'tryConnectWithPasswords',
              invocationId,
              iteration: i,
              status: 'unexpected_status_treated_as_failure',
              resultStatus: result.status,
              durationMs: Date.now() - iterStart,
              result,
              appState:
                appStateRef.current === null
                  ? 'unknown'
                  : appStateLabel(appStateRef.current),
            });
            const allRemainingFailed = passwords
              .slice(i + 1)
              .every((p) => failedSet.has(p));
            if (allRemainingFailed) {
              setError('Semua sandi gagal mencoba terhubung');
              setAutoConnecting(false);
              setConnecting(false);
              debugLog('HomeScreen', 'completed', {
                function: 'tryConnectWithPasswords',
                invocationId,
                status: 'all_passwords_exhausted_unexpected_status',
                durationMs:
                  Date.now() - (autoConnectRef.current?.startedAt ?? Date.now()),
                lastResult,
              });
              if (autoConnectRef.current?.invocationId === invocationId) {
                autoConnectInvocationId = null;
                autoConnectRef.current = null;
              }
            }
          }
        } catch (err) {
          const errorMessage = err instanceof Error ? err.message : String(err);
          const wasCancelled =
            cancelAutoConnectRef.current ||
            autoConnectRef.current?.invocationId !== invocationId ||
            /cancel(?:led|ed)|CONNECT_CANCELLED/i.test(errorMessage);
          if (wasCancelled) {
            debugLog('HomeScreen', 'cancelled', {
              function: 'connectToNetwork',
              parentInvocationId: invocationId,
              invocationId: connectInvocationId,
              iteration: i,
              reason: errorMessage,
            });
            setAutoConnecting(false);
            setConnecting(false);
            if (autoConnectRef.current?.invocationId === invocationId) {
              autoConnectInvocationId = null;
              autoConnectRef.current = null;
            }
            return;
          }
          debugLog('HomeScreen', 'failed', {
            function: 'connectToNetwork',
            parentInvocationId: invocationId,
            invocationId: connectInvocationId,
            iteration: i,
            durationMs: Date.now() - iterStart,
            exception: err instanceof Error ? err.message : String(err),
            appState:
              appStateRef.current === null
                ? 'unknown'
                : appStateLabel(appStateRef.current),
          });
          console.log('[HomeScreen] connectToNetwork threw error for index', i, ':', err);
          try {
            await addFailedPassword(selectedNetwork.bssid, pwd);
          } catch (addErr) {
            console.warn('[HomeScreen] addFailedPassword failed:', addErr);
          }
          failedSet.add(pwd);
          const allRemainingFailed = passwords
            .slice(i + 1)
            .every((p) => failedSet.has(p));
          if (allRemainingFailed) {
            console.log('[HomeScreen] all passwords exhausted after errors');
            setError(
              err instanceof Error ? err.message : 'Semua sandi gagal mencoba terhubung'
            );
            setAutoConnecting(false);
            setConnecting(false);
            debugLog('HomeScreen', 'failed', {
              function: 'tryConnectWithPasswords',
              invocationId,
              status: 'all_passwords_exhausted_after_errors',
              durationMs: Date.now() - (autoConnectRef.current?.startedAt ?? Date.now()),
              exception: err instanceof Error ? err.message : String(err),
            });
            if (autoConnectRef.current?.invocationId === invocationId) {
              autoConnectInvocationId = null;
              autoConnectRef.current = null;
            }
          }
        }
      }
      debugLog('HomeScreen', 'completed', {
        function: 'tryConnectWithPasswords',
        invocationId,
        status: 'loop_ended_without_terminal_status',
        lastResult,
        durationMs: Date.now() - (autoConnectRef.current?.startedAt ?? Date.now()),
        appState:
          appStateRef.current === null ? 'unknown' : appStateLabel(appStateRef.current),
      });
      setAutoConnecting(false);
      setConnecting(false);
      if (autoConnectRef.current?.invocationId === invocationId) {
        autoConnectInvocationId = null;
        autoConnectRef.current = null;
      }
    },
    [
      selectedNetwork,
      autoConnectTimeout,
      autoConnecting,
      connecting,
      currentTryingIndex,
      debugLog,
    ]
  );

  const handleConnectManual = useCallback(async () => {
    const invocationId = debugId();
    debugLog('HomeScreen', 'call_requested', {
      function: 'handleConnectManual',
      invocationId,
      selectedNetworkSsid: selectedNetwork?.ssid ?? null,
    });
    console.log('[HomeScreen] handleConnectManual called');
    if (!selectedNetwork) {
      debugLog('HomeScreen', 'skipped', {
        function: 'handleConnectManual',
        invocationId,
        reason: 'no selectedNetwork',
      });
      console.log('[HomeScreen] handleConnectManual: no selectedNetwork, returning');
      return;
    }
    try {
      await saveCandidateSsid(selectedNetwork.ssid);
    } catch (ssidErr) {
      console.warn('[HomeScreen] saveCandidateSsid failed:', ssidErr);
    }
    if (!password.trim()) {
      debugLog('HomeScreen', 'skipped', {
        function: 'handleConnectManual',
        invocationId,
        reason: 'password empty',
      });
      console.log('[HomeScreen] handleConnectManual: password empty');
      setError('Masukkan sandi terlebih dahulu');
      return;
    }
    setError(null);
    setConnecting(true);
    setConnectResult(null);
    setAutoConnecting(false);
    const startedAt = Date.now();
    debugLog('HomeScreen', 'started', {
      function: 'handleConnectManual',
      invocationId,
      stateBefore: { connecting: false, autoConnecting: false },
      stateAfter: { connecting: true, autoConnecting: false },
      appState:
        appStateRef.current === null ? 'unknown' : appStateLabel(appStateRef.current),
    });
    try {
      const options: ConnectionOptions = {
        ssid: selectedNetwork.ssid,
        password: password || undefined,
        security: selectedNetwork.securityType,
        bssid: selectedNetwork.bssid,
        traceId: invocationId,
        timeout: 10000,
      };
      console.log('[HomeScreen] handleConnectManual options:', {
        ssid: options.ssid,
        security: options.security,
        bssid: options.bssid,
        passwordProvided: Boolean(options.password),
      });
      console.log('[HomeScreen] calling connectToNetwork()');
      debugLog('HomeScreen', 'call_requested', {
        function: 'connectToNetwork',
        parentInvocationId: invocationId,
        invocationId,
        ssid: selectedNetwork.ssid,
        security: selectedNetwork.securityType,
        bssid: selectedNetwork.bssid,
        passwordProvided: Boolean(options.password),
        appState:
          appStateRef.current === null ? 'unknown' : appStateLabel(appStateRef.current),
      });
      const connectStart = Date.now();
      const result: ConnectionOutcome = await connectToNetwork(options);
      debugLog('HomeScreen', 'completed', {
        function: 'connectToNetwork',
        parentInvocationId: invocationId,
        invocationId,
        durationMs: Date.now() - connectStart,
        result,
        appState:
          appStateRef.current === null ? 'unknown' : appStateLabel(appStateRef.current),
      });
      console.log('[HomeScreen] handleConnectManual result:', result);
      setConnectResult(result);
      if (rememberPassword && selectedNetwork.ssid && result.status !== 'failed') {
        console.log(
          '[HomeScreen] handleConnectManual saving password for',
          selectedNetwork.ssid
        );
        await saveWifiPassword(selectedNetwork.ssid, password);
        await addCandidatePassword(selectedNetwork.ssid, password);
      }
      if (selectedNetwork.ssid && result.status === 'failed') {
        await addFailedPassword(selectedNetwork.bssid, password);
      }
      if (!rememberPassword && selectedNetwork.ssid && result.status === 'failed') {
        await removeWifiPassword(selectedNetwork.ssid);
      }
      debugLog('HomeScreen', 'completed', {
        function: 'handleConnectManual',
        invocationId,
        durationMs: Date.now() - startedAt,
        result,
        appState:
          appStateRef.current === null ? 'unknown' : appStateLabel(appStateRef.current),
      });
    } catch (err) {
      debugLog('HomeScreen', 'failed', {
        function: 'handleConnectManual',
        invocationId,
        durationMs: Date.now() - startedAt,
        exception: err instanceof Error ? err.message : String(err),
        appState:
          appStateRef.current === null ? 'unknown' : appStateLabel(appStateRef.current),
      });
      console.log('[HomeScreen] handleConnectManual error:', err);
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      console.log('[HomeScreen] handleConnectManual finally: setting connecting=false');
      setConnecting(false);
      debugLog('HomeScreen', 'completed', {
        function: 'handleConnectManual',
        invocationId,
        status: 'finally_connecting_false',
        appState:
          appStateRef.current === null ? 'unknown' : appStateLabel(appStateRef.current),
      });
    }
  }, [selectedNetwork, password, rememberPassword]);

  const handleConnectAuto = useCallback(async () => {
    const invocationId = debugId();
    debugLog('HomeScreen', 'call_requested', {
      function: 'handleConnectAuto',
      invocationId,
      selectedNetworkSsid: selectedNetwork?.ssid ?? null,
      appState:
        appStateRef.current === null ? 'unknown' : appStateLabel(appStateRef.current),
    });
    console.log('[HomeScreen] handleConnectAuto called');
    if (!selectedNetwork) {
      debugLog('HomeScreen', 'skipped', {
        function: 'handleConnectAuto',
        invocationId,
        reason: 'no selectedNetwork',
      });
      console.log('[HomeScreen] handleConnectAuto: no selectedNetwork, returning');
      return;
    }
    const passwords = await getGlobalCandidatePasswords();
    console.log(
      '[HomeScreen] handleConnectAuto candidate password count:',
      passwords.length
    );
    debugLog('HomeScreen', 'completed', {
      function: 'getGlobalCandidatePasswords',
      parentInvocationId: invocationId,
      ssid: selectedNetwork.ssid,
      passwordCount: passwords.length,
      appState:
        appStateRef.current === null ? 'unknown' : appStateLabel(appStateRef.current),
    });
    if (passwords.length === 0) {
      console.log('[HomeScreen] handleConnectAuto: no candidate passwords');
      setError('Tidak ada sandi dalam daftar otomatis');
      debugLog('HomeScreen', 'completed', {
        function: 'handleConnectAuto',
        invocationId,
        status: 'no_candidate_passwords',
        errorSet: 'Tidak ada sandi dalam daftar otomatis',
        appState:
          appStateRef.current === null ? 'unknown' : appStateLabel(appStateRef.current),
      });
      return;
    }
    debugLog('HomeScreen', 'started', {
      function: 'handleConnectAuto',
      invocationId,
      passwordCount: passwords.length,
      stateBefore: { autoConnecting },
      stateAfter: { autoConnecting: true },
      appState:
        appStateRef.current === null ? 'unknown' : appStateLabel(appStateRef.current),
    });
    await tryConnectWithPasswords(passwords);
    debugLog('HomeScreen', 'completed', {
      function: 'handleConnectAuto',
      invocationId,
      status: 'delegated_to_tryConnectWithPasswords',
      passwordCount: passwords.length,
      appState:
        appStateRef.current === null ? 'unknown' : appStateLabel(appStateRef.current),
    });
  }, [selectedNetwork, tryConnectWithPasswords, autoConnecting, debugLog]);

  const cancelAutoConnect = useCallback(async () => {
    const invocationId = debugId();
    const previousInvocationId = autoConnectRef.current?.invocationId ?? null;
    debugLog('HomeScreen', 'call_requested', {
      function: 'cancelAutoConnect',
      invocationId,
      previousInvocationId,
    });
    console.log('[HomeScreen] cancelAutoConnect called');
    cancelAutoConnectRef.current = true;
    setAutoConnecting(false);
    setConnecting(false);
    try {
      await cancelConnectToNetwork();
      debugLog('HomeScreen', 'completed', {
        function: 'cancelAutoConnect',
        invocationId,
        status: 'native_cancelled',
      });
    } catch (err) {
      debugLog('HomeScreen', 'failed', {
        function: 'cancelAutoConnect',
        invocationId,
        exception: err instanceof Error ? err.message : String(err),
      });
    }
    if (autoConnectRef.current?.invocationId === previousInvocationId) {
      autoConnectInvocationId = null;
      autoConnectRef.current = null;
    }
  }, []);

  const closeConnect = useCallback(() => {
    const invocationId = debugId();
    debugLog('HomeScreen', 'call_requested', {
      function: 'closeConnect',
      invocationId,
      selectedNetworkSsid: selectedNetwork?.ssid ?? null,
      autoConnecting,
      connecting,
      appState:
        appStateRef.current === null ? 'unknown' : appStateLabel(appStateRef.current),
    });
    console.log('[HomeScreen] closeConnect called');
    cancelAutoConnectRef.current = true;
    setSelectedNetwork(null);
    setPassword('');
    setCandidatePasswords([]);
    setNewCandidatePassword('');
    setAutoConnecting(false);
    setCurrentTryingIndex(0);
    setConnectResult(null);
    if (
      autoConnectInvocationId === invocationId ||
      autoConnectRef.current?.invocationId === invocationId
    ) {
      autoConnectInvocationId = null;
      autoConnectRef.current = null;
    }
    debugLog('HomeScreen', 'completed', { function: 'closeConnect', invocationId });
  }, []);

  const addCandidate = useCallback(async () => {
    console.log('[HomeScreen] addCandidate called, password= <redacted>');
    debugLog('HomeScreen', 'call_requested', {
      function: 'addCandidate',
      newCandidatePasswordProvided: Boolean(newCandidatePassword.trim()),
    });
    if (!newCandidatePassword.trim()) {
      return;
    }
    const validasi = validasiPanjangSandi(newCandidatePassword);
    if (!validasi) {
      showToast('error', 'Sandi terlalu pendek', 'Minimal 8 karakter');
      return;
    }
    const existing = await getGlobalCandidatePasswords();
    if (existing.includes(newCandidatePassword)) {
      console.log('[HomeScreen] addCandidate: password already exists, skipping');
      setError('Sandi sudah ada dalam daftar');
      setNewCandidatePassword('');
      return;
    }

    await tambahSatuSandiGlobal(newCandidatePassword);
    const updated = await getGlobalCandidatePasswords();
    setCandidatePasswords(updated);
    setNewCandidatePassword('');
    console.log('[HomeScreen] addCandidate done, count=', updated.length);
    debugLog('HomeScreen', 'completed', {
      function: 'addCandidate',
      candidateCount: updated.length,
    });
  }, [newCandidatePassword]);

  const removeCandidate = useCallback(async (pwd: string) => {
    console.log('[HomeScreen] removeCandidate called, password= <redacted>');
    debugLog('HomeScreen', 'call_requested', {
      function: 'removeCandidate',
    });
    await hapusSemuaSandiGlobal(pwd);
    const updated = await getGlobalCandidatePasswords();
    setCandidatePasswords(updated);
    console.log('[HomeScreen] removeCandidate done, count=', updated.length);
    debugLog('HomeScreen', 'completed', {
      function: 'removeCandidate',
      candidateCount: updated.length,
    });
  }, []);

  useEffect(() => {
    let cancelled = false;

    const initialize = async () => {
      console.log('[HomeScreen] useEffect: running initial setup');
      await requestPermissions();
      if (cancelled) return;

      await Promise.all([loadCapability(), loadCurrentNetwork()]);
    };

    void initialize();
    return () => {
      cancelled = true;
    };
  }, [requestPermissions, loadCapability, loadCurrentNetwork]);

  useEffect(() => {
    const subscription = AppState.addEventListener(
      'change',
      (nextAppState: AppStateStatus) => {
        const prev = appStateRef.current;
        const prevLabel = prev === null ? 'unknown' : appStateLabel(prev);
        const nextLabel = appStateLabel(nextAppState);
        appStateRef.current = nextAppState;
        debugLog('HomeScreen', 'appStateChange', {
          previous: prevLabel,
          current: nextLabel,
          autoConnecting,
          connecting,
          currentTryingIndex,
          candidatePasswordsCount: candidatePasswords.length,
          selectedNetworkSsid: selectedNetwork?.ssid ?? null,
          autoConnectInvocationId: autoConnectRef.current?.invocationId ?? null,
        });
        console.log(
          '[HomeScreen] AppState changed:',
          prevLabel,
          '->',
          nextLabel,
          '| autoConnecting=',
          autoConnecting,
          '| connecting=',
          connecting,
          '| currentTryingIndex=',
          currentTryingIndex
        );
      }
    );
    return () => {
      subscription.remove();
    };
  }, [
    autoConnecting,
    connecting,
    currentTryingIndex,
    candidatePasswords.length,
    selectedNetwork?.ssid,
  ]);

  if (Platform.OS !== 'android') {
    console.log('[HomeScreen] not android, returning android-only message');
    return (
      <ThemedView style={styles.nonAndroidContainer}>
        <ThemedText type="title" style={styles.nonAndroidTitle}>
          Scan WiFi
        </ThemedText>
        <ThemedText type="small" style={styles.nonAndroidSubtitle}>
          Pemindaian WiFi sekitar hanya tersedia di Android.
        </ThemedText>
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.container}>
      <KeyboardAvoidingView behavior="padding" style={styles.keyboardAvoiding}>
        <ScrollView
          style={styles.scrollContainer}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <ThemedText type="title" style={styles.title}>
            Scan WiFi Sekitar
          </ThemedText>

          {capability && (
            <ThemedView style={styles.capabilityBox}>
              <ThemedText type="small" style={styles.sectionLabel}>
                Status Pemindaian
              </ThemedText>
              <ThemedText type="smallBold">Scan: {capability.scan}</ThemedText>
              <ThemedText type="smallBold">
                Lokasi: {capability.locationPermission}
              </ThemedText>
              <ThemedText type="smallBold">
                WiFi Dekat: {capability.nearbyWifiPermission}
              </ThemedText>
            </ThemedView>
          )}

          <TouchableOpacity
            style={styles.primaryButton}
            onPress={permissionGranted && wifiEnabled ? handleScan : requestPermissions}
            disabled={
              scanning ||
              connecting ||
              autoConnecting ||
              !(permissionGranted && wifiEnabled)
            }
          >
            <ThemedText type="smallBold" style={styles.primaryButtonText}>
              {!permissionGranted || !wifiEnabled
                ? 'Izinkan Akses WiFi'
                : scanning
                  ? 'Memindai...'
                  : 'Mulai Pemindaian'}
            </ThemedText>
          </TouchableOpacity>

          {error ? (
            <ThemedView style={styles.errorBox}>
              <ThemedText type="smallBold" style={styles.errorText}>
                {error}
              </ThemedText>
            </ThemedView>
          ) : null}

          {scanning && (
            <View style={styles.scanningIndicator}>
              <ActivityIndicator size="small" color={theme.text} />
            </View>
          )}

          {networks.length === 0 &&
          !scanning &&
          !error &&
          permissionGranted &&
          wifiEnabled ? (
            <ThemedText type="small" style={styles.emptyText}>
              Tekan "Mulai Pemindaian" untuk mencari jaringan WiFi di sekitar.
            </ThemedText>
          ) : null}

          {networks.length > 0 && (
            <ThemedText type="smallBold" style={styles.foundText}>
              Ditemukan {networks.length} jaringan
            </ThemedText>
          )}

          <FlashList
            data={networks}
            keyExtractor={(item) => item.bssid || item.ssid}
            scrollEnabled={false}
            renderItem={({ item }) => (
              <TouchableOpacity
                onPress={async () => {
                  console.log('[HomeScreen] network tapped:', item.ssid);
                  setSelectedNetwork(item);
                  setConnectResult(null);
                  setAutoConnecting(false);
                  setCurrentTryingIndex(0);
                  try {
                    const saved = await getGlobalCandidatePasswords();
                    setCandidatePasswords(saved);
                    if (saved.length > 0) {
                      console.log(
                        '[HomeScreen] loaded',
                        saved.length,
                        'global candidate passwords'
                      );
                      setPassword(saved[0]);
                    } else {
                      setPassword('');
                    }
                  } catch {
                    setCandidatePasswords([]);
                    setPassword('');
                  }
                }}
                style={[
                  styles.networkItem,
                  currentNetwork?.bssid === item.bssid && {
                    borderColor: '#1e7a34',
                    borderWidth: 2,
                  },
                ]}
              >
                <ThemedView>
                  <ThemedText type="smallBold" style={styles.networkSsid}>
                    {item.ssid || '(tidak diketahui)'}
                  </ThemedText>
                  <ThemedText type="small" style={styles.networkBssid}>
                    BSSID: {item.bssid}
                  </ThemedText>
                </ThemedView>
                <ThemedView>
                  <ThemedText type="smallBold">
                    {item.rssi !== undefined ? `${item.rssi} dBm` : '—'}
                  </ThemedText>
                  <ThemedText type="small" style={styles.networkFrequency}>
                    {item.frequency !== undefined ? `${item.frequency} MHz` : '—'}
                    {item.channel !== undefined ? ` (ch ${item.channel})` : ''}
                  </ThemedText>
                  <ThemedText type="small" style={styles.networkSecurity}>
                    {item.securityType}
                  </ThemedText>
                </ThemedView>
              </TouchableOpacity>
            )}
          />

          {selectedNetwork && (
            <ThemedView style={styles.connectCard}>
              <ThemedText type="smallBold" style={styles.connectCardTitle}>
                Sambungkan ke {selectedNetwork.ssid}
              </ThemedText>

              {selectedNetwork.securityType !== 'open' && (
                <>
                  <TextInput
                    placeholder="Masukkan sandi untuk manual"
                    secureTextEntry={!showPassword}
                    value={password}
                    onChangeText={setPassword}
                    style={styles.passwordInput}
                  />
                  <TouchableOpacity
                    style={styles.passwordToggle}
                    onPress={() => setShowPassword(!showPassword)}
                  >
                    <ThemedText type="small" style={styles.passwordToggleText}>
                      {showPassword ? '🙈' : '👁️'}
                    </ThemedText>
                  </TouchableOpacity>
                  {password.length >= 8 && (
                    <ThemedText type="small" style={styles.passwordLengthIcon}>
                      {password.length}
                    </ThemedText>
                  )}

                  <ThemedView style={styles.marginBottomTwo}>
                    <ThemedText type="smallBold" style={styles.candidatesLabel}>
                      Daftar sandi untuk dicoba otomatis
                    </ThemedText>
                    <ThemedView style={styles.candidatesRow}>
                      <TextInput
                        placeholder="Tambah sandi baru"
                        secureTextEntry={!showNewCandidatePassword}
                        value={newCandidatePassword}
                        onChangeText={setNewCandidatePassword}
                        style={styles.candidateInput}
                      />
                      <TouchableOpacity
                        style={styles.passwordToggle}
                        onPress={() =>
                          setShowNewCandidatePassword(!showNewCandidatePassword)
                        }
                      >
                        <ThemedText type="small" style={styles.passwordToggleText}>
                          {showNewCandidatePassword ? '🙈' : '👁️'}
                        </ThemedText>
                      </TouchableOpacity>
                      {newCandidatePassword.length > 0 && (
                        <ThemedText type="small" style={styles.passwordLengthIcon}>
                          {newCandidatePassword.length}
                        </ThemedText>
                      )}
                      <TouchableOpacity
                        style={styles.addCandidateButton}
                        onPress={addCandidate}
                        disabled={autoConnecting || !newCandidatePassword.trim()}
                      >
                        <ThemedText type="smallBold" style={styles.addCandidateText}>
                          Tambah
                        </ThemedText>
                      </TouchableOpacity>
                    </ThemedView>

                    {candidatePasswords.length > 0 && (
                      <ThemedView>
                        {candidatePasswords
                          .slice(
                            showAllCandidates ? 0 : candidateOffset,
                            showAllCandidates
                              ? candidatePasswords.length
                              : candidateOffset + 10
                          )
                          .map((pwd, idx) => {
                            const realIdx = showAllCandidates
                              ? idx
                              : candidateOffset + idx;
                            return (
                              <ThemedView key={pwd} style={styles.candidateItem}>
                                <ThemedText type="small" style={styles.candidateText}>
                                  Sandi {realIdx + 1}: {pwd}
                                </ThemedText>
                                <TouchableOpacity
                                  onPress={() => removeCandidate(pwd)}
                                  disabled={autoConnecting}
                                  style={styles.deleteTouch}
                                >
                                  <ThemedText type="smallBold" style={styles.deleteText}>
                                    Hapus
                                  </ThemedText>
                                </TouchableOpacity>
                              </ThemedView>
                            );
                          })}
                        {(!showAllCandidates &&
                          candidateOffset + 10 < candidatePasswords.length) ||
                        (!showAllCandidates && candidatePasswords.length > 10) ||
                        (showAllCandidates && candidatePasswords.length > 10) ? (
                          <ThemedView style={styles.candidateButtonRow}>
                            {!showAllCandidates &&
                              candidateOffset + 10 < candidatePasswords.length && (
                                <TouchableOpacity
                                  style={styles.candidateButton}
                                  onPress={() => setCandidateOffset((prev) => prev + 10)}
                                >
                                  <ThemedText
                                    type="smallBold"
                                    style={styles.candidateButtonText}
                                  >
                                    Lihat 10 seanjutnya
                                  </ThemedText>
                                </TouchableOpacity>
                              )}
                            {!showAllCandidates && candidatePasswords.length > 10 && (
                              <TouchableOpacity
                                style={styles.candidateButton}
                                onPress={() => setShowAllCandidates(true)}
                              >
                                <ThemedText
                                  type="smallBold"
                                  style={styles.candidateButtonText}
                                >
                                  Lihat semua
                                </ThemedText>
                              </TouchableOpacity>
                            )}
                            {showAllCandidates && candidatePasswords.length > 10 && (
                              <TouchableOpacity
                                style={styles.candidateButton}
                                onPress={() => {
                                  setShowAllCandidates(false);
                                  setCandidateOffset(0);
                                }}
                              >
                                <ThemedText
                                  type="smallBold"
                                  style={styles.candidateButtonText}
                                >
                                  Tampilkan 10 saja
                                </ThemedText>
                              </TouchableOpacity>
                            )}
                          </ThemedView>
                        ) : null}
                      </ThemedView>
                    )}
                  </ThemedView>

                  <ThemedView style={styles.switchRow}>
                    <Switch
                      value={rememberPassword}
                      onValueChange={setRememberPassword}
                      trackColor={{
                        false: '#cccccc',
                        true: theme.text === '#000000' ? '#000000' : '#ffffff',
                      }}
                      thumbColor={
                        rememberPassword
                          ? theme.text === '#000000'
                            ? '#000000'
                            : '#ffffff'
                          : '#f4f4f4'
                      }
                      ios_backgroundColor="#3e3e3e"
                    />
                    <ThemedText type="small" style={styles.switchLabel}>
                      Simpan sandi yang berhasil
                    </ThemedText>
                  </ThemedView>

                  <ThemedText type="small" style={styles.securityNote}>
                    Sandi diperlukan untuk {selectedNetwork.securityType}
                  </ThemedText>
                </>
              )}

              {autoConnecting && (
                <ThemedView style={styles.autoConnectingBox}>
                  <ThemedText type="smallBold" style={styles.autoConnectingTitle}>
                    Mencoba sandi otomatis ({currentTryingIndex + 1} /{' '}
                    {candidatePasswords.length})
                  </ThemedText>
                  <ThemedText type="small" style={styles.autoConnectingSubtitle}>
                    Harap tunggu, jangan menutup layar ini.
                  </ThemedText>
                </ThemedView>
              )}

              <ThemedView style={styles.buttonRow}>
                <TouchableOpacity
                  style={styles.manualButton}
                  onPress={handleConnectManual}
                  disabled={connecting || autoConnecting || !password.trim()}
                >
                  <ThemedText type="smallBold" style={styles.manualText}>
                    Sambungkan Manual
                  </ThemedText>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.autoButton}
                  onPress={handleConnectAuto}
                  disabled={
                    connecting || autoConnecting || candidatePasswords.length === 0
                  }
                >
                  <ThemedText type="smallBold" style={styles.autoText}>
                    Coba Otomatis
                  </ThemedText>
                </TouchableOpacity>
              </ThemedView>
              <View>
                <TouchableOpacity style={styles.batalButton} onPress={closeConnect}>
                  <ThemedText type="smallBold" style={styles.batalText}>
                    Batal
                  </ThemedText>
                </TouchableOpacity>
                <TextInput
                  placeholder="Timeout per percobaan (ms)"
                  keyboardType="numeric"
                  value={timeoutInput}
                  onChangeText={setTimeoutInput}
                  style={styles.timeoutInput}
                />
                <TouchableOpacity
                  style={styles.timeoutSetButton}
                  onPress={() => {
                    const ms = parseInt(timeoutInput, 10);
                    if (!isNaN(ms) && ms > 0) {
                      setAutoConnectTimeout(ms);
                    }
                  }}
                >
                  <ThemedText type="smallBold" style={styles.timeoutSetText}>
                    Set
                  </ThemedText>
                </TouchableOpacity>
              </View>
            </ThemedView>
          )}

          {connectResult && (
            <ThemedView
              style={[
                styles.connectResultCard,
                {
                  backgroundColor:
                    connectResult.status === 'presented' ||
                    connectResult.status === 'connected'
                      ? '#e6f4ea'
                      : '#fdecea',
                },
              ]}
            >
              <ThemedText
                type="smallBold"
                style={[
                  styles.connectResultTitle,
                  {
                    color: connectResult.status === 'failed' ? '#b3261e' : '#1e7a34',
                  },
                ]}
              >
                {connectResult.status === 'presented'
                  ? 'Dialog sambungan ditampilkan'
                  : connectResult.status === 'connected'
                    ? 'Tersambung ke WiFi'
                    : connectResult.status === 'failed'
                      ? 'Gagal tersambung'
                      : connectResult.status}
              </ThemedText>
              {connectResult.ssid && (
                <ThemedText type="small" style={styles.connectResultSsid}>
                  {connectResult.ssid}
                </ThemedText>
              )}
              {connectResult.message && (
                <ThemedText type="small" style={styles.connectResultMessage}>
                  {connectResult.message}
                </ThemedText>
              )}
            </ThemedView>
          )}

          {debugLogs.length > 0 && (
            <ThemedView style={styles.debugLogsBox}>
              <ThemedView style={styles.debugLogsHeader}>
                <ThemedText type="smallBold" style={styles.debugLogsTitle}>
                  Log Debug ({debugLogs.length})
                </ThemedText>
                <TouchableOpacity
                  style={styles.debugLogsCopy}
                  onPress={async () => {
                    await Clipboard.setStringAsync(debugLogs.join('\n'));
                    setDebugLogs([]);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                  }}
                >
                  <ThemedText type="small" style={styles.debugLogsCopyText}>
                    {copied ? 'Disalin!' : 'Salin'}
                  </ThemedText>
                </TouchableOpacity>
              </ThemedView>
            </ThemedView>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </ThemedView>
  );
}

function homeScreenStyles(theme: ReturnType<typeof useTheme>, inset: { top: number }) {
  const buttonColor = theme.text === '#000000' ? '#000000' : '#ffffff';
  const buttonTextColor = theme.text === '#000000' ? '#ffffff' : '#000000';

  return StyleSheet.create({
    nonAndroidContainer: { flex: 1, padding: Spacing.six },
    nonAndroidTitle: { textAlign: 'center', marginBottom: Spacing.four },
    nonAndroidSubtitle: { textAlign: 'center', marginBottom: Spacing.six },

    container: { flex: 1 },
    keyboardAvoiding: { flex: 1 },
    scrollContainer: { flex: 1 },
    scrollContent: {
      paddingTop: inset.top,
      paddingHorizontal: Spacing.one,
      paddingBottom: Spacing.six + BottomTabInset,
    },
    title: { marginBottom: Spacing.three },

    capabilityBox: {
      marginBottom: Spacing.four,
      padding: Spacing.three,
      borderRadius: Spacing.three,
      backgroundColor: theme.backgroundElement,
    },
    sectionLabel: { marginBottom: Spacing.two },

    primaryButton: {
      backgroundColor: buttonColor,
      paddingVertical: Spacing.three,
      borderRadius: Spacing.three,
      alignItems: 'center',
      marginBottom: Spacing.three,
    },
    primaryButtonText: { color: buttonTextColor },

    errorBox: {
      marginBottom: Spacing.three,
      padding: Spacing.three,
      borderRadius: Spacing.three,
      backgroundColor: '#fdecea',
    },
    errorText: { color: '#b3261e' },

    scanningIndicator: { marginBottom: Spacing.three, alignItems: 'center' },
    emptyText: {
      textAlign: 'center',
      color: theme.textSecondary,
      marginBottom: Spacing.three,
    },
    foundText: { marginBottom: Spacing.three },

    networkItem: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      paddingVertical: Spacing.two,
      paddingHorizontal: Spacing.three,
      borderBottomWidth: 1,
      borderBottomColor: theme.backgroundElement,
    },
    networkSsid: { marginBottom: Spacing.one },
    networkBssid: { color: theme.textSecondary },
    networkFrequency: { color: theme.textSecondary },
    networkSecurity: { color: theme.textSecondary, marginTop: Spacing.one },

    connectCard: {
      marginTop: Spacing.three,
      padding: Spacing.three,
      borderRadius: Spacing.three,
      backgroundColor: theme.backgroundElement,
    },
    connectCardTitle: { marginBottom: Spacing.two },

    passwordInput: {
      borderWidth: 1,
      borderColor: theme.backgroundElement,
      borderRadius: Spacing.two,
      paddingHorizontal: Spacing.two,
      paddingVertical: Spacing.two,
      marginBottom: Spacing.two,
      color: theme.text,
      fontSize: 14,
    },
    marginBottomTwo: { marginBottom: Spacing.two },
    candidatesLabel: { marginBottom: Spacing.one },
    candidatesRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: Spacing.two,
    },
    candidateInput: {
      flex: 1,
      borderWidth: 1,
      borderColor: theme.backgroundElement,
      borderRadius: Spacing.two,
      paddingHorizontal: Spacing.two,
      paddingVertical: Spacing.two,
      color: theme.text,
      fontSize: 14,
    },
    addCandidateButton: {
      backgroundColor: buttonColor,
      paddingHorizontal: Spacing.three,
      paddingVertical: Spacing.two,
      borderRadius: Spacing.two,
      marginLeft: Spacing.two,
    },
    addCandidateText: { color: buttonTextColor, fontSize: 12 },
    passwordToggle: {
      marginLeft: Spacing.two,
      paddingVertical: Spacing.two,
      paddingHorizontal: Spacing.one,
      alignItems: 'center',
      justifyContent: 'center',
    },
    passwordToggleText: { fontSize: 16 },
    passwordLengthIcon: { marginLeft: Spacing.two, fontSize: 16 },
    candidateItem: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: Spacing.one,
      borderBottomWidth: 1,
      borderBottomColor: theme.backgroundElement,
    },
    candidateText: { color: theme.textSecondary, flex: 1 },
    deleteTouch: { paddingHorizontal: Spacing.two },
    deleteText: { color: '#b3261e' },
    candidateButton: {
      marginTop: Spacing.one,
      paddingVertical: Spacing.one,
      paddingHorizontal: Spacing.two,
      borderWidth: 1,
      borderColor: theme.textSecondary,
      borderRadius: Spacing.one,
      alignSelf: 'flex-start',
      marginRight: Spacing.two,
    },
    candidateButtonRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      marginTop: Spacing.one,
    },
    candidateButtonText: { color: theme.textSecondary, fontSize: 12 },
    switchRow: { flexDirection: 'row', alignItems: 'center', marginBottom: Spacing.two },
    switchLabel: { color: theme.textSecondary, marginLeft: Spacing.two },
    securityNote: { color: theme.textSecondary, marginBottom: Spacing.two },

    autoConnectingBox: {
      marginBottom: Spacing.three,
      padding: Spacing.three,
      borderRadius: Spacing.three,
      backgroundColor: '#fff3e0',
    },
    autoConnectingTitle: { color: '#e65100', marginBottom: Spacing.one },
    autoConnectingSubtitle: { color: theme.textSecondary },

    buttonRow: { flexDirection: 'row', gap: Spacing.two, marginBottom: Spacing.three },
    manualButton: {
      backgroundColor: buttonColor,
      paddingVertical: Spacing.three,
      borderRadius: Spacing.three,
      alignItems: 'center',
      flex: 1,
    },
    manualText: { color: buttonTextColor, fontSize: 12 },
    autoButton: {
      backgroundColor: '#ff9800',
      paddingVertical: Spacing.three,
      borderRadius: Spacing.three,
      alignItems: 'center',
      flex: 1,
    },
    autoText: { color: '#ffffff', fontSize: 12 },
    batalButton: {
      paddingVertical: Spacing.three,
      borderRadius: Spacing.three,
      alignItems: 'center',
    },
    batalText: { color: theme.textSecondary },

    connectResultCard: {
      marginTop: Spacing.three,
      padding: Spacing.three,
      borderRadius: Spacing.three,
    },
    connectResultTitle: {},
    connectResultSsid: { color: theme.textSecondary, marginTop: Spacing.one },
    connectResultMessage: { color: theme.textSecondary, marginTop: Spacing.one },
    debugLogsBox: {
      marginTop: Spacing.three,
      padding: Spacing.two,
      borderRadius: Spacing.two,
      borderWidth: 1,
      borderColor: theme.textSecondary,
    },
    debugLogsHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: Spacing.one,
    },
    debugLogsTitle: { color: theme.text, fontWeight: 'bold' },
    debugLogsCopy: { paddingHorizontal: Spacing.one },
    debugLogsCopyText: { color: '#1e7a3e' },
    timeoutInput: {
      borderWidth: 1,
      borderColor: theme.backgroundElement,
      borderRadius: Spacing.two,
      paddingHorizontal: Spacing.two,
      paddingVertical: Spacing.two,
      width: 100,
      color: theme.text,
      fontSize: 12,
    },
    timeoutSetButton: {
      backgroundColor: buttonColor,
      paddingVertical: Spacing.one,
      paddingHorizontal: Spacing.two,
      borderRadius: Spacing.one,
      alignItems: 'center',
      marginLeft: Spacing.two,
    },
    timeoutSetText: { color: buttonTextColor, fontSize: 12 },
  });
}
