import React, { useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { FaceSlapModal } from './components/FaceSlapModal';
import { HudOverlay } from './components/HudOverlay';
import { InventoryModal } from './components/InventoryModal';
import { LeaderboardModal } from './components/LeaderboardModal';
import { PerkSelectModal } from './components/PerkSelectModal';
import { SystemAndMapModal } from './components/SystemAndMapModal';
import { SystemAwakenModal } from './components/SystemAwakenModal';
import { PixelGameEngine } from './game/engine';
import type { HudSnapshot, LeaderboardRecord, SystemId } from './game/types';
import {
  loadProgressFromCloud,
  saveProgressToCloud,
  subscribeLeaderboard,
} from './services/cloudSave';
import {
  auth,
  getStandaloneSignInUrl,
  signInWithGooglePopup,
  signOutUser,
} from './services/firebase';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<PixelGameEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authFallbackUrl, setAuthFallbackUrl] = useState<string | null>(null);

  const [openInventory, setOpenInventory] = useState(false);
  const [systemModalTab, setSystemModalTab] = useState<'system' | 'realm' | 'map' | 'boss' | null>(null);
  const [openLeaderboard, setOpenLeaderboard] = useState(false);

  const [lbSort, setLbSort] = useState<'combatPower' | 'abyssFloor'>('combatPower');
  const [lbRows, setLbRows] = useState<LeaderboardRecord[]>([]);
  const [savingCloud, setSavingCloud] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const [cloudToast, setCloudToast] = useState<string | null>(null);
  const [lbStatus, setLbStatus] = useState<string | null>(null);

  useEffect(() => {
    const engine = new PixelGameEngine((snapshot) => setHud(snapshot));
    engineRef.current = engine;
    if (canvasRef.current) {
      engine.attachCanvas(canvasRef.current);
    }

    const onResize = () => engine.handleResize();
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      if (e.code === 'KeyB') {
        setOpenInventory((v) => !v);
        return;
      }
      if (e.code === 'KeyT') {
        setSystemModalTab((v) => (v ? null : 'system'));
        return;
      }
      engine.setKey(e.code, true);
    };
    const onKeyUp = (e: KeyboardEvent) => engine.setKey(e.code, false);
    const onGlobalMouseUp = (e: MouseEvent) => engine.setMouseButton(e.button, false);
    const onBlur = () => {
      engine.setMouseButton(0, false);
      engine.setMouseButton(2, false);
    };

    window.addEventListener('resize', onResize);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('mouseup', onGlobalMouseUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('mouseup', onGlobalMouseUp);
      window.removeEventListener('blur', onBlur);
      engine.detachCanvas();
    };
  }, []);

  useEffect(() => {
    const anyModal = openInventory || systemModalTab !== null || openLeaderboard;
    engineRef.current?.setPaused(anyModal);
  }, [openInventory, systemModalTab, openLeaderboard]);

  useEffect(() => {
    let unsubLb: (() => void) | null = null;
    const unsubAuth = onAuthStateChanged(auth, (u) => {
      setUser(u);
      unsubLb?.();
      unsubLb = null;
      if (!u) {
        setLbRows([]);
        return;
      }
      unsubLb = subscribeLeaderboard(
        lbSort,
        (rows) => setLbRows(rows),
        (err) => setLbStatus(`排行榜讀取失敗：${err.message}`)
      );
    });
    return () => {
      unsubLb?.();
      unsubAuth();
    };
  }, [lbSort]);

  const showToast = (msg: string) => {
    setCloudToast(msg);
    window.setTimeout(() => setCloudToast((cur) => (cur === msg ? null : cur)), 3800);
  };

  const ensureAuthenticatedUser = async (): Promise<User | null> => {
    if (auth.currentUser) return auth.currentUser;
    const res = await signInWithGooglePopup();
    if (res.user) {
      setAuthError(null);
      setAuthFallbackUrl(null);
      return res.user;
    }
    if (res.needsStandaloneWindow) {
      setAuthFallbackUrl(getStandaloneSignInUrl());
    }
    if (res.errorMessage) {
      setAuthError(res.errorMessage);
      setLbStatus(res.errorMessage);
    }
    return null;
  };

  const handleSaveToCloud = async () => {
    const engine = engineRef.current;
    if (!engine || !hud) return;
    setSavingCloud(true);
    setLbStatus(null);
    try {
      const authed = await ensureAuthenticatedUser();
      if (!authed) return;
      const progress = engine.exportProgress();
      await saveProgressToCloud(authed, progress, hud.stats.combatPower);
      setLbStatus('雲端道果存檔成功！已同步更新諸天戰力排行榜！');
      showToast('叮！雲端存檔與排行榜名次已同步！');
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setLbStatus(`雲端存檔失敗：${msg}`);
      showToast('雲端存檔失敗，請稍後重試');
    } finally {
      setSavingCloud(false);
    }
  };

  const handleRestoreFromCloud = async () => {
    const engine = engineRef.current;
    if (!engine) return;
    setIsRestoring(true);
    setAuthError(null);
    try {
      const authed = await ensureAuthenticatedUser();
      if (!authed) return;
      const saved = await loadProgressFromCloud(authed);
      if (saved) {
        engine.importProgress(saved);
        showToast('已成功讀取雲端存檔，歡迎回歸！');
      } else {
        setAuthError('此 Google 帳號尚無雲端存檔，請先抽取系統開始遊戲並點擊「雲端存檔」。');
      }
    } catch (err) {
      setAuthError(`讀取雲端存檔失敗：${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setIsRestoring(false);
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    setLbStatus('已登出 Google 帳號。');
  };

  const handleStartNewGame = (systemId: SystemId, displayName: string) => {
    engineRef.current?.startNewGame(systemId, displayName);
  };

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0B0F1A]">
      {/* 60 FPS Pixel Arena Canvas with Left-Click Melee & Right-Click Ranged Aiming */}
      <canvas
        ref={canvasRef}
        onMouseMove={(e) => engineRef.current?.setPointerPosition(e.clientX, e.clientY)}
        onMouseDown={(e) => {
          engineRef.current?.setPointerPosition(e.clientX, e.clientY);
          engineRef.current?.setMouseButton(e.button, true);
        }}
        onContextMenu={(e) => e.preventDefault()}
        className="block w-full h-full pixel-render cursor-crosshair"
      />

      {/* Subtle Retro CRT Scanline Feel */}
      <div className="scanline-overlay fixed inset-0 z-10" />

      {/* Cloud Toast */}
      {cloudToast && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 pixel-panel-gold px-4 py-2 text-xs font-bold text-amber-200">
          {cloudToast}
        </div>
      )}

      {/* Opening Awakening Screen */}
      {hud && !hud.started && (
        <SystemAwakenModal
          initialName={user?.displayName?.split(' ')[0] || hud.displayName}
          userEmail={user?.email || null}
          authFallbackUrl={authFallbackUrl}
          authError={authError}
          isRestoring={isRestoring}
          onStart={handleStartNewGame}
          onRestoreCloud={handleRestoreFromCloud}
        />
      )}

      {/* Active Gameplay HUD */}
      {hud && hud.started && (
        <HudOverlay
          hud={hud}
          userEmail={user?.email || null}
          savingCloud={savingCloud}
          onToggleAutoPilot={() => engineRef.current?.toggleAutoPilot()}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onMeleeTouch={(down) => engineRef.current?.triggerTouchMelee(down)}
          onRangedTouch={(down) => engineRef.current?.triggerTouchRanged(down)}
          onDash={() => engineRef.current?.triggerDash()}
          onSkill1={() => engineRef.current?.triggerSkill1()}
          onSkill2={() => engineRef.current?.triggerSkill2()}
          onSkill3={() => engineRef.current?.triggerSkill3()}
          onMagnet={() => engineRef.current?.magnetizeAllDrops()}
          onSummonMapBoss={() => setSystemModalTab('boss')}
          onOpenInventory={() => setOpenInventory(true)}
          onOpenSystem={(tab) => setSystemModalTab(tab)}
          onOpenLeaderboard={() => setOpenLeaderboard(true)}
          onTriggerEncounter={() => engineRef.current?.triggerManualEncounter()}
          onQuickCloudSave={handleSaveToCloud}
          onJoystick={(dx, dy) => engineRef.current?.setJoystick(dx, dy)}
        />
      )}

      {/* Roguelike 3-Choice Perk Upgrade Modal */}
      {hud?.started && hud.pendingPerkChoices && (
        <PerkSelectModal
          choices={hud.pendingPerkChoices}
          ownedPerks={hud.perks}
          counterPoints={hud.counterPoints}
          onSelect={(id) => engineRef.current?.choosePerk(id)}
          onReroll={() => engineRef.current?.rerollPerks()}
        />
      )}

      {/* Face-Slap & Random Story Encounter Modal */}
      {hud?.started && !hud.pendingPerkChoices && hud.pendingStoryEvent && (
        <FaceSlapModal
          event={hud.pendingStoryEvent}
          onChoose={(cid) => engineRef.current?.resolveStoryChoice(cid)}
        />
      )}

      {/* Equipment & Enhancement Modal */}
      {hud?.started && openInventory && (
        <InventoryModal
          hud={hud}
          onClose={() => setOpenInventory(false)}
          onEquip={(id) => engineRef.current?.equipItem(id)}
          onEnhance={(slot) => engineRef.current?.enhanceEquipped(slot)}
          onSalvageLow={() => engineRef.current?.salvageLowRarity('rare')}
          onToggleAutoEquip={() => engineRef.current?.toggleAutoEquip()}
        />
      )}

      {/* System Upgrade, Realms, Maps & 9-Boss Challenge Hall Modal */}
      {hud?.started && systemModalTab && (
        <SystemAndMapModal
          hud={hud}
          initialTab={systemModalTab}
          onClose={() => setSystemModalTab(null)}
          onUpgradeSystem={() => engineRef.current?.upgradeSystem()}
          onSummonTribulation={() => engineRef.current?.summonTribulationBoss()}
          onSelectMap={(idx) => engineRef.current?.selectMap(idx)}
          onSummonChallengeBoss={(bossId) => engineRef.current?.summonChallengeBoss(bossId)}
        />
      )}

      {/* Celestial Leaderboard & Cloud Save Modal */}
      {hud?.started && openLeaderboard && (
        <LeaderboardModal
          userEmail={user?.email || null}
          currentUid={user?.uid || null}
          sortBy={lbSort}
          rows={lbRows}
          saving={savingCloud}
          statusMessage={lbStatus}
          authFallbackUrl={authFallbackUrl}
          onChangeSort={setLbSort}
          onSaveAndRank={handleSaveToCloud}
          onSignOut={handleSignOut}
          onClose={() => setOpenLeaderboard(false)}
        />
      )}
    </div>
  );
}
