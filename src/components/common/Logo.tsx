import { Image } from 'expo-image';
import React from 'react';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';

/** Full-colour brand mark (the official wallet illustration). */
export function Logo({ size = 64 }: { size?: number }) {
  return (
    <Image
      source={require('../../../assets/branding/spendy-logo-512.png')}
      style={{ width: size, height: size, borderRadius: size * 0.22 }}
      contentFit="cover"
      accessibilityLabel="Spendy logo"
    />
  );
}

/**
 * Simplified mark for small placements (tab headers, chips, notifications):
 * a leather wallet with the eight-ray Philippine sun embossed on the flap.
 */
export function LogoMark({ size = 28, color = '#754326', accent = '#F8C65C' }: { size?: number; color?: string; accent?: string }) {
  const rays = Array.from({ length: 8 }, (_, i) => i * 45);
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" accessibilityLabel="Spendy">
      <Rect x="8" y="12" width="40" height="10" rx="2" fill="#7FA4E8" transform="rotate(-10 28 17)" />
      <Rect x="6" y="18" width="52" height="38" rx="9" fill={color} />
      <Path d="M44 30 h14 v14 h-14 a7 7 0 0 1 0 -14z" fill={accent} opacity={0.9} />
      <Circle cx="48" cy="37" r="2.2" fill={color} />
      <G transform="translate(24 37)">
        {rays.map((deg) => (
          <Rect key={deg} x="-1.3" y="-12" width="2.6" height="6" rx="1" fill={accent} transform={`rotate(${deg})`} />
        ))}
        <Circle r="5" fill={accent} />
      </G>
    </Svg>
  );
}
