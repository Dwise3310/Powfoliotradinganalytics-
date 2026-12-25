import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {createClient} from "https://esm.sh/@supabase/supabase-js@2";
const cors={"Access-Control-Allow-Origin":"https://powfoliotradinganalytics.vercel.app","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json","Cache-Control":"no-store"}});
const hex=(b:ArrayBuffer)=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("");
const numericOrNull=(value:unknown)=>value==null||String(value).trim()===""?null:String(value);
async function sign(secret:string,value:string){const k=await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);return hex(await crypto.subtle.sign("HMAC",k,new TextEncoder().encode(value)));}
async function get(host:string,key:string,secret:string,category:string,settleCoin?:string){const query=new URLSearchParams({category,limit:"200"});if(settleCoin)query.set("settleCoin",settleCoin);const q=query.toString(),ts=Date.now().toString(),recv="5000",signature=await sign(secret,ts+key+recv+q);const response=await fetch(host+"/v5/position/list?"+q,{headers:{"X-BAPI-API-KEY":key,"X-BAPI-TIMESTAMP":ts,"X-BAPI-RECV-WINDOW":recv,"X-BAPI-SIGN":signature,"X-BAPI-SIGN-TYPE":"2"},signal:AbortSignal.timeout(10000)});const payload=await response.json().catch(()=>null);return {response,payload};}
Deno.serve(async req=>{
 try {
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});if(req.method!=="POST")return json({error:"method_not_allowed"},405);
 const url=Deno.env.get("SUPABASE_URL"),anon=Deno.env.get("SUPABASE_ANON_KEY"),service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");if(!url||!anon||!service)return json({error:"server_configuration_error"},500);
 const auth=req.headers.get("Authorization");if(!auth)return json({error:"unauthorized"},401);
 const userClient=createClient(url,anon,{global:{headers:{Authorization:auth}},auth:{persistSession:false}});const {data:{user}}=await userClient.auth.getUser();if(!user)return json({error:"unauthorized"},401);
 let body:{connectionId?:string};try{body=await req.json()}catch{return json({error:"invalid_request"},400)}if(!body.connectionId)return json({error:"missing_connection"},400);
 const admin=createClient(url,service,{auth:{persistSession:false}});
 const {data:connection,error}=await admin.from("exchange_connections").select("id,user_id,exchange,status,environment").eq("id",body.connectionId).eq("user_id",user.id).single();
 if(error||!connection||connection.exchange!=="bybit"||connection.status==="disconnected")return json({error:"connection_not_found"},404);
 const {data:rows,error:secretError}=await admin.rpc("read_bybit_connection_secret",{p_connection_id:connection.id});const credentials=rows?.[0];if(secretError||!credentials?.api_key||!credentials?.api_secret)return json({error:"credential_unavailable"},500);
 const host=connection.environment==="demo"?"https://api-demo.bybit.com":"https://api.bybit.com",positions:Record<string,unknown[]>={linear:[],inverse:[]},now=new Date().toISOString();
 for(const category of ["linear","inverse"]){
  const combined:Record<string,unknown>[]=[];
  for(const settleCoin of (category==="linear"?["USDT","USDC"]:[undefined])){
   const result=await get(host,credentials.api_key,credentials.api_secret,category,settleCoin);
   if(!result.response.ok||result.payload?.retCode!==0)return json({error:"bybit_position_fetch_failed",message:category+" "+(settleCoin??"")+" positions failed (Bybit "+String(result.payload?.retCode??result.response.status)+").",category,settleCoin},502);
   const active=((result.payload.result?.list??[]) as Record<string,unknown>[]).filter(p=>Number(p.size??0)!==0).map(p=>({...p,category,settleCoin}));
   combined.push(...active);
   const records=active.map(p=>({user_id:user.id,connection_id:connection.id,exchange:"bybit",market_type:category,symbol:String(p.symbol),position_idx:Number(p.positionIdx??0),side:p.side??null,size:numericOrNull(p.size)??"0",avg_price:numericOrNull(p.avgPrice),mark_price:numericOrNull(p.markPrice),leverage:numericOrNull(p.leverage),unrealized_pnl:numericOrNull(p.unrealisedPnl),position_value:numericOrNull(p.positionValue),liquidation_price:numericOrNull(p.liqPrice),take_profit:numericOrNull(p.takeProfit),stop_loss:numericOrNull(p.stopLoss),updated_at_exchange:p.updatedTime?new Date(Number(p.updatedTime)).toISOString():null,last_seen_at:now,raw_payload:p}));
   if(records.length){const {error:upsertError}=await admin.from("live_positions").upsert(records,{onConflict:"connection_id,market_type,symbol,position_idx"});if(upsertError)return json({error:"position_cache_failed",message:upsertError.message},500);}
  }
  positions[category]=combined;
  const {error:staleError}=await admin.from("live_positions").delete().eq("connection_id",connection.id).eq("user_id",user.id).eq("market_type",category).lt("last_seen_at",new Date(Date.now()-30000).toISOString());
  if(staleError)return json({error:"position_cache_cleanup_failed",message:staleError.message},500);
 }
 const flattened=[...positions.linear,...positions.inverse];
 return json({success:true,environment:connection.environment,updatedAt:now,refreshIntervalMs:3000,positions:flattened.map((p:Record<string,unknown>)=>({market_type:p.category??undefined,symbol:p.symbol,side:p.side,size:p.size,avg_price:p.avgPrice,mark_price:p.markPrice,leverage:p.leverage,unrealized_pnl:p.unrealisedPnl,position_value:p.positionValue,liquidation_price:p.liqPrice,take_profit:p.takeProfit,stop_loss:p.stopLoss,position_idx:p.positionIdx,updated_at_exchange:p.updatedTime?new Date(Number(p.updatedTime)).toISOString():null,connection_id:connection.id}))});
} catch(error) { console.error("live_positions_unhandled",error instanceof Error?error.message:String(error)); return json({error:"live_positions_failed",message:"The exchange position refresh failed. Retry in a moment."},500); }
});
