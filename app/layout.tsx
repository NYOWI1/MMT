import './globals.css';
import type { Metadata } from 'next';
export const metadata: Metadata = {
  title: 'MMT · Myint Myat Thu Restaurant',
  description: 'Order together at Myint Myat Thu Restaurant.'
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang='en'>
      <body>{children}</body>
    </html>
  );
}
