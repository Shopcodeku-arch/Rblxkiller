import React from 'react';
import { Coins, Home, RotateCcw, Shield, Skull, Trophy } from 'lucide-react';
import { MatchResult } from '../types/game';
import { kvsAudio } from '../audio/kvsAudio';

interface ResultModalProps {
  result: MatchResult;
  onPlayAgain: () => void;
  onBackToLobby: () => void;
}

export const ResultModal: React.FC<ResultModalProps> = ({
  result,
  onPlayAgain,
  onBackToLobby,
}) => {
  const killerWon = result.winner === 'KILLER';

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4">
      <div className="w-full max-w-md rounded-2xl border-2 border-[#e83e28]/60 bg-[#24060a] p-6 text-center shadow-2xl">
        <div
          className={`mx-auto flex h-14 w-14 items-center justify-center rounded-2xl ${
            killerWon ? 'bg-[#e83e28] text-white' : 'bg-[#3cd278] text-[#091c11]'
          }`}
        >
          {killerWon ? <Skull className="h-8 w-8" /> : <Shield className="h-8 w-8" />}
        </div>

        <h2 className="mt-4 text-2xl font-black uppercase tracking-wider text-[#faf1e8]">
          {killerWon ? 'KILLER MENANG!' : 'SURVIVOR MENANG!'}
        </h2>
        <p className="mt-1 text-sm text-[#d6aaa0]">{result.reason}</p>

        <div className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[#1a0508] px-3 py-1 text-xs font-bold text-[#ffc83c]">
          <Trophy className="h-4 w-4" />
          {result.playerWon ? 'KAMU MENANG RONDE INI!' : 'RONDE SELESAI'}
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2.5 text-left">
          <div className="rounded-xl bg-[#3c0a11] p-3">
            <div className="text-[11px] text-[#d6aaa0]">Koin Didapat</div>
            <div className="mt-0.5 flex items-center gap-1 text-base font-black text-[#ffc83c]">
              <Coins className="h-4 w-4" />+{result.coinsEarned}
            </div>
          </div>
          <div className="rounded-xl bg-[#3c0a11] p-3">
            <div className="text-[11px] text-[#d6aaa0]">Durasi</div>
            <div className="mt-0.5 text-base font-black text-[#faf1e8]">
              {result.durationSeconds} dtk
            </div>
          </div>
          <div className="rounded-xl bg-[#3c0a11] p-3">
            <div className="text-[11px] text-[#d6aaa0]">Misi / Revive</div>
            <div className="mt-0.5 text-base font-black text-[#3cd278]">
              {result.missionsCompleted} Misi · {result.revives} Revive
            </div>
          </div>
          <div className="rounded-xl bg-[#3c0a11] p-3">
            <div className="text-[11px] text-[#d6aaa0]">Eliminasi</div>
            <div className="mt-0.5 text-base font-black text-[#e83e28]">{result.kills} Kill</div>
          </div>
        </div>

        <div className="mt-6 flex gap-3">
          <button
            onClick={() => {
              kvsAudio.playUiClick();
              onPlayAgain();
            }}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#e83e28] py-3 text-xs font-black uppercase tracking-wider text-white hover:bg-[#f24d38]"
          >
            <RotateCcw className="h-4 w-4" />
            Main Lagi
          </button>
          <button
            onClick={() => {
              kvsAudio.playUiClick();
              onBackToLobby();
            }}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-[#e83e28]/40 bg-[#400a10] py-3 text-xs font-black uppercase tracking-wider text-[#faf1e8] hover:bg-[#580e14]"
          >
            <Home className="h-4 w-4" />
            Ke Lobby
          </button>
        </div>
      </div>
    </div>
  );
};
