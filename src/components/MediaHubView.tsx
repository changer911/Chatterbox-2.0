import { ArrowLeft, Clapperboard, Music2 } from 'lucide-react';
import { MEDIA_HUB_TABS, type MediaHubTab } from '@/lib/navigationHub';
import type { MusicItem } from '@/lib/musicHub';
import {
  ShortsFeedView,
  type ShareShortResult,
  type ShareShortTarget,
} from '@/components/doomsday/ShortsFeedView';
import { MusicHubView } from '@/components/MusicHubView';
import type { ShortVideo } from '@/lib/youtubeShorts';
import type { Profile, Room } from '@/lib/types';
import type { FriendWithProfile } from '@/hooks/useFriends';

interface MediaHubViewProps {
  activeTab: MediaHubTab;
  onTabChange: (tab: MediaHubTab) => void;
  onBackToChat: () => void;
  // Shorts props
  profile: Profile;
  isOwnerUser: boolean;
  rooms: Room[];
  friends: FriendWithProfile[];
  activeRoom: Room;
  activeSubRoomName: string | null;
  initialShortVideoId: string | null;
  onClearInitialShortVideo: () => void;
  onShareShortToTarget: (
    short: ShortVideo,
    target: ShareShortTarget,
    note?: string,
  ) => Promise<ShareShortResult>;
  onNavigateToSharedTarget: (room: Room, subRoomId: string | null) => void;
  // Music props
  currentTrack: MusicItem | null;
  savedTracks: MusicItem[];
  onPlayTrack: (item: MusicItem) => void;
  onToggleSaveTrack: (item: MusicItem) => void;
  onShareTrackToChat?: (item: MusicItem) => Promise<void>;
  onCloseTrack: () => void;
}

export function MediaHubView({
  activeTab,
  onTabChange,
  onBackToChat,
  profile,
  isOwnerUser,
  rooms,
  friends,
  activeRoom,
  activeSubRoomName,
  initialShortVideoId,
  onClearInitialShortVideo,
  onShareShortToTarget,
  onNavigateToSharedTarget,
  currentTrack,
  savedTracks,
  onPlayTrack,
  onToggleSaveTrack,
  onShareTrackToChat,
  onCloseTrack,
}: MediaHubViewProps) {
  return (
    <div
      data-testid="media-hub-view"
      className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden"
    >
      {/* Unified Media Tab Bar: YouTube Shorts | Music */}
      <div className="px-3 sm:px-4 py-2 border-b border-[#309C48]/30 bg-[#08150e]/92 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onBackToChat}
            className="h-8 px-2.5 rounded-lg bg-white/8 hover:bg-white/14 border border-white/12 text-[#eef5ec] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0 whitespace-nowrap"
            aria-label="Back to chat"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Chat</span>
          </button>

          <div
            role="tablist"
            aria-label="Media sections"
            className="inline-flex items-center gap-1 p-1 rounded-xl bg-black/40 border border-white/10"
          >
            {MEDIA_HUB_TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-testid={`media-tab-${tab.id}`}
                  onClick={() => onTabChange(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? tab.id === 'shorts'
                        ? 'bg-[#309C48] text-white shadow'
                        : 'bg-[#1db954] text-[#05140b] shadow'
                      : 'text-[#b9c7b5] hover:text-white'
                  }`}
                >
                  {tab.id === 'shorts' ? (
                    <Clapperboard className="w-3.5 h-3.5" />
                  ) : (
                    <Music2 className="w-3.5 h-3.5" />
                  )}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {currentTrack && activeTab !== 'music' && (
          <button
            type="button"
            onClick={() => onTabChange('music')}
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#1db954]/15 border border-[#1db954]/35 text-[#86efac] text-[11px] font-semibold truncate max-w-[200px] cursor-pointer hover:bg-[#1db954]/25"
            title={`Now playing: ${currentTrack.title}`}
          >
            <Music2 className="w-3 h-3 shrink-0" />
            <span className="truncate">{currentTrack.title}</span>
          </button>
        )}
      </div>

      {/* Active Media Tab Content */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
        {activeTab === 'shorts' ? (
          <ShortsFeedView
            profile={profile}
            isOwnerUser={isOwnerUser}
            rooms={rooms}
            friends={friends}
            activeRoom={activeRoom}
            activeSubRoomName={activeSubRoomName}
            initialVideoId={initialShortVideoId}
            onClearInitialVideo={onClearInitialShortVideo}
            onShareShortToTarget={onShareShortToTarget}
            onNavigateToSharedTarget={onNavigateToSharedTarget}
            onBackToChat={onBackToChat}
            embedded
          />
        ) : (
          <MusicHubView
            currentTrack={currentTrack}
            savedTracks={savedTracks}
            onPlayTrack={onPlayTrack}
            onToggleSave={onToggleSaveTrack}
            onShareToChat={onShareTrackToChat}
            onMinimizeToChat={onBackToChat}
            onCloseTrack={onCloseTrack}
            embedded
          />
        )}
      </div>
    </div>
  );
}
