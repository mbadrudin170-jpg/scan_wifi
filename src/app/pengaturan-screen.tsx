import { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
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
    <ThemedView style={{ flex: 1 }}>
      <SafeAreaView>
        <View>
          <ThemedText>Pengaturan</ThemedText>
        </View>
        <View style={styles.pModeTema}>
          <ThemedText>Mode Tema</ThemedText>
          <Pressable onPress={() => setModalTemaVisible(true)}>
            <ThemedText>{mode}</ThemedText>
          </Pressable>
        </View>

        <Modal
          visible={modalTemaVisible}
          onRequestClose={() => setModalTemaVisible(false)}
          transparent
          animationType="fade"
        >
          <Pressable
            style={styles.modalOverlay}
            onPress={() => setModalTemaVisible(false)}
          >
            <Pressable style={styles.modalBox} onPress={(e) => e.stopPropagation()}>
              <ThemedText type="title">Pilih Tema</ThemedText>
              <View style={styles.modalOpsi}>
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
          </Pressable>
        </Modal>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  pModeTema: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalBox: {
    width: '80%',
    padding: 20,
    borderRadius: 12,
    alignItems: 'center',
  },
  modalOpsi: {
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
