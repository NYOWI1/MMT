import {readFile} from 'node:fs/promises';

export async function GET(_:Request,{params}:{params:Promise<{file:string}>}) {
  const {file}=await params;
  if(process.env.NODE_ENV!=='development'||!process.env.MMT_LOCAL_DB||!/^[a-f0-9]{64}\.webp$/.test(file)) return new Response(null,{status:404});
  const data=await readFile('.local/menu-images/'+file).catch(()=>null);
  return data ? new Response(new Uint8Array(data),{headers:{'Content-Type':'image/webp','Cache-Control':'public, max-age=31536000, immutable'}}) : new Response(null,{status:404});
}
