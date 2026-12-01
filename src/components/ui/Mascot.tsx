import { StyleSheet, View } from 'react-native';
import { colors, layout, radius, spacing } from '@/theme';

type MascotSize = 'sm' | 'md' | 'lg';

interface MascotProps {
  size?: MascotSize;
}

const SIZE_MAP: Record<MascotSize, number> = {
  sm: layout.avatarSm,
  md: layout.avatarMd,
  lg: layout.avatarLg,
};

export function Mascot({ size = 'md' }: MascotProps) {
  const dimension = SIZE_MAP[size];
  const eyeSize = Math.max(4, Math.round(dimension * 0.1));
  const noseWidth = Math.max(6, Math.round(dimension * 0.16));
  const noseHeight = Math.max(4, Math.round(dimension * 0.1));
  const snoutWidth = Math.round(dimension * 0.56);
  const snoutHeight = Math.round(dimension * 0.34);
  const cheekSize = Math.max(5, Math.round(dimension * 0.12));

  return (
    <View
      style={[
        styles.head,
        {
          width: dimension,
          height: dimension,
          borderRadius: radius.full,
        },
      ]}
      accessibilityLabel="Maskot Lumi si anjing laut">
      <View style={[styles.eyeRow, { gap: Math.round(dimension * 0.24) }]}>
        <View
          style={[
            styles.eye,
            { width: eyeSize, height: eyeSize, borderRadius: radius.full },
          ]}
        />
        <View
          style={[
            styles.eye,
            { width: eyeSize, height: eyeSize, borderRadius: radius.full },
          ]}
        />
      </View>

      <View
        style={[
          styles.snout,
          {
            width: snoutWidth,
            height: snoutHeight,
            borderRadius: radius.full,
            marginTop: Math.round(dimension * 0.06),
          },
        ]}>
        <View
          style={[
            styles.nose,
            {
              width: noseWidth,
              height: noseHeight,
              borderRadius: radius.full,
            },
          ]}
        />
      </View>

      <View style={[styles.cheekRow, { width: Math.round(dimension * 0.7) }]}>
        <View
          style={[
            styles.cheek,
            { width: cheekSize, height: cheekSize, borderRadius: radius.full },
          ]}
        />
        <View
          style={[
            styles.cheek,
            { width: cheekSize, height: cheekSize, borderRadius: radius.full },
          ]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  head: {
    backgroundColor: colors.mascotBody,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: layout.borderWidthMedium,
    borderColor: colors.primaryDark,
  },
  eyeRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  eye: {
    backgroundColor: colors.mascotNose,
  },
  snout: {
    backgroundColor: colors.mascotBelly,
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingTop: spacing.xs / 2,
  },
  nose: {
    backgroundColor: colors.mascotNose,
  },
  cheekRow: {
    position: 'absolute',
    flexDirection: 'row',
    justifyContent: 'space-between',
    bottom: '28%',
  },
  cheek: {
    backgroundColor: colors.mascotCheek,
    opacity: 0.85,
  },
});
