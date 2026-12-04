import { useCallback, useEffect, useState } from 'react';
import { FlatList, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  getAllCandidateSsids,
  getCandidatePasswords,
  getGlobalCandidatePasswords,
} from '@/lib/storage';

type TombolProps = {
  label: string;
  onPress: () => void;
};
const Tombol = ({ label, onPress }: TombolProps) => (
  <TouchableOpacity onPress={onPress}>
    <Text>{label}</Text>
  </TouchableOpacity>
);

export default function DaftarSandi() {
  const [daftarSsids, setDaftarSsids] = useState<string[]>([]);
  const [daftarSandi, setDaftarSandi] = useState<string[]>([]);

  useEffect(() => {
    const loadSsids = async () => {
      const ssids = await getAllCandidateSsids();
      setDaftarSsids(ssids);
    };
    void loadSsids();
  }, []);

  useEffect(() => {
    const load = async () => {
      const existing = await getGlobalCandidatePasswords();
      setDaftarSandi(existing);
    };
    void load();
  }, []);

  const handleSandi = useCallback(async (ssid: string | null) => {
    try {
      if (!ssid) {
        const existing = await getGlobalCandidatePasswords();
        setDaftarSandi(existing);
        return;
      }
      const passwords = await getCandidatePasswords(ssid);
      setDaftarSandi(passwords);
    } catch (error) {
      console.log('Gagal memuat sandi:', error);
    }
  }, []);

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <View>
        <Tombol
          label={'Global'}
          onPress={() => {
            void handleSandi(null);
          }}
        />
        {daftarSsids.map((ssid) => (
          <Tombol
            key={ssid}
            label={ssid}
            onPress={() => {
              void handleSandi(ssid);
            }}
          />
        ))}
      </View>
      <FlatList
        data={daftarSandi}
        keyExtractor={(item, index) => String(index)}
        renderItem={({ item }) => <Text>{item}</Text>}
      />
    </SafeAreaView>
  );
}
