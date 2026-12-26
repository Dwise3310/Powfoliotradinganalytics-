"use client";
import {useMemo,useState} from "react";
import {CheckCircle2,KeyRound,Search,ShieldCheck,SlidersHorizontal} from "lucide-react";
import ApiConnectionCard from "@/components/exchange/ApiConnectionCard";

export type ApiConnectionItem={
 id:string;exchange:string;label:string;status:string;api_key_last_four:string|null;
 last_synced_at:string|null;environment:string;permissions_verified:boolean;created_at:string;
 last_error_code:string|null;
};
type Filter="All"|"Live"|"Demo"|"Attention";
export default function ApiConnectionsList({connections}:{connections:ApiConnectionItem[]}){
 const [query,setQuery]=useState("");
 const [filter,setFilter]=useState<Filter>("All");
 const filtered=useMemo(()=>connections.filter(c=>{
  const matches=[c.label,c.exchange,c.environment,c.status,c.api_key_last_four??"",c.last_error_code??""].join(" ").toLowerCase().includes(query.trim().toLowerCase());
  const scope=filter==="All"||(filter==="Live"&&c.environment.toLowerCase()==="live")||(filter==="Demo"&&c.environment.toLowerCase()==="demo")||(filter==="Attention"&&(c.status==="error"||!!c.last_error_code));
  return matches&&scope;
 }),[connections,query,filter]);
 const filters:Filter[]=["All","Live","Demo","Attention"];
 return <div className="mt-7">
  <div className="flex flex-col gap-3 border-y border-white/[.07] py-4 sm:flex-row sm:items-center">
   <label className="relative min-w-0 flex-1"><Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500"/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search label, exchange or key suffix…" aria-label="Search API connections" className="ui-control w-full pl-10 pr-3"/></label>
   <div className="flex items-center gap-2"><SlidersHorizontal size={14} className="hidden text-zinc-600 sm:block"/><div className="ui-segment w-full justify-between sm:w-auto">{filters.map(x=><button type="button" key={x} aria-pressed={filter===x} onClick={()=>setFilter(x)}>{x}{x==="Attention"&&connections.filter(c=>c.status==="error"||c.last_error_code).length>0?<span className="ml-1 text-rose-300">{connections.filter(c=>c.status==="error"||c.last_error_code).length}</span>:null}</button>)}</div></div>
  </div>
  <div className="flex items-center justify-between gap-3 py-3"><p className="text-[10px] text-zinc-500">Showing <span className="font-mono text-zinc-300">{filtered.length}</span> of <span className="font-mono text-zinc-300">{connections.length}</span> connections</p><p className="inline-flex items-center gap-1.5 text-[10px] text-zinc-500"><ShieldCheck size={13} className="text-emerald-400"/>Secrets remain masked</p></div>
  {filtered.length?<div className="border-t border-white/[.055]">{filtered.map(c=><ApiConnectionCard key={c.id} connection={{...c,number:connections.findIndex(x=>x.id===c.id)+1}}/>)}</div>:<div className="flex flex-col items-center justify-center border-y border-dashed border-white/[.1] py-14 text-center"><span className="grid h-11 w-11 place-items-center rounded-full border border-white/[.08] bg-white/[.02] text-zinc-500"><KeyRound size={18}/></span><h2 className="mt-3 text-sm font-semibold text-zinc-200">{connections.length?"No matching connections":"No API keys connected"}</h2><p className="mt-1 max-w-sm text-xs leading-5 text-zinc-500">{connections.length?"Try another search or filter. Your connection records have not been changed.":"Connect a Bybit Live or Demo account to start importing your trading data."}</p><button type="button" onClick={()=>{setQuery("");setFilter("All");}} className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-xl border border-white/[.1] px-3.5 text-xs text-zinc-300 transition-colors hover:border-[#c99a4f]/30 hover:text-[#e5c58f]"><CheckCircle2 size={14}/>Clear filters</button></div>}
 </div>;
}
