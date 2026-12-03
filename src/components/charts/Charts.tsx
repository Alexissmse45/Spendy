import React, { useState } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { Text } from '@/components/common/Text';
import { radius, spacing } from '@/theme/colors';
import { useTheme } from '@/theme/ThemeProvider';
import { formatMoney } from '@/utils/money';

/* ------------------------------------------------------------------ Donut */

export interface DonutSlice {
  key: string;
  label: string;
  value: number;
  color: string;
}

function arcPath(cx: number, cy: number, r: number, start: number, end: number): string {
  const s = { x: cx + r * Math.cos(start), y: cy + r * Math.sin(start) };
  const e = { x: cx + r * Math.cos(end), y: cy + r * Math.sin(end) };
  const large = end - start > Math.PI ? 1 : 0;
  return `M ${s.x} ${s.y} A ${r} ${r} 0 ${large} 1 ${e.x} ${e.y}`;
}

export function DonutChart({ slices, currency, size = 168, centerLabel, hidden }: { slices: DonutSlice[]; currency: string; size?: number; centerLabel: string; hidden?: boolean }) {
  const { colors } = useTheme();
  const [active, setActive] = useState<string | null>(null);
  const total = slices.reduce((s, x) => s + x.value, 0);
  const stroke = size * 0.16;
  const r = (size - stroke) / 2;
  const c = size / 2;
  let angle = -Math.PI / 2;
  const sel = slices.find((s) => s.key === active);

  return (
    <View style={styles.donutRow}>
      <View accessible accessibilityLabel={`Spending breakdown. ${slices.map((s) => `${s.label} ${Math.round((s.value / (total || 1)) * 100)}%`).join(', ')}`}>
        <Svg width={size} height={size}>
          <Circle cx={c} cy={c} r={r} stroke={colors.surfaceAlt} strokeWidth={stroke} fill="none" />
          {total > 0 &&
            slices.map((s) => {
              const sweep = (s.value / total) * Math.PI * 2;
              const start = angle;
              const end = angle + Math.max(sweep - 0.02, 0.001);
              angle += sweep;
              if (sweep >= Math.PI * 2 - 0.0001) {
                return <Circle key={s.key} cx={c} cy={c} r={r} stroke={s.color} strokeWidth={stroke} fill="none" onPress={() => setActive(s.key)} />;
              }
              return (
                <Path
                  key={s.key}
                  d={arcPath(c, c, r, start, end)}
                  stroke={s.color}
                  strokeWidth={active === s.key ? stroke + 6 : stroke}
                  strokeLinecap="butt"
                  fill="none"
                  onPress={() => setActive(active === s.key ? null : s.key)}
                />
              );
            })}
        </Svg>
        <View style={[StyleSheet.absoluteFill, styles.donutCenter]} pointerEvents="none">
          <Text variant="subtitle" weight="800" numberOfLines={1} adjustsFontSizeToFit style={{ maxWidth: size - stroke * 2 - 8 }}>
            {formatMoney(sel ? sel.value : total, currency, { compact: true, hidden })}
          </Text>
          <Text variant="small" tone="muted" numberOfLines={1}>
            {sel ? sel.label : centerLabel}
          </Text>
        </View>
      </View>
      <View style={{ flex: 1, gap: 6 }}>
        {slices.slice(0, 6).map((s) => (
          <Pressable key={s.key} onPress={() => setActive(active === s.key ? null : s.key)} style={styles.legendRow} accessibilityRole="button">
            <View style={[styles.dot, { backgroundColor: s.color }]} />
            <Text variant="caption" numberOfLines={1} style={{ flex: 1 }} weight={active === s.key ? '700' : '400'}>
              {s.label}
            </Text>
            <Text variant="caption" tone="muted">
              {total ? Math.round((s.value / total) * 100) : 0}%
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

/* ------------------------------------------------------------------ Bars */

export interface BarGroup {
  key: string;
  label: string;
  values: { value: number; color: string; name: string }[];
}

export function BarChart({ groups, currency, height = 180, hidden }: { groups: BarGroup[]; currency: string; height?: number; hidden?: boolean }) {
  const { colors } = useTheme();
  const { width: screenW } = useWindowDimensions();
  const width = screenW - spacing.lg * 4;
  const [active, setActive] = useState<string | null>(null);
  const max = Math.max(1, ...groups.flatMap((g) => g.values.map((v) => v.value)));
  const chartH = height - 24;
  const slot = width / Math.max(groups.length, 1);
  const perGroup = groups[0]?.values.length ?? 1;
  const barW = Math.min(18, (slot * 0.7) / perGroup);
  const sel = groups.find((g) => g.key === active);

  return (
    <View>
      {sel ? (
        <Animated.View entering={FadeIn} style={[styles.tooltip, { backgroundColor: colors.surfaceAlt }]}>
          <Text variant="caption" weight="700">
            {sel.label}
          </Text>
          {sel.values.map((v) => (
            <Text key={v.name} variant="caption" style={{ color: v.color }}>
              {v.name}: {formatMoney(v.value, currency, { hidden })}
            </Text>
          ))}
        </Animated.View>
      ) : null}
      <Svg width={width} height={height}>
        {[0.25, 0.5, 0.75, 1].map((p) => (
          <Line key={p} x1={0} x2={width} y1={chartH - chartH * p} y2={chartH - chartH * p} stroke={colors.chartGrid} strokeWidth={1} />
        ))}
        {groups.map((g, gi) => {
          const x0 = gi * slot + (slot - barW * perGroup - (perGroup - 1) * 3) / 2;
          return (
            <G key={g.key} onPress={() => setActive(active === g.key ? null : g.key)}>
              <Rect x={gi * slot} y={0} width={slot} height={height} fill="transparent" />
              {g.values.map((v, vi) => {
                const h = Math.max(v.value > 0 ? 3 : 0, (v.value / max) * (chartH - 8));
                return <Rect key={v.name} x={x0 + vi * (barW + 3)} y={chartH - h} width={barW} height={h} rx={4} fill={v.color} opacity={active && active !== g.key ? 0.45 : 1} />;
              })}
              <SvgText x={gi * slot + slot / 2} y={height - 6} fontSize={11} fill={colors.textMuted} textAnchor="middle">
                {g.label}
              </SvgText>
            </G>
          );
        })}
      </Svg>
    </View>
  );
}

/* ------------------------------------------------------------------ Line */

export function LineChart({ points, currency, height = 160, color, hidden }: { points: { label: string; value: number }[]; currency: string; height?: number; color?: string; hidden?: boolean }) {
  const { colors } = useTheme();
  const { width: screenW } = useWindowDimensions();
  const width = screenW - spacing.lg * 4;
  const [active, setActive] = useState<number | null>(null);
  const stroke = color ?? colors.primary;
  const max = Math.max(1, ...points.map((p) => p.value));
  const padY = 12;
  const h = height - padY * 2 - 16;
  const step = points.length > 1 ? width / (points.length - 1) : width;
  const xy = points.map((p, i) => ({ x: points.length > 1 ? i * step : width / 2, y: padY + h - (p.value / max) * h }));
  const d = xy.map((p, i) => `${i ? 'L' : 'M'} ${p.x} ${p.y}`).join(' ');
  const area = xy.length ? `${d} L ${xy[xy.length - 1].x} ${padY + h} L ${xy[0].x} ${padY + h} Z` : '';
  const labelEvery = Math.ceil(points.length / 6);

  return (
    <View>
      {active != null && points[active] ? (
        <Animated.View entering={FadeIn} style={[styles.tooltip, { backgroundColor: colors.surfaceAlt }]}>
          <Text variant="caption" weight="700">
            {points[active].label}: {formatMoney(points[active].value, currency, { hidden })}
          </Text>
        </Animated.View>
      ) : null}
      <Svg width={width} height={height}>
        <Line x1={0} x2={width} y1={padY + h} y2={padY + h} stroke={colors.chartGrid} />
        {area ? <Path d={area} fill={stroke} opacity={0.12} /> : null}
        {d ? <Path d={d} stroke={stroke} strokeWidth={2.5} fill="none" strokeLinejoin="round" strokeLinecap="round" /> : null}
        {xy.map((p, i) => (
          <G key={i} onPress={() => setActive(active === i ? null : i)}>
            <Rect x={p.x - step / 2} y={0} width={Math.max(step, 12)} height={height} fill="transparent" />
            {(active === i || points.length <= 12) && <Circle cx={p.x} cy={p.y} r={active === i ? 6 : 3.5} fill={stroke} stroke={colors.surface} strokeWidth={2} />}
            {i % labelEvery === 0 ? (
              <SvgText x={p.x} y={height - 2} fontSize={10} fill={colors.textMuted} textAnchor={i === 0 ? 'start' : i === points.length - 1 ? 'end' : 'middle'}>
                {points[i].label}
              </SvgText>
            ) : null}
          </G>
        ))}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  donutRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  donutCenter: { alignItems: 'center', justifyContent: 'center' },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 24 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  tooltip: { alignSelf: 'flex-start', borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: 4, marginBottom: 6 },
});
