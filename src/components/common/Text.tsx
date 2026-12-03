import React from 'react';
import { Text as RNText, type TextProps } from 'react-native';
import { typography } from '@/theme/colors';
import { useTheme } from '@/theme/ThemeProvider';

type Variant = keyof typeof typography;
type Tone = 'default' | 'muted' | 'primary' | 'positive' | 'error' | 'warning' | 'onPrimary' | 'secondary';

export interface AppTextProps extends TextProps {
  variant?: Variant;
  tone?: Tone;
  weight?: '400' | '500' | '600' | '700' | '800';
  align?: 'left' | 'center' | 'right';
}

export function Text({ variant = 'body', tone = 'default', weight, align, style, ...rest }: AppTextProps) {
  const { colors } = useTheme();
  const color = {
    default: colors.text,
    muted: colors.textMuted,
    primary: colors.primary,
    positive: colors.positive,
    error: colors.error,
    warning: colors.warning,
    onPrimary: colors.textOnPrimary,
    secondary: colors.secondary,
  }[tone];
  return (
    <RNText
      maxFontSizeMultiplier={1.6}
      style={[typography[variant], { color }, weight ? { fontWeight: weight } : null, align ? { textAlign: align } : null, style]}
      {...rest}
    />
  );
}
