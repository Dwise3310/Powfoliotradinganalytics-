"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
export default function SyncBybitButton({connectionId}:{connectionId:string}) {
 const [busy,setBusy]=useState(false); const [message,setMessage]=useState(""); const [error,setError]=useState(""); const router=useRouter();
 async function sync(){setBusy(true);setMessage("");setError("");try{const supabase=createClient();const {data,error}=await supabase.functions.invoke("sync-bybit",{body:{connectionId}});if(error||data?.error)throw new Error(data?.error||"Sync failed");setMessage(`Imported ${data.imported} executions across ${data.pages} pages.${data.hasMore?" More history remains; run sync again.":""}`);router.refresh();}catch(e){setError(e instanceof Error?e.message:"Sync failed");}finally{setBusy(false);}}
 return <div className="mt-3"><button onClick={sync} disabled={busy} className="rounded-lg bg-[#b8863b] px-4 py-2 text-xs font-semibold text-[#14120f] disabled:opacity-50">{busy?"Syncing…":"Sync trading history"}</button>{message&&<p className="mt-2 text-xs text-emerald-300">{message}</p>}{error&&<p role="alert" className="mt-2 text-xs text-red-300">{error}</p>}</div>;
}