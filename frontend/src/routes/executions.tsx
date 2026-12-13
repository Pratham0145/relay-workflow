import { ClientOnly, createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";

// Executions are read in the browser: the API (or the local mock) is only reachable from there.
const ExecutionHistory = lazy(() => import("@/components/layout/ExecutionHistory"));

export const Route = createFileRoute("/executions")({
  head: () => ({
    meta: [
      { title: "Executions — Nodra" },
      { name: "description", content: "History of Nodra workflow and step executions with per-node input and output." },
      { property: "og:title", content: "Executions — Nodra" },
      { property: "og:description", content: "History of Nodra workflow and step executions with per-node input and output." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Executions,
});

function Loading() {
  return <div className="grid h-dvh place-items-center text-xs text-muted-foreground">Loading executions…</div>;
}

function Executions() {
  return (
    <ClientOnly fallback={<Loading />}>
      <Suspense fallback={<Loading />}>
        <ExecutionHistory />
      </Suspense>
    </ClientOnly>
  );
}
