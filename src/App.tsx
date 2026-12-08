import { useCallback, useEffect, useRef, useState } from 'react';
import { BuildBuyTray } from './components/BuildBuyTray';
import { CareerModal } from './components/CareerModal';
import { CharacterStudioModal } from './components/CharacterStudioModal';
import { IsometricWorld } from './components/IsometricWorld';
import { LiveHud } from './components/LiveHud';
import { TitleScreen } from './components/TitleScreen';
import { CAREERS } from './data/careers';
import { FLOOR_CATALOG, FURNITURE_BY_ID, WALL_CATALOG } from './data/catalog';
import { createDefaultSim, createEmptyLotState, createStarterHouseState } from './data/starterLot';
import { canPlaceFurniture, findInteractionSpot, formatGameTime, getFurnitureFootprint } from './engine/grid';
import { enqueueInteraction, sendSimToWork, tickSimulation } from './engine/simulation';
import {
  BuildTool,
  CareerId,
  FloatingPopup,
  FloorType,
  GameMode,
  GameScreen,
  GameState,
  NeedKey,
  NotificationItem,
  Sim,
  SimAppearance,
  SimTrait,
  WallDisplayMode,
  WallStyle,
} from './types/game';
import { sfx } from './utils/sound';

const SAVE_KEY = 'lifesim_save_v1';

export default function App() {
  const [screen, setScreen] = useState<GameScreen>('TITLE_MENU');
  const [hasSavedGame, setHasSavedGame] = useState<boolean>(() => {
    try {
      return Boolean(localStorage.getItem(SAVE_KEY));
    } catch {
      return false;
    }
  });

  const [gameState, setGameState] = useState<GameState>(() => createStarterHouseState());
  const gameStateRef = useRef(gameState);
  gameStateRef.current = gameState;

  const [mode, setMode] = useState<GameMode>('LIVE');
  const [wallMode, setWallMode] = useState<WallDisplayMode>('CUTAWAY');
  const [muted, setMuted] = useState(false);
  const [zoom, setZoom] = useState(1);

  // Build / Buy state
  const [buildTool, setBuildTool] = useState<BuildTool>('room');
  const [selectedFloor, setSelectedFloor] = useState<FloorType>('wood_oak');
  const [selectedWallStyle, setSelectedWallStyle] = useState<WallStyle>('plaster_cream');
  const [selectedBuyItemId, setSelectedBuyItemId] = useState<string | null>('sofa');
  const [selectedBuyColor, setSelectedBuyColor] = useState<string>('#5B7B8C');
  const [buyRotation, setBuyRotation] = useState<0 | 1 | 2 | 3>(0);

  // Modals & notifications
  const [showStudioModal, setShowStudioModal] = useState(false);
  const [showCareerModal, setShowCareerModal] = useState(false);
  const [popups, setPopups] = useState<FloatingPopup[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [cameraFocusSignal, setCameraFocusSignal] = useState<{ x: number; y: number; seq: number } | null>(null);

  const pushNotice = useCallback((notice: NotificationItem) => {
    setNotifications((prev) => [notice, ...prev].slice(0, 4));
  }, []);

  const pushPopup = useCallback((x: number, y: number, text: string, color: string) => {
    setPopups((prev) => [
      ...prev.filter((p) => Date.now() - p.createdAt < 2200),
      { id: `pop_${Date.now()}_${Math.random()}`, x, y, text, color, createdAt: Date.now() },
    ]);
  }, []);

  // Auto-save every 8 seconds while playing
  useEffect(() => {
    if (screen !== 'PLAYING') return;
    const timer = setInterval(() => {
      try {
        localStorage.setItem(SAVE_KEY, JSON.stringify(gameStateRef.current));
        setHasSavedGame(true);
      } catch {
        // ignore quota errors
      }
    }, 8000);
    return () => clearInterval(timer);
  }, [screen]);

  // Simulation tick loop
  useEffect(() => {
    if (screen !== 'PLAYING') return;
    let lastTime = performance.now();
    const interval = setInterval(() => {
      const now = performance.now();
      const dt = Math.min(0.2, (now - lastTime) / 1000);
      lastTime = now;

      // Pause simulation naturally while decorating or building
      if (mode !== 'LIVE' || showStudioModal || showCareerModal) return;

      const result = tickSimulation(gameStateRef.current, dt);
      setGameState(result.state);
      if (result.popups.length > 0) {
        setPopups((prev) => [
          ...prev.filter((p) => Date.now() - p.createdAt < 2200),
          ...result.popups,
        ]);
      }
      if (result.notifications.length > 0) {
        setNotifications((prev) => [...result.notifications, ...prev].slice(0, 4));
      }
      if (result.openWardrobeForSimId) {
        setGameState((prev) => ({ ...prev, activeSimId: result.openWardrobeForSimId! }));
        setShowStudioModal(true);
      }
      for (const ev of result.events) {
        if (ev === 'cash') sfx.cash();
        if (ev === 'success') sfx.success();
      }
    }, 100);
    return () => clearInterval(interval);
  }, [screen, mode, showStudioModal, showCareerModal]);

  // Keyboard shortcuts ('R' to rotate in Buy mode, Space to pause)
  useEffect(() => {
    if (screen !== 'PLAYING') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'r' || e.key === 'R' || e.key === 'к' || e.key === 'К') {
        if (mode === 'BUY') {
          setBuyRotation((r) => ((r + 1) % 4) as 0 | 1 | 2 | 3);
          sfx.click();
        }
      }
      if (e.key === ' ' && mode === 'LIVE' && !showStudioModal && !showCareerModal) {
        e.preventDefault();
        setGameState((prev) => ({ ...prev, speed: prev.speed === 0 ? 1 : 0 }));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screen, mode, showStudioModal, showCareerModal]);

  // Start / Load handlers
  const handleContinue = () => {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as GameState;
        setGameState(parsed);
        setScreen('PLAYING');
        sfx.success();
        return;
      }
    } catch {
      // fallback
    }
    setGameState(createStarterHouseState());
    setScreen('PLAYING');
  };

  const handleStartStarterHouse = () => {
    const fresh = createStarterHouseState();
    setGameState(fresh);
    setMode('LIVE');
    setScreen('PLAYING');
    sfx.success();
  };

  const handleStartEmptyLot = () => {
    const empty = createEmptyLotState();
    setGameState(empty);
    setMode('BUILD');
    setBuildTool('room');
    setScreen('PLAYING');
    sfx.click();
  };

  // Live Mode Handlers
  const handleFloorClickLive = (gx: number, gy: number) => {
    const active = gameState.sims.find((s) => s.id === gameState.activeSimId);
    if (!active || active.career.isAtWork) return;
    sfx.click();
    setGameState((prev) =>
      enqueueInteraction(
        prev,
        active.id,
        { interactionId: 'walk_to', label: 'Идёт к точке', x: gx, y: gy },
        true
      )
    );
  };

  const handleSelectFurnitureInteraction = (furnitureId: string, interactionId: string) => {
    const obj = gameState.furniture.find((f) => f.id === furnitureId);
    const cat = obj ? FURNITURE_BY_ID[obj.typeId] : undefined;
    const inter = cat?.interactions.find((it) => it.id === interactionId);
    if (!obj || !inter) return;
    sfx.click();
    setGameState((prev) =>
      enqueueInteraction(
        prev,
        prev.activeSimId,
        {
          objectId: furnitureId,
          interactionId,
          label: inter.label,
          x: obj.x,
          y: obj.y,
        },
        true
      )
    );
  };

  const handleSelectSimInteraction = (targetSimId: string) => {
    const target = gameState.sims.find((s) => s.id === targetSimId);
    if (!target) return;
    sfx.click();
    setGameState((prev) =>
      enqueueInteraction(
        prev,
        prev.activeSimId,
        {
          targetSimId,
          interactionId: 'chat_sim',
          label: `Поболтать с ${target.name}`,
          x: Math.round(target.x),
          y: Math.round(target.y),
        },
        true
      )
    );
  };

  const handleQuickFixNeed = (simId: string, need: NeedKey) => {
    const sim = gameState.sims.find((s) => s.id === simId);
    if (!sim || sim.career.isAtWork) return;

    if (need === 'social') {
      const other = gameState.sims.find((s) => s.id !== simId && !s.career.isAtWork);
      if (other) {
        sfx.click();
        setGameState((prev) =>
          enqueueInteraction(
            prev,
            simId,
            {
              targetSimId: other.id,
              interactionId: 'chat_sim',
              label: `Поболтать с ${other.name}`,
              x: Math.round(other.x),
              y: Math.round(other.y),
            },
            true
          )
        );
        return;
      }
    }

    let best: { fid: string; iid: string; label: string; x: number; y: number; score: number } | null = null;
    for (const f of gameState.furniture) {
      const cat = FURNITURE_BY_ID[f.typeId];
      if (!cat) continue;
      for (const inter of cat.interactions) {
        if (inter.opensWardrobe) continue;
        const gain = inter.needDeltas[need] ?? 0;
        if (gain <= 0) continue;
        if (inter.moneyDelta && inter.moneyDelta < 0 && gameState.funds + inter.moneyDelta < 0) continue;
        const reach = findInteractionSpot(gameState, sim.x, sim.y, f);
        if (!reach) continue;
        const score = gain - reach.path.length * 0.5;
        if (!best || score > best.score) {
          best = { fid: f.id, iid: inter.id, label: inter.label, x: f.x, y: f.y, score };
        }
      }
    }

    if (best) {
      sfx.click();
      setGameState((prev) =>
        enqueueInteraction(
          prev,
          simId,
          {
            objectId: best!.fid,
            interactionId: best!.iid,
            label: best!.label,
            x: best!.x,
            y: best!.y,
          },
          true
        )
      );
    } else {
      pushNotice({
        id: `n_need_${Date.now()}`,
        title: 'Нет подходящего предмета',
        message: 'Купите нужную мебель в магазине (кровать, душ, холодильник и т.д.).',
        tone: 'warning',
        timeLabel: formatGameTime(gameState.minuteOfDay),
      });
    }
  };

  // Buy Mode Handlers
  const handlePlaceFurniture = (gx: number, gy: number) => {
    if (!selectedBuyItemId) return;
    const cat = FURNITURE_BY_ID[selectedBuyItemId];
    if (!cat) return;

    if (gameState.funds < cat.price) {
      pushNotice({
        id: `n_nobudget_${Date.now()}`,
        title: 'Недостаточно симолеонов',
        message: `Нужно §${cat.price} для покупки «${cat.name}».`,
        tone: 'warning',
        timeLabel: formatGameTime(gameState.minuteOfDay),
      });
      return;
    }

    if (!canPlaceFurniture(gameState, selectedBuyItemId, gx, gy, buyRotation)) {
      return;
    }

    const newItem = {
      id: `f_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      typeId: selectedBuyItemId,
      x: gx,
      y: gy,
      rotation: buyRotation,
      color: selectedBuyColor,
    };

    sfx.build();
    pushPopup(gx, gy, `-§${cat.price}`, '#DC2626');
    setGameState((prev) => ({
      ...prev,
      funds: prev.funds - cat.price,
      furniture: [...prev.furniture, newItem],
    }));
  };

  const handleMoveFurniture = (id: string, gx: number, gy: number) => {
    const obj = gameState.furniture.find((f) => f.id === id);
    if (!obj) return;
    if (!canPlaceFurniture(gameState, obj.typeId, gx, gy, buyRotation, id)) return;
    sfx.build();
    setGameState((prev) => ({
      ...prev,
      furniture: prev.furniture.map((f) =>
        f.id === id ? { ...f, x: gx, y: gy, rotation: buyRotation } : f
      ),
    }));
  };

  const handleSellFurniture = (id: string) => {
    const obj = gameState.furniture.find((f) => f.id === id);
    const cat = obj ? FURNITURE_BY_ID[obj.typeId] : undefined;
    if (!obj || !cat) return;
    const refund = Math.round(cat.price * 0.7);
    sfx.cash();
    pushPopup(obj.x, obj.y, `+§${refund}`, '#10B981');
    setGameState((prev) => ({
      ...prev,
      funds: prev.funds + refund,
      furniture: prev.furniture.filter((f) => f.id !== id),
    }));
  };

  const handleRecolorFurniture = (id: string, color: string) => {
    sfx.click();
    setGameState((prev) => ({
      ...prev,
      furniture: prev.furniture.map((f) => (f.id === id ? { ...f, color } : f)),
    }));
  };

  // Build Mode Handlers
  const handlePaintFloorCell = (gx: number, gy: number) => {
    const cur = gameState.floors[gy]?.[gx];
    if (!cur || cur === selectedFloor) return;
    const floorMeta = FLOOR_CATALOG.find((f) => f.id === selectedFloor);
    const price = floorMeta?.price ?? 0;
    if (gameState.funds < price) return;

    sfx.build();
    setGameState((prev) => {
      const nextFloors = prev.floors.map((row, ry) =>
        ry === gy ? row.map((cell, rx) => (rx === gx ? selectedFloor : cell)) : row
      );
      return {
        ...prev,
        funds: prev.funds - price,
        floors: nextFloors,
      };
    });
  };

  const handleBuildRoom = (x1: number, y1: number, x2: number, y2: number) => {
    const minX = Math.min(x1, x2);
    const maxX = Math.max(x1, x2);
    const minY = Math.min(y1, y2);
    const maxY = Math.max(y1, y2);

    const floorMeta = FLOOR_CATALOG.find((f) => f.id === selectedFloor) ?? FLOOR_CATALOG[1];
    const wallMeta = WALL_CATALOG.find((w) => w.id === selectedWallStyle) ?? WALL_CATALOG[0];

    let cost = 0;
    const newFloors = gameState.floors.map((r) => [...r]);
    const newWalls = { ...gameState.walls };

    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        if (newFloors[y][x] !== selectedFloor) {
          cost += floorMeta.price;
          newFloors[y][x] = selectedFloor;
        }
      }
    }

    const addEdge = (x: number, y: number, dir: 'N' | 'W') => {
      const key = `${x},${y},${dir}`;
      if (!newWalls[key]) {
        cost += wallMeta.price;
        newWalls[key] = { key, x, y, dir, style: selectedWallStyle, opening: 'none' };
      }
    };

    for (let x = minX; x <= maxX; x++) {
      addEdge(x, minY, 'N');
      addEdge(x, maxY + 1, 'N');
    }
    for (let y = minY; y <= maxY; y++) {
      addEdge(minX, y, 'W');
      addEdge(maxX + 1, y, 'W');
    }

    if (cost === 0) return;
    if (gameState.funds < cost) {
      pushNotice({
        id: `n_roomcost_${Date.now()}`,
        title: 'Недостаточно средств для комнаты',
        message: `Постройка этой комнаты стоит §${cost}.`,
        tone: 'warning',
        timeLabel: formatGameTime(gameState.minuteOfDay),
      });
      return;
    }

    sfx.build();
    pushPopup((minX + maxX) / 2, (minY + maxY) / 2, `-§${cost}`, '#DC2626');
    setGameState((prev) => ({
      ...prev,
      funds: prev.funds - cost,
      floors: newFloors,
      walls: newWalls,
    }));
  };

  const handleModifyWallEdge = (x: number, y: number, dir: 'N' | 'W') => {
    const key = `${x},${y},${dir}`;
    const existing = gameState.walls[key];
    const wallMeta = WALL_CATALOG.find((w) => w.id === selectedWallStyle) ?? WALL_CATALOG[0];

    if (buildTool === 'wall') {
      if (existing) return;
      if (gameState.funds < wallMeta.price) return;
      sfx.build();
      setGameState((prev) => ({
        ...prev,
        funds: prev.funds - wallMeta.price,
        walls: {
          ...prev.walls,
          [key]: { key, x, y, dir, style: selectedWallStyle, opening: 'none' },
        },
      }));
    } else if (buildTool === 'door' || buildTool === 'window') {
      const openingCost = buildTool === 'door' ? 75 : 60;
      if (gameState.funds < openingCost) return;
      sfx.build();
      setGameState((prev) => ({
        ...prev,
        funds: prev.funds - openingCost,
        walls: {
          ...prev.walls,
          [key]: existing
            ? { ...existing, opening: buildTool }
            : { key, x, y, dir, style: selectedWallStyle, opening: buildTool },
        },
      }));
    } else if (buildTool === 'wall_paint') {
      if (!existing || existing.style === selectedWallStyle) return;
      if (gameState.funds < 15) return;
      sfx.build();
      setGameState((prev) => ({
        ...prev,
        funds: prev.funds - 15,
        walls: {
          ...prev.walls,
          [key]: { ...existing, style: selectedWallStyle },
        },
      }));
    }
  };

  const handleDemolishAt = (
    gx: number,
    gy: number,
    edge?: { x: number; y: number; dir: 'N' | 'W' }
  ) => {
    if (edge && gameState.walls[`${edge.x},${edge.y},${edge.dir}`]) {
      const key = `${edge.x},${edge.y},${edge.dir}`;
      sfx.demolish();
      setGameState((prev) => {
        const nextWalls = { ...prev.walls };
        delete nextWalls[key];
        return { ...prev, funds: prev.funds + 25, walls: nextWalls };
      });
      return;
    }

    const hitFurn = [...gameState.furniture]
      .reverse()
      .find((f) =>
        getFurnitureFootprint(f.typeId, f.x, f.y, f.rotation).some((c) => c.x === gx && c.y === gy)
      );
    if (hitFurn) {
      handleSellFurniture(hitFurn.id);
      return;
    }

    if (gameState.floors[gy]?.[gx] && gameState.floors[gy][gx] !== 'grass') {
      sfx.demolish();
      setGameState((prev) => ({
        ...prev,
        floors: prev.floors.map((row, ry) =>
          ry === gy ? row.map((cell, rx) => (rx === gx ? 'grass' : cell)) : row
        ),
      }));
    }
  };

  // Character Studio & Career Handlers
  const handleSaveSim = (updated: {
    id: string;
    name: string;
    ageGroup: 'Молодой' | 'Взрослый';
    traits: SimTrait[];
    appearance: SimAppearance;
  }) => {
    sfx.success();
    setGameState((prev) => ({
      ...prev,
      sims: prev.sims.map((s) =>
        s.id === updated.id
          ? {
              ...s,
              name: updated.name,
              ageGroup: updated.ageGroup,
              traits: updated.traits,
              appearance: updated.appearance,
            }
          : s
      ),
    }));
  };

  const handleCreateNewSim = (newSimData: {
    name: string;
    ageGroup: 'Молодой' | 'Взрослый';
    traits: SimTrait[];
    appearance: SimAppearance;
  }) => {
    const newSim = createDefaultSim(
      `sim_${Date.now()}`,
      newSimData.name,
      8,
      2,
      'custom'
    );
    newSim.ageGroup = newSimData.ageGroup;
    newSim.traits = newSimData.traits;
    newSim.appearance = newSimData.appearance;
    sfx.success();
    setGameState((prev) => ({
      ...prev,
      sims: [...prev.sims, newSim],
      activeSimId: newSim.id,
    }));
  };

  const handleSelectCareer = (careerId: CareerId) => {
    sfx.success();
    const def = CAREERS[careerId];
    setGameState((prev) => ({
      ...prev,
      sims: prev.sims.map((s) =>
        s.id === prev.activeSimId
          ? {
              ...s,
              career: {
                id: careerId,
                level: 1,
                performance: 0,
                isAtWork: false,
                shiftStartedDay: 0,
                workDaysCompleted: s.career.workDaysCompleted,
              },
            }
          : s
      ),
    }));
    pushNotice({
      id: `n_job_${Date.now()}`,
      title: careerId === 'unemployed' ? 'Увольнение' : 'Новое место работы!',
      message:
        careerId === 'unemployed'
          ? 'Персонаж теперь свободный фрилансер.'
          : `Вы устроились в «${def.name}».`,
      tone: 'success',
      timeLabel: formatGameTime(gameState.minuteOfDay),
    });
  };

  const handleSendToWorkNow = () => {
    const res = sendSimToWork(gameState, gameState.activeSimId);
    setGameState(res.state);
    if (res.notice) {
      sfx.click();
      pushNotice(res.notice);
    }
  };

  if (screen === 'TITLE_MENU') {
    return (
      <TitleScreen
        hasSavedGame={hasSavedGame}
        onContinue={handleContinue}
        onStartStarterHouse={handleStartStarterHouse}
        onStartEmptyLot={handleStartEmptyLot}
      />
    );
  }

  const activeSim: Sim =
    gameState.sims.find((s) => s.id === gameState.activeSimId) ?? gameState.sims[0];
  const currentHour = Math.floor(gameState.minuteOfDay / 60);

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-[#CFE0C8]">
      {/* Compact Single-Row Top Bar */}
      <header className="h-14 bg-white/95 backdrop-blur-md border-b border-stone-200 px-4 flex items-center justify-between gap-4 z-30 shrink-0">
        {/* Left: Brand & Funds + Clock */}
        <div className="flex items-center gap-4 shrink-0">
          <button
            onClick={() => {
              try {
                localStorage.setItem(SAVE_KEY, JSON.stringify(gameStateRef.current));
                setHasSavedGame(true);
              } catch {
                // ignore
              }
              setScreen('TITLE_MENU');
            }}
            className="text-base font-bold text-stone-900 tracking-tight hover:text-emerald-700 transition-colors whitespace-nowrap"
          >
            ЛайфСим
          </button>

          <div className="hidden sm:flex items-center gap-2 text-xs text-stone-500">
            <span className="font-mono-nums font-bold text-emerald-700 text-sm">
              §{gameState.funds.toLocaleString('ru-RU')}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-nums text-stone-800 font-semibold">
              День {gameState.day} · {formatGameTime(gameState.minuteOfDay)}
            </span>
          </div>
        </div>

        {/* Center: Primary Modes */}
        <div className="flex items-center gap-1 bg-stone-100 p-1 rounded-xl shrink-0">
          {(
            [
              { id: 'LIVE', label: 'Жизнь' },
              { id: 'BUILD', label: 'Стройка' },
              { id: 'BUY', label: 'Мебель' },
            ] as { id: GameMode; label: string }[]
          ).map((m) => (
            <button
              key={m.id}
              onClick={() => {
                sfx.click();
                setMode(m.id);
              }}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                mode === m.id
                  ? m.id === 'LIVE'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'bg-blue-600 text-white shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        {/* Right: Speed, Walls, Character Studio, Career, Sound */}
        <div className="flex items-center gap-2 shrink-0 overflow-x-auto">
          {mode === 'LIVE' && (
            <div className="flex items-center bg-stone-100 p-0.5 rounded-lg shrink-0">
              {([0, 1, 2, 3] as const).map((sp) => (
                <button
                  key={sp}
                  onClick={() => setGameState((prev) => ({ ...prev, speed: sp }))}
                  className={`px-2 py-1 text-xs font-mono-nums font-semibold rounded-md transition-colors whitespace-nowrap ${
                    gameState.speed === sp
                      ? 'bg-white text-stone-900 shadow-xs'
                      : 'text-stone-500 hover:text-stone-900'
                  }`}
                >
                  {sp === 0 ? 'Пауза' : `${sp}×`}
                </button>
              ))}
            </div>
          )}

          <button
            onClick={() => {
              sfx.click();
              setShowStudioModal(true);
            }}
            className="px-3 py-1.5 text-xs font-semibold bg-stone-100 hover:bg-stone-200 text-stone-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            Персонаж
          </button>

          <button
            onClick={() => {
              sfx.click();
              setShowCareerModal(true);
            }}
            className="px-3 py-1.5 text-xs font-semibold bg-stone-100 hover:bg-stone-200 text-stone-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            Работа
          </button>

          <button
            onClick={() =>
              setWallMode((w) => (w === 'CUTAWAY' ? 'FULL' : w === 'FULL' ? 'HIDDEN' : 'CUTAWAY'))
            }
            className="hidden md:inline-flex px-2.5 py-1.5 text-xs font-medium bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            Стены: {wallMode === 'CUTAWAY' ? 'Срез' : wallMode === 'FULL' ? 'Полные' : 'Скрыты'}
          </button>

          <button
            onClick={() => {
              const next = !muted;
              setMuted(next);
              sfx.muted = next;
            }}
            className="px-2.5 py-1.5 text-xs font-medium bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            {muted ? 'Звук: Выкл' : 'Звук: Вкл'}
          </button>
        </div>
      </header>

      {/* Main Viewport */}
      <main className="relative flex-1 overflow-hidden">
        <IsometricWorld
          gameState={gameState}
          mode={mode}
          wallMode={wallMode}
          buildTool={buildTool}
          selectedFloor={selectedFloor}
          selectedWallStyle={selectedWallStyle}
          selectedBuyItemId={selectedBuyItemId}
          selectedBuyColor={selectedBuyColor}
          buyRotation={buyRotation}
          popups={popups}
          cameraFocusSignal={cameraFocusSignal}
          zoom={zoom}
          onZoomChange={setZoom}
          onFloorClickLive={handleFloorClickLive}
          onSelectFurnitureInteraction={handleSelectFurnitureInteraction}
          onSelectSimInteraction={handleSelectSimInteraction}
          onSelectActiveSim={(id) => {
            sfx.click();
            setGameState((prev) => ({ ...prev, activeSimId: id }));
          }}
          onPlaceFurniture={handlePlaceFurniture}
          onMoveFurniture={handleMoveFurniture}
          onSellFurniture={handleSellFurniture}
          onRecolorFurniture={handleRecolorFurniture}
          onBuildRoom={handleBuildRoom}
          onPaintFloorCell={handlePaintFloorCell}
          onModifyWallEdge={handleModifyWallEdge}
          onDemolishAt={handleDemolishAt}
        />

        {/* Zoom controls (top-left) */}
        <div className="absolute top-3 left-4 flex items-center gap-1 bg-white/90 backdrop-blur-sm border border-stone-200 rounded-lg p-1 shadow-xs z-10">
          <button
            onClick={() => setZoom((z) => Math.max(0.65, +(z - 0.15).toFixed(2)))}
            className="w-7 h-7 flex items-center justify-center text-sm font-bold text-stone-700 hover:bg-stone-100 rounded"
            title="Отдалить"
          >
            −
          </button>
          <span className="text-xs font-mono-nums text-stone-600 px-1.5">
            {Math.round(zoom * 100)}%
          </span>
          <button
            onClick={() => setZoom((z) => Math.min(1.75, +(z + 0.15).toFixed(2)))}
            className="w-7 h-7 flex items-center justify-center text-sm font-bold text-stone-700 hover:bg-stone-100 rounded"
            title="Приблизить"
          >
            +
          </button>
        </div>

        {/* Notifications stack (top-right under tip) */}
        {notifications.length > 0 && (
          <div className="absolute top-12 right-4 z-20 flex flex-col gap-2 w-72 max-w-[85vw]">
            {notifications.map((n) => (
              <div
                key={n.id}
                className="bg-white/95 backdrop-blur-md border border-stone-200 rounded-xl shadow-md p-3 flex items-start justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-stone-900">
                    {n.title}{' '}
                    <span className="font-mono-nums font-normal text-stone-400">· {n.timeLabel}</span>
                  </div>
                  <div className="text-[11px] text-stone-600 mt-0.5 leading-snug">{n.message}</div>
                </div>
                <button
                  onClick={() => setNotifications((prev) => prev.filter((x) => x.id !== n.id))}
                  className="text-xs text-stone-400 hover:text-stone-700 px-1"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Bottom HUD (Live) OR Build/Buy Tray */}
      {mode === 'LIVE' ? (
        <LiveHud
          sims={gameState.sims}
          activeSimId={gameState.activeSimId}
          autonomy={gameState.autonomy}
          onSelectSim={(id) => {
            sfx.click();
            setGameState((prev) => ({ ...prev, activeSimId: id }));
          }}
          onCenterSim={(sim) =>
            setCameraFocusSignal({ x: sim.x, y: sim.y, seq: Date.now() })
          }
          onToggleAutonomy={() =>
            setGameState((prev) => ({ ...prev, autonomy: !prev.autonomy }))
          }
          onCancelCurrentAction={(simId) =>
            setGameState((prev) => ({
              ...prev,
              sims: prev.sims.map((s) =>
                s.id === simId
                  ? {
                      ...s,
                      action: 'idle',
                      actionLabel: 'Свободен',
                      path: [],
                      queue: [],
                      targetObjectId: undefined,
                      targetSimId: undefined,
                      thoughtEmoji: '',
                    }
                  : s
              ),
            }))
          }
          onQuickFixNeed={handleQuickFixNeed}
          onOpenStudio={() => setShowStudioModal(true)}
          onOpenCareer={() => setShowCareerModal(true)}
        />
      ) : (
        <BuildBuyTray
          mode={mode}
          funds={gameState.funds}
          buildTool={buildTool}
          onSelectBuildTool={setBuildTool}
          selectedFloor={selectedFloor}
          onSelectFloor={setSelectedFloor}
          selectedWallStyle={selectedWallStyle}
          onSelectWallStyle={setSelectedWallStyle}
          selectedBuyItemId={selectedBuyItemId}
          onSelectBuyItem={(id, defCol) => {
            setSelectedBuyItemId(id);
            if (defCol) setSelectedBuyColor(defCol);
          }}
          selectedBuyColor={selectedBuyColor}
          onSelectBuyColor={setSelectedBuyColor}
          buyRotation={buyRotation}
          onRotateBuy={() => setBuyRotation((r) => ((r + 1) % 4) as 0 | 1 | 2 | 3)}
        />
      )}

      {/* Modals */}
      {showStudioModal && activeSim && (
        <CharacterStudioModal
          sim={activeSim}
          canAddMoreSims={gameState.sims.length < 4}
          onClose={() => setShowStudioModal(false)}
          onSaveSim={handleSaveSim}
          onCreateNewSim={handleCreateNewSim}
        />
      )}

      {showCareerModal && activeSim && (
        <CareerModal
          sim={activeSim}
          currentHour={currentHour}
          onClose={() => setShowCareerModal(false)}
          onSelectCareer={handleSelectCareer}
          onSendToWorkNow={handleSendToWorkNow}
        />
      )}
    </div>
  );
}
