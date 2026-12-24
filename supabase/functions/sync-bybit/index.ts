import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {createClient} from "https://esm.sh/@supabase/supabase-js@2";
const cors={"Access-Control-Allow-Origin":"https://powfoliotradinganalytics.vercel.app","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const json=(b:unknown,s=200)=>new Response(JSON.stringify(b),{status:s,headers:{...cors,"Content-Type":"application/json"}});
const hex=(b:ArrayBuffer)=>[...new Uint8Array(b)].map(v=>v.toString(16).padStart(2,"0")).join("");
async function sign(secret:string,value:string){const k=await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);return hex(await crypto.subtle.sign("HMAC",k,new TextEncoder().encode(value)));}
type BybitExecution={execId:string;orderId?:string;symbol:string;side?:string;execPrice:string;execQty:string;execFee?:string;feeCurrency?:string;closedPnl?:string;execTime:string};
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});if(req.method!=="POST")return json({error:"method_not_allowed"},405);
 const url=Deno.env.get("SUPABASE_URL")!,anon=Deno.env.get("SUPABASE_ANON_KEY")!,service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
 const auth=req.headers.get("Authorization");if(!auth)return json({error:"unauthorized"},401);
 const userClient=createClient(url,anon,{global:{headers:{Authorization:auth}},auth:{persistSession:false}});const {data:{user}}=await userClient.auth.getUser();if(!user)return json({error:"unauthorized"},401);
 let body:{connectionId?:string};try{body=await req.json()}catch{return json({error:"invalid_request"},400)}if(!body.connectionId)return json({error:"missing_connection"},400);
 const admin=createClient(url,service,{auth:{persistSession:false}});
 const {data:c,error:ce}=await admin.from("exchange_connections").select("id,user_id,exchange,status,sync_cursor,environment").eq("id",body.connectionId).eq("user_id",user.id).single();
 if(ce||!c||c.exchange!=="bybit"||c.status==="disconnected")return json({error:"connection_not_found"},404);
 const {data:ss,error:se}=await admin.rpc("read_bybit_connection_secret",{p_connection_id:c.id});const secret=ss?.[0];if(se||!secret?.api_key||!secret?.api_secret)return json({error:"credential_unavailable"},500);
 const key=secret.api_key,sec=secret.api_secret,recv="5000",host=c.environment==="demo"?"https://api-demo.bybit.com":"https://api.bybit.com";
 let cursors:Record<string,string>={linear:"",spot:""};
 if(c.sync_cursor){try{const parsed=JSON.parse(c.sync_cursor);if(parsed&&typeof parsed==="object")cursors={...cursors,...parsed};else cursors.linear=c.sync_cursor;}catch{cursors.linear=c.sync_cursor;}}
 let imported=0,pages=0;const counts:Record<string,number>={linear:0,spot:0};
 try{
  await admin.rpc("update_bybit_connection_status",{p_connection_id:c.id,p_user_id:user.id,p_status:"syncing",p_error_code:null});
  for(const category of ["linear","spot"]){
   let cursor=cursors[category]||"";let categoryPages=0;
   do{
    const params=new URLSearchParams({category,limit:"100"});if(cursor)params.set("cursor",cursor);const q=params.toString(),ts=Date.now().toString(),sig=await sign(sec,ts+key+recv+q);
    const res=await fetch(host+"/v5/execution/list?"+q,{headers:{"X-BAPI-API-KEY":key,"X-BAPI-TIMESTAMP":ts,"X-BAPI-RECV-WINDOW":recv,"X-BAPI-SIGN":sig,"X-BAPI-SIGN-TYPE":"2"},signal:AbortSignal.timeout(15000)});
    const p=await res.json();if(!res.ok||p.retCode!==0)throw new Error("bybit_"+category+"_sync_failed");
    const rows=(p.result?.list??[]) as BybitExecution[];
    if(rows.length){const records=rows.map((x)=>({user_id:user.id,connection_id:c.id,exchange:"bybit",market_type:category,exchange_record_id:String(x.execId),order_id:x.orderId??null,symbol:x.symbol,side:x.side??null,price:x.execPrice,quantity:x.execQty,fee:x.execFee??null,fee_currency:x.feeCurrency??null,realized_pnl:category==="linear"?(x.closedPnl??null):null,executed_at:new Date(Number(x.execTime)).toISOString(),raw_payload:x}));const {error}=await admin.from("executions").upsert(records,{onConflict:"connection_id,market_type,exchange_record_id",ignoreDuplicates:true});if(error)throw new Error("database_write_failed");imported+=records.length;counts[category]+=records.length;}
    cursor=p.result?.nextPageCursor||"";cursors[category]=cursor;const {error:cursorError}=await admin.from("exchange_connections").update({sync_cursor:JSON.stringify(cursors)}).eq("id",c.id).eq("user_id",user.id);if(cursorError)throw new Error("checkpoint_failed");categoryPages++;pages++;
   }while(cursor&&categoryPages<10);
  }
  await admin.rpc("update_bybit_connection_status",{p_connection_id:c.id,p_user_id:user.id,p_status:"active",p_error_code:null});
  return json({success:true,imported,counts,pages,hasMore:Boolean(cursors.linear||cursors.spot),message:"Linear and spot execution history sync completed for this batch."});
 }catch(e){await admin.rpc("update_bybit_connection_status",{p_connection_id:c.id,p_user_id:user.id,p_status:"error",p_error_code:"sync_failed"});return json({error:e instanceof Error?e.message:"sync_failed"},502);}
});