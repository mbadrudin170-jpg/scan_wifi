import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { useTemaStore, type ThemeMode } from '@/store/tema-store';

export default function PengaturanScreen() {
  const { mode: tema, setMode: settema } = useTemaStore();
  const [modalTemaVisible, setModalTemaVisible] = useState(false);

  const pilihTema = (mode: ThemeMode) => {
    settema(mode);
    setModalTemaVisible(false);
  };

  return (
    <SafeAreaView>
      <View>
        <ThemedText>Pengaturan</ThemedText>
      </View>
      <View style={styles.pModeTema}>
        <ThemedText>Mode Tema</ThemedText>
        <Pressable onPress={() => setModalTemaVisible(true)}>
          <Text>{tema}</Text>
        </Pressable>
      </View>

      <Modal
        visible={modalTemaVisible}
        onRequestClose={() => setModalTemaVisible(false)}
        transparent
        animationType="fade"
      >
        <Pressable style={styles.modalOverlay} onPress={() => setModalTemaVisible(false)}>
          <Pressable style={styles.modalBox} onPress={e => e.stopPropagation()}>
            <ThemedText type="title">Pilih Tema</ThemedText>
            <View style={styles.modalOpsi}>
              <Pressable
                style={[styles.tombolTema, tema === 'light' && styles.tombolAktif]}
                onPress={() => pilihTema('light')}
              >
                <ThemedText>Light</ThemedText>
              </Pressable>
              <Pressable
                style={[styles.tombolTema, tema === 'dark' && styles.tombolAktif]}
                onPress={() => pilihTema('dark')}
              >
                <ThemedText>Dark</ThemedText>
              </Pressable>
              <Pressable
                style={[styles.tombolTema, tema === 'auto' && styles.tombolAktif]}
                onPress={() => pilihTema('auto')}
              >
                <ThemedText>Auto</ThemedText>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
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
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  modalBox: {
    width: '80%',
    backgroundColor: '#fff',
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
