import { ArrowLeft, Gamepad2, Smartphone, Snowflake } from 'lucide-react';
import { EXTRAS_HUB_TABS, type ExtrasHubTab, formatBadgeCount } from '@/lib/navigationHub';
import { GamesHubView } from '@/components/GamesHubView';
import { PhoneBridgeView } from '@/components/PhoneBridgeView';
import { HolidayHubView } from '@/components/holiday/HolidayHubView';

interface ExtrasHubViewProps {
  activeTab: ExtrasHubTab;
  onTabChange: (tab: ExtrasHubTab) => void;
  onBackToChat: () => void;
  userId: string;
  isOwnerUser: boolean;
  dopes: number;
  gamePassExpiresAt?: string | null;
  onPurchaseGamePass?: () => Promise<{ ok: boolean; message: string; tone: 'success' | 'error' }>;
  snowEnabled: boolean;
  onToggleSnow: () => void;
  onTriggerFireworks: () => void;
  onDopesUpdated: (nextDopes: number) => void;
  bridgeUnread: number;
  onUnreadCountChange: (count: number) => void;
  activeRoomName: string | null;
  onShareTextToChat?: (text: string) => Promise<void>;
}

export function ExtrasHubView({
  activeTab,
  onTabChange,
  onBackToChat,
  userId,
  isOwnerUser,
  dopes,
  gamePassExpiresAt,
  onPurchaseGamePass,
  snowEnabled,
  onToggleSnow,
  onTriggerFireworks,
  onDopesUpdated,
  bridgeUnread,
  onUnreadCountChange,
  activeRoomName,
  onShareTextToChat,
}: ExtrasHubViewProps) {
  const phoneBadge = formatBadgeCount(bridgeUnread);

  return (
    <div
      data-testid="extras-hub-view"
      className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden ios-liquid-panel rounded-none md:rounded-2xl border-0 md:border border-emerald-400/25 bg-[#06140e]/85"
    >
      {/* Unified Extras Tab Bar: Games | Connect Phone | Winter Update */}
      <div className="px-3 sm:px-4 py-2 border-b border-white/10 bg-[#05120c]/92 flex items-center justify-between gap-3 shrink-0 overflow-x-auto">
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
            aria-label="Hub sections"
            className="inline-flex items-center gap-1 p-1 rounded-xl bg-black/40 border border-white/10 shrink-0"
          >
            {EXTRAS_HUB_TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-testid={`extras-tab-${tab.id}`}
                  onClick={() => onTabChange(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? tab.id === 'winter'
                        ? 'bg-[#b88628] text-white shadow'
                        : 'bg-[#309C48] text-white shadow'
                      : 'text-[#b9c7b5] hover:text-white'
                  }`}
                >
                  {tab.id === 'games' && <Gamepad2 className="w-3.5 h-3.5" />}
                  {tab.id === 'phone' && <Smartphone className="w-3.5 h-3.5" />}
                  {tab.id === 'winter' && <Snowflake className="w-3.5 h-3.5" />}
                  <span>{tab.label}</span>
                  {tab.id === 'phone' && phoneBadge && (
                    <span className="ml-0.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#f6d365] text-[#05140e] text-[10px] font-black inline-flex items-center justify-center tabular-nums">
                      {phoneBadge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Active Tab Content */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
        {activeTab === 'games' ? (
          <GamesHubView
            userId={userId}
            isOwnerUser={isOwnerUser}
            dopes={dopes}
            gamePassExpiresAt={gamePassExpiresAt}
            onPurchaseGamePass={onPurchaseGamePass}
            activeRoomName={activeRoomName}
            onShareTextToChat={onShareTextToChat}
            onBackToChat={onBackToChat}
            embedded
          />
        ) : activeTab === 'phone' ? (
          <PhoneBridgeView
            activeRoomName={activeRoomName}
            onShareTextToChat={onShareTextToChat}
            onUnreadCountChange={onUnreadCountChange}
            onBackToChat={onBackToChat}
            embedded
          />
        ) : (
          <HolidayHubView
            userId={userId}
            isOwnerUser={isOwnerUser}
            dopes={dopes}
            snowEnabled={snowEnabled}
            activeRoomName={activeRoomName}
            onToggleSnow={onToggleSnow}
            onTriggerFireworks={onTriggerFireworks}
            onDopesUpdated={onDopesUpdated}
            onShareTextToChat={onShareTextToChat}
            onBackToChat={onBackToChat}
            embedded
          />
        )}
      </div>
    </div>
  );
}
