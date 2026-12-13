import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BUILTIN_CODES,
  HudSnapshot,
  KILLER_CLASSES,
  KillerClassDef,
  MAPS,
  MapId,
  MatchResult,
  PlayerProfile,
  RoleType,
  ShopItem,
  ToastMessage,
} from './types/game';
import { KvSGameEngine } from './game/engine';
import { kvsAudio } from './audio/kvsAudio';
import { LobbyOverlay } from './components/LobbyOverlay';
import { GameHud } from './components/GameHud';
import { ResultModal } from './components/ResultModal';

const STORAGE_KEY = 'kvs_player_profile_v1';

const DEFAULT_PROFILE: PlayerProfile = {
  coins: 100,
  kills: 0,
  wins: 0,
  joins: 0,
  owned: [],
  equippedTitle: '',
  equippedColor: '',
  redeemed: [],
};

function loadProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PROFILE;
    return { ...DEFAULT_PROFILE, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_PROFILE;
  }
}

export const App: React.FC = () => {
  const [profile, setProfile] = useState<PlayerProfile>(loadProfile);
  const [selectedMap, setSelectedMap] = useState<MapId>(MAPS[0].id);
  const [selectedKiller, setSelectedKiller] = useState<KillerClassDef>(KILLER_CLASSES[0]);

  const [screen, setScreen] = useState<'lobby' | 'playing'>('lobby');
  const [activeRole, setActiveRole] = useState<RoleType>('SURVIVOR');
  const [matchKey, setMatchKey] = useState(0);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [result, setResult] = useState<MatchResult | null>(null);
  const [muted, setMuted] = useState(kvsAudio.isMuted());

  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<KvSGameEngine | null>(null);
  const profileRef = useRef(profile);
  profileRef.current = profile;

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
    } catch {
      // ignore storage quota errors
    }
  }, [profile]);

  const pushToast = useCallback((toast: ToastMessage) => {
    setToasts((prev) => [...prev.slice(-4), toast]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== toast.id));
    }, 3400);
  }, []);

  useEffect(() => {
    if (screen !== 'playing' || !mountRef.current) return;

    setResult(null);
    setToasts([]);

    const engine = new KvSGameEngine(
      mountRef.current,
      {
        mapId: selectedMap,
        playerRole: activeRole,
        killerClass: selectedKiller,
        profile: profileRef.current,
      },
      {
        onHudUpdate: (snap) => setHud(snap),
        onToast: pushToast,
        onMatchEnd: (res) => {
          setResult(res);
          setProfile((prev) => ({
            ...prev,
            coins: prev.coins + res.coinsEarned,
            kills: prev.kills + (res.playerRole === 'KILLER' ? res.kills : 0),
            wins: prev.wins + (res.playerWon ? 1 : 0),
            joins: prev.joins + 1,
          }));
        },
      }
    );
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
      setHud(null);
    };
  }, [screen, matchKey, selectedMap, activeRole, selectedKiller, pushToast]);

  const handleStartMatch = (role: RoleType) => {
    setActiveRole(role);
    setMatchKey((k) => k + 1);
    setScreen('playing');
  };

  const handleBuyOrEquip = (item: ShopItem) => {
    setProfile((prev) => {
      const isOwned = prev.owned.includes(item.id);
      if (!isOwned) {
        if (prev.coins < item.price) return prev;
        return {
          ...prev,
          coins: prev.coins - item.price,
          owned: [...prev.owned, item.id],
          equippedTitle: item.title ?? prev.equippedTitle,
          equippedColor: item.color ?? prev.equippedColor,
        };
      }
      return {
        ...prev,
        equippedTitle: item.title
          ? prev.equippedTitle === item.title
            ? ''
            : item.title
          : prev.equippedTitle,
        equippedColor: item.color
          ? prev.equippedColor === item.color
            ? ''
            : item.color
          : prev.equippedColor,
      };
    });
  };

  const handleRedeemCode = (rawCode: string): { ok: boolean; msg: string } => {
    const code = rawCode.trim().toUpperCase();
    const entry = BUILTIN_CODES[code];
    if (!entry) {
      return { ok: false, msg: 'Kode tidak valid atau sudah kedaluwarsa.' };
    }
    if (profile.redeemed.includes(code)) {
      return { ok: false, msg: 'Kode ini sudah pernah kamu klaim!' };
    }
    setProfile((prev) => ({
      ...prev,
      coins: prev.coins + entry.coins,
      redeemed: [...prev.redeemed, code],
    }));
    kvsAudio.playGenSuccess();
    return { ok: true, msg: `Berhasil! ${entry.label}` };
  };

  const handleToggleMute = () => {
    const next = !muted;
    kvsAudio.setMuted(next);
    setMuted(next);
  };

  if (screen === 'lobby') {
    return (
      <LobbyOverlay
        profile={profile}
        selectedMap={selectedMap}
        onSelectMap={setSelectedMap}
        selectedKiller={selectedKiller}
        onSelectKiller={setSelectedKiller}
        onStartMatch={handleStartMatch}
        onBuyOrEquip={handleBuyOrEquip}
        onRedeemCode={handleRedeemCode}
      />
    );
  }

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#090b12]">
      {/* Isolated WebGL mount container */}
      <div ref={mountRef} className="h-full w-full" />

      {hud && (
        <GameHud
          hud={hud}
          toasts={toasts}
          muted={muted}
          onToggleMute={handleToggleMute}
          onToggleFlashlight={() => engineRef.current?.toggleFlashlight()}
          onInteract={() => engineRef.current?.triggerInteract()}
          onTapGen={() => engineRef.current?.tapGenChallenge()}
          onCancelGen={() => engineRef.current?.cancelGenChallenge()}
          onTapStruggle={() => engineRef.current?.tapStruggle()}
          onAttack={() => engineRef.current?.triggerKillerAttack()}
          onSkill={() => engineRef.current?.triggerKillerSkill()}
          onChoke={() => engineRef.current?.triggerKillerChoke()}
          onLockPointer={() => engineRef.current?.requestPointerLock()}
          onLeaveMatch={() => {
            setScreen('lobby');
            setResult(null);
          }}
        />
      )}

      {result && (
        <ResultModal
          result={result}
          onPlayAgain={() => setMatchKey((k) => k + 1)}
          onBackToLobby={() => {
            setScreen('lobby');
            setResult(null);
          }}
        />
      )}
    </div>
  );
};

export default App;
