import React, { Suspense } from "react";
import { HideoutClient } from "@/components/hideout/hideout-client";

export default function HideoutPage() {
  return (
    <Suspense fallback={<div className="p-6 font-pixel text-[var(--t-mute)]">Carregando Hideout...</div>}>
      <HideoutClient />
    </Suspense>
  );
}
