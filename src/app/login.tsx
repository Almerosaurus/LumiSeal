import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { TextInput } from 'react-native-paper';
import {
  AppButton,
  AppCard,
  Mascot,
  ScreenContainer,
} from '@/components/ui';
import { useAuthStore } from '@/store/useAuthStore';
import { layout, radius, spacing, typography, useAppTheme } from '@/theme';
import {
  normalizeEmail,
  validateLoginForm,
  type AuthFormErrors,
} from '@/utils/auth';

export default function LoginScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const signIn = useAuthStore((state) => state.signIn);
  const isSubmitting = useAuthStore((state) => state.isSubmitting);
  const authError = useAuthStore((state) => state.error);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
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
        <LinearGradient
          colors={colors.heroGradient}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.heroCard}>
          <Mascot size="lg" mood="happy" animated />
          <Text style={styles.brand}>LumiSeal</Text>
          <Text style={styles.tagline}>
            Belajar lebih paham dengan mengajari Lumi setiap hari.
          </Text>
        </LinearGradient>

        <AppCard variant="elevated" style={styles.formCard}>
          <Text style={[styles.title, { color: colors.text }]}>
            Selamat datang kembali
          </Text>
          <View style={styles.field}>
            <Text style={[styles.label, { color: colors.text }]}>Email</Text>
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
              left={<TextInput.Icon icon="email-outline" />}
              error={Boolean(errors.email)}
              style={[styles.input, { backgroundColor: colors.surface }]}
              outlineColor={colors.outline}
              activeOutlineColor={colors.primary}
            />
            {errors.email ? (
              <Text style={[styles.fieldError, { color: colors.error }]}>
                {errors.email}
              </Text>
            ) : null}
          </View>

          <View style={styles.field}>
            <Text style={[styles.label, { color: colors.text }]}>Password</Text>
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
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              autoComplete="current-password"
              left={<TextInput.Icon icon="lock-outline" />}
              right={
                <TextInput.Icon
                  icon={showPassword ? 'eye-off-outline' : 'eye-outline'}
                  onPress={() => setShowPassword((prev) => !prev)}
                />
              }
              error={Boolean(errors.password)}
              style={[styles.input, { backgroundColor: colors.surface }]}
              outlineColor={colors.outline}
              activeOutlineColor={colors.primary}
            />
            {errors.password ? (
              <Text style={[styles.fieldError, { color: colors.error }]}>
                {errors.password}
              </Text>
            ) : null}
          </View>

          {authError ? (
            <View
              style={[
                styles.errorBox,
                { backgroundColor: colors.errorContainer },
              ]}>
              <MaterialCommunityIcons
                name="alert-circle-outline"
                size={18}
                color={colors.error}
              />
              <Text
                accessibilityRole="alert"
                style={[styles.authError, { color: colors.error }]}>
                {authError}
              </Text>
            </View>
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
          <Text style={[styles.footerText, { color: colors.textSecondary }]}>
            Belum punya akun?
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/register')}
            style={styles.registerButton}>
            <Text style={[styles.registerText, { color: colors.primary }]}>
              Daftar sekarang
            </Text>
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
    paddingVertical: spacing.lg,
  },
  heroCard: {
    borderRadius: radius.xl,
    padding: spacing.lg,
    alignItems: 'center',
    gap: spacing.xs,
  },
  brand: {
    ...typography.display,
    color: '#FFFFFF',
  },
  tagline: {
    ...typography.body,
    color: 'rgba(255, 255, 255, 0.9)',
    textAlign: 'center',
  },
  formCard: {
    gap: spacing.md,
  },
  title: {
    ...typography.headline,
    textAlign: 'center',
  },
  field: {
    gap: spacing.xs,
  },
  label: {
    ...typography.label,
  },
  input: {},
  fieldError: {
    ...typography.caption,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderRadius: radius.md,
    padding: spacing.sm,
  },
  authError: {
    ...typography.caption,
    flex: 1,
  },
  footer: {
    alignItems: 'center',
    gap: spacing.xs,
  },
  footerText: {
    ...typography.body,
  },
  registerButton: {
    minHeight: layout.minTouchTarget,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  registerText: {
    ...typography.label,
  },
});
