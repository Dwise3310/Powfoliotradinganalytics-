import Link from "next/link";
import { redirect } from "next/navigation";
import {
  Activity,
  ArrowDownToLine,
  Link2,
  ShieldCheck,
  AlertCircle,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import SyncBybitButton from "@/components/exchange/SyncBybitButton";
import DeleteBybitConnectionButton from "@/components/exchange/DeleteBybitConnectionButton";
import AppNavigation from "@/components/AppNavigation";
import LivePositions from "@/components/analytics/LivePositions";
import TradingAnalytics from "@/components/analytics/TradingAnalytics";
export const metadata = { title: "Trading Analytics" };
export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{
    sync?: string;
    imported?: string;
    orders?: string;
    positions?: string;
    reason?: string;
    api?: string;
  }>;
}) {
  const params = await searchParams,
    supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) redirect("/login");
  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name")
    .eq("id", user.id)
    .maybeSingle();
  const { data: connections } = await supabase
    .from("exchange_connections")
    .select(
      "id,exchange,label,status,api_key_last_four,last_synced_at,environment,permissions_verified,created_at",
    )
    .eq("user_id", user.id)
    .neq("status", "disconnected")
    .order("created_at", { ascending: false });
  const sources = Object.fromEntries(
    (connections ?? []).map((c, i) => [
      c.id,
      c.label || `${c.exchange} API #${(connections ?? []).length - i}`,
    ]),
  );
  const requestedConnection = (connections ?? []).find(
    (c) => c.id === params.api,
  );
  const selectedConnections = requestedConnection
    ? [requestedConnection]
    : (connections ?? []);
  const selectedConnectionId =
    params.api && params.api !== "all" && requestedConnection
      ? r...[truncated]