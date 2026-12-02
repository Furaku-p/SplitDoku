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
  loadDevMode,
  saveDevMode,
  isDevUrlHash,
} from './state/storage.js';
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
import { OptionsModal } from './components/OptionsModal.jsx';
import { RulesModal } from './components/RulesModal.jsx';
import {
  checkOnlineApiAvailability,
  createOnlineVsClient,
  createLocalBotVsClient,
} from './engine/vsApiClient.js';

export default function App() {
  const [screen, setScreen] = useState('menu'); // 'menu' | 'quit' | 'modeSelect' | 'soloHub' | 'folder' | 'play' | 'studio'
  const [options, setOptions] = useState(() => loadOptions());
  const [levels, setLevels] = useState(() => loadLevels());
  const [saves, setSaves] = useState(() => loadAllSaves());
  const [lastSession, setLastSession] = useState(() => loadLastSession());
  const [devMode, setDevMode] = useState(() => loadDevMode());
  const [devToast, setDevToast] = useState('');

  const [activeFolderId, setActiveFolderId] = useState('classic');
  const [activeBoardId, setActiveBoardId] = useState(null);
  const [endlessFolderId, setEndlessFolderId] = useState('classic');
  const [endlessBoard, setEndlessBoard] = useState(null);
  const [studioReturnScreen, setStudioReturnScreen] = useState('soloHub');

  // Versus Mode state (4-step sequential flow: 1=Callsign, 2=Mode, 3=Arena, 4=Room Lobby)
  const [vsStep, setVsStep] = useState(1);
  const [vsSelectedMode, setVsSelectedMode] = useState('create_play');
  const [vsOnline, setVsOnline] = useState(false);
  const [vsCheckingOnline, setVsCheckingOnline] = useState(false);
  const [vsClient, setVsClient] = useState(null);
  const [vsSession, setVsSession] = useState(null);

  const [showOptions, setShowOptions] = useState(false);
  const [rulesModalVariantIds, setRulesModalVariantIds] = useState(null);
  const keyBufferRef = useRef({ text: '', timer: null });

  const refreshVsOnlineStatus = useCallback(async () => {
    setVsCheckingOnline(true);
    const available = await checkOnlineApiAvailability();
    setVsOnline(available);
    setVsCheckingOnline(false);
  }, []);

  const handleOpenVersusHub = useCallback(() => {
    soundEngine.playClick();
    setVsClient(null);
    setVsSession(null);
    setVsStep(1);
    setScreen('versusHub');
    refreshVsOnlineStatus();
  }, [refreshVsOnlineStatus]);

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
    setVsStep(3);
    setScreen('versusHub');
  }, []);

  const showDevNotice = useCallback((msg) => {
    setDevToast(msg);
    window.setTimeout(() => setDevToast(''), 2200);
  }, []);

  const unlockDevMode = useCallback(() => {
    setDevMode(true);
    saveDevMode(true);
    soundEngine.playValidPlace(4);
    showDevNotice('DEV MODE (#dev) Unlocked');
  }, [showDevNotice]);

  const lockDevMode = useCallback(() => {
    setDevMode(false);
    saveDevMode(false);
    soundEngine.playClick();
    setScreen((prev) => (prev === 'studio' ? 'soloHub' : prev));
    showDevNotice('Dev Mode Locked');
  }, [showDevNotice]);

  // Listen for live URL hash change (#dev)
  useEffect(() => {
    const onHashChange = () => {
      if (isDevUrlHash()) {
        unlockDevMode();
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [unlockDevMode]);

  // Secret keyboard sequence listener: type "#dev" while in Solo (SoloHub or Folder)
  useEffect(() => {
    const inSoloSection = screen === 'soloHub' || screen === 'folder';
    if (!inSoloSection || devMode) {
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

      const nextText = (keyBufferRef.current.text + e.key).slice(-4);
      keyBufferRef.current.text = nextText;

      if (keyBufferRef.current.timer) {
        window.clearTimeout(keyBufferRef.current.timer);
      }
      keyBufferRef.current.timer = window.setTimeout(() => {
        keyBufferRef.current.text = '';
      }, 2500);

      if (nextText === '#dev') {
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
  }, [screen, devMode, unlockDevMode]);

  // Sync document data-theme attribute (Warm Light default / Cozy Dark)
  useEffect(() => {
    const activeTheme = options.theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', activeTheme);
  }, [options.theme]);

  // Sync audio synthesizer with options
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
      if (!devMode) return;
      setActiveFolderId(folderId || 'classic');
      setStudioReturnScreen(returnTo);
      setScreen('studio');
      soundEngine.playClick();
    },
    [devMode]
  );

  // Compute global completion summary
  const { totalBoards, totalCompleted } = useMemo(() => {
    let boardsCount = 0;
    let doneCount = 0;
    for (const folder of VARIANT_FOLDERS) {
      const list = levels[folder.id] || [];
      boardsCount += list.length;
      for (const b of list) {
        if (getBoardCompletionStats(b, saves[b.id]).status === 'completed') {
          doneCount++;
        }
      }
    }
    return { totalBoards: boardsCount, totalCompleted: doneCount };
  }, [levels, saves]);

  // Resolve Resume Last Board shortcut if an active unfinished board exists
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
    // Fallback: find most recently updated in_progress board across all folders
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

  return (
    <>
      {screen === 'menu' && (
        <MainMenuScreen
          theme={activeTheme}
          onToggleTheme={handleToggleTheme}
          resumeInfo={resumeInfo}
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
          onQuit={() => {
            soundEngine.playClick();
            setScreen('quit');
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
          totalCompleted={totalCompleted}
          totalBoards={totalBoards}
          onSelectSolo={() => {
            soundEngine.playClick();
            setScreen('soloHub');
          }}
          onSelectEndless={() => {
            soundEngine.playClick();
            setScreen('endlessHub');
          }}
          onSelectVersus={handleOpenVersusHub}
          onBack={() => {
            soundEngine.playClick();
            setScreen('menu');
          }}
        />
      )}

      {screen === 'versusHub' && (
        <VersusHubScreen
          theme={activeTheme}
          onToggleTheme={handleToggleTheme}
          step={vsStep}
          onStepChange={setVsStep}
          selectedMode={vsSelectedMode}
          onSelectMode={setVsSelectedMode}
          isOnline={vsOnline}
          checkingOnline={vsCheckingOnline}
          onRecheckOnline={refreshVsOnlineStatus}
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

      {screen === 'versusRoom' && vsClient && vsSession && (
        <>
          {vsSession.room.status === 'waiting' && (
            <VersusLobbyScreen
              theme={activeTheme}
              onToggleTheme={handleToggleTheme}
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
          levels={levels}
          saves={saves}
          devMode={devMode}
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
          folderId={activeFolderId}
          boards={activeFolderBoards}
          saves={saves}
          devMode={devMode}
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

      {screen === 'studio' && devMode && (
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
