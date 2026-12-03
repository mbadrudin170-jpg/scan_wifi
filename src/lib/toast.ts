import Toast from 'react-native-toast-message';

export const showToast = (type: 'success' | 'error' | 'info', text1: string, text2?: string) => {
  console.log('[showToast] dipanggil', { type, text1, text2 });
  try {
    Toast.show({
      type,
      text1,
      text2,
      position: 'top',
      visibilityTime: 3000,
      autoHide: true,
    });
    console.log('[showToast] Toast.show dipanggil');
  } catch (e) {
    console.error('[showToast] error', e);
  }
};
