import { useState } from 'react';
import { StyleSheet, Switch, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';

export default function PengaturanScreen() {
  const [tema, settema] = useState('');
  return (
    <SafeAreaView>
      <View>
        <ThemedText>Pengaturan</ThemedText>
      </View>
      <View>
        <ThemedText>Mode Tema</ThemedText>
        <Switch />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  pModeTema: {
    flexDirection: 'row',
  },
});
