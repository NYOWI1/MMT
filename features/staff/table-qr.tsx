'use client';

import {useEffect, useState} from 'react';
import {QRCodeSVG} from 'qrcode.react';

export default function TableQr({label, token, lanHost}: {label: string; token: string; lanHost?: string}) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    const link = new URL('/table/' + token, window.location.origin);
    if (lanHost && ['localhost', '127.0.0.1', '[::1]'].includes(link.hostname)) {
      link.hostname = lanHost;
    }
    setUrl(link.href);
  }, [token, lanHost]);
  return <section className="table-qr">
    <div><h2>Myint Myat Thu Restaurant</h2><h2>{label}</h2>
      <strong>Ordering link</strong><p><a href={url || undefined}>{url}</a></p>
      <button onClick={() => window.print()} disabled={!url}>Print QR</button>
    </div>
    {url && <QRCodeSVG value={url} size={330} marginSize={4} title={label + ' ordering QR code'}/>}
  </section>;
}
