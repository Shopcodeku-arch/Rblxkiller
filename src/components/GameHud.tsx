import React from 'react';
import {
  Crosshair,
  Flashlight,
  Hand,
  Heart,
  LogOut,
  MousePointer,
  Shield,
  Skull,
  Swords,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { HudSnapshot, KILLER_SKILLS, ToastMessage } from '../types/game';

interface GameHudProps {
  hud: HudSnapshot;
  toasts: ToastMessage[];
  muted: boolean;
  onToggleMute: () => void;
  onToggleFlashlight: () => void;
  onInteract: () => void;
  onTapGen: () => void;
  onCancelGen: () => void;
  onTapStruggle: () => void;
  onAttack: () => void;
  onSkill: () => void;
  onChoke: () => void;
  onLockPointer: () => void;
  onLeaveMatch: () => void;
}

function formatTime(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem < 10 ? '0' : ''}${rem}`;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  toasts,
  muted,
  onToggleMute,
  onToggleFlashlight,
  onInteract,
  onTapGen,
  onCancelGen,
  onTapStruggle,
  onAttack,
  onSkill,
  onChoke,
  onLockPointer,
  onLeaveMatch,
}) => {
  const skill = KILLER_SKILLS[hud.killerClass.skill];

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-4">
      {/* Heartbeat Danger Vignette */}
      {hud.heartLevel > 0.12 && (
        <div
          className="pointer-events-none fixed inset-0 transition-opacity duration-150"
          style={{
            boxShadow: `inset 0 0 110px rgba(220, 30, 45, ${0.15 + hud.heartLevel * 0.55})`,
          }}
        />
      )}

      {/* Killer Blinded Flash Overlay */}
      {hud.role === 'KILLER' && hud.blindedSeconds > 0 && (
        <div
          className="pointer-events-none fixed inset-0 z-30 flex items-center justify-center bg-[#fff8dc]"
          style={{ opacity: Math.min(0.88, hud.blindedSeconds * 0.45) }}
        >
          <span className="rounded-xl bg-[#1a0508]/90 px-5 py-2 text-sm font-black uppercase tracking-widest text-[#ffc83c]">
            SILAU OLEH SENTER!
          </span>
        </div>
      )}

      {/* TOP BAR (Minimal, never blocks center 3D scene) */}
      <div className="relative z-20 flex flex-wrap items-start justify-between gap-2">
        {/* Top-Left: Role + Squad Status */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-2 rounded-xl border border-[#e83e28]/35 bg-[#1a0508]/90 px-3 py-1.5">
            {hud.role === 'KILLER' ? (
              <Skull className="h-4 w-4 text-[#e83e28]" />
            ) : (
              <Shield className="h-4 w-4 text-[#3cd278]" />
            )}
            <span className="text-xs font-black tracking-wider text-[#faf1e8]">
              {hud.role === 'KILLER' ? hud.killerClass.name.toUpperCase() : 'SURVIVOR'}
            </span>
            <span className="text-[11px] text-[#d6aaa0]">· {hud.mapName}</span>
          </div>

          <div className="flex flex-wrap gap-1">
            {hud.survivorsStatus.map((s) => (
              <div
                key={s.id}
                className={`rounded-lg border px-2 py-0.5 text-[11px] font-bold ${
                  s.dead
                    ? 'border-[#e83e28]/30 bg-[#1a0508]/85 text-[#886266] line-through'
                    : s.downed
                      ? 'border-[#e83e28] bg-[#4a0c14]/90 text-[#ff8a8a]'
                      : 'border-[#3cd278]/30 bg-[#1a0508]/85 text-[#faf1e8]'
                }`}
              >
                {s.name} {s.dead ? '✕' : s.downed ? 'SOS' : `${s.hp}`}
              </div>
            ))}
          </div>
        </div>

        {/* Top-Center: Night / Headstart Timer */}
        <div className="flex flex-col items-center rounded-xl border border-[#ffc83c]/40 bg-[#1a0508]/92 px-4 py-1.5 text-center">
          {hud.phase === 'HIDING' ? (
            <>
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#ffc83c]">
                Fase Bersembunyi
              </span>
              <span className="text-base font-black text-[#faf1e8]">
                Killer keluar: {Math.ceil(hud.headstartRemaining)}d
              </span>
            </>
          ) : (
            <>
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#ffc83c]">
                Perbaiki Jeep
              </span>
              <span className="text-lg font-black tabular-nums text-[#faf1e8]">
                {formatTime(hud.dawnRemaining)}
              </span>
            </>
          )}
        </div>

        {/* Top-Right: Jeep Repair Summary */}
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#e83e28]/35 bg-[#1a0508]/90 px-3.5 py-1.5 text-xs font-bold">
          <span className={hud.carEngine ? 'text-[#3cd278]' : 'text-[#46d7ff]'}>
            {hud.carEngine ? '✓ Mesin' : 'Mesin'}
          </span>
          <span className={hud.carFuel ? 'text-[#3cd278]' : 'text-[#ff8232]'}>
            {hud.carFuel ? '✓ Bensin' : 'Bensin'}
          </span>
          <span className={hud.carTire ? 'text-[#3cd278]' : 'text-[#69eb91]'}>
            {hud.carTire ? '✓ Ban' : 'Ban'}
          </span>
          <span className="text-[#faf1e8]">
            · Hidup {hud.aliveSurvivors}/{hud.totalSurvivors}
          </span>
        </div>
      </div>

      {/* CENTER OVERLAYS (Only active during banners, skill-check, struggle, or interact prompt) */}
      <div className="relative z-20 flex flex-col items-center justify-center gap-3">
        {/* Phase / Event Banner */}
        {hud.banner && (
          <div
            className={`rounded-2xl border px-6 py-3 text-center shadow-2xl ${
              hud.banner.tone === 'killer'
                ? 'border-[#e83e28] bg-[#2a070c]/95'
                : 'border-[#3cd278] bg-[#0f291b]/95'
            }`}
          >
            <div className="text-xl font-black uppercase tracking-widest text-[#faf1e8]">
              {hud.banner.title}
            </div>
            <div className="mt-0.5 text-xs font-semibold text-[#d6aaa0]">{hud.banner.sub}</div>
          </div>
        )}

        {/* Toast Stack */}
        {toasts.length > 0 && (
          <div className="flex flex-col items-center gap-1.5">
            {toasts.slice(-3).map((t) => (
              <div
                key={t.id}
                className={`rounded-lg border px-3.5 py-1 text-xs font-bold shadow ${
                  t.kind === 'good'
                    ? 'border-[#3cd278]/60 bg-[#122e1f]/95 text-[#3cd278]'
                    : t.kind === 'bad'
                      ? 'border-[#e83e28]/70 bg-[#3c0a11]/95 text-[#ff9494]'
                      : 'border-[#ffc83c]/40 bg-[#1a0508]/95 text-[#faf1e8]'
                }`}
              >
                {t.text}
              </div>
            ))}
          </div>
        )}

        {/* Engine Skill-Check Minigame */}
        {hud.genChallenge.active && (
          <div className="pointer-events-auto w-full max-w-sm rounded-2xl border-2 border-[#ffc83c] bg-[#1a0508]/95 p-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black uppercase tracking-wider text-[#ffc83c]">
                Pasang Mesin Jeep ({hud.genChallenge.hits}/{hud.genChallenge.totalHits})
              </span>
              <button
                onClick={onCancelGen}
                className="rounded bg-[#400a10] px-2 py-0.5 text-[11px] font-bold text-[#d6aaa0] hover:text-white"
              >
                Batal [Esc]
              </button>
            </div>
            <div className="relative mt-3 h-7 w-full overflow-hidden rounded-lg bg-[#2e1014]">
              <div
                className="absolute top-0 bottom-0 bg-[#3cd278]"
                style={{
                  left: `${hud.genChallenge.zoneStart * 100}%`,
                  width: `${hud.genChallenge.zoneWidth * 100}%`,
                }}
              />
              <div
                className="absolute top-0 bottom-0 w-1.5 -translate-x-1/2 bg-white shadow"
                style={{ left: `${hud.genChallenge.needlePos * 100}%` }}
              />
            </div>
            <button
              onClick={onTapGen}
              className="mt-3 w-full rounded-xl bg-[#ffc83c] py-2 text-xs font-black uppercase tracking-wider text-[#1a0508] hover:bg-[#ffd566]"
            >
              TEKAN DI ZONA HIJAU! [SPACE]
            </button>
          </div>
        )}

        {/* Struggle Duel (Adu Kekuatan / Cekik) */}
        {hud.struggle.active && (
          <div className="pointer-events-auto w-full max-w-sm rounded-2xl border-2 border-[#e83e28] bg-[#24060a]/95 p-4 shadow-2xl">
            <div className="text-center text-sm font-black uppercase tracking-wider text-[#ffc83c]">
              ADU KEKUATAN! ({hud.struggle.remaining.toFixed(1)}d)
            </div>
            <div className="mt-2 h-5 w-full overflow-hidden rounded-lg bg-[#e83e28]">
              <div
                className="h-full bg-[#3cd278] transition-all duration-75"
                style={{ width: `${hud.struggle.score}%` }}
              />
            </div>
            <button
              onClick={onTapStruggle}
              className="mt-3 w-full rounded-xl bg-[#ffc83c] py-2.5 text-sm font-black uppercase tracking-wider text-[#1a0508] active:scale-95"
            >
              {hud.role === 'SURVIVOR' ? 'BERONTAK! TAP [SPACE]' : 'TEKAN TERUS! TAP [SPACE]'}
            </button>
          </div>
        )}

        {/* Downed / Dead Notice */}
        {hud.downed && !hud.dead && (
          <div className="rounded-xl border border-[#e83e28] bg-[#3c0a11]/95 px-4 py-2 text-center">
            <div className="text-xs font-black uppercase tracking-wider text-[#ff8a8a]">
              KAMU SEKARAT! ({Math.ceil(hud.bleedoutRemaining)} dtk)
            </div>
            <div className="text-[11px] text-[#d6aaa0]">Menunggu rekan untuk melakukan revive...</div>
          </div>
        )}

        {hud.dead && (
          <div className="rounded-xl border border-[#e83e28] bg-[#1a0508]/95 px-5 py-2.5 text-center">
            <div className="text-sm font-black uppercase tracking-wider text-[#e83e28]">
              KAMU TERELIMINASI
            </div>
            <div className="text-xs text-[#d6aaa0]">Menunggu ronde berakhir...</div>
          </div>
        )}

        {/* Contextual Interact Button */}
        {hud.prompt && !hud.genChallenge.active && !hud.struggle.active && (
          <button
            onClick={onInteract}
            className="pointer-events-auto flex items-center gap-2 rounded-xl border border-[#ffc83c] bg-[#2a070c]/95 px-4 py-2 text-xs font-black text-[#faf1e8] shadow-lg transition hover:bg-[#400a10]"
          >
            <Hand className="h-4 w-4 text-[#ffc83c]" />
            <span>{hud.prompt.label}</span>
            {hud.prompt.subLabel && (
              <span className="text-[11px] text-[#3cd278]">({hud.prompt.subLabel})</span>
            )}
          </button>
        )}
      </div>

      {/* BOTTOM COMPACT CONTROL DOCK */}
      <div className="relative z-20 flex justify-center">
        <div className="pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-2 rounded-2xl border border-[#e83e28]/35 bg-[#1a0508]/92 px-3.5 py-2.5 shadow-2xl">
          {/* HP (Survivor) */}
          {hud.role === 'SURVIVOR' && (
            <div className="flex items-center gap-2 rounded-xl bg-[#2a070c] px-3 py-1.5">
              <Heart className="h-4 w-4 text-[#e83e28]" />
              <div className="w-20">
                <div className="flex justify-between text-[10px] font-bold">
                  <span>HP</span>
                  <span>{hud.hp}</span>
                </div>
                <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-full bg-[#4a1219]">
                  <div
                    className="h-full bg-[#e83e28]"
                    style={{ width: `${Math.max(0, (hud.hp / hud.maxHp) * 100)}%` }}
                  />
                </div>
              </div>
            </div>
          )}

          {/* Carried Car Part Indicator */}
          {hud.role === 'SURVIVOR' && hud.heldPart && (
            <div className="flex items-center gap-1.5 rounded-xl border border-[#ffc83c]/50 bg-[#3a260a] px-3 py-1.5 text-xs font-black text-[#ffc83c]">
              <span>
                Bawa:{' '}
                {hud.heldPart === 'engine'
                  ? 'Mesin'
                  : hud.heldPart === 'fuel'
                    ? 'Bensin'
                    : 'Ban'}
              </span>
            </div>
          )}

          {/* Stamina (Survivor only; no % numbers) */}
          {hud.role === 'SURVIVOR' && (
            <div className="flex items-center gap-2 rounded-xl bg-[#2a070c] px-3 py-1.5">
              <Zap className="h-4 w-4 text-[#ffc83c]" />
              <div className="w-24">
                <div className="text-center text-[10px] font-bold tracking-wider">
                  {hud.sprinting ? 'BERLARI' : hud.stamina <= 5 ? 'KELELAHAN' : 'STAMINA'}
                </div>
                <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-full bg-[#3a2810]">
                  <div
                    className={`h-full transition-colors ${
                      hud.stamina / Math.max(1, hud.staminaMax) > 0.45
                        ? 'bg-[#3cd278]'
                        : hud.stamina / Math.max(1, hud.staminaMax) > 0.2
                          ? 'bg-[#ffc83c]'
                          : 'bg-[#e83e28]'
                    }`}
                    style={{
                      width: `${Math.max(0, (hud.stamina / Math.max(1, hud.staminaMax)) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            </div>
          )}

          {/* Survivor Flashlight Toggle */}
          {hud.role === 'SURVIVOR' && (
            <button
              onClick={onToggleFlashlight}
              className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                hud.flashOn
                  ? 'border-[#ffc83c] bg-[#4a3610] text-[#ffc83c]'
                  : 'border-[#e83e28]/25 bg-[#2a070c] text-[#d6aaa0]'
              }`}
            >
              <Flashlight className="h-4 w-4" />
              <span>Senter [F] · {hud.flashBattery}%</span>
            </button>
          )}

          {/* Killer Combat Actions */}
          {hud.role === 'KILLER' && (
            <>
              <button
                onClick={onAttack}
                disabled={hud.phase === 'HIDING' || hud.attackCooldown > 0}
                className="flex items-center gap-1.5 rounded-xl bg-[#e83e28] px-3.5 py-1.5 text-xs font-black text-white transition hover:bg-[#f24d38] disabled:bg-[#3a1217] disabled:text-[#d6aaa0]/60"
              >
                <Swords className="h-4 w-4" />
                {hud.attackCooldown > 0
                  ? `${hud.attackCooldown.toFixed(1)}d`
                  : 'Serang [Space]'}
              </button>

              <button
                onClick={onSkill}
                disabled={hud.phase === 'HIDING' || hud.skillCooldown > 0}
                className="flex items-center gap-1.5 rounded-xl border border-[#ffc83c]/50 bg-[#400a10] px-3 py-1.5 text-xs font-black text-[#ffc83c] transition hover:bg-[#580e14] disabled:opacity-50"
              >
                <Crosshair className="h-4 w-4" />
                {hud.skillCooldown > 0
                  ? `${skill.shortName} (${hud.skillCooldown.toFixed(0)}d)`
                  : `${skill.shortName} [Q]`}
              </button>

              <button
                onClick={onChoke}
                disabled={hud.phase === 'HIDING' || hud.chokeCooldown > 0}
                className="flex items-center gap-1.5 rounded-xl border border-[#e83e28]/50 bg-[#400a10] px-3 py-1.5 text-xs font-black text-[#faf1e8] transition hover:bg-[#580e14] disabled:opacity-50"
              >
                <Hand className="h-4 w-4 text-[#e83e28]" />
                {hud.chokeCooldown > 0
                  ? `Cekik (${hud.chokeCooldown.toFixed(0)}d)`
                  : 'Cekik [R]'}
              </button>
            </>
          )}

          {/* Pointer Lock Camera Button */}
          {!hud.isPointerLocked && (
            <button
              onClick={onLockPointer}
              className="hidden items-center gap-1.5 rounded-xl border border-[#e83e28]/25 bg-[#2a070c] px-3 py-1.5 text-xs font-bold text-[#d6aaa0] hover:text-white sm:flex"
            >
              <MousePointer className="h-3.5 w-3.5" />
              Kunci Mouse
            </button>
          )}

          <button
            onClick={onToggleMute}
            aria-label={muted ? 'Nyalakan Audio' : 'Matikan Audio'}
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#e83e28]/25 bg-[#2a070c] text-[#faf1e8] hover:bg-[#400a10]"
          >
            {muted ? <VolumeX className="h-4 w-4 text-[#e83e28]" /> : <Volume2 className="h-4 w-4" />}
          </button>

          <button
            onClick={onLeaveMatch}
            className="flex items-center gap-1 rounded-xl border border-[#e83e28]/35 bg-[#400a10] px-3 py-1.5 text-xs font-bold text-[#ff9494] hover:bg-[#580e14]"
          >
            <LogOut className="h-3.5 w-3.5" />
            Keluar
          </button>
        </div>
      </div>
    </div>
  );
};
