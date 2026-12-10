import { loadRequests } from '@/features/staff/actions';
import RequestLog from '@/features/staff/request-log';
import StaffSidebar from '@/features/staff/staff-sidebar';
import '../staff.css';

export default async function RequestsPage() {
  const board = await loadRequests();
  return (
    <main className='staff-board'>
      <StaffSidebar role={board.role} active='requests' />
      <div className='kitchen-content'>
        <header>Myint Myat Thu Restaurant</header>
        <h1>Service requests</h1>
        <p>Requests from guests in the dining room.</p>
        <RequestLog requests={board.requests} />
      </div>
    </main>
  );
}
