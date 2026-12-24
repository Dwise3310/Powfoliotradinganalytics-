import { Suspense } from "react";
import AuthForm from "@/components/auth/AuthForm";

export const metadata = { title: "Log in" };

export default function LoginPage() {
  return <Suspense fallback={<main className="grid min-h-screen place-items-center text-sm text-[rgb(var(--muted))]">Loading…</main>}><AuthForm mode="login" /></Suspense>;
}
