"use client";

import React from "react";

export type PixelIconName =
  | "coffee"
  | "callingCard"
  | "deadline"
  | "hideout"
  | "settings"
  | "panel"
  | "tasks"
  | "calendar"
  | "career"
  | "followup"
  | "reports"
  | "personal"
  | "university"
  | "finance"
  | "time"
  | "ai"
  | "create"
  | "projects"
  | "studio"
  | "script"
  | "thumb"
  | "backup"
  | "hub";

interface PixelIconProps {
  name: PixelIconName;
  size?: number;
  className?: string;
}

/**
 * Crisp 16x16 pixel-art SVG icon set crafted specifically for Coffee LeBlanc Web (MIT).
 */
export function PixelIcon({ name, size = 24, className }: PixelIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      shapeRendering="crispEdges"
      className={className}
      aria-hidden="true"
    >
      {name === "coffee" && (
        <>
          <rect x="5" y="1" width="1" height="2" fill="currentColor" opacity="0.65" />
          <rect x="8" y="1" width="1" height="3" fill="currentColor" opacity="0.8" />
          <rect x="11" y="2" width="1" height="2" fill="currentColor" opacity="0.65" />
          <rect x="3" y="5" width="9" height="7" fill="currentColor" />
          <rect x="4" y="6" width="7" height="2" fill="var(--t-bg)" opacity="0.35" />
          <rect x="12" y="6" width="2" height="1" fill="currentColor" />
          <rect x="13" y="7" width="1" height="2" fill="currentColor" />
          <rect x="12" y="9" width="2" height="1" fill="currentColor" />
          <rect x="2" y="13" width="12" height="2" fill="currentColor" />
        </>
      )}
      {name === "callingCard" && (
        <>
          <rect x="2" y="2" width="12" height="12" fill="currentColor" />
          <rect x="3" y="3" width="10" height="10" fill="var(--t-s1)" />
          <rect x="7" y="4" width="2" height="2" fill="currentColor" />
          <rect x="5" y="6" width="6" height="4" fill="currentColor" />
          <rect x="7" y="10" width="2" height="2" fill="currentColor" />
          <rect x="6" y="7" width="1" height="2" fill="var(--t-s1)" />
          <rect x="9" y="7" width="1" height="2" fill="var(--t-s1)" />
        </>
      )}
      {name === "deadline" && (
        <>
          <rect x="3" y="1" width="10" height="2" fill="currentColor" />
          <rect x="3" y="13" width="10" height="2" fill="currentColor" />
          <rect x="4" y="3" width="8" height="2" fill="currentColor" opacity="0.85" />
          <rect x="5" y="5" width="6" height="2" fill="currentColor" opacity="0.7" />
          <rect x="7" y="7" width="2" height="2" fill="currentColor" />
          <rect x="5" y="9" width="6" height="2" fill="currentColor" opacity="0.5" />
          <rect x="4" y="11" width="8" height="2" fill="currentColor" />
        </>
      )}
      {name === "hideout" && (
        <>
          <rect x="2" y="3" width="12" height="3" fill="currentColor" />
          <rect x="4" y="3" width="2" height="3" fill="var(--t-s1)" />
          <rect x="8" y="3" width="2" height="3" fill="var(--t-s1)" />
          <rect x="2" y="6" width="12" height="8" fill="currentColor" />
          <rect x="4" y="8" width="8" height="4" fill="var(--t-s1)" />
          <rect x="7" y="9" width="2" height="2" fill="currentColor" />
          <rect x="9" y="9.5" width="1" height="1" fill="currentColor" />
        </>
      )}
      {name === "settings" && (
        <>
          <rect x="7" y="1" width="2" height="2" fill="currentColor" />
          <rect x="7" y="13" width="2" height="2" fill="currentColor" />
          <rect x="1" y="7" width="2" height="2" fill="currentColor" />
          <rect x="13" y="7" width="2" height="2" fill="currentColor" />
          <rect x="3" y="3" width="2" height="2" fill="currentColor" />
          <rect x="11" y="3" width="2" height="2" fill="currentColor" />
          <rect x="3" y="11" width="2" height="2" fill="currentColor" />
          <rect x="11" y="11" width="2" height="2" fill="currentColor" />
          <rect x="4" y="4" width="8" height="8" fill="currentColor" />
          <rect x="6" y="6" width="4" height="4" fill="var(--t-s1)" />
        </>
      )}
      {name === "panel" && (
        <>
          <rect x="2" y="2" width="5" height="5" fill="currentColor" />
          <rect x="9" y="2" width="5" height="3" fill="currentColor" opacity="0.7" />
          <rect x="9" y="7" width="5" height="7" fill="currentColor" />
          <rect x="2" y="9" width="5" height="5" fill="currentColor" opacity="0.7" />
        </>
      )}
      {name === "tasks" && (
        <>
          <rect x="2" y="2" width="12" height="12" fill="currentColor" />
          <rect x="3" y="3" width="10" height="10" fill="var(--t-s1)" />
          <rect x="4" y="5" width="2" height="2" fill="currentColor" />
          <rect x="7" y="5" width="5" height="2" fill="currentColor" />
          <rect x="4" y="9" width="2" height="2" fill="currentColor" />
          <rect x="7" y="9" width="5" height="2" fill="currentColor" opacity="0.7" />
        </>
      )}
      {name === "calendar" && (
        <>
          <rect x="4" y="1" width="2" height="2" fill="currentColor" />
          <rect x="10" y="1" width="2" height="2" fill="currentColor" />
          <rect x="2" y="3" width="12" height="11" fill="currentColor" />
          <rect x="3" y="6" width="10" height="7" fill="var(--t-s1)" />
          <rect x="4" y="7" width="2" height="2" fill="currentColor" />
          <rect x="7" y="7" width="2" height="2" fill="currentColor" opacity="0.7" />
          <rect x="10" y="7" width="2" height="2" fill="currentColor" opacity="0.7" />
          <rect x="4" y="10" width="2" height="2" fill="currentColor" opacity="0.7" />
          <rect x="7" y="10" width="2" height="2" fill="currentColor" />
        </>
      )}
      {name === "career" && (
        <>
          <rect x="5" y="2" width="6" height="2" fill="currentColor" />
          <rect x="6" y="3" width="4" height="1" fill="var(--t-s1)" />
          <rect x="2" y="4" width="12" height="10" fill="currentColor" />
          <rect x="2" y="8" width="12" height="1" fill="var(--t-s1)" />
          <rect x="7" y="7" width="2" height="3" fill="var(--t-s1)" />
        </>
      )}
      {name === "followup" && (
        <>
          <rect x="1" y="3" width="14" height="10" fill="currentColor" />
          <rect x="2" y="4" width="12" height="8" fill="var(--t-s1)" />
          <rect x="2" y="4" width="2" height="2" fill="currentColor" />
          <rect x="4" y="6" width="2" height="2" fill="currentColor" />
          <rect x="6" y="8" width="4" height="2" fill="currentColor" />
          <rect x="10" y="6" width="2" height="2" fill="currentColor" />
          <rect x="12" y="4" width="2" height="2" fill="currentColor" />
        </>
      )}
      {name === "reports" && (
        <>
          <rect x="2" y="13" width="12" height="2" fill="currentColor" />
          <rect x="3" y="9" width="2" height="4" fill="currentColor" opacity="0.7" />
          <rect x="7" y="6" width="2" height="7" fill="currentColor" />
          <rect x="11" y="3" width="2" height="10" fill="currentColor" />
        </>
      )}
      {name === "personal" && (
        <>
          <rect x="3" y="3" width="4" height="3" fill="currentColor" />
          <rect x="9" y="3" width="4" height="3" fill="currentColor" />
          <rect x="2" y="5" width="12" height="4" fill="currentColor" />
          <rect x="4" y="9" width="8" height="2" fill="currentColor" />
          <rect x="6" y="11" width="4" height="2" fill="currentColor" />
          <rect x="7" y="13" width="2" height="1" fill="currentColor" />
        </>
      )}
      {name === "university" && (
        <>
          <rect x="6" y="2" width="4" height="2" fill="currentColor" />
          <rect x="3" y="4" width="10" height="2" fill="currentColor" />
          <rect x="1" y="6" width="14" height="2" fill="currentColor" />
          <rect x="4" y="8" width="8" height="4" fill="currentColor" opacity="0.85" />
          <rect x="13" y="8" width="1" height="5" fill="currentColor" />
          <rect x="12" y="12" width="3" height="2" fill="currentColor" />
        </>
      )}
      {name === "finance" && (
        <>
          <rect x="4" y="2" width="8" height="12" fill="currentColor" />
          <rect x="2" y="4" width="12" height="8" fill="currentColor" />
          <rect x="5" y="4" width="6" height="8" fill="var(--t-s1)" />
          <rect x="7" y="3" width="2" height="10" fill="currentColor" />
          <rect x="6" y="5" width="4" height="2" fill="currentColor" />
          <rect x="6" y="9" width="4" height="2" fill="currentColor" />
        </>
      )}
      {name === "time" && (
        <>
          <rect x="6" y="1" width="4" height="2" fill="currentColor" />
          <rect x="4" y="3" width="8" height="11" fill="currentColor" />
          <rect x="2" y="5" width="12" height="7" fill="currentColor" />
          <rect x="4" y="5" width="8" height="7" fill="var(--t-s1)" />
          <rect x="7" y="6" width="2" height="3" fill="currentColor" />
          <rect x="7" y="8" width="4" height="2" fill="currentColor" />
        </>
      )}
      {name === "ai" && (
        <>
          <rect x="7" y="1" width="2" height="4" fill="currentColor" />
          <rect x="7" y="11" width="2" height="4" fill="currentColor" />
          <rect x="1" y="7" width="4" height="2" fill="currentColor" />
          <rect x="11" y="7" width="4" height="2" fill="currentColor" />
          <rect x="5" y="5" width="6" height="6" fill="currentColor" />
          <rect x="7" y="7" width="2" height="2" fill="var(--t-s1)" />
        </>
      )}
      {name === "create" && (
        <>
          <rect x="2" y="2" width="12" height="12" fill="currentColor" />
          <rect x="3" y="3" width="10" height="10" fill="var(--t-s1)" />
          <rect x="7" y="4" width="2" height="8" fill="currentColor" />
          <rect x="4" y="7" width="8" height="2" fill="currentColor" />
        </>
      )}
      {name === "projects" && (
        <>
          <rect x="2" y="3" width="5" height="2" fill="currentColor" />
          <rect x="2" y="5" width="12" height="9" fill="currentColor" />
          <rect x="3" y="7" width="10" height="6" fill="var(--t-s1)" opacity="0.35" />
        </>
      )}
      {name === "studio" && (
        <>
          <rect x="1" y="4" width="10" height="8" fill="currentColor" />
          <rect x="11" y="6" width="2" height="4" fill="currentColor" />
          <rect x="13" y="5" width="2" height="6" fill="currentColor" />
          <rect x="3" y="6" width="4" height="4" fill="var(--t-s1)" />
        </>
      )}
      {name === "script" && (
        <>
          <rect x="3" y="2" width="10" height="12" fill="currentColor" />
          <rect x="4" y="3" width="8" height="10" fill="var(--t-s1)" />
          <rect x="5" y="5" width="6" height="1" fill="currentColor" />
          <rect x="5" y="7" width="6" height="1" fill="currentColor" />
          <rect x="5" y="9" width="4" height="1" fill="currentColor" />
        </>
      )}
      {name === "thumb" && (
        <>
          <rect x="2" y="3" width="12" height="10" fill="currentColor" />
          <rect x="3" y="4" width="10" height="8" fill="var(--t-s1)" />
          <rect x="5" y="5" width="2" height="2" fill="currentColor" />
          <rect x="4" y="9" width="3" height="2" fill="currentColor" />
          <rect x="7" y="8" width="5" height="3" fill="currentColor" />
        </>
      )}
      {name === "backup" && (
        <>
          <rect x="2" y="2" width="12" height="12" fill="currentColor" />
          <rect x="4" y="2" width="7" height="4" fill="var(--t-s1)" />
          <rect x="8" y="3" width="2" height="2" fill="currentColor" />
          <rect x="4" y="8" width="8" height="5" fill="var(--t-s1)" />
          <rect x="5" y="10" width="6" height="1" fill="currentColor" />
        </>
      )}
      {name === "hub" && (
        <>
          <rect x="6" y="6" width="4" height="4" fill="currentColor" />
          <rect x="2" y="2" width="3" height="3" fill="currentColor" />
          <rect x="11" y="2" width="3" height="3" fill="currentColor" />
          <rect x="2" y="11" width="3" height="3" fill="currentColor" />
          <rect x="11" y="11" width="3" height="3" fill="currentColor" />
          <rect x="4" y="4" width="2" height="2" fill="currentColor" opacity="0.6" />
          <rect x="10" y="4" width="2" height="2" fill="currentColor" opacity="0.6" />
          <rect x="4" y="10" width="2" height="2" fill="currentColor" opacity="0.6" />
          <rect x="10" y="10" width="2" height="2" fill="currentColor" opacity="0.6" />
        </>
      )}
    </svg>
  );
}
