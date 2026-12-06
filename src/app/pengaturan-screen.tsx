import { useState } from 'react';
import { GestureResponderEvent, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useTemaStore, type ThemeMode } from '@/store/tema-store';

export default function PengaturanScreen() {
  const { mode, setMode } = useTemaStore();
  const [modalTemaVisible, setModalTemaVisible] = useState(false);

  const pilihTema = (mode: ThemeMode) => {
    setMode(mode);
    setModalTemaVisible(false);
  };

  return (
    <ThemedView style={styles.stack}>
      <SafeAreaView style={styles.konten}>
        <View>
          <ThemedText>Pengaturan</ThemedText>
        </View>
        <View style={styles.pModeTema}>
          <ThemedText>Mode Tema</ThemedText>
          <Pressable onPress={() => setModalTemaVisible(true)}>
            <ThemedText>{mode}</ThemedText>
          </Pressable>
        </View>

        {modalTemaVisible && (
          <View style={styles.stackAnak}>
            <Pressable style={styles.stackOverlay} onPress={(_e: GestureResponderEvent) => setModalTemaVisible(false)} />
            <Pressable style={styles.stackBox} onPress={(e) => e.stopPropagation()}>
              <ThemedText type="title">Pilih Tema</ThemedText>
              <View style={styles.stackOpsi}>
                <Pressable
                  style={[styles.tombolTema, mode === 'light' && styles.tombolAktif]}
                  onPress={() => pilihTema('light')}
                >
                  <ThemedText>Light</ThemedText>
                </Pressable>
                <Pressable
                  style={[styles.tombolTema, mode === 'dark' && styles.tombolAktif]}
                  onPress={() => pilihTema('dark')}
                >
                  <ThemedText>Dark</ThemedText>
                </Pressable>
                <Pressable
                  style={[styles.tombolTema, mode === 'auto' && styles.tombolAktif]}
                  onPress={() => pilihTema('auto')}
                >
                  <ThemedText>Auto</ThemedText>
                </Pressable>
              </View>
            </Pressable>
          </View>
        )}
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  stack: {
    flex: 1,
    position: 'relative',
  },
  konten: {
    flex: 1,
  },
  pModeTema: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stackAnak: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stackOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  stackBox: {
    width: '80%',
    padding: 20,
    borderRadius: 12,
    alignItems: 'center',
  },
  stackOpsi: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    width: '100%',
    marginTop: 16,
  },
  tombolTema: {
    padding: 8,
    borderWidth: 1,
    borderRadius: 8,
    minWidth: 70,
    alignItems: 'center',
  },
  tombolAktif: {
    backgroundColor: '#e0e0e0',
  },
});
