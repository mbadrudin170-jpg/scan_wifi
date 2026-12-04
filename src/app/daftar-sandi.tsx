import { useEffect, useState } from 'react';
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
  const [selectedSsid, setSelectedSsid] = useState<string>('');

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

  useEffect(() => {
    const loadPasswords = async () => {
      if (!selectedSsid) {
        setDaftarSandi([]);
        return;
      }
      const existing = await getCandidatePasswords(selectedSsid);
      setDaftarSandi(existing);
    };
    void loadPasswords();
  }, [selectedSsid]);
  return (
    <SafeAreaView style={{ flex: 1 }}>
      {' '}
      <View>
        <Tombol label={'Global'} onPress={() => setSelectedSsid('')} />
        {daftarSsids.map((ssid) => (
          <Tombol key={ssid} label={ssid} onPress={() => setSelectedSsid(ssid)} />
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
