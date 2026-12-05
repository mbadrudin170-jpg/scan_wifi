import { toast } from 'sonner-native';

export const showToast = (type: 'success' | 'error' | 'info', text1: string, text2?: string) => {
  console.log('[showToast] dipanggil', { type, text1, text2 });
  const options = { description: text2, duration: 2000 };
  if (type === 'error') toast.error(text1, options);
  else if (type === 'success') toast.success(text1, options);
  else toast.info(text1, options);
  console.log('[showToast] toast dipanggil');
};
