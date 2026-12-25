import Link from "next/link";
import {redirect} from "next/navigation";
import {Activity,ArrowDownToLine,Link2,ShieldCheck,AlertCircle} from "lucide-react";
import {createClient} from "@/lib/supabase/server";
import SyncBybitButton from "@/components/exchange/SyncBybitButton";
import DeleteBybitConnectionButton from "@/components/exchange/DeleteBybitConnectionButton";
import AppNavigation from "@/components/AppNavigation";
import LivePositions from "@/components/analytics/LivePositions";
import DashboardAutoRefresh from "@/components/analytics/DashboardAutoRefresh";
import TradingAnalytics from "@/components/analytics/TradingAnalytics";
export const metadata={title:"Trading Analytics"};
export default async function DashboardPage({searchParams}:{searchParams:Promise<{sync?:string;imported?:string;orders?:string;positions?:string;reason?:string;api?:string;currency?:string}>}){
 const params=await searchParams,supabase=await createClient();const {data:{user},error}=await supabase.auth.getUser();if(error||!user)redirect("/login");
 const {data:profile}=await supabase.from("profiles").select("display_name").eq("id",user.id).maybeSingle();
 const {data:connections}=await supabase.from("exchange_connections").select("id,exchange,label,status,api_key_last_four,last_synced_at,environment,permissions_verified,created_at").eq("user_id",user.id).neq("status","disconnected").order("created_at",{ascending:false});
 const sources=Object.fromEntries((connections??[]).map((c,i)=>[c.id,c.label||`${c.exchange} API #${(connections??[]).length-i}`]));
 const requestedConnection=(connections??[]).find(c=>c.id===params.api);
 const selectedConnections=requestedConnection?[requestedConnection]:(connections??[]);
 const selectedConnectionId=params.api&&params.api!=="all"&&requestedConnection?requestedConnection.id:null;
 const sourceLabel=selectedConnectionId?sources[selectedConnectionId]:"All connected APIs";
 const supportedCurrencies=["USDT","USD","NGN","EUR","GBP","CAD","AUD","JPY","CHF","INR","GHS","ZAR","KES","AED","BRL","CNY","SGD","NZD","XOF","XAF"];
 const currency=supportedCurrencies.includes((params.currency??"USDT").toUpperCase())?(params.currency??"USDT").toUpperCase():"USDT";
 let fxRate:number|null=currency==="USDT"||currency==="USD"?1:null,fxRateDate:string|null=null;
 if(currency!=="USDT"&&currency!=="USD"){
  try{const fxResponse=await fetch("https://api.frankfurter.dev/v2/rate/USD/"+currency,{next:{revalidate:3600}});if(fxResponse.ok){const fxData=await fxResponse.json();const rate=Number(fxData?.rate);if(Number.isFinite(rate)&&rate>0){fxRate=rate;fxRateDate=typeof fxData?.date==="string"?fxData.date:null;}}}catch{}
 }
 const displayCurrency=fxRate==null?"USDT":currency,displayRate=fxRate??1;
 const formatAmount=(value:number,digits=2)=>displayCurrency==="USDT"?value.toLocaleString("en-US",{maximumFractionDigits:digits})+" USDT":new Intl.NumberFormat("en-US",{style:"currency",currency:displayCurrency,currencyDisplay:"code",maximumFractionDigits:digits}).format(value*displayRate);
 const fxDescription=displayCurrency==="USDT"?"USDT quote · no FX conversion":displayCurrency==="USD"?"USD base · no FX conversion":`Frankfurter daily reference · rate date ${fxRateDate??"unavailable"} · 1 USDT treated as 1 USD`;
 const {data:analyticsData,error:analyticsError}=await supabase.rpc("get_closed_trade_analytics",{p_connection_id:selectedConnectionId});
 const analytics=analyticsData??{trades:[],daily:[],trade_count:0,wins:0,losses:0,net_pnl:0,margin_used:0};
 const {data:financialTotals}=await supabase.rpc("get_fee_funding_totals",{p_connection_id:selectedConnectionId});
 const {data:volumeDaily}=await supabase.rpc("get_trading_volume_series",{p_connection_id:selectedConnectionId});
 let recentQuery=supabase.from("executions").select("connection_id,symbol,side,price,quantity,fee,fee_currency,realized_pnl,executed_at,market_type,order_id,exchange_record_id").eq("user_id",user.id);
 if(selectedConnectionId)recentQuery=recentQuery.eq("connection_id",selectedConnectionId);
 const {data:recent}=await recentQuery.order("executed_at",{ascending:false}).limit(300);
 let ordersQuery=supabase.from("exchange_orders").select("connection_id,market_type,exchange_record_id,symbol,side,order_type,order_status,price,quantity,filled_quantity,average_price,created_at_exchange,updated_at_exchange").eq("user_id",user.id);
 if(selectedConnectionId)ordersQuery=ordersQuery.eq("connection_id",selectedConnectionId);
 const {data:orders}=await ordersQuery.order("updated_at_exchange",{ascending:false}).limit(300);
 let fundingQuery=supabase.from("funding_payments").select("id,connection_id,exchange_record_id,market_type,symbol,side,currency,funding_amount,trading_fee,cash_flow,transaction_type,transaction_at").eq("user_id",user.id);
 if(selectedConnectionId)fundingQuery=fundingQuery.eq("connection_id",selectedConnectionId);
 const {data:fundingPayments}=await fundingQuery.order("transaction_at",{ascending:false}).limit(300);
 const {data:visibilityRows}=await supabase.from("closed_positions").select("id,public_pnl_visibility").eq("user_id",user.id);
 const publicPnlVisibility=Object.fromEntries((visibilityRows??[]).map(row=>[row.id,row.public_pnl_visibility]));
 const totalTrades=Number(analytics.trade_count??0),net=Number(analytics.net_pnl??0),margin=Number(analytics.margin_used??0),roi=margin?net/margin*100:null;
 const formatQuotePrice=(value:string|null|undefined,symbol:string)=>{if(!value||!Number.isFinite(Number(value)))return "—";const isUsdQuote=/(USDT|USDC|USD)$/.test(symbol);return isUsdQuote?formatAmount(Number(value),6):value;};
 const formatFee=(value:string|null|undefined,feeCurrency:string|null|undefined)=>{if(!value)return "—";return feeCurrency&&["USDT","USDC","USD"].includes(feeCurrency.toUpperCase())?formatAmount(Number(value),4):value+(feeCurrency?" "+feeCurrency:"");};
 return <main className="min-h-screen"><DashboardAutoRefresh/><AppNavigation isAdmin={user.app_metadata?.role==="admin"}/><section className="mx-auto max-w-7xl px-5 py-8 sm:px-8">
 <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs uppercase tracking-[.16em] text-[rgb(var(--muted))]">Private workspace</p><h1 className="mt-2 text-3xl font-semibold tracking-tight">Welcome{profile?.display_name?", "+profile.display_name:""}.</h1><p className="mt-2 text-sm text-[rgb(var(--muted))]">Closed-trade performance and live open-position monitoring. Activity and analytics refresh every 30 seconds.</p></div><Link href="/apis" className="rounded-lg border border-[rgb(var(--border))] px-4 py-2.5 text-xs hover:bg-white/5">Manage API keys</Link></div>
 <form method="get" className="mt-6 flex flex-wrap items-end gap-3 rounded-xl border border-[rgb(var(--border))] bg-[rgb(var(--surface))] p-4"><label className="min-w-[220px] flex-1 text-xs text-[rgb(var(--muted))]">Analytics source<select name="api" defaultValue={selectedConnectionId??"all"} className="mt-2 w-full rounded-lg border border-[rgb(var(--border))] bg-[#10100f] px-3 py-2.5 text-sm text-white"><option value="all">All connected APIs</option>{(connections??[]).map(c=><option key={c.id} value={c.id}>{sources[c.id]}</option>)}</select></label><label className="min-w-[180px] text-xs text-[rgb(var(--muted))]">Display currency<select name="currency" defaultValue={currency} className="mt-2 w-full rounded-lg border border-[rgb(var(--border))] bg-[#10100f] px-3 py-2.5 text-sm text-white">{supportedCurrencies.map(code=><option key={code} value={code}>{code}</option>)}</select></label><button type="submit" className="rounded-lg bg-[#b8863b] px-4 py-2.5 text-xs font-semibold text-[#14120f]">Apply</button><p className="w-full text-[11px] text-[rgb(var(--muted))]">All metrics, charts, trades and live positions use {sourceLabel}. Display currency: {displayCurrency}. FX source: {fxDescription}. Cached for up to 60 minutes.</p>{fxRate==null&&currency!=="USDT"?<p role="status" className="w-full text-[11px] text-amber-300">No current {currency} reference rate is available. Values remain displayed in USDT.</p>:null}</form>
 {params.sync==="failed"?<div role="alert" className="mt-6 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200"><div className="flex items-center gap-2 font-semibold"><AlertCircle size={18}/>Initial sync incomplete</div><p className="mt-2">{params.reason??"One or more Bybit endpoints failed. Existing imported records remain available; run sync again to continue."}</p></div>:null}
 {analyticsError?<div role="alert" className="mt-5 rounded-lg border border-rose-500/30 p-3 text-xs text-rose-200">Closed-trade analytics could not be loaded: {analyticsError.message}</div>:null}
 <div className="mt-7 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{[{icon:Link2,label:"Connected API keys",value:String(selectedConnections.length)},{icon:Activity,label:"Closed trades",value:String(totalTrades)},{icon:ArrowDownToLine,label:"Closed P&L",value:formatAmount(net)},{icon:ShieldCheck,label:"Closed-trade ROI",value:roi==null?"—":roi.toFixed(2)+"%"}].map(({icon:Icon,label,value})=><div key={label} className="rounded-xl border border-[rgb(var(--border))] bg-[rgb(var(--surface))] p-4"><Icon className="text-[#c99a4f]" size={18}/><p className="mt-4 text-xs text-[rgb(var(--muted))]">{label}</p><p className="mt-1 text-xl font-semibold">{value}</p></div>)}</div>
 <LivePositions connections={selectedConnections.map(c=>({id:c.id,label:c.label,environment:c.environment}))} currency={displayCurrency} fxRate={displayRate}/>
 <TradingAnalytics trades={(analytics.trades??[]) as never[]} orders={(orders??[]) as never[]} executions={(recent??[]) as never[]} fundingPayments={(fundingPayments??[]) as never[]} publicPnlVisibility={publicPnlVisibility} volumeDaily={(volumeDaily??[]) as never[]} sources={sources} fundingTotals={(financialTotals?.funding??[]) as never[]} feeTotals={(financialTotals?.fees??[]) as never[]} sourceLabel={sourceLabel} currency={displayCurrency} fxRate={displayRate}/>
 <section className="mt-9"><div className="flex items-center justify-between gap-3"><h2 className="text-lg font-semibold">Exchange connections</h2><Link href="/connect" className="rounded-lg border border-[rgb(var(--border))] px-3 py-2 text-xs hover:bg-white/5">Add exchange</Link></div>
 {connections?.length?<div className="mt-4 grid gap-3 md:grid-cols-2">{connections.map((c,i)=><div key={c.id} className="rounded-xl border border-[rgb(var(--border))] bg-[rgb(var(--surface))] p-5"><div className="flex items-center justify-between"><div><p className="font-medium">{c.label}</p><p className="mt-1 text-xs uppercase text-[rgb(var(--muted))]">{c.exchange} · {c.environment==="demo"?"Demo Trading":"Live"} · API #{(connections??[]).length-i} · key ••••{c.api_key_last_four??"----"}</p><p className="mt-1 text-xs text-[rgb(var(--muted))]">Permissions: {c.permissions_verified?"Bybit-verified read-only":"User-attested read-only"}</p></div><span className={`text-xs ${c.status==="active"?"text-emerald-300":"text-rose-300"}`}>{c.status}</span></div>{c.last_synced_at?<p className="mt-2 text-xs text-[rgb(var(--muted))]">Last sync: {new Date(c.last_synced_at).toLocaleString("en-NG",{timeZone:"Africa/Lagos"})}</p>:<p className="mt-2 text-xs text-[rgb(var(--muted))]">Not synced yet</p>}{c.exchange==="bybit"?<><SyncBybitButton connectionId={c.id}/><DeleteBybitConnectionButton connectionId={c.id} label={c.label}/></>:null}</div>)}</div>:<div className="mt-4 rounded-xl border border-dashed border-[rgb(var(--border))] p-7"><h3 className="font-semibold">Connect your first exchange</h3><p className="mt-2 text-sm text-[rgb(var(--muted))]">Bybit is the first available connector.</p><Link href="/connect/bybit" className="mt-5 inline-flex rounded-lg bg-[#b8863b] px-4 py-2.5 text-sm font-semibold text-[#14120f]">Connect Bybit</Link></div>}</section>

 <p className="mt-6 text-[11px] text-[rgb(var(--muted))]">Funding cash flows are tracked separately and are not added a second time to Bybit&apos;s reported Closed P&amp;L.</p>
 </section></main>;
}
