import { Redirect } from 'expo-router';
import { useSession } from '@/contexts/SessionContext';

export default function Index() {
  const session = useSession();
  if (session.status === 'loading') return null;
  if (session.scope) return <Redirect href="/(tabs)/home" />;
  return <Redirect href={session.onboardingSeen ? '/(auth)/welcome' : '/(auth)/onboarding'} />;
}
