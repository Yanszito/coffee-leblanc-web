"use client";

import React, { useEffect, useRef } from "react";
import { useCoffee } from "@/store/coffee-provider";

const ACCENT_HEX: Record<string, string> = {
  floresta: "#7be0b5",
  noite: "#8ab4ff",
  aurora: "#6fdcdc",
  outono: "#e6b85c",
  poente: "#f08fa0",
  grafite: "#d5dae1",
};

/**
 * Custom MIT-licensed procedural pixel-art animated café scene (320x180 upscaled cleanly).
 * Renders a rainy nocturnal café window, glowing LEBLANC sign, counter, lamp, and steaming coffee cup.
 */
export function LeblancCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { state } = useCoffee();
  const animEnabled = state.appearance.animacoes;
  const accent =
    state.appearance.customAccent ||
    ACCENT_HEX[state.appearance.paleta] ||
    "#7be0b5";

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = 320;
    const H = 180;
    canvas.width = W;
    canvas.height = H;
    ctx.imageSmoothingEnabled = false;

    const drops = Array.from({ length: 65 }, (_, i) => ({
      x: (i * 23) % W,
      y: (i * 37) % 108,
      speed: 1.2 + (i % 4) * 0.45,
      len: 4 + (i % 3) * 2,
    }));

    const steamParticles = Array.from({ length: 8 }, (_, i) => ({
      phase: i * 0.78,
    }));

    let frame = 0;
    let rafId = 0;

    const draw = () => {
      frame += 1;
      // 1. Night sky outside window
      ctx.fillStyle = "#090a0d";
      ctx.fillRect(0, 0, W, H);

      // Distant city silhouette through wide cafe window (right side focal area)
      ctx.fillStyle = "#101217";
      ctx.fillRect(110, 12, 198, 96);

      const buildings = [
        [118, 42, 22, 66],
        [144, 28, 28, 80],
        [176, 48, 20, 60],
        [200, 22, 32, 86],
        [236, 38, 24, 70],
        [264, 30, 34, 78],
      ];
      for (const [bx, by, bw, bh] of buildings) {
        ctx.fillStyle = "#15181e";
        ctx.fillRect(bx, by, bw, bh);
        // Tiny lit windows
        for (let wy = by + 6; wy < by + bh - 8; wy += 8) {
          for (let wx = bx + 4; wx < bx + bw - 5; wx += 6) {
            const lit = ((wx * 13 + wy * 7) % 5) === 0;
            if (lit) {
              ctx.fillStyle = (wx + wy) % 3 === 0 ? accent : "#3b424c";
              ctx.globalAlpha = (wx + wy) % 3 === 0 ? 0.55 : 0.45;
              ctx.fillRect(wx, wy, 3, 4);
              ctx.globalAlpha = 1;
            }
          }
        }
      }

      // Rain outside window
      ctx.fillStyle = "#6c7684";
      for (const d of drops) {
        if (d.x >= 112 && d.x <= 306) {
          ctx.globalAlpha = 0.35;
          ctx.fillRect(Math.floor(d.x), Math.floor(d.y), 1, d.len);
          ctx.globalAlpha = 1;
        }
        if (animEnabled) {
          d.y += d.speed;
          d.x -= 0.25;
          if (d.y > 108) {
            d.y = 12;
            d.x = 112 + Math.random() * 194;
          }
        }
      }

      // Window frame & mullions
      ctx.fillStyle = "#191c21";
      ctx.fillRect(0, 0, 112, H); // Left interior wall
      ctx.fillRect(108, 0, W - 108, 14); // Top wall
      ctx.fillRect(306, 0, 14, H); // Right wall
      ctx.fillRect(108, 108, W - 108, 72); // Below window

      ctx.fillStyle = "#262b33";
      ctx.fillRect(110, 12, 198, 3);
      ctx.fillRect(110, 106, 198, 4);
      ctx.fillRect(175, 12, 3, 96);
      ctx.fillRect(242, 12, 3, 96);

      // Subtle glowing LEBLANC neon sign in top-right window
      const flicker = animEnabled && frame % 180 > 174 ? 0.45 : 0.9;
      ctx.fillStyle = "#121418";
      ctx.fillRect(248, 20, 52, 15);
      ctx.strokeStyle = accent;
      ctx.globalAlpha = flicker;
      ctx.lineWidth = 1;
      ctx.strokeRect(248.5, 20.5, 51, 14);
      ctx.fillStyle = accent;
      ctx.font = "bold 8px monospace";
      ctx.fillText("LEBLANC", 255, 30);
      ctx.globalAlpha = 1;

      // Left café shelves (coffee tins & books)
      ctx.fillStyle = "#23272e";
      ctx.fillRect(16, 42, 80, 4);
      ctx.fillRect(16, 74, 80, 4);
      const jars = [22, 34, 46, 58, 74];
      jars.forEach((jx, idx) => {
        ctx.fillStyle = idx % 2 === 0 ? "#2d323b" : "#373d47";
        ctx.fillRect(jx, 29, 8, 13);
        ctx.fillStyle = idx === 2 ? accent : "#5c6470";
        ctx.fillRect(jx + 1, 33, 6, 4);
      });
      // Books on second shelf
      const bookColors = ["#2e333c", "#3a404b", accent, "#282c34", "#454c59"];
      for (let i = 0; i < 8; i++) {
        ctx.fillStyle = bookColors[i % bookColors.length];
        ctx.globalAlpha = bookColors[i % bookColors.length] === accent ? 0.65 : 1;
        ctx.fillRect(22 + i * 8, 56 + (i % 2) * 3, 6, 18 - (i % 2) * 3);
        ctx.globalAlpha = 1;
      }

      // Hanging café lamp
      ctx.fillStyle = "#2f343b";
      ctx.fillRect(208, 0, 2, 26);
      ctx.fillStyle = "#3a404a";
      ctx.fillRect(198, 26, 22, 5);
      ctx.fillStyle = accent;
      ctx.globalAlpha = 0.85;
      ctx.fillRect(202, 31, 14, 3);
      // Soft flat light cone
      ctx.globalAlpha = 0.06;
      ctx.beginPath();
      ctx.moveTo(200, 34);
      ctx.lineTo(218, 34);
      ctx.lineTo(246, 128);
      ctx.lineTo(172, 128);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;

      // Wooden café counter
      ctx.fillStyle = "#1f2329";
      ctx.fillRect(0, 124, W, 8);
      ctx.fillStyle = "#2b3038";
      ctx.fillRect(0, 124, W, 2);
      ctx.fillStyle = "#14161a";
      ctx.fillRect(0, 132, W, 48);
      // Counter vertical planks
      ctx.fillStyle = "#1b1e24";
      for (let x = 16; x < W; x += 24) {
        ctx.fillRect(x, 134, 2, 46);
      }

      // Pixel Coffee Cup on counter (right-center)
      const cx = 200;
      const cy = 112;
      // Saucer
      ctx.fillStyle = "#8a93a0";
      ctx.fillRect(cx - 2, cy + 11, 20, 2);
      // Cup body
      ctx.fillStyle = "#d8dde4";
      ctx.fillRect(cx, cy + 2, 14, 9);
      ctx.fillStyle = "#b0b8c4";
      ctx.fillRect(cx + 11, cy + 2, 3, 9);
      // Handle
      ctx.fillStyle = "#d8dde4";
      ctx.fillRect(cx + 14, cy + 4, 3, 1);
      ctx.fillRect(cx + 16, cy + 5, 1, 3);
      ctx.fillRect(cx + 14, cy + 8, 3, 1);
      // Coffee accent stripe
      ctx.fillStyle = accent;
      ctx.fillRect(cx + 2, cy + 5, 8, 2);

      // Animated Pixel Steam rising from coffee cup
      for (const p of steamParticles) {
        const t = ((animEnabled ? frame * 0.04 : 0.4) + p.phase) % 2;
        const sy = cy - Math.floor(t * 10);
        const sx = cx + 4 + Math.floor(Math.sin(t * 4 + p.phase) * 3);
        const alpha = Math.max(0, 0.55 - t * 0.28);
        ctx.fillStyle = "#e8eaed";
        ctx.globalAlpha = alpha;
        ctx.fillRect(sx, sy, 2, 2);
        ctx.globalAlpha = 1;
      }

      // Small pixel laptop / notebook on counter
      ctx.fillStyle = "#2a2f37";
      ctx.fillRect(244, 118, 28, 6);
      ctx.fillStyle = "#1b1f25";
      ctx.fillRect(246, 102, 24, 16);
      ctx.fillStyle = accent;
      ctx.globalAlpha = 0.35;
      ctx.fillRect(248, 104, 20, 12);
      ctx.globalAlpha = 0.85;
      ctx.fillRect(250, 107, 10, 1);
      ctx.fillRect(250, 110, 14, 1);
      ctx.fillRect(250, 113, 8, 1);
      ctx.globalAlpha = 1;

      // Subtle scanline overlay
      ctx.fillStyle = "rgba(0,0,0,0.14)";
      for (let y = 0; y < H; y += 3) {
        ctx.fillRect(0, y, W, 1);
      }

      if (animEnabled) {
        rafId = requestAnimationFrame(draw);
      }
    };

    draw();
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [accent, animEnabled]);

  return (
    <canvas
      ref={canvasRef}
      aria-label="Cena pixel-art animada da cafeteria Coffee LeBlanc"
      className="w-full h-full object-cover pixelated block"
    />
  );
}
