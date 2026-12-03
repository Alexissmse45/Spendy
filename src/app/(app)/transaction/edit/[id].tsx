import { useLocalSearchParams } from 'expo-router';
import { ErrorState } from '@/components/common/Feedback';
import { TransactionForm } from '@/components/forms/TransactionForm';
import { useData } from '@/contexts/DataContext';

export default function EditTransaction() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const data = useData();
  const tx = data.transactions.find((t) => t.id === id);
  if (!tx) return <ErrorState message="This transaction no longer exists. It may have been deleted on another device." />;
  return <TransactionForm existing={tx} />;
}
