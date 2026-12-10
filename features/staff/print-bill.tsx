'use client';
export default function PrintBill() {
  return <button className="primary" onClick={() => window.print()}>Print bill</button>;
}
