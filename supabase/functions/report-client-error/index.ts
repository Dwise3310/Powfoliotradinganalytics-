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
Deno.serve(async req=>{
 const cors=corsHeaders(req);
 const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json","Cache-Control":"no-store"}});
 const origin=req.headers.get("Origin");
 if(origin&&!allowedOrigins.has(origin))return json({error:"origin_not_allowed"},403);
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
 if(req.method!=="POST")return json({error:"method_not_allowed"},405);
 try{
  const url=Deno.env.get("SUPABASE_URL");
  const anon=Deno.env.get("SUPABASE_ANON_KEY");
  const service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if(!url||!anon||!service)return json({error:"server_configuration_error"},500);
  const authorization=req.headers.get("Authorization");
  if(!authorization)return json({error:"unauthorized"},401);
  const userClient=createClient(url,anon,{global:{headers:{Authorization:authorization}},auth:{persistSession:false}});
  const {data:{user},error:authError}=await userClient.auth.getUser();
  if(authError||!user)return json({error:"unauthorized"},401);
  let body:{connectionId?:unknown;errorKind?:unknown;retryCount?:unknown};
  try{body=await req.json();}catch{return json({error:"invalid_request"},400);}
  const connectionId=typeof body.connectionId==="string"?body.connectionId:"";
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(connectionId))
    return json({error:"invalid_connection_id"},400);
  const allowedErrorKinds=new Set(["FunctionsFetchError","FunctionsHttpError","FunctionsRelayError","network_error"]);
  const errorKind=typeof body.errorKind==="string"&&allowedErrorKinds.has(body.errorKind)?body.errorKind:"network_error";
  const retryCount=Math.min(5,Math.max(1,Number.isFinite(Number(body.retryCount))?Math.trunc(Number(body.retryCount)):1));
  const admin=createClient(url,service,{auth:{persistSession:false}});
  const {data:connection,error:connectionError}=await admin.from("exchange_connections")
    .select("id,user_id,exchange,environment").eq("id",connectionId).eq("user_id",user.id).maybeSingle();
  if(connectionError||!connection||connection.exchange!=="bybit")return json({error:"connection_not_found"},404);
  const since=new Date(Date.now()-60_000).toISOString();
  const {data:recent,error:recentError}=await admin.from("ops_events").select("id")
    .eq("event_name","live_positions_request_failure")
    .eq("actor_user_id",user.id)
    .contains("details",{connection_id:connection.id})
    .gte("occurred_at",since).limit(1);
  if(recentError)return json({error:"telemetry_unavailable"},503);
  if(recent?.length)return json({success:true,deduplicated:true});
  const {error:insertError}=await admin.from("ops_events").insert({
    event_name:"live_positions_request_failure",
    actor_user_id:user.id,
    route:"/functions/v1/live-positions",
    method:"POST",
    status_code:null,
    details:{
      component:"LivePositions",
      function_name:"live-positions",
      connection_id:connection.id,
      exchange:connection.exchange,
      environment:connection.environment,
      error_kind:errorKind,
      retry_count:retryCount,
      failure_stage:"browser_to_edge_function",
    },
  });
  if(insertError){console.error("live_positions_telemetry_insert_failed",insertError.message);return json({error:"telemetry_write_failed"},503);}
  return json({success:true,recorded:true});
 }catch(error){
  console.error("report_client_error_unhandled",error instanceof Error?error.message:String(error));
  return json({error:"telemetry_report_failed"},500);
 }
});
