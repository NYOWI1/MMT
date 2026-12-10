import 'server-only';
import sharp from 'sharp';
import {createHash} from 'node:crypto';
import {mkdir,writeFile} from 'node:fs/promises';
import {createClient} from '@supabase/supabase-js';

export async function saveMenuPhoto(file:File):Promise<string> {
  if (file.size>5*1024*1024) throw Error('Choose a photo smaller than 5 MB.');
  const image=sharp(Buffer.from(await file.arrayBuffer()),{limitInputPixels:40000000});
  const metadata=await image.metadata().catch(()=>null);
  if (!metadata || !['jpeg','png','webp'].includes(metadata.format)) throw Error('Choose a JPEG, PNG or WebP image.');
  const bytes=await image.rotate().resize(1000,1000,{fit:'inside',withoutEnlargement:true}).webp({quality:82}).toBuffer();
  const name=createHash('sha256').update(bytes).digest('hex')+'.webp';
  if (process.env.NODE_ENV==='development' && process.env.MMT_LOCAL_DB) {
    await mkdir('.local/menu-images',{recursive:true});
    await writeFile('.local/menu-images/'+name,bytes);
    return '/menu-images/'+name;
  }
  const bucket=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.SUPABASE_SECRET_KEY!).storage.from('menu-images');
  const {error}=await bucket.upload(name,bytes,{contentType:'image/webp',upsert:true});
  if(error) throw Error('Could not save the photo. Please try again.');
  return bucket.getPublicUrl(name).data.publicUrl;
}
