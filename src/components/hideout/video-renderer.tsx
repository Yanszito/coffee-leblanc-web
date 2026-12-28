"use client";

import React, { useMemo, useRef, useState } from "react";
import { Download, Film, Square } from "lucide-react";
import type { HideoutProject } from "@/types/coffee";
import { downloadTextFile } from "@/lib/utils";

function fmtSrtTime(totalSec: number): string {
  const ms = Math.floor((totalSec % 1) * 1000);
  const s = Math.floor(totalSec) % 60;
  const m = Math.floor(totalSec / 60) % 60;
  const h = Math.floor(totalSec / 3600);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")},${String(ms).padStart(3, "0")}`;
}

export function generateSrtFromNarration(narration: string, totalDurationSec: number): string {
  const chunks = narration
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (chunks.length === 0) return "";
  const totalWords = chunks.reduce((acc, c) => acc + c.split(/\s+/).length, 0) || 1;
  let cursor = 0;
  return chunks
    .map((chunk, i) => {
      const words = chunk.split(/\s+/).length;
      const dur = Math.max(1.2, (words / totalWords) * totalDurationSec);
      const start = cursor;
      const end = Math.min(totalDurationSec, cursor + dur);
      cursor = end;
      return `${i + 1}\n${fmtSrtTime(start)} --> ${fmtSrtTime(end)}\n${chunk}\n`;
    })
    .join("\n");
}

export function VideoRenderer({ project }: { project: HideoutProject }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const abortRef = useRef(false);

  const [rendering, setRendering] = useState(false);
  const [progress, setProgress] = useState(0);
  const [burnSubs, setBurnSubs] = useState(true);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const scenesToRender = useMemo(() => {
    if (project.cenas.length > 0) return project.cenas;
    return [
      {
        id: "fallback",
        ordem: 1,
        nome: project.tema,
        descricaoVisual: project.narracao.slice(0, 120) || project.tema,
        duracaoSeg: 4,
        zoomSuave: true,
        transicao: "fade" as const,
        mediaDataUrl: project.capa.imagemDataUrl,
        mediaType: "image" as const,
      },
    ];
  }, [project]);

  const totalSec = useMemo(
    () => scenesToRender.reduce((s, c) => s + Math.max(1, c.duracaoSeg || 4), 0),
    [scenesToRender]
  );

  const narrationChunks = useMemo(() => {
    const parts = project.narracao
      .split(/(?<=[.!?])\s+|\n+/)
      .map((s) => s.trim())
      .filter(Boolean);
    return parts;
  }, [project.narracao]);

  const stopRender = () => {
    abortRef.current = true;
    try {
      recorderRef.current?.stop();
    } catch {
      // ignore
    }
  };

  const startRender = async () => {
    if (typeof MediaRecorder === "undefined") {
      setError("MediaRecorder indisponível neste navegador.");
      return;
    }
    const cv = canvasRef.current;
    if (!cv) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;

    setError(null);
    setRendering(true);
    setProgress(0);
    abortRef.current = false;
    if (videoUrl) {
      URL.revokeObjectURL(videoUrl);
      setVideoUrl(null);
    }

    const W = project.formato === "9:16" ? 540 : 960;
    const H = project.formato === "9:16" ? 960 : 540;
    cv.width = W;
    cv.height = H;

    // Preload scene images
    const loadedImgs: Array<HTMLImageElement | null> = await Promise.all(
      scenesToRender.map(
        (sc) =>
          new Promise<HTMLImageElement | null>((resolve) => {
            if (!sc.mediaDataUrl || sc.mediaType === "video") return resolve(null);
            const im = new Image();
            im.onload = () => resolve(im);
            im.onerror = () => resolve(null);
            im.src = sc.mediaDataUrl;
          })
      )
    );

    const stream = cv.captureStream(24);
    let audioEl: HTMLAudioElement | null = null;
    let audioCtx: AudioContext | null = null;

    // Mix user's voiceover audio if attached
    if (project.audioDataUrl) {
      try {
        audioEl = new Audio(project.audioDataUrl);
        audioCtx = new AudioContext();
        const src = audioCtx.createMediaElementSource(audioEl);
        const dest = audioCtx.createMediaStreamDestination();
        src.connect(dest);
        src.connect(audioCtx.destination);
        dest.stream.getAudioTracks().forEach((tr) => stream.addTrack(tr));
        await audioEl.play();
      } catch {
        // Proceed with video-only if audio autoplay/mix fails
      }
    }

    const chunks: Blob[] = [];
    const mime = MediaRecorder.isTypeSupported("video/webm;codecs=vp9,opus")
      ? "video/webm;codecs=vp9,opus"
      : "video/webm";
    const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 2_500_000 });
    recorderRef.current = rec;
    rec.ondataavailable = (ev) => {
      if (ev.data.size > 0) chunks.push(ev.data);
    };

    const finished = new Promise<void>((resolve) => {
      rec.onstop = () => {
        if (audioEl) audioEl.pause();
        if (audioCtx) void audioCtx.close();
        if (!abortRef.current && chunks.length > 0) {
          const blob = new Blob(chunks, { type: "video/webm" });
          setVideoUrl(URL.createObjectURL(blob));
        }
        setRendering(false);
        resolve();
      };
    });

    rec.start();

    const startTime = performance.now();
    const totalMs = totalSec * 1000;

    // Compute scene timeline offsets
    const timeline: Array<{ startMs: number; endMs: number; idx: number }> = [];
    let acc = 0;
    scenesToRender.forEach((sc, idx) => {
      const durMs = Math.max(1, sc.duracaoSeg || 4) * 1000;
      timeline.push({ startMs: acc, endMs: acc + durMs, idx });
      acc += durMs;
    });

    const step = () => {
      if (abortRef.current) return;
      const elapsed = performance.now() - startTime;
      const pct = Math.min(100, Math.round((elapsed / totalMs) * 100));
      setProgress(pct);

      const entry = timeline.find((t) => elapsed >= t.startMs && elapsed < t.endMs) || timeline[timeline.length - 1];
      const sc = scenesToRender[entry.idx];
      const localT = Math.min(1, Math.max(0, (elapsed - entry.startMs) / Math.max(1, entry.endMs - entry.startMs)));
      const img = loadedImgs[entry.idx];

      // Draw background
      ctx.fillStyle = "#0d0e10";
      ctx.fillRect(0, 0, W, H);

      const zoom = sc.zoomSuave ? 1 + localT * 0.08 : 1;
      ctx.save();
      ctx.translate(W / 2, H / 2);
      ctx.scale(zoom, zoom);
      ctx.translate(-W / 2, -H / 2);

      if (img) {
        const scale = Math.max(W / img.width, H / img.height);
        const dw = img.width * scale;
        const dh = img.height * scale;
        ctx.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
      } else {
        const g = ctx.createLinearGradient(0, 0, W, H);
        g.addColorStop(0, project.capa.fundoCor1 || "#15171a");
        g.addColorStop(1, project.capa.fundoCor2 || "#0a1f18");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
        ctx.strokeStyle = project.capa.corTexto || "#7be0b5";
        ctx.lineWidth = 4;
        ctx.strokeRect(20, 20, W - 40, H - 40);
        ctx.fillStyle = "#e8eaed";
        ctx.font = '700 32px "Pixelify Sans", sans-serif';
        ctx.textAlign = "center";
        ctx.fillText(sc.nome, W / 2, H / 2 - 14);
        ctx.fillStyle = "#98a0ab";
        ctx.font = '600 18px "Nunito", sans-serif';
        ctx.fillText((sc.descricaoVisual || "").slice(0, 65), W / 2, H / 2 + 24);
      }
      ctx.restore();

      // Transition fade/darken
      if (sc.transicao === "fade" || sc.transicao === "escurecer") {
        let fadeAlpha = 0;
        if (localT < 0.12) fadeAlpha = 1 - localT / 0.12;
        else if (localT > 0.88) fadeAlpha = (localT - 0.88) / 0.12;
        if (fadeAlpha > 0) {
          ctx.fillStyle = `rgba(13,14,16,${fadeAlpha.toFixed(2)})`;
          ctx.fillRect(0, 0, W, H);
        }
      }

      // Optional subtitles
      if (burnSubs && narrationChunks.length > 0) {
        const subIdx = Math.min(
          narrationChunks.length - 1,
          Math.floor((elapsed / totalMs) * narrationChunks.length)
        );
        const subText = narrationChunks[subIdx];
        if (subText) {
          ctx.fillStyle = "rgba(13,14,16,0.78)";
          ctx.fillRect(W * 0.08, H - 76, W * 0.84, 54);
          ctx.fillStyle = "#e8eaed";
          ctx.font = '700 18px "Nunito", sans-serif';
          ctx.textAlign = "center";
          ctx.fillText(subText.slice(0, 74), W / 2, H - 43);
        }
      }

      if (elapsed < totalMs) {
        requestAnimationFrame(step);
      } else {
        rec.stop();
      }
    };

    requestAnimationFrame(step);
    await finished;
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-1.5 text-xs cursor-pointer">
            <input type="checkbox" checked={burnSubs} onChange={(e) => setBurnSubs(e.target.checked)} className="accent-[var(--t-acc)]" />
            Legendas na tela
          </label>
          <span className="text-xs text-[var(--t-mute)]">
            {scenesToRender.length} cena(s) · {totalSec}s · {project.audioDataUrl ? "Com áudio" : "Sem áudio"}
          </span>
        </div>
        <div className="flex gap-2">
          {!rendering ? (
            <button type="button" onClick={startRender} className="cl-btn cl-btn-primary text-xs">
              <Film size={14} /> Renderizar Vídeo (.webm)
            </button>
          ) : (
            <button type="button" onClick={stopRender} className="cl-btn cl-btn-danger text-xs">
              <Square size={13} /> Cancelar ({progress}%)
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              const srt = generateSrtFromNarration(project.narracao, totalSec);
              if (srt) downloadTextFile(`${project.slug}-legendas.srt`, srt);
            }}
            disabled={!project.narracao.trim()}
            className="cl-btn text-xs"
          >
            <Download size={13} /> .SRT
          </button>
        </div>
      </div>

      {rendering && (
        <div className="cl-pixel-bar">
          <i style={{ width: `${progress}%` }} />
        </div>
      )}

      {error && <div className="text-xs text-[var(--t-bad)]">{error}</div>}

      <canvas
        ref={canvasRef}
        className={rendering ? "w-full max-h-[320px] object-contain border-2 border-[var(--t-acc)] bg-black" : "hidden"}
      />

      {videoUrl && (
        <div className="flex flex-col gap-2">
          <video src={videoUrl} controls className="w-full max-h-[360px] border-2 border-[var(--t-line)] bg-black" />
          <a href={videoUrl} download={`${project.slug || "video"}.webm`} className="cl-btn cl-btn-primary text-xs self-start">
            <Download size={14} /> Baixar Vídeo (.webm)
          </a>
        </div>
      )}
    </div>
  );
}
