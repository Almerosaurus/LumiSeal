import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { TextInput } from 'react-native-paper';
import {
  AppButton,
  AppCard,
  Mascot,
  ScreenContainer,
  SectionHeader,
} from '@/components/ui';
import { useLearningStore } from '@/store/useLearningStore';
import { useAuthStore } from '@/store/useAuthStore';
import { colors, radius, spacing, typography } from '@/theme';

const UUID_V4_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export default function ProfileScreen() {
  const router = useRouter();
  const profile = useLearningStore((state) => state.profile);
  const updateProfile = useLearningStore((state) => state.updateProfile);
  const signOut = useAuthStore((state) => state.signOut);
  const isSubmitting = useAuthStore((state) => state.isSubmitting);
  const sessions = useLearningStore((state) => state.sessions);
  const completedCount = sessions.filter(
    (s) => s.status === 'completed'
  ).length;

  const [ruasUserIdDraft, setRuasUserIdDraft] = useState<string | null>(null);
  const ruasUserIdInput = ruasUserIdDraft ?? (profile.ruasUserId ?? '');
  const [ruasSaving, setRuasSaving] = useState(false);
  const [ruasMessage, setRuasMessage] = useState<string | null>(null);
  const [ruasError, setRuasError] = useState<string | null>(null);

  const handleSaveRuasId = async () => {
    const trimmed = ruasUserIdInput.trim();
    if (!UUID_V4_PATTERN.test(trimmed)) {
      setRuasError('Masukkan RUAS User ID berupa UUIDv4 yang valid.');
      setRuasMessage(null);
      return;
    }
    setRuasSaving(true);
    setRuasError(null);
    setRuasMessage(null);
    try {
      await updateProfile({ ruasUserId: trimmed });
      setRuasUserIdDraft(null);
      setRuasMessage('Akun RUAS berhasil ditautkan ke profil LumiSeal.');
    } catch (error) {
      setRuasError(
        error instanceof Error && error.message
          ? error.message
          : 'Gagal menyimpan RUAS User ID.'
      );
    } finally {
      setRuasSaving(false);
    }
  };

  const handleUnlinkRuasId = async () => {
    setRuasSaving(true);
    setRuasError(null);
    setRuasMessage(null);
    try {
      await updateProfile({ ruasUserId: null });
      setRuasUserIdDraft(null);
      setRuasMessage('Tautan akun RUAS dihapus.');
    } catch (error) {
      setRuasError(
        error instanceof Error && error.message
          ? error.message
          : 'Gagal menghapus tautan akun RUAS.'
      );
    } finally {
      setRuasSaving(false);
    }
  };

  return (
    <ScreenContainer scroll contentContainerStyle={styles.content}>
      <SectionHeader title="Profil" />

      <AppCard style={styles.profileCard}>
        <Mascot size="lg" />
        <Text style={styles.name}>{profile.name}</Text>
        <Text style={styles.email}>{profile.email}</Text>
        <Text style={styles.role}>{profile.role}</Text>
        <Text style={styles.bio}>{profile.bio || 'Belum ada bio.'}</Text>
      </AppCard>

      <AppCard style={styles.summaryCard}>
        <Text style={styles.summaryTitle}>Akun Terhubung RUAS</Text>
        <Text style={styles.helperText}>
          Simpan UUID akun RUAS kamu agar pengiriman Sertifikasi Pelapor RUAS
          otomatis terisi tanpa perlu mengetik ulang.
        </Text>
        {profile.ruasUserId ? (
          <View style={styles.linkedBadge}>
            <Text style={styles.linkedText}>
              Terhubung: {profile.ruasUserId}
            </Text>
          </View>
        ) : null}
        <TextInput
          mode="outlined"
          label="RUAS User ID (UUIDv4)"
          placeholder="Contoh: 3fa85f64-5717-4562-b3fc-2c963f66afa6"
          value={ruasUserIdInput}
          onChangeText={(text) => {
            setRuasUserIdDraft(text);
            if (ruasError) setRuasError(null);
            if (ruasMessage) setRuasMessage(null);
          }}
          autoCapitalize="none"
          autoCorrect={false}
          style={styles.textInput}
          outlineColor={colors.outline}
          activeOutlineColor={colors.primary}
        />
        {ruasError ? <Text style={styles.errorText}>{ruasError}</Text> : null}
        {ruasMessage ? (
          <Text style={styles.successText}>{ruasMessage}</Text>
        ) : null}
        <AppButton
          label="Simpan ID RUAS"
          icon="link-variant"
          loading={ruasSaving}
          disabled={ruasSaving}
          onPress={handleSaveRuasId}
        />
        {profile.ruasUserId ? (
          <AppButton
            label="Putuskan Tautan"
            variant="outline"
            disabled={ruasSaving}
            onPress={handleUnlinkRuasId}
          />
        ) : null}
      </AppCard>

      <AppCard style={styles.summaryCard}>
        <Text style={styles.summaryTitle}>Ringkasan Aktivitas</Text>
        <View style={styles.row}>
          <Text style={styles.rowLabel}>Total Sesi</Text>
          <Text style={styles.rowValue}>{sessions.length}</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.rowLabel}>Sesi Selesai</Text>
          <Text style={styles.rowValue}>{completedCount}</Text>
        </View>
      </AppCard>

      <AppButton
        label="Logout"
        icon="logout"
        variant="outline"
        loading={isSubmitting}
        disabled={isSubmitting}
        onPress={async () => {
          await signOut();
          router.replace('/login');
        }}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.md,
    paddingBottom: spacing.xxl,
  },
  profileCard: {
    alignItems: 'center',
    gap: spacing.xs,
  },
  name: {
    ...typography.headline,
    color: colors.text,
    marginTop: spacing.xs,
  },
  email: {
    ...typography.body,
    color: colors.textSecondary,
  },
  role: {
    ...typography.label,
    color: colors.primary,
  },
  bio: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: spacing.xs,
  },
  summaryCard: {
    gap: spacing.sm,
  },
  summaryTitle: {
    ...typography.subtitle,
    color: colors.text,
  },
  helperText: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  linkedBadge: {
    backgroundColor: colors.successContainer,
    borderRadius: radius.md,
    padding: spacing.sm,
  },
  linkedText: {
    ...typography.caption,
    color: colors.onSuccessContainer,
    fontWeight: '600',
  },
  textInput: {
    backgroundColor: colors.surface,
  },
  errorText: {
    ...typography.caption,
    color: colors.error,
  },
  successText: {
    ...typography.caption,
    color: colors.onSuccessContainer,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  rowLabel: {
    ...typography.body,
    color: colors.textSecondary,
  },
  rowValue: {
    ...typography.subtitle,
    color: colors.text,
  },
});
