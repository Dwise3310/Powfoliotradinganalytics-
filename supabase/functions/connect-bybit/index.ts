import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {createClient} from "https://esm.sh/@supabase/supabase-js@2";
const cors={"Access-Control-Allow-Origin":"https://powfoliotradinganalytics.vercel.app","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const json=(b:unknown,s=200)=>new Response(JSON.stringify(b),{status:s,headers:{...cors,"Content-Type":"application/json"}});
const hex=(b:ArrayBuffer)=>[...new Uint8Array(b)].map(v=>v.toString(16).padStart(2,"0")).join("");
async function sign(secret:string,value:string){const k=await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);return hex(await crypto.subtle.sign("HMAC",k,new TextEncoder().encode(value)));}
async function get(host:string,path:string,key:string,secret:string,query=""){const ts=Date.now().toString(),recv="5000",sig=await sign(secret,ts+key+recv+query);const response=await fetch(host+path+(query?"?"+query:""),{headers:{"X-BAPI-API-KEY":key,"X-BAPI-TIMESTAMP":ts,"X-BAPI-RECV-WINDOW":recv,"X-BAPI-SIGN":sig,"X-BAPI-SIGN-TYPE":"2"},signal:AbortSignal.timeout(12000)});const payload=await response.json().catch(()=>null);return {response,payload};}
function bybitReason(code:number){const map:Record<number,string>={10003:"API key is invalid for this environment. Check Live vs Demo.",10004:"Signature mismatch. Recheck the API secret.",10005:"API key lacks permission for this read endpoint.",10006:"Bybit rate limit reached. Wait and retry.",10010:"The request IP is not on the API key allowlist.",10002:"Timestamp or receive-window error. Check server time."};return map[code]??"Bybit rejected the request. Check the API key environment, permissions and IP allowlist.";}
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});if(req.method!=="POST")return json({error:"method_not_allowed"},405);
 const url=Deno.env.get("SUPABASE_URL"),anon=Deno.env.get("SUPABASE_ANON_KEY"),service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");if(!url||!anon||!service)return json({error:"server_configuration_error"},500);
 const auth=req.headers.get("Authorization");if(!auth)return json({error:"unauthorized"},401);
 const userClient=createClient(url,anon,{global:{headers:{Authorization:auth}},auth:{persistSession:false}});const {data:{user},error:authError}=await userClient.auth.getUser();if(authError||!user)return json({error:"unauthorized"},401);
 let body:{apiKey?:string;apiSecret?:string;label?:string;environment?:"live"|"demo";readOnlyConfirmed?:boolean};try{body=await req.json()}catch{return json({error:"invalid_request"},400)}
 const key=body.apiKey?.trim(),secret=body.apiSecret?.trim(),environment=body.environment==="demo"?"demo":"live";
 if(!key||!secret||key.length>128||secret.length>128||!body.readOnlyConfirmed)return json({error:"invalid_credentials_or_permissions_confirmation",message:"Enter both credentials and confirm the key is read-only."},400);
 const host=environment==="demo"?"https://api-demo.bybit.com":"https://api.bybit.com";
 let authenticated=false,permissionsVerified=false,permissionGroups:unknown=null,readEndpoint="";let probe;
 try{
  if(environment==="live"){
   const permission=await get(host,"/v5/user/query-api",key,secret);
   if(!permission.response.ok||permission.payload?.retCode!==0){const code=Number(permission.payload?.retCode??0);return json({error:"bybit_permission_check_failed",stage:"permission_check",exchangeCode:code,message:bybitReason(code),environment},422);}
   const info=permission.payload.result??{},groups=info.permissions??{},wallet=Array.isArray(groups.Wallet)?groups.Wallet:[];
   if(Number(info.readOnly)!==1||wallet.length>0)return json({error:"api_key_not_read_only",stage:"permission_check",message:"Bybit reports this key is not read-only or it includes Wallet permissions. Create a read-only key without Wallet access.",readOnly:Number(info.readOnly)===1,walletPermissions:wallet},403);
   permissionsVerified=true;permissionGroups=groups;
   probe=await get(host,"/v5/position/list",key,secret,"category=linear&settleCoin=USDT");readEndpoint="/v5/position/list";
  }else{
   // Bybit Demo does not expose the query-api permission-inspection endpoint.
   // Validate key+secret against a read-only account endpoint and disclose that
   // permission scope is user-attested rather than independently verified.
   probe=await get(host,"/v5/position/list",key,secret,"category=linear&settleCoin=USDT");readEndpoint="/v5/position/list";
  }
 }catch{return json({error:"bybit_unreachable",stage:"authentication",message:"Could not reach the selected Bybit API host. Retry shortly."},502);}
 if(!probe.response.ok||probe.payload?.retCode!==0){const code=Number(probe.payload?.retCode??0);return json({error:"bybit_authentication_failed",stage:"read_access_test",exchangeCode:code,message:bybitReason(code),environment,endpoint:readEndpoint},422);}
 authenticated=true;
 const admin=createClient(url,service,{auth:{persistSession:false}});
 const {data:connectionId,error}=await admin.rpc("store_bybit_connection",{p_user_id:user.id,p_api_key:key,p_api_secret:secret,p_label:body.label?.trim()||"Bybit account",p_environment:environment,p_permissions_verified:permissionsVerified});
 if(error||!connectionId)return json({error:"secure_storage_failed",stage:"secure_storage",message:"Bybit accepted the key, but secure storage failed. No connection was created."},500);
 return json({connected:true,connectionId,exchange:"bybit",environment,authenticated,permissionsVerified,permissionMode:environment==="live"?"bybit_query_api":"user_attested_demo",permissionGroups,readEndpoint,diagnostics:{host:environment==="demo"?"api-demo.bybit.com":"api.bybit.com",authentication:"passed",readAccess:"passed",permissionInspection:permissionsVerified?"passed":"not_available_for_demo"}});
});