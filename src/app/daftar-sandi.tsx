import { useEffect, useState } from 'react';
import { FlatList, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getGlobalCandidatePasswords } from '.';

export default function DaftarSandi() {
  const [daftarSandi, setDaftarSandi] = useState<string[]>([]);
  const [selectedSsid, setSelectedSsid] = useState<string>('');
  useEffect(() => {
    const load = async () => {
      const existing = await getGlobalCandidatePasswords();
      setDaftarSandi(existing);
    };
    load();
  }, []);

  return (
    <SafeAreaView>
      <View>
        <TouchableOpacity>
          <Text>Global</Text>
        </TouchableOpacity>
      </View>
      <FlatList
        data={daftarSandi}
        keyExtractor={(item, index) => String(index)}
        renderItem={({ item }) => <Text>{item}</Text>}
      />
    </SafeAreaView>
  );
}
