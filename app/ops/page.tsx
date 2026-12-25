import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import AppNavigation from "@/components/AppNavigation";
import OpsConsole from "@/components/ops/OpsConsole";

export const metadata={title:"Operations Console"};

export default async function OpsPage(){
 const supabase=await createClient();
 const {data:{user},error}=await supabase.auth.getUser();
 if(error||!user)redirect("/login?next=/ops");
 if(user.app_metadata?.role!=="admin")redirect("/dashboard");

 const [{data:overview},{data:users},{data:events},{data:apiEvents},{data:alerts},{data:jobs},{data:connections}]=await Promise.all([
  supabase.rpc("ops_overview"),
  supabase.rpc("ops_list_users",{p_search:null,p_limit:50}),
  supabase.from("ops_events").select("id,event_name,actor_user_id,request_id,route,method,status_code,duration_ms,occurred_at,details").in("event_name",["page_view","client_error","user_access_changed","alert_acknowledged"]).order("occurred_at",{ascending:false}).limit(100),
  supabase.from("ops_events").select("id,event_name,actor_user_id,request_id,route,method,status_code,duration_ms,occurred_at,details").eq("event_name","exchange_api_request").order("occurred_at",{ascending:false}).limit(100),
  supabase.from("ops_alerts").select("id,severity,code,message,source,details,created_at,last_seen_at,occurrences,resolved_at,acknowledged_at,acknowledged_by").order("resolved_at",{ascending:true,nullsFirst:true}).order("created_at",{ascending:false}).limit(100),
  supabase.from("sync_jobs").select("id,user_id,connection_id,job_type,status,records_processed,error_code,started_at,finished_at,created_at").order("created_at",{ascending:false}).limit(100),
  supabase.from("exchange_connections").select("id,user_id,exchange,label,status,last_synced_at,environment,created_at").order("created_at",{ascending:false}).limit(100)
 ]);
 return <main className="min-h-screen bg-[#10100f] text-white"><AppNavigation isAdmin/><OpsConsole overview={overview??{}} users={users??[]} events={events??[]} apiEvents={apiEvents??[]} alerts={alerts??[]} jobs={jobs??[]} connections={connections??[]}/></main>;
}
