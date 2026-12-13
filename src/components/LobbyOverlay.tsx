import React, { useState } from 'react';
import {
  BookOpen,
  Coins,
  Crown,
  Dices,
  Download,
  Flame,
  Gift,
  Play,
  Shield,
  ShoppingBag,
  Skull,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  BUILTIN_CODES,
  KILLER_CLASSES,
  KILLER_SKILLS,
  KillerClassDef,
  MAPS,
  MapId,
  PlayerProfile,
  RoleType,
  SHOP_ITEMS,
  ShopItem,
} from '../types/game';
import { kvsAudio } from '../audio/kvsAudio';

interface LobbyOverlayProps {
  profile: PlayerProfile;
  selectedMap: MapId;
  onSelectMap: (map: MapId) => void;
  selectedKiller: KillerClassDef;
  onSelectKiller: (cls: KillerClassDef) => void;
  onStartMatch: (role: RoleType) => void;
  onBuyOrEquip: (item: ShopItem) => void;
  onRedeemCode: (code: string) => { ok: boolean; msg: string };
}

export const LobbyOverlay: React.FC<LobbyOverlayProps> = ({
  profile,
  selectedMap,
  onSelectMap,
  selectedKiller,
  onSelectKiller,
  onStartMatch,
  onBuyOrEquip,
  onRedeemCode,
}) => {
  const [roleChoice, setRoleChoice] = useState<RoleType>('SURVIVOR');
  const [modal, setModal] = useState<'shop' | 'guide' | 'redeem' | null>(null);
  const [shopTab, setShopTab] = useState<'Boost' | 'Gelar' | 'Warna'>('Boost');
  const [codeInput, setCodeInput] = useState('');
  const [codeMsg, setCodeMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [gachaSpinning, setGachaSpinning] = useState(false);
  const [gachaLabel, setGachaLabel] = useState<string | null>(null);
  const [muted, setMuted] = useState(kvsAudio.isMuted());

  const handleToggleMute = () => {
    const next = !muted;
    kvsAudio.setMuted(next);
    setMuted(next);
    if (!next) kvsAudio.playUiClick();
  };

  const handleGachaPlay = () => {
    if (gachaSpinning) return;
    kvsAudio.playUiClick();
    setGachaSpinning(true);
    const finalRole: RoleType = Math.random() < 0.38 ? 'KILLER' : 'SURVIVOR';
    let ticks = 0;
    const interval = window.setInterval(() => {
      ticks += 1;
      setGachaLabel(ticks % 2 === 0 ? 'SURVIVOR' : 'KILLER');
      kvsAudio.playUiClick();
      if (ticks >= 10) {
        window.clearInterval(interval);
        setGachaLabel(finalRole);
        window.setTimeout(() => {
          setGachaSpinning(false);
          setGachaLabel(null);
          onStartMatch(finalRole);
        }, 650);
      }
    }, 110);
  };

  const handleCodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = onRedeemCode(codeInput);
    setCodeMsg({ text: res.msg, ok: res.ok });
    if (res.ok) setCodeInput('');
  };

  return (
    <div className="relative w-full h-full overflow-y-auto bg-[#160508] text-[#faf1e8]">
      {/* Subtle atmospheric radial gradient background */}
      <div
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 15%, rgba(232, 62, 40, 0.16), rgba(22, 5, 8, 0.96) 65%)',
        }}
      />

      <div className="relative z-10 mx-auto flex min-h-full max-w-6xl flex-col justify-between px-4 py-5 sm:px-8">
        {/* Top Bar */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e83e28]/25 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#e83e28] text-white shadow-lg">
              <Skull className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-black tracking-wider text-[#faf1e8] sm:text-2xl">
                  KILLER vs SURVIVOR
                </h1>
                {profile.equippedTitle && (
                  <span
                    className="rounded-md border border-[#ffc83c]/40 bg-[#400a10] px-2 py-0.5 text-xs font-extrabold tracking-wider"
                    style={{ color: profile.equippedColor || '#ffc83c' }}
                  >
                    {profile.equippedTitle}
                  </span>
                )}
              </div>
              <p className="text-xs text-[#d6aaa0]">
                Perbaiki Jeep penjaga hutan yang hancur untuk kabur, atau buru seluruh penyintas!
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-4 rounded-xl border border-[#e83e28]/30 bg-[#2a070c] px-4 py-2 text-xs font-bold">
              <span className="flex items-center gap-1.5 text-[#ffc83c]">
                <Coins className="h-4 w-4" />
                {profile.coins}
              </span>
              <span className="flex items-center gap-1.5 text-[#3cd278]">
                <Trophy className="h-4 w-4" />
                {profile.wins} Menang
              </span>
              <span className="hidden items-center gap-1.5 text-[#e83e28] sm:flex">
                <Skull className="h-4 w-4" />
                {profile.kills} Kill
              </span>
            </div>

            <a
              href="/place.rbxlx"
              download="KillerVsSurvivor.rbxlx"
              className="flex items-center gap-1.5 rounded-xl border border-[#3cd278]/45 bg-[#123020] px-3.5 py-2 text-xs font-extrabold text-[#3cd278] transition hover:bg-[#19422c]"
            >
              <Download className="h-4 w-4" />
              File Studio (.rbxlx)
            </a>

            <button
              onClick={() => {
                kvsAudio.playUiClick();
                setModal('shop');
              }}
              className="flex items-center gap-1.5 rounded-xl border border-[#ffc83c]/40 bg-[#400a10] px-3.5 py-2 text-xs font-bold text-[#ffc83c] transition hover:bg-[#580e14]"
            >
              <ShoppingBag className="h-4 w-4" />
              Shop
            </button>
            <button
              onClick={() => {
                kvsAudio.playUiClick();
                setCodeMsg(null);
                setModal('redeem');
              }}
              className="flex items-center gap-1.5 rounded-xl border border-[#e83e28]/35 bg-[#400a10] px-3.5 py-2 text-xs font-bold text-[#faf1e8] transition hover:bg-[#580e14]"
            >
              <Gift className="h-4 w-4 text-[#e83e28]" />
              Kode
            </button>
            <button
              onClick={() => {
                kvsAudio.playUiClick();
                setModal('guide');
              }}
              className="flex items-center gap-1.5 rounded-xl border border-[#e83e28]/35 bg-[#400a10] px-3.5 py-2 text-xs font-bold text-[#faf1e8] transition hover:bg-[#580e14]"
            >
              <BookOpen className="h-4 w-4 text-[#d6aaa0]" />
              Panduan
            </button>
            <button
              onClick={handleToggleMute}
              aria-label={muted ? 'Nyalakan Suara' : 'Matikan Suara'}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#e83e28]/35 bg-[#400a10] text-[#faf1e8] transition hover:bg-[#580e14]"
            >
              {muted ? <VolumeX className="h-4 w-4 text-[#e83e28]" /> : <Volume2 className="h-4 w-4" />}
            </button>
          </div>
        </header>

        {/* Main Selection Grid */}
        <main className="my-6 grid gap-5 lg:grid-cols-12">
          {/* Left: Map Selection (7 cols) */}
          <section className="flex flex-col gap-4 rounded-2xl border border-[#e83e28]/25 bg-[#24060a] p-5 lg:col-span-7">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-black uppercase tracking-wider text-[#ffc83c]">
                1. Pilih Lokasi Berburu
              </h2>
              <span className="text-xs text-[#d6aaa0]">3 Peta Klasik</span>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              {MAPS.map((m) => {
                const active = selectedMap === m.id;
                return (
                  <button
                    key={m.id}
                    onClick={() => {
                      kvsAudio.playUiClick();
                      onSelectMap(m.id);
                    }}
                    className={`flex flex-col justify-between rounded-xl border p-4 text-left transition ${
                      active
                        ? 'border-[#e83e28] bg-[#4a0c14] shadow-md'
                        : 'border-[#e83e28]/20 bg-[#32080d] hover:border-[#e83e28]/50'
                    }`}
                  >
                    <div>
                      <div
                        className="mb-2 h-1.5 w-10 rounded-full"
                        style={{ backgroundColor: m.accentColor }}
                      />
                      <div className="text-sm font-extrabold text-[#faf1e8]">{m.name}</div>
                      <p className="mt-1 text-xs leading-relaxed text-[#d6aaa0]">{m.sub}</p>
                    </div>
                    <div className="mt-3 text-[11px] font-bold uppercase tracking-wider text-[#ffc83c]">
                      {active ? 'Dipilih' : 'Pilih Peta'}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Killer Class Selector */}
            <div className="mt-2 border-t border-[#e83e28]/20 pt-4">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-black uppercase tracking-wider text-[#ffc83c]">
                  2. Kelas Killer di Peta
                </h2>
                <span className="text-xs text-[#d6aaa0]">
                  {roleChoice === 'KILLER' ? 'Kamu akan memakai kelas ini' : 'Lawan AI di ronde ini'}
                </span>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {KILLER_CLASSES.map((kc) => {
                  const active = selectedKiller.id === kc.id;
                  const sk = KILLER_SKILLS[kc.skill];
                  return (
                    <button
                      key={kc.id}
                      onClick={() => {
                        kvsAudio.playUiClick();
                        onSelectKiller(kc);
                      }}
                      className={`flex items-start gap-3 rounded-xl border p-3 text-left transition ${
                        active
                          ? 'border-[#ffc83c] bg-[#4a0c14]'
                          : 'border-[#e83e28]/20 bg-[#32080d] hover:border-[#e83e28]/45'
                      }`}
                    >
                      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#1a0508] text-[#e83e28]">
                        <Flame className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-black text-[#faf1e8]">{kc.name}</span>
                          <span className="rounded bg-[#1a0508] px-1.5 py-0.5 text-[10px] font-bold text-[#ffc83c]">
                            {sk.shortName}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-[#d6aaa0]">{kc.weaponName}</div>
                        <div className="mt-1 text-[11px] leading-snug text-[#d6aaa0]/80">{sk.desc}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Right: Role & Launch (5 cols) */}
          <section className="flex flex-col justify-between gap-4 rounded-2xl border border-[#e83e28]/25 bg-[#24060a] p-5 lg:col-span-5">
            <div>
              <h2 className="text-sm font-black uppercase tracking-wider text-[#ffc83c]">
                3. Pilih Peran & Mulai
              </h2>
              <div className="mt-3 grid grid-cols-2 gap-3">
                <button
                  onClick={() => {
                    kvsAudio.playUiClick();
                    setRoleChoice('SURVIVOR');
                  }}
                  className={`flex flex-col items-center gap-2 rounded-xl border p-4 text-center transition ${
                    roleChoice === 'SURVIVOR'
                      ? 'border-[#3cd278] bg-[#163624]'
                      : 'border-[#e83e28]/20 bg-[#32080d] hover:border-[#3cd278]/50'
                  }`}
                >
                  <Shield className="h-7 w-7 text-[#3cd278]" />
                  <span className="text-sm font-black tracking-wide">SURVIVOR</span>
                  <span className="text-[11px] text-[#d6aaa0]">
                    Cari Mesin, Bensin & Ban lalu nyalakan Jeep untuk kabur
                  </span>
                </button>

                <button
                  onClick={() => {
                    kvsAudio.playUiClick();
                    setRoleChoice('KILLER');
                  }}
                  className={`flex flex-col items-center gap-2 rounded-xl border p-4 text-center transition ${
                    roleChoice === 'KILLER'
                      ? 'border-[#e83e28] bg-[#4f0e16]'
                      : 'border-[#e83e28]/20 bg-[#32080d] hover:border-[#e83e28]/60'
                  }`}
                >
                  <Skull className="h-7 w-7 text-[#e83e28]" />
                  <span className="text-sm font-black tracking-wide">KILLER</span>
                  <span className="text-[11px] text-[#d6aaa0]">
                    Buru 4 penyintas dengan skill & cekikan
                  </span>
                </button>
              </div>

              {/* Active Perks Summary */}
              <div className="mt-4 rounded-xl border border-[#e83e28]/20 bg-[#1a0508] p-3.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#d6aaa0]">
                  Perlengkapan Aktif
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {profile.owned.filter((id) => !id.startsWith('title_') && !id.startsWith('color_'))
                    .length === 0 ? (
                    <span className="text-xs text-[#d6aaa0]/70">
                      Belum ada boost. Kunjungi Shop untuk membeli perk!
                    </span>
                  ) : (
                    profile.owned
                      .filter((id) => !id.startsWith('title_') && !id.startsWith('color_'))
                      .map((id) => {
                        const it = SHOP_ITEMS.find((s) => s.id === id);
                        return it ? (
                          <span
                            key={id}
                            className="rounded-md bg-[#400a10] px-2 py-1 text-[11px] font-bold text-[#ffc83c]"
                          >
                            {it.name}
                          </span>
                        ) : null;
                      })
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2.5">
              <button
                onClick={() => {
                  kvsAudio.playUiClick();
                  onStartMatch(roleChoice);
                }}
                disabled={gachaSpinning}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#e83e28] py-3.5 text-sm font-black uppercase tracking-wider text-white shadow-lg transition hover:bg-[#f24d38] disabled:opacity-60"
              >
                <Play className="h-4 w-4 fill-current" />
                Masuk Sebagai {roleChoice}
              </button>

              <button
                onClick={handleGachaPlay}
                disabled={gachaSpinning}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#ffc83c]/40 bg-[#400a10] py-2.5 text-xs font-extrabold uppercase tracking-wider text-[#ffc83c] transition hover:bg-[#580e14]"
              >
                <Dices className="h-4 w-4" />
                {gachaSpinning ? `Mengacak Peran: ${gachaLabel}` : 'Gacha Peran Acak'}
              </button>
            </div>
          </section>
        </main>

        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e83e28]/20 pt-3 text-[11px] text-[#d6aaa0]/80">
          <span>Kontrol: WASD Gerak · Shift Sprint · Mouse/Drag Kamera · E Interaksi</span>
          <span>F Senter (Survivor) · Klik/Space Serang · Q Skill · R Cekik (Killer)</span>
        </footer>
      </div>

      {/* SHOP MODAL */}
      {modal === 'shop' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="flex max-h-[88vh] w-full max-w-2xl flex-col rounded-2xl border border-[#e83e28]/40 bg-[#2a070c] p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#e83e28]/25 pb-3">
              <div className="flex items-center gap-2">
                <ShoppingBag className="h-5 w-5 text-[#ffc83c]" />
                <h3 className="text-base font-black uppercase tracking-wider">Toko Perlengkapan</h3>
              </div>
              <div className="flex items-center gap-3">
                <span className="flex items-center gap-1 rounded-lg bg-[#1a0508] px-3 py-1 text-xs font-bold text-[#ffc83c]">
                  <Coins className="h-3.5 w-3.5" />
                  {profile.coins}
                </span>
                <button
                  onClick={() => setModal(null)}
                  className="rounded-lg bg-[#400a10] p-1.5 text-[#d6aaa0] hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="my-3 flex gap-2">
              {(['Boost', 'Gelar', 'Warna'] as const).map((tab) => (
                <button
                  key={tab}
                  onClick={() => {
                    kvsAudio.playUiClick();
                    setShopTab(tab);
                  }}
                  className={`rounded-lg px-4 py-1.5 text-xs font-bold transition ${
                    shopTab === tab
                      ? 'bg-[#e83e28] text-white'
                      : 'bg-[#400a10] text-[#d6aaa0] hover:bg-[#580e14]'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>

            <div className="grid gap-3 overflow-y-auto pr-1 sm:grid-cols-2">
              {SHOP_ITEMS.filter((it) => it.cat === shopTab).map((item) => {
                const owned = profile.owned.includes(item.id);
                const equipped =
                  (item.title && profile.equippedTitle === item.title) ||
                  (item.color && profile.equippedColor === item.color);
                const canAfford = profile.coins >= item.price;

                return (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between rounded-xl border border-[#e83e28]/25 bg-[#3c0a11] p-3.5"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="text-sm font-extrabold"
                          style={{ color: item.color || '#faf1e8' }}
                        >
                          {item.name}
                        </span>
                        {item.title && <Crown className="h-4 w-4 text-[#ffc83c]" />}
                      </div>
                      <p className="mt-1 text-xs text-[#d6aaa0]">{item.desc}</p>
                    </div>
                    <button
                      onClick={() => {
                        kvsAudio.playUiClick();
                        onBuyOrEquip(item);
                      }}
                      disabled={!owned && !canAfford}
                      className={`mt-3 w-full rounded-lg py-2 text-xs font-black uppercase tracking-wider transition ${
                        equipped
                          ? 'bg-[#3cd278] text-[#091c11]'
                          : owned
                            ? 'bg-[#580e14] text-[#ffc83c] hover:bg-[#6e131b]'
                            : canAfford
                              ? 'bg-[#ffc83c] text-[#1a0508] hover:bg-[#ffd566]'
                              : 'bg-[#24060a] text-[#d6aaa0]/40 cursor-not-allowed'
                      }`}
                    >
                      {equipped ? 'Terpasang' : owned ? 'Pasang' : `Beli · ${item.price} Coins`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* REDEEM CODE MODAL */}
      {modal === 'redeem' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#e83e28]/40 bg-[#2a070c] p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#e83e28]/25 pb-3">
              <div className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-[#ffc83c]" />
                <h3 className="text-base font-black uppercase tracking-wider">Tukar Kode Hadiah</h3>
              </div>
              <button
                onClick={() => setModal(null)}
                className="rounded-lg bg-[#400a10] p-1.5 text-[#d6aaa0] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCodeSubmit} className="mt-4 flex flex-col gap-3">
              <input
                type="text"
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                placeholder="Contoh: KILLER2026"
                className="w-full rounded-xl border border-[#e83e28]/40 bg-[#1a0508] px-3.5 py-2.5 text-sm font-bold uppercase tracking-wider text-[#faf1e8] outline-none focus:border-[#ffc83c]"
              />
              {codeMsg && (
                <div
                  className={`rounded-lg px-3 py-2 text-xs font-bold ${
                    codeMsg.ok ? 'bg-[#163624] text-[#3cd278]' : 'bg-[#4f0e16] text-[#ff8585]'
                  }`}
                >
                  {codeMsg.text}
                </div>
              )}
              <button
                type="submit"
                className="rounded-xl bg-[#ffc83c] py-2.5 text-xs font-black uppercase tracking-wider text-[#1a0508] hover:bg-[#ffd566]"
              >
                Klaim Kode
              </button>
              <div className="text-[11px] text-[#d6aaa0]">
                Kode tersedia: {Object.keys(BUILTIN_CODES).join(', ')}
              </div>
            </form>
          </div>
        </div>
      )}

      {/* GUIDE MODAL */}
      {modal === 'guide' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="max-h-[86vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-[#e83e28]/40 bg-[#2a070c] p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#e83e28]/25 pb-3">
              <div className="flex items-center gap-2">
                <BookOpen className="h-5 w-5 text-[#ffc83c]" />
                <h3 className="text-base font-black uppercase tracking-wider">Panduan Bermain</h3>
              </div>
              <button
                onClick={() => setModal(null)}
                className="rounded-lg bg-[#400a10] p-1.5 text-[#d6aaa0] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3 text-xs leading-relaxed text-[#faf1e8]">
              <div className="rounded-xl bg-[#3c0a11] p-3">
                <div className="font-black text-[#3cd278]">MISI SURVIVOR (PERBAIKI JEEP)</div>
                <p className="mt-1 text-[#d6aaa0]">
                  Jeep penjaga hutan hancur saat menabrak jalanan! Cari 3 komponen yang tersebar
                  (<b>Mesin</b>, <b>Jeriken Bensin</b>, dan <b>Ban Cadangan</b>), bawa dan pasang
                  ke Jeep dekat gerbang. Saat memasang Mesin, tekan zona hijau 3x, lalu nyalakan
                  Jeep untuk kabur! Kelola <b>Stamina</b> saat berlari dan sorotkan <b>Senter [F]</b>{' '}
                  ke wajah Killer.
                </p>
              </div>
              <div className="rounded-xl bg-[#3c0a11] p-3">
                <div className="font-black text-[#e83e28]">TUGAS KILLER</div>
                <p className="mt-1 text-[#d6aaa0]">
                  Killer berjalan konstan (tanpa sprint) dengan kecepatan memburu. Kejar survivor
                  dengan <b>Serang [Klik/Space]</b>, aktifkan skill kelas <b>[Q]</b>, atau lakukan{' '}
                  <b>Cekik [R]</b> untuk memicu duel <i>Adu Kekuatan</i>!
                </p>
              </div>
              <div className="rounded-xl bg-[#3c0a11] p-3">
                <div className="font-black text-[#ffc83c]">KAMERA & GERAK</div>
                <p className="mt-1 text-[#d6aaa0]">
                  Gunakan <b>WASD</b> untuk bergerak, <b>Shift</b> untuk sprint (khusus Survivor),
                  dan klik-geser mouse (atau tombol <i>Kunci Mouse</i>) untuk memutar kamera.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* FULLSCREEN ROLE GACHA OVERLAY */}
      {gachaSpinning && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#07070c] p-6 text-center">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-[#e83e28]" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1 bg-[#e83e28]" />
          <div className="text-xs font-extrabold uppercase tracking-[0.3em] text-[#b4b9ce]">
            MENGUNDI PERAN DI HUTAN TERKUTUK
          </div>
          <div
            className={`mt-6 text-5xl font-black tracking-widest sm:text-7xl ${
              gachaLabel === 'KILLER' ? 'text-[#ff3c46]' : 'text-[#46eb8c]'
            }`}
          >
            {gachaLabel || 'MENGACAK...'}
          </div>
          <div className="mt-4 text-sm font-bold text-[#d6aaa0]">
            Bersiap memasuki arena permainan...
          </div>
        </div>
      )}
    </div>
  );
};
