"use client";

import React, { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useCoffee } from "@/store/coffee-provider";
import { PageHeader, SubTabBar } from "@/components/ui/primitives";
import { PainelCentralTab } from "./painel-central-tab";
import { TarefasAgendaTab } from "./tarefas-agenda-tab";
import { CarreiraTab } from "./carreira-tab";
import { FollowupTab } from "./followup-tab";
import { RelatoriosTab } from "./relatorios-tab";

type CallingCardTab = "painel" | "tarefas" | "carreira" | "followup" | "relatorios";

export function CallingCardClient() {
  const searchParams = useSearchParams();
  const { state } = useCoffee();
  const initialTab = (searchParams.get("tab") as CallingCardTab) || "painel";
  const [activeTab, setActiveTab] = useState<CallingCardTab>(
    ["painel", "tarefas", "carreira", "followup", "relatorios"].includes(initialTab)
      ? initialTab
      : "painel"
  );

  useEffect(() => {
    const q = searchParams.get("tab") as CallingCardTab | null;
    if (q && ["painel", "tarefas", "carreira", "followup", "relatorios"].includes(q)) {
      setActiveTab(q);
    }
  }, [searchParams]);

  const openTasksCount = state.tarefas.filter((t) => t.status !== "Concluída").length;
  const activeAppsCount = state.candidaturas.filter((c) => c.etapa !== "Encerrada").length;

  return (
    <div>
      <PageHeader title="Calling Card" icon="callingCard" />

      <SubTabBar<CallingCardTab>
        active={activeTab}
        onChange={setActiveTab}
        tabs={[
          { id: "painel", label: "Painel", icon: "panel" },
          { id: "tarefas", label: "Tarefas & Agenda", icon: "tasks", badge: openTasksCount },
          { id: "carreira", label: "Carreira", icon: "career", badge: activeAppsCount },
          {
            id: "followup",
            label: "Follow-up",
            icon: "followup",
            badge: state.followups.filter((f) => f.status === "agendada").length,
          },
          { id: "relatorios", label: "Relatórios", icon: "reports" },
        ]}
      />

      {activeTab === "painel" && (
        <PainelCentralTab onJumpTab={(tab) => setActiveTab(tab)} />
      )}
      {activeTab === "tarefas" && <TarefasAgendaTab />}
      {activeTab === "carreira" && <CarreiraTab />}
      {activeTab === "followup" && <FollowupTab />}
      {activeTab === "relatorios" && <RelatoriosTab />}
    </div>
  );
}
