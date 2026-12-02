import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import {
  connectToNetwork,
  getWifiCapabilityStatus,
  isWifiEnabled,
  requestWifiPermission,
  scanNetworks,
  type ConnectionOptions,
  type ConnectionOutcome,
  type WifiNetwork,
} from '@/lib/wifi-scanner';
import * as SecureStore from 'expo-secure-store';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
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

const PASSWORD_KEY_PREFIX = 'wifi_password_';
const CANDIDATES_KEY_PREFIX = 'wifi_candidates_';

function passwordKey(ssid: string) {
  return PASSWORD_KEY_PREFIX + ssid;
}

function candidatesKey(ssid: string) {
  return CANDIDATES_KEY_PREFIX + ssid;
}

export async function saveWifiPassword(ssid: string, password: string) {
  console.log('[wifi-password] saveWifiPassword ssid=', ssid);
  await SecureStore.setItemAsync(passwordKey(ssid), password);
}

export async function getWifiPassword(ssid: string): Promise<string | null> {
  console.log('[wifi-password] getWifiPassword ssid=', ssid);
  return await SecureStore.getItemAsync(passwordKey(ssid));
}

export async function removeWifiPassword(ssid: string) {
  console.log('[wifi-password] removeWifiPassword ssid=', ssid);
  await SecureStore.deleteItemAsync(passwordKey(ssid));
}

export async function saveCandidatePasswords(ssid: string, passwords: string[]) {
  console.log('[wifi-password] saveCandidatePasswords ssid=', ssid, 'count=', passwords.length);
  await SecureStore.setItemAsync(candidatesKey(ssid), JSON.stringify(passwords));
}

export async function getCandidatePasswords(ssid: string): Promise<string[]> {
  console.log('[wifi-password] getCandidatePasswords ssid=', ssid);
  const raw = await SecureStore.getItemAsync(candidatesKey(ssid));
  if (!raw) return [];
  try {
    return JSON.parse(raw);
  } catch {
    console.log('[wifi-password] getCandidatePasswords: invalid JSON, returning []');
    return [];
  }
}

export async function addCandidatePassword(ssid: string, password: string) {
  console.log('[wifi-password] addCandidatePassword ssid=', ssid, 'password=', password);
  const existing = await getCandidatePasswords(ssid);
  if (!existing.includes(password)) {
    const updated = [...existing, password];
    await saveCandidatePasswords(ssid, updated);
    console.log('[wifi-password] addCandidatePassword: added, new count=', updated.length);
  } else {
    console.log('[wifi-password] addCandidatePassword: password already exists, skipping');
  }
}

export async function removeCandidatePassword(ssid: string, password: string) {
  console.log('[wifi-password] removeCandidatePassword ssid=', ssid, 'password=', password);
  const existing = await getCandidatePasswords(ssid);
  const updated = existing.filter((p) => p !== password);
  await saveCandidatePasswords(ssid, updated);
  console.log('[wifi-password] removeCandidatePassword: removed, new count=', updated.length);
}

export default function HomeScreen() {
  console.log('[HomeScreen] render started');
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
  const [rememberPassword, setRememberPassword] = useState(false);
  const [candidatePasswords, setCandidatePasswords] = useState<string[]>([]);
  const [newCandidatePassword, setNewCandidatePassword] = useState('');
  const [autoConnecting, setAutoConnecting] = useState(false);
  const [currentTryingIndex, setCurrentTryingIndex] = useState(0);
  const [connecting, setConnecting] = useState(false);
  const [connectResult, setConnectResult] = useState<ConnectionOutcome | null>(null);

  const requestPermissions = useCallback(async () => {
    console.log('[HomeScreen] requestPermissions called');
    setError(null);
    try {
      console.log('[HomeScreen] calling requestWifiPermission()');
      const granted = await requestWifiPermission();
      console.log('[HomeScreen] requestWifiPermission result:', granted);
      console.log('[HomeScreen] calling isWifiEnabled()');
      const enabled = await isWifiEnabled();
      console.log('[HomeScreen] isWifiEnabled result:', enabled);
      setPermissionGranted(granted);
      setWifiEnabled(enabled);
    } catch (err) {
      console.log('[HomeScreen] requestPermissions error:', err);
      setError(err instanceof Error ? err.message : String(err));
    }
  }, []);

  const loadCapability = useCallback(async () => {
    console.log('[HomeScreen] loadCapability called');
    try {
      console.log('[HomeScreen] calling getWifiCapabilityStatus()');
      const cap = await getWifiCapabilityStatus();
      console.log('[HomeScreen] getWifiCapabilityStatus result:', cap);
      setCapability({
        scan: cap.scan,
        locationPermission: cap.locationPermission,
        nearbyWifiPermission: cap.nearbyWifiPermission,
      });
    } catch {
      console.log('[HomeScreen] loadCapability error (informational only)');
    }
  }, []);

  const handleScan = useCallback(async () => {
    console.log('[HomeScreen] handleScan called');
    setError(null);
    setScanning(true);
    try {
      console.log('[HomeScreen] calling scanNetworks()');
      const result = await scanNetworks({ allowCached: false, maxAge: 0 });
      console.log('[HomeScreen] scanNetworks result:', result, 'count:', result.length);
      setNetworks(result);
    } catch (err) {
      console.log('[HomeScreen] handleScan error:', err);
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      console.log('[HomeScreen] handleScan finally: setting scanning=false');
      setScanning(false);
    }
  }, []);

  const tryConnectWithPasswords = useCallback(
    async (passwords: string[]) => {
      console.log('[HomeScreen] tryConnectWithPasswords called, count=', passwords.length);
      if (!selectedNetwork) {
        console.log('[HomeScreen] tryConnectWithPasswords: no selectedNetwork, returning');
        return;
      }
      if (passwords.length === 0) {
        console.log('[HomeScreen] tryConnectWithPasswords: no passwords to try');
        setError('Tidak ada sandi yang dicoba');
        setConnecting(false);
        setAutoConnecting(false);
        return;
      }

      setAutoConnecting(true);
      setCurrentTryingIndex(0);

      for (let i = 0; i < passwords.length; i++) {
        const pwd = passwords[i];
        console.log('[HomeScreen] trying password index=', i, 'password=', pwd);
        setCurrentTryingIndex(i);
        setPassword(pwd);

        const options: ConnectionOptions = {
          ssid: selectedNetwork.ssid,
          password: pwd || undefined,
          security: selectedNetwork.securityType,
          bssid: selectedNetwork.bssid,
        };
        console.log('[HomeScreen] calling connectToNetwork() with password index=', i);
        try {
          const result: ConnectionOutcome = await connectToNetwork(options);
          console.log('[HomeScreen] connectToNetwork result for index', i, ':', result);
          setConnectResult(result);

          if (result.status === 'connected' || result.status === 'presented') {
            console.log('[HomeScreen] connection succeeded with password index=', i);
            await saveWifiPassword(selectedNetwork.ssid, pwd);
            await saveCandidatePasswords(selectedNetwork.ssid, passwords);
            setRememberPassword(true);
            setAutoConnecting(false);
            setConnecting(false);
            return;
          } else if (result.status === 'failed') {
            console.log('[HomeScreen] connection failed with password index=', i, ', trying next');
            if (i === passwords.length - 1) {
              console.log('[HomeScreen] all passwords exhausted');
              setError('Semua sandi gagal mencoba terhubung');
              setAutoConnecting(false);
              setConnecting(false);
            }
          } else {
            console.log('[HomeScreen] unexpected status:', result.status, ', treating as failure');
            if (i === passwords.length - 1) {
              setError('Semua sandi gagal mencoba terhubung');
              setAutoConnecting(false);
              setConnecting(false);
            }
          }
        } catch (err) {
          console.log('[HomeScreen] connectToNetwork threw error for index', i, ':', err);
          if (i === passwords.length - 1) {
            console.log('[HomeScreen] all passwords exhausted after errors');
            setError(err instanceof Error ? err.message : 'Semua sandi gagal mencoba terhubung');
            setAutoConnecting(false);
            setConnecting(false);
          }
        }
      }
    },
    [selectedNetwork]
  );

  const handleConnectManual = useCallback(async () => {
    console.log('[HomeScreen] handleConnectManual called');
    if (!selectedNetwork) {
      console.log('[HomeScreen] handleConnectManual: no selectedNetwork, returning');
      return;
    }
    if (!password.trim()) {
      console.log('[HomeScreen] handleConnectManual: password empty');
      setError('Masukkan sandi terlebih dahulu');
      return;
    }
    setError(null);
    setConnecting(true);
    setConnectResult(null);
    setAutoConnecting(false);
    try {
      const options: ConnectionOptions = {
        ssid: selectedNetwork.ssid,
        password: password || undefined,
        security: selectedNetwork.securityType,
        bssid: selectedNetwork.bssid,
      };
      console.log('[HomeScreen] handleConnectManual options:', options);
      console.log('[HomeScreen] calling connectToNetwork()');
      const result: ConnectionOutcome = await connectToNetwork(options);
      console.log('[HomeScreen] handleConnectManual result:', result);
      setConnectResult(result);
      if (rememberPassword && selectedNetwork?.ssid && result.status !== 'failed') {
        console.log('[HomeScreen] handleConnectManual saving password for', selectedNetwork.ssid);
        await saveWifiPassword(selectedNetwork.ssid, password);
        await addCandidatePassword(selectedNetwork.ssid, password);
      }
      if (!rememberPassword && selectedNetwork?.ssid && result.status === 'failed') {
        await removeWifiPassword(selectedNetwork.ssid);
      }
    } catch (err) {
      console.log('[HomeScreen] handleConnectManual error:', err);
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      console.log('[HomeScreen] handleConnectManual finally: setting connecting=false');
      setConnecting(false);
    }
  }, [selectedNetwork, password, rememberPassword]);

  const handleConnectAuto = useCallback(async () => {
    console.log('[HomeScreen] handleConnectAuto called');
    if (!selectedNetwork) {
      console.log('[HomeScreen] handleConnectAuto: no selectedNetwork, returning');
      return;
    }
    const passwords = await getCandidatePasswords(selectedNetwork.ssid);
    console.log('[HomeScreen] handleConnectAuto candidate passwords:', passwords);
    if (passwords.length === 0) {
      console.log('[HomeScreen] handleConnectAuto: no candidate passwords');
      setError('Tidak ada sandi dalam daftar otomatis');
      return;
    }
    await tryConnectWithPasswords(passwords);
  }, [selectedNetwork, tryConnectWithPasswords]);

  const closeConnect = useCallback(() => {
    console.log('[HomeScreen] closeConnect called');
    setSelectedNetwork(null);
    setPassword('');
    setCandidatePasswords([]);
    setNewCandidatePassword('');
    setAutoConnecting(false);
    setCurrentTryingIndex(0);
    setConnectResult(null);
  }, []);

  const addCandidate = useCallback(async () => {
    console.log('[HomeScreen] addCandidate called, password=', newCandidatePassword);
    if (!selectedNetwork) return;
    if (!newCandidatePassword.trim()) return;

    const alreadyExists = candidatePasswords.includes(newCandidatePassword);
    if (alreadyExists) {
      console.log('[HomeScreen] addCandidate: password already exists, skipping');
      setError('Sandi sudah ada dalam daftar');
      setNewCandidatePassword('');
      return;
    }

    await addCandidatePassword(selectedNetwork.ssid, newCandidatePassword);
    const updated = await getCandidatePasswords(selectedNetwork.ssid);
    setCandidatePasswords(updated);
    setNewCandidatePassword('');
    console.log('[HomeScreen] addCandidate done, count=', updated.length);
  }, [selectedNetwork, newCandidatePassword, candidatePasswords]);

  const removeCandidate = useCallback(
    async (pwd: string) => {
      console.log('[HomeScreen] removeCandidate called, password=', pwd);
      if (!selectedNetwork) return;
      await removeCandidatePassword(selectedNetwork.ssid, pwd);
      const updated = await getCandidatePasswords(selectedNetwork.ssid);
      setCandidatePasswords(updated);
      console.log('[HomeScreen] removeCandidate done, count=', updated.length);
    },
    [selectedNetwork]
  );

  useEffect(() => {
    console.log('[HomeScreen] useEffect: running initial setup');
    requestPermissions();
    loadCapability();
  }, [requestPermissions, loadCapability]);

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

  const isOpen = selectedNetwork?.securityType === 'open';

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
              <ThemedText type="smallBold">Lokasi: {capability.locationPermission}</ThemedText>
              <ThemedText type="smallBold">
                WiFi Dekat: {capability.nearbyWifiPermission}
              </ThemedText>
            </ThemedView>
          )}

          {!permissionGranted && !wifiEnabled ? (
            <TouchableOpacity
              style={styles.primaryButton}
              onPress={requestPermissions}
              disabled={scanning || connecting || autoConnecting}
            >
              <ThemedText type="smallBold" style={styles.primaryButtonText}>
                Izinkan Akses WiFi
              </ThemedText>
            </TouchableOpacity>
          ) : error ? (
            <ThemedView style={styles.errorBox}>
              <ThemedText type="smallBold" style={styles.errorText}>
                {error}
              </ThemedText>
            </ThemedView>
          ) : (
            <>
              <TouchableOpacity
                style={styles.primaryButton}
                onPress={handleScan}
                disabled={scanning || connecting || autoConnecting}
              >
                <ThemedText type="smallBold" style={styles.primaryButtonText}>
                  {scanning ? 'Memindai...' : 'Mulai Pemindaian'}
                </ThemedText>
              </TouchableOpacity>
            </>
          )}

          {scanning && (
            <View style={styles.scanningIndicator}>
              <ActivityIndicator size="small" color={theme.text} />
            </View>
          )}

          {networks.length === 0 && !scanning && !error && permissionGranted && wifiEnabled ? (
            <ThemedText type="small" style={styles.emptyText}>
              Tekan "Mulai Pemindaian" untuk mencari jaringan WiFi di sekitar.
            </ThemedText>
          ) : null}

          {networks.length > 0 && (
            <ThemedText type="smallBold" style={styles.foundText}>
              Ditemukan {networks.length} jaringan
            </ThemedText>
          )}

          <FlatList
            data={networks}
            keyExtractor={(item) => item.bssid || item.ssid}
            scrollEnabled={false}
            renderItem={({ item }) => (
              <TouchableOpacity
                onPress={async () => {
                  console.log('[HomeScreen] network tapped:', item.ssid);
                  setSelectedNetwork(item);
                  setConnectResult(null);
                  setRememberPassword(false);
                  setAutoConnecting(false);
                  setCurrentTryingIndex(0);
                  try {
                    const saved = await getCandidatePasswords(item.ssid || '');
                    setCandidatePasswords(saved);
                    if (saved.length > 0) {
                      console.log(
                        '[HomeScreen] loaded',
                        saved.length,
                        'candidate passwords for',
                        item.ssid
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
                style={styles.networkItem}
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
                    {item.rssi != null ? `${item.rssi} dBm` : '—'}
                  </ThemedText>
                  <ThemedText type="small" style={styles.networkFrequency}>
                    {item.frequency != null ? `${item.frequency} MHz` : '—'}
                    {item.channel != null ? ` (ch ${item.channel})` : ''}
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

              {!isOpen && (
                <>
                  <TextInput
                    placeholder="Masukkan sandi untuk manual"
                    secureTextEntry
                    value={password}
                    onChangeText={setPassword}
                    style={styles.passwordInput}
                  />

                  <ThemedView style={styles.marginBottomTwo}>
                    <ThemedText type="smallBold" style={styles.candidatesLabel}>
                      Daftar sandi untuk dicoba otomatis
                    </ThemedText>
                    <ThemedView style={styles.candidatesRow}>
                      <TextInput
                        placeholder="Tambah sandi baru"
                        secureTextEntry
                        value={newCandidatePassword}
                        onChangeText={setNewCandidatePassword}
                        style={styles.candidateInput}
                      />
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
                        {candidatePasswords.map((pwd, idx) => (
                          <ThemedView key={pwd} style={styles.candidateItem}>
                            <ThemedText type="small" style={styles.candidateText}>
                              Sandi {idx + 1}: {pwd}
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
                        ))}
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

                  {!isOpen && (
                    <ThemedText type="small" style={styles.securityNote}>
                      Sandi diperlukan untuk {selectedNetwork.securityType}
                    </ThemedText>
                  )}
                </>
              )}

              {autoConnecting && (
                <ThemedView style={styles.autoConnectingBox}>
                  <ThemedText type="smallBold" style={styles.autoConnectingTitle}>
                    Mencoba sandi otomatis ({currentTryingIndex + 1} / {candidatePasswords.length})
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
                  disabled={connecting || autoConnecting || candidatePasswords.length === 0}
                >
                  <ThemedText type="smallBold" style={styles.autoText}>
                    Coba Otomatis
                  </ThemedText>
                </TouchableOpacity>
              </ThemedView>
              <TouchableOpacity style={styles.batalButton} onPress={closeConnect}>
                <ThemedText type="smallBold" style={styles.batalText}>
                  Batal
                </ThemedText>
              </TouchableOpacity>
            </ThemedView>
          )}

          {connectResult && (
            <ThemedView
              style={[
                styles.connectResultCard,
                {
                  backgroundColor:
                    connectResult.status === 'presented' || connectResult.status === 'connected'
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
    emptyText: { textAlign: 'center', color: theme.textSecondary, marginBottom: Spacing.three },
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
    candidatesRow: { flexDirection: 'row', alignItems: 'center', marginBottom: Spacing.two },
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
  });
}
