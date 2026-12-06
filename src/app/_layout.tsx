import { NavigationBar } from 'expo-navigation-bar';
import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import * as SystemUI from 'expo-system-ui';
import { useEffect } from 'react';
import { StatusBar, useColorScheme } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Toaster } from 'sonner-native';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import AppTabs from '@/components/app-tabs';
import { subscribeNativeLogs } from '@/lib/wifi-scanner';
import { useTemaStore } from '@/store/tema-store';

void SplashScreen.preventAutoHideAsync();

export default function TabLayout() {
  const colorScheme = useColorScheme();
  const { mode, loadMode } = useTemaStore();
  console.log({ colorScheme, mode, loadMode });

  useEffect(() => {
    void loadMode();
  }, [loadMode]);

  useEffect(() => {
    const subscription = subscribeNativeLogs((log) => {
      const time = new Date(log.timestamp).toLocaleTimeString();
      const message =
        `[KOTLIN][${log.level}][${time}]` +
        (log.traceId ? `[${log.traceId}]` : '') +
        ` ${log.message}`;
      switch (log.level) {
        case 'ERROR':
          console.error(message);
          break;
        case 'WARN':
          console.warn(message);
          break;
        default:
          console.log(message);
      }
    });
    return () => subscription?.remove();
  }, []);

  void SystemUI.setBackgroundColorAsync(mode === 'dark' ? '#000000' : '#ffffff');

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <StatusBar barStyle={mode === 'dark' ? 'light-content' : 'dark-content'} />
        <NavigationBar style={mode === 'dark' ? 'light' : 'dark'} />
        <AnimatedSplashOverlay />
        <AppTabs />
        <Toaster position="top-center" richColors />
      </GestureHandlerRootView>
    </ThemeProvider>
  );
}
