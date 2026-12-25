import { useEffect } from 'react';
import { Crown, Disc3, LayoutGrid, Shield, X } from 'lucide-react';
import type { Profile, Room } from '@/lib/types';
import type { AdminAbuseStatus } from '@/lib/adminAbuse';
import { isOwnerProfile } from '@/lib/roles';
import { OWNER_HUB_TABS, type OwnerHubTab } from '@/lib/navigationHub';
import { OwnerControlsModal } from '@/components/OwnerControlsModal';
import { ModRoomsModal } from '@/components/ModRoomsModal';

interface OwnerHubModalProps {
  open: boolean;
  activeTab: OwnerHubTab;
  onTabChange: (tab: OwnerHubTab) => void;
  onClose: () => void;
  currentProfile: Profile;
  adminAbuseStatus: AdminAbuseStatus;
  onScheduleAdminAbuse: (params: {
    title: string;
    startsAtIso: string;
    durationMinutes: number;
  }) => Promise<{ ok: boolean; message?: string }>;
  onStopAdminAbuse: (eventId?: string) => Promise<{ ok: boolean; message?: string }>;
  onSendBroadcast?: (params: {
    message: string;
    senderId: string;
    senderName: string;
    durationSeconds?: number;
  }) => Promise<{ ok: boolean; message?: string }>;
  onClearBroadcast?: () => Promise<{ ok: boolean }>;
  onFetchUsers: () => Promise<Profile[]>;
  onSetUserRole: (
    targetUserId: string,
    opts: { permanentOwner?: boolean; modDurationMinutes?: number | null },
  ) => Promise<{ ok: boolean; message?: string; profile?: Profile }>;
  rooms: Room[];
  joinedRoomIds: Set<string>;
  activeRoomId: string | null;
  onSelectRoom: (room: Room) => void;
  onDeleteRoom: (roomId: string) => Promise<{ ok: boolean; error?: string }>;
  onDeleteAllCreatedRooms: () => Promise<{ ok: boolean; deletedCount: number; error?: string }>;
}

export function OwnerHubModal({
  open,
  activeTab,
  onTabChange,
  onClose,
  currentProfile,
  adminAbuseStatus,
  onScheduleAdminAbuse,
  onStopAdminAbuse,
  onSendBroadcast,
  onClearBroadcast,
  onFetchUsers,
  onSetUserRole,
  rooms,
  joinedRoomIds,
  activeRoomId,
  onSelectRoom,
  onDeleteRoom,
  onDeleteAllCreatedRooms,
}: OwnerHubModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open || !isOwnerProfile(currentProfile)) return null;

  return (
    <div
      className="fixed inset-0 z-[130] bg-black/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Owner Controls"
        data-testid="owner-hub-modal"
        className="ios-liquid-panel ios-spring-pop w-full max-w-3xl max-h-[88vh] flex flex-col rounded-2xl border border-purple-400/40 shadow-2xl overflow-hidden text-[#eef5ec]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="px-5 py-4 border-b border-purple-400/30 flex items-center justify-between gap-3 shrink-0"
          style={{
            background:
              'linear-gradient(135deg, rgba(44, 18, 72, 0.85) 0%, rgba(12, 40, 24, 0.92) 100%)',
          }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-purple-500/20 border border-purple-400/45 flex items-center justify-center shrink-0">
              <Crown className="w-5 h-5 text-[#fde047]" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-[#eef5ec] truncate">
                Owner Controls
              </h2>
              <p className="text-xs text-purple-200/80 truncate">
                Manage Admin Abuse events, roles &amp; access, and every created room
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close owner controls"
            data-testid="owner-controls-close-btn"
            className="w-9 h-9 rounded-xl flex items-center justify-center text-[#b9c7b5] hover:text-white hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Unified 3-Tab Bar: Admin Abuse | Roles & Access | All Rooms */}
        <div
          role="tablist"
          aria-label="Owner control sections"
          className="px-5 py-2.5 border-b border-[#309C48]/30 flex flex-wrap items-center gap-2 bg-[#0a1610]/90 shrink-0"
        >
          {OWNER_HUB_TABS.map((t) => {
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`owner-tab-${t.id}`}
                onClick={() => onTabChange(t.id)}
                className={`iphone-glass-btn px-3.5 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'iphone-glass-btn-active text-white'
                    : 'iphone-glass-btn-subtle text-[#b9c7b5] hover:text-white'
                }`}
              >
                {t.id === 'abuse' && <Disc3 className="w-3.5 h-3.5 text-[#c084fc]" />}
                {t.id === 'roles' && <Shield className="w-3.5 h-3.5 text-[#fde047]" />}
                {t.id === 'rooms' && <LayoutGrid className="w-3.5 h-3.5 text-[#9CFC33]" />}
                <span>{t.label}</span>
                {t.id === 'rooms' && (
                  <span className="text-[11px] font-bold text-[#9CFC33] tabular-nums">
                    ({rooms.length})
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Active Tab Content */}
        <div className={activeTab === 'rooms' ? 'flex-1 min-h-0 flex flex-col overflow-hidden' : 'flex-1 min-h-0 overflow-y-auto'}>
          {activeTab === 'rooms' ? (
            <ModRoomsModal
              open={open}
              embedded
              onClose={onClose}
              currentProfile={currentProfile}
              rooms={rooms}
              joinedRoomIds={joinedRoomIds}
              activeRoomId={activeRoomId}
              onSelectRoom={onSelectRoom}
              onDeleteRoom={onDeleteRoom}
              onDeleteAllCreatedRooms={onDeleteAllCreatedRooms}
            />
          ) : (
            <OwnerControlsModal
              open={open}
              embeddedTab={activeTab}
              onClose={onClose}
              currentProfile={currentProfile}
              adminAbuseStatus={adminAbuseStatus}
              onScheduleAdminAbuse={onScheduleAdminAbuse}
              onStopAdminAbuse={onStopAdminAbuse}
              onSendBroadcast={onSendBroadcast}
              onClearBroadcast={onClearBroadcast}
              onFetchUsers={onFetchUsers}
              onSetUserRole={onSetUserRole}
            />
          )}
        </div>
      </div>
    </div>
  );
}
