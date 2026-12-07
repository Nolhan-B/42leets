import type { Metadata } from "next";
import { Suspense } from "react";
import { profileForPage } from "@/server/profile";
import { requireUser } from "@/server/session";
import { DashboardView } from "./dashboard-view";

export const metadata: Metadata = { title: "Mes stats · 42leets" };

export default function DashboardPage() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-20 px-4 pt-10 md:px-8 md:pt-16">
      <Suspense fallback={<p className="label text-muted">Chargement de tes stats…</p>}>
        <Dashboard />
      </Suspense>
    </main>
  );
}

async function Dashboard() {
  const session = await requireUser("/dashboard");
  const profile = await profileForPage(session, "/dashboard");
  return <DashboardView profile={profile} now={new Date()} />;
}
