import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { TextInput } from 'react-native-paper';
import {
  AppButton,
  AppCard,
  Mascot,
  ScreenContainer,
} from '@/components/ui';
import { useAuthStore } from '@/store/useAuthStore';
import { colors, layout, spacing, typography } from '@/theme';
import {
  normalizeEmail,
  validateRegistrationForm,
  type AuthFormErrors,
} from '@/utils/auth';

export default function RegisterScreen() {
  const router = useRouter();
  const signUp = useAuthStore((state) => state.signUp);
  const isSubmitting = useAuthStore((state) => state.isSubmitting);
  const authError = useAuthStore((state) => state.error);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<AuthFormErrors>({});

  const handleRegister = async () => {
    const nextErrors = validateRegistrationForm(name, email, password);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const succeeded = await signUp(name.trim(), normalizeEmail(email), password);
    if (succeeded) router.replace('/(tabs)');
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScreenContainer
        scroll
        edges={['top', 'bottom', 'left', 'right']}
        contentContainerStyle={styles.content}>
        <View style={styles.hero}>
          <Mascot size="md" />
          <Text style={styles.title}>Buat akun LumiSeal</Text>
          <Text style={styles.subtitle}>
            Simpan sesi, penilaian, dan progres belajar di akunmu.
          </Text>
        </View>

        <AppCard style={styles.formCard}>
          <AuthInput
            label="Nama"
            value={name}
            placeholder="Nama lengkap"
            autoComplete="name"
            error={errors.name}
            onChange={(value) => {
              setName(value);
              if (errors.name) {
                setErrors((current) => ({ ...current, name: undefined }));
              }
            }}
          />
          <AuthInput
            label="Email"
            value={email}
            placeholder="nama@email.com"
            keyboardType="email-address"
            autoComplete="email"
            error={errors.email}
            onChange={(value) => {
              setEmail(value);
              if (errors.email) {
                setErrors((current) => ({ ...current, email: undefined }));
              }
            }}
          />
          <AuthInput
            label="Password"
            value={password}
            placeholder="Minimal 8 karakter"
            secureTextEntry
            autoComplete="new-password"
            error={errors.password}
            onChange={(value) => {
              setPassword(value);
              if (errors.password) {
                setErrors((current) => ({ ...current, password: undefined }));
              }
            }}
          />

          {authError ? (
            <Text accessibilityRole="alert" style={styles.authError}>
              {authError}
            </Text>
          ) : null}

          <AppButton
            label="Daftar dan Mulai Belajar"
            icon="account-plus-outline"
            loading={isSubmitting}
            disabled={isSubmitting}
            onPress={handleRegister}
          />
        </AppCard>

        <Pressable
          accessibilityRole="button"
          onPress={() => router.back()}
          style={styles.backButton}>
          <Text style={styles.backText}>Sudah punya akun? Login</Text>
        </Pressable>
      </ScreenContainer>
    </KeyboardAvoidingView>
  );
}

interface AuthInputProps {
  label: string;
  value: string;
  placeholder: string;
  error?: string;
  secureTextEntry?: boolean;
  keyboardType?: 'default' | 'email-address';
  autoComplete?: 'name' | 'email' | 'new-password';
  onChange: (value: string) => void;
}

function AuthInput({
  label,
  value,
  placeholder,
  error,
  secureTextEntry = false,
  keyboardType = 'default',
  autoComplete,
  onChange,
}: AuthInputProps) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        mode="outlined"
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        secureTextEntry={secureTextEntry}
        keyboardType={keyboardType}
        autoComplete={autoComplete}
        autoCapitalize={keyboardType === 'email-address' ? 'none' : 'sentences'}
        error={Boolean(error)}
        style={styles.input}
        outlineColor={colors.outline}
        activeOutlineColor={colors.primary}
      />
      {error ? <Text style={styles.fieldError}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    gap: spacing.lg,
    paddingVertical: spacing.xl,
  },
  hero: {
    alignItems: 'center',
    gap: spacing.xs,
  },
  title: {
    ...typography.headline,
    color: colors.primary,
    textAlign: 'center',
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  formCard: {
    gap: spacing.md,
  },
  field: {
    gap: spacing.xs,
  },
  label: {
    ...typography.label,
    color: colors.text,
  },
  input: {
    backgroundColor: colors.surface,
  },
  fieldError: {
    ...typography.caption,
    color: colors.error,
  },
  authError: {
    ...typography.body,
    color: colors.error,
    textAlign: 'center',
  },
  backButton: {
    minHeight: layout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backText: {
    ...typography.label,
    color: colors.primary,
  },
});
