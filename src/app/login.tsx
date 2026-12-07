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
  validateLoginForm,
  type AuthFormErrors,
} from '@/utils/auth';

export default function LoginScreen() {
  const router = useRouter();
  const signIn = useAuthStore((state) => state.signIn);
  const isSubmitting = useAuthStore((state) => state.isSubmitting);
  const authError = useAuthStore((state) => state.error);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<AuthFormErrors>({});

  const handleLogin = async () => {
    const nextErrors = validateLoginForm(email, password);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const succeeded = await signIn(normalizeEmail(email), password);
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
          <Mascot size="lg" />
          <Text style={styles.brand}>LumiSeal</Text>
          <Text style={styles.tagline}>
            Login untuk melanjutkan sesi belajar dan progresmu.
          </Text>
        </View>

        <AppCard style={styles.formCard}>
          <Text style={styles.title}>Selamat datang kembali</Text>
          <View style={styles.field}>
            <Text style={styles.label}>Email</Text>
            <TextInput
              mode="outlined"
              value={email}
              onChangeText={(value) => {
                setEmail(value);
                if (errors.email) {
                  setErrors((current) => ({ ...current, email: undefined }));
                }
              }}
              placeholder="nama@email.com"
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              error={Boolean(errors.email)}
              style={styles.input}
              outlineColor={colors.outline}
              activeOutlineColor={colors.primary}
            />
            {errors.email ? (
              <Text style={styles.fieldError}>{errors.email}</Text>
            ) : null}
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Password</Text>
            <TextInput
              mode="outlined"
              value={password}
              onChangeText={(value) => {
                setPassword(value);
                if (errors.password) {
                  setErrors((current) => ({ ...current, password: undefined }));
                }
              }}
              placeholder="Masukkan password"
              secureTextEntry
              autoCapitalize="none"
              autoComplete="current-password"
              error={Boolean(errors.password)}
              style={styles.input}
              outlineColor={colors.outline}
              activeOutlineColor={colors.primary}
            />
            {errors.password ? (
              <Text style={styles.fieldError}>{errors.password}</Text>
            ) : null}
          </View>

          {authError ? (
            <Text accessibilityRole="alert" style={styles.authError}>
              {authError}
            </Text>
          ) : null}

          <AppButton
            label="Login"
            icon="login"
            loading={isSubmitting}
            disabled={isSubmitting}
            onPress={handleLogin}
          />
        </AppCard>

        <View style={styles.footer}>
          <Text style={styles.footerText}>Belum punya akun?</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/register')}
            style={styles.registerButton}>
            <Text style={styles.registerText}>Daftar sekarang</Text>
          </Pressable>
        </View>
      </ScreenContainer>
    </KeyboardAvoidingView>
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
  brand: {
    ...typography.display,
    color: colors.primary,
  },
  tagline: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  formCard: {
    gap: spacing.md,
  },
  title: {
    ...typography.headline,
    color: colors.text,
    textAlign: 'center',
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
  footer: {
    alignItems: 'center',
    gap: spacing.xs,
  },
  footerText: {
    ...typography.body,
    color: colors.textSecondary,
  },
  registerButton: {
    minHeight: layout.minTouchTarget,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  registerText: {
    ...typography.label,
    color: colors.primary,
  },
});
