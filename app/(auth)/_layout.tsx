import { Stack } from 'expo-router';
import { View } from 'react-native';
import { OnboardingGate } from '@/src/features/onboarding/components/OnboardingGate';

export default function AuthLayout() {
  return (
    <View style={{ flex: 1 }}>
      <Stack screenOptions={{ headerShown: false, gestureEnabled: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="phone" />
        <Stack.Screen name="register" />
      </Stack>
      {/* Premier lancement : etapes d'autorisation PAR-DESSUS l'accueil,
          avant la connexion (voir architecture/onboarding.md). */}
      <OnboardingGate />
    </View>
  );
}
