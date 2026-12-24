"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function BybitConnectForm() {
 const router = useRouter();
 const [apiKey, setApiKey] = useState("");
 const [apiSecret, setApiSecret] = useState("");
 const [label, setLabel] = useState("Bybit account");
 const [environment, setEnvironment] = useState<"live"|"demo">("live");
 const [confirmed, setConfirmed] = useState(false);
 const [busy, setBusy] = useState(false);
 const [error, setError] = useState("");
 const [stage, setStage] = useState("");

 async function submit(event: FormEvent<HTMLFormElement>) {
  event.preventDefault();
  setBusy(true);
  setError("");
  setStage("Verifying API access and securely saving your connection…");
  try {
   const supabase = createClient();
   const { data, error } = await supabase.functions.invoke("connect-bybit", {
    body: { apiKey, apiSecret, label, environment, readOnlyConfirmed: confirmed },
   });
   if (error || data?.error) throw new Error(data?.error || "Connection verification failed.");

   // Clear credentials from component state before starting the first sync.
   setApiKey("");
   setApiSecret("");
   setStage("Connection saved. Importing your Bybit trading history…");

   const { data: syncData, error: syncError } = await supabase.functions.invoke("sync-bybit", {
    body: { connectionId: data.connectionId },
   });

   if (syncError || syncData?.error) {
    // The connection is already saved. Do not make the user reconnect just because
    // the initial import failed; take them to the dashboard with a visible warning.
    router.replace("/dashboard?sync=failed");
    router.refresh();
    return;
   }

   const imported = Number(syncData?.imported ?? 0);
   const more = Boolean(syncData?.hasMore);
   router.replace(`/dashboard?sync=complete&imported=${imported}${more ? "&more=true" : ""}`);
   router.refresh();
  } catch (e) {
   setError(e instanceof Error ? e.message : "Unable to connect Bybit.");
   setStage("");
  } finally {
   setBusy(false);
  }
 }

 return <form onSubmit={submit} className="mt-8 space-y-5 rounded-2xl border border-[rgb(var(--border))] bg-[rgb(var(--surface))] p-5 sm:p-6">
  <div><label className="mb-2 block text-sm text-[rgb(var(--muted))]">Connection environment</label><select value={environment} onChange={e=>setEnvironment(e.target.value as "live"|"demo")} className="w-full rounded-lg border border-[rgb(var(--border))] bg-black/20 px-3.5 py-3 text-sm"><option value="live">Live account</option><option value="demo">Demo Trading account</option></select><p className="mt-1 text-xs text-[rgb(var(--muted))]">Choose the same environment where you generated this API key.</p></div>
  <div><label className="mb-2 block text-sm text-[rgb(var(--muted))]">Account label</label><input value={label} onChange={e => setLabel(e.target.value)} maxLength={60} className="w-full rounded-lg border border-[rgb(var(--border))] bg-black/20 px-3.5 py-3 text-sm"/></div>
  <div><label htmlFor="bybit-key" className="mb-2 block text-sm text-[rgb(var(--muted))]">Bybit API key</label><input id="bybit-key" value={apiKey} onChange={e => setApiKey(e.target.value)} autoComplete="off" required maxLength={128} className="w-full rounded-lg border border-[rgb(var(--border))] bg-black/20 px-3.5 py-3 text-sm"/></div>
  <div><label htmlFor="bybit-secret" className="mb-2 block text-sm text-[rgb(var(--muted))]">Bybit API secret</label><input id="bybit-secret" type="password" value={apiSecret} onChange={e => setApiSecret(e.target.value)} autoComplete="new-password" required maxLength={128} className="w-full rounded-lg border border-[rgb(var(--border))] bg-black/20 px-3.5 py-3 text-sm"/></div>
  <label className="flex items-start gap-3 text-xs leading-5 text-[rgb(var(--muted))]"><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} className="mt-1 accent-[#c99a4f]"/><span>I created this API key with read-only permissions only. It has no trade, transfer, or withdrawal permissions. Bybit does not expose a permission-inspection endpoint here, so this is my explicit confirmation.</span></label>
  {error && <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}
  {stage && <p role="status" aria-live="polite" className="rounded-lg border border-[rgba(201,154,79,.25)] bg-[rgba(201,154,79,.08)] p-3 text-sm text-[#d6b77f]">{stage}</p>}
  <button disabled={busy || !confirmed || !apiKey || !apiSecret} className="w-full rounded-lg bg-[#b8863b] px-4 py-3 text-sm font-semibold text-[#14120f] disabled:opacity-50">{busy ? "Connecting and syncing…" : "Verify and connect Bybit"}</button>
  <p className="text-xs leading-5 text-[rgb(var(--muted))]">Credentials are sent directly to the authenticated server function, tested against Bybit, and stored in Supabase Vault. They are never written to browser storage or application logs.</p>
 </form>;
}
