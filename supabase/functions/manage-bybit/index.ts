import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {createClient} from "https://esm.sh/@supabase/supabase-js@2";
const cors={"Access-Control-Allow-Origin":"https://powfoliotradinganalytics.vercel.app","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const json=(v:unknown,s=200)=>new Response(JSON.stringify(v),{status:s,headers:{...cors,"Content-Type":"application/json"}});
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});if(req.method!=="POST")return json({error:"method_not_allowed"},405);
 const url=Deno.env.get("SUPABASE_URL"),anon=Deno.env.get("SUPABASE_ANON_KEY"),service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");if(!url||!anon||!service)return json({error:"server_configuration_error"},500);
 const authorization=req.headers.get("Authorization");if(!authorization)return json({error:"unauthorized"},401);
 const userClient=createClient(url,anon,{global:{headers:{Authorization:authorization}},auth:{persistSession:false}});const {data:{user},error}=await userClient.auth.getUser();if(error||!user)return json({error:"unauthorized"},401);
 let body:{connectionId?:string;label?:string};try{body=await req.json()}catch{return json({error:"invalid_request"},400)}
 if(!body.connectionId||!body.label?.trim()||body.label.trim().length>60)return json({error:"invalid_label",message:"A connection name between 1 and 60 characters is required."},400);
 const admin=createClient(url,service,{auth:{persistSession:false}});
 const {data,error:renameError}=await admin.rpc("rename_bybit_connection",{p_connection_id:body.connectionId,p_user_id:user.id,p_label:body.label.trim()});
 if(renameError)return json({error:"rename_failed",message:"Could not update this connection name."},500);if(!data)return json({error:"connection_not_found"},404);
 return json({success:true,label:body.label.trim()});
});