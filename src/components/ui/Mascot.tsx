import { useEffect, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';
import { layout, useAppTheme } from '@/theme';

export type MascotSize = 'sm' | 'md' | 'lg' | 'xl';
export type MascotMood =
  | 'happy'
  | 'curious'
  | 'thinking'
  | 'celebrating'
  | 'proud';

interface MascotProps {
  size?: MascotSize;
  mood?: MascotMood;
  proCrown?: boolean;
  animated?: boolean;
}

const SIZE_MAP: Record<MascotSize, number> = {
  sm: layout.avatarSm,
  md: layout.avatarMd,
  lg: layout.avatarLg,
  xl: layout.avatarXl,
};

export function Mascot({
  size = 'md',
  mood = 'happy',
  proCrown = false,
  animated = false,
}: MascotProps) {
  const { colors } = useAppTheme();
  const dimension = SIZE_MAP[size];
  const [floatAnim] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!animated || process.env.NODE_ENV === 'test') {
      floatAnim.setValue(0);
      return;
    }

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim, {
          toValue: -4,
          duration: 1400,
          useNativeDriver: true,
        }),
        Animated.timing(floatAnim, {
          toValue: 0,
          duration: 1400,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => {
      loop.stop();
    };
  }, [animated, floatAnim]);

  const crownSpace = proCrown ? Math.round(dimension * 0.22) : 0;
  const viewBoxHeight = proCrown ? 122 : 100;
  const svgHeight = dimension + crownSpace;

  return (
    <Animated.View
      style={[
        styles.wrapper,
        {
          width: dimension,
          height: svgHeight,
          transform: [{ translateY: floatAnim }],
        },
      ]}
      accessibilityLabel="Maskot Lumi si anjing laut">
      <View style={styles.svgContainer}>
        <Svg
          width={dimension}
          height={svgHeight}
          viewBox={`0 0 100 ${viewBoxHeight}`}>
          <G transform={proCrown ? 'translate(0, 20)' : undefined}>
            {/* Subtle flippers */}
            <Ellipse
              cx="14"
              cy="76"
              rx="10"
              ry="7"
              transform="rotate(-22 14 76)"
              fill={colors.mascotBody}
              stroke={colors.primaryDark}
              strokeWidth="2.5"
            />
            <Ellipse
              cx="86"
              cy="76"
              rx="10"
              ry="7"
              transform="rotate(22 86 76)"
              fill={colors.mascotBody}
              stroke={colors.primaryDark}
              strokeWidth="2.5"
            />

            {/* Main head */}
            <Circle
              cx="50"
              cy="52"
              r="42"
              fill={colors.mascotBody}
              stroke={colors.primaryDark}
              strokeWidth="3"
            />

            {/* Soft top forehead highlight */}
            <Ellipse
              cx="38"
              cy="25"
              rx="14"
              ry="6"
              transform="rotate(-14 38 25)"
              fill={colors.mascotBelly}
              opacity={0.28}
            />

            {/* Snout */}
            <Ellipse
              cx="50"
              cy="64"
              rx="25"
              ry="17"
              fill={colors.mascotBelly}
            />

            {/* Rosy cheeks */}
            <Circle
              cx="22"
              cy="61"
              r="6.2"
              fill={colors.mascotCheek}
              opacity={mood === 'celebrating' ? 0.95 : 0.8}
            />
            <Circle
              cx="78"
              cy="61"
              r="6.2"
              fill={colors.mascotCheek}
              opacity={mood === 'celebrating' ? 0.95 : 0.8}
            />

            {/* Eyes based on mood */}
            {mood === 'celebrating' ? (
              <>
                <Path
                  d="M27 44 Q33 37 39 44"
                  stroke={colors.mascotNose}
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  fill="none"
                />
                <Path
                  d="M61 44 Q67 37 73 44"
                  stroke={colors.mascotNose}
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  fill="none"
                />
              </>
            ) : mood === 'thinking' ? (
              <>
                <Circle cx="33" cy="41" r="4.8" fill={colors.mascotNose} />
                <Circle cx="34.5" cy="39.2" r="1.6" fill="#FFFFFF" />
                <Path
                  d="M61 42 L73 42"
                  stroke={colors.mascotNose}
                  strokeWidth="3.4"
                  strokeLinecap="round"
                />
                <Path
                  d="M27 33 L39 31"
                  stroke={colors.mascotNose}
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
                <Path
                  d="M61 32 L73 35"
                  stroke={colors.mascotNose}
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
              </>
            ) : mood === 'curious' ? (
              <>
                <Circle cx="33" cy="43" r="5.3" fill={colors.mascotNose} />
                <Circle cx="34.8" cy="41" r="1.8" fill="#FFFFFF" />
                <Circle cx="67" cy="41" r="5.8" fill={colors.mascotNose} />
                <Circle cx="68.8" cy="39" r="2" fill="#FFFFFF" />
                <Path
                  d="M60 31 Q67 27 74 31"
                  stroke={colors.mascotNose}
                  strokeWidth="2.3"
                  strokeLinecap="round"
                  fill="none"
                />
              </>
            ) : (
              <>
                <Circle cx="33" cy="43" r="5" fill={colors.mascotNose} />
                <Circle cx="34.6" cy="41.2" r="1.7" fill="#FFFFFF" />
                <Circle cx="67" cy="43" r="5" fill={colors.mascotNose} />
                <Circle cx="68.6" cy="41.2" r="1.7" fill="#FFFFFF" />
                {mood === 'proud' ? (
                  <>
                    <Path
                      d="M27 34 Q33 31 39 34"
                      stroke={colors.mascotNose}
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      fill="none"
                    />
                    <Path
                      d="M61 34 Q67 31 73 34"
                      stroke={colors.mascotNose}
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      fill="none"
                    />
                  </>
                ) : null}
              </>
            )}

            {/* Nose & mouth */}
            <Ellipse cx="50" cy="57" rx="7.5" ry="5" fill={colors.mascotNose} />
            <Path
              d="M50 62 L50 67"
              stroke={colors.mascotNose}
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            {mood === 'celebrating' ? (
              <Path
                d="M41 67 Q50 76 59 67"
                stroke={colors.mascotNose}
                strokeWidth="2.6"
                strokeLinecap="round"
                fill="none"
              />
            ) : (
              <Path
                d="M42 66 Q46 71 50 67 Q54 71 58 66"
                stroke={colors.mascotNose}
                strokeWidth="2.4"
                strokeLinecap="round"
                fill="none"
              />
            )}

            {/* Whiskers */}
            <Path
              d="M20 57 L32 60 M19 64 L32 64"
              stroke={colors.primaryDark}
              strokeWidth="1.6"
              strokeLinecap="round"
              opacity={0.7}
            />
            <Path
              d="M80 57 L68 60 M81 64 L68 64"
              stroke={colors.primaryDark}
              strokeWidth="1.6"
              strokeLinecap="round"
              opacity={0.7}
            />
          </G>

          {/* Optional Lumi Pro Golden Crown */}
          {proCrown ? (
            <G transform="translate(30, 2)">
              <Path
                d="M4 22 L0 7 L12 14 L20 2 L28 14 L40 7 L36 22 Z"
                fill={colors.proAccent}
                stroke="#78350F"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <Circle cx="20" cy="14" r="2.2" fill="#FEF3C7" />
            </G>
          ) : null}
        </Svg>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  svgContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
