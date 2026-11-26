import React, { useState } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import { Check, Copy, Download, QrCode, X } from 'lucide-react';
import { getPublicSiteUrl } from '../../lib/format';

export function QrShareModal({
  open,
  onClose,
  path = '',
  title = 'Scan for Live Scores',
}: {
  open: boolean;
  onClose: () => void;
  path?: string;
  title?: string;
}) {
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const url = `${getPublicSiteUrl()}${path}`;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const downloadQr = () => {
    const canvas = document.getElementById('vs-share-qr-canvas') as HTMLCanvasElement | null;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = 'varamihir-sports-live-scores-qr.png';
    a.click();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#141E3A]/45 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-3xl border border-white/10 bg-[#0C110E] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2 text-[#4ADE80]">
            <QrCode className="w-5 h-5" />
            <h3 className="font-display text-xl font-extrabold text-white uppercase">{title}</h3>
          </div>
          <button
            onClick={onClose}
            className="rounded-xl p-1.5 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex justify-center py-2">
          <div className="rounded-2xl bg-white p-4 shadow-lg">
            <QRCodeCanvas
              id="vs-share-qr-canvas"
              value={url}
              size={210}
              level="H"
              includeMargin={false}
              bgColor="#FFFFFF"
              fgColor="#050706"
            />
          </div>
        </div>

        <div className="mt-4 rounded-xl bg-[#121A15] border border-white/10 px-3 py-2 text-xs font-mono text-slate-300 truncate">
          {url}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <button
            onClick={copyLink}
            className="flex items-center justify-center gap-2 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-[#050706]  font-bold py-2.5 text-sm transition cursor-pointer"
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            {copied ? 'Copied!' : 'Copy Link'}
          </button>
          <button
            onClick={downloadQr}
            className="flex items-center justify-center gap-2 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-[#050706] font-bold py-2.5 text-sm transition cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Save PNG
          </button>
        </div>
      </div>
    </div>
  );
}
