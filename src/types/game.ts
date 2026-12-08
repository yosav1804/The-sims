export type GameScreen = 'TITLE_MENU' | 'PLAYING';

export type GameMode = 'LIVE' | 'BUILD' | 'BUY';

export type WallDisplayMode = 'CUTAWAY' | 'FULL' | 'HIDDEN';

export type NeedKey = 'hunger' | 'energy' | 'hygiene' | 'bladder' | 'fun' | 'social';

export type SkillKey = 'cooking' | 'logic' | 'charisma' | 'creativity';

export type SimTrait = 'foodie' | 'workaholic' | 'neat' | 'gamer' | 'social' | 'creative';

export type CareerId = 'unemployed' | 'barista' | 'chef' | 'designer' | 'developer' | 'doctor';

export type HairStyle = 'short' | 'bob' | 'long' | 'bun' | 'curly' | 'mohawk';
export type GlassesStyle = 'none' | 'round' | 'square' | 'sunglasses';
export type HatStyle = 'none' | 'cap' | 'beanie' | 'headband';
export type TopStyle = 'tshirt' | 'hoodie' | 'shirt' | 'sweater' | 'blazer';
export type BottomStyle = 'jeans' | 'shorts' | 'skirt' | 'slacks';
export type ShoeStyle = 'sneakers' | 'boots' | 'loafers';

export interface SimAppearance {
  skinTone: string;
  hairStyle: HairStyle;
  hairColor: string;
  eyeColor: string;
  glasses: GlassesStyle;
  hat: HatStyle;
  topStyle: TopStyle;
  topColor: string;
  bottomStyle: BottomStyle;
  bottomColor: string;
  shoeStyle: ShoeStyle;
  shoeColor: string;
}

export type SimActionType =
  | 'idle'
  | 'walking'
  | 'eating'
  | 'cooking'
  | 'sleeping'
  | 'napping'
  | 'showering'
  | 'toilet'
  | 'washing_hands'
  | 'watching_tv'
  | 'gaming'
  | 'reading'
  | 'painting'
  | 'mirror_practice'
  | 'working_home'
  | 'coffee'
  | 'chatting'
  | 'at_work';

export interface QueuedInteraction {
  id: string;
  objectId?: string;
  targetSimId?: string;
  interactionId: string;
  label: string;
  x: number;
  y: number;
}

export interface Sim {
  id: string;
  name: string;
  ageGroup: 'Молодой' | 'Взрослый';
  appearance: SimAppearance;
  traits: SimTrait[];
  needs: Record<NeedKey, number>;
  skills: Record<SkillKey, number>;
  career: {
    id: CareerId;
    level: number; // 1..4
    performance: number; // 0..100
    isAtWork: boolean;
    shiftStartedDay: number;
    workDaysCompleted: number;
  };
  x: number;
  y: number;
  path: { x: number; y: number }[];
  facing: 'SE' | 'SW' | 'NE' | 'NW';
  action: SimActionType;
  actionLabel: string;
  actionTimer: number;
  actionDuration: number;
  activeInteractionId?: string;
  targetObjectId?: string;
  targetSimId?: string;
  thoughtEmoji: string;
  queue: QueuedInteraction[];
  animPhase: number;
}

export type FloorType =
  | 'grass'
  | 'wood_oak'
  | 'wood_walnut'
  | 'tile_ceramic'
  | 'tile_check'
  | 'carpet_sand'
  | 'carpet_sage'
  | 'stone_patio';

export type WallStyle =
  | 'plaster_cream'
  | 'brick_warm'
  | 'wood_panel'
  | 'sage_paint'
  | 'slate_modern';

export type WallOpening = 'none' | 'door' | 'window';

export interface WallSegment {
  key: string; // `${x},${y},${dir}`
  x: number;
  y: number;
  dir: 'N' | 'W';
  style: WallStyle;
  opening: WallOpening;
}

export type FurnitureCategory =
  | 'seating'
  | 'beds'
  | 'kitchen'
  | 'bathroom'
  | 'electronics'
  | 'skills'
  | 'decor';

export interface FurnitureInteraction {
  id: string;
  label: string;
  action: SimActionType;
  durationMinutes: number; // in game minutes
  needDeltas: Partial<Record<NeedKey, number>>; // total or per-minute applied smoothly
  skillGain?: { skill: SkillKey; amount: number };
  moneyDelta?: number; // e.g., painting sale, remote job, snack cost
  emoji: string;
  opensWardrobe?: boolean;
  pose?: 'stand' | 'sit' | 'lie';
}

export interface FurnitureCatalogItem {
  typeId: string;
  name: string;
  category: FurnitureCategory;
  price: number;
  width: number;
  height: number;
  walkable: boolean;
  defaultColor: string;
  colors: string[];
  description: string;
  interactions: FurnitureInteraction[];
}

export interface PlacedFurniture {
  id: string;
  typeId: string;
  x: number;
  y: number;
  rotation: 0 | 1 | 2 | 3; // 0=SE, 1=SW, 2=NW, 3=NE
  color: string;
}

export type BuildTool =
  | 'room'
  | 'wall'
  | 'door'
  | 'window'
  | 'wall_paint'
  | 'floor'
  | 'demolish';

export interface FloatingPopup {
  id: string;
  x: number;
  y: number;
  text: string;
  color: string;
  createdAt: number;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  tone: 'info' | 'success' | 'warning';
  timeLabel: string;
}

export interface GameState {
  gridSize: number;
  funds: number;
  day: number;
  minuteOfDay: number; // 0..1439
  speed: 0 | 1 | 2 | 3;
  autonomy: boolean;
  floors: FloorType[][];
  walls: Record<string, WallSegment>;
  furniture: PlacedFurniture[];
  sims: Sim[];
  activeSimId: string;
}
