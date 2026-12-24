import { Suspense } from "react";
import AuthForm from "@/components/auth/AuthForm";

export const metadata = { title: "Create account" };

export default function SignupPage() {
  return <Suspense fallback={<main className="grid min-h-screen place-items-center text-sm text-[rgb(var(--muted))]">Loading…</main>}><AuthForm mode="signup" /></Suspense>;
}
