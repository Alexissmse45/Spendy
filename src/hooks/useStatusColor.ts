import type { PaymentStatus } from '@/types/models';
import { useTheme } from '@/theme/ThemeProvider';

export function useStatusColor() {
  const { colors } = useTheme();
  return (s: PaymentStatus) =>
    ({ upcoming: colors.primary, due_soon: colors.warning, overdue: colors.error, paid: colors.positive, cancelled: colors.textMuted })[s];
}
