import { Spacing } from '@/constants/theme';
import type { WifiNetwork } from '@/lib/wifi-scanner';
import { useSandiStore } from '@/store/sandi-store';
import { useState } from 'react';
import { FlatList, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

function GenerateSandi() {
  const daftarWifi = useSandiStore((s) => s.daftarWifi);
  const [dipilih, setDipilih] = useState<WifiNetwork | undefined>(undefined);
  return (
    <SafeAreaView style={{ flex: 1 }}>
      <Text>kopi</Text>
      <FlatList
        style={styles.listWifi}
        data={daftarWifi}
        keyExtractor={(item, index) => item.bssid || item.ssid || String(index)}
        renderItem={({ item }) => (
          <TouchableOpacity
            onPress={() => {
              setDipilih(item);
              console.log(item);
            }}
            style={[
              styles.item,
              { width: '100%' },
              item === dipilih ? { borderColor: '#db1a1a' } : undefined,
            ]}
          >
            <Text>{item.ssid}</Text>
          </TouchableOpacity>
        )}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
      />
      <View style={styles.listTombolOpsi}>
        <TouchableOpacity>
          <Text>kopi</Text>
        </TouchableOpacity>
      </View>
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
  },
});

export default GenerateSandi();
