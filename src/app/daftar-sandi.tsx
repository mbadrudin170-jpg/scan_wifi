import { useEffect, useState } from 'react';
import { FlatList, Text, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getGlobalCandidatePasswords } from '.';

export default function DaftarSandi() {
  const [daftarSandi, setDaftarSandi] = useState<string[]>([]);

  useEffect(() => {
    const load = async () => {
      const existing = await getGlobalCandidatePasswords();
      setDaftarSandi(existing);
    };
    load();
  }, []);

  return (
    <SafeAreaView>
      <TouchableOpacity>
        <Text>Global</Text>
      </TouchableOpacity>
      <FlatList data={undefined} />
    </SafeAreaView>
  );
}
