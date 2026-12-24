import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {createClient} from "https://esm.sh/@supabase/supabase-js@2";
const cors={"Access-Control-Allow-Origin":"https://powfoliotradinganalytics.vercel.app","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const json=(b:unknown,s=200)=>new Response(JSON.stringify(b),{status:s,headers:{...cors,"Content-Type":"application/json"}});
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});if(req.method!=="POST")return json({error:"method_not_allowed"},405);
 const url=Deno.env.get("SUPABASE_URL")!,anon=Deno.env.get("SUPABASE_ANON_KEY")!,service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
 const auth=req.headers.get("Authorization");if(!auth)return json({error:"unauthorized"},401);
 const userClient=createClient(url,anon,{global:{headers:{Authorization:auth}},auth:{persistSession:false}});const {data:{user}}=await userClient.auth.getUser();if(!user)return json({error:"unauthorized"},401);
 let body:{connectionId?:string};try{body=await req.json()}catch{return json({error:"invalid_request"},400)}if(!body.connectionId)return json({error:"missing_connection"},400);
 const admin=createClient(url,service,{auth:{persistSession:false}});
 const {data,error}=await admin.rpc("delete_bybit_connection",{p_connection_id:body.connectionId,p_user_id:user.id});
 if(error)return json({error:"connection_delete_failed"},500);if(!data)return json({error:"connection_not_found"},404);
 return json({success:true,deleted:true,deletedExecutions:true});
});