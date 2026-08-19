import React, { useState, useEffect, useRef, useCallback } from 'react';
import { RotateCw, ShieldCheck, Check, X, Sparkles } from 'lucide-react';

interface CaptchaCodeProps {
  onCodeChange?: (code: string) => void;
  userInput: string;
  onUserInputChange: (input: string) => void;
  onRefresh?: () => void;
  className?: string;
  autoValidate?: boolean;
}

// Unambiguous alphanumeric character set (excluding 0, O, 1, I, l)
const CHAR_SET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

export const generateSecureCode = (length = 5): string => {
  let result = '';
  for (let i = 0; i < length; i++) {
    const randomIndex = Math.floor(Math.random() * CHAR_SET.length);
    result += CHAR_SET[randomIndex];
  }
  return result;
};

export const CaptchaCode: React.FC<CaptchaCodeProps> = ({
  onCodeChange,
  userInput,
  onUserInputChange,
  onRefresh,
  className = '',
  autoValidate = true
}) => {
  const [captchaText, setCaptchaText] = useState<string>('');
  const [isRotating, setIsRotating] = useState<boolean>(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const drawCaptcha = useCallback((text: string) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;

    // Rich dark gradient canvas background
    const gradient = ctx.createLinearGradient(0, 0, width, height);
    gradient.addColorStop(0, '#020617');
    gradient.addColorStop(0.5, '#0f172a');
    gradient.addColorStop(1, '#090d16');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);

    // Subtle curved security lines
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(Math.random() * width * 0.2, Math.random() * height);
      ctx.bezierCurveTo(
        Math.random() * width * 0.5,
        Math.random() * height,
        Math.random() * width * 0.8,
        Math.random() * height,
        width,
        Math.random() * height
      );
      ctx.strokeStyle = `hsla(${210 + i * 40}, 85%, 65%, 0.35)`;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Micro-texture security dots
    for (let i = 0; i < 30; i++) {
      ctx.beginPath();
      ctx.arc(Math.random() * width, Math.random() * height, 1, 0, Math.PI * 2);
      ctx.fillStyle = `hsla(${180 + Math.random() * 80}, 80%, 70%, 0.35)`;
      ctx.fill();
    }

    // Render characters with precise tracking, varied rotation & vibrant colors
    const chars = text.split('');
    const charSpacing = width / (chars.length + 1.2);
    const startX = charSpacing * 0.85;

    const colorPalette = ['#818cf8', '#38bdf8', '#34d399', '#f59e0b', '#ec4899', '#a78bfa'];

    chars.forEach((char, index) => {
      ctx.save();
      const x = startX + index * charSpacing;
      const y = height / 2 + (Math.random() * 4 - 2);
      const angle = (Math.random() * 20 - 10) * (Math.PI / 180);

      ctx.translate(x, y);
      ctx.rotate(angle);

      ctx.font = '900 22px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
      const charColor = colorPalette[index % colorPalette.length];
      
      ctx.fillStyle = charColor;
      ctx.shadowColor = charColor;
      ctx.shadowBlur = 6;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      ctx.fillText(char, 0, 0);
      ctx.restore();
    });
  }, []);

  const refreshCaptcha = useCallback(() => {
    setIsRotating(true);
    const newCode = generateSecureCode(5);
    setCaptchaText(newCode);
    if (onCodeChange) {
      onCodeChange(newCode);
    }
    if (onRefresh) {
      onRefresh();
    }
    drawCaptcha(newCode);
    setTimeout(() => setIsRotating(false), 450);
  }, [drawCaptcha, onCodeChange, onRefresh]);

  useEffect(() => {
    refreshCaptcha();
  }, []);

  const isMatched = userInput.trim().toUpperCase() === captchaText.toUpperCase() && captchaText.length > 0;
  const hasInput = userInput.trim().length > 0;

  return (
    <div className={`space-y-2 text-left ${className}`}>
      <div className="flex items-center justify-between">
        <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-400 flex items-center gap-1.5">
          <ShieldCheck size={13} className="text-indigo-400" />
          <span>Security Capture Code</span>
        </label>
        <span className="text-[9px] font-mono text-slate-400 bg-slate-800/80 px-2 py-0.5 rounded-md border border-slate-700/50">
          Case-insensitive
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {/* Redesigned Visual Capture Code Display */}
        <div className="relative flex items-center justify-between bg-slate-950 border border-slate-800 rounded-xl overflow-hidden shadow-inner p-1 min-w-0 gap-1">
          <div className="flex-1 min-w-0 h-9 flex items-center justify-center overflow-hidden">
            <canvas
              ref={canvasRef}
              width={125}
              height={36}
              className="h-full w-auto max-w-full block select-none rounded-lg object-contain"
              aria-label="Security Capture Code Challenge"
            />
          </div>
          <button
            type="button"
            onClick={refreshCaptcha}
            title="Generate new security code"
            className="w-8 h-8 text-slate-400 hover:text-indigo-400 hover:bg-slate-900 active:scale-95 rounded-lg transition-all cursor-pointer flex items-center justify-center shrink-0"
          >
            <RotateCw size={14} className={isRotating ? 'animate-spin text-indigo-400' : ''} />
          </button>
        </div>

        {/* Input Field with Inline Validation Indicator */}
        <div className="relative flex items-center min-w-0">
          <input
            type="text"
            maxLength={6}
            value={userInput}
            onChange={(e) => onUserInputChange(e.target.value.toUpperCase())}
            placeholder="Enter 5-digit code"
            className={`w-full pl-3 pr-8 py-2 bg-slate-950/90 border rounded-xl text-xs font-mono font-bold tracking-widest text-slate-100 placeholder:text-slate-600 focus:outline-none transition-all h-[38px] ${
              hasInput
                ? isMatched
                  ? 'border-emerald-500/80 focus:ring-1 focus:ring-emerald-500 bg-emerald-950/15 text-emerald-300'
                  : 'border-rose-500/80 focus:ring-1 focus:ring-rose-500 bg-rose-950/15 text-rose-300'
                : 'border-slate-800 focus:ring-1 focus:ring-indigo-500/60'
            }`}
          />
          {autoValidate && hasInput && (
            <div className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none">
              {isMatched ? (
                <div className="w-4 h-4 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center border border-emerald-500/40">
                  <Check size={11} className="stroke-[3]" />
                </div>
              ) : (
                <div className="w-4 h-4 rounded-full bg-rose-500/20 text-rose-400 flex items-center justify-center border border-rose-500/40">
                  <X size={11} className="stroke-[3]" />
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
