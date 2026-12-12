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
  validateRegistrationForm,
  type AuthFormErrors,
} from '@/utils/auth';

export default function RegisterScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const signUp = useAuthStore((state) => state.signUp);
  const isSubmitting = useAuthStore((state) => state.isSubmitting);
  const authError = useAuthStore((state) => state.error);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<AuthFormErrors>({});

  const passwordStrengthLabel =
    password.length === 0
      ? null
      : password.length < 8
        ? 'Minimal 8 karakter'
        : password.length >= 12
          ? 'Password kuat'
          : 'Password memenuhi syarat';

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
        <LinearGradient
          colors={colors.heroGradient}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.heroCard}>
          <Mascot size="md" mood="curious" animated />
          <Text style={styles.title}>Buat akun LumiSeal</Text>
          <Text style={styles.subtitle}>
            Simpan sesi, penilaian, dan progres belajarmu di akunmu.
          </Text>
        </LinearGradient>

        <AppCard variant="elevated" style={styles.formCard}>
          <AuthInput
            label="Nama"
            value={name}
            placeholder="Nama lengkap"
            autoComplete="name"
            icon="account-outline"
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
            icon="email-outline"
            error={errors.email}
            onChange={(value) => {
              setEmail(value);
              if (errors.email) {
                setErrors((current) => ({ ...current, email: undefined }));
              }
            }}
          />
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
              placeholder="Minimal 8 karakter"
              secureTextEntry={!showPassword}
              autoComplete="new-password"
              autoCapitalize="none"
              left={<TextInput.Icon icon="lock-outline" />}
              right={
                <TextInput.Icon
                  icon={showPassword ? 'eye-off-outline' : 'eye-outline'}
                  onPress={() => setShowPassword((prev) => !prev)}
                />
              }
              error={Boolean(errors.password)}
              style={{ backgroundColor: colors.surface }}
              outlineColor={colors.outline}
              activeOutlineColor={colors.primary}
            />
            {errors.password ? (
              <Text style={[styles.fieldError, { color: colors.error }]}>
                {errors.password}
              </Text>
            ) : passwordStrengthLabel ? (
              <Text
                style={[
                  styles.fieldError,
                  {
                    color:
                      password.length >= 8 ? colors.success : colors.warning,
                  },
                ]}>
                {passwordStrengthLabel}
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
          <Text style={[styles.backText, { color: colors.primary }]}>
            Sudah punya akun? Login
          </Text>
        </Pressable>
      </ScreenContainer>
    </KeyboardAvoidingView>
  );
}

interface AuthInputProps {
  label: string;
  value: string;
  placeholder: string;
  icon: string;
  error?: string;
  keyboardType?: 'default' | 'email-address';
  autoComplete?: 'name' | 'email';
  onChange: (value: string) => void;
}

function AuthInput({
  label,
  value,
  placeholder,
  icon,
  error,
  keyboardType = 'default',
  autoComplete,
  onChange,
}: AuthInputProps) {
  const { colors } = useAppTheme();
  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
      <TextInput
        mode="outlined"
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        keyboardType={keyboardType}
        autoComplete={autoComplete}
        autoCapitalize={keyboardType === 'email-address' ? 'none' : 'sentences'}
        left={<TextInput.Icon icon={icon} />}
        error={Boolean(error)}
        style={{ backgroundColor: colors.surface }}
        outlineColor={colors.outline}
        activeOutlineColor={colors.primary}
      />
      {error ? (
        <Text style={[styles.fieldError, { color: colors.error }]}>
          {error}
        </Text>
      ) : null}
    </View>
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
  title: {
    ...typography.headline,
    color: '#FFFFFF',
    textAlign: 'center',
  },
  subtitle: {
    ...typography.body,
    color: 'rgba(255, 255, 255, 0.9)',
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
  },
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
  backButton: {
    minHeight: layout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backText: {
    ...typography.label,
  },
});
