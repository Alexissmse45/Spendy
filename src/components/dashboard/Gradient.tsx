import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { brand } from '@/theme/colors';

/**
 * Golden-amber gradient card background drawn with react-native-svg (no extra
 * native gradient dependency). A faint sun motif sits in the corner.
 */
export function LinearGradientFallback({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={style}>
      <Svg style={StyleSheet.absoluteFill} preserveAspectRatio="none" viewBox="0 0 100 100">
        <Defs>
          <LinearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={brand.sunshineYellow} />
            <Stop offset="1" stopColor={brand.goldenAmber} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100" height="100" fill="url(#gold)" />
        <Circle cx="96" cy="4" r="30" fill="#FFFFFF" opacity={0.12} />
        <Circle cx="96" cy="4" r="18" fill="#FFFFFF" opacity={0.12} />
      </Svg>
      {children}
    </View>
  );
}
