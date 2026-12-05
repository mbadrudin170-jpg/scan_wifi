import { FlashList } from '@shopify/flash-list';
import { memo, useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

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
      <Text style={styles.teks}>{label}</Text>
    </TouchableOpacity>
  );
});

export default function DaftarSandi() {
  const [daftarSsids, setDaftarSsids] = useState<string[]>([]);
  const [daftarSandi, setDaftarSandi] = useState<string[]>([]);
  const [selectedSsid, setSelectedSsid] = useState<string | null>(null);
  const daftarSandiGlobal = useSandiStore((s) => s.daftarSandiGlobal);
  const loadSandiStore = useSandiStore((s) => s.loadSandiStore);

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
      void handleSandi(null);
    };
    void init();
  }, [loadSandiStore]);

  const handleSandi = useCallback(async (ssid: string | null) => {
    try {
      if (!ssid) {
        setDaftarSandi(daftarSandiGlobal);
        console.log({ daftarSandiGlobal });
        return;
      }
      const passwords = await getCandidatePasswords(ssid);
      setDaftarSandi(passwords);
      console.log({ passwords });
    } catch (error) {
      console.log('Gagal memuat sandi:', error);
    }
  }, []);

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <View>
        <Tombol
          label={'Global'}
          selected={!selectedSsid}
          onPress={() => {
            setSelectedSsid(null);
            void handleSandi(null);
          }}
        />
        {daftarSsids.map((ssid) => (
          <Tombol
            key={ssid}
            label={ssid}
            selected={selectedSsid === ssid}
            onPress={() => {
              setSelectedSsid(ssid);
              void handleSandi(ssid);
            }}
          />
        ))}
      </View>
      <FlashList
        data={daftarSandi}
        keyExtractor={(item, index) => String(index)}
        renderItem={({ item }) => <Text>{item}</Text>}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  tombol: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    marginVertical: 4,
    backgroundColor: '#e0e0e0',
    borderRadius: 6,
  },
  tombolSelected: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    marginVertical: 4,
    backgroundColor: '#007aff',
    borderRadius: 6,
  },
  teks: {
    color: '#000000',
    fontSize: 16,
  },
});
