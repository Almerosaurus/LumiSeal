import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Dialog, Portal, TextInput } from 'react-native-paper';
import {
  AppButton,
  AppCard,
  Mascot,
  ProBadge,
  ProUpgradeBanner,
  ScreenContainer,
  SectionHeader,
} from '@/components/ui';
import { getPlanById } from '@/data/subscriptionPlans';
import { useAuthStore } from '@/store/useAuthStore';
import { useLearningStore } from '@/store/useLearningStore';
import {
  isSubscriptionPro,
  useSubscriptionStore,
} from '@/store/useSubscriptionStore';
import { layout, radius, spacing, typography, useAppTheme } from '@/theme';
import type { ThemePreference } from '@/types';

const UUID_V4_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const THEME_OPTIONS: {
  id: ThemePreference;
  label: string;
  icon: string;
}[] = [
  { id: 'system', label: 'Sistem', icon: 'theme-light-dark' },
  { id: 'light', label: 'Terang', icon: 'white-balance-sunny' },
  { id: 'dark', label: 'Gelap', icon: 'moon-waning-crescent' },
];

export default function ProfileScreen() {
  const router = useRouter();
  const { colors, preference, setPreference } = useAppTheme();
  const profile = useLearningStore((state) => state.profile);
  const updateProfile = useLearningStore((state) => state.updateProfile);
  const signOut = useAuthStore((state) => state.signOut);
  const isSubmitting = useAuthStore((state) => state.isSubmitting);
  const sessions = useLearningStore((state) => state.sessions);
  const subscription = useSubscriptionStore((state) => state.subscription);

  const isPro = isSubscriptionPro(subscription);
  const activePlan = getPlanById(subscription.planId);
  const completedCount = sessions.filter(
    (s) => s.status === 'completed'
  ).length;

  // Edit profile modal state
  const [editVisible, setEditVisible] = useState(false);
  const [nameDraft, setNameDraft] = useState(profile.name);
  const [roleDraft, setRoleDraft] = useState(profile.role);
  const [bioDraft, setBioDraft] = useState(profile.bio);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  // RUAS state
  const [ruasUserIdDraft, setRuasUserIdDraft] = useState<string | null>(null);
  const ruasUserIdInput = ruasUserIdDraft ?? (profile.ruasUserId ?? '');
  const [ruasSaving, setRuasSaving] = useState(false);
  const [ruasMessage, setRuasMessage] = useState<string | null>(null);
  const [ruasError, setRuasError] = useState<string | null>(null);

  const handleOpenEdit = () => {
    setNameDraft(profile.name);
    setRoleDraft(profile.role);
    setBioDraft(profile.bio);
    setProfileError(null);
    setEditVisible(true);
  };

  const handleSaveProfile = async () => {
    const trimmedName = nameDraft.trim();
    if (!trimmedName) {
      setProfileError('Nama tidak boleh kosong.');
      return;
    }
    setProfileSaving(true);
    setProfileError(null);
    try {
      await updateProfile({
        name: trimmedName,
        role: roleDraft.trim() || 'Pelajar',
        bio: bioDraft.trim(),
      });
      setEditVisible(false);
    } catch (error) {
      setProfileError(
        error instanceof Error && error.message
          ? error.message
          : 'Gagal memperbarui profil.'
      );
    } finally {
      setProfileSaving(false);
    }
  };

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

      <AppCard variant="elevated" style={styles.profileCard}>
        <Mascot size="lg" mood="happy" proCrown={isPro} animated />
        <View style={styles.nameRow}>
          <Text style={[styles.name, { color: colors.text }]}>
            {profile.name}
          </Text>
          {isPro ? <ProBadge label="PRO" size="sm" /> : null}
        </View>
        <Text style={[styles.email, { color: colors.textSecondary }]}>
          {profile.email}
        </Text>
        <View
          style={[
            styles.rolePill,
            { backgroundColor: colors.primaryContainer },
          ]}>
          <Text style={[styles.role, { color: colors.onPrimaryContainer }]}>
            {profile.role || 'Pelajar'}
          </Text>
        </View>
        <Text style={[styles.bio, { color: colors.textSecondary }]}>
          {profile.bio || 'Belum ada bio. Ceritakan fokus belajarmu!'}
        </Text>
        <AppButton
          label="Edit Profil"
          variant="outline"
          icon="account-edit-outline"
          onPress={handleOpenEdit}
          style={styles.editButton}
        />
      </AppCard>

      {isPro ? (
        <AppCard variant="pro" style={styles.summaryCard}>
          <View style={styles.proCardHeader}>
            <View style={styles.proCardInfo}>
              <Text style={[styles.summaryTitle, { color: colors.text }]}>
                {activePlan.name}
              </Text>
              <Text
                style={[styles.helperText, { color: colors.onProContainer }]}>
                {subscription.cancelAtPeriodEnd
                  ? 'Perpanjangan dimatikan • Akses Pro masih aktif'
                  : 'Semua fitur Lumi Pro aktif di akunmu'}
              </Text>
            </View>
            <ProBadge label="AKTIF" size="sm" />
          </View>
          <AppButton
            label="Kelola Langganan"
            variant="pro"
            icon="crown-outline"
            onPress={() => router.push('/premium')}
          />
        </AppCard>
      ) : (
        <ProUpgradeBanner onPress={() => router.push('/premium')} />
      )}

      <AppCard style={styles.summaryCard}>
        <Text style={[styles.summaryTitle, { color: colors.text }]}>
          Tampilan Aplikasi
        </Text>
        <Text style={[styles.helperText, { color: colors.textSecondary }]}>
          Pilih tema terang, gelap, atau ikuti pengaturan sistem perangkat.
        </Text>
        <View style={styles.themeRow}>
          {THEME_OPTIONS.map((option) => {
            const active = preference === option.id;
            return (
              <Pressable
                key={option.id}
                onPress={() => setPreference(option.id)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={[
                  styles.themeChip,
                  {
                    backgroundColor: active
                      ? colors.primary
                      : colors.surfaceVariant,
                    borderColor: active ? colors.primary : colors.outline,
                  },
                ]}>
                <MaterialCommunityIcons
                  name={option.icon as never}
                  size={16}
                  color={active ? colors.onPrimary : colors.textSecondary}
                />
                <Text
                  style={[
                    styles.themeChipText,
                    { color: active ? colors.onPrimary : colors.text },
                  ]}>
                  {option.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </AppCard>

      <AppCard style={styles.summaryCard}>
        <Text style={[styles.summaryTitle, { color: colors.text }]}>
          Akun Terhubung RUAS
        </Text>
        <Text style={[styles.helperText, { color: colors.textSecondary }]}>
          Simpan UUID akun RUAS kamu agar pengiriman Sertifikasi Pelapor RUAS
          otomatis terisi tanpa perlu mengetik ulang.
        </Text>
        {profile.ruasUserId ? (
          <View
            style={[
              styles.linkedBadge,
              { backgroundColor: colors.successContainer },
            ]}>
            <Text
              style={[
                styles.linkedText,
                { color: colors.onSuccessContainer },
              ]}>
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
          style={{ backgroundColor: colors.surface }}
          outlineColor={colors.outline}
          activeOutlineColor={colors.primary}
        />
        {ruasError ? (
          <Text style={[styles.errorText, { color: colors.error }]}>
            {ruasError}
          </Text>
        ) : null}
        {ruasMessage ? (
          <Text
            style={[
              styles.successText,
              { color: colors.onSuccessContainer },
            ]}>
            {ruasMessage}
          </Text>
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
        <Text style={[styles.summaryTitle, { color: colors.text }]}>
          Ringkasan Aktivitas
        </Text>
        <View style={styles.row}>
          <Text style={[styles.rowLabel, { color: colors.textSecondary }]}>
            Total Sesi
          </Text>
          <Text style={[styles.rowValue, { color: colors.text }]}>
            {sessions.length}
          </Text>
        </View>
        <View style={styles.row}>
          <Text style={[styles.rowLabel, { color: colors.textSecondary }]}>
            Sesi Selesai
          </Text>
          <Text style={[styles.rowValue, { color: colors.text }]}>
            {completedCount}
          </Text>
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

      <Portal>
        <Dialog
          visible={editVisible}
          onDismiss={() => setEditVisible(false)}
          style={{ backgroundColor: colors.surface }}>
          <Dialog.Title style={{ color: colors.text }}>
            Edit Profil
          </Dialog.Title>
          <Dialog.Content style={styles.dialogContent}>
            <TextInput
              mode="outlined"
              label="Nama"
              value={nameDraft}
              onChangeText={setNameDraft}
              style={{ backgroundColor: colors.surface }}
              outlineColor={colors.outline}
              activeOutlineColor={colors.primary}
            />
            <TextInput
              mode="outlined"
              label="Peran"
              placeholder="Contoh: Mahasiswa, Pelajar SMA"
              value={roleDraft}
              onChangeText={setRoleDraft}
              style={{ backgroundColor: colors.surface }}
              outlineColor={colors.outline}
              activeOutlineColor={colors.primary}
            />
            <TextInput
              mode="outlined"
              label="Bio"
              multiline
              numberOfLines={3}
              value={bioDraft}
              onChangeText={setBioDraft}
              style={{ backgroundColor: colors.surface }}
              outlineColor={colors.outline}
              activeOutlineColor={colors.primary}
            />
            {profileError ? (
              <Text style={[styles.errorText, { color: colors.error }]}>
                {profileError}
              </Text>
            ) : null}
          </Dialog.Content>
          <Dialog.Actions style={styles.dialogActions}>
            <AppButton
              label="Simpan Perubahan"
              loading={profileSaving}
              disabled={profileSaving}
              onPress={handleSaveProfile}
            />
            <AppButton
              label="Batal"
              variant="ghost"
              disabled={profileSaving}
              onPress={() => setEditVisible(false)}
            />
          </Dialog.Actions>
        </Dialog>
      </Portal>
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
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  name: {
    ...typography.headline,
  },
  email: {
    ...typography.body,
  },
  rolePill: {
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
    borderRadius: radius.full,
  },
  role: {
    ...typography.label,
  },
  bio: {
    ...typography.body,
    textAlign: 'center',
    marginTop: spacing.xs,
  },
  editButton: {
    alignSelf: 'stretch',
    marginTop: spacing.xs,
  },
  proCardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  proCardInfo: {
    flex: 1,
    gap: 2,
  },
  summaryCard: {
    gap: spacing.sm,
  },
  summaryTitle: {
    ...typography.subtitle,
  },
  helperText: {
    ...typography.caption,
  },
  themeRow: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  themeChip: {
    flex: 1,
    minHeight: layout.minTouchTarget,
    borderRadius: radius.md,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: spacing.xs,
  },
  themeChipText: {
    ...typography.label,
    fontSize: 12,
  },
  linkedBadge: {
    borderRadius: radius.md,
    padding: spacing.sm,
  },
  linkedText: {
    ...typography.caption,
    fontWeight: '600',
  },
  errorText: {
    ...typography.caption,
  },
  successText: {
    ...typography.caption,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  rowLabel: {
    ...typography.body,
  },
  rowValue: {
    ...typography.subtitle,
  },
  dialogContent: {
    gap: spacing.sm,
  },
  dialogActions: {
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
  },
});
