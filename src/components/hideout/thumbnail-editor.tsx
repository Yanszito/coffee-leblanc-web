"use client";

import React, { useEffect, useRef } from "react";
import { Download, RotateCcw, Upload } from "lucide-react";
import type { CapaConfig } from "@/types/coffee";

export function ThumbnailEditor({
  capa,
  formato,
  slug,
  onChange,
}: {
  capa: CapaConfig;
  formato: "16:9" | "9:16";
  slug: string;
  onChange: (next: CapaConfig) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgObjRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    const draw = () => {
      const cv = canvasRef.current;
      if (!cv) return;
      const ctx = cv.getContext("2d");
      if (!ctx) return;

      const W = formato === "9:16" ? 720 : 1280;
      const H = formato === "9:16" ? 1280 : 720;
      cv.width = W;
      cv.height = H;

      ctx.save();
      ctx.filter = `brightness(${capa.brilho}%) contrast(${capa.contraste}%) saturate(${capa.saturacao}%)`;

      if (capa.espelhar) {
        ctx.translate(W, 0);
        ctx.scale(-1, 1);
      }

      if (imgObjRef.current && capa.imagemDataUrl) {
        const img = imgObjRef.current;
        const scale = Math.max(W / img.width, H / img.height);
        const dw = img.width * scale;
        const dh = img.height * scale;
        ctx.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
      } else {
        const grad = ctx.createLinearGradient(0, 0, W, H);
        grad.addColorStop(0, capa.fundoCor1 || "#15171a");
        grad.addColorStop(1, capa.fundoCor2 || "#0a1f18");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, H);

        ctx.fillStyle = "rgba(255,255,255,0.06)";
        for (let y = 24; y < H; y += 36) {
          for (let x = 24; x < W; x += 36) ctx.fillRect(x, y, 3, 3);
        }
        ctx.strokeStyle = capa.corTexto || "#7be0b5";
        ctx.lineWidth = 8;
        ctx.strokeRect(24, 24, W - 48, H - 48);
      }
      ctx.restore();

      const barH = Math.round(H * 0.32);
      const yBar =
        capa.posicao === "topo"
          ? 0
          : capa.posicao === "meio"
          ? Math.round((H - barH) / 2)
          : H - barH;
      ctx.fillStyle = "rgba(13,14,16,0.72)";
      ctx.fillRect(0, yBar, W, barH);

      const text = (capa.titulo || "").trim();
      if (text) {
        const fontSize = Math.round((W * capa.tamanho) / 140);
        ctx.font = `700 ${fontSize}px "Pixelify Sans", "Nunito", sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";

        const words = text.split(/\s+/);
        const lines: string[] = [];
        let current = "";
        for (const w of words) {
          const test = current ? `${current} ${w}` : w;
          if (ctx.measureText(test).width > W * 0.86 && current) {
            lines.push(current);
            current = w;
          } else current = test;
        }
        if (current) lines.push(current);

        const lineHeight = fontSize * 1.15;
        const startY = yBar + barH / 2 - ((lines.length - 1) * lineHeight) / 2;

        lines.forEach((line, idx) => {
          const ly = startY + idx * lineHeight;
          ctx.lineWidth = Math.max(6, Math.round(fontSize * 0.1));
          ctx.strokeStyle = "#08090a";
          ctx.strokeText(line, W / 2, ly);
          ctx.fillStyle = capa.corTexto || "#7be0b5";
          ctx.fillText(line, W / 2, ly);
        });
      }
    };

    if (capa.imagemDataUrl) {
      const img = new Image();
      img.onload = () => {
        imgObjRef.current = img;
        draw();
      };
      img.src = capa.imagemDataUrl;
    } else {
      imgObjRef.current = null;
      draw();
    }
  }, [capa, formato]);

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") onChange({ ...capa, imagemDataUrl: reader.result });
    };
    reader.readAsDataURL(file);
  };

  const downloadPng = () => {
    const cv = canvasRef.current;
    if (!cv) return;
    const a = document.createElement("a");
    a.href = cv.toDataURL("image/png");
    a.download = `${slug || "capa"}.png`;
    a.click();
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      <div className="lg:col-span-5 flex flex-col gap-2.5">
        <input
          className="cl-input text-xs"
          maxLength={90}
          value={capa.titulo}
          onChange={(e) => onChange({ ...capa, titulo: e.target.value })}
          placeholder="Título da capa"
        />

        <div className="grid grid-cols-4 gap-2 text-[11px] text-[var(--t-mute)]">
          <select
            className="cl-select col-span-2 text-xs"
            value={capa.posicao}
            onChange={(e) => onChange({ ...capa, posicao: e.target.value as "topo" | "meio" | "baixo" })}
          >
            <option value="topo">Topo</option>
            <option value="meio">Meio</option>
            <option value="baixo">Base</option>
          </select>
          <label className="flex flex-col gap-0.5">
            <span>Texto</span>
            <input type="color" className="w-full h-8 bg-[var(--t-field)] border border-[var(--t-line)]" value={capa.corTexto} onChange={(e) => onChange({ ...capa, corTexto: e.target.value })} />
          </label>
          <label className="flex flex-col gap-0.5">
            <span>Fundo</span>
            <input type="color" className="w-full h-8 bg-[var(--t-field)] border border-[var(--t-line)]" value={capa.fundoCor2} onChange={(e) => onChange({ ...capa, fundoCor2: e.target.value })} />
          </label>
        </div>

        <div className="grid grid-cols-2 gap-2 text-[11px] text-[var(--t-mute)]">
          <label>Tam ({capa.tamanho})<input type="range" min={6} max={18} value={capa.tamanho} onChange={(e) => onChange({ ...capa, tamanho: Number(e.target.value) })} className="w-full accent-[var(--t-acc)]" /></label>
          <label>Brilho ({capa.brilho}%)<input type="range" min={50} max={150} value={capa.brilho} onChange={(e) => onChange({ ...capa, brilho: Number(e.target.value) })} className="w-full accent-[var(--t-acc)]" /></label>
          <label>Contraste ({capa.contraste}%)<input type="range" min={50} max={150} value={capa.contraste} onChange={(e) => onChange({ ...capa, contraste: Number(e.target.value) })} className="w-full accent-[var(--t-acc)]" /></label>
          <label>Saturação ({capa.saturacao}%)<input type="range" min={0} max={200} value={capa.saturacao} onChange={(e) => onChange({ ...capa, saturacao: Number(e.target.value) })} className="w-full accent-[var(--t-acc)]" /></label>
        </div>

        <label className="flex items-center gap-2 text-xs cursor-pointer">
          <input type="checkbox" checked={capa.espelhar} onChange={(e) => onChange({ ...capa, espelhar: e.target.checked })} className="accent-[var(--t-acc)]" />
          Espelhar
        </label>

        <div className="flex flex-wrap gap-1.5">
          <label className="cl-btn cursor-pointer text-xs">
            <Upload size={13} /> Imagem
            <input type="file" accept="image/*" onChange={handleUpload} className="hidden" />
          </label>
          <button
            type="button"
            onClick={() => onChange({ ...capa, brilho: 100, contraste: 100, saturacao: 100, espelhar: false, imagemDataUrl: undefined })}
            className="cl-btn text-xs"
          >
            <RotateCcw size={13} /> Reset
          </button>
          <button type="button" onClick={downloadPng} className="cl-btn cl-btn-primary text-xs">
            <Download size={13} /> PNG
          </button>
        </div>
      </div>

      <div className="lg:col-span-7 flex items-center justify-center bg-[var(--t-bg)] border-2 border-[var(--t-line)] p-2.5">
        <canvas ref={canvasRef} className="max-w-full max-h-[360px] object-contain border border-[var(--t-line)]" />
      </div>
    </div>
  );
}
