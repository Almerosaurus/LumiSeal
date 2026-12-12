import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { typography, useAppTheme } from '@/theme';

interface ScoreRingProps {
  score: number;
  size?: number;
  strokeWidth?: number;
  label?: string;
  invertColors?: boolean;
}

export function ScoreRing({
  score,
  size = 108,
  strokeWidth = 10,
  label,
  invertColors = false,
}: ScoreRingProps) {
  const { colors } = useAppTheme();
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (clamped / 100) * circumference;

  const progressColor = invertColors
    ? clamped >= 75
      ? '#6EE7B7'
      : clamped >= 50
        ? '#FFFFFF'
        : '#FCD34D'
    : clamped >= 75
      ? colors.success
      : clamped >= 50
        ? colors.primary
        : colors.warning;

  const trackColor = invertColors
    ? 'rgba(255, 255, 255, 0.22)'
    : colors.surfaceVariant;

  return (
    <View
      style={[styles.container, { width: size, height: size }]}
      accessibilityLabel={`Skor ${clamped} dari 100`}>
      <Svg width={size} height={size}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={trackColor}
          strokeWidth={strokeWidth}
          fill="none"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={progressColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={strokeDashoffset}
          rotation="-90"
          origin={`${size / 2}, ${size / 2}`}
          fill="none"
        />
      </Svg>
      <View style={styles.centerContent}>
        <Text
          style={[
            styles.scoreValue,
            {
              color: invertColors ? '#FFFFFF' : colors.text,
              fontSize: size >= 110 ? 30 : 24,
            },
          ]}>
          {clamped}
        </Text>
        <Text
          style={[
            styles.scoreLabel,
            {
              color: invertColors
                ? 'rgba(255, 255, 255, 0.85)'
                : colors.textSecondary,
            },
          ]}>
          {label ?? '/ 100'}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerContent: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scoreValue: {
    ...typography.display,
    lineHeight: 32,
  },
  scoreLabel: {
    ...typography.caption,
    fontWeight: '600',
  },
});
