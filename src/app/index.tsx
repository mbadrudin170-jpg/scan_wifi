import { View, Text, FlatList, TouchableOpacity, ActivityIndicator, Platform, StatusBar } from 'react-native'
import { useEffect, useState, useCallback } from 'react'
import { ThemedText } from '@/components/themed-text'
import { ThemedView } from '@/components/themed-view'
import { BottomTabInset, Spacing } from '@/constants/theme'
import { useTheme } from '@/hooks/use-theme'
import {
  scanNetworks,
  requestWifiPermission,
  isWifiEnabled,
  getWifiCapabilityStatus,
  type WifiNetwork,
} from '@/lib/wifi-scanner'

export default function HomeScreen() {
  const theme = useTheme()
  const [networks, setNetworks] = useState<WifiNetwork[]>([])
  const [scanning, setScanning] = useState(false)
  const [permissionGranted, setPermissionGranted] = useState<boolean | null>(null)
  const [wifiEnabled, setWifiEnabled] = useState<boolean | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [capability, setCapability] = useState<{
    scan: string
    locationPermission: string
    nearbyWifiPermission: string
  } | null>(null)

  const requestPermissions = useCallback(async () => {
    setError(null)
    try {
      const granted = await requestWifiPermission()
      const enabled = await isWifiEnabled()
      setPermissionGranted(granted)
      setWifiEnabled(enabled)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
  }, [])

  const loadCapability = useCallback(async () => {
    try {
      const cap = await getWifiCapabilityStatus()
      setCapability({
        scan: cap.scan,
        locationPermission: cap.locationPermission,
        nearbyWifiPermission: cap.nearbyWifiPermission,
      })
    } catch {
      // capability check is informational only
    }
  }, [])

  const handleScan = useCallback(async () => {
    setError(null)
    setScanning(true)
    try {
      const result = await scanNetworks({ allowCached: false, maxAge: 0 })
      setNetworks(result)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setScanning(false)
    }
  }, [])

  useEffect(() => {
    requestPermissions()
    loadCapability()
  }, [requestPermissions, loadCapability])

  if (Platform.OS !== 'android') {
    return (
      <ThemedView style={{ flex: 1, padding: Spacing.six }}>
        <ThemedText type="title" style={{ textAlign: 'center', marginBottom: Spacing.four }}>
          Scan WiFi
        </ThemedText>
        <ThemedText type="small" style={{ textAlign: 'center', marginBottom: Spacing.six }}>
          Pemindaian WiFi sekitar hanya tersedia di Android.
        </ThemedText>
      </ThemedView>
    )
  }

  const buttonColor = theme.text === '#000000' ? '#000000' : '#ffffff'
  const buttonTextColor = theme.text === '#000000' ? '#ffffff' : '#000000'

  return (
    <ThemedView style={{ flex: 1 }}>
      <StatusBar barStyle="dark-content" />
      <ThemedView style={{ paddingTop: Spacing.six, paddingHorizontal: Spacing.six }}>
        <ThemedText type="title" style={{ marginBottom: Spacing.three }}>
          Scan WiFi Sekitar
        </ThemedText>

        {capability && (
          <ThemedView style={{
            marginBottom: Spacing.four,
            padding: Spacing.three,
            borderRadius: Spacing.three,
            backgroundColor: theme.backgroundElement,
          }}>
            <ThemedText type="small" style={{ marginBottom: Spacing.two }}>
              Status Pemindaian
            </ThemedText>
            <ThemedText type="smallBold">
              Scan: {capability.scan}
            </ThemedText>
            <ThemedText type="smallBold">
              Lokasi: {capability.locationPermission}
            </ThemedText>
            <ThemedText type="smallBold">
              WiFi Dekat: {capability.nearbyWifiPermission}
            </ThemedText>
          </ThemedView>
        )}

        {!permissionGranted && !wifiEnabled ? (
          <TouchableOpacity
            style={{
              backgroundColor: buttonColor,
              paddingVertical: Spacing.three,
              borderRadius: Spacing.three,
              alignItems: 'center',
              marginBottom: Spacing.three,
            }}
            onPress={requestPermissions}
            disabled={scanning}
          >
            <ThemedText type="smallBold" style={{ color: buttonTextColor }}>
              Izinkan Akses WiFi
            </ThemedText>
          </TouchableOpacity>
        ) : error ? (
          <ThemedView style={{
            marginBottom: Spacing.three,
            padding: Spacing.three,
            borderRadius: Spacing.three,
            backgroundColor: '#fdecea',
          }}>
            <ThemedText type="smallBold" style={{ color: '#b3261e' }}>
              {error}
            </ThemedText>
          </ThemedView>
        ) : (
          <>
            <TouchableOpacity
              style={{
                backgroundColor: buttonColor,
                paddingVertical: Spacing.three,
                borderRadius: Spacing.three,
                alignItems: 'center',
                marginBottom: Spacing.three,
              }}
              onPress={handleScan}
              disabled={scanning}
            >
              <ThemedText type="smallBold" style={{ color: buttonTextColor }}>
                {scanning ? 'Memindai...' : 'Mulai Pemindaian'}
              </ThemedText>
            </TouchableOpacity>
          </>
        )}

        {scanning && (
          <View style={{ marginBottom: Spacing.three, alignItems: 'center' }}>
            <ActivityIndicator size="small" color={theme.text} />
          </View>
        )}

        {networks.length === 0 && !scanning && !error && permissionGranted && wifiEnabled ? (
          <ThemedText type="small" style={{ textAlign: 'center', color: theme.textSecondary, marginBottom: Spacing.three }}>
            Tekan "Mulai Pemindaian" untuk mencari jaringan WiFi di sekitar.
          </ThemedText>
        ) : null}

        {networks.length > 0 && (
          <ThemedText type="smallBold" style={{ marginBottom: Spacing.three }}>
            Ditemukan {networks.length} jaringan
          </ThemedText>
        )}

        <FlatList
          data={networks}
          keyExtractor={(item) => item.bssid || item.ssid}
          renderItem={({ item }) => (
            <ThemedView style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              paddingVertical: Spacing.two,
              paddingHorizontal: Spacing.three,
              borderBottomWidth: 1,
              borderBottomColor: theme.backgroundElement,
            }}>
              <ThemedView>
                <ThemedText type="smallBold" style={{ marginBottom: Spacing.one }}>
                  {item.ssid || '(tidak diketahui)'}
                </ThemedText>
                <ThemedText type="small" style={{ color: theme.textSecondary }}>
                  BSSID: {item.bssid}
                </ThemedText>
              </ThemedView>
              <ThemedView>
                <ThemedText type="smallBold">
                  {item.rssi != null ? `${item.rssi} dBm` : '—'}
                </ThemedText>
                <ThemedText type="small" style={{ color: theme.textSecondary }}>
                  {item.frequency != null ? `${item.frequency} MHz` : '—'}
                  {item.channel != null ? ` (ch ${item.channel})` : ''}
                </ThemedText>
                <ThemedText type="small" style={{ color: theme.textSecondary, marginTop: Spacing.one }}>
                  {item.securityType}
                </ThemedText>
              </ThemedView>
            </ThemedView>
          )}
          contentContainerStyle={{
            paddingHorizontal: Spacing.six,
            paddingBottom: Spacing.six + BottomTabInset,
          }}
        />
      </ThemedView>
    </ThemedView>
  )
}
