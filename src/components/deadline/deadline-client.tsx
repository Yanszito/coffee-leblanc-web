"use client";

import React, { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useCoffee } from "@/store/coffee-provider";
import { PageHeader, SubTabBar } from "@/components/ui/primitives";
import { ResumoDeadlineTab } from "./resumo-tab";
import { VidaPessoalTab } from "./vida-pessoal-tab";
import { UniversidadeTab } from "./universidade-tab";
import { FinancasTab } from "./financas-tab";
import { TempoTab } from "./tempo-tab";

type DeadlineTab = "resumo" | "vida" | "universidade" | "financas" | "tempo";

export function DeadlineClient() {
  const searchParams = useSearchParams();
  const { state } = useCoffee();
  const initialTab = (searchParams.get("tab") as DeadlineTab) || "resumo";
  const [activeTab, setActiveTab] = useState<DeadlineTab>(
    ["resumo", "vida", "universidade", "financas", "tempo"].includes(initialTab)
      ? initialTab
      : "resumo"
  );

  useEffect(() => {
    const q = searchParams.get("tab") as DeadlineTab | null;
    if (q && ["resumo", "vida", "universidade", "financas", "tempo"].includes(q)) {
      setActiveTab(q);
    }
  }, [searchParams]);

  const pendingRevFin = state.transacoes.filter((t) => t.status === "revisar").length;

  return (
    <div>
      <PageHeader title="Deadline" icon="deadline" />

      <SubTabBar<DeadlineTab>
        active={activeTab}
        onChange={setActiveTab}
        tabs={[
          { id: "resumo", label: "Resumo", icon: "panel" },
          { id: "vida", label: "Vida Pessoal", icon: "personal" },
          { id: "universidade", label: "Universidade", icon: "university" },
          { id: "financas", label: "Finanças", icon: "finance", badge: pendingRevFin },
          { id: "tempo", label: "Tempo", icon: "time" },
        ]}
      />

      {activeTab === "resumo" && <ResumoDeadlineTab onJump={(tab) => setActiveTab(tab)} />}
      {activeTab === "vida" && <VidaPessoalTab />}
      {activeTab === "universidade" && <UniversidadeTab />}
      {activeTab === "financas" && <FinancasTab />}
      {activeTab === "tempo" && <TempoTab />}
    </div>
  );
}
