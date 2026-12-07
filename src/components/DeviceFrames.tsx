import React from 'react';
import { BatteryFull, Lock, Signal, Wifi } from 'lucide-react';

interface AndroidPhoneFrameProps {
  children: React.ReactNode;
  caption?: string;
}

export function AndroidPhoneFrame({ children, caption }: AndroidPhoneFrameProps) {
  return (
    <div className="flex flex-col items-center justify-center py-5 px-3">
      <div className="relative flex items-center justify-center">
        {/* Android hardware volume & power buttons (right edge) */}
        <div
          aria-hidden="true"
          className="hidden sm:block absolute -right-[3px] top-24 w-[3px] h-14 rounded-r-sm bg-zinc-700"
        />
        <div
          aria-hidden="true"
          className="hidden sm:block absolute -right-[3px] top-44 w-[3px] h-9 rounded-r-sm bg-zinc-700"
        />

        {/* Compact Android phone frame: slightly smaller than the previous 388 × 790 frame */}
        <div className="relative w-[360px] max-w-[calc(100vw-1.5rem)] h-[740px] max-h-[calc(100dvh-100px)] min-h-[540px] rounded-[38px] bg-zinc-900 p-[9px] shadow-[0_24px_60px_-20px_rgba(0,0,0,0.45)] ring-1 ring-white/10 flex flex-col">
          {/* Inner OLED Screen */}
          <div className="relative flex-1 w-full rounded-[30px] overflow-hidden b360-bg b360-ink flex flex-col border border-black/40">
            {/* Android status bar with center punch-hole camera */}
            <div className="relative h-7 px-4 flex items-center justify-between text-[10px] font-medium b360-bg b360-ink shrink-0 select-none z-30 border-b b360-border/40">
              <span className="tabular-nums font-semibold">10:30</span>
              <div
                aria-hidden="true"
                className="w-3 h-3 rounded-full bg-zinc-950 ring-1 ring-zinc-700/80 shadow-inner"
              />
              <div className="flex items-center gap-1">
                <span className="text-[9px] font-semibold">5G</span>
                <Signal className="w-3 h-3" />
                <Wifi className="w-3 h-3" />
                <BatteryFull className="w-3.5 h-3.5" />
              </div>
            </div>

            {/* App viewport */}
            <div className="relative flex-1 min-h-0 flex flex-col overflow-hidden">
              {children}
            </div>

            {/* Android gesture navigation bar */}
            <div
              aria-hidden="true"
              className="h-5 b360-bg border-t b360-border/50 flex items-center justify-center shrink-0 select-none z-30"
            >
              <div className="w-24 h-1 rounded-full bg-zinc-400/70 dark:bg-zinc-600" />
            </div>
          </div>
        </div>
      </div>

      {caption && (
        <div className="mt-3 text-xs b360-muted text-center">
          {caption}
        </div>
      )}
    </div>
  );
}

interface DesktopMonitorFrameProps {
  url: string;
  title: string;
  rightMeta?: React.ReactNode;
  children: React.ReactNode;
}

export function DesktopMonitorFrame({
  url,
  title,
  rightMeta,
  children,
}: DesktopMonitorFrameProps) {
  return (
    <div className="w-full max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col items-center">
      {/* Monitor Outer Bezel */}
      <div className="w-full rounded-[20px] bg-zinc-900 p-2.5 sm:p-3 shadow-[0_30px_70px_-24px_rgba(0,0,0,0.45)] ring-1 ring-white/10">
        {/* Screen Viewport */}
        <div className="w-full rounded-[11px] overflow-hidden b360-bg border border-zinc-800 flex flex-col">
          {/* Desktop Browser Title / Address Bar */}
          <div className="h-10 px-4 bg-zinc-950 text-zinc-300 flex items-center justify-between gap-4 text-xs border-b border-zinc-800 shrink-0 select-none">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-2.5 h-2.5 rounded-full bg-zinc-700" />
              <span className="w-2.5 h-2.5 rounded-full bg-zinc-700" />
              <span className="w-2.5 h-2.5 rounded-full bg-zinc-700" />
              <span className="ml-2 text-[11px] font-medium text-zinc-400 hidden sm:inline truncate">
                {title}
              </span>
            </div>

            <div className="flex-1 max-w-md mx-auto flex items-center justify-center gap-1.5 px-3 py-1 rounded-md bg-zinc-900 border border-zinc-800 text-[11px] font-mono text-zinc-300 truncate">
              <Lock className="w-3 h-3 text-emerald-500 shrink-0" />
              <span className="truncate">{url}</span>
            </div>

            <div className="shrink-0 flex items-center gap-2 text-[11px] text-zinc-400">
              {rightMeta || <span className="hidden sm:inline">Web App</span>}
            </div>
          </div>

          {/* Scrollable Monitor Workspace */}
          <div className="w-full min-h-[640px] max-h-[calc(100vh-195px)] overflow-y-auto b360-bg b360-ink">
            {children}
          </div>
        </div>

        {/* Bottom Monitor Chin */}
        <div className="h-4 flex items-center justify-center pt-1.5">
          <div className="w-1.5 h-1.5 rounded-full bg-zinc-600" />
        </div>
      </div>

      {/* Slim Brushed Aluminum Monitor Stand */}
      <div
        aria-hidden="true"
        className="hidden sm:flex flex-col items-center select-none pointer-events-none"
      >
        <div className="w-28 h-8 bg-gradient-to-b from-zinc-400 to-zinc-300 dark:from-zinc-700 dark:to-zinc-800 shadow-inner" />
        <div className="w-64 h-2.5 rounded-full bg-gradient-to-b from-zinc-300 to-zinc-400 dark:from-zinc-600 dark:to-zinc-800 shadow-md" />
      </div>
    </div>
  );
}
