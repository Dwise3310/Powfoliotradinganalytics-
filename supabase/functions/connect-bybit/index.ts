import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {createClient} from "https://esm.sh/@supabase/supabase-js@2";
const cors={"Access-Control-Allow-Origin":"https://powfoliotradinganalytics.vercel.app","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const json=(b:unknown,s=200)=>new Response(JSON.stringify(b),{status:s,headers:{...cors,"Content-Type":"application/json"}});
const hex=(b:ArrayBuffer)=>[...new Uint8Array(b)].map(v=>v.toString(16).padStart(2,"0")).join("");
async function sign(secret:string,payload:string){const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);return hex(await crypto.subtle.sign("HMAC",key,new TextEncoder().encode(payload)));}
async function bybitGet(host:string,path:string,key:string,secret:string,query=""){const ts=Date.now().toString(),recv="5000",signature=await sign(secret,ts+key+recv+query);const response=await fetch(host+path+(query?"?"+query:""),{headers:{"X-BAPI-API-KEY":key,"X-BAPI-TIMESTAMP":ts,"X-BAPI-RECV-WINDOW":recv,"X-BAPI-SIGN":signature,"X-BAPI-SIGN-TYPE":"2"},signal:AbortSignal.timeout(10000)});const payload=await response.json().catch(()=>null);return {response,payload};}
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});if(req.method!=="POST")return json({error:"method_not_allowed"},405);
 const url=Deno.env.get("SUPABASE_URL"),anon=Deno.env.get("SUPABASE_ANON_KEY"),service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");if(!url||!anon||!service)return json({error:"server_configuration_error"},500);
 const auth=req.headers.get("Authorization");if(!auth)return json({error:"unauthorized"},401);
 const userClient=createClient(url,anon,{global:{headers:{Authorization:auth}},auth:{persistSession:false}});const {data:{user},error:authError}=await userClient.auth.getUser();if(authError||!user)return json({error:"unauthorized"},401);
 let body:{apiKey?:string;apiSecret?:string;label?:string;environment?:"live"|"demo";readOnlyConfirmed?:boolean};try{body=await req.json()}catch{return json({error:"invalid_request"},400)}
 const key=body.apiKey?.trim(),secret=body.apiSecret?.trim(),environment=body.environment==="demo"?"demo":"live";
 if(!key||!secret||key.length>128||secret.length>128||!body.readOnlyConfirmed)return json({error:"invalid_credentials_or_permissions_confirmation"},400);
 const host=environment==="demo"?"https://api-demo.bybit.com":"https://api.bybit.com";
 let check;try{check=await bybitGet(host,"/v5/user/query-api",key,secret)}catch{return json({error:"bybit_unreachable"},502)}
 if(!check.response.ok||check.payload?.retCode!==0)return json({error:"bybit_permission_check_failed",exchangeCode:check.payload?.retCode??null,environment},422);
 const info=check.payload.result,permissions=info?.permissions??{},wallet=Array.isArray(permissions.Wallet)?permissions.Wallet:[];
 if(info?.readOnly!==1||wallet.length>0)return json({error:"api_key_must_be_read_only_without_wallet_permissions",readOnly:info?.readOnly===1,walletPermissions:wallet},403);
 const admin=createClient(url,service,{auth:{persistSession:false}});
 const {data:connectionId,error}=await admin.rpc("store_bybit_connection",{p_user_id:user.id,p_api_key:key,p_api_secret:secret,p_label:body.label?.trim()||"Bybit account",p_environment:environment,p_permissions_verified:true});
 if(error||!connectionId)return json({error:"secure_storage_failed"},500);
 return json({connected:true,connectionId,exchange:"bybit",environment,accountVerified:true,permissionsVerified:true,readOnly:true,markets:{linear:Array.isArray(permissions.ContractTrade),spot:Array.isArray(permissions.Spot)}});
});