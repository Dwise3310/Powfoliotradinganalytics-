import Link from "next/link";
import { redirect } from "next/navigation";
import { Activity, ArrowDownToLine, Link2, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name")
    .eq("id", user.id)
    .maybeSingle();

  const { count: connections } = await supabase
    .from("exchange_connections")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id);

  return (
    <main className="min-h-screen">
      <header className="border-b border-[rgb(var(--border))]">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5 sm:px-8">
          <Link href="/" className="text-sm font-semibold tracking-tight">TRADING <span className="text-[#c99a4f]">ANALYTICS</span></Link>
          <form action="/auth/signout" method="post">
            <button className="rounded-lg border border-[rgb(var(--border))] px-3 py-2 text-xs text-[rgb(var(--muted))] hover:text-white">Sign out</button>
          </form>
        </div>
      </header>
      <section className="mx-auto max-w-7xl px-5 py-10 sm:px-8">
        <p className="text-xs uppercase tracking-[.16em] text-[rgb(var(--muted))]">Private workspace</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">Welcome{profile?.display_name ? `, ${profile.display_name}` : ""}.</h1>
        <p className="mt-2 text-sm text-[rgb(var(--muted))]">Your journal is ready for its first exchange connection.</p>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { icon: Link2, label: "Connected exchanges", value: String(connections ?? 0) },
            { icon: Activity, label: "Synchronized records", value: "—" },
            { icon: ArrowDownToLine, label: "Last sync", value: "Not started" },
            { icon: ShieldCheck, label: "Connection mode", value: "Read-only only" }
          ].map(({ icon: Icon, label, value }) => (
            <div key={label} className="rounded-xl border border-[rgb(var(--border))] bg-[rgb(var(--surface))] p-5">
              <Icon className="text-[#c99a4f]" size={19}/>
              <p className="mt-5 text-xs text-[rgb(var(--muted))]">{label}</p>
              <p className="mt-1 text-xl font-semibold">{value}</p>
            </div>
          ))}
        </div>
        <div className="mt-6 rounded-xl border border-dashed border-[rgb(var(--border))] bg-[rgb(var(--surface))]/60 p-7">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[rgba(184,134,59,.12)] text-[#c99a4f]"><Link2 size={19}/></div>
          <h2 className="mt-5 text-lg font-semibold">Connect your first exchange</h2>
          <p className="mt-2 max-w-xl text-sm leading-6 text-[rgb(var(--muted))]">Exchange linking is the next implementation milestone. This foundation does not yet request, store or use API keys.</p>
          <span className="mt-5 inline-flex cursor-not-allowed rounded-lg border border-[rgb(var(--border))] px-4 py-2.5 text-sm text-[rgb(var(--muted))]">Exchange connector coming next</span>
        </div>
      </section>
    </main>
  );
}
