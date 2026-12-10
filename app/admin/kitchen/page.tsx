import { loadKitchen } from '@/features/staff/actions';
import Board from '@/features/staff/kitchen-board';
import '../staff.css';
export default async function KitchenPage() {
  return <Board initial={await loadKitchen()} />;
}
