import type { WifiNetwork } from '@/lib/wifi-scanner';
import { useSandiStore } from '@/store/sandi-store';
import { useState } from 'react';
import { FlatList, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function GenerateSandi() {
  const daftarWifi = useSandiStore((s) => s.daftarWifi);
  const [dipilih, setDipilih] = useState<WifiNetwork | undefined>(undefined);
  return (
    <SafeAreaView style={{ flex: 1 }}>
      <View>
        <Text>kopi</Text>
        <FlatList
          data={daftarWifi}
          keyExtractor={(item) => item.bssid || item.ssid}
          renderItem={({ item }) => (
            <TouchableOpacity
              onPress={() => setDipilih(item)}
              style={(styles.item, { borderColor: item === dipilih ? '#110101' : null })}
            >
              <Text>{item.ssid}</Text>
            </TouchableOpacity>
          )}
        />
      </View>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  item: {},
});
