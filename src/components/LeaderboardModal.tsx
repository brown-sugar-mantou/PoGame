import React from 'react';
import { CloudUpload, ExternalLink, LogOut, Trophy, X } from 'lucide-react';
import { REALMS } from '../data/realms';
import { SYSTEM_MAP } from '../data/systems';
import type { LeaderboardRecord } from '../game/types';

interface LeaderboardModalProps {
  userEmail: string | null;
  currentUid: string | null;
  sortBy: 'combatPower' | 'abyssFloor';
  rows: LeaderboardRecord[];
  saving: boolean;
  statusMessage: string | null;
  authFallbackUrl: string | null;
  onChangeSort: (s: 'combatPower' | 'abyssFloor') => void;
  onSaveAndRank: () => void;
  onSignOut: () => void;
  onClose: () => void;
}

export const LeaderboardModal: React.FC<LeaderboardModalProps> = ({
  userEmail,
  currentUid,
  sortBy,
  rows,
  saving,
  statusMessage,
  authFallbackUrl,
  onChangeSort,
  onSaveAndRank,
  onSignOut,
  onClose,
}) => {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-3 bg-black/80">
      <div className="w-full max-w-3xl max-h-[88vh] pixel-panel flex flex-col overflow-hidden">
        <div className="p-4 border-b border-cyan-400/30 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-300" />
            <div>
              <h2 className="text-lg font-bold text-amber-200">諸天萬界排行榜・雲端道果</h2>
              <div className="text-[11px] text-slate-300">
                {userEmail ? `已登入：${userEmail}` : '尚未登入・點擊存檔即可用 Google 帳號同步上榜'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {userEmail && (
              <button
                type="button"
                onClick={onSignOut}
                className="pixel-btn px-2.5 py-1.5 text-xs text-slate-300 flex items-center gap-1 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>登出</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="pixel-btn p-1.5 text-slate-200 cursor-pointer"
              aria-label="關閉排行榜"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-4 flex flex-col gap-3 overflow-y-auto">
          {/* Save & Rank Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onChangeSort('combatPower')}
                className={`pixel-btn px-3 py-1.5 text-xs cursor-pointer ${
                  sortBy === 'combatPower' ? 'border-amber-400 text-amber-200' : 'text-slate-300'
                }`}
              >
                戰力總榜
              </button>
              <button
                type="button"
                onClick={() => onChangeSort('abyssFloor')}
                className={`pixel-btn px-3 py-1.5 text-xs cursor-pointer ${
                  sortBy === 'abyssFloor' ? 'border-rose-400 text-rose-200' : 'text-slate-300'
                }`}
              >
                無盡深淵榜
              </button>
            </div>

            <button
              type="button"
              disabled={saving}
              onClick={onSaveAndRank}
              className="pixel-btn pixel-btn-gold px-4 py-1.5 text-xs font-bold text-amber-100 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <CloudUpload className="w-4 h-4" />
              <span>
                {saving
                  ? '同步中...'
                  : userEmail
                  ? '立即雲端存檔 & 更新名次'
                  : 'Google 登入存檔並上榜'}
              </span>
            </button>
          </div>

          {statusMessage && (
            <div className="p-2.5 border border-cyan-400/50 bg-cyan-950/40 text-xs text-cyan-200 flex flex-wrap items-center justify-between gap-2">
              <span>{statusMessage}</span>
              {authFallbackUrl && (
                <a
                  href={authFallbackUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline text-amber-300 inline-flex items-center gap-1 font-bold"
                >
                  在新視窗開啟以登入 Google
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          )}

          {!userEmail ? (
            <div className="p-8 text-center border border-dashed border-cyan-500/40 bg-[#0b1222]">
              <div className="text-sm text-cyan-200 font-bold">登入 Google 帳號以檢視全服諸天榜單</div>
              <p className="text-xs text-slate-400 mt-1">
                你的角色境界、裝備強化、詞條構築與深淵層數將安全同步至雲端，換手機也能無縫續玩。
              </p>
            </div>
          ) : rows.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400 border border-dashed border-slate-700">
              榜單尚無人登頂——點擊上方「立即雲端存檔 & 更新名次」搶下諸天第一人！
            </div>
          ) : (
            <div className="space-y-1.5">
              {rows.map((row, i) => {
                const realm = REALMS[row.realmIndex] ?? REALMS[0];
                const sys = SYSTEM_MAP[row.systemId] ?? SYSTEM_MAP.drop;
                const isMe = row.ownerId === currentUid;
                return (
                  <div
                    key={row.ownerId}
                    className={`p-2.5 border flex items-center justify-between gap-2 text-xs ${
                      isMe
                        ? 'border-amber-400 bg-amber-500/15'
                        : 'border-slate-800 bg-[#0c1324]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-7 text-center font-pixel-en text-xs ${
                          i === 0
                            ? 'text-amber-300'
                            : i === 1
                            ? 'text-slate-200'
                            : i === 2
                            ? 'text-orange-400'
                            : 'text-slate-500'
                        }`}
                      >
                        #{i + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="font-bold text-white truncate">
                          {row.displayName}{' '}
                          {isMe && <span className="text-amber-300 text-[10px]">（我）</span>}
                        </div>
                        <div className="text-[11px] flex items-center gap-2 mt-0.5">
                          <span style={{ color: realm.color }}>{realm.name}</span>
                          <span style={{ color: sys.accent }}>
                            {sys.shortName} Lv.{row.systemLevel}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-amber-300 font-bold">
                        戰力 {row.combatPower.toLocaleString()}
                      </div>
                      <div className="text-[11px] text-rose-300">
                        深淵第 {row.abyssFloor} 層 · {row.totalKills.toLocaleString()} 殺
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
