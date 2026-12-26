"use client";
import Link from "next/link";
import {useState} from "react";
import {usePathname} from "next/navigation";
import {KeyRound,LayoutDashboard,Menu,Plus,ShieldCheck,Wallet,X,ChevronRight} from "lucide-react";
const links=[
 {href:"/dashboard",label:"Analytics",icon:LayoutDashboard},
 {href:"/apis",label:"API keys",icon:KeyRound},
 {href:"/connect",label:"Connect exchange",icon:Plus},
 {href:"/ops",label:"Operations",icon:ShieldCheck}
];
export default function AppNavigation({signedIn=true,isAdmin=false}:{signedIn?:boolean;isAdmin?:boolean}){
 const [open,setOpen]=useState(false);
 const path=usePathname();
 const visible=links.filter(x=>(signedIn||x.href==="/connect")&&(x.href!=="/ops"||isAdmin));
 return <>
  <header className="sticky top-0 z-50 border-b border-[rgb(var(--border))]/80 bg-[#10100f]/88 backdrop-blur-xl supports-[backdrop-filter]:bg-[#10100f]/78">
   <div className="mx-auto flex h-[68px] max-w-[1440px] items-center justify-between px-4 sm:px-7 lg:px-9">
    <div className="flex items-center gap-3">
     <button type="button" aria-label={open?"Close navigation":"Open navigation"} aria-expanded={open} aria-controls="mobile-workspace-navigation" onClick={()=>setOpen(!open)} className="grid h-10 w-10 place-items-center rounded-xl border border-[rgb(var(--border))] bg-white/[.025] text-[rgb(var(--muted))] transition-colors hover:border-white/20 hover:bg-white/[.06] hover:text-white md:hidden">{open?<X size={18}/>:<Menu size={18}/>}</button>
     <Link href="/" className="group flex items-center gap-2.5 text-[13px] font-bold tracking-[.1em]"><span className="grid h-9 w-9 place-items-center rounded-xl border border-[rgba(184,134,59,.28)] bg-[linear-gradient(145deg,rgba(184,134,59,.2),rgba(184,134,59,.06))] text-[#d4ae72]"><Wallet size={17}/></span><span>TRADING <span className="text-[#c99a4f]">ANALYTICS</span></span></Link>
    </div>
    <nav aria-label="Main navigation" className="hidden items-center gap-1 md:flex">
     {visible.map(x=>{const active=path===x.href||(x.href!=="/"&&path.startsWith(x.href+"/"));return <Link key={x.href} href={x.href} aria-current={active?"page":undefined} className={`relative inline-flex min-h-10 items-center gap-2 rounded-xl px-3.5 text-[13px] font-medium transition-colors ${active?"bg-white/[.075] text-white":"text-[rgb(var(--muted))] hover:bg-white/[.045] hover:text-white"}`}><x.icon size={15} className={active?"text-[#d6b77f]":"opacity-65"}/>{x.label}{active?<span className="absolute inset-x-3 -bottom-[13px] h-px bg-[#c99a4f]/80"/>:null}</Link>;})}
    </nav>
    <div className="flex items-center gap-2">
     {signedIn?<form action="/auth/signout" method="post"><button className="min-h-10 rounded-xl border border-[rgb(var(--border))] bg-white/[.02] px-3.5 text-xs font-medium text-[rgb(var(--muted))] transition-colors hover:border-white/20 hover:bg-white/[.06] hover:text-white">Sign out</button></form>:<><Link href="/login" className="inline-flex min-h-10 items-center px-3 text-sm text-[rgb(var(--muted))] hover:text-white">Sign in</Link><Link href="/signup" className="inline-flex min-h-10 items-center rounded-xl bg-[#b8863b] px-4 text-sm font-semibold text-[#14120f] transition-all hover:-translate-y-px hover:bg-[#c99a4f]">Get started</Link></>}
    </div>
   </div>
  </header>
  {open?<>
   <button type="button" aria-label="Close navigation overlay" className="fixed inset-0 z-40 cursor-default bg-black/65 backdrop-blur-[2px]" onClick={()=>setOpen(false)}/>
   <aside id="mobile-workspace-navigation" aria-label="Mobile workspace navigation" className="fixed left-0 top-[68px] z-[60] h-[calc(100dvh-68px)] w-[min(88vw,340px)] overflow-y-auto border-r border-[rgb(var(--border))] bg-[#171715] p-4 shadow-2xl animate-fade-up md:hidden">
    <div className="flex items-center justify-between px-3 pb-3"><p className="text-[10px] font-bold uppercase tracking-[.19em] text-[rgb(var(--muted))]">Workspace</p><span className="text-[10px] text-zinc-600">NAVIGATION</span></div>
    <div className="space-y-1">{visible.map(x=>{const active=path===x.href||path.startsWith(x.href+"/");return <Link onClick={()=>setOpen(false)} key={x.href} href={x.href} aria-current={active?"page":undefined} className={`flex min-h-12 items-center gap-3 rounded-xl px-3.5 text-sm transition-colors ${active?"bg-[rgba(184,134,59,.12)] text-[#e4c58f]":"text-[rgb(var(--muted))] hover:bg-white/[.05] hover:text-white"}`}><x.icon size={17}/>{x.label}<ChevronRight size={14} className="ml-auto opacity-40"/></Link>;})}</div>
    <div className="mt-5 border-t border-[rgb(var(--border))] pt-4"><Link href="/" onClick={()=>setOpen(false)} className="flex min-h-11 items-center gap-3 rounded-xl px-3.5 text-sm text-[rgb(var(--muted))] hover:bg-white/[.05] hover:text-white">Home</Link>
     {!signedIn?<div className="mt-3 grid grid-cols-2 gap-2"><Link href="/login" onClick={()=>setOpen(false)} className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[rgb(var(--border))] px-3 text-xs text-zinc-300">Sign in</Link><Link href="/signup" onClick={()=>setOpen(false)} className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#b8863b] px-3 text-xs font-semibold text-[#14120f]">Create account</Link></div>:null}
    </div>
   </aside>
  </>:null}
 </>;
}
