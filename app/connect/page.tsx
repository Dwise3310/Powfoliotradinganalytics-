import Link from "next/link";
import {ArrowRight,ShieldCheck,Layers3,LockKeyhole} from "lucide-react";
import AppNavigation from "@/components/AppNavigation";

export const metadata={title:"Choose an exchange"};
const exchanges=[
 {name:"Bybit",type:"CEX",status:"Available",available:true,detail:"Connect a Bybit Live or Demo Trading account."},
 {name:"Binance",type:"CEX",status:"Coming next",available:false,detail:"Exchange support is planned."},
 {name:"OKX",type:"CEX",status:"Coming next",available:false,detail:"Exchange support is planned."},
 {name:"Hyperliquid",type:"DEX",status:"Planned",available:false,detail:"Decentralized exchange support is planned."}
];
export default function ConnectPage(){
 return <main className="min-h-screen">
  <AppNavigation/>
  <section className="mx-auto max-w-[1200px] px-5 py-12 sm:px-8 lg:py-16">
   <div className="mb-8 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.18em] text-[#c99a4f]"><Layers3 size={14}/>Exchange integrations</div>
   <div className="flex flex-wrap items-end justify-between gap-4">
    <div><h1 className="font-display text-4xl font-semibold tracking-[-.045em] sm:text-5xl">Where do you trade?</h1><p className="mt-4 max-w-xl text-sm leading-7 text-[rgb(var(--muted))]">Choose the CEX or DEX you want to connect. Your connected accounts can be managed at any time from API keys.</p></div>
    <Link href="/apis" className="text-sm text-[#d6b77f] hover:text-white">Manage connected API keys <ArrowRight size={14} className="inline"/></Link>
   </div>
   <div className="mt-10 grid gap-3 sm:grid-cols-2">
    {exchanges.map(x=><article key={x.name} className={x.available?"group relative overflow-hidden rounded-2xl border border-[rgba(201,154,79,.3)] bg-[linear-gradient(145deg,rgba(184,134,59,.085),rgba(23,23,21,.95)_52%)] p-5 transition-all duration-300 hover:-translate-y-0.5 hover:border-[rgba(201,154,79,.5)]":"group relative overflow-hidden rounded-2xl border border-[rgb(var(--border))] bg-white/[.018] p-5"}>
     <div className="flex items-start justify-between gap-4"><div><p className="text-[10px] font-semibold uppercase tracking-[.17em] text-zinc-500">{x.type}</p><h2 className="mt-2 font-display text-2xl font-semibold tracking-tight">{x.name}</h2></div>
      <span className={x.available?"inline-flex items-center gap-1.5 rounded-full border border-emerald-500/20 bg-emerald-500/[.07] px-2.5 py-1.5 text-[10px] font-semibold text-emerald-300":"inline-flex items-center gap-1.5 rounded-full border border-white/[.08] bg-white/[.025] px-2.5 py-1.5 text-[10px] font-semibold text-zinc-500"}>{x.available?<span className="h-1.5 w-1.5 rounded-full bg-emerald-400"/>:null}{x.status}</span>
     </div>
     <p className="mt-4 min-h-12 max-w-md text-sm leading-6 text-[rgb(var(--muted))]">{x.detail}</p>
     {x.available?<Link href="/connect/bybit" className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#b8863b] px-4 text-xs font-semibold text-[#14120f] transition-all hover:bg-[#c99a4f]">Continue with Bybit <ArrowRight size={15}/></Link>:<span aria-disabled="true" className="mt-6 inline-flex min-h-11 cursor-not-allowed items-center gap-2 rounded-xl border border-white/[.08] px-4 text-xs text-zinc-500">Not available yet <LockKeyhole size={14}/></span>}
    </article>)}
   </div>
   <div className="mt-9 flex items-start gap-3 border-t border-white/[.07] pt-6"><ShieldCheck className="mt-0.5 shrink-0 text-emerald-400" size={18}/><p className="max-w-3xl text-xs leading-6 text-[rgb(var(--muted))]">Connections use read-only permissions. Never use API keys with order placement, transfer or withdrawal access. Only connect keys created for the matching Live or Demo environment.</p></div>
  </section>
 </main>;
}
