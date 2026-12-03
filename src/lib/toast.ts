import { toast } from 'sonner-native';

export const showToast = (type: 'success' | 'error' | 'info', text1: string, text2?: string) => {
  if (type === 'error') toast.error(text1, { description: text2 });
  else if (type === 'success') toast.success(text1, { description: text2 });
  else toast.info(text1, { description: text2 });
};
