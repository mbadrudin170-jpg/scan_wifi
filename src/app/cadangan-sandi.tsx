import * as Clipboard from 'expo-clipboard';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as SecureStore from 'expo-secure-store';
import * as Sharing from 'expo-sharing';
import { useEffect, useState } from 'react';
import { Platform, ScrollView, StyleSheet, TextInput, TouchableOpacity } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { WebBadge } from '@/components/web-badge';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { filterSandiMinPanjang, parseStringArray } from '@/lib/pembuat-sandi';
import { GLOBAL_CANDIDATES_KEY } from '@/lib/storage';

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
  const [message, setMessage] = useState<string | null>(null);
  const [messageType, setMessageType] = useState<'success' | 'error' | 'info'>('info');
  const [candidateCount, setCandidateCount] = useState(0);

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

  const loadCount = async () => {
    try {
      const raw = await SecureStore.getItemAsync(GLOBAL_CANDIDATES_KEY);
      const arr = parseStringArray(raw);
      setCandidateCount(arr.length);
    } catch {
      setCandidateCount(0);
    }
  };
  useEffect(() => {
    void loadCount();
  }, []);
  const handleExport = async () => {
    setExporting(true);
    setMessage(null);
    try {
      const raw = await SecureStore.getItemAsync(GLOBAL_CANDIDATES_KEY);
      if (!raw) {
        setMessage('Tidak ada sandi tersimpan untuk diekspor');
        setMessageType('info');
        return;
      }
      await Clipboard.setStringAsync(raw);
      setMessage('Berhasil menyalin cadangan sandi ke clipboard');
      setMessageType('success');
    } catch (err) {
      setMessage('Gagal menyalin cadangan: ' + (err instanceof Error ? err.message : String(err)));
      setMessageType('error');
    } finally {
      setExporting(false);
    }
  };

  const handleImport = async () => {
    if (!jsonText.trim()) {
      setMessage('Masukkan JSON cadangan terlebih dahulu');
      setMessageType('error');
      return;
    }
    setImporting(true);
    setMessage(null);
    try {
      const parsed = parseStringArray(jsonText);
      if (parsed.length === 0) {
        setMessage('Format JSON tidak valid. Harus berupa array string.');
        setMessageType('error');
        return;
      }
      const valid = filterSandiMinPanjang(parsed);
      const existing = parseStringArray(await SecureStore.getItemAsync(GLOBAL_CANDIDATES_KEY));
      const gabungan = [...existing, ...valid];
      const unik = Array.from(new Set(gabungan));
      await SecureStore.setItemAsync(GLOBAL_CANDIDATES_KEY, JSON.stringify(unik));
      setCandidateCount(unik.length);
      setJsonText('');
      setMessage(`Berhasil mengimpor ${valid.length} sandi (total ${unik.length})`);
      setMessageType('success');
    } catch (err) {
      setMessage('Gagal mengimpor: ' + (err instanceof Error ? err.message : String(err)));
      setMessageType('error');
    } finally {
      setImporting(false);
    }
  };
  const handleDownload = async () => {
    setExporting(true);
    setMessage(null);
    try {
      const raw = await SecureStore.getItemAsync(GLOBAL_CANDIDATES_KEY);
      if (!raw) {
        setMessage('Tidak ada sandi tersimpan untuk diunduh');
        setMessageType('info');
        return;
      }
      const fileName = `cadangan-sandi-${new Date().toISOString().slice(0, 10)}.json`;
      const fileUri = `${FileSystem.documentDirectory}${fileName}`;
      await FileSystem.writeAsStringAsync(fileUri, raw, { encoding: FileSystem.EncodingType.UTF8 });
      const isAvailable = await Sharing.isAvailableAsync();
      if (!isAvailable) {
        setMessage('Fitur berbagi file tidak tersedia di perangkat ini');
        setMessageType('error');
        return;
      }
      await Sharing.shareAsync(fileUri, {
        mimeType: 'application/json',
        dialogTitle: 'Simpan Cadangan Sandi',
        UTI: 'public.json',
      });
      setMessage('File cadangan berhasil dibuat');
      setMessageType('success');
    } catch (err) {
      setMessage('Gagal mengunduh cadangan: ' + (err instanceof Error ? err.message : String(err)));
      setMessageType('error');
    } finally {
      setExporting(false);
    }
  };

  const handleUpload = async () => {
    setImporting(true);
    setMessage(null);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'application/json',
        copyToCacheDirectory: true,
      });
      if (result.canceled) {
        setMessage('Pemilihan file dibatalkan');
        setMessageType('info');
        return;
      }
      if (result.assets.length === 0) {
        setMessage('Tidak ada file yang dipilih');
        setMessageType('error');
        return;
      }
      const asset = result.assets[0];
      const content = await FileSystem.readAsStringAsync(asset.uri, {
        encoding: FileSystem.EncodingType.UTF8,
      });
      const parsed = parseStringArray(content);
      if (parsed.length === 0) {
        setMessage('Format JSON tidak valid. Harus berupa array string.');
        setMessageType('error');
        return;
      }
      const valid = filterSandiMinPanjang(parsed);
      const existing = parseStringArray(await SecureStore.getItemAsync(GLOBAL_CANDIDATES_KEY));
      const gabungan = [...existing, ...valid];
      const unik = Array.from(new Set(gabungan));
      await SecureStore.setItemAsync(GLOBAL_CANDIDATES_KEY, JSON.stringify(unik));
      setCandidateCount(unik.length);
      setMessage(`Berhasil mengimpor ${valid.length} sandi dari file (total ${unik.length})`);
      setMessageType('success');
    } catch (err) {
      setMessage(
        'Gagal mengunggah cadangan: ' + (err instanceof Error ? err.message : String(err))
      );
      setMessageType('error');
    } finally {
      setImporting(false);
    }
  };

  const handleTambahImport = async () => {
    if (!jsonText.trim()) {
      setMessage('Masukkan JSON sandi yang ingin ditambahkan terlebih dahulu');
      setMessageType('error');
      return;
    }
    setImporting(true);
    setMessage(null);
    try {
      const parsed = parseStringArray(jsonText);
      if (parsed.length === 0) {
        setMessage('Format JSON tidak valid. Harus berupa array string.');
        setMessageType('error');
        return;
      }
      const valid = filterSandiMinPanjang(parsed);
      const existing = parseStringArray(await SecureStore.getItemAsync(GLOBAL_CANDIDATES_KEY));
      const gabungan = [...existing, ...valid];
      const unik = Array.from(new Set(gabungan));
      await SecureStore.setItemAsync(GLOBAL_CANDIDATES_KEY, JSON.stringify(unik));
      setCandidateCount(unik.length);
      setJsonText('');
      setMessage(`Berhasil menambahkan ${valid.length} sandi (total ${unik.length})`);
      setMessageType('success');
    } catch (err) {
      setMessage('Gagal menambahkan: ' + (err instanceof Error ? err.message : String(err)));
      setMessageType('error');
    } finally {
      setImporting(false);
    }
  };

  return (
    <ScrollView
      style={[styles.scrollView, { backgroundColor: theme.background }, contentPlatformStyle]}
      contentInset={insets}
      contentContainerStyle={styles.contentContainer}
    >
      <ThemedView style={styles.container}>
        <ThemedView style={styles.titleContainer}>
          <ThemedText type="subtitle">Cadangan Sandi</ThemedText>
          <ThemedText style={styles.centerText} themeColor="textSecondary">
            Ekspor dan impor sandi Wi-Fi yang tersimpan
          </ThemedText>
        </ThemedView>

        <ThemedView style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
          <ThemedText type="smallBold" style={styles.sectionTitle}>
            Jumlah sandi tersimpan: {candidateCount}
          </ThemedText>
          <ThemedView style={styles.buttonRow}>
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
          </ThemedView>
          {message && (
            <ThemedText
              type="small"
              style={[styles.message, messageType === 'error' && styles.messageError]}
            >
              {message}
            </ThemedText>
          )}
        </ThemedView>

        <ThemedView style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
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
          <ThemedView style={styles.buttonRow}>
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
          </ThemedView>
        </ThemedView>

        <ThemedView style={[styles.warningCard, { backgroundColor: '#fff3e0' }]}>
          <ThemedText type="smallBold" style={styles.warningTitle}>
            Peringatan Keamanan
          </ThemedText>
          <ThemedText type="small" style={styles.warningText}>
            Cadangan berisi sandi dalam teks biasa (plain text). Jangan membagikannya kepada siapa
            pun dan segera hapus dari clipboard setelah digunakan.
          </ThemedText>
        </ThemedView>
      </ThemedView>
      {Platform.OS === 'web' && <WebBadge />}
    </ScrollView>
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
    flexGrow: 1,
  },
  titleContainer: {
    gap: Spacing.three,
    alignItems: 'center',
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.six,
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
