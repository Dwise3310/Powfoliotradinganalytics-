import AppNavigation from "@/components/AppNavigation";
import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import BybitConnectForm from "@/components/exchange/BybitConnectForm";
import DeleteBybitConnectionButton from "@/components/exchange/DeleteBybitConnectionButton";
export const metadata = { title: "Connect Bybit" };
export default async function BybitConnectPage() {
 const supabase=await createClient(); const {data:{user},error}=await supabase.auth.getUser();
 if(error||!user) redirect("/signup?next=%2Fconnect%2Fbybit");
 const {data:existing}=await supabase.from("exchange_connections").select("id,label,status,api_key_last_four,last_synced_at,environment").eq("user_id",user.id).eq("exchange","bybit").neq("status","disconnected").order("created_at",{ascending:false});
 return <main className="min-h-screen"><AppNavigation/>
 <section className="mx-auto max-w-3xl px-5 py-14 sm:px-8 sm:py-20"><p className="text-xs uppercase tracking-[.16em] text-[#c99a4f]">CEX · BYBIT</p><h1 className="mt-3 text-4xl font-semibold tracking-tight">Connect your Bybit account</h1><p className="mt-4 text-sm leading-7 text-[rgb(var(--muted))]">Use a dedicated API key with read-only permissions. We authenticate against the selected Live or Demo API before storing credentials in Supabase Vault. Live keys receive independent permission verification; Demo keys receive an authenticated read-access test.</p>
 <div className="mt-7 rounded-2xl border border-[rgb(var(--border))] bg-[rgb(var(--surface))] p-5"><div className="flex items-center gap-3"><ShieldCheck className="text-[#c99a4f]" size={20}/><h2 className="font-semibold">Permission requirements</h2></div><ul className="mt-3 space-y-2 text-sm leading-6 text-[rgb(var(--muted))]"><li>• Read-only access to account and trading data.</li><li>• Disable order placement, transfers and withdrawals.</li><li>• Restrict the key to your trusted IPs where possible.</li><li>• Live keys: Bybit&apos;s permission-inspection endpoint verifies readOnly = 1. Permission groups describe accessible API categories; read-only mode prevents write actions. This app never submits orders, transfers funds or requests withdrawals.</li><li>• Demo keys: Bybit&apos;s Demo API is authenticated with a read-only endpoint; permission groups remain user-attested because Demo does not expose the same inspection endpoint.</li></ul></div>
 {existing?.length ? <div className="mt-7 space-y-3"><h2 className="text-lg font-semibold">Connected accounts</h2>{existing.map(c=><div key={c.id} className="rounded-xl border border-[rgb(var(--border))] p-4"><div className="flex items-center justify-between"><div><p className="font-medium">{c.label}</p><p className="mt-1 text-xs text-[rgb(var(--muted))]">API key ending {c.api_key_last_four??"••••"} · {c.environment==="demo"?"Demo Trading":"Live"} · {c.status}</p></div><span className="text-xs text-[rgb(var(--muted))]">{c.last_synced_at?new Date(c.last_synced_at).toLocaleString():"Not synced"}</span></div><DeleteBybitConnectionButton connectionId={c.id} label={c.label}/></div>)}</div>:null}
 <BybitConnectForm/>
 </section></main>;
}