/**
 * Learn more about light and dark modes:
 * https://docs.expo.dev/guides/color-schemes/
 */

import { useColorScheme } from 'react-native';

import { Colors } from '@/constants/theme';
import { useTemaStore } from '@/store/tema-store';

export function useTheme() {
  const { mode } = useTemaStore();
  const systemScheme = useColorScheme();
  if (mode === 'auto') {
    return systemScheme === 'dark' ? Colors.dark : Colors.light;
  }
  return Colors[mode];
}
