import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {createClient} from "https://esm.sh/@supabase/supabase-js@2";
const allowedOrigins=new Set([
 "https://powanalytics.powfolio.xyz",
 "https://powfoliotradinganalytics.vercel.app",
]);
function corsHeaders(req:Request){
 const origin=req.headers.get("Origin");
 const headers:Record<string,string>={
  "Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type, x-supabase-api-version",
  "Access-Control-Allow-Methods":"POST, OPTIONS",
  "Access-Control-Max-Age":"86400",
  "Vary":"Origin",
 };
 if(origin&&allowedOrigins.has(origin))headers["Access-Control-Allow-Origin"]=origin;
 return headers;
}
const hex=(b:ArrayBuffer)=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("");
const numericOrNull=(value:unknown)=>value==null||String(value).trim()===""?null:String(value);
async function sign(secret:string,value:string){const k=await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);return hex(await crypto.subtle.sign("HMAC",k,new TextEncoder().encode(value)));}
async function get(host:string,key:string,secret:string,category:string,settleCoin:string|undefined,admin:ReturnType<typeof createClient>,connectionId:string,userId:string,environment:string){const query=new URLSearchParams({category,limit:"200"});if(settleCoin)query.set("settleCoin",settleCoin);const q=query.toString(),ts=Date.now().toString(),recv="5000",signature=await sign(secret,ts+key+recv+q),started=Date.now();let response:Response;try{response=await fetch(host+"/v5/position/list?"+q,{headers:{"X-BAPI-API-KEY":key,"X-BAPI-TIMESTAMP":ts,"X-BAPI-RECV-WINDOW":recv,"X-BAPI-SIGN":signature,"X-BAPI-SIGN-TYPE":"2"},signal:AbortSignal.timeout(10000)});}catch(error){await admin.from("ops_events").insert({event_name:"exchange_api_request",actor_user_id:userId,route:"/v5/position/list",method:"GET",status_code:null,duration_ms:Date.now()-started,details:{exchange:"bybit",connection_id:connectionId,environment,category,settle_coin:settleCoin??null,ret_code:null,ret_msg:error instanceof Error?error.message:"network_error"}});throw error;}const payload=await response.json().catch(()=>null);await admin.from("ops_events").insert({event_name:"exchange_api_request",actor_user_id:userId,route:"/v5/position/list",method:"GET",status_code:response.status,duration_ms:Date.now()-started,details:{exchange:"bybit",connection_id:connectionId,environment,category,settle_coin:settleCoin??null,ret_code:Number.isFinite(Number(payload?.retCode))?Number(payload.retCode):null,ret_msg:typeof payload?.retMsg==="string"?payload.retMsg:null}});return {response,payload};}
Deno.serve(async req=>{
 const cors=corsHeaders(req);
 const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json","Cache-Control":"no-store"}});
 const origin=req.headers.get("Origin");
 if(origin&&!allowedOrigins.has(origin))return json({error:"origin_not_allowed"},403);
 try {
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors});if(req.method!=="POST")return json({error:"method_not_allowed"},405);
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
   const result=await get(host,credentials.api_key,credentials.api_secret,category,settleCoin,admin,connection.id,user.id,connection.environment);
   if(!result.response.ok||result.payload?.retCode!==0)return json({error:"bybit_position_fetch_failed",message:category+" "+(settleCoin??"")+" positions failed (Bybit "+String(result.payload?.retCode??result.response.status)+").",category,settleCoin},502);
   const active=((result.payload.result?.list??[]) as Record<string,unknown>[]).filter(p=>Number(p.size??0)!==0).map(p=>({...p,category,settleCoin}));
   combined.push(...active);
  }
  positions[category]=combined;
 }
 const flattened=[...positions.linear,...positions.inverse];
 return json({success:true,environment:connection.environment,updatedAt:now,refreshIntervalMs:30000,positions:flattened.map((p:Record<string,unknown>)=>({market_type:p.category??undefined,symbol:p.symbol,side:p.side,size:p.size,avg_price:p.avgPrice,mark_price:p.markPrice,leverage:p.leverage,unrealized_pnl:p.unrealisedPnl,position_value:p.positionValue,liquidation_price:p.liqPrice,take_profit:p.takeProfit,stop_loss:p.stopLoss,position_idx:p.positionIdx,updated_at_exchange:p.updatedTime?new Date(Number(p.updatedTime)).toISOString():null,connection_id:connection.id}))});
} catch(error) { console.error("live_positions_unhandled",error instanceof Error?error.message:String(error)); return json({error:"live_positions_failed",message:"The exchange position refresh failed. Retry in a moment."},500); }
});
