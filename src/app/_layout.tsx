import { useEffect } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { AuthProvider, useAuth } from '../lib/auth-context';
import { COLORS } from '../lib/constants';
import { SplashScreenView } from '../components/SplashScreen';

function NavigationGuard() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const segments = useSegments();

  useEffect(() => {
    if (loading) return;
    const inAuthGroup = segments[0] === '(auth)';
    const inTabsGroup = segments[0] === '(tabs)';

    if (!user && !inAuthGroup && segments[0] !== undefined) {
      // Not logged in and not on landing or auth — go home (landing)
      router.replace('/');
    } else if (user && !user.onboardingDone && segments[0] !== '(auth)') {
      router.replace('/(auth)/onboarding');
    } else if (user && user.onboardingDone && (inAuthGroup || segments[0] === undefined || segments[0] === '')) {
      router.replace('/(tabs)/');
    }
  }, [user, loading, segments]);

  if (loading) {
    return <SplashScreenView />;
  }

  return null;
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <AuthProvider>
          <NavigationGuard />
          <StatusBar style="light" backgroundColor={COLORS.bg} />
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: COLORS.bg },
              animation: 'slide_from_right',
            }}
          >
            <Stack.Screen name="index" />
            <Stack.Screen name="(auth)" />
            <Stack.Screen name="(tabs)" />
          </Stack>
        </AuthProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
