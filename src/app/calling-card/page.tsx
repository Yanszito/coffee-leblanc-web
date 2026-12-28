import React, { Suspense } from "react";
import { CallingCardClient } from "@/components/calling-card/calling-card-client";

export default function CallingCardPage() {
  return (
    <Suspense fallback={<div className="p-6 font-pixel text-[var(--t-mute)]">Carregando Calling Card...</div>}>
      <CallingCardClient />
    </Suspense>
  );
}
