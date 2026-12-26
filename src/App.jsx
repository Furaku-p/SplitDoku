import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { VARIANT_FOLDERS } from './data/variantCatalog.js';
import { soundEngine } from './engine/soundEngine.js';
import { generateEndlessBoard } from './engine/endlessGenerator.js';
import {
  loadOptions,
  saveOptions,
  loadLevels,
  saveLevels,
  loadAllSaves,
  saveBoardState,
  clearBoardSave,
  resetBoardForRetry,
  loadLastSession,
  saveLastSession,
  resetAllProgressStorage,
  getBoardCompletionStats,
  getPackStarStats,
  collectSyncableSoloScores,
  loadDevMode,
  saveDevMode,
  isDevUrlHash,
  loadAuthSession,
  saveAuthSession,
  clearAuthSession,
  createTesterGuestSession,
  loadBestEndlessScore,
  saveBestEndlessScore,
  loadLocalVsWins,
  incrementLocalVsWins,
} from './state/storage.js';
import { AuthScreen } from './components/AuthScreen.jsx';
import { CreditsScreen } from './components/CreditsScreen.jsx';
import { ProfileModal } from './components/ProfileModal.jsx';
import { LeaderboardModal, GuestGateModal } from './components/LeaderboardModal.jsx';
import {
  MainMenuScreen,
  QuitScreen,
  ModeSelectScreen,
  SoloHubScreen,
  EndlessHubScreen,
  FolderScreen,
} from './components/MenuScreens.jsx';
import { GameplayScreen } from './components/GameplayScreen.jsx';
import { BoardStudioScreen } from './components/BoardStudioScreen.jsx';
import { VersusHubScreen, VersusLobbyScreen } from './components/VersusScreens.jsx';
import { VersusBuilderScreen } from './components/VersusBuilderScreen.jsx';
import { VersusGameplayScreen } from './components/VersusGameplayScreen.jsx';
import { CoopHubScreen, CoopLobbyScreen } from './components/CoopScreens.jsx';
import { CoopGameplayScreen } from './components/CoopGameplayScreen.jsx';
import { OptionsModal } from './components/OptionsModal.jsx';
import { RulesModal } from './components/RulesModal.jsx';
import {
  checkOnlineApiAvailability,
  createOnlineVsClient,
  createLocalBotVsClient,
  registerAccount,
  loginAccount,
  submitSoloScore,
  submitEndlessScore,
  submitVersusWin,
} from './engine/vsApiClient.js';
import {
  createOnlineCoopClient,
  createLocalCoopBotClient,
} from './engine/coopApiClient.js';
import {
  loadCoopProgress,
  saveCoopLevelResult,
} from './engine/coopEngine.js';

export default function App() {
  const [authSession, setAuthSession] = useState(() => loadAuthSession());
  const [screen, setScreen] = useState(() => (loadAuthSession() ? 'menu' : 'auth'));
  const [options, setOptions] = useState(() => loadOptions());
  const [levels, setLevels] = useState(() => loadLevels());
  const [saves, setSaves] = useState(() => loadAllSaves());
  const [lastSession, setLastSession] = useState(() => loadLastSession());
  const [bestEndlessScore, setBestEndlessScore] = useState(() => loadBestEndlessScore());
  const [localVsWins, setLocalVsWins] = useState(() => loadLocalVsWins());
  const [devMode, setDevMode] = useState(() => loadDevMode());
  const [devToast, setDevToast] = useState('');

  const [activeFolderId, setActiveFolderId] = useState('classic');
  const [activeBoardId, setActiveBoardId] = useState(null);
  const [endlessFolderId, setEndlessFolderId] = useState('classic');
  const [endlessBoard, setEndlessBoard] = useState(null);
  const [studioReturnScreen, setStudioReturnScreen] = useState('soloHub');

  // Streamlined Versus Mode state ('mode' -> 'arena' -> 'versusRoom')
  const [vsView, setVsView] = useState('mode');
  const [vsSelectedMode, setVsSelectedMode] = useState('create_play');
  const [vsOnline, setVsOnline] = useState(false);
  const [vsCheckingOnline, setVsCheckingOnline] = useState(false);
  const [vsClient, setVsClient] = useState(null);
  const [vsSession, setVsSession] = useState(null);

  // CO-OP Mode state
  const [coopProgress, setCoopProgress] = useState(() => loadCoopProgress());
  const [coopClient, setCoopClient] = useState(null);
  const [coopSession, setCoopSession] = useState(null);

  // Global Modals
  const [showOptions, setShowOptions] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [leaderboardModal, setLeaderboardModal] = useState(null); // { mode: 'global' | 'level', board?: object }
  const [guestGateFeature, setGuestGateFeature] = useState(null); // string | null
  const [rulesModalVariantIds, setRulesModalVariantIds] = useState(null);
  const keyBufferRef = useRef({ text: '', timer: null });

  const isGuest = !authSession || authSession.isGuest;
  const isPrivileged = Boolean(devMode || authSession?.isTester);
  const isTester = isPrivileged;
  const isLockedGuest = isGuest && !isPrivileged;

  const refreshOnlineStatus = useCallback(async () => {
    setVsCheckingOnline(true);
    const available = await checkOnlineApiAvailability();
    setVsOnline(available);
    setVsCheckingOnline(false);
  }, []);

  // Check API availability on initial mount
  useEffect(() => {
    refreshOnlineStatus();
  }, [refreshOnlineStatus]);

  const updateCachedUser = useCallback((nextUser) => {
    if (!nextUser) return;
    setAuthSession((prev) => {
      if (!prev || prev.isGuest) return prev;
      const updated = { ...prev, user: nextUser };
      saveAuthSession(updated);
      return updated;
    });
  }, []);

  // Account Auth Handlers
  const handleRegister = useCallback(
    async ({ username, password }) => {
      const initialScores = collectSyncableSoloScores(levels, saves);
      const res = await registerAccount({
        username,
        password,
        initialScores,
        bestEndlessScore,
      });
      const session = {
        isGuest: false,
        authToken: res.authToken,
        user: res.user,
      };
      saveAuthSession(session);
      setAuthSession(session);
      soundEngine.playValidPlace(4);
      setScreen('menu');
    },
    [levels, saves, bestEndlessScore]
  );

  const handleLogin = useCallback(
    async ({ username, password }) => {
      const syncScores = collectSyncableSoloScores(levels, saves);
      const res = await loginAccount({
        username,
        password,
        syncScores,
        bestEndlessScore,
      });
      const session = {
        isGuest: false,
        authToken: res.authToken,
        user: res.user,
      };
      saveAuthSession(session);
      setAuthSession(session);
      soundEngine.playValidPlace(4);
      setScreen('menu');
    },
    [levels, saves, bestEndlessScore]
  );

  const handleContinueGuest = useCallback(() => {
    const guestSession = { isGuest: true, isTester: false, authToken: null, user: null };
    saveAuthSession(guestSession);
    setAuthSession(guestSession);
    setScreen('menu');
  }, []);

  const handleUnlockTester = useCallback(() => {
    setDevMode(true);
    saveDevMode(true);
    setAuthSession((prev) => {
      if (!prev || prev.isGuest) {
        const nextSession = prev?.isTester && prev?.user?.username
          ? prev
          : createTesterGuestSession();
        saveAuthSession(nextSession);
        return nextSession;
      }
      const nextSession = { ...prev, isTester: true };
      saveAuthSession(nextSession);
      return nextSession;
    });
    soundEngine.playValidPlace(4);
    const pendingFeature = guestGateFeature;
    setGuestGateFeature(null);
    setDevToast('DEV Mode Unlocked');
    window.setTimeout(() => setDevToast(''), 2400);
    if (pendingFeature === 'VS Duel') {
      setVsClient(null);
      setVsSession(null);
      setVsView('mode');
      setScreen('versusHub');
      refreshOnlineStatus();
    } else if (pendingFeature === 'CO-OP') {
      setCoopClient(null);
      setCoopSession(null);
      setScreen('coopHub');
      refreshOnlineStatus();
    }
  }, [guestGateFeature, refreshOnlineStatus]);

  const handleLockTester = useCallback(() => {
    setDevMode(false);
    saveDevMode(false);
    setAuthSession((prev) => {
      if (!prev || prev.isGuest) {
        const guestSession = { isGuest: true, isTester: false, authToken: null, user: null };
        saveAuthSession(guestSession);
        return guestSession;
      }
      const nextSession = { ...prev, isTester: false };
      saveAuthSession(nextSession);
      return nextSession;
    });
    setVsClient(null);
    setVsSession(null);
    setCoopClient(null);
    setCoopSession(null);
    setScreen((prev) => {
      if (prev === 'studio') return 'soloHub';
      if (isGuest && (prev === 'versusHub' || prev === 'versusRoom' || prev === 'coopHub' || prev === 'coopRoom')) {
        return 'modeSelect';
      }
      return prev;
    });
    soundEngine.playClick();
    setDevToast('DEV Mode Disabled');
    window.setTimeout(() => setDevToast(''), 2200);
  }, [isGuest]);

  const handleUpdateTesterName = useCallback((rawName) => {
    const clean = String(rawName || '').trim().slice(0, 24);
    if (!clean) return;
    setAuthSession((prev) => {
      if (!prev || !prev.isTester) return prev;
      const next = {
        ...prev,
        user: { ...prev.user, username: clean },
      };
      saveAuthSession(next);
      return next;
    });
    setDevToast(`Tester callsign set to ${clean}`);
    window.setTimeout(() => setDevToast(''), 2000);
  }, []);

  const handleSignOut = useCallback(() => {
    clearAuthSession();
    setAuthSession(null);
    setVsClient(null);
    setVsSession(null);
    setShowProfile(false);
    setLeaderboardModal(null);
    setGuestGateFeature(null);
    setScreen('auth');
    refreshOnlineStatus();
  }, [refreshOnlineStatus]);

  const handleSwitchToAuth = useCallback(() => {
    setShowProfile(false);
    setLeaderboardModal(null);
    setGuestGateFeature(null);
    setScreen('auth');
    refreshOnlineStatus();
  }, [refreshOnlineStatus]);

  // Score & Win Submission Handlers
  const handleSoloBoardCleared = useCallback(
    async ({ variantId, levelId, stars, bestTimeMs, heartsLeft }) => {
      if (isLockedGuest) return;
      if (!authSession?.authToken && !isTester) return;
      try {
        const res = await submitSoloScore({
          authToken: authSession?.authToken || '',
          isTester,
          variantId,
          levelId,
          stars,
          bestTimeMs,
          heartsLeft,
        });
        if (res?.ok && res.user) {
          updateCachedUser(res.user);
        }
      } catch {
        // Offline or transient failure: local save is already preserved
      }
    },
    [isLockedGuest, isTester, authSession?.authToken, updateCachedUser]
  );

  const handleEndlessBoardCleared = useCallback(
    async ({ endlessScore }) => {
      const nextBest = saveBestEndlessScore(endlessScore);
      setBestEndlessScore(nextBest);
      if (isLockedGuest) return;
      if (!authSession?.authToken && !isTester) return;
      try {
        const res = await submitEndlessScore({
          authToken: authSession?.authToken || '',
          isTester,
          endlessScore: nextBest,
        });
        if (res?.ok && res.user) {
          updateCachedUser(res.user);
        }
      } catch {
        // Keep local best cleanly
      }
    },
    [isLockedGuest, isTester, authSession?.authToken, updateCachedUser]
  );

  const handleVersusMatchWon = useCallback(async () => {
    const nextLocal = incrementLocalVsWins();
    setLocalVsWins(nextLocal);
    if (isLockedGuest) return;
    if (!authSession?.authToken && !isTester) return;
    try {
      const res = await submitVersusWin({
        authToken: authSession?.authToken || '',
        isTester,
      });
      if (res?.ok && res.user) {
        updateCachedUser(res.user);
      }
    } catch {
      // Ignore offline errors
    }
  }, [isLockedGuest, isTester, authSession?.authToken, updateCachedUser]);

  // Versus Navigation Handlers (Locked Guest blocked; #tester & Accounts allowed)
  const handleOpenVersusHub = useCallback(() => {
    if (isLockedGuest) {
      soundEngine.playMistake();
      setGuestGateFeature('VS Duel');
      return;
    }
    soundEngine.playClick();
    setVsClient(null);
    setVsSession(null);
    setVsView('mode');
    setScreen('versusHub');
    refreshOnlineStatus();
  }, [isLockedGuest, refreshOnlineStatus]);

  const handleVsSessionUpdate = useCallback((nextData) => {
    setVsSession((prev) => ({
      ...(prev || {}),
      ...nextData,
      playerToken: nextData?.playerToken || prev?.playerToken || '',
    }));
  }, []);

  const handleCreateOnlineRoom = useCallback(async ({ mode, playerName, config }) => {
    const client = createOnlineVsClient();
    const res = await client.createRoom({ mode, playerName, config });
    setVsClient(client);
    setVsSession(res);
    setScreen('versusRoom');
  }, []);

  const handleJoinOnlineRoom = useCallback(async ({ roomCode, playerName }) => {
    const client = createOnlineVsClient();
    const res = await client.joinRoom({ roomCode, playerName });
    setVsClient(client);
    setVsSession(res);
    setScreen('versusRoom');
  }, []);

  const handleStartLocalBotRoom = useCallback(async ({ mode, playerName, config }) => {
    const client = createLocalBotVsClient({ botName: 'Bot Nova' });
    const res = await client.createRoom({ mode, playerName, config });
    setVsClient(client);
    setVsSession(res);
    setScreen('versusRoom');
  }, []);

  const handleLeaveVersusRoom = useCallback(() => {
    soundEngine.playClick();
    setVsClient(null);
    setVsSession(null);
    setVsView('arena');
    setScreen('versusHub');
  }, []);

  // CO-OP Mode Handlers
  const handleOpenCoopHub = useCallback(() => {
    if (isLockedGuest) {
      soundEngine.playMistake();
      setGuestGateFeature('CO-OP');
      return;
    }
    soundEngine.playClick();
    setCoopClient(null);
    setCoopSession(null);
    setScreen('coopHub');
    refreshOnlineStatus();
  }, [isLockedGuest, refreshOnlineStatus]);

  const handleCoopSessionUpdate = useCallback((nextData) => {
    setCoopSession((prev) => ({
      ...(prev || {}),
      ...nextData,
      playerToken: nextData?.playerToken || prev?.playerToken || '',
    }));
  }, []);

  const handleCreateOnlineCoop = useCallback(async ({ playerName, config, unlockedLevel, isTester }) => {
    const client = createOnlineCoopClient();
    const res = await client.createRoom({ playerName, config, unlockedLevel, isTester });
    setCoopClient(client);
    setCoopSession(res);
    setScreen('coopRoom');
  }, []);

  const handleJoinOnlineCoop = useCallback(async ({ roomCode, playerName, unlockedLevel, isTester }) => {
    const client = createOnlineCoopClient();
    const res = await client.joinRoom({ roomCode, playerName, unlockedLevel, isTester });
    setCoopClient(client);
    setCoopSession(res);
    setScreen('coopRoom');
  }, []);

  const handleStartBotCoop = useCallback(async ({ playerName, config, unlockedLevel, isTester }) => {
    const client = createLocalCoopBotClient({ botName: 'Bot Echo' });
    const res = await client.createRoom({ playerName, config, unlockedLevel, isTester });
    setCoopClient(client);
    setCoopSession(res);
    setScreen('coopRoom');
  }, []);

  const handleLeaveCoopRoom = useCallback(() => {
    soundEngine.playClick();
    setCoopClient(null);
    setCoopSession(null);
    setScreen('coopHub');
  }, []);

  const handleCoopLevelCleared = useCallback((levelId, result) => {
    const nextProgress = saveCoopLevelResult(levelId, result);
    setCoopProgress(nextProgress);
  }, []);

  // Unified Dev / Tester Mode (#dev) Handlers
  const unlockDevMode = handleUnlockTester;
  const lockDevMode = handleLockTester;

  useEffect(() => {
    const onHashChange = () => {
      if (isDevUrlHash()) {
        unlockDevMode();
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [unlockDevMode]);

  useEffect(() => {
    const inSoloSection = screen === 'soloHub' || screen === 'folder' || screen === 'modeSelect';
    if (!inSoloSection || isPrivileged) {
      keyBufferRef.current.text = '';
      return undefined;
    }

    const onKeyDown = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable) {
        return;
      }
      if (typeof e.key !== 'string' || e.key.length !== 1) return;

      const nextText = (keyBufferRef.current.text + e.key.toLowerCase()).slice(-7);
      keyBufferRef.current.text = nextText;

      if (keyBufferRef.current.timer) {
        window.clearTimeout(keyBufferRef.current.timer);
      }
      keyBufferRef.current.timer = window.setTimeout(() => {
        keyBufferRef.current.text = '';
      }, 2500);

      if (nextText.endsWith('#dev') || nextText.endsWith('#tester')) {
        keyBufferRef.current.text = '';
        unlockDevMode();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      if (keyBufferRef.current.timer) {
        window.clearTimeout(keyBufferRef.current.timer);
      }
    };
  }, [screen, isPrivileged, unlockDevMode]);

  // Sync document theme
  useEffect(() => {
    const activeTheme = options.theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', activeTheme);
  }, [options.theme]);

  // Sync audio synthesizer
  useEffect(() => {
    soundEngine.configure({
      masterSound: options.masterSound,
      clickSfx: options.clickSfx,
    });
  }, [options.masterSound, options.clickSfx]);

  const handleUpdateOptions = useCallback((patch) => {
    setOptions((prev) => {
      const next = { ...prev, ...patch };
      saveOptions(next);
      return next;
    });
  }, []);

  const handleToggleTheme = useCallback(() => {
    soundEngine.playClick();
    setOptions((prev) => {
      const next = { ...prev, theme: prev.theme === 'dark' ? 'light' : 'dark' };
      saveOptions(next);
      return next;
    });
  }, []);

  const handleUpdateLevels = useCallback((nextLevels) => {
    setLevels(nextLevels);
    saveLevels(nextLevels);
  }, []);

  const handleSaveBoardChange = useCallback((boardId, boardSave) => {
    const nextSaves = saveBoardState(boardId, boardSave);
    setSaves(nextSaves);
  }, []);

  const handleClearBoardSave = useCallback((boardId) => {
    const nextSaves = clearBoardSave(boardId);
    setSaves(nextSaves);
  }, []);

  const handleResetBoardRetry = useCallback((boardId, givensArray) => {
    const { allSaves } = resetBoardForRetry(boardId, givensArray);
    setSaves(allSaves);
  }, []);

  const handleLaunchEndlessVariant = useCallback((folderId) => {
    const nextBoard = generateEndlessBoard(folderId);
    setEndlessFolderId(folderId);
    setEndlessBoard(nextBoard);
    setScreen('endlessPlay');
    soundEngine.playClick();
  }, []);

  const handleResetAllProgress = useCallback(() => {
    resetAllProgressStorage();
    setSaves({});
    setLastSession(null);
  }, []);

  const openBoard = useCallback((folderId, boardId) => {
    setActiveFolderId(folderId);
    setActiveBoardId(boardId);
    setLastSession({ folderId, boardId, updatedAt: Date.now() });
    saveLastSession(folderId, boardId);
    setScreen('play');
    soundEngine.playClick();
  }, []);

  const openStudio = useCallback(
    (folderId, returnTo) => {
      if (!isPrivileged) return;
      setActiveFolderId(folderId || 'classic');
      setStudioReturnScreen(returnTo);
      setScreen('studio');
      soundEngine.playClick();
    },
    [isPrivileged]
  );

  // Global star & board completion summary (maxStars = totalBoards * 3)
  const { totalBoards, totalCompleted, totalEarnedStars, totalMaxStars } = useMemo(() => {
    let boardsCount = 0;
    let doneCount = 0;
    let earnedStars = 0;
    let maxStars = 0;
    for (const folder of VARIANT_FOLDERS) {
      const list = levels[folder.id] || [];
      const pack = getPackStarStats(list, saves);
      boardsCount += pack.totalBoards;
      doneCount += pack.completedCount;
      earnedStars += pack.earnedStars;
      maxStars += pack.maxStars;
    }
    return {
      totalBoards: boardsCount,
      totalCompleted: doneCount,
      totalEarnedStars: earnedStars,
      totalMaxStars: maxStars,
    };
  }, [levels, saves]);

  // Resolve Resume Last Board shortcut
  const resumeInfo = useMemo(() => {
    if (lastSession?.folderId && lastSession?.boardId) {
      const list = levels[lastSession.folderId] || [];
      const board = list.find((b) => b.id === lastSession.boardId);
      if (board) {
        const stats = getBoardCompletionStats(board, saves[board.id]);
        if (stats.status === 'in_progress') {
          return { folderId: lastSession.folderId, board, stats };
        }
      }
    }
    let latest = null;
    for (const folder of VARIANT_FOLDERS) {
      for (const board of levels[folder.id] || []) {
        const save = saves[board.id];
        const stats = getBoardCompletionStats(board, save);
        if (stats.status === 'in_progress') {
          if (!latest || (save?.updatedAt || 0) > (latest.updatedAt || 0)) {
            latest = { folderId: folder.id, board, stats, updatedAt: save?.updatedAt || 0 };
          }
        }
      }
    }
    return latest;
  }, [lastSession, levels, saves]);

  const activeFolderBoards = levels[activeFolderId] || [];
  const activeBoard = activeFolderBoards.find((b) => b.id === activeBoardId) || null;
  const nextBoardId = useMemo(() => {
    if (!activeBoard) return null;
    const idx = activeFolderBoards.findIndex((b) => b.id === activeBoard.id);
    return idx >= 0 && idx + 1 < activeFolderBoards.length
      ? activeFolderBoards[idx + 1].id
      : null;
  }, [activeBoard, activeFolderBoards]);

  const activeTheme = options.theme === 'dark' ? 'dark' : 'light';

  const handleOpenProfile = useCallback(() => {
    soundEngine.playClick();
    setShowProfile(true);
  }, []);

  const handleOpenGlobalLeaderboard = useCallback(() => {
    soundEngine.playClick();
    setLeaderboardModal({ mode: 'global', board: null });
  }, []);

  const handleOpenLevelRank = useCallback((board) => {
    soundEngine.playClick();
    setLeaderboardModal({ mode: 'level', board });
  }, []);

  const handleGuestBlocked = useCallback((featureLabel) => {
    soundEngine.playMistake();
    setGuestGateFeature(featureLabel);
  }, []);

  return (
    <>
      {screen === 'auth' && (
        <AuthScreen
          theme={activeTheme}
          onToggleTheme={handleToggleTheme}
          isOnline={vsOnline}
          checkingOnline={vsCheckingOnline}
          onLogin={handleLogin}
          onRegister={handleRegister}
          onContinueGuest={handleContinueGuest}
        />
      )}

      {screen === 'menu' && (
        <MainMenuScreen
          theme={activeTheme}
          onToggleTheme={handleToggleTheme}
          authSession={authSession}
          onOpenProfile={handleOpenProfile}
          onOpenLeaderboard={handleOpenGlobalLeaderboard}
          resumeInfo={resumeInfo}
          totalEarnedStars={totalEarnedStars}
          totalMaxStars={totalMaxStars}
          totalCompleted={totalCompleted}
          totalBoards={totalBoards}
          onPlay={() => {
            soundEngine.playClick();
            setScreen('modeSelect');
          }}
          onResume={openBoard}
          onOpenOptions={() => {
            soundEngine.playClick();
            setShowOptions(true);
          }}
          onOpenCredits={() => {
            soundEngine.playClick();
            setScreen('credits');
          }}
          onQuit={() => {
            soundEngine.playClick();
            setScreen('quit');
          }}
        />
      )}
      
        {screen === 'credits' && (
          <CreditsScreen
            onBack={() => {
              soundEngine.playClick();
              setScreen('menu');
            }}
          />
        )}

      {screen === 'quit' && (
        <QuitScreen
          onReturnToMenu={() => {
            soundEngine.playClick();
            setScreen('menu');
          }}
        />
      )}

      {screen === 'modeSelect' && (
        <ModeSelectScreen
          theme={activeTheme}
          onToggleTheme={handleToggleTheme}
          authSession={authSession}
          onOpenProfile={handleOpenProfile}
          totalEarnedStars={totalEarnedStars}
          totalMaxStars={totalMaxStars}
          onSelectSolo={() => {
            soundEngine.playClick();
            setScreen('soloHub');
          }}
          onSelectEndless={() => {
            soundEngine.playClick();
            setScreen('endlessHub');
          }}
          onSelectCoop={handleOpenCoopHub}
          onSelectVersus={handleOpenVersusHub}
          onGuestBlocked={handleGuestBlocked}
          onBack={() => {
            soundEngine.playClick();
            setScreen('menu');
          }}
        />
      )}

      {screen === 'coopHub' && !isLockedGuest && (
        <CoopHubScreen
          theme={activeTheme}
          onToggleTheme={handleToggleTheme}
          authSession={authSession}
          devMode={isPrivileged}
          onOpenProfile={handleOpenProfile}
          coopProgress={coopProgress}
          isOnline={vsOnline}
          checkingOnline={vsCheckingOnline}
          onRecheckOnline={refreshOnlineStatus}
          onBack={() => {
            soundEngine.playClick();
            setScreen('modeSelect');
          }}
          onOpenOptions={() => {
            soundEngine.playClick();
            setShowOptions(true);
          }}
          onCreateOnlineCoop={handleCreateOnlineCoop}
          onJoinOnlineCoop={handleJoinOnlineCoop}
          onStartBotCoop={handleStartBotCoop}
        />
      )}

      {screen === 'coopRoom' && !isLockedGuest && coopClient && coopSession && (
        <>
          {coopSession.room.status === 'waiting' && (
            <CoopLobbyScreen
              theme={activeTheme}
              onToggleTheme={handleToggleTheme}
              authSession={authSession}
              devMode={isPrivileged}
              onOpenProfile={handleOpenProfile}
              coopProgress={coopProgress}
              client={coopClient}
              session={coopSession}
              onSessionUpdate={handleCoopSessionUpdate}
              onLeaveRoom={handleLeaveCoopRoom}
            />
          )}

          {(coopSession.room.status === 'playing' || coopSession.room.status === 'finished') && (
            <CoopGameplayScreen
              key={`${coopSession.room.roomCode}-coop-play`}
              theme={activeTheme}
              onToggleTheme={handleToggleTheme}
              client={coopClient}
              session={coopSession}
              coopProgress={coopProgress}
              options={options}
              onSessionUpdate={handleCoopSessionUpdate}
              onLevelCleared={handleCoopLevelCleared}
              onLeaveMatch={handleLeaveCoopRoom}
              onOpenRules={(ids) => {
                soundEngine.playClick();
                setRulesModalVariantIds(ids);
              }}
              onOpenOptions={() => {
                soundEngine.playClick();
                setShowOptions(true);
              }}
            />
          )}
        </>
      )}

      {screen === 'versusHub' && !isLockedGuest && (
        <VersusHubScreen
          theme={activeTheme}
          onToggleTheme={handleToggleTheme}
          authSession={authSession}
          onOpenProfile={handleOpenProfile}
          view={vsView}
          onViewChange={setVsView}
          selectedMode={vsSelectedMode}
          onSelectMode={setVsSelectedMode}
          isOnline={vsOnline}
          checkingOnline={vsCheckingOnline}
          onRecheckOnline={refreshOnlineStatus}
          onBackToModes={() => {
            soundEngine.playClick();
            setScreen('modeSelect');
          }}
          onOpenOptions={() => {
            soundEngine.playClick();
            setShowOptions(true);
          }}
          onCreateOnlineRoom={handleCreateOnlineRoom}
          onJoinOnlineRoom={handleJoinOnlineRoom}
          onStartLocalBotRoom={handleStartLocalBotRoom}
        />
      )}

      {screen === 'versusRoom' && !isLockedGuest && vsClient && vsSession && (
        <>
          {vsSession.room.status === 'waiting' && (
            <VersusLobbyScreen
              theme={activeTheme}
              onToggleTheme={handleToggleTheme}
              authSession={authSession}
              onOpenProfile={handleOpenProfile}
              client={vsClient}
              session={vsSession}
              onSessionUpdate={handleVsSessionUpdate}
              onLeaveRoom={handleLeaveVersusRoom}
            />
          )}

          {vsSession.room.status === 'building' && (
            <VersusBuilderScreen
              key={`${vsSession.room.roomCode}-build`}
              theme={activeTheme}
              onToggleTheme={handleToggleTheme}
              client={vsClient}
              session={vsSession}
              options={options}
              onSessionUpdate={handleVsSessionUpdate}
              onLeaveMatch={handleLeaveVersusRoom}
              onOpenRules={(ids) => {
                soundEngine.playClick();
                setRulesModalVariantIds(ids);
              }}
            />
          )}

          {(vsSession.room.status === 'playing' || vsSession.room.status === 'finished') && (
            <VersusGameplayScreen
              key={`${vsSession.room.roomCode}-play`}
              theme={activeTheme}
              onToggleTheme={handleToggleTheme}
              client={vsClient}
              session={vsSession}
              options={options}
              onSessionUpdate={handleVsSessionUpdate}
              onMatchWon={handleVersusMatchWon}
              onLeaveMatch={handleLeaveVersusRoom}
              onOpenRules={(ids) => {
                soundEngine.playClick();
                setRulesModalVariantIds(ids);
              }}
              onOpenOptions={() => {
                soundEngine.playClick();
                setShowOptions(true);
              }}
            />
          )}
        </>
      )}

      {screen === 'endlessHub' && (
        <EndlessHubScreen
          theme={activeTheme}
          onToggleTheme={handleToggleTheme}
          authSession={authSession}
          onOpenProfile={handleOpenProfile}
          onBack={() => {
            soundEngine.playClick();
            setScreen('modeSelect');
          }}
          onLaunchEndlessVariant={handleLaunchEndlessVariant}
          onOpenOptions={() => {
            soundEngine.playClick();
            setShowOptions(true);
          }}
        />
      )}

      {screen === 'endlessPlay' && endlessBoard && (
        <GameplayScreen
          key={endlessBoard.id}
          mode="endless"
          theme={activeTheme}
          onToggleTheme={handleToggleTheme}
          folderId={endlessFolderId}
          board={endlessBoard}
          initialSave={null}
          options={options}
          nextBoardId={null}
          onEndlessBoardCleared={handleEndlessBoardCleared}
          onNextRandomBoard={() => handleLaunchEndlessVariant(endlessFolderId)}
          onBackToFolder={() => {
            soundEngine.playClick();
            setScreen('endlessHub');
          }}
          onOpenRules={(ids) => {
            soundEngine.playClick();
            setRulesModalVariantIds(ids);
          }}
          onOpenOptions={() => {
            soundEngine.playClick();
            setShowOptions(true);
          }}
        />
      )}

      {screen === 'soloHub' && (
        <SoloHubScreen
          theme={activeTheme}
          onToggleTheme={handleToggleTheme}
          authSession={authSession}
          onOpenProfile={handleOpenProfile}
          levels={levels}
          saves={saves}
          devMode={isPrivileged}
          onUnlockDev={unlockDevMode}
          onLockDev={lockDevMode}
          onBack={() => {
            soundEngine.playClick();
            setScreen('modeSelect');
          }}
          onSelectFolder={(fId) => {
            soundEngine.playClick();
            setActiveFolderId(fId);
            setScreen('folder');
          }}
          onOpenStudio={(fId) => openStudio(fId, 'soloHub')}
          onOpenOptions={() => {
            soundEngine.playClick();
            setShowOptions(true);
          }}
        />
      )}

      {screen === 'folder' && (
        <FolderScreen
          theme={activeTheme}
          onToggleTheme={handleToggleTheme}
          authSession={authSession}
          onOpenProfile={handleOpenProfile}
          folderId={activeFolderId}
          boards={activeFolderBoards}
          saves={saves}
          devMode={isPrivileged}
          onUnlockDev={unlockDevMode}
          onLockDev={lockDevMode}
          onBack={() => {
            soundEngine.playClick();
            setScreen('soloHub');
          }}
          onOpenBoard={openBoard}
          onResetBoard={(boardId, givens) => {
            handleResetBoardRetry(boardId, givens);
            soundEngine.playClick();
          }}
          onOpenLevelRank={handleOpenLevelRank}
          onOpenRules={(ids) => {
            soundEngine.playClick();
            setRulesModalVariantIds(ids);
          }}
          onOpenStudio={(fId) => openStudio(fId, 'folder')}
        />
      )}

      {screen === 'play' && activeBoard && (
        <GameplayScreen
          key={activeBoard.id}
          mode="solo"
          theme={activeTheme}
          onToggleTheme={handleToggleTheme}
          folderId={activeFolderId}
          board={activeBoard}
          initialSave={saves[activeBoard.id] || null}
          options={options}
          nextBoardId={nextBoardId}
          onSaveChange={handleSaveBoardChange}
          onResetBoardRetry={handleResetBoardRetry}
          onSoloBoardCleared={handleSoloBoardCleared}
          onBackToFolder={() => {
            soundEngine.playClick();
            setScreen('folder');
          }}
          onOpenNextBoard={openBoard}
          onOpenRules={(ids) => {
            soundEngine.playClick();
            setRulesModalVariantIds(ids);
          }}
          onOpenOptions={() => {
            soundEngine.playClick();
            setShowOptions(true);
          }}
        />
      )}

      {screen === 'studio' && isPrivileged && (
        <BoardStudioScreen
          initialFolderId={activeFolderId}
          levels={levels}
          onUpdateLevels={handleUpdateLevels}
          onClearBoardSave={handleClearBoardSave}
          onLockDev={lockDevMode}
          onBack={() => {
            soundEngine.playClick();
            setScreen(studioReturnScreen);
          }}
          onTestPlay={(fId, bId) => openBoard(fId, bId)}
        />
      )}

      {devToast && (
        <div
          role="status"
          className="game-card animate-modal-enter font-tabular fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-full px-4 py-2 text-xs font-extrabold text-[var(--accent-coral)]"
        >
          {devToast}
        </div>
      )}

      {/* Global Modals */}
      <ProfileModal
        isOpen={showProfile}
        authSession={authSession}
        devMode={isPrivileged}
        localStats={{
          totalEarnedStars,
          totalMaxStars,
          totalCompleted,
          totalBoards,
          bestEndlessScore,
          localVsWins,
        }}
        onRefreshUser={updateCachedUser}
        onUnlockTester={handleUnlockTester}
        onLockTester={handleLockTester}
        onUpdateTesterName={handleUpdateTesterName}
        onSignOut={handleSignOut}
        onSwitchToAuth={handleSwitchToAuth}
        onClose={() => setShowProfile(false)}
      />

      <LeaderboardModal
        isOpen={Boolean(leaderboardModal)}
        mode={leaderboardModal?.mode || 'global'}
        levelBoard={leaderboardModal?.board || null}
        authSession={authSession}
        onSwitchToAuth={handleSwitchToAuth}
        onUnlockTester={handleUnlockTester}
        onClose={() => setLeaderboardModal(null)}
      />

      <GuestGateModal
        isOpen={Boolean(guestGateFeature)}
        featureLabel={guestGateFeature || 'Online Multiplayer & Leaderboards'}
        onSignIn={handleSwitchToAuth}
        onUnlockTester={handleUnlockTester}
        onClose={() => setGuestGateFeature(null)}
      />

      <OptionsModal
        isOpen={showOptions}
        options={options}
        onUpdateOptions={handleUpdateOptions}
        onResetProgress={handleResetAllProgress}
        onClose={() => setShowOptions(false)}
      />

      <RulesModal
        isOpen={Boolean(rulesModalVariantIds)}
        variantIds={rulesModalVariantIds || ['classic']}
        onClose={() => setRulesModalVariantIds(null)}
      />
    </>
  );
}
