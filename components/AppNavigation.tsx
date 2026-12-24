"use client";
import Link from "next/link";
import {useState} from "react";
import {usePathname} from "next/navigation";
import {Activity,ChevronDown,KeyRound,LayoutDashboard,Menu,Plus,Settings,Wallet,X} from "lucide-react";
const links=[{href:"/dashboard",label:"Analytics",icon:LayoutDashboard},{href:"/apis",label:"API keys",icon:KeyRound},{href:"/connect",label:"Connect exchange",icon:Plus}];
export default function AppNavigation({signedIn=true}:{signedIn?:boolean}){
 const [open,setOpen]=useState(false);const path=usePathname();
 return <header className="sticky top-0 z-40 border-b border-[rgb(var(--border))] bg-[#10100f]/95 backdrop-blur">
  <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
   <div className="flex items-center gap-3"><button type="button" aria-label="Open navigation" aria-expanded={open} onClick={()=>setOpen(!open)} className="grid h-10 w-10 place-items-center rounded-lg border border-[rgb(var(--border))] text-[rgb(var(--muted))] hover:text-white">{open?<X size={19}/>:<Menu size={19}/>}</button><Link href="/" className="flex items-center gap-2 text-sm font-semibold tracking-tight"><span className="grid h-8 w-8 place-items-center rounded-lg bg-[rgba(184,134,59,.13)] text-[#d4ae72]"><Wallet size={17}/></span>TRADING <span className="text-[#c99a4f]">ANALYTICS</span></Link></div>
   <nav className="hidden items-center gap-1 md:flex">{links.filter(x=>signedIn||x.href==="/connect").map(x=><Link key={x.href} href={x.href} className={`rounded-lg px-3 py-2 text-sm transition ${path===x.href?"bg-white/10 text-white":"text-[rgb(var(--muted))] hover:bg-white/5 hover:text-white"}`}>{x.label}</Link>)}</nav>
   <div className="flex items-center gap-2">{signedIn?<form action="/auth/signout" method="post"><button className="rounded-lg border border-[rgb(var(--border))] px-3 py-2 text-xs text-[rgb(var(--muted))] hover:text-white">Sign out</button></form>:<><Link href="/login" className="px-3 py-2 text-sm text-[rgb(var(--muted))]">Sign in</Link><Link href="/signup" className="rounded-lg bg-[#b8863b] px-3 py-2 text-sm font-semibold text-[#14120f]">Get started</Link></>}</div>
  </div>
  {open?<><button aria-label="Close navigation" className="fixed inset-0 z-40 bg-black/60" onClick={()=>setOpen(false)}/><aside className="absolute left-0 top-full z-50 w-[min(88vw,320px)] border-r border-b border-[rgb(var(--border))] bg-[#151513] p-4 shadow-2xl"><p className="px-3 pb-3 text-[10px] font-semibold uppercase tracking-[.18em] text-[rgb(var(--muted))]">Workspace</p><div className="space-y-1">{links.filter(x=>signedIn||x.href==="/connect").map(x=><Link onClick={()=>setOpen(false)} key={x.href} href={x.href} className={`flex items-center gap-3 rounded-lg px-3 py-3 text-sm ${path===x.href?"bg-[rgba(184,134,59,.12)] text-[#e4c58f]":"text-[rgb(var(--muted))] hover:bg-white/5 hover:text-white"}`}><x.icon size={17}/>{x.label}</Link>)}</div><div className="mt-5 border-t border-[rgb(var(--border))] pt-4"><Link href="/" onClick={()=>setOpen(false)} className="flex items-center gap-3 px-3 py-2 text-sm text-[rgb(var(--muted))]">Home</Link></div></aside></>:null}
 </header>;
}