import Link from "next/link";
import {redirect} from "next/navigation";
import {Plus,ShieldCheck} from "lucide-react";
import {createClient} from "@/lib/supabase/server";
import AppNavigation from "@/components/AppNavigation";
import ApiConnectionsList from "@/components/exchange/ApiConnectionsList";
export const metadata={title:"API connections"};
export default async function ApiKeysPage(){
 const supabase=await createClient();
 const {data:{user},error}=await supabase.auth.getUser();
 if(error||!user)redirect("/login?next=%2Fapis");
 const {data:connections,error:queryError}=await supabase.from("exchange_connections").select("id,exchange,label,status,api_key_last_four,last_synced_at,environment,permissions_verified,created_at,last_error_code").eq("user_id",user.id).neq("status","disconnected").order("created_at",{ascending:true});
 const rows=connections??[];
 const live=rows.filter(c=>c.environment==="live").length;
 const demo=rows.filter(c=>c.environment==="demo").length;
 const attention=rows.filter(c=>c.status==="error"||!!c.last_error_code).length;
 return <main className="min-h-screen">
  <AppNavigation isAdmin={user.app_metadata?.role==="admin"}/>
  <section className="mx-auto max-w-[1440px] px-5 py-9 sm:px-8 lg:px-12">
   <div className="ui-page-enter flex flex-wrap items-end justify-between gap-5">
    <div><p className="ui-eyebrow">Workspace settings · Exchange access</p><h1 className="mt-2 font-display text-[clamp(2rem,4vw,2.7rem)] font-semibold tracking-[-.055em]">API connections<span className="text-[#c99a4f]">.</span></h1><p className="mt-2 max-w-2xl text-sm leading-6 text-[rgb(var(--muted))]">Manage the accounts feeding your trading journal. Secrets stay server-side; identifiers are masked after import.</p></div>
    <Link href="/connect/bybit" className="ui-primary-action"><Plus size={15}/>Connect Bybit</Link>
   </div>
   <div className="mt-7 grid grid-cols-2 gap-3 xl:grid-cols-4">
    <article className="ui-stat ui-stat-primary"><p className="text-[10px] font-semibold uppercase tracking-[.12em] text-[rgb(var(--muted))]">Total connections</p><p className="mt-3 font-display text-2xl font-semibold tabular-nums text-white">{rows.length}</p><p className="mt-1 text-[10px] text-zinc-500">Connected to this workspace</p></article>
    <article className="ui-stat"><p className="text-[10px] font-semibold uppercase tracking-[.12em] text-[rgb(var(--muted))]">Live environment</p><p className="mt-3 font-display text-2xl font-semibold tabular-nums text-white">{live}</p><p className="mt-1 text-[10px] text-zinc-500">Production exchange keys</p></article>
    <article className="ui-stat"><p className="text-[10px] font-semibold uppercase tracking-[.12em] text-[rgb(var(--muted))]">Demo environment</p><p className="mt-3 font-display text-2xl font-semibold tabular-nums text-white">{demo}</p><p className="mt-1 text-[10px] text-zinc-500">Demo Trading keys</p></article>
    <article className={attention?"ui-stat border-amber-500/20":"ui-stat"}><p className="text-[10px] font-semibold uppercase tracking-[.12em] text-[rgb(var(--muted))]">Needs attention</p><p className={`mt-3 font-display text-2xl font-semibold tabular-nums ${attention?"text-amber-200":"text-emerald-300"}`}>{attention}</p><p className="mt-1 text-[10px] text-zinc-500">{attention?"Connection or sync errors recorded":"No connection errors recorded"}</p></article>
   </div>
   <div className="mt-7 flex items-start gap-3 border-y border-white/[.07] py-5"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-emerald-500/15 bg-emerald-500/[.045] text-emerald-300"><ShieldCheck size={17}/></span><div><p className="text-xs font-semibold text-zinc-200">Read-only credential handling</p><p className="mt-1 max-w-3xl text-[11px] leading-5 text-[rgb(var(--muted))]">Full API secrets cannot be retrieved after import. You can rename, manually sync or delete a connection. To rotate credentials, delete the connection and add its replacement key. Never grant order placement, transfers or withdrawals.</p></div></div>
   {queryError?<p role="alert" className="mt-6 rounded-xl border border-rose-500/25 bg-rose-500/[.06] p-4 text-sm text-rose-200">Could not load your API connections: {queryError.message}</p>:<ApiConnectionsList connections={rows}/>}
  </section>
 </main>;
}
