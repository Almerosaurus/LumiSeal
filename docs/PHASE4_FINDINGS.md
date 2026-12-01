# Phase 4a Findings — LumiSeal UI & Functional Review

Reviewed all screens in `src/app/`, components in `src/components/ui/`, theme tokens in `src/theme/`, store/services, and `package.json` against `lumiseal-design-system` and Phase 1–3 scope.

| # | File | Problem | Priority | Status |
|---|---|---|---|---|
| 1 | `src/app/chat.tsx` | `Dialog.Actions` places `"Lanjut Mengajar"` and `"Akhiri & Nilai"` (`AppButton`) side by side; on 360dp width both buttons can overflow or clip horizontally. | must | FIXED |
| 2 | `src/app/chat.tsx` | `handleSend` and `handleConfirmEnd` lack `catch` blocks around `StudentService.reply` and `AssessmentService.evaluate`; rejections fail silently with no user-facing `ErrorState` or retry. | must | FIXED |
| 3 | `src/app/chat.tsx` & `app.json` | `KeyboardAvoidingView` uses `behavior="height"` on Android without `softwareKeyboardLayoutMode` configured in `app.json`, risking keyboard overlap or double-resizing on Android devices. | must | FIXED |
| 4 | `src/app/create-session.tsx` | PDF duplicate check only compares `uri`; with `copyToCacheDirectory: true`, picking the same PDF twice can create a new cache URI and allow duplicate entries. Deduplicate by `name` + `size` as well. | must | FIXED |
| 5 | `src/app/assessment.tsx` & `src/theme/tokens.ts` | `colors.success` (`#1B7F5C`) on `colors.successContainer` (`#DCF5EB`) in `positiveBadge` is ~4.3:1 contrast, just below WCAG AA (4.5:1) for normal body text. | must | FIXED |
| 6 | `src/app/assessment.tsx` | Hardcoded 300ms `setTimeout` triggers `LoadingState` on every mount even when `session.assessment` is already in memory, causing unnecessary flicker when opening past sessions. | should | FIXED |
| 7 | `src/app/assessment.tsx` | Missing top header back button (`IconButton`), forcing users on long assessments to scroll to the bottom or rely on the system back button. | should | FIXED |
| 8 | `src/app/chat.tsx` | `AppButton` `"Akhiri"` in the header row takes full button padding without compact sizing, squeezing `headerTitle` on 360dp screens. | should | FIXED |
| 9 | `src/app/chat.tsx` | `scrollToEnd` runs immediately on `messages.length` change without waiting for layout, so tall new bubbles or the typing indicator can remain partially below the fold. | should | FIXED |
| 10 | `src/app/chat.tsx` | Multiline chat `TextInput` lacks `textAlignVertical="top"` for Android, causing placeholder/text alignment issues when expanding across lines. | should | FIXED |
| 11 | `src/app/create-session.tsx` | Difficulty chips display English labels (`Beginner`, `Intermediate`, `Advanced`) while `HomeScreen` maps them to Indonesian (`Pemula`, `Menengah`, `Lanjut`), creating inconsistent copy. | should | FIXED |
| 12 | `src/app/create-session.tsx` | `docName` uses `numberOfLines={1}` without `ellipsizeMode="middle"`, hiding the `.pdf` extension on long filenames. | should | FIXED |
| 13 | `src/app/create-session.tsx` | `TextInput` fields omit explicit `backgroundColor: colors.surface` (unlike `chat.tsx`), causing slight background mismatch against `AppCard`. | should | FIXED |
| 14 | `src/app/(tabs)/index.tsx` | Three `statCard`s side by side at 360dp width (~72dp inner width each) wrap `"Rata-rata Skor"` awkwardly and can produce uneven card heights. | should | FIXED |
| 15 | `src/app/(tabs)/progress.tsx` | Three `statCard`s side by side at 360dp width have the same tight inner width (~72dp), wrapping `"Rata-rata Skor"` and `"Skor Tertinggi"`. | should | FIXED |
| 16 | `src/app/(tabs)/index.tsx` & `src/app/(tabs)/progress.tsx` | Neither list screen provides `LoadingState` or `ErrorState` wrappers for future async data loading as required by `lumiseal-design-system`. | should | FIXED |
| 17 | `src/app/(tabs)/progress.tsx` | Uses `StyleSheet.hairlineWidth` and `TREND_BAR_MAX_HEIGHT = spacing.xxl * 2` instead of named tokens in `src/theme/tokens.ts`. | nice | Open |
| 18 | `src/app/chat.tsx` | Uses inline arithmetic/magic values (`spacing.xxl * 2.5`, `'80%'`, `spacing.sm / 2`) instead of theme tokens. | nice | Open |
| 19 | `src/components/ui/Mascot.tsx` | Uses hardcoded ratios (`0.56`, `0.34`, `0.7`, `0.85`, `'28%'`) outside `src/theme/tokens.ts`. | nice | Open |
| 20 | `src/components/ui/AppButton.tsx` | Unnecessary `label as ReactNode` type assertion in `<Button>{label as ReactNode}</Button>`. | nice | Open |
| 21 | `src/components/ui/ErrorState.tsx` | Missing visual consistency with `EmptyState.tsx` (e.g., no `Mascot` or error icon). | nice | Open |
| 22 | `src/store/useLearningStore.ts` | `activeSessionId` is stored and updated in `createSession` / `completeSession` but never read by any screen (dead state). | nice | Open |
| 23 | `package.json` | Unused template dependencies remain installed (`@expo/ui`, `expo-device`, `expo-glass-effect`, `expo-image`, `expo-symbols`, `expo-web-browser`). | should | FIXED |
