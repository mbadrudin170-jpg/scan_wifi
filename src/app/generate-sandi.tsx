import { FlashList } from '@shopify/flash-list';
import { useState } from 'react';
import { StyleSheet, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { prosesDaftarSandi } from '@/lib/pembuat-sandi';
import {
  getCandidatePasswords,
  getGlobalCandidatePasswords,
  saveCandidatePasswords,
  saveGlobalCandidatePasswords,
} from '@/lib/storage';
import { showToast } from '@/lib/toast';
import type { WifiNetwork } from '@/lib/wifi-scanner';
import { useSandiStore } from '@/store/sandi-store';

enum OpsiGenerate {
  Global = 'global',
  Ssid = 'ssid',
}

type WifiItemProps = {
  item: WifiNetwork;
  onPress: () => void;
  isSelected: boolean;
};

const WifiItem = ({ item, onPress, isSelected }: WifiItemProps) => (
  <TouchableOpacity
    onPress={onPress}
    style={[
      styles.item,
      { width: '100%' },
      isSelected ? { borderColor: '#db1a1a', borderWidth: 2 } : undefined,
    ]}
  >
    <ThemedText>{item.ssid}</ThemedText>
  </TouchableOpacity>
);

export default function GenerateSandi() {
  const daftarWifi = useSandiStore((s) => s.daftarWifi);
  const setTambahSandiGlobal = useSandiStore((s) => s.setTambahSandiGlobal);
  const [dipilih, setDipilih] = useState<WifiNetwork | undefined>(undefined);
  const [sandi, setSandi] = useState('');
  const [dafatrSandi, setDaftarSandi] = useState<string[]>([]);
  const [tabOpsi, setTabOpsi] = useState<OpsiGenerate>(OpsiGenerate.Global);
  const handleSimpan = async () => {
    if (tabOpsi === OpsiGenerate.Global) {
      // Simpan ke Global (semua Wi-Fi) melalui store
      await setTambahSandiGlobal(dafatrSandi);
      showToast('success', 'Sandi berhasil ditambahkan ke global');
    } else {
      // Simpan per SSID (hanya Wi-Fi yang dipilih)
      if (!dipilih) {
        showToast('error', 'Tidak ada Wi-Fi yang dipilih');
        return;
      }
      const existing = await getCandidatePasswords(dipilih.ssid);
      const merged = [...existing, ...dafatrSandi];
      const unique = Array.from(new Set(merged));
      await saveCandidatePasswords(dipilih.ssid, unique);
      showToast('success', `Sandi berhasil ditambahkan ke ${dipilih.ssid}`);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1 }} edges={['top', 'right', 'left']}>
      <FlashList
        style={styles.listWifi}
        data={daftarWifi}
        keyExtractor={(item, index) => item.bssid || item.ssid || String(index)}
        extraData={dipilih}
        renderItem={({ item }) => (
          <WifiItem
            item={item}
            onPress={() => setDipilih(item)}
            isSelected={dipilih?.bssid === item.bssid}
          />
        )}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListFooterComponent={
          <>
            <View style={styles.tabOpsi}>
              <TouchableOpacity
                style={[
                  styles.tombolOpsi,
                  tabOpsi === OpsiGenerate.Global && { backgroundColor: '#e3f2fd' },
                ]}
                onPress={() => setTabOpsi(OpsiGenerate.Global)}
              >
                <ThemedText style={styles.tombolOpsiText}>Global</ThemedText>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.tombolOpsi,
                  tabOpsi === OpsiGenerate.Ssid && { backgroundColor: '#e3f2fd' },
                ]}
                onPress={() => setTabOpsi(OpsiGenerate.Ssid)}
              >
                <ThemedText style={styles.tombolOpsiText}>SSID</ThemedText>
              </TouchableOpacity>
            </View>
            <View>
              <TextInput
                style={styles.input}
                value={sandi}
                onChangeText={setSandi}
                placeholder="Masukkan sandi"
                autoCapitalize="none"
              />
              <TouchableOpacity
                style={styles.button}
                onPress={() => {
                  if (!sandi.trim()) {
                    showToast('error', 'Sandi tidak boleh kosong');
                    return;
                  }
                  const hasil = prosesDaftarSandi(sandi);
                  setDaftarSandi(hasil);
                }}
              >
                <ThemedText style={styles.buttonText}>Generate</ThemedText>
              </TouchableOpacity>
            </View>
            <FlashList
              data={dafatrSandi}
              keyExtractor={(index) => String(index)}
              renderItem={({ item }) => <ThemedText style={styles.hasilSandi}>{item}</ThemedText>}
              extraData={dafatrSandi}
            />
            {dafatrSandi.length > 0 && (
              <TouchableOpacity
                style={styles.buttonSimpan}
                onPress={handleSimpan}
              >
                <ThemedText style={styles.buttonText}>Simpan</ThemedText>
              </TouchableOpacity>
            )}
          </>
        }
      />
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  listWifi: {
    flex: 1,
    paddingHorizontal: Spacing.two,
  },
  item: {
    padding: 12,
    borderWidth: 1, // <-- tambahkan ini
    borderColor: 'transparent', // <-- default transparan
    backgroundColor: '#ffffff',
  },
  separator: {
    height: 8,
    width: '100%',
    backgroundColor: '#f5f5f5',
  },
  listTombolOpsi: {
    width: '100%',
    flexDirection: 'row',
  },
  input: {
    padding: 12,
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 8,
    backgroundColor: '#f9f9f9',
    fontSize: 16,
    marginBottom: 8,
  },
  button: {
    backgroundColor: '#007AFF',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 8,
  },
  buttonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  hasilSandi: {
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
    backgroundColor: '#ffffff',
  },
  buttonSimpan: {
    backgroundColor: '#28A745',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 8,
  },
  tabOpsi: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    marginBottom: 12,
    gap: 8,
  },
  tombolOpsi: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 6,
    backgroundColor: '#f9f9f9',
    alignItems: 'center',
  },
  tombolOpsiText: {
    fontSize: 14,
    color: '#333333',
  },
});
