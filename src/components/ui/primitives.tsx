"use client";

import React from "react";
import { cn } from "@/lib/utils";
import { PixelIcon, type PixelIconName } from "./pixel-icons";

export function PageHeader({
  title,
  subtitle,
  icon,
  actions,
}: {
  title: string;
  subtitle?: string;
  icon?: PixelIconName;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4 mb-5">
      <div>
        <h1 className="cl-section-title text-2xl sm:text-3xl flex items-center gap-2.5">
          {icon && (
            <span className="inline-flex items-center justify-center p-1.5 bg-[var(--t-s2)] border-2 border-[var(--t-line)] text-[var(--t-acc)]">
              <PixelIcon name={icon} size={22} />
            </span>
          )}
          <span>{title}</span>
        </h1>
        {subtitle && (
          <p className="text-sm text-[var(--t-mute)] mt-2 max-w-2xl">{subtitle}</p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function KpiCard({
  label,
  value,
  hint,
  icon,
  tone = "default",
  progress,
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon?: PixelIconName;
  tone?: "default" | "accent" | "warn" | "bad";
  progress?: number;
}) {
  const borderClass =
    tone === "bad"
      ? "border-[var(--t-bad)]"
      : tone === "warn"
      ? "border-[var(--t-warn)]"
      : tone === "accent"
      ? "border-[var(--t-acc)]"
      : "border-[var(--t-line)]";

  const valueColor =
    tone === "bad"
      ? "text-[var(--t-bad)]"
      : tone === "warn"
      ? "text-[var(--t-warn)]"
      : "text-[var(--t-acc)]";

  return (
    <div className={cn("cl-card p-4 flex flex-col gap-2", borderClass)}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs font-bold uppercase tracking-wider text-[var(--t-mute)]">
            {label}
          </div>
          <div className={cn("font-pixel text-2xl sm:text-3xl font-bold mt-1 truncate", valueColor)}>
            {value}
          </div>
          {hint && <div className="text-xs text-[var(--t-mute)] mt-0.5">{hint}</div>}
        </div>
        {icon && (
          <div className="p-2 bg-[var(--t-s2)] border border-[var(--t-line)] text-[var(--t-acc)] shrink-0">
            <PixelIcon name={icon} size={22} />
          </div>
        )}
      </div>
      {typeof progress === "number" && (
        <div className="cl-progress-track mt-1">
          <div
            className="cl-progress-fill"
            style={{ width: `${Math.max(0, Math.min(100, progress))}%` }}
          />
        </div>
      )}
    </div>
  );
}

export function Badge({
  children,
  tone = "neutral",
  className,
}: {
  children: React.ReactNode;
  tone?: "neutral" | "accent" | "warn" | "bad";
  className?: string;
}) {
  const styles =
    tone === "accent"
      ? "border-[var(--t-acc)] text-[var(--t-acc)] bg-[var(--t-s2)]"
      : tone === "warn"
      ? "border-[var(--t-warn)] text-[var(--t-warn)] bg-[var(--t-s2)]"
      : tone === "bad"
      ? "border-[var(--t-bad)] text-[var(--t-bad)] bg-[var(--t-s2)]"
      : "border-[var(--t-line)] text-[var(--t-mute)] bg-[var(--t-s2)]";

  return (
    <span
      className={cn(
        "inline-flex items-center px-2 py-0.5 text-[11px] font-pixel font-semibold border rounded-[2px]",
        styles,
        className
      )}
    >
      {children}
    </span>
  );
}

export function SubTabBar<T extends string>({
  tabs,
  active,
  onChange,
}: {
  tabs: { id: T; label: string; badge?: number; icon?: PixelIconName }[];
  active: T;
  onChange: (id: T) => void;
}) {
  return (
    <div
      role="tablist"
      className="flex flex-wrap gap-1.5 mb-5 p-1.5 bg-[var(--t-s1)] border-2 border-[var(--t-line)] rounded-[4px]"
    >
      {tabs.map((tab) => {
        const isActive = tab.id === active;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(tab.id)}
            className={cn(
              "inline-flex items-center gap-2 px-3 py-1.5 text-sm font-pixel rounded-[3px] border-2 cursor-pointer transition-colors",
              isActive
                ? "bg-[var(--t-acc)] text-[var(--t-acc-ink)] border-[var(--t-acc)] font-bold"
                : "bg-transparent text-[var(--t-mute)] border-transparent hover:bg-[var(--t-s2)] hover:text-[var(--t-ink)]"
            )}
          >
            {tab.icon && <PixelIcon name={tab.icon} size={16} />}
            <span>{tab.label}</span>
            {typeof tab.badge === "number" && tab.badge > 0 && (
              <span
                className={cn(
                  "px-1.5 py-0.2 text-[11px] rounded-[2px]",
                  isActive
                    ? "bg-[var(--t-acc-ink)] text-[var(--t-acc)]"
                    : "bg-[var(--t-s3)] text-[var(--t-ink)]"
                )}
              >
                {tab.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function EmptyBox({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="border-2 border-dashed border-[var(--t-line)] bg-[var(--t-s1)] rounded-[4px] p-8 text-center">
      <h3 className="font-pixel text-lg text-[var(--t-ink)]">{title}</h3>
      <p className="text-sm text-[var(--t-mute)] mt-1 max-w-md mx-auto">{description}</p>
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}
