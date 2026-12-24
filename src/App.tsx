import { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useRooms } from '@/hooks/useRooms';
import { useSubRooms } from '@/hooks/useSubRooms';
import { useNotifications } from '@/hooks/useNotifications';
import { useCall } from '@/hooks/useCall';
import { useVoiceChannel } from '@/hooks/useVoiceChannel';
import { useFriends } from '@/hooks/useFriends';
import { useDeviceTelemetry } from '@/hooks/useDeviceTelemetry';
import { useAdminAbuse } from '@/hooks/useAdminAbuse';
import { AuthForm } from '@/components/AuthForm';
import { ChatRoom } from '@/components/ChatRoom';
import { RoomIconBar } from '@/components/RoomIconBar';
import { ChannelListPanel } from '@/components/ChannelListPanel';
import { VoiceChannelView } from '@/components/VoiceChannelView';
import { CallUI } from '@/components/CallUI';
import { DMHub } from '@/components/DMHub';
import { ModRoomsModal } from '@/components/ModRoomsModal';
import { ProfileEditor } from '@/components/ProfileEditor';
import { OwnerControlsModal } from '@/components/OwnerControlsModal';
import { GiftDopesModal } from '@/components/GiftDopesModal';
import { AvatarCreator3D } from '@/components/AvatarCreator3D';
import { MusicHubView, MiniMusicDock } from '@/components/MusicHubView';
import { ChatbotsHubView } from '@/components/ChatbotsHubView';
import { GamesHubView } from '@/components/GamesHubView';
import { HolidayHubView } from '@/components/holiday/HolidayHubView';
import { PhoneBridgeView } from '@/components/PhoneBridgeView';
import { loadSavedMusic, saveMusicList, type MusicItem } from '@/lib/musicHub';
import { DoomsdayIntro } from '@/components/doomsday/DoomsdayIntro';
import {
  SnowfallOverlay,
  HolidayLightsBurst,
  MidnightFireworksBurst,
  GiftDropRibbonBurst,
  SnowflakeRoomTransition,
} from '@/components/holiday/HolidayEffects';
import { DynamicIsland } from '@/components/doomsday/DynamicIsland';
import { AdminAbuseDiscoOverlay } from '@/components/doomsday/AdminAbuseDiscoOverlay';
import {
  DopeGiftCelebration,
  type DopeGiftCelebrationPayload,
} from '@/components/doomsday/DopeGiftCelebration';
import { LiquidGlassEngine } from '@/components/LiquidGlassEngine';
import { readDeviceSessionToken } from '@/lib/deviceSession';
import { fetchMixedShortsPoolClient } from '@/lib/youtubeShorts';
import { partyAudio } from '@/lib/partyAudio';
import { supabase } from '@/lib/supabase';
import { canModerateChat, isOwnerProfile } from '@/lib/roles';
import { displayName, type SubRoom, type PresenceUser, type Room } from '@/lib/types';

function App() {
  const {
    session,
    profile,
    loading,
    ownerNeedsClaim,
    signIn,
    signUp,
    signInWithGoogle,
    claimOwnerAccess,
    signInById,
    signOut,
    uploadAvatar,
    changeUsername,
    changePassword,
    changePasswordWithCurrent,
    changeDisplayName,
    updateProfile,
    updateBannerDesign,
    updateBgDesign,
    recordMessageSentForDopes,
    setLocalDopes,
    buyOrToggleDesign,
    buyAvatarItem,
    saveAvatarConfig,
    purchaseGamePass,
    giftDopes,
    setUserRole,
    fetchAllProfiles,
  } = useAuth();
  const [storeOpen, setStoreOpen] = useState(false);
  const [shortsOpen, setShortsOpen] = useState(false);
  const [avatarStudioOpen, setAvatarStudioOpen] = useState(false);
  const [musicOpen, setMusicOpen] = useState(false);
  const [botsOpen, setBotsOpen] = useState(false);
  const [gamesOpen, setGamesOpen] = useState(false);
  const [holidayOpen, setHolidayOpen] = useState(false);
  const [bridgeOpen, setBridgeOpen] = useState(false);
  const [snowEnabled, setSnowEnabled] = useState(true);
  const [bridgeUnread, setBridgeUnread] = useState(0);
  const [currentTrack, setCurrentTrack] = useState<MusicItem | null>(null);
  const [savedTracks, setSavedTracks] = useState<MusicItem[]>(() => loadSavedMusic());
  const rooms = useRooms(profile);
  const subRooms = useSubRooms(rooms.activeRoom);
  const notifications = useNotifications(
    profile?.id ?? null,
    rooms.activeRoom?.id ?? null,
    subRooms.activeSubRoomId,
    storeOpen || shortsOpen || avatarStudioOpen || musicOpen || botsOpen || gamesOpen || holidayOpen || bridgeOpen,
  );
  const voiceChannel = useVoiceChannel({
    profileId: profile?.id ?? null,
    profileName: profile?.username ?? '',
    profileAvatar: profile?.avatar_url ?? null,
  });
  const call = useCall({
    profileId: profile?.id ?? null,
    profileName: profile?.username ?? '',
    profileAvatar: profile?.avatar_url ?? null,
    isDnd: notifications.isDnd,
    voice: voiceChannel,
  });
  const friends = useFriends(profile?.id ?? null);
  const telemetry = useDeviceTelemetry();
  const adminAbuse = useAdminAbuse(Boolean(profile));

  const [voiceRecordingState, setVoiceRecordingState] = useState<{
    recording: boolean;
    duration: number;
  }>({ recording: false, duration: 0 });
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [dmHubOpen, setDmHubOpen] = useState(false);
  const [modRoomsOpen, setModRoomsOpen] = useState(false);
  const [profileEditorOpen, setProfileEditorOpen] = useState(false);
  const [ownerControlsOpen, setOwnerControlsOpen] = useState(false);
  const [giftDopesOpen, setGiftDopesOpen] = useState(false);
  const [giftRecipientId, setGiftRecipientId] = useState<string | null>(null);
  const [onlineUsers] = useState<PresenceUser[]>([]);

  // First load goes straight to Sign In / Create Account; users can replay intro anytime via button
  const [showIntro, setShowIntro] = useState<boolean>(false);
  const [initialShortVideoId, setInitialShortVideoId] = useState<string | null>(null);
  const [hammerEnabled, setHammerEnabled] = useState(true);
  const [hammerStrikeId, setHammerStrikeId] = useState(0);
  const [doomDeleteStrikeId, setDoomDeleteStrikeId] = useState(0);
  const [doomShaking, setDoomShaking] = useState(false);
  const [shieldRollId, setShieldRollId] = useState(0);
  const [timeStoneTransition, setTimeStoneTransition] = useState<{
    key: number;
    roomLabel: string;
  } | null>(null);
  const [dopeRewardBanner, setDopeRewardBanner] = useState<string | null>(null);
  const [dopeGiftCelebration, setDopeGiftCelebration] =
    useState<DopeGiftCelebrationPayload | null>(null);

  const rewardTimeoutRef = useRef<number | null>(null);
  const shakeTimeoutRef = useRef<number | null>(null);
  const giftCelebrationTimeoutRef = useRef<number | null>(null);
  const giftChannelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);

  const isOwnerUser = isOwnerProfile(profile);
  const canModerateUser = canModerateChat(profile);
  const disableDoomsdayAnimations = Boolean(profile?.disable_doomsday_animations);

  useEffect(() => {
    if (!profile) return;
    void fetchMixedShortsPoolClient().catch(() => {
      // Ignore silent background prefetch errors; ShortsFeedView will retry if opened
    });
  }, [profile]);

  // Fetch initial unread count for Phone & Linked Apps bridge and bump live via WebSocket
  useEffect(() => {
    if (!profile) {
      setBridgeUnread(0);
      return;
    }
    let cancelled = false;
    const loadUnread = async () => {
      try {
        const token = readDeviceSessionToken(typeof window !== 'undefined' ? window.localStorage : null);
        if (!token) return;
        const res = await fetch('/api/bridge/state', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) return;
        const data = (await res.json().catch(() => ({}))) as { unreadCount?: number };
        if (!cancelled && typeof data.unreadCount === 'number') {
          setBridgeUnread(data.unreadCount);
        }
      } catch {
        // Ignore transient failure
      }
    };
    void loadUnread();

    const onBridgeMsg = () => {
      setBridgeUnread((prev) => prev + 1);
    };
    window.addEventListener('live-bridge-message', onBridgeMsg);
    return () => {
      cancelled = true;
      window.removeEventListener('live-bridge-message', onBridgeMsg);
    };
  }, [profile]);

  const showGiftCelebration = useCallback((payload: DopeGiftCelebrationPayload) => {
    setDopeGiftCelebration(payload);
    partyAudio.unlock();
    partyAudio.playDopeGiftChime();
    if (giftCelebrationTimeoutRef.current) {
      window.clearTimeout(giftCelebrationTimeoutRef.current);
    }
    giftCelebrationTimeoutRef.current = window.setTimeout(() => {
      setDopeGiftCelebration(null);
    }, 5000);
  }, []);

  useEffect(() => {
    const uid = profile?.id;
    if (!uid) {
      giftChannelRef.current = null;
      return;
    }

    const triggerFromGiftRow = async (giftRow: {
      id?: string;
      sender_id?: string;
      recipient_id?: string;
      amount?: number;
    }) => {
      if (giftRow.recipient_id !== uid || !giftRow.amount) return;
      let senderName = 'A friend';
      let senderIsOwner = false;
      if (giftRow.sender_id) {
        const { data: senderProf } = await supabase
          .from('profiles')
          .select('username, display_name, is_permanent_owner')
          .eq('id', giftRow.sender_id)
          .maybeSingle();
        if (senderProf) {
          senderName = displayName(senderProf as { username: string; display_name: string | null });
          senderIsOwner = isOwnerProfile(
            senderProf as { username: string; is_permanent_owner?: boolean },
          );
        }
      }
      showGiftCelebration({
        id: giftRow.id || String(Date.now()),
        senderName,
        senderIsOwner,
        amount: giftRow.amount,
      });
    };

    const dbCh = supabase
      .channel(`dope-gifts-${uid}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'dope_gifts', filter: `recipient_id=eq.${uid}` },
        (payload) => {
          void triggerFromGiftRow(
            payload.new as { id?: string; sender_id?: string; recipient_id?: string; amount?: number },
          );
        },
      )
      .subscribe();

    const fxCh = supabase
      .channel('dope-gift-fx')
      .on('broadcast', { event: 'gift_received' }, ({ payload }) => {
        const p = payload as (DopeGiftCelebrationPayload & { recipientId?: string }) | null;
        if (!p || p.recipientId !== uid) return;
        showGiftCelebration({
          id: p.id,
          senderName: p.senderName,
          senderIsOwner: p.senderIsOwner,
          amount: p.amount,
        });
      })
      .subscribe();

    giftChannelRef.current = fxCh;

    return () => {
      supabase.removeChannel(dbCh);
      supabase.removeChannel(fxCh);
      if (giftChannelRef.current === fxCh) {
        giftChannelRef.current = null;
      }
    };
  }, [profile?.id, showGiftCelebration]);

  const handleGiftDopesWithCelebration = useCallback(
    async (recipientId: string, amount: number) => {
      const res = await giftDopes(recipientId, amount);
      if (res.ok && profile) {
        void giftChannelRef.current?.send({
          type: 'broadcast',
          event: 'gift_received',
          payload: {
            id: globalThis.crypto.randomUUID(),
            recipientId,
            senderName: displayName(profile),
            senderIsOwner: isOwnerProfile(profile),
            amount: Math.floor(Number(amount)),
          },
        });
      }
      return res;
    },
    [giftDopes, profile],
  );

  const triggerMjolnir = useCallback(() => {
    if (!hammerEnabled || disableDoomsdayAnimations) return;
    setHammerStrikeId((n) => n + 1);
  }, [hammerEnabled, disableDoomsdayAnimations]);

  const triggerDoomDelete = useCallback(() => {
    if (disableDoomsdayAnimations) return;
    setDoomDeleteStrikeId((n) => n + 1);
    setDoomShaking(true);
    if (shakeTimeoutRef.current) window.clearTimeout(shakeTimeoutRef.current);
    shakeTimeoutRef.current = window.setTimeout(() => {
      setDoomShaking(false);
    }, 520);
  }, [disableDoomsdayAnimations]);

  const triggerShieldRoll = useCallback(() => {
    if (disableDoomsdayAnimations) return;
    setShieldRollId((n) => n + 1);
  }, [disableDoomsdayAnimations]);

  const triggerAgamotto = useCallback((roomLabel: string) => {
    if (disableDoomsdayAnimations) return;
    setTimeStoneTransition({ key: Date.now(), roomLabel });
  }, [disableDoomsdayAnimations]);

  const handleMessageSentForDopes = useCallback(async () => {
    const result = await recordMessageSentForDopes();
    if (result.earnedBonus) {
      setDopeRewardBanner(
        `Milestone reached (${result.nextCount} messages)! +10 Dopes earned!`,
      );
      if (rewardTimeoutRef.current) window.clearTimeout(rewardTimeoutRef.current);
      rewardTimeoutRef.current = window.setTimeout(() => {
        setDopeRewardBanner(null);
      }, 4500);
    }
  }, [recordMessageSentForDopes]);

  const closeAllHubs = useCallback(() => {
    setStoreOpen(false);
    setShortsOpen(false);
    setAvatarStudioOpen(false);
    setMusicOpen(false);
    setBotsOpen(false);
    setGamesOpen(false);
    setHolidayOpen(false);
    setBridgeOpen(false);
  }, []);

  const anyHubOpen =
    storeOpen || shortsOpen || avatarStudioOpen || musicOpen || botsOpen || gamesOpen || holidayOpen || bridgeOpen;

  const handleSelectRoom = useCallback(
    (room: Room) => {
      closeAllHubs();
      if (rooms.activeRoom?.id !== room.id || anyHubOpen) {
        triggerAgamotto(room.name);
      }
      rooms.selectRoom(room);
      notifications.markRoomRead(room.id);
    },
    [rooms, notifications, anyHubOpen, closeAllHubs, triggerAgamotto],
  );

  const handleSelectSubRoom = useCallback(
    (id: string) => {
      closeAllHubs();
      const target = subRooms.subRooms.find((sr) => sr.id === id);
      if (subRooms.activeSubRoomId !== id || anyHubOpen) {
        triggerAgamotto(target?.name ?? 'channel');
      }
      subRooms.setActiveSubRoomId(id);
    },
    [subRooms, anyHubOpen, closeAllHubs, triggerAgamotto],
  );

  const handleOpenStore = useCallback(() => {
    if (!storeOpen) {
      triggerAgamotto('Dopes Store');
    }
    closeAllHubs();
    setStoreOpen(true);
    setSidebarOpen(false);
  }, [storeOpen, closeAllHubs, triggerAgamotto]);

  const handleCloseStore = useCallback(() => {
    if (storeOpen) {
      triggerAgamotto(rooms.activeRoom?.name ?? 'Chat');
    }
    setStoreOpen(false);
  }, [storeOpen, rooms.activeRoom?.name, triggerAgamotto]);

  const handleOpenShorts = useCallback(
    (videoId?: string) => {
      if (!shortsOpen) {
        triggerAgamotto('YT Shorts');
      }
      if (videoId) {
        setInitialShortVideoId(videoId);
      }
      closeAllHubs();
      setShortsOpen(true);
      setSidebarOpen(false);
    },
    [shortsOpen, closeAllHubs, triggerAgamotto],
  );

  const handleCloseShorts = useCallback(() => {
    if (shortsOpen) {
      triggerAgamotto(rooms.activeRoom?.name ?? 'Chat');
    }
    setShortsOpen(false);
  }, [shortsOpen, rooms.activeRoom?.name, triggerAgamotto]);

  const handleNavigateToSharedTarget = useCallback(
    (targetRoom: Room, targetSubRoomId: string | null) => {
      closeAllHubs();
      triggerAgamotto(targetRoom.name);
      rooms.selectRoom(targetRoom);
      if (targetSubRoomId && rooms.activeRoom?.id === targetRoom.id) {
        subRooms.setActiveSubRoomId(targetSubRoomId);
      }
      notifications.markRoomRead(targetRoom.id);
    },
    [rooms, subRooms, notifications, closeAllHubs, triggerAgamotto],
  );

  const handleOpenIncomingRoom = useCallback(
    (roomId: string, subRoomId?: string | null) => {
      const target =
        rooms.rooms.find((r) => r.id === roomId) ||
        rooms.personalRooms.find((r) => r.id === roomId);
      if (!target) return;
      handleSelectRoom(target);
      if (subRoomId) {
        subRooms.setActiveSubRoomId(subRoomId);
      }
    },
    [rooms.rooms, rooms.personalRooms, handleSelectRoom, subRooms],
  );

  const handleVoiceRecordingChange = useCallback((recording: boolean, duration: number) => {
    setVoiceRecordingState({ recording, duration });
  }, []);

  const activeRoom = rooms.activeRoom;
  const isDM = activeRoom?.dm_participant_a !== null && activeRoom?.dm_participant_a !== undefined;
  const activeSubRoom: SubRoom | undefined = subRooms.subRooms.find((sr) => sr.id === subRooms.activeSubRoomId);
  const isVoiceActive = activeSubRoom?.type === 'voice' && !isDM && !anyHubOpen;

  const handleToggleSaveTrack = useCallback((item: MusicItem) => {
    setSavedTracks((prev) => {
      const exists = prev.some((t) => t.id === item.id);
      const next = exists ? prev.filter((t) => t.id !== item.id) : [item, ...prev];
      saveMusicList(next);
      return next;
    });
  }, []);

  const handleShareTrackToChat = useCallback(
    async (item: MusicItem) => {
      if (!profile || !activeRoom) {
        throw new Error('Select a chat room first.');
      }
      const label = item.provider === 'spotify' ? 'Spotify' : 'YouTube Music';
      const content = `🎵 Listening on ${label}: **${item.title}**\n${item.shareUrl}`;
      const { error } = await supabase.from('messages').insert({
        user_id: profile.id,
        username: profile.username,
        room_id: activeRoom.id,
        sub_room_id: isDM ? null : subRooms.activeSubRoomId,
        content,
      });
      if (error) throw new Error(error.message);
    },
    [profile, activeRoom, isDM, subRooms.activeSubRoomId],
  );

  const handleShareBotTextToChat = useCallback(
    async (text: string) => {
      if (!profile || !activeRoom) {
        throw new Error('Select a chat room first.');
      }
      const content = text.trim().slice(0, 980);
      if (!content) return;
      const { error } = await supabase.from('messages').insert({
        user_id: profile.id,
        username: profile.username,
        room_id: activeRoom.id,
        sub_room_id: isDM ? null : subRooms.activeSubRoomId,
        content,
      });
      if (error) throw new Error(error.message);
    },
    [profile, activeRoom, isDM, subRooms.activeSubRoomId],
  );

  const visibleSidebarRooms =
    activeRoom && !rooms.personalRooms.some((r) => r.id === activeRoom.id)
      ? [...rooms.personalRooms, activeRoom]
      : rooms.personalRooms;

  return (
    <div
      className={`min-h-screen h-screen relative overflow-hidden flex flex-col ${
        doomShaking && !disableDoomsdayAnimations ? 'animate-doom-screen-shake' : ''
      } ${disableDoomsdayAnimations ? 'no-doomsday-animations' : ''} ${
        adminAbuse.status.phase === 'active' ? 'admin-abuse-active' : ''
      }`}
      style={{
        backgroundColor: '#04120c',
        backgroundImage: `
          radial-gradient(ellipse 82% 62% at 14% 14%, rgba(16, 185, 129, 0.24), transparent 60%),
          radial-gradient(ellipse 68% 54% at 88% 16%, rgba(246, 211, 101, 0.16), transparent 56%),
          radial-gradient(ellipse 62% 52% at 86% 88%, rgba(225, 29, 72, 0.13), transparent 60%),
          radial-gradient(ellipse 60% 50% at 12% 88%, rgba(15, 118, 110, 0.18), transparent 58%),
          linear-gradient(180deg, #05160f 0%, #040f0b 100%)
        `,
        color: '#eef5ec',
      }}
    >
      {/* Shared SVG convex edge refraction filter + optical gleam engine */}
      <LiquidGlassEngine />

      {/* Ambient Christmas & New Year snowfall overlay */}
      <SnowfallOverlay disabled={disableDoomsdayAnimations || !snowEnabled} />

      {/* Festive holiday chat-triggered effects */}
      {!disableDoomsdayAnimations && hammerStrikeId > 0 && (
        <HolidayLightsBurst
          key={`lights-${hammerStrikeId}`}
          onComplete={() => setHammerStrikeId(0)}
        />
      )}
      {!disableDoomsdayAnimations && doomDeleteStrikeId > 0 && (
        <MidnightFireworksBurst
          key={`fireworks-${doomDeleteStrikeId}`}
          onComplete={() => setDoomDeleteStrikeId(0)}
        />
      )}
      {!disableDoomsdayAnimations && shieldRollId > 0 && (
        <GiftDropRibbonBurst
          key={`ribbon-${shieldRollId}`}
          onComplete={() => setShieldRollId(0)}
        />
      )}
      {!disableDoomsdayAnimations && timeStoneTransition && (
        <SnowflakeRoomTransition
          key={`snow-tx-${timeStoneTransition.key}`}
          roomName={timeStoneTransition.roomLabel}
          onComplete={() => setTimeStoneTransition(null)}
        />
      )}

      {/* Full-screen Doomsday Christmas New Year Intro */}
      {showIntro && (
        <DoomsdayIntro
          onEnter={() => setShowIntro(false)}
          disableAnimations={disableDoomsdayAnimations}
        />
      )}

      {loading || (session && !profile) ? (
        <div className="flex-1 flex items-center justify-center">
          <Loader2 className="w-7 h-7 animate-spin text-[#9CFC33]" />
        </div>
      ) : !session || !profile ? (
        <AuthForm
          onSignIn={signIn}
          onSignUp={signUp}
          onSignInById={signInById}
          onSignInWithGoogle={signInWithGoogle}
          onClaimOwner={claimOwnerAccess}
          ownerNeedsClaim={ownerNeedsClaim}
        />
      ) : (
        <div className="flex-1 flex min-h-0 min-w-0 relative p-0 md:p-3 gap-0 md:gap-3">
          {!showIntro && (
            <AdminAbuseDiscoOverlay
              status={adminAbuse.status}
              currentBroadcast={adminAbuse.currentBroadcast}
              isOwner={isOwnerUser}
              onStopAbuse={adminAbuse.stopAdminAbuse}
            />
          )}

          <RoomIconBar
            rooms={visibleSidebarRooms.filter((r) => r.dm_participant_a === null)}
            activeRoom={activeRoom && !isDM && !anyHubOpen ? activeRoom : null}
            dmActive={isDM && !anyHubOpen}
            storeOpen={storeOpen}
            shortsOpen={shortsOpen}
            avatarStudioOpen={avatarStudioOpen}
            musicOpen={musicOpen}
            botsOpen={botsOpen}
            gamesOpen={gamesOpen}
            holidayOpen={holidayOpen}
            bridgeOpen={bridgeOpen}
            bridgeUnread={bridgeUnread}
            profile={profile}
            isOwnerUser={isOwnerUser}
            allRoomsCount={rooms.rooms.length}
            pendingRequests={friends.incomingRequests.length}
            adminAbuseActive={adminAbuse.status.phase === 'active'}
            onSelectRoom={handleSelectRoom}
            onOpenDMHub={() => setDmHubOpen(true)}
            onOpenStore={handleOpenStore}
            onOpenAvatarStudio={() => {
              closeAllHubs();
              setAvatarStudioOpen(true);
            }}
            onOpenMusic={() => {
              closeAllHubs();
              setMusicOpen(true);
            }}
            onOpenBots={() => {
              closeAllHubs();
              setBotsOpen(true);
            }}
            onOpenGames={() => {
              closeAllHubs();
              setGamesOpen(true);
            }}
            onOpenHoliday={() => {
              closeAllHubs();
              setHolidayOpen(true);
            }}
            onOpenBridge={() => {
              closeAllHubs();
              setBridgeOpen(true);
            }}
            onOpenShorts={() => handleOpenShorts()}
            onOpenProfile={() => setProfileEditorOpen(true)}
            onOpenNotifications={() => setDmHubOpen(true)}
            onOpenModRooms={() => setModRoomsOpen(true)}
            onOpenOwnerControls={() => setOwnerControlsOpen(true)}
            open={sidebarOpen}
            onClose={() => setSidebarOpen(false)}
          />

          <ChannelListPanel
            profile={profile}
            isOwnerUser={isOwnerUser}
            rooms={visibleSidebarRooms}
            activeRoom={activeRoom}
            subRooms={subRooms.subRooms}
            activeSubRoomId={subRooms.activeSubRoomId}
            storeOpen={storeOpen}
            shortsOpen={shortsOpen}
            onOpenStore={handleOpenStore}
            onOpenShorts={() => handleOpenShorts()}
            onSelectSubRoom={handleSelectSubRoom}
            onCreateSubRoom={subRooms.createSubRoom}
            onRenameSubRoom={subRooms.renameSubRoom}
            onDeleteSubRoom={subRooms.deleteSubRoom}
            invites={rooms.invites}
            onlineUsers={onlineUsers}
            voiceOccupancy={voiceChannel.occupancy}
            unread={notifications.unread}
            status={notifications.status}
            isDnd={notifications.isDnd}
            soundEnabled={notifications.soundEnabled}
            onToggleDnd={notifications.toggleDnd}
            onToggleSound={notifications.toggleSound}
            onSelectRoom={handleSelectRoom}
            onBackToIcons={() => setSidebarOpen(true)}
            onCreateRoom={rooms.createRoom}
            onJoinByCode={rooms.joinRoomByCode}
            onAcceptInvite={rooms.acceptInvite}
            onDeclineInvite={rooms.declineInvite}
            onSendInvite={rooms.sendInvite}
            onStartDM={rooms.startDM}
            onDeleteRoom={rooms.deleteRoom}
            onUploadAvatar={uploadAvatar}
            onChangeUsername={changeUsername}
            onChangePassword={changePassword}
            onChangeDisplayName={changeDisplayName}
            onStartCall={call.startCall}
            onOpenProfileEditor={() => setProfileEditorOpen(true)}
            allRoomsCount={rooms.rooms.length}
            onOpenModRooms={() => setModRoomsOpen(true)}
            onOpenOwnerControls={() => setOwnerControlsOpen(true)}
            onOpenGiftDopes={() => {
              setGiftRecipientId(null);
              setGiftDopesOpen(true);
            }}
            open={sidebarOpen}
            onClose={() => setSidebarOpen(false)}
          />

          <div className="flex-1 flex flex-col min-w-0 min-h-0">
            {!showIntro && (
              <DynamicIsland
                islandThemeId={profile.equipped_island_id}
                profile={profile}
                adminAbuseStatus={adminAbuse.status}
                isDnd={notifications.isDnd}
                onToggleDnd={notifications.toggleDnd}
                incomingMessage={notifications.latestIncomingMessage}
                onOpenIncomingRoom={handleOpenIncomingRoom}
                onDismissIncomingMessage={notifications.dismissIncomingMessage}
                voiceRecording={voiceRecordingState}
                callState={call.callState}
                callInfo={call.callInfo}
                callDuration={call.callDuration}
                callMuted={voiceChannel.muted}
                callCameraEnabled={voiceChannel.cameraEnabled}
                screenSharing={voiceChannel.screenSharing}
                onAcceptCall={() => call.acceptCall()}
                onRejectCall={call.rejectCall}
                onEndCall={call.endCall}
                onToggleCallMute={voiceChannel.toggleMute}
                onToggleCallCamera={voiceChannel.toggleCamera}
                onToggleScreenShare={voiceChannel.toggleScreenShare}
                onExpandCall={() => call.setCallExpanded(true)}
                voiceChannelConnected={voiceChannel.connected && call.callState === 'idle'}
                voiceChannelName={
                  subRooms.subRooms.find((sr) => sr.id === voiceChannel.channelId)?.name ??
                  activeSubRoom?.name ??
                  'Voice Channel'
                }
                voiceChannelParticipants={voiceChannel.participants.length}
                voiceChannelDuration={voiceChannel.voiceDuration}
                onLeaveVoiceChannel={voiceChannel.leaveVoice}
                onOpenVoiceChannel={() => {
                  if (voiceChannel.channelId) {
                    closeAllHubs();
                    subRooms.setActiveSubRoomId(voiceChannel.channelId);
                  }
                }}
                now={telemetry.now}
                battery={telemetry.battery}
                chargingNoticeActive={telemetry.chargingNoticeActive}
              />
            )}

            <div className="flex-1 flex min-w-0 min-h-0">
              {holidayOpen ? (
                <HolidayHubView
                  userId={profile.id}
                  isOwnerUser={isOwnerUser}
                  dopes={profile.dopes ?? 0}
                  snowEnabled={snowEnabled}
                  activeRoomName={activeRoom ? (isDM ? activeRoom.name : `#${activeSubRoom?.name || activeRoom.name}`) : null}
                  onToggleSnow={() => setSnowEnabled((v) => !v)}
                  onTriggerFireworks={() => {
                    if (!disableDoomsdayAnimations) {
                      setDoomDeleteStrikeId((n) => n + 1);
                    }
                  }}
                  onDopesUpdated={setLocalDopes}
                  onShareTextToChat={activeRoom ? handleShareBotTextToChat : undefined}
                  onBackToChat={() => setHolidayOpen(false)}
                />
              ) : bridgeOpen ? (
                <PhoneBridgeView
                  activeRoomName={activeRoom ? (isDM ? activeRoom.name : `#${activeSubRoom?.name || activeRoom.name}`) : null}
                  onShareTextToChat={activeRoom ? handleShareBotTextToChat : undefined}
                  onUnreadCountChange={setBridgeUnread}
                  onBackToChat={() => setBridgeOpen(false)}
                />
              ) : gamesOpen ? (
                <GamesHubView
                  userId={profile.id}
                  isOwnerUser={isOwnerUser}
                  dopes={profile.dopes ?? 0}
                  gamePassExpiresAt={profile.game_pass_expires_at ?? null}
                  onPurchaseGamePass={purchaseGamePass}
                  activeRoomName={activeRoom ? (isDM ? activeRoom.name : `#${activeSubRoom?.name || activeRoom.name}`) : null}
                  onShareTextToChat={activeRoom ? handleShareBotTextToChat : undefined}
                  onBackToChat={() => setGamesOpen(false)}
                />
              ) : botsOpen ? (
                <ChatbotsHubView
                  userId={profile.id}
                  activeRoomName={activeRoom ? (isDM ? activeRoom.name : `#${activeSubRoom?.name || activeRoom.name}`) : null}
                  onShareTextToChat={activeRoom ? handleShareBotTextToChat : undefined}
                  onBackToChat={() => setBotsOpen(false)}
                />
              ) : musicOpen ? (
                <MusicHubView
                  currentTrack={currentTrack}
                  savedTracks={savedTracks}
                  onPlayTrack={setCurrentTrack}
                  onToggleSave={handleToggleSaveTrack}
                  onShareToChat={activeRoom ? handleShareTrackToChat : undefined}
                  onMinimizeToChat={() => setMusicOpen(false)}
                  onCloseTrack={() => setCurrentTrack(null)}
                />
              ) : avatarStudioOpen ? (
                <AvatarCreator3D
                  profile={profile}
                  onBuyAvatarItem={buyAvatarItem}
                  onSaveAvatarConfig={saveAvatarConfig}
                  onUploadAvatarSnapshot={uploadAvatar}
                  onBack={() => setAvatarStudioOpen(false)}
                />
              ) : activeRoom || storeOpen || shortsOpen ? (
                isVoiceActive && activeRoom && activeSubRoom ? (
                  <VoiceChannelView
                    channelName={activeSubRoom.name}
                    roomName={activeRoom.name}
                    localUserId={profile.id}
                    connected={voiceChannel.connected}
                    connecting={voiceChannel.connecting}
                    participants={voiceChannel.participants}
                    muted={voiceChannel.muted}
                    cameraEnabled={voiceChannel.cameraEnabled}
                    error={voiceChannel.error}
                    screenSharing={voiceChannel.screenSharing}
                    localCameraStream={voiceChannel.localCameraStream}
                    localScreenStream={voiceChannel.localScreenStream}
                    localScreenHasAudio={voiceChannel.localScreenHasAudio}
                    remoteScreens={voiceChannel.remoteScreens}
                    remoteScreenAudioIds={voiceChannel.remoteScreenAudioIds}
                    remoteCameras={voiceChannel.remoteCameras}
                    screenAudioVolume={voiceChannel.screenAudioVolume}
                    screenAudioMuted={voiceChannel.screenAudioMuted}
                    onSetScreenAudioVolume={voiceChannel.setScreenAudioVolume}
                    onToggleScreenAudioMute={voiceChannel.toggleScreenAudioMute}
                    onJoin={(options) =>
                      voiceChannel.joinVoice(activeSubRoom.id, {
                        ...options,
                        allowListenOnlyFallback: true,
                      })
                    }
                    onLeave={voiceChannel.leaveVoice}
                    onToggleMute={voiceChannel.toggleMute}
                    onToggleCamera={voiceChannel.toggleCamera}
                    onToggleScreenShare={voiceChannel.toggleScreenShare}
                    onClearError={voiceChannel.clearError}
                  />
                ) : activeRoom ? (
                  <ChatRoom
                    profile={profile}
                    room={activeRoom}
                    allRooms={rooms.personalRooms}
                    friends={friends.friends}
                    subRoomId={isDM ? null : subRooms.activeSubRoomId}
                    activeSubRoomName={activeSubRoom?.name ?? null}
                    isOwnerUser={isOwnerUser}
                    canModerateUser={canModerateUser}
                    storeOpen={storeOpen}
                    shortsOpen={shortsOpen}
                    initialShortVideoId={initialShortVideoId}
                    onClearInitialShortVideo={() => setInitialShortVideoId(null)}
                    hammerEnabled={hammerEnabled}
                    dopeRewardBanner={dopeRewardBanner}
                    onToggleHammer={() => setHammerEnabled((v) => !v)}
                    onReplayIntro={() => setShowIntro(true)}
                    onOpenStore={handleOpenStore}
                    onOpenAvatarStudio={() => {
                      closeAllHubs();
                      setAvatarStudioOpen(true);
                    }}
                    onOpenBots={() => {
                      closeAllHubs();
                      setBotsOpen(true);
                    }}
                    onCloseStore={handleCloseStore}
                    onOpenShorts={handleOpenShorts}
                    onCloseShorts={handleCloseShorts}
                    onNavigateToSharedTarget={handleNavigateToSharedTarget}
                    onBuyOrToggleDesign={buyOrToggleDesign}
                    onTriggerMjolnir={triggerMjolnir}
                    onTriggerDoomDelete={triggerDoomDelete}
                    onTriggerShieldRoll={triggerShieldRoll}
                    onMessageSentForDopes={handleMessageSentForDopes}
                    onSignOut={signOut}
                    onToggleSidebar={() => setSidebarOpen((v) => !v)}
                    onStartDM={rooms.startDM}
                    onRoomRead={notifications.markRoomRead}
                    onStartCall={call.startCall}
                    onJoinByCode={rooms.joinRoomByCode}
                    onRenameRoom={rooms.renameRoom}
                    onUpdateServerIcon={rooms.updateServerIcon}
                    onOpenProfileEditor={() => setProfileEditorOpen(true)}
                    onOpenGiftDopes={(targetId) => {
                      setGiftRecipientId(targetId ?? null);
                      setGiftDopesOpen(true);
                    }}
                    onUpdateBgDesign={updateBgDesign}
                    onVoiceRecordingChange={handleVoiceRecordingChange}
                  />
                ) : null
              ) : (
                <div className="flex-1 flex items-center justify-center rounded-none md:rounded-2xl border border-[#309C48]/30 bg-[#0b1811]/85 backdrop-blur-md">
                  <p className="text-[#8fb889] text-sm">Select a server or create one to start chatting.</p>
                </div>
              )}
            </div>
          </div>

          <DMHub
            open={dmHubOpen}
            onClose={() => setDmHubOpen(false)}
            profile={profile}
            rooms={rooms.personalRooms}
            friends={friends.friends}
            incomingRequests={friends.incomingRequests}
            outgoingRequests={friends.outgoingRequests}
            onSendFriendRequest={friends.sendRequest}
            onAcceptFriendRequest={friends.acceptRequest}
            onDeclineFriendRequest={friends.declineRequest}
            onRemoveFriend={friends.removeFriend}
            onSearchUsers={friends.searchUsers}
            isFriend={friends.isFriend}
            hasIncomingFrom={friends.hasIncomingFrom}
            hasOutgoingTo={friends.hasOutgoingTo}
            onStartDM={rooms.startDM}
            onSelectRoom={handleSelectRoom}
            onStartCall={call.startCall}
          />

          <ModRoomsModal
            open={isOwnerUser && modRoomsOpen}
            onClose={() => setModRoomsOpen(false)}
            currentProfile={profile}
            rooms={rooms.rooms}
            joinedRoomIds={rooms.joinedRoomIds}
            activeRoomId={activeRoom?.id ?? null}
            onSelectRoom={handleSelectRoom}
            onDeleteRoom={rooms.deleteRoom}
            onDeleteAllCreatedRooms={rooms.deleteAllCreatedRooms}
          />

          <OwnerControlsModal
            open={isOwnerUser && ownerControlsOpen}
            onClose={() => setOwnerControlsOpen(false)}
            currentProfile={profile}
            adminAbuseStatus={adminAbuse.status}
            onScheduleAdminAbuse={adminAbuse.scheduleAdminAbuse}
            onStopAdminAbuse={adminAbuse.stopAdminAbuse}
            onSendBroadcast={adminAbuse.sendBroadcast}
            onClearBroadcast={adminAbuse.clearBroadcast}
            onFetchUsers={fetchAllProfiles}
            onSetUserRole={setUserRole}
          />

          <GiftDopesModal
            open={giftDopesOpen}
            onClose={() => {
              setGiftDopesOpen(false);
              setGiftRecipientId(null);
            }}
            currentProfile={profile}
            initialRecipientId={giftRecipientId}
            onFetchUsers={fetchAllProfiles}
            onGiftDopes={handleGiftDopesWithCelebration}
          />

          <DopeGiftCelebration
            gift={dopeGiftCelebration}
            onDismiss={() => setDopeGiftCelebration(null)}
          />

          <ProfileEditor
            open={profileEditorOpen}
            onClose={() => setProfileEditorOpen(false)}
            profile={profile}
            onUploadAvatar={uploadAvatar}
            onUpdateBannerDesign={updateBannerDesign}
            onUpdateBgDesign={updateBgDesign}
            onUpdateProfile={updateProfile}
            onChangePassword={changePasswordWithCurrent}
          />

          <CallUI
            callState={call.callState}
            callInfo={call.callInfo}
            callExpanded={call.callExpanded}
            muted={voiceChannel.muted}
            cameraEnabled={voiceChannel.cameraEnabled}
            callDuration={call.callDuration}
            callError={call.callError}
            screenSharing={voiceChannel.screenSharing}
            localCameraStream={voiceChannel.localCameraStream}
            localScreenStream={voiceChannel.localScreenStream}
            localScreenHasAudio={voiceChannel.localScreenHasAudio}
            remoteScreens={voiceChannel.remoteScreens}
            remoteScreenAudioIds={voiceChannel.remoteScreenAudioIds}
            remoteCameras={voiceChannel.remoteCameras}
            screenAudioVolume={voiceChannel.screenAudioVolume}
            screenAudioMuted={voiceChannel.screenAudioMuted}
            onSetScreenAudioVolume={voiceChannel.setScreenAudioVolume}
            onToggleScreenAudioMute={voiceChannel.toggleScreenAudioMute}
            onAccept={call.acceptCall}
            onReject={call.rejectCall}
            onEnd={call.endCall}
            onToggleMute={voiceChannel.toggleMute}
            onToggleCamera={voiceChannel.toggleCamera}
            onToggleScreenShare={voiceChannel.toggleScreenShare}
            onSetExpanded={call.setCallExpanded}
            onClearError={call.clearCallError}
          />

          {currentTrack && !musicOpen && (
            <MiniMusicDock
              track={currentTrack}
              onExpand={() => {
                closeAllHubs();
                setMusicOpen(true);
              }}
              onClose={() => setCurrentTrack(null)}
            />
          )}
        </div>
      )}
    </div>
  );
}

export default App;
