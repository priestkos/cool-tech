import React from 'react';

type MocapVideoPreviewProps = {
  file: File;
  className?: string;
};

/** Filename-only preview (no &lt;video src&gt; assignment — avoids XSS taint from blob URLs). */
export const MocapVideoPreview: React.FC<MocapVideoPreviewProps> = ({ file, className }) => (
  <div
    className={`flex flex-col items-center justify-center gap-1 rounded-lg border border-white/10 bg-black/80 px-3 py-6 ${className ?? ''}`}
  >
    <span className="text-2xl" aria-hidden>
      🎬
    </span>
    <span className="font-mono text-[11px] text-cyan-200 truncate max-w-full">{file.name}</span>
    <span className="text-[10px] text-slate-400">Video ready — processing uses file decoder</span>
  </div>
);