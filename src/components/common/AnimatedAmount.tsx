import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { formatMoney } from '@/utils/money';
import { Text, type AppTextProps } from './Text';

/**
 * Money value that counts smoothly to its new value (≈450 ms). Respects
 * "Reduce motion" and the privacy "hide balances" setting. Screen readers get
 * the final value immediately.
 */
export function AnimatedAmount({
  value,
  currency,
  hidden,
  signed,
  ...textProps
}: { value: number; currency: string; hidden?: boolean; signed?: boolean } & AppTextProps) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  const reduceMotion = useRef(false);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled()
      .then((v) => (reduceMotion.current = v))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (hidden || reduceMotion.current || from.current === value) {
      from.current = value;
      setShown(value);
      return;
    }
    const start = from.current;
    const diff = value - start;
    const t0 = Date.now();
    let raf = 0;
    const step = () => {
      const p = Math.min(1, (Date.now() - t0) / 450);
      const eased = 1 - Math.pow(1 - p, 3);
      setShown(Math.round(start + diff * eased));
      if (p < 1) raf = requestAnimationFrame(step);
      else from.current = value;
    };
    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
      from.current = value;
    };
  }, [value, hidden]);

  const finalText = formatMoney(value, currency, { hidden, signed });
  return (
    <Text accessibilityLabel={hidden ? 'Amount hidden' : finalText} {...textProps}>
      {formatMoney(shown, currency, { hidden, signed })}
    </Text>
  );
}
