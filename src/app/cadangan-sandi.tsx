import * as Clipboard from 'expo-clipboard';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { useState } from 'react';
import { Platform, ScrollView, StyleSheet, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { WebBadge } from '@/components/web-badge';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { filterSandiMinPanjang } from '@/lib/pembuat-sandi';
import {
  getAllCandidateSsids,
  getCandidatePasswords,
  getFailedPasswords,
  getGlobalCandidatePasswords,
  saveCandidatePasswords,
  saveCandidateSsid,
  saveFailedPasswords,
} from '@/lib/storage';
import { showToast } from '@/lib/toast';
import { useSandiStore } from '@/store/sandi-store';

type BackupSemuaData = {
  version: number;
  global: string[];
  candidatesBySsid: Record<string, string[]>;
  failedBySsid: Record<string, string[]>;
  ssids: string[];
};

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

function isStringRecord(value: unknown): value is Record<string, string[]> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }
  return Object.values(value).every(isStringArray);
}

function isBackupSemuaData(value: unknown): value is BackupSemuaData {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }
  if (
    !('version' in value) ||
    !('global' in value) ||
    !('candidatesBySsid' in value) ||
    !('failedBySsid' in value) ||
    !('ssids' in value)
  ) {
    return false;
  }
  return (
    typeof value.version === 'number' &&
    isStringArray(value.global) &&
    isStringRecord(value.candidatesBySsid) &&
    isStringRecord(value.failedBySsid) &&
    isStringArray(value.ssids)
  );
}

export default function BackupScreen() {
  const safeAreaInsets = useSafeAreaInsets();
  const insets = {
    ...safeAreaInsets,
    bottom: safeAreaInsets.bottom + BottomTabInset + Spacing.three,
  };
  const theme = useTheme();

  const [jsonText, setJsonText] = useState('');
  const [importing, setImporting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const daftarSandiGlobal = useSandiStore((s) => s.daftarSandiGlobal);
  const setTambahSandiGlobal = useSandiStore((s) => s.setTambahSandiGlobal);
  console.log({ daftarSandiGlobal });

  const contentPlatformStyle = Platform.select({
    android: {
      paddingTop: insets.top,
      paddingLeft: insets.left,
      paddingRight: insets.right,
      paddingBottom: insets.bottom,
    },
    web: {
      paddingTop: Spacing.six,
      paddingBottom: Spacing.four,
    },
  });

  const buatCadanganSemuaData = async (): Promise<string> => {
    const global = await getGlobalCandidatePasswords();
    const ssids = await getAllCandidateSsids();
    const candidatesBySsid: Record<string, string[]> = {};
    const failedBySsid: Record<string, string[]> = {};

    for (const ssid of ssids) {
      candidatesBySsid[ssid] = await getCandidatePasswords(ssid);
      failedBySsid[ssid] = await getFailedPasswords(ssid);
    }

    const backup: BackupSemuaData = {
      version: 2,
      global,
      candidatesBySsid,
      failedBySsid,
      ssids,
    };

    return JSON.stringify(backup, null, 2);
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const raw = await buatCadanganSemuaData();
      await Clipboard.setStringAsync(raw);
    } catch (err) {
      showToast('error', 'Gagal', err instanceof Error ? err.message : String(err));
    } finally {
      setExporting(false);
    }
  };

  const imporCadangan = async (content: string) => {
    const parsed: unknown = JSON.parse(content);

    if (Array.isArray(parsed) && parsed.every((item) => typeof item === 'string')) {
      const valid = filterSandiMinPanjang(parsed);
      await setTambahSandiGlobal(valid);
      return;
    }

    if (!isBackupSemuaData(parsed)) {
      throw new Error('Format cadangan tidak valid');
    }

    const validGlobal = filterSandiMinPanjang(parsed.global);
    await setTambahSandiGlobal(validGlobal);

    const importedSsids = new Set<string>([
      ...Object.keys(parsed.candidatesBySsid),
      ...Object.keys(parsed.failedBySsid),
      ...parsed.ssids,
    ]);

    for (const ssid of importedSsids) {
      await saveCandidateSsid(ssid);
    }

    for (const [ssid, passwords] of Object.entries(parsed.candidatesBySsid)) {
      if (!isStringArray(passwords)) continue;
      const valid = filterSandiMinPanjang(passwords);
      const existing = await getCandidatePasswords(ssid);
      const merged = Array.from(new Set([...existing, ...valid]));
      await saveCandidatePasswords(ssid, merged);
    }

    for (const [ssid, passwords] of Object.entries(parsed.failedBySsid)) {
      if (!isStringArray(passwords)) continue;
      const existing = await getFailedPasswords(ssid);
      const merged = Array.from(new Set([...existing, ...passwords]));
      await saveFailedPasswords(ssid, merged);
    }
  };

  const handleImport = async () => {
    if (!jsonText.trim()) {
      return;
    }
    setImporting(true);
    try {
      await imporCadangan(jsonText);
      setJsonText('');
    } catch (err) {
      showToast('error', 'Gagal', err instanceof Error ? err.message : String(err));
    } finally {
      setImporting(false);
    }
  };
  const handleDownload = async () => {
    setExporting(true);
    try {
      const raw = await buatCadanganSemuaData();
      const fileName = `cadangan-sandi-${new Date().toISOString().slice(0, 10)}.json`;
      const fileUri = `${FileSystem.documentDirectory}${fileName}`;
      await FileSystem.writeAsStringAsync(fileUri, raw, { encoding: FileSystem.EncodingType.UTF8 });
      const isAvailable = await Sharing.isAvailableAsync();
      if (!isAvailable) {
        return;
      }
      await Sharing.shareAsync(fileUri, {
        mimeType: 'application/json',
        dialogTitle: 'Simpan Cadangan Sandi',
        UTI: 'public.json',
      });
    } catch (err) {
      showToast('error', 'Gagal', err instanceof Error ? err.message : String(err));
    } finally {
      setExporting(false);
    }
  };

  const handleUpload = async () => {
    setImporting(true);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'application/json',
        copyToCacheDirectory: true,
      });
      if (result.canceled) {
        return;
      }
      if (result.assets.length === 0) {
        return;
      }
      const asset = result.assets[0];
      const content = await FileSystem.readAsStringAsync(asset.uri, {
        encoding: FileSystem.EncodingType.UTF8,
      });
      await imporCadangan(content);
      showToast('success', 'Berhasil', 'Cadangan berhasil diimpor');
    } catch (err) {
      showToast('error', 'Gagal', err instanceof Error ? err.message : String(err));
    } finally {
      setImporting(false);
    }
  };

  const handleTambahImport = async () => {
    if (!jsonText.trim()) {
      return;
    }
    setImporting(true);
    try {
      await imporCadangan(jsonText);
      setJsonText('');
    } catch (err) {
      showToast('error', 'Gagal', err instanceof Error ? err.message : String(err));
    } finally {
      setImporting(false);
    }
  };

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={{ flex: 1, paddingHorizontal: Spacing.one }}
    >
      <ScrollView
        style={[styles.scrollView, { backgroundColor: theme.background }, contentPlatformStyle]}
        contentInset={insets}
        contentContainerStyle={styles.contentContainer}
      >
        <View style={styles.container}>
          <View style={styles.titleContainer}>
            <ThemedText type="subtitle">Cadangan Sandi</ThemedText>
            <ThemedText style={styles.centerText} themeColor="textSecondary">
              Ekspor dan impor sandi Wi-Fi yang tersimpan
            </ThemedText>
          </View>

          <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
            <ThemedText type="smallBold" style={styles.sectionTitle}>
              Jumlah sandi tersimpan: {daftarSandiGlobal.length}
            </ThemedText>
            <View style={styles.buttonRow}>
              <TouchableOpacity
                style={[styles.button, styles.buttonExport]}
                disabled={exporting}
                onPress={handleExport}
              >
                <ThemedText type="smallBold" style={styles.buttonText}>
                  {exporting ? 'Mengcopy...' : 'Salin ke Clipboard'}
                </ThemedText>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.button, styles.buttonDownload]}
                disabled={exporting}
                onPress={handleDownload}
              >
                <ThemedText type="smallBold" style={styles.buttonText}>
                  {exporting ? 'Mengunduh...' : 'Unduh File'}
                </ThemedText>
              </TouchableOpacity>
            </View>
          </View>

          <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
            <ThemedText type="smallBold" style={styles.sectionTitle}>
              Impor dari Cadangan
            </ThemedText>
            <ThemedText type="small" style={styles.hint}>
              Tempelkan JSON cadangan yang sebelumnya disalin
            </ThemedText>
            <TextInput
              style={[styles.textInput, { backgroundColor: theme.background, color: theme.text }]}
              placeholder="['sandi1', 'sandi2', 'sandi3']"
              value={jsonText}
              onChangeText={setJsonText}
              multiline
              numberOfLines={4}
            />
            <View style={styles.buttonRow}>
              <TouchableOpacity
                style={[styles.button, styles.buttonImport]}
                disabled={importing}
                onPress={handleImport}
              >
                <ThemedText type="smallBold" style={styles.buttonText}>
                  {importing ? 'Mengimpor...' : 'Impor'}
                </ThemedText>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.button, styles.buttonUpload]}
                disabled={importing}
                onPress={handleUpload}
              >
                <ThemedText type="smallBold" style={styles.buttonText}>
                  {importing ? 'Mengunggah...' : 'Unggah File'}
                </ThemedText>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.button, styles.buttonTambah]}
                disabled={importing}
                onPress={handleTambahImport}
              >
                <ThemedText type="smallBold" style={styles.buttonText}>
                  {importing ? 'Menambahkan...' : 'Tambah Tanpa Menimpa'}
                </ThemedText>
              </TouchableOpacity>
            </View>
          </View>

          <View style={[styles.warningCard, { backgroundColor: '#fff3e0' }]}>
            <ThemedText type="smallBold" style={styles.warningTitle}>
              Peringatan Keamanan
            </ThemedText>
            <ThemedText type="small" style={styles.warningText}>
              Cadangan berisi sandi dalam teks biasa (plain text). Jangan membagikannya kepada siapa
              pun dan segera hapus dari clipboard setelah digunakan.
            </ThemedText>
          </View>
        </View>
        {Platform.OS === 'web' && <WebBadge />}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  scrollView: {
    flex: 1,
  },
  contentContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
  },
  container: {
    maxWidth: MaxContentWidth,
  },
  titleContainer: {
    gap: Spacing.three,
    alignItems: 'center',
  },
  sectionTitle: {
    marginBottom: Spacing.one,
  },
  card: {
    borderRadius: Spacing.three,
    padding: Spacing.three,
    marginBottom: Spacing.three,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: Spacing.two,
    marginTop: Spacing.two,
  },
  button: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
    borderRadius: Spacing.two,
  },
  buttonExport: {
    backgroundColor: '#1e7a3e',
  },
  buttonDownload: {
    backgroundColor: '#2e7d32',
  },
  buttonImport: {
    backgroundColor: '#1a5f7a',
  },
  buttonUpload: {
    backgroundColor: '#0277bd',
  },
  buttonTambah: {
    backgroundColor: '#6b5b95',
  },
  buttonText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '600',
  },
  textInput: {
    borderWidth: 1,
    borderColor: '#cccccc',
    borderRadius: Spacing.two,
    padding: Spacing.two,
    fontSize: 12,
    fontFamily: 'monospace',
    minHeight: 120,
    textAlignVertical: 'top',
  },
  message: {
    marginTop: Spacing.two,
    fontSize: 12,
  },
  messageError: {
    color: '#b3261e',
  },
  warningCard: {
    borderRadius: Spacing.two,
    padding: Spacing.two,
    marginTop: Spacing.three,
  },
  warningTitle: {
    marginBottom: Spacing.one,
    color: '#b36b00',
  },
  warningText: {
    color: '#b36b00',
    lineHeight: Spacing.four,
  },
  centerText: {
    textAlign: 'center',
  },
  hint: {
    marginBottom: Spacing.two,
    color: '#666666',
    fontSize: 12,
  },
});
