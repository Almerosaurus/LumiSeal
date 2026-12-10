import type { ReactNode } from 'react';
import {
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import {
  KeyboardAvoidingView,
  KeyboardAwareScrollView,
} from 'react-native-keyboard-controller';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { colors, layout, spacing } from '@/theme';

interface ScreenContainerProps {
  children: ReactNode;
  scroll?: boolean;
  avoidKeyboard?: boolean;
  edges?: Edge[];
  style?: StyleProp<ViewStyle>;
  contentContainerStyle?: StyleProp<ViewStyle>;
}

export function ScreenContainer({
  children,
  scroll = false,
  avoidKeyboard = false,
  edges = ['top', 'left', 'right'],
  style,
  contentContainerStyle,
}: ScreenContainerProps) {
  const nonScrollContent = (
    <View style={[styles.inner, styles.fill, contentContainerStyle]}>
      {children}
    </View>
  );

  return (
    <SafeAreaView edges={edges} style={[styles.safe, style]}>
      {scroll ? (
        <KeyboardAwareScrollView
          bottomOffset={spacing.lg}
          contentContainerStyle={[styles.scrollContent, contentContainerStyle]}
          keyboardDismissMode="interactive"
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <View style={styles.inner}>{children}</View>
        </KeyboardAwareScrollView>
      ) : avoidKeyboard ? (
        <KeyboardAvoidingView behavior="padding" style={styles.fill}>
          {nonScrollContent}
        </KeyboardAvoidingView>
      ) : (
        nonScrollContent
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    flexGrow: 1,
    padding: spacing.md,
    paddingBottom: spacing.xl,
  },
  inner: {
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
  },
  fill: {
    flex: 1,
  },
});
