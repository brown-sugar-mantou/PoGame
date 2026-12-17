import React, { useEffect, useState } from 'react';
import { Sparkles, RotateCcw, Play, CloudDownload, ExternalLink } from 'lucide-react';
import { RANDOM_SYSTEMS } from '../data/systems';
import { sfx } from '../game/audio';
import type { SystemId } from '../game/types';
import { PixelPortrait, PixelSystemIcon } from './PixelAsset';

interface SystemAwakenModalProps {
  initialName: string;
  userEmail: string | null;
  authFallbackUrl: string | null;
  authError: string | null;
  isRestoring: boolean;
  onStart: (systemId: SystemId, displayName: string) => void;
  onRestoreCloud: () => void;
}

export const SystemAwakenModal: React.FC<SystemAwakenModalProps> = ({
  initialName,
  userEmail,
  authFallbackUrl,
  authError,
  isRestoring,
  onStart,
  onRestoreCloud,
}) => {
  const [name, setName] = useState(initialName || '林凡');
  const [spinning, setSpinning] = useState(false);
  const [selectedIdx, setSelectedIdx] = useState<number>(0);
  const [hasSpun, setHasSpun] = useState(false);
  const [rerollsLeft, setRerollsLeft] = useState(2);

  useEffect(() => {
    if (!spinning) return;
    let ticks = 0;
    const totalTicks = 18;
    const timer = window.setInterval(() => {
      ticks++;
      setSelectedIdx((prev) => (prev + 1) % RANDOM_SYSTEMS.length);
      sfx.playLoot(false);
      if (ticks >= totalTicks) {
        window.clearInterval(timer);
        const finalIdx = Math.floor(Math.random() * RANDOM_SYSTEMS.length);
        setSelectedIdx(finalIdx);
        setSpinning(false);
        setHasSpun(true);
        sfx.playDing();
      }
    }, 75);
    return () => window.clearInterval(timer);
  }, [spinning]);

  const currentSystem = RANDOM_SYSTEMS[selectedIdx];

  const handleSpin = () => {
    if (spinning) return;
    if (hasSpun) {
      if (rerollsLeft <= 0) return;
      setRerollsLeft((r) => r - 1);
    }
    setSpinning(true);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-[#060911] overflow-y-auto">
      {/* Custom Pixel Title Cover Backdrop */}
      <img
        src="/assets/scenes/scene_title_cover.webp"
        alt="諸天隨機系統封面"
        className="fixed inset-0 w-full h-full object-cover opacity-45 pointer-events-none"
      />
      <div className="fixed inset-0 bg-gradient-to-t from-[#060911] via-[#060911]/70 to-[#060911]/55 pointer-events-none" />

      <div className="relative z-10 w-full max-w-3xl pixel-panel p-5 sm:p-7 my-auto backdrop-blur-sm">
        {/* Top Banner */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-cyan-400/30 pb-4">
          <div className="flex items-center gap-3">
            <PixelPortrait
              assetKey={hasSpun ? 'portrait_hero_awaken' : 'portrait_hero_humble'}
              alt="逆襲主角"
              size={68}
            />
            <div>
              <div className="text-xs tracking-widest text-cyan-300 uppercase">
                XUANHUAN × CYBER RANDOM SYSTEM ARPG
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-cyan-300 via-amber-200 to-rose-400">
                諸天隨機系統：廢柴逆襲傳
              </h1>
            </div>
          </div>

          <button
            onClick={onRestoreCloud}
            disabled={isRestoring}
            className="pixel-btn px-3 py-2 text-xs sm:text-sm text-cyan-200 flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <CloudDownload className="w-4 h-4 text-cyan-300" />
            <span>{userEmail ? '讀取雲端道果' : 'Google 登入續玩'}</span>
          </button>
        </div>

        {authError && (
          <div className="mt-3 p-2.5 border border-amber-400/70 bg-amber-950/60 text-xs text-amber-200 flex flex-wrap items-center justify-between gap-2">
            <span>{authError}</span>
            {authFallbackUrl && (
              <a
                href={authFallbackUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="underline text-cyan-300 inline-flex items-center gap-1 font-bold"
              >
                在新視窗開啟以登入 Google
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        )}

        {/* Opening Webnovel Hook with custom temple/awaken scene strip */}
        <div className="mt-4 relative overflow-hidden border border-cyan-500/40 bg-[#090e1c]/90">
          <img
            src={hasSpun ? '/assets/scenes/scene_intro_awaken.webp' : '/assets/scenes/scene_intro_temple.webp'}
            alt="開局場景"
            className="w-full h-24 sm:h-28 object-cover opacity-50"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#060911]/95 via-[#060911]/75 to-transparent p-3 flex items-center">
            <div className="text-xs sm:text-sm text-slate-200 leading-relaxed max-w-2xl">
              <span className="text-rose-400 font-bold">【開局劇情】</span>
              外門大比落敗，你被判定為「F 級雜役・戰力 5」逐出宗門丟進荒野破廟。絕境瀕死之際，腦海響起冰冷機械音——
              <span className="text-cyan-300 font-bold">
                「叮！諸天萬界隨機系統正式綁定，請宿主抽取本命金手指！」
              </span>
            </div>
          </div>
        </div>

        {/* Cultivator Name Input */}
        <div className="mt-4 flex flex-col sm:flex-row sm:items-center gap-2">
          <label className="text-xs sm:text-sm text-cyan-200 shrink-0">宿主道號：</label>
          <input
            type="text"
            maxLength={24}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="輸入你的逆襲主角名"
            className="flex-1 bg-[#080d19] border-2 border-cyan-500/50 focus:border-cyan-300 outline-none px-3 py-1.5 text-sm text-white"
          />
        </div>

        {/* 5 Random Systems Roulette Cards */}
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-5 gap-2">
          {RANDOM_SYSTEMS.map((sys, idx) => {
            const active = idx === selectedIdx;
            return (
              <button
                key={sys.id}
                type="button"
                disabled={spinning}
                onClick={() => {
                  setSelectedIdx(idx);
                  setHasSpun(true);
                  sfx.playLoot(false);
                }}
                className={`p-2.5 text-left border-2 transition cursor-pointer flex sm:flex-col items-center sm:items-center sm:text-center gap-2 ${
                  active
                    ? 'border-amber-400 bg-amber-500/20 shadow-[0_0_18px_rgba(255,215,0,0.4)] scale-[1.03]'
                    : 'border-slate-700/80 bg-[#0d1425]/90 hover:border-cyan-400/60 opacity-85'
                }`}
              >
                <PixelSystemIcon iconKey={sys.iconKey} alt={sys.shortName} size={50} />
                <div className="min-w-0">
                  <div className="text-xs font-bold truncate" style={{ color: sys.accent }}>
                    {sys.shortName}
                  </div>
                  <div className="text-[11px] text-slate-400 line-clamp-2 mt-0.5 leading-tight">
                    {sys.tagline}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Selected System Detail */}
        <div className="mt-4 p-3.5 pixel-panel-gold">
          <div className="flex items-center justify-between gap-2">
            <div className="text-base sm:text-lg font-bold" style={{ color: currentSystem.accent }}>
              {currentSystem.name}
            </div>
            <span className="text-xs px-2 py-0.5 bg-amber-400/20 border border-amber-400/60 text-amber-200">
              {spinning ? '隨機抽取中...' : hasSpun ? '已鎖定本命系統' : '可隨機抽或直接點選'}
            </span>
          </div>
          <div className="mt-2 grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
            <div className="bg-black/45 p-2 border border-slate-700/70">
              <div className="text-cyan-300 font-bold">Lv.1 開局金手指</div>
              <div className="text-slate-200 mt-0.5">{currentSystem.lv1Desc}</div>
            </div>
            <div className="bg-black/45 p-2 border border-slate-700/70">
              <div className="text-purple-300 font-bold">Lv.5 質變覺醒</div>
              <div className="text-slate-200 mt-0.5">{currentSystem.lv5Desc}</div>
            </div>
            <div className="bg-black/45 p-2 border border-slate-700/70">
              <div className="text-amber-300 font-bold">Lv.10 終極形態</div>
              <div className="text-slate-200 mt-0.5">{currentSystem.lv10Desc}</div>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="mt-5 flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            disabled={spinning || (hasSpun && rerollsLeft <= 0)}
            onClick={handleSpin}
            className="pixel-btn px-4 py-3 text-sm font-bold text-cyan-200 flex items-center justify-center gap-2 sm:w-52 cursor-pointer disabled:opacity-45"
          >
            {hasSpun ? <RotateCcw className="w-4 h-4" /> : <Sparkles className="w-4 h-4 text-amber-300" />}
            <span>
              {spinning
                ? '系統綁定中...'
                : hasSpun
                ? `重抽系統（剩 ${rerollsLeft} 次）`
                : '叮！隨機抽取系統'}
            </span>
          </button>

          <button
            type="button"
            disabled={spinning}
            onClick={() => onStart(currentSystem.id, name)}
            className="pixel-btn pixel-btn-gold flex-1 px-5 py-3 text-base font-bold text-amber-200 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Play className="w-5 h-5 fill-amber-300 text-amber-300" />
            <span>綁定 {currentSystem.shortName}・立刻開局割草！</span>
          </button>
        </div>

        <div className="mt-3 text-center text-[11px] text-slate-300">
          操控：WASD 走位｜<span className="text-amber-300 font-bold">左鍵 / J 近戰三連斬（長按蓄力破甲居合）</span>｜<span className="text-cyan-300 font-bold">右鍵 / K 遠程禦劍</span>｜Space 極限閃避子彈時間｜Q 切換系統託管
        </div>
      </div>
    </div>
  );
};
