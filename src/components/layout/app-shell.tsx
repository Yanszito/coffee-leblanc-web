"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, ChevronLeft, ChevronRight, X } from "lucide-react";
import { useCoffee } from "@/store/coffee-provider";
import { PixelIcon, type PixelIconName } from "@/components/ui/pixel-icons";
import { OnboardingModal } from "@/components/layout/onboarding-modal";
import { cn } from "@/lib/utils";

interface NavSubItem {
  href: string;
  label: string;
  icon: PixelIconName;
}

interface NavGroup {
  id: "cc" | "dl" | "hd";
  label: string;
  href: string;
  icon: PixelIconName;
  children: NavSubItem[];
}

const GROUPS: NavGroup[] = [
  {
    id: "cc",
    label: "Calling Card",
    href: "/calling-card",
    icon: "callingCard",
    children: [
      { href: "/calling-card", label: "Painel", icon: "panel" },
      { href: "/calling-card?tab=tarefas", label: "Tarefas", icon: "tasks" },
      { href: "/calling-card?tab=carreira", label: "Carreira", icon: "career" },
      { href: "/calling-card?tab=followup", label: "Follow-up", icon: "followup" },
    ],
  },
  {
    id: "dl",
    label: "Deadline",
    href: "/deadline",
    icon: "deadline",
    children: [
      { href: "/deadline", label: "Resumo", icon: "panel" },
      { href: "/deadline?tab=vida", label: "Vida Pessoal", icon: "personal" },
      { href: "/deadline?tab=universidade", label: "Universidade", icon: "university" },
      { href: "/deadline?tab=financas", label: "Finanças", icon: "finance" },
      { href: "/deadline?tab=tempo", label: "Tempo", icon: "time" },
    ],
  },
  {
    id: "hd",
    label: "Hideout",
    href: "/hideout",
    icon: "hideout",
    children: [
      { href: "/hideout", label: "Estúdio", icon: "studio" },
      { href: "/hideout?tab=criar", label: "Criação", icon: "create" },
      { href: "/hideout?tab=projetos", label: "Projetos", icon: "projects" },
      { href: "/hideout?tab=painel", label: "Painel", icon: "reports" },
    ],
  },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { state, toasts, dismissToast } = useCoffee();
  const [sidebarHidden, setSidebarHidden] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    cc: pathname.startsWith("/calling-card"),
    dl: pathname.startsWith("/deadline"),
    hd: pathname.startsWith("/hideout"),
  });

  const isHome = pathname === "/";

  const toggleGroup = (id: string) => {
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const initials = (state.profile.nome || "CL")
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="min-h-dvh flex flex-col md:flex-row bg-[var(--t-bg)] text-[var(--t-ink)]">
      {/* Desktop Slim Pixel-Art Sidebar */}
      {!sidebarHidden && (
        <aside
          aria-label="Menu lateral Coffee LeBlanc"
          className="hidden md:flex flex-col items-center w-[104px] shrink-0 sticky top-0 h-dvh bg-[var(--t-s1)] border-r-2 border-[var(--t-line)] py-3 px-2 z-30 select-none"
        >
          <Link
            href="/"
            className="font-pixel text-xl font-bold tracking-widest text-[var(--t-acc)] pb-2.5 mb-2 w-full text-center border-b-2 border-dashed border-[var(--t-line)]"
            title="Coffee LeBlanc — Início"
          >
            CL
          </Link>

          <nav className="flex-1 w-full overflow-y-auto flex flex-col gap-1.5 pr-0.5">
            <Link
              href="/"
              className={cn(
                "flex flex-col items-center gap-1 py-2 px-1 rounded-[3px] border-2 text-center font-pixel text-[11px] leading-tight transition-colors",
                isHome
                  ? "bg-[var(--t-s3)] text-[var(--t-acc)] border-[var(--t-acc)]"
                  : "border-transparent text-[var(--t-mute)] hover:bg-[var(--t-s2)] hover:text-[var(--t-ink)]"
              )}
            >
              <PixelIcon name="coffee" size={26} />
              <span>LeBlanc</span>
            </Link>

            {GROUPS.map((group) => {
              const activeGroup = pathname.startsWith(group.href);
              const isOpen = openGroups[group.id] || activeGroup;
              return (
                <div key={group.id} className="flex flex-col gap-1">
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.id)}
                    aria-expanded={isOpen}
                    className={cn(
                      "relative flex flex-col items-center gap-1 py-2 px-1 rounded-[3px] border-2 text-center font-pixel text-[11px] leading-tight cursor-pointer transition-colors",
                      activeGroup
                        ? "bg-[var(--t-s3)] text-[var(--t-acc)] border-[var(--t-acc)]"
                        : "border-transparent text-[var(--t-mute)] hover:bg-[var(--t-s2)] hover:text-[var(--t-ink)]"
                    )}
                  >
                    <PixelIcon name={group.icon} size={26} />
                    <span>{group.label}</span>
                    <ChevronDown
                      size={11}
                      className={cn(
                        "absolute top-1.5 right-1 opacity-70 transition-transform",
                        isOpen && "rotate-180"
                      )}
                    />
                  </button>

                  {isOpen && (
                    <div className="ml-2 pl-1.5 border-l-2 border-dashed border-[var(--t-line)] flex flex-col gap-1">
                      {group.children.map((sub) => (
                        <Link
                          key={sub.href}
                          href={sub.href}
                          className="flex flex-col items-center gap-0.5 py-1.5 px-1 rounded-[3px] border border-transparent text-[10px] font-pixel text-[var(--t-mute)] hover:bg-[var(--t-s2)] hover:text-[var(--t-ink)] hover:border-[var(--t-line)] text-center leading-tight"
                        >
                          <PixelIcon name={sub.icon} size={18} />
                          <span>{sub.label}</span>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}

            <Link
              href="/settings"
              className={cn(
                "flex flex-col items-center gap-1 py-2 px-1 rounded-[3px] border-2 text-center font-pixel text-[11px] leading-tight transition-colors",
                pathname === "/settings"
                  ? "bg-[var(--t-s3)] text-[var(--t-acc)] border-[var(--t-acc)]"
                  : "border-transparent text-[var(--t-mute)] hover:bg-[var(--t-s2)] hover:text-[var(--t-ink)]"
              )}
            >
              <PixelIcon name="settings" size={26} />
              <span>Ajustes</span>
            </Link>
          </nav>

          <Link
            href="/settings"
            title={`Perfil: ${state.profile.nome}`}
            className="mt-2 pt-2.5 border-t-2 border-dashed border-[var(--t-line)] w-full flex flex-col items-center gap-1 group"
          >
            <span className="w-10 h-10 rounded-full border-2 border-[var(--t-acc)] bg-[var(--t-s2)] overflow-hidden grid place-items-center font-pixel text-sm text-[var(--t-acc)] font-bold">
              {state.profile.avatarDataUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={state.profile.avatarDataUrl}
                  alt={state.profile.nome}
                  className="w-full h-full object-cover"
                />
              ) : (
                initials
              )}
            </span>
            <span className="font-pixel text-[10px] text-[var(--t-mute)] group-hover:text-[var(--t-ink)] truncate max-w-full px-1">
              {state.profile.nome.split(" ")[0]}
            </span>
          </Link>
        </aside>
      )}

      {/* Home Sidebar Toggle Button */}
      {isHome && (
        <div
          className={cn(
            "hidden md:flex fixed top-4 z-40 items-center gap-2 transition-all",
            sidebarHidden ? "left-4" : "left-[120px]"
          )}
        >
          <button
            type="button"
            onClick={() => setSidebarHidden((v) => !v)}
            className="cl-btn !py-1.5 !px-2.5 text-xs bg-[var(--t-s1)]/90"
            title={sidebarHidden ? "Mostrar barra lateral" : "Ocultar barra lateral"}
          >
            {sidebarHidden ? <ChevronRight size={15} /> : <ChevronLeft size={15} />}
            <span>{sidebarHidden ? "Menu" : "Modo Café"}</span>
          </button>
        </div>
      )}

      {/* Main Content */}
      <main
        className={cn(
          "flex-1 min-w-0 pb-20 md:pb-0",
          isHome ? "p-0" : "p-4 sm:p-6 max-w-[1320px] w-full mx-auto"
        )}
      >
        {children}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Menu inferior"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[var(--t-s1)] border-t-2 border-[var(--t-line)] grid grid-cols-5 p-1.5 gap-1"
      >
        {[
          { href: "/", label: "LeBlanc", icon: "coffee" as PixelIconName, match: pathname === "/" },
          {
            href: "/calling-card",
            label: "Calling",
            icon: "callingCard" as PixelIconName,
            match: pathname.startsWith("/calling-card"),
          },
          {
            href: "/deadline",
            label: "Deadline",
            icon: "deadline" as PixelIconName,
            match: pathname.startsWith("/deadline"),
          },
          {
            href: "/hideout",
            label: "Hideout",
            icon: "hideout" as PixelIconName,
            match: pathname.startsWith("/hideout"),
          },
          {
            href: "/settings",
            label: "Ajustes",
            icon: "settings" as PixelIconName,
            match: pathname.startsWith("/settings"),
          },
        ].map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-[3px] border-2 font-pixel text-[10px]",
              item.match
                ? "bg-[var(--t-s3)] text-[var(--t-acc)] border-[var(--t-acc)]"
                : "border-transparent text-[var(--t-mute)]"
            )}
          >
            <PixelIcon name={item.icon} size={20} />
            <span>{item.label}</span>
          </Link>
        ))}
      </nav>

      <OnboardingModal />
      {/* Toast Stack */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed top-4 right-4 z-50 flex flex-col gap-2 w-[min(360px,92vw)]"
        >
          {toasts.map((t) => (
            <div
              key={t.id}
              className={cn(
                "bg-[var(--t-s1)] border-2 rounded-[4px] p-3 flex items-start justify-between gap-2",
                t.tone === "bad"
                  ? "border-[var(--t-bad)]"
                  : t.tone === "warn"
                  ? "border-[var(--t-warn)]"
                  : "border-[var(--t-acc)]"
              )}
            >
              <div className="min-w-0">
                <div className="font-pixel text-sm font-bold text-[var(--t-ink)]">
                  {t.title}
                </div>
                {t.detail && (
                  <div className="text-xs text-[var(--t-mute)] mt-0.5">{t.detail}</div>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                className="text-[var(--t-mute)] hover:text-[var(--t-ink)] p-0.5 cursor-pointer"
                aria-label="Fechar aviso"
              >
                <X size={15} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
