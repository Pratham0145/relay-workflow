import { ClientOnly, createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";

// The canvas library and the editor state are browser-only, so the editor loads on the client.
const WorkflowEditor = lazy(() => import("@/components/editor/WorkflowEditor"));

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Nodra — Workflow editor" },
      { name: "description", content: "Build, map and debug automation workflows on the Nodra canvas." },
      { property: "og:title", content: "Nodra — Workflow editor" },
      { property: "og:description", content: "Build, map and debug automation workflows on the Nodra canvas." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Loading() {
  return <div className="grid h-dvh place-items-center text-xs text-muted-foreground">Loading Nodra…</div>;
}

function Index() {
  return (
    <ClientOnly fallback={<Loading />}>
      <Suspense fallback={<Loading />}>
        <WorkflowEditor />
      </Suspense>
    </ClientOnly>
  );
}
