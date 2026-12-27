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
const hex=(b:ArrayBuffer)=>[...new Uint8Array(b)].map(v=>v.toString(16).padStart(2,"0")).join("");
async function sign(secret:string,value:string){const k=await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);return hex(await crypto.subtle.sign("HMAC",k,new TextEncoder().encode(value)));}
type ApiMetric={endpoint:string;status_code:number|null;duration_ms:number;ret_code:number|null;ret_msg:string|null;category:string|null};
async function bybitGet(host:string,path:string,key:string,secret:string,query:string,metrics:ApiMetric[]){const ts=Date.now().toString(),recv="5000",sig=await sign(secret,ts+key+recv+query),started=Date.now();let res:Response;try{res=await fetch(host+path+"?"+query,{headers:{"X-BAPI-API-KEY":key,"X-BAPI-TIMESTAMP":ts,"X-BAPI-RECV-WINDOW":recv,"X-BAPI-SIGN":sig,"X-BAPI-SIGN-TYPE":"2"},signal:AbortSignal.timeout(15000)});}catch(error){metrics.push({endpoint:path,status_code:null,duration_ms:Date.now()-started,ret_code:null,ret_msg:error instanceof Error?error.message:"network_error",category:new URLSearchParams(query).get("category")});throw error;}const payload=await res.json().catch(()=>null);metrics.push({endpoint:path,status_code:res.status,duration_ms:Date.now()-started,ret_code:Number.isFinite(Number(payload?.retCode))?Number(payload.retCode):null,ret_msg:typeof payload?.retMsg==="string"?payload.retMsg:null,category:new URLSearchParams(query).get("category")});return {res,payload};}
type Exec={execId:string;orderId?:string;symbol:string;side?:string;execPrice:string;execQty:string;execFee?:string;feeCurrency?:string;closedPnl?:string;execTime:string};
type Order={orderId:string;symbol:string;side?:string;orderType?:string;orderStatus?:string;price?:string;qty?:string;cumExecQty?:string;avgPrice?:string;createdTime?:string;updatedTime?:string};
type Position={symbol:string;positionIdx?:number;side?:string;size?:string;avgPrice?:string;markPrice?:string;leverage?:string;unrealisedPnl?:string;curRealisedPnl?:string;positionValue?:string;updatedTime?:string};
type Funding={id:string;category?:string;symbol?:string;side?:string;currency?:string;funding?:string;fee?:string;cashFlow?:string;type?:string;transactionTime:string};
type ClosedPnl={orderId:string;symbol:string;side?:string;qty:string;closedSize?:string;avgEntryPrice?:string;avgExitPrice?:string;leverage?:string;closedPnl:string;openFee?:string;closeFee?:string;createdTime?:string;updatedTime:string};
function reason(code:number){const m:Record<number,string>={10001:"Invalid request parameters or time range.",10003:"API key does not match Live/Demo environment.",10004:"Signature mismatch. Recheck API secret.",10005:"API key lacks permission for this endpoint.",10006:"Bybit rate limit. Retry later.",10010:"Request IP is not allowlisted.",10002:"Timestamp/receive-window error."};return m[code]??"Bybit rejected the request. Check API permissions and environment.";}
const HISTORY_2Y_MS=730*24*60*60*1000;
const HISTORY_BOUNDARY_BUFFER_MS=60*60*1000;
const safeHistoryStart=()=>Date.now()-HISTORY_2Y_MS+HISTORY_BOUNDARY_BUFFER_MS;
const bybitDetail=(payload:any)=>String(payload?.retMsg??"no detail").slice(0,240);
const numericText=(value:unknown):string|null=>{
 if(value===null||value===undefined)return null;
 const text=String(value).trim();
 if(!text)return null;
 const numeric=Number(text);
 return Number.isFinite(numeric)?text:null;
};
const requiredNumericText=(value:unknown,label:string):string=>{
 const normalized=numericText(value);
 if(normalized===null)throw new Error(label+" is missing or invalid in the Bybit response.");
 return normalized;
};

Deno.serve(async req=>{
 const cors=corsHeaders(req);
 const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json","Cache-Control":"no-store"}});
 const origin=req.headers.get("Origin");
 if(origin&&!allowedOrigins.has(origin))return json({error:"origin_not_allowed"},403);
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors});if(req.method!=="POST")return json({error:"method_not_allowed"},405);
 const url=Deno.env.get("SUPABASE_URL"),anon=Deno.env.get("SUPABASE_ANON_KEY"),service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");if(!url||!anon||!service)return json({error:"server_configuration_error"},500);
 const admin=createClient(url,service,{auth:{persistSession:false}});
 let body:{connectionId?:string;incrementalOnly?:boolean};try{body=await req.json()}catch{return json({error:"invalid_request"},400)}if(!body.connectionId)return json({error:"missing_connection"},400);
 const cronHeader=req.headers.get("x-sync-secret");
 let cronAuthorized=false;
 if(cronHeader){const verified=await admin.rpc("verify_bybit_sync_cron_secret",{p_secret:cronHeader});cronAuthorized=verified.data===true;if(!cronAuthorized)return json({error:"unauthorized"},401);}
 const auth=req.headers.get("Authorization");
 let user:{id:string}|null=null;
 if(!cronAuthorized){if(!auth)return json({error:"unauthorized"},401);const userClient=createClient(url,anon,{global:{headers:{Authorization:auth}},auth:{persistSession:false}});const authResult=await userClient.auth.getUser();user=authResult.data.user?{id:authResult.data.user.id}:null;if(!user)return json({error:"unauthorized"},401);}
 let connectionQuery=admin.from("exchange_connections").select("id,user_id,exchange,status,sync_cursor,environment").eq("id",body.connectionId);
 if(user)connectionQuery=connectionQuery.eq("user_id",user.id);
 const {data:c,error:ce}=await connectionQuery.single();
 const ownerId=user?.id??c?.user_id;
 if(ce||!c||c.exchange!=="bybit"||c.status==="disconnected"){console.error("sync_connection_lookup_failed",{code:ce?.code??null,message:ce?.message??null,found:!!c,exchange:c?.exchange??null,status:c?.status??null});return json({error:"connection_lookup_failed",message:ce?.message??"The selected API connection could not be found for this account. Refresh the API keys page and try again.",databaseCode:ce?.code??null},404);}
 const syncRequestId=crypto.randomUUID(),syncStartedAt=new Date().toISOString(),apiMetrics:ApiMetric[]=[];
  const {data:syncJob,error:syncJobError}=await admin.from("sync_jobs").insert({user_id:ownerId,connection_id:c.id,job_type:body.incrementalOnly?"incremental":"initial",status:"running",started_at:syncStartedAt}).select("id").maybeSingle();
  if(syncJobError)console.error("ops_sync_job_start_failed",{code:syncJobError.code,message:syncJobError.message});
  const syncJobId=syncJob?.id??null;
  const flushApiMetrics=async()=>{if(!apiMetrics.length)return;const rows=apiMetrics.map(m=>({event_name:"exchange_api_request",actor_user_id:ownerId,request_id:syncRequestId,route:m.endpoint,method:"GET",status_code:m.status_code,duration_ms:m.duration_ms,details:{exchange:"bybit",connection_id:c.id,environment:c.environment,ret_code:m.ret_code,ret_msg:m.ret_msg,category:m.category}}));const {error}=await admin.from("ops_events").insert(rows);if(error)console.error("ops_api_metrics_write_failed",{code:error.code,message:error.message,count:rows.length});};
  const {data:ss,error:se}=await admin.rpc("read_bybit_connection_secret",{p_connection_id:c.id});const secret=ss?.[0];if(se||!secret?.api_key||!secret?.api_secret){console.error("sync_credential_lookup_failed",{code:se?.code??null,message:se?.message??null,found:!!secret});if(syncJobId)await admin.from("sync_jobs").update({status:"failed",error_code:"credential_unavailable",finished_at:new Date().toISOString()}).eq("id",syncJobId);return json({error:"credential_unavailable",message:"The encrypted API credentials could not be retrieved. Reconnect this API key if the problem persists."},500);}
 const key=secret.api_key,sec=secret.api_secret,host=c.environment==="demo"?"https://api-demo.bybit.com":"https://api.bybit.com";
 let cursors:Record<string,string>={linear:"",inverse:"",spot:"",funding_linear:"",funding_inverse:""};try{const v=JSON.parse(c.sync_cursor||"{}");if(v&&typeof v==="object")cursors={...cursors,...v};}catch{cursors.linear=c.sync_cursor||"";}
  // Bybit Demo Trading only retains generated orders/trades for seven days. Do not
  // start a two-year historical backfill for demo keys: Bybit rejects those ranges.
  if(c.environment==="demo"){const demoFloor=Date.now()-7*24*60*60*1000;for(const prefix of ["execution_","order_","closed_"])for(const category of ["linear","inverse","spot"]){const k=prefix+category+"_from";if(!cursors[k]||Number(cursors[k])<demoFloor){cursors[k]=String(demoFloor);cursors[prefix+category+"_cursor"]="";}}if(!cursors.funding_all_from||Number(cursors.funding_all_from)<demoFloor){cursors.funding_all_from=String(demoFloor);cursors.funding_all_cursor="";}}
 const result={executions:{linear:0,inverse:0,spot:0},orders:{linear:0,inverse:0,spot:0},positions:{linear:0,inverse:0},funding:{linear:0,inverse:0},closed_positions:{linear:0,inverse:0},pages:0,checks:{executions:"pending",orders:"pending",positions:"pending",funding:"pending",closed_positions:"pending"} as Record<string,string>};let imported=0;
 try{
  await admin.rpc("update_bybit_connection_status",{p_connection_id:c.id,p_user_id:ownerId,p_status:"syncing",p_error_code:null});
  // Always refresh the latest seven days first so new connections show recent activity immediately.
  const recentEnd=Date.now(),recentStart=recentEnd-7*24*60*60*1000+1;
  for(const category of ["linear","inverse","spot"]){
   let cursor="",pages=0;do{const params=new URLSearchParams({category,startTime:String(recentStart),endTime:String(recentEnd),limit:"100"});if(cursor)params.set("cursor",cursor);const p=await bybitGet(host,"/v5/execution/list",key,sec,params.toString(),apiMetrics);if(!p.res.ok||p.payload?.retCode!==0){const code=Number(p.payload?.retCode??0);throw new Error(category+" recent executions: "+reason(code)+" (Bybit "+code+" — "+String(p.payload?.retMsg??"no detail")+")");}const rows=(p.payload.result?.list??[]) as Exec[];if(rows.length){const records=rows.map(x=>({user_id:ownerId,connection_id:c.id,exchange:"bybit",market_type:category,exchange_record_id:String(x.execId),order_id:x.orderId??null,symbol:x.symbol,side:x.side??null,price:requiredNumericText(x.execPrice,"Execution price"),quantity:requiredNumericText(x.execQty,"Execution quantity"),fee:numericText(x.execFee),fee_currency:x.feeCurrency??null,realized_pnl:category==="spot"?null:numericText(x.closedPnl),executed_at:new Date(Number(x.execTime)).toISOString(),raw_payload:x}));const {error}=await admin.from("executions").upsert(records,{onConflict:"connection_id,market_type,exchange_record_id",ignoreDuplicates:true});if(error)throw new Error("Saving recent executions failed: "+error.message);result.executions[category]+=records.length;imported+=records.length;}cursor=p.payload.result?.nextPageCursor||"";pages++;}while(cursor&&pages<10);
  }
  for(const category of ["linear","inverse","spot"]){
   let cursor="",pages=0;do{const params=new URLSearchParams({category,startTime:String(recentStart),endTime:String(recentEnd),limit:"50"});if(cursor)params.set("cursor",cursor);const p=await bybitGet(host,"/v5/order/history",key,sec,params.toString(),apiMetrics);if(!p.res.ok||p.payload?.retCode!==0){const code=Number(p.payload?.retCode??0);throw new Error(category+" recent order history: "+reason(code)+" (Bybit "+code+")");}const rows=(p.payload.result?.list??[]) as Order[];if(rows.length){const records=rows.map(x=>({user_id:ownerId,connection_id:c.id,exchange:"bybit",market_type:category,exchange_record_id:String(x.orderId),symbol:x.symbol,side:x.side??null,order_type:x.orderType??null,order_status:x.orderStatus??null,price:numericText(x.price),quantity:numericText(x.qty),filled_quantity:numericText(x.cumExecQty),average_price:numericText(x.avgPrice),created_at_exchange:x.createdTime?new Date(Number(x.createdTime)).toISOString():null,updated_at_exchange:x.updatedTime?new Date(Number(x.updatedTime)).toISOString():null,raw_payload:x}));const {error}=await admin.from("exchange_orders").upsert(records,{onConflict:"connection_id,market_type,exchange_record_id"});if(error)throw new Error("Saving recent order history failed: "+error.message);result.orders[category]+=records.length;}cursor=p.payload.result?.nextPageCursor||"";pages++;}while(cursor&&pages<10);
  }
  // Reconcile currently open orders on every incremental run; order history alone
  // does not reliably represent the live open-order set.
  for(const category of ["linear","inverse","spot"]){
   const params=new URLSearchParams({category,openOnly:"0",limit:"50"});
   if(category==="linear")params.set("settleCoin","USDT");
   const query=params.toString(),p=await bybitGet(host,"/v5/order/realtime",key,sec,query,apiMetrics);
   if(!p.res.ok||p.payload?.retCode!==0){const code=Number(p.payload?.retCode??0);throw new Error(category+" live orders: "+reason(code)+" (Bybit "+code+" — "+String(p.payload?.retMsg??"no detail")+")");}
   const rows=(p.payload.result?.list??[]) as Order[];
   if(rows.length){
    const records=rows.map(x=>({user_id:ownerId,connection_id:c.id,exchange:"bybit",market_type:category,exchange_record_id:String(x.orderId),symbol:x.symbol,side:x.side??null,order_type:x.orderType??null,order_status:x.orderStatus??null,price:numericText(x.price),quantity:numericText(x.qty),filled_quantity:numericText(x.cumExecQty),average_price:numericText(x.avgPrice),created_at_exchange:x.createdTime?new Date(Number(x.createdTime)).toISOString():null,updated_at_exchange:x.updatedTime?new Date(Number(x.updatedTime)).toISOString():null,raw_payload:x}));
    const {error}=await admin.from("exchange_orders").upsert(records,{onConflict:"connection_id,market_type,exchange_record_id"});
    if(error)throw new Error("Saving live "+category+" orders failed: "+error.message);
    result.orders[category]+=records.length;
   }
  }
  for(const category of ["linear","inverse"]){
   let cursor="",pages=0;do{const params=new URLSearchParams({category,startTime:String(recentStart),endTime:String(recentEnd),limit:"100"});if(cursor)params.set("cursor",cursor);const p=await bybitGet(host,"/v5/position/closed-pnl",key,sec,params.toString(),apiMetrics);if(!p.res.ok||p.payload?.retCode!==0){const code=Number(p.payload?.retCode??0);throw new Error(category+" recent closed positions: "+reason(code)+" (Bybit "+code+")");}const rows=(p.payload.result?.list??[]) as ClosedPnl[];if(rows.length){const records=rows.map(x=>{const qtyText=requiredNumericText(x.closedSize??x.qty,"Closed-position quantity"),entryText=numericText(x.avgEntryPrice),leverageText=numericText(x.leverage),qty=Number(qtyText),entry=entryText===null?0:Number(entryText),lev=leverageText===null?0:Number(leverageText),margin=lev>0&&entryText!==null?(category==="linear"?qty*entry/lev:entry>0?qty/entry/lev:null):null;return {user_id:ownerId,connection_id:c.id,exchange:"bybit",market_type:category,exchange_record_id:String(x.orderId),symbol:x.symbol,side:x.side??null,qty:qtyText,avg_entry_price:entryText,avg_exit_price:numericText(x.avgExitPrice),leverage:leverageText,closed_pnl:requiredNumericText(x.closedPnl,"Closed P&L"),open_fee:numericText(x.openFee)??"0",close_fee:numericText(x.closeFee)??"0",margin_used:margin,opened_at:x.createdTime?new Date(Number(x.createdTime)).toISOString():null,closed_at:new Date(Number(x.updatedTime)).toISOString(),raw_payload:x};});const {error}=await admin.from("closed_positions").upsert(records,{onConflict:"connection_id,market_type,exchange_record_id"});if(error)throw new Error("Saving recent closed positions failed: "+error.message);result.closed_positions[category]+=records.length;}cursor=p.payload.result?.nextPageCursor||"";pages++;}while(cursor&&pages<10);
  }
  {let cursor="",pages=0;do{const params=new URLSearchParams({accountType:"UNIFIED",type:"SETTLEMENT",startTime:String(recentStart),endTime:String(recentEnd),limit:"50"});if(cursor)params.set("cursor",cursor);const p=await bybitGet(host,"/v5/account/transaction-log",key,sec,params.toString(),apiMetrics);if(!p.res.ok||p.payload?.retCode!==0){const code=Number(p.payload?.retCode??0);throw new Error("Recent funding: "+reason(code)+" (Bybit "+code+")");}const rows=((p.payload.result?.list??[]) as Funding[]).filter(x=>x.category==="linear"||x.category==="inverse");if(rows.length){const records=rows.map(x=>({user_id:ownerId,connection_id:c.id,exchange:"bybit",market_type:x.category,exchange_record_id:String(x.id),symbol:x.symbol??null,side:x.side??null,currency:x.currency??null,funding_amount:numericText(x.cashFlow)??numericText(x.funding)??"0",trading_fee:numericText(x.fee),cash_flow:numericText(x.cashFlow),transaction_type:x.type??"SETTLEMENT",transaction_at:new Date(Number(x.transactionTime)).toISOString(),raw_payload:x}));const {error}=await admin.from("funding_payments").upsert(records,{onConflict:"connection_id,market_type,exchange_record_id"});if(error)throw new Error("Saving recent funding failed: "+error.message);for(const record of records)result.funding[record.market_type]+=1;}cursor=p.payload.result?.nextPageCursor||"";pages++;}while(cursor&&pages<10);}

  if(!body.incrementalOnly){
  // Execution history is available for two years; each API request is limited to seven days.
  for(const category of ["linear","inverse","spot"]){
   let from=Number(cursors["execution_"+category+"_from"]||safeHistoryStart()),cursor=cursors["execution_"+category+"_cursor"]||"",windows=0;
   while(from<Date.now()&&windows<10){
    const end=Math.min(from+7*24*60*60*1000-1,Date.now()),params=new URLSearchParams({category,startTime:String(from),endTime:String(end),limit:"100"});if(cursor)params.set("cursor",cursor);
    const p=await bybitGet(host,"/v5/execution/list",key,sec,params.toString(),apiMetrics);
    if(!p.res.ok||p.payload?.retCode!==0){const code=Number(p.payload?.retCode??0);throw new Error(category+" executions: "+reason(code)+" (Bybit "+code+" — "+bybitDetail(p.payload)+")");}
    const rows=(p.payload.result?.list??[]) as Exec[];
    if(rows.length){const records=rows.map(x=>({user_id:ownerId,connection_id:c.id,exchange:"bybit",market_type:category,exchange_record_id:String(x.execId),order_id:x.orderId??null,symbol:x.symbol,side:x.side??null,price:requiredNumericText(x.execPrice,"Execution price"),quantity:requiredNumericText(x.execQty,"Execution quantity"),fee:numericText(x.execFee),fee_currency:x.feeCurrency??null,realized_pnl:category==="spot"?null:numericText(x.closedPnl),executed_at:new Date(Number(x.execTime)).toISOString(),raw_payload:x}));const {error}=await admin.from("executions").upsert(records,{onConflict:"connection_id,market_type,exchange_record_id",ignoreDuplicates:true});if(error)throw new Error("Saving executions failed: "+error.message);result.executions[category]+=records.length;imported+=records.length;}
    cursor=p.payload.result?.nextPageCursor||"";if(cursor)cursors["execution_"+category+"_cursor"]=cursor;else{from=end+1;cursors["execution_"+category+"_from"]=from;cursors["execution_"+category+"_cursor"]="";}
    const {error:checkpointError}=await admin.from("exchange_connections").update({sync_cursor:JSON.stringify(cursors)}).eq("id",c.id).eq("user_id",ownerId);if(checkpointError)throw new Error("Saving execution history checkpoint failed.");
    if(cursor)break;windows++;
   }
   if(from>=Date.now()-1000){cursors["execution_"+category+"_from"]=Date.now()-7*24*60*60*1000;cursors["execution_"+category+"_cursor"]="";}
  }
  result.checks.executions="passed";
  for(const category of ["linear","inverse","spot"]){
   const orderParams=new URLSearchParams({category,openOnly:"0",limit:"50"});if(category==="linear")orderParams.set("settleCoin","USDT");const q=orderParams.toString(),p=await bybitGet(host,"/v5/order/realtime",key,sec,q,apiMetrics);
   if(!p.res.ok||p.payload?.retCode!==0){const code=Number(p.payload?.retCode??0);console.error("bybit_order_realtime_failed",{category,code,retMsg:p.payload?.retMsg??null,params:q,environment:c.environment});throw new Error(category+" orders: "+reason(code)+" (Bybit "+code+" — "+String(p.payload?.retMsg??"no detail")+")");}
   const rows=(p.payload.result?.list??[]) as Order[];
   if(rows.length){const records=rows.map(x=>({user_id:ownerId,connection_id:c.id,exchange:"bybit",market_type:category,exchange_record_id:String(x.orderId),symbol:x.symbol,side:x.side??null,order_type:x.orderType??null,order_status:x.orderStatus??null,price:numericText(x.price),quantity:numericText(x.qty),filled_quantity:numericText(x.cumExecQty),average_price:numericText(x.avgPrice),created_at_exchange:x.createdTime?new Date(Number(x.createdTime)).toISOString():null,updated_at_exchange:x.updatedTime?new Date(Number(x.updatedTime)).toISOString():null,raw_payload:x}));const {error}=await admin.from("exchange_orders").upsert(records,{onConflict:"connection_id,market_type,exchange_record_id"});if(error)throw new Error("Saving orders failed: "+error.message);result.orders[category]=records.length;}
  }
  // Historical orders (up to Bybit's two-year window); open/recent orders are queried above.
  for(const category of ["linear","inverse","spot"]){
   let from=Number(cursors["order_"+category+"_from"]||safeHistoryStart()),cursor=cursors["order_"+category+"_cursor"]||"",windows=0;
   while(from<Date.now()&&windows<10){
    const end=Math.min(from+7*24*60*60*1000-1,Date.now()),params=new URLSearchParams({category,startTime:String(from),endTime:String(end),limit:"50"});if(cursor)params.set("cursor",cursor);
    const p=await bybitGet(host,"/v5/order/history",key,sec,params.toString(),apiMetrics);
    if(!p.res.ok||p.payload?.retCode!==0){const code=Number(p.payload?.retCode??0);throw new Error(category+" order history: "+reason(code)+" (Bybit "+code+" — "+bybitDetail(p.payload)+")");}
    const rows=(p.payload.result?.list??[]) as Order[];
    if(rows.length){const records=rows.map(x=>({user_id:ownerId,connection_id:c.id,exchange:"bybit",market_type:category,exchange_record_id:String(x.orderId),symbol:x.symbol,side:x.side??null,order_type:x.orderType??null,order_status:x.orderStatus??null,price:numericText(x.price),quantity:numericText(x.qty),filled_quantity:numericText(x.cumExecQty),average_price:numericText(x.avgPrice),created_at_exchange:x.createdTime?new Date(Number(x.createdTime)).toISOString():null,updated_at_exchange:x.updatedTime?new Date(Number(x.updatedTime)).toISOString():null,raw_payload:x}));const {error}=await admin.from("exchange_orders").upsert(records,{onConflict:"connection_id,market_type,exchange_record_id"});if(error)throw new Error("Saving historical orders failed: "+error.message);result.orders[category]+=records.length;}
    cursor=p.payload.result?.nextPageCursor||"";if(cursor)cursors["order_"+category+"_cursor"]=cursor;else{from=end+1;cursors["order_"+category+"_from"]=from;cursors["order_"+category+"_cursor"]="";}
    const {error:checkpointError}=await admin.from("exchange_connections").update({sync_cursor:JSON.stringify(cursors)}).eq("id",c.id).eq("user_id",ownerId);if(checkpointError)throw new Error("Saving order history checkpoint failed.");
    if(cursor)break;windows++;
   }
   if(from>=Date.now()-1000){cursors["order_"+category+"_from"]=Date.now()-7*24*60*60*1000;cursors["order_"+category+"_cursor"]="";}
  }
  }
  result.checks.orders="passed";
  if(body.incrementalOnly){result.checks.executions="passed";result.checks.funding="passed";}
  for(const category of ["linear","inverse"]){
   const params=new URLSearchParams({category,limit:"200"});if(category==="linear")params.set("settleCoin","USDT");const positions=await bybitGet(host,"/v5/position/list",key,sec,params.toString(),apiMetrics);
   if(!positions.res.ok||positions.payload?.retCode!==0){const code=Number(positions.payload?.retCode??0);throw new Error(category+" positions: "+reason(code)+" (Bybit "+code+")");}
   const open=(positions.payload.result?.list??[]) as Position[],active=open.filter(x=>Number(x.size??0)!==0);
   const {error:clearError}=await admin.from("position_snapshots").delete().eq("connection_id",c.id).eq("user_id",ownerId).eq("market_type",category);if(clearError)throw new Error("Refreshing "+category+" positions failed: "+clearError.message);
   if(active.length){const records=active.map(x=>({user_id:ownerId,connection_id:c.id,exchange:"bybit",market_type:category,symbol:x.symbol,position_idx:Number(x.positionIdx??0),side:x.side??null,size:x.size??"0",avg_price:x.avgPrice??null,mark_price:x.markPrice??null,leverage:x.leverage??null,unrealized_pnl:x.unrealisedPnl??null,realized_pnl:x.curRealisedPnl??null,position_value:x.positionValue??null,updated_at_exchange:x.updatedTime?new Date(Number(x.updatedTime)).toISOString():null,raw_payload:x,captured_at:new Date().toISOString()}));const {error}=await admin.from("position_snapshots").upsert(records,{onConflict:"connection_id,market_type,symbol,position_idx"});if(error)throw new Error("Saving "+category+" positions failed: "+error.message);}
   result.positions[category]=active.length;
   if(category==="linear"){
    const usdcParams=new URLSearchParams({category:"linear",settleCoin:"USDC",limit:"200"}),usdc=await bybitGet(host,"/v5/position/list",key,sec,usdcParams.toString(),apiMetrics);
    if(!usdc.res.ok||usdc.payload?.retCode!==0){const code=Number(usdc.payload?.retCode??0);throw new Error("USDC linear positions: "+reason(code)+" (Bybit "+code+")");}
    const usdcActive=((usdc.payload.result?.list??[]) as Position[]).filter(x=>Number(x.size??0)!==0);
    if(usdcActive.length){const records=usdcActive.map(x=>({user_id:ownerId,connection_id:c.id,exchange:"bybit",market_type:"linear",symbol:x.symbol,position_idx:Number(x.positionIdx??0),side:x.side??null,size:x.size??"0",avg_price:x.avgPrice??null,mark_price:x.markPrice??null,leverage:x.leverage??null,unrealized_pnl:x.unrealisedPnl??null,realized_pnl:x.curRealisedPnl??null,position_value:x.positionValue??null,updated_at_exchange:x.updatedTime?new Date(Number(x.updatedTime)).toISOString():null,raw_payload:x,captured_at:new Date().toISOString()}));const {error}=await admin.from("position_snapshots").upsert(records,{onConflict:"connection_id,market_type,symbol,position_idx"});if(error)throw new Error("Saving USDC linear positions failed: "+error.message);}
    result.positions.linear+=usdcActive.length;
   }
  }
  result.checks.positions="passed";
  if(!body.incrementalOnly){
  // Transaction-log API supports two years of history; use seven-day windows and persist cursors.
  for(const category of ["all"]){
   let from=Number(cursors["funding_"+category+"_from"]||safeHistoryStart()),cursor=cursors["funding_"+category+"_cursor"]||"",windows=0;
   while(from<Date.now()&&windows<10){
    const end=Math.min(from+7*24*60*60*1000-1,Date.now()),params=new URLSearchParams({accountType:"UNIFIED",type:"SETTLEMENT",startTime:String(from),endTime:String(end),limit:"50"});if(cursor)params.set("cursor",cursor);
    const p=await bybitGet(host,"/v5/account/transaction-log",key,sec,params.toString(),apiMetrics);if(!p.res.ok||p.payload?.retCode!==0){const code=Number(p.payload?.retCode??0);throw new Error(category+" funding: "+reason(code)+" (Bybit "+code+" — "+bybitDetail(p.payload)+")");}
    const rows=((p.payload.result?.list??[]) as Funding[]).filter(x=>x.category==="linear"||x.category==="inverse");
    if(rows.length){const records=rows.map(x=>({user_id:ownerId,connection_id:c.id,exchange:"bybit",market_type:x.category,exchange_record_id:String(x.id),symbol:x.symbol??null,side:x.side??null,currency:x.currency??null,funding_amount:x.cashFlow??x.funding??"0",trading_fee:x.fee??null,cash_flow:x.cashFlow??null,transaction_type:x.type??"SETTLEMENT",transaction_at:new Date(Number(x.transactionTime)).toISOString(),raw_payload:x}));const {error}=await admin.from("funding_payments").upsert(records,{onConflict:"connection_id,market_type,exchange_record_id"});if(error)throw new Error("Saving funding records failed: "+error.message);for(const record of records)result.funding[record.market_type]+=1;}
    cursor=p.payload.result?.nextPageCursor||"";if(cursor)cursors["funding_"+category+"_cursor"]=cursor;else{from=end+1;cursors["funding_"+category+"_from"]=from;cursors["funding_"+category+"_cursor"]="";}
    const {error:checkpointError}=await admin.from("exchange_connections").update({sync_cursor:JSON.stringify(cursors)}).eq("id",c.id).eq("user_id",ownerId);if(checkpointError)throw new Error("Saving funding checkpoint failed.");
    if(cursor)break;windows++;
   }
   if(from>=Date.now()-1000){cursors["funding_"+category+"_from"]=Date.now()-7*24*60*60*1000;cursors["funding_"+category+"_cursor"]="";}
  }
  result.checks.funding="passed";
  // Bybit restricts each closed-P&L query to a seven-day window. Backfill ten windows per call.
  for(const category of ["linear","inverse"]){
   let from=Number(cursors["closed_"+category+"_from"]||safeHistoryStart()),cursor=cursors["closed_"+category+"_cursor"]||"",windows=0;
   while(from<Date.now()&&windows<10){
    const end=Math.min(from+7*24*60*60*1000-1,Date.now()),params=new URLSearchParams({category,startTime:String(from),endTime:String(end),limit:"100"});if(cursor)params.set("cursor",cursor);
    const p=await bybitGet(host,"/v5/position/closed-pnl",key,sec,params.toString(),apiMetrics);
    if(!p.res.ok||p.payload?.retCode!==0){const code=Number(p.payload?.retCode??0);throw new Error(category+" closed positions: "+reason(code)+" (Bybit "+code+" — "+bybitDetail(p.payload)+")");}
    const rows=(p.payload.result?.list??[]) as ClosedPnl[];
    if(rows.length){const records=rows.map(x=>{const qtyText=requiredNumericText(x.closedSize??x.qty,"Closed-position quantity"),entryText=numericText(x.avgEntryPrice),leverageText=numericText(x.leverage),qty=Number(qtyText),entry=entryText===null?0:Number(entryText),lev=leverageText===null?0:Number(leverageText),margin=lev>0&&entryText!==null?(category==="linear"?qty*entry/lev:entry>0?qty/entry/lev:null):null;return {user_id:ownerId,connection_id:c.id,exchange:"bybit",market_type:category,exchange_record_id:String(x.orderId),symbol:x.symbol,side:x.side??null,qty:qtyText,avg_entry_price:entryText,avg_exit_price:numericText(x.avgExitPrice),leverage:leverageText,closed_pnl:requiredNumericText(x.closedPnl,"Closed P&L"),open_fee:numericText(x.openFee)??"0",close_fee:numericText(x.closeFee)??"0",margin_used:margin,opened_at:x.createdTime?new Date(Number(x.createdTime)).toISOString():null,closed_at:new Date(Number(x.updatedTime)).toISOString(),raw_payload:x};});const {error}=await admin.from("closed_positions").upsert(records,{onConflict:"connection_id,market_type,exchange_record_id"});if(error)throw new Error("Saving closed positions failed: "+error.message);result.closed_positions[category]+=records.length;}
    cursor=p.payload.result?.nextPageCursor||"";
    if(cursor)cursors["closed_"+category+"_cursor"]=cursor;else{from=end+1;cursors["closed_"+category+"_from"]=from;cursors["closed_"+category+"_cursor"]="";}
    const {error:checkpointError}=await admin.from("exchange_connections").update({sync_cursor:JSON.stringify(cursors)}).eq("id",c.id).eq("user_id",ownerId);if(checkpointError)throw new Error("Saving closed-position checkpoint failed.");
    if(cursor)break;windows++;
   }
   if(from>=Date.now()-1000){cursors["closed_"+category+"_from"]=Date.now()-7*24*60*60*1000;cursors["closed_"+category+"_cursor"]="";}
  }
  }
  result.checks.closed_positions="passed";
  await admin.from("exchange_connections").update({sync_cursor:JSON.stringify(cursors)}).eq("id",c.id).eq("user_id",ownerId);
  await admin.from("exchange_connections").update({last_synced_at:new Date().toISOString()}).eq("id",c.id).eq("user_id",ownerId);
  await admin.rpc("update_bybit_connection_status",{p_connection_id:c.id,p_user_id:ownerId,p_status:"active",p_error_code:null});
  const historyBackfillComplete=["linear","inverse","spot"].every(category=>["execution_","order_"].every(prefix=>Number(cursors[prefix+category+"_from"]||0)>=Date.now()-8*24*60*60*1000))&&["linear","inverse"].every(category=>Number(cursors["closed_"+category+"_from"]||0)>=Date.now()-8*24*60*60*1000)&&Number(cursors.funding_all_from||0)>=Date.now()-8*24*60*60*1000;
  const historyWindowDays=c.environment==="demo"?7:730;
  const historyLabel=c.environment==="demo"?"7-day Demo history":"two-year historical window";
  const historyKeys=["execution_linear_from","execution_inverse_from","execution_spot_from","order_linear_from","order_inverse_from","order_spot_from","closed_linear_from","closed_inverse_from","funding_all_from"];
  const historyStart=Date.now()-historyWindowDays*24*60*60*1000;
  const historyProgress=historyBackfillComplete?100:Math.min(100,Math.round(historyKeys.reduce((sum,k)=>sum+Math.max(0,Math.min(1,(Number(cursors[k]||historyStart)-historyStart)/(Date.now()-historyStart))),0)/historyKeys.length*100));
  const historyBackfillStatus=historyBackfillComplete?historyLabel+" caught up":historyLabel+" import in progress";
  const {error:historyStateError}=await admin.from("exchange_connections").update({history_backfill_complete:historyBackfillComplete}).eq("id",c.id).eq("user_id",ownerId);
  if(historyStateError)throw new Error("Saving historical sync completion state failed: "+historyStateError.message);
  if(syncJobId){const {error:jobFinishError}=await admin.from("sync_jobs").update({status:"succeeded",records_processed:imported,finished_at:new Date().toISOString()}).eq("id",syncJobId);if(jobFinishError)console.error("ops_sync_job_finish_failed",{code:jobFinishError.code});}
  await admin.from("ops_alerts").update({resolved_at:new Date().toISOString(),last_seen_at:new Date().toISOString()}).eq("code","bybit_sync_failed").is("resolved_at",null).contains("details",{connection_id:c.id});
  await admin.from("ops_alerts").update({resolved_at:new Date().toISOString(),last_seen_at:new Date().toISOString()}).eq("code","SYNC_JOB_FAILED").is("resolved_at",null).contains("details",{connection_id:c.id});
   await flushApiMetrics();
   return json({success:true,incrementalOnly:!!body.incrementalOnly,historyBackfillComplete,historyBackfillStatus,historyProgress,historyWindowDays,environment:c.environment,host:c.environment==="demo"?"api-demo.bybit.com":"api.bybit.com",imported,counts:result,diagnostics:{authentication:cronAuthorized?"scheduled-secret-verified":"passed",executions:result.checks.executions,orders:result.checks.orders,positions:result.checks.positions,funding:result.checks.funding,closed_positions:result.checks.closed_positions},message:"Recent execution, order, funding and position data reconciled. Live prices are streamed separately and are not written per tick."});
 }catch(e){const message=e instanceof Error?e.message:"Sync failed.";const rateLimited=apiMetrics.some(m=>m.ret_code===10006);const errorCode=/invalid input syntax for type numeric/i.test(message)?"database_numeric_payload_invalid":/^Saving /.test(message)?"database_write_failed":rateLimited?"bybit_rate_limit":"sync_failed";const failureStage=errorCode.startsWith("database_")?"database_write":rateLimited?"bybit_rate_limit":"exchange_or_sync";await admin.rpc("update_bybit_connection_status",{p_connection_id:c.id,p_user_id:ownerId,p_status:"error",p_error_code:errorCode});if(syncJobId)await admin.from("sync_jobs").update({status:"failed",records_processed:imported,error_code:errorCode,finished_at:new Date().toISOString()}).eq("id",syncJobId);await flushApiMetrics();const alertCode=rateLimited?"bybit_rate_limit":"bybit_sync_failed";const {data:openAlert}=await admin.from("ops_alerts").select("id").eq("code",alertCode).is("acknowledged_at",null).is("resolved_at",null).contains("details",{connection_id:c.id}).limit(1).maybeSingle();if(!openAlert){await admin.from("ops_alerts").insert({severity:rateLimited?"warning":"critical",code:alertCode,message:rateLimited?"Bybit rate limit detected during reconciliation.":"Bybit synchronization failed ("+errorCode+"): "+message.slice(0,220),source:"sync-bybit",details:{connection_id:c.id,environment:c.environment,sync_job_id:syncJobId,error_code:errorCode,failure_stage:failureStage}});}return json({error:"sync_failed",code:errorCode,message,partialResults:result,diagnostics:{host:c.environment==="demo"?"api-demo.bybit.com":"api.bybit.com",failureStage,...result.checks}},502);}
});