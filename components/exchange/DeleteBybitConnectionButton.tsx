"use client";
import {useState} from "react";
import {useRouter} from "next/navigation";
import {createClient} from "@/lib/supabase/client";
export default function DeleteBybitConnectionButton({connectionId,label}:{connectionId:string;label:string}){
 const router=useRouter();const [busy,setBusy]=useState(false);const [error,setError]=useState("");
 async function remove(){if(!window.confirm(`Delete "${label}" and all trading records imported through this connection? This cannot be undone.`))return;setBusy(true);setError("");try{const supabase=createClient();const {data,error}=await supabase.functions.invoke("delete-bybit",{body:{connectionId}});if(error||data?.error)throw new Error(data?.error||"Could not delete connection.");router.refresh();}catch(e){setError(e instanceof Error?e.message:"Delete failed.");}finally{setBusy(false);}}
 return <div className="mt-3"><button type="button" onClick={remove} disabled={busy} className="rounded-lg border border-red-500/30 px-3 py-2 text-xs text-red-300 hover:bg-red-500/10 disabled:opacity-50">{busy?"Deleting…":"Delete connection"}</button>{error?<p role="alert" className="mt-2 text-xs text-red-300">{error}</p>:null}</div>;
}