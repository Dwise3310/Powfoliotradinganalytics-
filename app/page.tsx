import Link from "next/link";
import { Activity, ArrowRight, BarChart3, LockKeyhole, ShieldCheck, Waves } from "lucide-react";

const features = [
  { icon: Activity, title: "Your trading record", text: "Keep executions, positions and outcomes organized in one private journal." },
  { icon: BarChart3, title: "Performance, not guesswork", text: "Build toward clear P&L, win-rate and asset-performance analytics from exchange records." },
  { icon: ShieldCheck, title: "Read-only by design", text: "Exchange connections will be limited to read-only access. Trading and withdrawal permissions are not required." }
];

export default function HomePage() {
  return (
    <main className="min-h-screen">
      <header className="mx-auto flex w-full max-w-7xl items-center justify-between px-5 py-6 sm:px-8">
        <Link href="/" className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl border border-[rgba(184,134,59,.35)] bg-[rgba(184,134,59,.12)] text-[#d4ae72]"><Waves size={20}/></span><span className="text-sm font-semibold tracking-tight">TRADING<span className="text-[#c99a4f]"> ANALYTICS</span></span></Link>
        <nav className="flex items-center gap-3 text-sm"><Link href="/login" className="rounded-lg px-3 py-2 text-[rgb(var(--muted))] hover:text-white">Log in</Link><Link href="/signup" className="rounded-lg bg-[#b8863b] px-4 py-2.5 font-semibold text-[#14120f] hover:bg-[#c99a4f]">Get started</Link></nav>
      </header>
      <section className="mx-auto grid w-full max-w-7xl gap-14 px-5 pb-24 pt-14 sm:px-8 lg:grid-cols-[1.05fr_.95fr] lg:items-center lg:pt-24">
        <div>
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-[rgba(184,134,59,.28)] bg-[rgba(184,134,59,.08)] px-3 py-1.5 text-xs text-[#d6b77f]"><span className="h-1.5 w-1.5 rounded-full bg-[#b8863b]"/> INDEPENDENT TRADING JOURNAL</div>
          <h1 className="max-w-3xl text-5xl font-semibold leading-[1.04] tracking-[-.055em] sm:text-6xl lg:text-7xl">Know your trading. <span className="text-[#c99a4f]">Beyond the screenshots.</span></h1>
          <p className="mt-7 max-w-xl text-base leading-7 text-[rgb(var(--muted))] sm:text-lg">A focused home for your exchange history, positions and performance. Connect your data, keep your record, and understand what is actually working.</p>
          <div className="mt-9 flex flex-wrap gap-3"><Link href="/signup" className="inline-flex items-center gap-2 rounded-lg bg-[#b8863b] px-5 py-3 text-sm font-semibold text-[#14120f] transition hover:bg-[#c99a4f]">Create your journal <ArrowRight size={16}/></Link><Link href="/login" className="rounded-lg border border-[rgb(var(--border))] px-5 py-3 text-sm text-white hover:bg-white/5">I already have an account</Link></div>
          <div className="mt-10 flex flex-wrap gap-x-6 gap-y-2 text-xs text-[rgb(var(--muted))]"><span className="inline-flex items-center gap-2"><LockKeyhole size={14}/> Private by default</span><span className="inline-flex items-center gap-2"><ShieldCheck size={14}/> Read-only exchange access</span></div>
        </div>
        <div className="relative">
          <div className="absolute -inset-5 rounded-[2rem] bg-[rgba(184,134,59,.08)] blur-2xl"/>
          <div className="relative rounded-2xl border border-[rgb(var(--border))] bg-[rgba(23,23,21,.92)] p-5 shadow-2xl sm:p-7">
            <div className="flex items-start justify-between gap-4"><div><p className="text-xs uppercase tracking-[.16em] text-[rgb(var(--muted))]">Performance overview</p><p className="mt-2 text-2xl font-semibold tracking-tight">Your trading, in context.</p></div><span className="rounded-lg border border-[rgb(var(--border))] px-2.5 py-1 text-xs text-[rgb(var(--muted))]">Preview</span></div>
            <div className="mt-7 grid grid-cols-2 gap-3">{[["REALIZED P&L","—"],["WIN RATE","—"],["TOTAL TRADES","—"],["TRADING VOLUME","—"]].map(([label,value])=><div key={label} className="rounded-xl border border-[rgb(var(--border))] bg-black/20 p-4"><p className="text-[10px] tracking-[.13em] text-[rgb(var(--muted))]">{label}</p><p className="mt-3 text-2xl font-semibold">{value}</p><p className="mt-1 text-[11px] text-[rgb(var(--muted))]">Connect an exchange to populate</p></div>)}</div>
            <div className="mt-4 rounded-xl border border-[rgb(var(--border))] bg-black/20 p-4"><div className="flex justify-between text-xs text-[rgb(var(--muted))]"><span>Performance history</span><span>Awaiting data</span></div><div className="mt-5 flex h-24 items-end gap-2 opacity-50">{[32,46,38,66,48,78,58,86,63,74,52,92,68,81,60,90].map((height,index)=><span key={index} className="flex-1 rounded-t-sm bg-[#b8863b]/60" style={{height: height + "%"}}/>)}</div></div>
            <p className="mt-4 text-center text-[11px] text-[rgb(var(--muted))]">Illustrative interface · No fabricated trading results</p>
          </div>
        </div>
      </section>
      <section className="border-y border-[rgb(var(--border))] bg-black/10"><div className="mx-auto grid max-w-7xl gap-8 px-5 py-12 sm:px-8 md:grid-cols-3">{features.map(({icon: Icon,title,text})=><div key={title}><Icon className="mb-4 text-[#c99a4f]" size={21}/><h2 className="font-semibold">{title}</h2><p className="mt-2 text-sm leading-6 text-[rgb(var(--muted))]">{text}</p></div>)}</div></section>
      <footer className="mx-auto flex max-w-7xl flex-col gap-2 px-5 py-8 text-xs text-[rgb(var(--muted))] sm:px-8 sm:flex-row sm:justify-between"><span>Trading Analytics · Independent product</span><span>Built for traders who want a reliable record.</span></footer>
    </main>
  );
}
