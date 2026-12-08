import { FloorType, GameState, PlacedFurniture, Sim, WallSegment, WallStyle } from '../types/game';

export const GRID_SIZE = 18;

function createEmptyFloors(size: number): FloorType[][] {
  return Array.from({ length: size }, () =>
    Array.from({ length: size }, () => 'grass' as FloorType)
  );
}

function addWall(
  walls: Record<string, WallSegment>,
  x: number,
  y: number,
  dir: 'N' | 'W',
  style: WallStyle = 'plaster_cream',
  opening: 'none' | 'door' | 'window' = 'none'
) {
  const key = `${x},${y},${dir}`;
  walls[key] = { key, x, y, dir, style, opening };
}

function buildRectRoom(
  walls: Record<string, WallSegment>,
  floors: FloorType[][],
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  floorType: FloorType,
  wallStyle: WallStyle
) {
  for (let y = y1; y <= y2; y++) {
    for (let x = x1; x <= x2; x++) {
      floors[y][x] = floorType;
    }
  }
  for (let x = x1; x <= x2; x++) {
    addWall(walls, x, y1, 'N', wallStyle);
    addWall(walls, x, y2 + 1, 'N', wallStyle);
  }
  for (let y = y1; y <= y2; y++) {
    addWall(walls, x1, y, 'W', wallStyle);
    addWall(walls, x2 + 1, y, 'W', wallStyle);
  }
}

export function createDefaultSim(
  id: string,
  name: string,
  x: number,
  y: number,
  variant: 'alisa' | 'maxim' | 'custom'
): Sim {
  if (variant === 'alisa') {
    return {
      id,
      name,
      ageGroup: 'Молодой',
      appearance: {
        skinTone: '#F4C7A1',
        hairStyle: 'bob',
        hairColor: '#9B3B28',
        eyeColor: '#15803D',
        glasses: 'round',
        hat: 'none',
        topStyle: 'sweater',
        topColor: '#10B981',
        bottomStyle: 'jeans',
        bottomColor: '#1E3A5F',
        shoeStyle: 'boots',
        shoeColor: '#78350F',
      },
      traits: ['creative', 'foodie'],
      needs: {
        hunger: 78,
        energy: 86,
        hygiene: 88,
        bladder: 82,
        fun: 72,
        social: 76,
      },
      skills: { cooking: 1.5, logic: 0.5, charisma: 1.2, creativity: 2.0 },
      career: {
        id: 'designer',
        level: 1,
        performance: 35,
        isAtWork: false,
        shiftStartedDay: 0,
        workDaysCompleted: 0,
      },
      x,
      y,
      path: [],
      facing: 'SE',
      action: 'idle',
      actionLabel: 'Отдыхает дома',
      actionTimer: 0,
      actionDuration: 0,
      thoughtEmoji: '',
      queue: [],
      animPhase: 0,
    };
  }

  if (variant === 'maxim') {
    return {
      id,
      name,
      ageGroup: 'Молодой',
      appearance: {
        skinTone: '#DFAA7F',
        hairStyle: 'short',
        hairColor: '#1E1B18',
        eyeColor: '#2563EB',
        glasses: 'none',
        hat: 'none',
        topStyle: 'hoodie',
        topColor: '#2563EB',
        bottomStyle: 'slacks',
        bottomColor: '#1F2937',
        shoeStyle: 'sneakers',
        shoeColor: '#F8FAFC',
      },
      traits: ['gamer', 'workaholic'],
      needs: {
        hunger: 74,
        energy: 84,
        hygiene: 85,
        bladder: 79,
        fun: 70,
        social: 75,
      },
      skills: { cooking: 0.8, logic: 2.0, charisma: 0.9, creativity: 0.5 },
      career: {
        id: 'developer',
        level: 1,
        performance: 40,
        isAtWork: false,
        shiftStartedDay: 0,
        workDaysCompleted: 0,
      },
      x,
      y,
      path: [],
      facing: 'SW',
      action: 'idle',
      actionLabel: 'Планирует день',
      actionTimer: 0,
      actionDuration: 0,
      thoughtEmoji: '',
      queue: [],
      animPhase: 1.4,
    };
  }

  return {
    id,
    name,
    ageGroup: 'Молодой',
    appearance: {
      skinTone: '#F4C7A1',
      hairStyle: 'short',
      hairColor: '#4A3123',
      eyeColor: '#3B2F2F',
      glasses: 'none',
      hat: 'none',
      topStyle: 'tshirt',
      topColor: '#2563EB',
      bottomStyle: 'jeans',
      bottomColor: '#1E3A5F',
      shoeStyle: 'sneakers',
      shoeColor: '#F8FAFC',
    },
    traits: ['social', 'creative'],
    needs: {
      hunger: 85,
      energy: 90,
      hygiene: 90,
      bladder: 85,
      fun: 80,
      social: 80,
    },
    skills: { cooking: 0, logic: 0, charisma: 0, creativity: 0 },
    career: {
      id: 'unemployed',
      level: 1,
      performance: 0,
      isAtWork: false,
      shiftStartedDay: 0,
      workDaysCompleted: 0,
    },
    x,
    y,
    path: [],
    facing: 'SE',
    action: 'idle',
    actionLabel: 'Осматривает участок',
    actionTimer: 0,
    actionDuration: 0,
    thoughtEmoji: '',
    queue: [],
    animPhase: 0,
  };
}

export function createStarterHouseState(): GameState {
  const floors = createEmptyFloors(GRID_SIZE);
  const walls: Record<string, WallSegment> = {};

  // Living + Kitchen main open space: x 3..12, y 3..9
  buildRectRoom(walls, floors, 3, 3, 12, 9, 'wood_oak', 'plaster_cream');
  // Bedroom 1: x 3..7, y 10..13
  buildRectRoom(walls, floors, 3, 10, 7, 13, 'carpet_sand', 'sage_paint');
  // Bathroom: x 8..10, y 10..13
  buildRectRoom(walls, floors, 8, 10, 10, 13, 'tile_ceramic', 'plaster_cream');
  // Bedroom 2 / Studio: x 11..14, y 10..13
  buildRectRoom(walls, floors, 11, 10, 14, 13, 'carpet_sage', 'wood_panel');

  // Patio path leading to front door
  for (let y = 1; y <= 2; y++) {
    floors[y][7] = 'stone_patio';
    floors[y][8] = 'stone_patio';
  }

  // Doors & Windows
  addWall(walls, 7, 3, 'N', 'plaster_cream', 'door'); // Front door
  addWall(walls, 4, 3, 'N', 'plaster_cream', 'window');
  addWall(walls, 5, 3, 'N', 'plaster_cream', 'window');
  addWall(walls, 10, 3, 'N', 'plaster_cream', 'window');
  addWall(walls, 3, 5, 'W', 'plaster_cream', 'window');
  addWall(walls, 3, 7, 'W', 'plaster_cream', 'window');
  addWall(walls, 13, 5, 'W', 'plaster_cream', 'window');

  // Interior doors
  addWall(walls, 5, 10, 'N', 'sage_paint', 'door');
  addWall(walls, 9, 10, 'N', 'plaster_cream', 'door');
  addWall(walls, 12, 10, 'N', 'wood_panel', 'door');
  // Exterior bedroom windows
  addWall(walls, 5, 14, 'N', 'sage_paint', 'window');
  addWall(walls, 12, 14, 'N', 'wood_panel', 'window');

  const furniture: PlacedFurniture[] = [
    // Living room
    { id: 'f_rug1', typeId: 'rug', x: 5, y: 5, rotation: 0, color: '#C8A882' },
    { id: 'f_sofa', typeId: 'sofa', x: 5, y: 6, rotation: 2, color: '#5B7B8C' },
    { id: 'f_tv', typeId: 'tv', x: 5, y: 4, rotation: 0, color: '#1F2937' },
    { id: 'f_lamp1', typeId: 'lamp', x: 4, y: 6, rotation: 0, color: '#F3E5AB' },
    { id: 'f_plant1', typeId: 'plant', x: 3, y: 3, rotation: 0, color: '#C47E5A' },
    { id: 'f_bookshelf', typeId: 'bookshelf', x: 3, y: 8, rotation: 0, color: '#8B5E3C' },
    // Kitchen (right side of main room)
    { id: 'f_fridge', typeId: 'fridge', x: 12, y: 3, rotation: 0, color: '#E5E7EB' },
    { id: 'f_stove', typeId: 'stove', x: 11, y: 3, rotation: 0, color: '#D1D5DB' },
    { id: 'f_counter', typeId: 'counter', x: 10, y: 3, rotation: 0, color: '#D6C7B2' },
    { id: 'f_coffee', typeId: 'coffee_machine', x: 12, y: 4, rotation: 1, color: '#374151' },
    { id: 'f_table', typeId: 'dining_table', x: 9, y: 6, rotation: 0, color: '#B5835A' },
    { id: 'f_chair1', typeId: 'dining_chair', x: 9, y: 7, rotation: 2, color: '#B5835A' },
    { id: 'f_chair2', typeId: 'dining_chair', x: 10, y: 7, rotation: 2, color: '#B5835A' },
    // Bedroom 1 (Alisa)
    { id: 'f_bed1', typeId: 'bed_double', x: 3, y: 11, rotation: 0, color: '#8B9D83' },
    { id: 'f_wardrobe1', typeId: 'wardrobe', x: 6, y: 12, rotation: 0, color: '#A67B5B' },
    { id: 'f_easel', typeId: 'easel', x: 3, y: 10, rotation: 0, color: '#B5835A' },
    // Bathroom
    { id: 'f_toilet', typeId: 'toilet', x: 8, y: 12, rotation: 0, color: '#F8FAFC' },
    { id: 'f_shower', typeId: 'shower', x: 10, y: 12, rotation: 0, color: '#BAE6FD' },
    { id: 'f_sink', typeId: 'sink', x: 8, y: 11, rotation: 3, color: '#F1F5F9' },
    // Studio / Bedroom 2 (Maxim)
    { id: 'f_bed2', typeId: 'bed_single', x: 13, y: 11, rotation: 0, color: '#6E8898' },
    { id: 'f_pc', typeId: 'desk_pc', x: 11, y: 12, rotation: 2, color: '#9C714D' },
    { id: 'f_mirror', typeId: 'mirror', x: 14, y: 10, rotation: 0, color: '#D4A872' },
    { id: 'f_plant2', typeId: 'plant', x: 14, y: 13, rotation: 0, color: '#E5E7EB' },
  ];

  const alisa = createDefaultSim('sim_alisa', 'Алиса', 6, 7, 'alisa');
  const maxim = createDefaultSim('sim_maxim', 'Максим', 9, 8, 'maxim');

  return {
    gridSize: GRID_SIZE,
    funds: 4250,
    day: 1,
    minuteOfDay: 495, // 08:15
    speed: 1,
    autonomy: true,
    floors,
    walls,
    furniture,
    sims: [alisa, maxim],
    activeSimId: alisa.id,
  };
}

export function createEmptyLotState(): GameState {
  const floors = createEmptyFloors(GRID_SIZE);
  // Subtle stone entrance sidewalk
  floors[0][8] = 'stone_patio';
  floors[0][9] = 'stone_patio';
  floors[1][8] = 'stone_patio';
  floors[1][9] = 'stone_patio';

  const starterSim = createDefaultSim('sim_1', 'София', 8, 4, 'custom');

  return {
    gridSize: GRID_SIZE,
    funds: 15000,
    day: 1,
    minuteOfDay: 540, // 09:00
    speed: 1,
    autonomy: true,
    floors,
    walls: {},
    furniture: [],
    sims: [starterSim],
    activeSimId: starterSim.id,
  };
}
