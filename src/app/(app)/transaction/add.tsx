import { useLocalSearchParams } from 'expo-router';
import { TransactionForm } from '@/components/forms/TransactionForm';

export default function AddTransaction() {
  const { type } = useLocalSearchParams<{ type?: string }>();
  return <TransactionForm initialType={type === 'income' ? 'income' : 'expense'} />;
}
