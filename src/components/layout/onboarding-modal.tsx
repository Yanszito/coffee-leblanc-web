"use client";

import React, { useState } from "react";
import { Sparkles, UserPlus } from "lucide-react";
import { useCoffee } from "@/store/coffee-provider";
import { PixelIcon } from "@/components/ui/pixel-icons";

export function OnboardingModal() {
  const { state, hydrated, completeOnboarding } = useCoffee();
  const [nome, setNome] = useState("");

  if (!hydrated || state.onboardingDone) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Bem-vindo ao Coffee LeBlanc"
      className="fixed inset-0 z-50 bg-black/80 grid place-items-center p-4"
    >
      <div className="cl-card p-6 w-full max-w-md border-[var(--t-acc)] flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-[var(--t-s2)] border-2 border-[var(--t-acc)] text-[var(--t-acc)]">
            <PixelIcon name="coffee" size={28} />
          </div>
          <div>
            <h2 className="font-pixel text-2xl text-[var(--t-ink)]">Coffee LeBlanc</h2>
            <p className="text-xs text-[var(--t-mute)]">Open-Source · Local-First (IndexedDB)</p>
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-[var(--t-mute)] mb-1">
            Como você quer ser chamado?
          </label>
          <input
            className="cl-input"
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            placeholder="Seu nome ou apelido"
            autoFocus
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => completeOnboarding("empty", nome)}
            className="cl-btn cl-btn-primary py-2.5"
          >
            <UserPlus size={15} />
            <span>Começar limpo</span>
          </button>
          <button
            type="button"
            onClick={() => completeOnboarding("demo", nome)}
            className="cl-btn py-2.5"
          >
            <Sparkles size={15} />
            <span>Usar exemplos</span>
          </button>
        </div>

        <p className="text-[11px] text-[var(--t-mute)] text-center">
          Seus dados ficam apenas neste navegador. Sync na nuvem e IA (BYOK) são opcionais em Ajustes.
        </p>
      </div>
    </div>
  );
}
