import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import type { LeaderboardRecord, PersistedProgress, SystemId } from '../game/types';
import { db, handleFirestoreError, OperationType } from './firebase';

function sanitizeDisplayName(name: string): string {
  const cleaned = name.trim().slice(0, 32);
  return cleaned.length > 0 ? cleaned : '無名散修';
}

function clampInt(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, Math.floor(n)));
}

export async function saveProgressToCloud(
  user: User,
  progress: PersistedProgress,
  combatPower: number
): Promise<void> {
  const displayName = sanitizeDisplayName(progress.displayName || user.displayName || '林凡');
  const now = Date.now();

  const playerDoc = {
    ownerId: user.uid,
    displayName,
    systemId: progress.systemId,
    systemLevel: clampInt(progress.systemLevel, 1, 10),
    realmIndex: clampInt(progress.realmIndex, 0, 9),
    level: clampInt(progress.level, 1, 9999),
    exp: clampInt(progress.exp, 0, 1000000000),
    gold: clampInt(progress.gold, 0, 1000000000),
    counterPoints: clampInt(progress.counterPoints, 0, 1000000000),
    enhanceStones: clampInt(progress.enhanceStones, 0, 1000000000),
    totalKills: clampInt(progress.totalKills, 0, 1000000000),
    faceSlaps: clampInt(progress.faceSlaps, 0, 1000000),
    mapIndex: clampInt(progress.mapIndex, 0, 4),
    abyssFloor: clampInt(progress.abyssFloor, 1, 9999),
    combatPower: clampInt(combatPower, 0, 1000000000),
    bonusAtk: clampInt(progress.bonusAtk, 0, 100000000),
    bonusDef: clampInt(progress.bonusDef, 0, 100000000),
    bonusHp: clampInt(progress.bonusHp, 0, 1000000000),
    perksJson: JSON.stringify(progress.perks).slice(0, 3900),
    equippedJson: JSON.stringify(progress.equipped).slice(0, 11800),
    inventoryJson: JSON.stringify(progress.inventory.slice(0, 28)).slice(0, 23500),
    devouredBossesJson: JSON.stringify(progress.devouredBosses.slice(0, 30)).slice(0, 1900),
    updatedAt: now,
  };

  const leaderboardDoc = {
    ownerId: user.uid,
    displayName,
    systemId: progress.systemId,
    systemLevel: clampInt(progress.systemLevel, 1, 10),
    realmIndex: clampInt(progress.realmIndex, 0, 9),
    combatPower: clampInt(combatPower, 0, 1000000000),
    abyssFloor: clampInt(progress.abyssFloor, 1, 9999),
    totalKills: clampInt(progress.totalKills, 0, 1000000000),
    updatedAt: now,
  };

  const playerPath = `players/${user.uid}`;
  try {
    await setDoc(doc(db, 'players', user.uid), playerDoc);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, playerPath);
  }

  const lbPath = `leaderboard/${user.uid}`;
  try {
    await setDoc(doc(db, 'leaderboard', user.uid), leaderboardDoc);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, lbPath);
  }
}

export async function loadProgressFromCloud(user: User): Promise<PersistedProgress | null> {
  const path = `players/${user.uid}`;
  try {
    const snap = await getDoc(doc(db, 'players', user.uid));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      displayName: String(d.displayName || user.displayName || '林凡'),
      systemId: (d.systemId || 'drop') as SystemId,
      systemLevel: Number(d.systemLevel || 1),
      realmIndex: Number(d.realmIndex || 0),
      level: Number(d.level || 1),
      exp: Number(d.exp || 0),
      gold: Number(d.gold || 0),
      counterPoints: Number(d.counterPoints || 0),
      enhanceStones: Number(d.enhanceStones || 0),
      totalKills: Number(d.totalKills || 0),
      faceSlaps: Number(d.faceSlaps || 0),
      mapIndex: Number(d.mapIndex || 0),
      abyssFloor: Number(d.abyssFloor || 1),
      bonusAtk: Number(d.bonusAtk || 0),
      bonusDef: Number(d.bonusDef || 0),
      bonusHp: Number(d.bonusHp || 0),
      perks: safeParseJson(d.perksJson, {}),
      equipped: safeParseJson(d.equippedJson, {}),
      inventory: safeParseJson(d.inventoryJson, []),
      devouredBosses: safeParseJson(d.devouredBossesJson, []),
      updatedAt: Number(d.updatedAt || Date.now()),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export function subscribeLeaderboard(
  sortField: 'combatPower' | 'abyssFloor',
  onData: (rows: LeaderboardRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(collection(db, 'leaderboard'), orderBy(sortField, 'desc'), limit(30));
  return onSnapshot(
    q,
    (snap) => {
      const rows: LeaderboardRecord[] = snap.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          ownerId: String(d.ownerId || docSnap.id),
          displayName: String(d.displayName || '無名散修'),
          systemId: (d.systemId || 'drop') as SystemId,
          systemLevel: Number(d.systemLevel || 1),
          realmIndex: Number(d.realmIndex || 0),
          combatPower: Number(d.combatPower || 0),
          abyssFloor: Number(d.abyssFloor || 1),
          totalKills: Number(d.totalKills || 0),
          updatedAt: Number(d.updatedAt || 0),
        };
      });
      onData(rows);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, 'leaderboard');
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

function safeParseJson<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== 'string') return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}
