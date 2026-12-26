import Link from "next/link";
import {ArrowRight,Activity,BarChart3,Database,KeyRound,Radio,ShieldCheck,Wallet} from "lucide-react";
import {createClient} from "@/lib/supabase/server";
import AppNavigation from "@/components/AppNavigation";

const capabilities=[
 {icon:Activity,title:"A complete trading record",text:"Executions, orders, funding and closed positions in one searchable ledger."},
 {icon:BarChart3,title:"Performance with context",text:"Realized results, ROI, win rate and activity across the periods that matter."},
 {icon:Radio,title:"Live position awareness",text:"Last and Mark prices update from the exchange market stream."},
 {icon:Database,title:"A normalized foundation",text:"Keep each exchange account separate while viewing records consistently."}
];

export default async function HomePage(){
 const supabase=await createClient();
 const {data:{user}}=await supabase.auth.getUser();
 return <main className="min-h-screen overflow-hidden">
  <AppNavigation signedIn={!!user}/>
  <section className="relative mx-auto grid w-full max-w-[1440px] gap-14 px-5 pb-20 pt-16 sm:px-8 lg:grid-cols-[1.04fr_.96fr] lg:items-center lg:px-12 lg:pb-28 lg:pt-24">
   <div className="pointer-events-none absolute -left-48 top-10 h-[520px] w-[520px] rounded-full bg-[#b8863b]/[.065] blur-[110px]"/>
   <div className="relative animate-fade-up">
    <div className="mb-7 inline-flex items-center gap-2.5 rounded-full border border-[rgba(184,134,59,.28)] bg-[rgba(184,134,59,.075)] px-3.5 py-2 text-[10px] font-bold tracking-[.17em] text-[#d6b77f]"><span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,.55)]"/>INDEPENDENT TRADING ANALYTICS</div>
    <h1 className="max-w-3xl font-display text-[clamp(2.9rem,6.2vw,5.5rem)] font-semibold leading-[1.01] tracking-[-.065em]">Know your trading.<br/><span className="bg-gradient-to-r from-[#e4c58f] via-[#c99a4f] to-[#a77532] bg-clip-text text-transparent">Beyond the screenshots.</span></h1>
    <p className="mt-7 max-w-[590px] text-base leading-8 text-[rgb(var(--muted))] sm:text-lg">A private workspace for your exchange history, open positions and trading performance. Understand the activity behind every number.</p>
    <div className="mt-9 flex flex-wrap gap-3">
     {user?<><Link href="/dashboard" className="group inline-flex min-h-12 items-center gap-2.5 rounded-xl bg-[#b8863b] px-5 text-sm font-semibold text-[#14120f] shadow-[0_8px_28px_rgba(184,134,59,.16)] transition-all hover:-translate-y-0.5 hover:bg-[#c99a4f] hover:shadow-[0_12px_34px_rgba(184,134,59,.22)]">Open dashboard <ArrowRight size={16} className="transition-transform group-hover:translate-x-1"/></Link><Link href="/apis" className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-[rgb(var(--border))] bg-white/[.02] px-5 text-sm font-medium transition-colors hover:bg-white/[.06]">Manage API keys <KeyRound size={15}/></Link></>:<><Link href="/signup?next=%2Fdashboard" className="group inline-flex min-h-12 items-center gap-2.5 rounded-xl bg-[#b8863b] px-5 text-sm font-semibold text-[#14120f] shadow-[0_8px_28px_rgba(184,134,59,.16)] transition-all hover:-translate-y-0.5 hover:bg-[#c99a4f] hover:shadow-[0_12px_34px_rgba(184,134,59,.22)]">Create account <ArrowRight size={16} className="transition-transform group-hover:translate-x-1"/></Link><Link href="/login?next=%2Fdashboard" className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-[rgb(var(--border))] bg-white/[.02] px-5 text-sm font-medium transition-colors hover:bg-white/[.06]">Sign in</Link></>}
    </div>
    <div className="mt-10 flex flex-wrap gap-x-7 gap-y-3 text-xs text-[rgb(var(--muted))]"><span className="inline-flex items-center gap-2"><ShieldCheck size={15} className="text-emerald-400"/>Read-only exchange access</span><span className="inline-flex items-center gap-2"><Database size={15} className="text-[#c99a4f]"/>Exchange-synced records</span></div>
   </div>
   <div className="relative animate-fade-up [animation-delay:100ms]">
    <div className="absolute -inset-8 rounded-[36px] bg-[#b8863b]/[.055] blur-[80px]"/>
    <div className="relative overflow-hidden rounded-[24px] border border-white/[.09] bg-[linear-gradient(145deg,rgba(31,30,27,.96),rgba(16,16,15,.98))] p-5 shadow-[0_32px_100px_rgba(0,0,0,.38)] sm:p-7">
     <div className="flex items-start justify-between gap-4"><div><p className="text-[10px] font-bold uppercase tracking-[.19em] text-[rgb(var(--muted))]">Trading workspace</p><h2 className="mt-2 font-display text-2xl font-semibold tracking-tight">Every record. One view.</h2><p className="mt-1 text-xs text-[rgb(var(--muted))]">An organized view of your exchange activity.</p></div><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-[rgba(201,154,79,.24)] bg-[rgba(184,134,59,.09)] text-[#d6b77f]"><BarChart3 size={19}/></span></div>
     <div className="mt-8 flex items-center justify-between border-b border-white/[.08] pb-3"><span className="text-xs font-medium text-zinc-300">Unified trade ledger</span><span className="text-[10px] text-zinc-500">ILLUSTRATIVE PREVIEW</span></div>
     <div className="mt-2">
      {[{symbol:"BTCUSDT",meta:"Linear · Buy · Market",type:"Execution",color:"text-emerald-300"},{symbol:"ETHUSDT",meta:"Spot · Sell · Limit",type:"Order",color:"text-sky-300"},{symbol:"BTCUSDT",meta:"Linear · Funding settlement",type:"Funding",color:"text-violet-300"}].map(row=><div key={row.symbol+row.type} className="flex items-center justify-between gap-3 border-b border-white/[.055] py-4"><div className="min-w-0"><p className="font-mono text-sm font-medium text-zinc-200">{row.symbol}</p><p className="mt-1 truncate text-[11px] text-zinc-500">{row.meta}</p></div><span className={`shrink-0 text-[10px] font-semibold ${row.color}`}>{row.type}</span></div>)}
     </div>
     <div className="mt-6 grid grid-cols-3 gap-3 border-t border-white/[.08] pt-5">
      <div><p className="text-[10px] text-zinc-500">Trade history</p><p className="mt-1 text-sm font-semibold">Searchable</p></div>
      <div><p className="text-[10px] text-zinc-500">Position data</p><p className="mt-1 text-sm font-semibold">Live + closed</p></div>
      <div><p className="text-[10px] text-zinc-500">Connections</p><p className="mt-1 text-sm font-semibold">Read-only</p></div>
     </div>
     <p className="mt-5 text-center text-[10px] text-zinc-600">Illustrative interface preview · not live account data</p>
    </div>
   </div>
  </section>
  <section className="border-y border-white/[.07] bg-white/[.012]">
   <div className="mx-auto grid max-w-[1440px] gap-x-9 gap-y-8 px-5 py-12 sm:px-8 md:grid-cols-2 lg:grid-cols-4 lg:px-12">
    {capabilities.map(({icon:Icon,title,text})=><div key={title} className="group border-l border-white/[.08] pl-5 transition-colors duration-300 hover:border-[#c99a4f]/60"><Icon className="mb-5 text-[#c99a4f] transition-transform duration-300 group-hover:-translate-y-1" size={20}/><h2 className="font-semibold tracking-tight">{title}</h2><p className="mt-2 text-sm leading-6 text-[rgb(var(--muted))]">{text}</p></div>)}
   </div>
  </section>
  <footer className="mx-auto flex max-w-[1440px] flex-col gap-2 px-5 py-8 text-xs text-[rgb(var(--muted))] sm:flex-row sm:justify-between sm:px-8 lg:px-12"><span>Trading Analytics · Independent product</span><span>Built for traders who want a reliable record.</span></footer>
 </main>;
}
