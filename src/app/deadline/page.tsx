import React, { Suspense } from "react";
import { DeadlineClient } from "@/components/deadline/deadline-client";

export default function DeadlinePage() {
  return (
    <Suspense fallback={<div className="p-6 font-pixel text-[var(--t-mute)]">Carregando Deadline...</div>}>
      <DeadlineClient />
    </Suspense>
  );
}
