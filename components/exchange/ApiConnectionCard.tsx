"use client";
import {useEffect,useRef,useState} from "react";
import {useRouter} from "next/navigation";
import {Activity,AlertTriangle,CheckCircle2,Clock3,Edit3,KeyRound,Loader2,Save,ShieldCheck,Trash2,X} from "lucide-react";
import {createClient} from "@/lib/supabase/client";
type FunctionErrorPayload={message?:string;error?:string;msg?:string};
async function readFunctionError(error:unknown,data:unknown){
 if(data&&typeof data==="object"){const payload=data as FunctionErrorPayload;if(payload.message)return payload.message;if(payload.error)return payload.error;}
 const context=(error as {context?:Response}|null)?.context;
 if(context instanceof Response){try{const body=await context.clone().json() as FunctionErrorPayload;return body?.message||body?.error||body?.msg||JSON.stringify(body);}catch{try{return await context.clone().text();}catch{}}}
 return error instanceof Error?error.message:"The request failed without a readable server response.";
}
type Connection={id:string;exchange:string;label:string;status:string;api_key_last_four:string|null;last_synced_at:string|null;environment:string;permissions_verified:boolean;created_at:string;last_error_code:string|null;number:number};
export default function ApiConnectionCard({connection:c}:{connection:Connection}){
 const [editing,setEditing]=useState(false);
 const [label,setLabel]=useState(c.label);
 const [busyAction,setBusyAction]=useState<"save"|"sync"|"delete"|null>(null);
 const [confirmDelete,setConfirmDelete]=useState(false);
 const [error,setError]=useState("");
 const [message,setMessage]=useState("");
 const router=useRouter();
 const deleteDialogRef=useRef<HTMLElement|null>(null);
 const busyRef=useRef(false);
 const busy=busyAction!==null;
 busyRef.current=busy;
 useEffect(()=>{
  if(!confirmDelete)return;
  const previousActive=document.activeElement instanceof HTMLElement?document.activeElement:null;
  const dialog=deleteDialogRef.current;
  const selector='button:not([disabled]),[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
  const getFocusable=()=>Array.from(dialog?.querySelectorAll<HTMLElement>(selector)??[]);
  getFocusable()[0]?.focus();
  const onKeyDown=(event:KeyboardEvent)=>{
   if(event.key==="Escape"){
    if(!busyRef.current){event.preventDefault();setConfirmDelete(false);}
    return;
   }
   if(event.key!=="Tab")return;
   const elements=getFocusable();
   if(!elements.length){event.preventDefault();dialog?.focus();return;}
   const first=elements[0],last=elements[elements.length-1];
   if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
   else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
  };
  document.addEventListener("keydown",onKeyDown);
  return()=>{document.removeEventListener("keydown",onKeyDown);previousActive?.focus();};
 },[confirmDelete]);

 async function save(){
  const clean=label.trim();if(!clean){setError("Enter a name for this API key.");return;}
  setBusyAction("save");setError("");setMessage("");
  try{const supabase=createClient();const {data,error}=await supabase.functions.invoke("manage-bybit",{body:{connectionId:c.id,label:clean}});if(error||data?.error)throw new Error(await readFunctionError(error,data));setMessage("Connection name updated.");setEditing(false);router.refresh();}
  catch(e){setError(e instanceof Error?e.message:"Rename failed.");}
  finally{setBusyAction(null);}
 }
 async function confirmRemove(){
  setBusyAction("delete");setError("");
  try{const supabase=createClient();const {data,error}=await supabase.functions.invoke("delete-bybit",{body:{connectionId:c.id}});if(error||data?.error)throw new Error(await readFunctionError(error,data));setConfirmDelete(false);router.refresh();}
  catch(e){setError(e instanceof Error?e.message:"Delete failed.");}
  finally{setBusyAction(null);}
 }
 async function sync(){
  setBusyAction("sync");setError("");setMessage("");
  try{const supabase=createClient();const {data,error}=await supabase.functions.invoke("sync-bybit",{body:{connectionId:c.id}});if(error||data?.error)throw new Error(await readFunctionError(error,data));setMessage(`Sync complete: ${data.imported} executions, ${data.counts.orders.linear+data.counts.orders.inverse+data.counts.orders.spot} orders, ${data.counts.positions.linear+data.counts.positions.inverse} open positions, ${(data.counts.closed_positions?.linear??0)+(data.counts.closed_positions?.inverse??0)} closed-position records. ${data.historyBackfillStatus??""}`);router.refresh();}
  catch(e){setError(e instanceof Error?e.message:"Sync failed.");}
  finally{setBusyAction(null);}
 }
 const statusColor=c.status==="active"?"border-emerald-500/20 bg-emerald-500/[.07] text-emerald-300":c.status==="error"?"border-rose-500/20 bg-rose-500/[.07] text-rose-300":"border-white/10 bg-white/[.03] text-zinc-400";
 return <>
  <article className="ui-api-row">
   <div className="flex flex-wrap items-start justify-between gap-4">
    <div className="flex min-w-0 items-start gap-3.5">
     <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-[rgba(184,134,59,.2)] bg-[rgba(184,134,59,.07)] text-[#d6b77f]"><KeyRound size={19}/></span>
     <div className="min-w-0">
      {editing?<input value={label} onChange={e=>setLabel(e.target.value)} maxLength={60} aria-label="Connection label" className="ui-control w-full max-w-sm"/>:<h2 className="truncate text-[15px] font-semibold tracking-tight text-zinc-100">{c.label}</h2>}
      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[10px] text-zinc-500"><span className="font-semibold uppercase tracking-[.1em]">{c.exchange}</span><span className="text-zinc-700">·</span><span className="rounded-full border border-white/[.08] bg-white/[.025] px-2 py-0.5 text-zinc-400">{c.environment==="demo"?"Demo Trading":"Live environment"}</span><span className="text-zinc-700">·</span><span>API #{c.number}</span></div>
     </div>
    </div>
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[10px] font-semibold capitalize ${statusColor}`}><span className={`h-1.5 w-1.5 rounded-full ${c.status==="active"?"bg-emerald-400":c.status==="error"?"bg-rose-400":"bg-zinc-500"}`}/>{c.status}</span>
   </div>
   <div className="mt-5 grid gap-4 sm:grid-cols-3">
    <div className="border-l border-white/[.085] pl-3"><p className="text-[9px] font-bold uppercase tracking-[.13em] text-zinc-600">API identifier</p><p className="mt-1.5 font-mono text-xs text-zinc-200">•••• {c.api_key_last_four??"hidden"}</p></div>
    <div className="border-l border-white/[.085] pl-3"><p className="text-[9px] font-bold uppercase tracking-[.13em] text-zinc-600">Permission state</p><p className="mt-1.5 flex items-center gap-1.5 text-xs text-zinc-200">{c.permissions_verified?<><ShieldCheck size={13} className="text-emerald-400"/>Verified read-only</>:"User-attested read-only"}</p></div>
    <div className="border-l border-white/[.085] pl-3"><p className="text-[9px] font-bold uppercase tracking-[.13em] text-zinc-600">Last successful sync</p><p className="mt-1.5 flex items-center gap-1.5 text-xs text-zinc-200"><Clock3 size={12} className="text-zinc-500"/>{c.last_synced_at?new Date(c.last_synced_at).toLocaleString("en-NG",{timeZone:"Africa/Lagos",dateStyle:"medium",timeStyle:"short"}):"Not synced yet"}</p></div>
   </div>
   {c.last_error_code?<div className="mt-4 flex items-start gap-2 border-l-2 border-amber-400 bg-amber-500/[.055] px-3.5 py-2.5 text-[11px] leading-5 text-amber-200"><AlertTriangle size={14} className="mt-0.5 shrink-0"/><span>Last recorded sync issue: <strong>{c.last_error_code}</strong></span></div>:null}
   {message?<p role="status" aria-live="polite" className="mt-4 flex items-start gap-2 border-l-2 border-emerald-400 bg-emerald-500/[.05] px-3.5 py-2.5 text-[11px] leading-5 text-emerald-200"><CheckCircle2 size={14} className="mt-0.5 shrink-0"/>{message}</p>:null}
   {error?<p role="alert" aria-live="assertive" className="mt-4 flex items-start gap-2 border-l-2 border-rose-400 bg-rose-500/[.06] px-3.5 py-2.5 text-[11px] leading-5 text-rose-200"><AlertTriangle size={14} className="mt-0.5 shrink-0"/>{error}</p>:null}
   <div className="mt-5 flex flex-wrap items-center gap-2">
    {editing?<><button type="button" onClick={()=>void save()} disabled={busy} className="ui-primary-action min-w-[106px]">{busyAction==="save"?<Loader2 size={14} className="animate-spin"/>:<Save size={14}/>}Save name</button><button type="button" onClick={()=>{setEditing(false);setLabel(c.label);setError("");}} disabled={busy} className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-white/[.1] px-3.5 text-xs text-zinc-300 transition-colors hover:bg-white/[.04]"><X size={14}/>Cancel</button></>:<><button type="button" onClick={()=>{setEditing(true);setError("");setMessage("");}} disabled={busy} className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-white/[.1] px-3.5 text-xs font-medium text-zinc-300 transition-colors hover:border-white/20 hover:bg-white/[.04] disabled:opacity-50"><Edit3 size={14}/>Rename</button><button type="button" onClick={()=>void sync()} disabled={busy} className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[#b8863b] px-4 text-xs font-semibold text-[#14120f] transition-all hover:-translate-y-px hover:bg-[#c99a4f] active:translate-y-0 disabled:cursor-wait disabled:opacity-50">{busyAction==="sync"?<Loader2 size={14} className="animate-spin"/>:<Activity size={14}/>} {busyAction==="sync"?"Syncing…":"Sync now"}</button><button type="button" onClick={()=>{setConfirmDelete(true);setError("");}} disabled={busy} className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-rose-500/20 px-3.5 text-xs font-medium text-rose-300 transition-colors hover:bg-rose-500/[.07] disabled:opacity-50"><Trash2 size={14}/>Delete</button></>}
   </div>
  </article>
  {confirmDelete?<div className="fixed inset-0 z-[120] grid place-items-center bg-black/75 p-4 backdrop-blur-md" onMouseDown={event=>{if(event.target===event.currentTarget&&!busy)setConfirmDelete(false);}}><section ref={deleteDialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={`delete-connection-${c.id}`} aria-describedby={`delete-connection-description-${c.id}`} className="w-full max-w-md rounded-2xl border border-rose-500/20 bg-[#191917] p-5 shadow-[0_28px_90px_rgba(0,0,0,.6)]"><div className="flex items-center gap-2.5 text-rose-300"><span className="grid h-9 w-9 place-items-center rounded-xl border border-rose-500/20 bg-rose-500/[.07]"><Trash2 size={16}/></span><h2 id={`delete-connection-${c.id}`} className="font-semibold">Delete exchange connection?</h2></div><p id={`delete-connection-description-${c.id}`} className="mt-4 text-sm leading-6 text-zinc-300">This permanently removes <strong>{c.label}</strong>, its stored credentials and every imported trade, order, execution, funding entry and position record for this connection.</p><p className="mt-2 text-xs text-zinc-500">This cannot be undone. Other connected accounts are not affected.</p>{error?<p role="alert" className="mt-3 text-xs text-rose-300">{error}</p>:null}<div className="mt-6 flex flex-wrap justify-end gap-2"><button type="button" disabled={busy} onClick={()=>setConfirmDelete(false)} className="inline-flex min-h-10 items-center rounded-xl border border-white/10 px-4 text-xs text-zinc-300 hover:bg-white/[.04]">Cancel</button><button type="button" disabled={busy} onClick={()=>void confirmRemove()} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-rose-500 px-4 text-xs font-semibold text-white transition-colors hover:bg-rose-400 disabled:opacity-50">{busyAction==="delete"?<Loader2 size={14} className="animate-spin"/>:<Trash2 size={14}/>}Delete permanently</button></div></section></div>:null}
 </>;
}
