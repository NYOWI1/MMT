import { redirect } from 'next/navigation';
export const dynamic = 'force-dynamic';
export default function Home() {
  if (process.env.NODE_ENV === 'development' && process.env.MMT_DEMO_TOKEN)
    redirect('/table/' + process.env.MMT_DEMO_TOKEN);
  return (
    <main className='shell'>
      <h1>Myint Myat Thu Restaurant</h1>
      <p>Scan the QR code on your table to start ordering.</p>
    </main>
  );
}
