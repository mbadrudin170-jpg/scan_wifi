import { MaterialIcons } from '@expo/vector-icons';
import { FlashList } from '@shopify/flash-list';
import { memo, useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { getAllCandidateSsids, getCandidatePasswords } from '@/lib/storage';
import { useSandiStore } from '@/store/sandi-store';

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
  const [daftarSsids, setDaftarSsids] = useState<string[]>([]);
  const [daftarSandi, setDaftarSandi] = useState<string[]>([]);
  const [selectedSsid, setSelectedSsid] = useState<string | null>(null);
  const daftarSandiGlobal = useSandiStore((s) => s.daftarSandiGlobal);
  const loadSandiStore = useSandiStore((s) => s.loadSandiStore);
  const setHapusSatuSandiGlobal = useSandiStore((s) => s.setHapusSatuSandiGlobal);
  const hapusSatuSandiSsid = useSandiStore((s) => s.hapusSatuSandiSsid);

  const deletePassword = (ssid: string | null, password: string) => {
    Alert.alert('Hapus sandi', `Hapus "${password}"?`, [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus',
        style: 'destructive',
        onPress: async () => {
          if (ssid) {
            await hapusSatuSandiSsid(ssid, password);
          } else {
            await setHapusSatuSandiGlobal(password);
          }
        },
      },
    ]);
  };
  console.log({ daftarSandiGlobal, daftarSandi, daftarSsids });

  useEffect(() => {
    const loadSsids = async () => {
      const ssids = await getAllCandidateSsids();
      setDaftarSsids(ssids);
    };
    void loadSsids();
  }, []);

  useEffect(() => {
    const init = async () => {
      await loadSandiStore();
    };
    void init();
  }, [loadSandiStore]);

  useEffect(() => {
    const init = async () => {
      try {
        const daftar = selectedSsid;
        if (!daftar) {
          setDaftarSandi(daftarSandiGlobal);
          console.log({ daftarSandiGlobal });
          return;
        }
        const passwords = await getCandidatePasswords(daftar);
        setDaftarSandi(passwords);
        console.log({ passwords });
      } catch (error) {
        console.log('Gagal memuat sandi:', error);
      }
    };

    void init();
  }, [selectedSsid, daftarSandiGlobal]);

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
        {daftarSsids.map((ssid) => (
          <Tombol
            key={ssid}
            label={ssid}
            selected={selectedSsid === ssid}
            onPress={() => {
              setSelectedSsid(ssid);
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
            <ThemedText style={styles.itemText}>{item}</ThemedText>
            <TouchableOpacity onPress={() => deletePassword(selectedSsid, item)} style={styles.deleteButton}>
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
