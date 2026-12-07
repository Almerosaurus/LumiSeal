import { Redirect } from 'expo-router';
import { LoadingState, ScreenContainer } from '@/components/ui';
import { useAuthStore } from '@/store/useAuthStore';

export default function EntryScreen() {
  const status = useAuthStore((state) => state.status);

  if (status === 'restoring') {
    return (
      <ScreenContainer>
        <LoadingState message="Memulihkan sesi LumiSeal..." />
      </ScreenContainer>
    );
  }

  return <Redirect href={status === 'signedIn' ? '/(tabs)' : '/login'} />;
}
