import AppNavigation from "@/components/AppNavigation";
import Link from "next/link";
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
 <section className="mx-auto max-w-5xl px-5 py-10 sm:px-8 sm:py-14"><div className="mb-7 flex flex-wrap items-center justify-between gap-3"><p className="text-[10px] font-bold uppercase tracking-[.19em] text-[#c99a4f]">CEX · BYBIT CONNECTOR</p><Link href="/connect" className="text-xs text-[rgb(var(--muted))] hover:text-white">← All exchanges</Link></div><h1 className="font-display text-4xl font-semibold tracking-[-.05em] sm:text-5xl">Connect your Bybit account.</h1><p className="mt-4 max-w-3xl text-sm leading-7 text-[rgb(var(--muted))]">Authenticate a Live or Demo API key, verify its read-only access and import your trading records. Credentials are handled server-side and stored in encrypted Supabase Vault.</p>
 <div className="mt-8 border-y border-white/[.08] py-5"><div className="flex items-center gap-3"><ShieldCheck className="text-[#c99a4f]" size={20}/><h2 className="font-semibold">Permission requirements</h2></div><ul className="mt-3 space-y-2 text-sm leading-6 text-[rgb(var(--muted))]"><li>• Read-only access to account and trading data.</li><li>• Disable order placement, transfers and withdrawals.</li><li>• Restrict the key to your trusted IPs where possible.</li><li>• Live keys: Bybit&apos;s permission-inspection endpoint verifies readOnly = 1. Permission groups describe accessible API categories; read-only mode prevents write actions. This app never submits orders, transfers funds or requests withdrawals.</li><li>• Demo keys: Bybit&apos;s Demo API is authenticated with a read-only endpoint; permission groups remain user-attested because Demo does not expose the same inspection endpoint.</li></ul></div>
 {existing?.length ? <div className="mt-8 space-y-3"><h2 className="text-lg font-semibold">Connected accounts</h2>{existing.map(c=><div key={c.id} className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[.07] py-4"><div className="flex items-center justify-between"><div><p className="font-medium">{c.label}</p><p className="mt-1 text-xs text-[rgb(var(--muted))]">API key ending {c.api_key_last_four??"••••"} · {c.environment==="demo"?"Demo Trading":"Live"} · {c.status}</p></div><span className="text-xs text-[rgb(var(--muted))]">{c.last_synced_at?new Date(c.last_synced_at).toLocaleString():"Not synced"}</span></div><DeleteBybitConnectionButton connectionId={c.id} label={c.label}/></div>)}</div>:null}
 <div className="mt-8 max-w-3xl"><BybitConnectForm/></div>
 </section></main>;
}