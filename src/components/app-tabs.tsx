import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import {
  GestureResponderEvent,
  Platform,
  Pressable,
  StyleProp,
  useColorScheme,
  ViewStyle,
} from 'react-native';

import { Colors } from '@/constants/theme';
import { useTemaStore } from '@/store/tema-store';

type TabButtonProps = {
  focused?: boolean;
  color?: string;
  onPress?: (e: GestureResponderEvent) => void;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  [key: string]: unknown;
};

function TabButton({ focused, color, onPress, children, style }: TabButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      style={[
        {
          alignItems: 'center',
          justifyContent: 'center',
          flex: 1,
          paddingVertical: 10,
        },
        focused && {
          backgroundColor: Platform.OS === 'android' ? 'transparent' : undefined,
        },
        style,
      ]}
    >
      {children}
    </Pressable>
  );
}

export default function AppTabs() {
  const { mode } = useTemaStore();
  const systemScheme = useColorScheme();
  const scheme = mode === 'auto' ? (systemScheme === 'dark' ? 'dark' : 'light') : mode;
  const colors = Colors[scheme];

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: { backgroundColor: colors.background },
        tabBarLabelStyle: { color: colors.text },
        tabBarActiveTintColor: colors.text,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarShowLabel: true,
        tabBarButton: TabButton,
        lazy: true,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ focused, color, size }) => (
            <Ionicons name="home" size={size} color={String(color ?? colors.text)} />
          ),
        }}
      />
      <Tabs.Screen
        name="cadangan-sandi"
        options={{
          title: 'Cadangan Sandi',
          tabBarIcon: ({ focused, color, size }) => (
            <Ionicons name="navigate" size={size} color={String(color ?? colors.text)} />
          ),
        }}
      />
      <Tabs.Screen
        name="generate-sandi"
        options={{
          title: 'Generate Sandi',
          tabBarIcon: ({ focused, color, size }) => (
            <Ionicons name="key" size={size} color={String(color ?? colors.text)} />
          ),
        }}
      />
      <Tabs.Screen
        name="daftar-sandi"
        options={{
          title: 'Daftar Sandi',
          tabBarIcon: ({ focused, color, size }) => (
            <Ionicons name="list" size={size} color={String(color ?? colors.text)} />
          ),
        }}
      />
      <Tabs.Screen
        name="pengaturan-screen"
        options={{
          title: 'Pengaturan',
          tabBarIcon: ({ focused, color, size }) => (
            <Ionicons name="settings" size={size} color={String(color ?? colors.text)} />
          ),
        }}
      />
    </Tabs>
  );
}
