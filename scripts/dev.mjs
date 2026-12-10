import {spawn} from 'node:child_process';
import {networkInterfaces} from 'node:os';
import nextEnv from '@next/env';
import {openDatabase} from './local-db.mjs';
nextEnv.loadEnvConfig(process.cwd(),true);
let db;
const env={...process.env,NEXT_TELEMETRY_DISABLED:'1'};
const args=process.argv.slice(2);
const lan=args.includes('--lan');
if(lan){
 const entries=Object.entries(networkInterfaces()).sort(([a],[b])=>Number(b==='en0')-Number(a==='en0'));
 const address=entries.flatMap(([,addresses])=>addresses??[]).find(ip=>ip.family==='IPv4'&&!ip.internal);
 if(!address) throw Error('Connect to Wi-Fi before starting LAN mode.');
 env.MMT_LAN_HOST=address.address;
 console.log('Phone access enabled on '+address.address);
}
if(!env.NEXT_PUBLIC_SUPABASE_URL&&!env.SUPABASE_SECRET_KEY){
 db=await openDatabase('.local',Number(env.MMT_PG_PORT||55435));
 env.MMT_LOCAL_DB=db.url;
 env.MMT_DEMO_TOKEN=(await db.sql`select qr_token from restaurant_tables where number=5`)[0].qr_token;
 console.log('Local development · Table 05 opens at the home page.');
}
const app=spawn(process.execPath,['node_modules/next/dist/bin/next','dev','--webpack','-H',lan?'0.0.0.0':'127.0.0.1',...args.filter(arg=>arg!=='--lan')],{stdio:'inherit',env});
for(const sig of ['SIGINT','SIGTERM'])process.on(sig,()=>app.kill(sig));
app.on('exit',async code=>{await db?.close();process.exit(code??0)});
