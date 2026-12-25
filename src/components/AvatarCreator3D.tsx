import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Coins,
  Crown,
  Lock,
  Pause,
  Play,
  RotateCcw,
  Save,
  Shuffle,
  Sparkles,
} from 'lucide-react';
import type { AvatarConfig3D, Profile } from '@/lib/types';
import { isOwnerProfile } from '@/lib/roles';
import {
  AVATAR_CATEGORIES,
  AVATAR_ITEMS,
  RARITY_STYLES,
  countPaidUnlocked,
  getAvatarItemById,
  getAvatarItemsByCategory,
  isAvatarItemOwned,
  normalizeAvatarConfig,
  type AvatarCategory,
  type AvatarItem3D,
} from '@/lib/avatar3dCatalog';
import { createAvatar3DScene, type AvatarSceneController } from '@/lib/avatar3dScene';

interface AvatarCreator3DProps {
  profile: Profile;
  onBuyAvatarItem: (itemId: string) => Promise<{
    ok: boolean;
    message: string;
    tone: 'success' | 'error';
  }>;
  onSaveAvatarConfig: (config: AvatarConfig3D) => Promise<{
    ok: boolean;
    message: string;
    tone: 'success' | 'error';
  }>;
  onUploadAvatarSnapshot?: (file: File) => Promise<string | null>;
  onBack: () => void;
  embedded?: boolean;
}

function dataUrlToFile(dataUrl: string, filename: string): File {
  const [header, base64] = dataUrl.split(',');
  const mimeMatch = header.match(/:(.*?);/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/png';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new File([bytes], filename, { type: mime });
}

export function AvatarCreator3D({
  profile,
  onBuyAvatarItem,
  onSaveAvatarConfig,
  onUploadAvatarSnapshot,
  onBack,
  embedded = false,
}: AvatarCreator3DProps) {
  const isOwner = isOwnerProfile(profile);
  const dopes = profile.dopes ?? 0;

  const savedConfig = useMemo(
    () => normalizeAvatarConfig(profile.avatar_config),
    [profile.avatar_config],
  );

  const [previewConfig, setPreviewConfig] = useState<AvatarConfig3D>(savedConfig);
  const [category, setCategory] = useState<AvatarCategory>('hair');
  const [dockOpen, setDockOpen] = useState(true);
  const [turntable, setTurntable] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [snapping, setSnapping] = useState(false);
  const [notice, setNotice] = useState<{ text: string; tone: 'success' | 'error' } | null>(null);

  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<AvatarSceneController | null>(null);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    const ctrl = createAvatar3DScene(el, savedConfig);
    sceneRef.current = ctrl;
    return () => {
      ctrl.dispose();
      sceneRef.current = null;
    };
    // Mount once; updates flow through updateConfig
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    sceneRef.current?.updateConfig(previewConfig);
  }, [previewConfig]);

  useEffect(() => {
    sceneRef.current?.setTurntable(turntable);
  }, [turntable]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'h' || e.key === 'H') {
        setDockOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const itemsInCategory = useMemo(() => getAvatarItemsByCategory(category), [category]);
  const selectedItem = useMemo(
    () => getAvatarItemById(previewConfig[category]),
    [previewConfig, category],
  );
  const unlockedStats = useMemo(() => countPaidUnlocked(profile), [profile]);

  const previewHasLockedItem = useMemo(() => {
    return (Object.values(previewConfig) as string[]).some(
      (id) => !isAvatarItemOwned(profile, id),
    );
  }, [previewConfig, profile]);

  const showNotice = (text: string, tone: 'success' | 'error') => {
    setNotice({ text, tone });
  };

  const handleSelectItem = (item: AvatarItem3D) => {
    setPreviewConfig((prev) => ({
      ...prev,
      [item.category]: item.id,
    }));
    setNotice(null);
  };

  const handleBuyOrEquip = async (item: AvatarItem3D) => {
    setBusyId(item.id);
    try {
      const owned = isAvatarItemOwned(profile, item.id);
      if (owned) {
        const nextCfg: AvatarConfig3D = { ...previewConfig, [item.category]: item.id };
        setPreviewConfig(nextCfg);
        const res = await onSaveAvatarConfig(nextCfg);
        showNotice(res.message, res.tone);
        return;
      }
      const res = await onBuyAvatarItem(item.id);
      showNotice(res.message, res.tone);
      if (res.ok) {
        setPreviewConfig((prev) => ({ ...prev, [item.category]: item.id }));
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveLoadout = async () => {
    if (previewHasLockedItem) {
      showNotice('Unlock previewed items with Dopes before saving your loadout.', 'error');
      return;
    }
    setSaving(true);
    try {
      const res = await onSaveAvatarConfig(previewConfig);
      showNotice(res.message, res.tone);
    } finally {
      setSaving(false);
    }
  };

  const handleRandomize = () => {
    const pickRandom = (cat: AvatarCategory) => {
      const list = AVATAR_ITEMS.filter((i) => i.category === cat);
      return list[Math.floor(Math.random() * list.length)].id;
    };
    setPreviewConfig({
      skin: pickRandom('skin'),
      face: pickRandom('face'),
      hair: pickRandom('hair'),
      shirt: pickRandom('shirt'),
      pants: pickRandom('pants'),
      accessory: pickRandom('accessory'),
    });
    showNotice('Preview randomized — unlock paid items with Dopes to save them.', 'success');
  };

  const handleSnapAvatar = async () => {
    if (!sceneRef.current || !onUploadAvatarSnapshot) return;
    setSnapping(true);
    try {
      const dataUrl = sceneRef.current.captureSnapshot();
      const file = dataUrlToFile(dataUrl, `avatar-3d-${Date.now()}.png`);
      const uploadedUrl = await onUploadAvatarSnapshot(file);
      if (uploadedUrl) {
        showNotice('3D avatar snapshot set as your chat profile picture!', 'success');
      } else {
        showNotice('Could not upload avatar snapshot.', 'error');
      }
    } catch {
      showNotice('Failed to capture 3D avatar snapshot.', 'error');
    } finally {
      setSnapping(false);
    }
  };

  const selectedOwned = selectedItem ? isAvatarItemOwned(profile, selectedItem.id) : true;
  const selectedEquipped = selectedItem
    ? savedConfig[selectedItem.category] === selectedItem.id
    : false;
  const canAffordSelected = selectedItem
    ? isOwner || dopes >= selectedItem.price
    : true;

  return (
    <div
      data-testid="avatar-creator-3d"
      className="relative flex-1 min-h-0 w-full overflow-hidden bg-[#0c1712] select-none"
    >
      {/* Dedicated WebGL Mount Container */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Top-Left Minimal Studio Badge */}
      <div className="absolute top-3 left-3 z-20 flex flex-wrap items-center gap-2">
        {!embedded && (
          <button
            type="button"
            onClick={onBack}
            className="h-9 px-3 rounded-xl bg-[#0f1f18]/92 hover:bg-[#193528] border border-emerald-400/30 text-[#eef5ec] text-xs font-semibold flex items-center gap-1.5 shadow-lg transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back</span>
          </button>
        )}

        <div className="h-9 px-3 rounded-xl bg-[#0f1f18]/92 border border-emerald-400/25 flex items-center gap-2 shadow-lg">
          <Sparkles className="w-3.5 h-3.5 text-[#9cfc33]" />
          <span className="text-xs font-extrabold text-[#eef5ec] tracking-wide">3D Avatar Studio</span>
          <span className="text-white/25">·</span>
          <span className="text-[11px] font-semibold text-emerald-300 tabular-nums">
            {unlockedStats.unlocked}/{unlockedStats.total} unlocked
          </span>
        </div>

        <div className="h-9 px-3 rounded-xl bg-[#0f1f18]/92 border border-amber-400/35 flex items-center gap-1.5 shadow-lg">
          {isOwner ? (
            <>
              <Crown className="w-3.5 h-3.5 text-amber-300" />
              <span className="text-xs font-black text-amber-200 tabular-nums">∞ Dopes</span>
            </>
          ) : (
            <>
              <Coins className="w-3.5 h-3.5 text-amber-300" />
              <span className="text-xs font-black text-amber-200 tabular-nums">{dopes} Dopes</span>
            </>
          )}
        </div>
      </div>

      {/* Top-Right Utility Controls (compact, solid opaque backgrounds — no backdrop-blur over WebGL) */}
      <div className="absolute top-4 right-4 z-20 flex flex-wrap items-center justify-end gap-2">
        <button
          type="button"
          onClick={() => setTurntable((t) => !t)}
          title={turntable ? 'Pause turntable' : 'Auto-rotate'}
          className="h-9 w-9 rounded-xl bg-[#0f1f18]/92 hover:bg-[#193528] border border-emerald-400/25 text-[#eef5ec] flex items-center justify-center shadow-lg transition-colors cursor-pointer"
        >
          {turntable ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
        </button>

        <button
          type="button"
          onClick={() => sceneRef.current?.resetCamera()}
          title="Reset camera view"
          className="h-9 w-9 rounded-xl bg-[#0f1f18]/92 hover:bg-[#193528] border border-emerald-400/25 text-[#eef5ec] flex items-center justify-center shadow-lg transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={handleRandomize}
          title="Randomize avatar preview"
          className="h-9 px-3 rounded-xl bg-[#0f1f18]/92 hover:bg-[#193528] border border-purple-400/35 text-purple-200 text-xs font-semibold flex items-center gap-1.5 shadow-lg transition-colors cursor-pointer"
        >
          <Shuffle className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Shuffle</span>
        </button>

        {onUploadAvatarSnapshot && (
          <button
            type="button"
            onClick={handleSnapAvatar}
            disabled={snapping}
            className="h-9 px-3 rounded-xl bg-[#112730]/95 hover:bg-[#183b48] border border-sky-400/40 text-sky-200 text-xs font-semibold flex items-center gap-1.5 shadow-lg transition-colors disabled:opacity-60 cursor-pointer"
          >
            <Camera className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{snapping ? 'Snapping...' : 'Use Photo'}</span>
          </button>
        )}

        <button
          type="button"
          onClick={handleSaveLoadout}
          disabled={saving || previewHasLockedItem}
          className="h-9 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-700 disabled:text-slate-400 text-white text-xs font-bold flex items-center gap-1.5 shadow-lg transition-colors cursor-pointer disabled:cursor-not-allowed"
        >
          <Save className="w-3.5 h-3.5" />
          <span>{saving ? 'Saving...' : 'Save Outfit'}</span>
        </button>
      </div>

      {/* Inline Toast Feedback */}
      {notice && (
        <div
          className={`absolute top-16 left-1/2 -translate-x-1/2 z-30 px-4 py-2 rounded-xl border text-xs font-semibold shadow-xl ${
            notice.tone === 'success'
              ? 'bg-[#0f291a]/95 border-emerald-400/50 text-emerald-200'
              : 'bg-[#2c1218]/95 border-rose-400/50 text-rose-200'
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Collapsible Unified Bottom Control Dock */}
      <div
        className={`${embedded ? 'absolute' : 'fixed md:absolute'} left-1/2 -translate-x-1/2 bottom-3 z-20 w-[min(900px,96%)] transition-transform duration-300 ${
          dockOpen ? 'translate-y-0' : 'translate-y-[calc(100%-34px)]'
        }`}
      >
        {/* Collapse Toggle Handle */}
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => setDockOpen((v) => !v)}
            className="h-7 px-3.5 rounded-t-xl bg-[#0f1f18]/95 border border-b-0 border-emerald-400/30 text-[#c9e6cc] text-[11px] font-bold flex items-center gap-1.5 cursor-pointer hover:text-white"
          >
            {dockOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
            <span>{dockOpen ? 'Hide Controls' : 'Customize Avatar'}</span>
          </button>
        </div>

        {/* Dock Body */}
        <div className="bg-[#0e1c16]/96 border border-emerald-400/30 rounded-2xl shadow-2xl p-3 space-y-2.5">
          {/* Row 1: Category Tabs + Selected Item Action */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 overflow-x-auto">
              {AVATAR_CATEGORIES.map((cat) => {
                const active = cat.id === category;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategory(cat.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors shrink-0 cursor-pointer ${
                      active
                        ? 'bg-emerald-500 text-white shadow'
                        : 'bg-[#172b22] text-[#a6c4a4] hover:text-white hover:bg-[#1f3b2e]'
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>

            {selectedItem && (
              <div className="flex items-center gap-2 shrink-0">
                <div className="text-right hidden sm:block">
                  <p className="text-xs font-bold text-[#eef5ec] leading-tight">
                    {selectedItem.name}
                  </p>
                  <p className="text-[10px] text-[#8fb889] leading-tight">
                    {selectedItem.price === 0 ? 'Starter · Free' : `${RARITY_STYLES[selectedItem.rarity].label} · ${selectedItem.price} Dopes`}
                  </p>
                </div>

                {selectedEquipped ? (
                  <span className="h-8 px-3 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-xs font-bold inline-flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" />
                    Equipped
                  </span>
                ) : selectedOwned ? (
                  <button
                    type="button"
                    disabled={busyId === selectedItem.id}
                    onClick={() => handleBuyOrEquip(selectedItem)}
                    className="h-8 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                  >
                    Equip
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={busyId === selectedItem.id || !canAffordSelected}
                    onClick={() => handleBuyOrEquip(selectedItem)}
                    className={`h-8 px-3.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed ${
                      canAffordSelected
                        ? 'bg-amber-500 hover:bg-amber-400 text-[#121614]'
                        : 'bg-slate-700 text-slate-300'
                    }`}
                  >
                    <Coins className="w-3.5 h-3.5" />
                    <span>
                      {busyId === selectedItem.id
                        ? 'Unlocking...'
                        : `Buy ${selectedItem.price}`}
                    </span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Row 2: Horizontal Item Swatches */}
          <div className="flex items-stretch gap-2 overflow-x-auto pb-1">
            {itemsInCategory.map((item) => {
              const isSelected = previewConfig[item.category] === item.id;
              const isEquipped = savedConfig[item.category] === item.id;
              const owned = isAvatarItemOwned(profile, item.id);
              const rarity = RARITY_STYLES[item.rarity];
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectItem(item)}
                  className={`relative shrink-0 w-[108px] rounded-xl p-2 border text-left transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#1a3829] border-[#9cfc33]'
                      : `bg-[#12241c] hover:bg-[#172e24] ${rarity.borderClass}`
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 mb-1.5">
                    <div
                      className="w-7 h-7 rounded-lg border border-white/25 shrink-0"
                      style={{
                        background: item.accent
                          ? `linear-gradient(135deg, ${item.swatch} 50%, ${item.accent} 100%)`
                          : item.swatch,
                      }}
                    />
                    {isEquipped ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    ) : !owned ? (
                      <Lock className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                    ) : null}
                  </div>
                  <p className="text-[11px] font-bold text-[#eef5ec] truncate">{item.name}</p>
                  <div className="flex items-center justify-between gap-1 mt-1">
                    <span className={`px-1 py-0.5 rounded text-[9px] font-extrabold ${rarity.badgeClass}`}>
                      {item.price === 0 ? 'FREE' : rarity.label}
                    </span>
                    {!owned && item.price > 0 && (
                      <span className="text-[10px] font-extrabold text-amber-300 tabular-nums">
                        {item.price}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
