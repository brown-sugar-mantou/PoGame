import React, { useRef, useState } from 'react';
import {
  Backpack,
  Bot,
  CloudUpload,
  Compass,
  Crown,
  Flame,
  Swords,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { MAPS } from '../data/maps';
import { REALMS } from '../data/realms';
import { SYSTEM_MAP } from '../data/systems';
import type { HudSnapshot } from '../game/types';
import { PixelPortrait } from './PixelAsset';

interface HudOverlayProps {
  hud: HudSnapshot;
  userEmail: string | null;
  savingCloud: boolean;
  onToggleAutoPilot: () => void;
  onToggleMute: () => void;
  onDash: () => void;
  onSkill1: () => void;
  onSkill2: () => void;
  onSkill3: () => void;
  onMagnet: () => void;
  onOpenInventory: () => void;
  onOpenSystem: (tab: 'system' | 'realm' | 'map') => void;
  onOpenLeaderboard: () => void;
  onTriggerEncounter: () => void;
  onQuickCloudSave: () => void;
  onJoystick: (dx: number, dy: number) => void;
}

export const HudOverlay: React.FC<HudOverlayProps> = ({
  hud,
  userEmail,
  savingCloud,
  onToggleAutoPilot,
  onToggleMute,
  onDash,
  onSkill1,
  onSkill2,
  onSkill3,
  onMagnet,
  onOpenInventory,
  onOpenSystem,
  onOpenLeaderboard,
  onTriggerEncounter,
  onQuickCloudSave,
  onJoystick,
}) => {
  const realm = REALMS[hud.realmIndex] ?? REALMS[0];
  const sys = SYSTEM_MAP[hud.systemId];
  const map = MAPS[hud.mapIndex] ?? MAPS[0];

  const joyRef = useRef<HTMLDivElement | null>(null);
  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0 });
  const joyActive = useRef(false);

  const updateJoyFromPoint = (clientX: number, clientY: number) => {
    const el = joyRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.38;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setJoyKnob({ x: dx, y: dy });
    onJoystick(dx / maxR, dy / maxR);
  };

  const hpPct = Math.min(100, Math.round((hud.hp / Math.max(1, hud.maxHp)) * 100));
  const expPct = Math.min(100, Math.round((hud.exp / Math.max(1, hud.expToNext)) * 100));

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-2 sm:p-3">
      {/* TOP BAR */}
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-start justify-between gap-2">
          {/* Hero Status Card */}
          <div className="pointer-events-auto pixel-panel px-3 py-2 flex items-center gap-2.5 max-w-full">
            <PixelPortrait assetKey={realm.heroPortrait} alt={hud.displayName} size={52} />
            <div className="min-w-[165px] sm:min-w-[215px]">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-bold text-white truncate">{hud.displayName}</span>
                <span className="font-bold shrink-0" style={{ color: realm.color }}>
                  {realm.name} · Lv.{hud.level}
                </span>
              </div>

              <div className="mt-1 h-3 bg-slate-900 border border-slate-700 relative overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-rose-600 to-rose-400 transition-all duration-100"
                  style={{ width: `${hpPct}%` }}
                />
                <span className="absolute inset-0 flex items-center justify-center text-[10px] text-white font-bold drop-shadow">
                  HP {hud.hp}/{hud.maxHp}
                  {hud.shield > 0 ? ` (+${hud.shield})` : ''}
                </span>
              </div>

              <div className="mt-1 h-2 bg-slate-900 border border-slate-700 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-emerald-500 to-cyan-400 transition-all duration-150"
                  style={{ width: `${expPct}%` }}
                />
              </div>

              <div className="mt-1 flex flex-wrap items-center gap-x-2.5 text-[11px]">
                <span className="text-amber-300 font-bold">
                  戰力 {hud.stats.combatPower.toLocaleString()}
                </span>
                <span className="text-yellow-200">金 {hud.gold.toLocaleString()}</span>
                <span className="text-cyan-300">逆襲點 {hud.counterPoints}</span>
              </div>
            </div>
          </div>

          {/* Center System Ticker & Map Indicator */}
          <div className="flex-1 min-w-[220px] max-w-xl mx-auto flex flex-col gap-1.5">
            {hud.latestTicker && (
              <div className="pixel-panel animate-sys-glow px-3 py-1.5 text-xs flex items-center gap-2">
                <span
                  className="px-1.5 py-0.5 text-[10px] font-bold shrink-0 bg-black/60 border"
                  style={{ borderColor: hud.latestTicker.accent, color: hud.latestTicker.accent }}
                >
                  {hud.latestTicker.tag}
                </span>
                <span className="text-slate-100 truncate">{hud.latestTicker.text}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-center gap-1.5 text-[11px]">
              <span className="px-2 py-0.5 bg-[#0b1120]/90 border border-cyan-500/40 text-cyan-200">
                {map.name}
                {map.isAbyss ? `・第 ${hud.abyssFloor} 層 (${hud.abyssTimer}s)` : ''}
              </span>
              <span
                className="px-2 py-0.5 bg-[#0b1120]/90 border font-bold"
                style={{ borderColor: sys.accent, color: sys.accent }}
              >
                {sys.shortName} Lv.{hud.systemLevel}
              </span>
              {hud.comboKills >= 5 && (
                <span className="px-2 py-0.5 bg-amber-500/20 border border-amber-400 text-amber-200 font-bold">
                  {hud.comboKills} 連殺！
                </span>
              )}
              {hud.buffLayLowTimer > 0 && (
                <span className="px-2 py-0.5 bg-cyan-500/20 border border-cyan-400 text-cyan-200">
                  雙倍發育 {hud.buffLayLowTimer}s
                </span>
              )}
              {hud.buffBerserkTimer > 0 && (
                <span className="px-2 py-0.5 bg-rose-500/25 border border-rose-400 text-rose-200 font-bold">
                  神罰暴走 {hud.buffBerserkTimer}s
                </span>
              )}
            </div>
          </div>

          {/* Right Quick Action Toolbar */}
          <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleAutoPilot}
              className={`pixel-btn px-2.5 py-1.5 text-xs font-bold flex items-center gap-1 cursor-pointer ${
                hud.autoPilot
                  ? 'border-emerald-400 text-emerald-200 shadow-[0_0_12px_rgba(42,245,152,0.35)]'
                  : 'text-slate-300'
              }`}
              title="按 Q 切換系統智能託管"
            >
              <Bot className="w-4 h-4" />
              <span>{hud.autoPilot ? '系統託管 ON' : '手動操作'}</span>
            </button>

            <button
              type="button"
              onClick={onQuickCloudSave}
              disabled={savingCloud}
              className="pixel-btn px-2.5 py-1.5 text-xs text-cyan-200 flex items-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <CloudUpload className="w-4 h-4" />
              <span className="hidden sm:inline">
                {savingCloud ? '存檔中' : userEmail ? '雲端存檔' : '登入存檔'}
              </span>
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              className="pixel-btn p-1.5 text-slate-200 cursor-pointer"
              aria-label="音效開關"
            >
              {hud.muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-cyan-300" />}
            </button>
          </div>
        </div>

        {/* Active Boss HP Bar */}
        {hud.activeBoss && (
          <div className="mx-auto w-full max-w-lg pixel-panel-red px-3 py-2 flex items-center gap-3">
            <PixelPortrait
              assetKey={hud.activeBoss.portraitKey}
              alt={hud.activeBoss.name}
              size={50}
              className="border-rose-400"
            />
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-rose-200 truncate">{hud.activeBoss.name}</span>
                <span className="text-amber-300">
                  {hud.activeBoss.hp.toLocaleString()} / {hud.activeBoss.maxHp.toLocaleString()}
                </span>
              </div>
              <div className="mt-1 h-3 bg-black/70 border border-rose-500/70 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-rose-600 via-rose-400 to-amber-300 transition-all duration-100"
                  style={{
                    width: `${Math.max(0, Math.min(100, (hud.activeBoss.hp / hud.activeBoss.maxHp) * 100))}%`,
                  }}
                />
              </div>
            </div>
          </div>
        )}

        {/* Active Face-Slap Challenge Progress Banner */}
        {hud.activeChallenge && (
          <div className="mx-auto w-full max-w-md pixel-panel-gold px-3 py-1.5 text-xs flex items-center justify-between gap-2">
            <span className="font-bold text-amber-200">
              🔥 {hud.activeChallenge.title}（{hud.activeChallenge.currentKills}/{hud.activeChallenge.targetKills}）
            </span>
            <span className="font-pixel-en text-rose-300">
              {Math.ceil(hud.activeChallenge.timeLeft)}s
            </span>
          </div>
        )}
      </div>

      {/* BOTTOM BAR */}
      <div className="flex items-end justify-between gap-2">
        {/* Left: Virtual Joystick (mobile) + Recent Story Log (desktop) */}
        <div className="flex items-end gap-2">
          <div
            ref={joyRef}
            onPointerDown={(e) => {
              joyActive.current = true;
              (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
              updateJoyFromPoint(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (!joyActive.current) return;
              updateJoyFromPoint(e.clientX, e.clientY);
            }}
            onPointerUp={() => {
              joyActive.current = false;
              setJoyKnob({ x: 0, y: 0 });
              onJoystick(0, 0);
            }}
            onPointerCancel={() => {
              joyActive.current = false;
              setJoyKnob({ x: 0, y: 0 });
              onJoystick(0, 0);
            }}
            className="pointer-events-auto sm:hidden w-24 h-24 rounded-full border-2 border-cyan-400/50 bg-[#0b0f1a]/65 relative flex items-center justify-center"
          >
            <div
              className="w-10 h-10 rounded-full bg-cyan-400/60 border-2 border-cyan-200"
              style={{ transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)` }}
            />
          </div>

          <div className="hidden md:flex flex-col gap-1 w-72 pointer-events-auto">
            {hud.storyLogs.slice(0, 3).map((log) => (
              <div
                key={log.id}
                className="px-2.5 py-1 bg-[#090e1c]/82 border-l-2 text-[11px] text-slate-200 truncate"
                style={{ borderLeftColor: log.accent }}
              >
                <span className="font-bold mr-1" style={{ color: log.accent }}>
                  [{log.tag}]
                </span>
                {log.text}
              </div>
            ))}
          </div>
        </div>

        {/* Center: Custom Pixel Skill Buttons + Breakthrough CTA */}
        <div className="pointer-events-auto flex flex-col items-center gap-2">
          {hud.canBreakthrough && (
            <button
              type="button"
              onClick={() => onOpenSystem('realm')}
              className="pixel-btn pixel-btn-red px-4 py-1.5 text-xs font-bold text-amber-200 animate-bounce flex items-center gap-1.5 cursor-pointer"
            >
              <Flame className="w-4 h-4 text-amber-300" />
              <span>修為圓滿！點擊【逆天渡劫】突破境界！</span>
            </button>
          )}

          <div className="flex items-center gap-1.5 sm:gap-2">
            <SkillButton
              hotkey="SPC"
              label="瞬步"
              iconUrl="/assets/icons/skill_dash.webp"
              cd={hud.cooldowns.dash}
              maxCd={hud.cooldowns.dashMax}
              onClick={onDash}
            />
            <SkillButton
              hotkey="1"
              label="萬劍"
              iconUrl="/assets/icons/skill_1.webp"
              cd={hud.cooldowns.skill1}
              maxCd={hud.cooldowns.skill1Max}
              onClick={onSkill1}
            />
            <SkillButton
              hotkey="2"
              label="天雷"
              iconUrl="/assets/icons/skill_2.webp"
              cd={hud.cooldowns.skill2}
              maxCd={hud.cooldowns.skill2Max}
              onClick={onSkill2}
            />
            <SkillButton
              hotkey="3"
              label="神罰"
              iconUrl="/assets/icons/skill_3.webp"
              cd={hud.cooldowns.skill3}
              maxCd={hud.cooldowns.skill3Max}
              onClick={onSkill3}
            />
            <button
              type="button"
              onClick={onMagnet}
              className="pixel-btn w-13 h-13 sm:w-15 sm:h-15 flex flex-col items-center justify-center p-1 cursor-pointer"
              title="按 E 吸取全場光柱與靈石"
            >
              <img
                src="/assets/icons/drop_magnet.webp"
                alt="吸寶"
                className="w-7 h-7 sm:w-8 sm:h-8 pixel-render object-contain"
              />
              <span className="text-[10px] text-cyan-200 font-bold leading-none mt-0.5">吸寶</span>
            </button>
          </div>
        </div>

        {/* Right: Feature Panel Shortcuts */}
        <div className="pointer-events-auto grid grid-cols-3 sm:flex items-center gap-1.5">
          <MenuBtn icon={<Zap className="w-4 h-4 text-cyan-300" />} label="系統" onClick={() => onOpenSystem('system')} />
          <MenuBtn
            icon={<Crown className="w-4 h-4 text-amber-300" />}
            label="境界"
            highlight={hud.canBreakthrough}
            onClick={() => onOpenSystem('realm')}
          />
          <MenuBtn icon={<Compass className="w-4 h-4 text-purple-300" />} label="秘境" onClick={() => onOpenSystem('map')} />
          <MenuBtn
            icon={<Backpack className="w-4 h-4 text-emerald-300" />}
            label="背包"
            badge={hud.inventory.length > 0 ? String(hud.inventory.length) : undefined}
            onClick={onOpenInventory}
          />
          <MenuBtn icon={<Swords className="w-4 h-4 text-rose-300" />} label="奇遇" onClick={onTriggerEncounter} />
          <MenuBtn icon={<Trophy className="w-4 h-4 text-amber-300" />} label="諸天榜" onClick={onOpenLeaderboard} />
        </div>
      </div>
    </div>
  );
};

const SkillButton: React.FC<{
  hotkey: string;
  label: string;
  iconUrl: string;
  cd: number;
  maxCd: number;
  onClick: () => void;
}> = ({ hotkey, label, iconUrl, cd, maxCd, onClick }) => {
  const ready = cd <= 0.05;
  const pct = Math.min(100, Math.round((cd / maxCd) * 100));
  return (
    <button
      type="button"
      onClick={onClick}
      className="relative w-13 h-13 sm:w-15 sm:h-15 flex flex-col items-center justify-center overflow-hidden cursor-pointer transition hover:brightness-115 active:translate-y-0.5"
      title={`${label} (${hotkey})`}
    >
      <img
        src={iconUrl}
        alt={label}
        className={`w-full h-full pixel-render object-contain ${ready ? '' : 'opacity-45 grayscale'}`}
      />
      {!ready && (
        <div
          className="absolute inset-x-0 bottom-0 bg-black/65 pointer-events-none"
          style={{ height: `${pct}%` }}
        />
      )}
      <span className="absolute top-0.5 left-1 px-0.5 bg-black/75 text-[8px] text-cyan-200 font-pixel-en">
        {hotkey}
      </span>
      <span className="absolute bottom-0.5 inset-x-0 text-center text-[10px] font-bold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
        {ready ? label : `${cd.toFixed(1)}s`}
      </span>
    </button>
  );
};

const MenuBtn: React.FC<{
  icon: React.ReactNode;
  label: string;
  badge?: string;
  highlight?: boolean;
  onClick: () => void;
}> = ({ icon, label, badge, highlight, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className={`pixel-btn relative w-12 h-12 sm:w-14 sm:h-14 flex flex-col items-center justify-center cursor-pointer ${
      highlight ? 'border-amber-400 shadow-[0_0_12px_rgba(255,215,0,0.4)]' : ''
    }`}
  >
    {icon}
    <span className="text-[10px] text-slate-200 mt-0.5">{label}</span>
    {badge && (
      <span className="absolute -top-1.5 -right-1.5 px-1 bg-rose-500 text-white text-[9px] font-bold">
        {badge}
      </span>
    )}
  </button>
);
