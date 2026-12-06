import { MaterialIcons } from '@expo/vector-icons';
import { FlashList } from '@shopify/flash-list';
import { memo, useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { SandiWifiModel, TipeSandi, useSandiStore } from '@/store/sandi-store';
import { useWifiStore, WifiModel } from '@/store/wifi-store';

type TombolProps = {
  label: string;
  onPress: () => void;
  selected?: boolean;
};

const Tombol = memo(({ label, onPress, selected = false }: TombolProps) => {
  const tombolStyle = selected ? styles.tombolSelected : styles.tombol;
  return (
    <TouchableOpacity style={tombolStyle} onPress={onPress}>
      <ThemedText style={[styles.teks, selected && styles.teksSelected]}>{label}</ThemedText>
    </TouchableOpacity>
  );
});

export default function DaftarSandi() {
  const [daftarSandi, setDaftarSandi] = useState<SandiWifiModel[] | null>(null);
  const [selectedSsid, setSelectedSsid] = useState<WifiModel | null>(null);
  const daftarWifi = useWifiStore((s) => s.daftarWifi);
  const loadSandiStore = useSandiStore((s) => s.loadSandiStore);
  const loadWifiStore = useWifiStore((s) => s.loadWifiStore);

  const ambilSandiByIdSsid = useSandiStore((s) => s.getSandiByIdSsid);
  const getSandiByTipe = useSandiStore((s) => s.getSandiByTipe);

  const deletePassword = (wifi: WifiModel | null, password: string) => {
    Alert.alert('Hapus sandi', `Hapus "${password}"?`, [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus',
        style: 'destructive',
        onPress: async () => {
          if (wifi) {
            await hapusSatuSandiSsid(wifi, password);
          } else {
            await setHapusSatuSandiGlobal(password);
          }
        },
      },
    ]);
  };
  console.log({ daftarSandi });

  useEffect(() => {
    loadWifiStore;
  }, [loadWifiStore]);

  useEffect(() => {
    loadSandiStore;
  }, [loadSandiStore]);

  useEffect(() => {
    const init = async () => {
      try {
        const daftar = selectedSsid;
        if (!daftar) {
          const hasil = getSandiByTipe(TipeSandi.Global);
          setDaftarSandi(hasil);
          return;
        }
        const hasil = ambilSandiByIdSsid(selectedSsid.id);
        setDaftarSandi(hasil);
        console.log({ hasil });
      } catch (error) {
        console.log('Gagal memuat sandi:', error);
      }
    };

    void init();
  }, [selectedSsid]);

  return (
    <SafeAreaView style={{ flex: 1 }} edges={['top', 'left', 'right']}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.scrollRow}
        contentContainerStyle={styles.tombolRow}
      >
        <Tombol
          label={'Global'}
          selected={!selectedSsid}
          onPress={() => {
            setSelectedSsid(null);
          }}
        />
        {daftarWifi.map((wifi) => (
          <Tombol
            key={wifi.id}
            label={wifi.ssid}
            selected={selectedSsid === wifi}
            onPress={() => {
              setSelectedSsid(wifi);
            }}
          />
        ))}
      </ScrollView>
      <FlashList
        data={daftarSandi}
        keyExtractor={(index) => String(index)}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <ThemedText style={styles.emptyText}>Belum ada sandi tersimpan.</ThemedText>
        }
        renderItem={({ item }) => (
          <View style={styles.itemCard}>
            <ThemedText style={styles.itemText}>{item.sandi}</ThemedText>
            <TouchableOpacity
              onPress={() => deletePassword(selectedSsid, item)}
              style={styles.deleteButton}
            >
              <MaterialIcons name="delete" size={24} color="#dc3545" />
            </TouchableOpacity>
          </View>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  tombol: {
    paddingVertical: 4,
    paddingHorizontal: 16,
    marginVertical: 0,
    backgroundColor: '#e0e0e0',
    borderRadius: 6,
  },
  tombolSelected: {
    paddingVertical: 4,
    paddingHorizontal: 16,
    marginVertical: 0,
    backgroundColor: '#007aff',
    borderRadius: 6,
  },
  scrollRow: {
    flexGrow: 0,
    paddingVertical: 0,
    borderBottomWidth: 1,
    borderBottomColor: '#d0d0d0',
  },
  tombolRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    gap: 4,
  },
  listContent: {
    padding: 16,
  },
  itemText: {
    fontSize: 16,
    color: '#000000',
  },
  emptyText: {
    textAlign: 'center',
    color: '#666666',
    fontSize: 14,
  },
  itemCard: {
    backgroundColor: '#f2f2f2',
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#d0d0d0',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  deleteButton: {
    padding: 4,
  },
  separator: {
    height: 1,
    backgroundColor: '#d0d0d0',
  },
  teks: {
    color: '#000000',
    fontSize: 16,
  },
  teksSelected: {
    color: '#ffffff',
  },
});
