import { FURNITURE_BY_ID } from '../data/catalog';
import { GameState, PlacedFurniture, Sim, WallSegment } from '../types/game';

export function getRotatedSize(width: number, height: number, rotation: 0 | 1 | 2 | 3) {
  if (rotation === 1 || rotation === 3) {
    return { w: height, h: width };
  }
  return { w: width, h: height };
}

export function getFurnitureFootprint(
  typeId: string,
  x: number,
  y: number,
  rotation: 0 | 1 | 2 | 3
): { x: number; y: number }[] {
  const item = FURNITURE_BY_ID[typeId];
  if (!item) return [{ x, y }];
  const { w, h } = getRotatedSize(item.width, item.height, rotation);
  const cells: { x: number; y: number }[] = [];
  for (let dy = 0; dy < h; dy++) {
    for (let dx = 0; dx < w; dx++) {
      cells.push({ x: x + dx, y: y + dy });
    }
  }
  return cells;
}

export function isCellWalkable(
  state: GameState,
  gx: number,
  gy: number,
  ignoreFurnitureId?: string
): boolean {
  if (gx < 0 || gy < 0 || gx >= state.gridSize || gy >= state.gridSize) {
    return false;
  }
  for (const f of state.furniture) {
    if (f.id === ignoreFurnitureId) continue;
    const cat = FURNITURE_BY_ID[f.typeId];
    if (!cat || cat.walkable) continue;
    const cells = getFurnitureFootprint(f.typeId, f.x, f.y, f.rotation);
    if (cells.some((c) => c.x === gx && c.y === gy)) {
      return false;
    }
  }
  return true;
}

export function canCrossCardinalEdge(
  walls: Record<string, WallSegment>,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): boolean {
  if (x2 === x1 + 1 && y2 === y1) {
    const w = walls[`${x2},${y1},W`];
    return !w || w.opening === 'door';
  }
  if (x2 === x1 - 1 && y2 === y1) {
    const w = walls[`${x1},${y1},W`];
    return !w || w.opening === 'door';
  }
  if (y2 === y1 + 1 && x2 === x1) {
    const w = walls[`${x1},${y2},N`];
    return !w || w.opening === 'door';
  }
  if (y2 === y1 - 1 && x2 === x1) {
    const w = walls[`${x1},${y1},N`];
    return !w || w.opening === 'door';
  }
  return false;
}

export function canPlaceFurniture(
  state: GameState,
  typeId: string,
  x: number,
  y: number,
  rotation: 0 | 1 | 2 | 3,
  ignoreId?: string
): boolean {
  const cat = FURNITURE_BY_ID[typeId];
  if (!cat) return false;
  const cells = getFurnitureFootprint(typeId, x, y, rotation);

  for (const c of cells) {
    if (c.x < 0 || c.y < 0 || c.x >= state.gridSize || c.y >= state.gridSize) {
      return false;
    }
  }

  // Prevent walls slicing through multi-tile furniture
  const { w, h } = getRotatedSize(cat.width, cat.height, rotation);
  for (let dy = 0; dy < h; dy++) {
    for (let dx = 0; dx < w; dx++) {
      if (dx > 0 && state.walls[`${x + dx},${y + dy},W`]) return false;
      if (dy > 0 && state.walls[`${x + dx},${y + dy},N`]) return false;
    }
  }

  for (const existing of state.furniture) {
    if (existing.id === ignoreId) continue;
    const exCat = FURNITURE_BY_ID[existing.typeId];
    if (!exCat) continue;
    // Rugs and solid objects can co-exist
    if (cat.walkable !== exCat.walkable) continue;
    const exCells = getFurnitureFootprint(existing.typeId, existing.x, existing.y, existing.rotation);
    for (const c of cells) {
      if (exCells.some((ec) => ec.x === c.x && ec.y === c.y)) {
        return false;
      }
    }
  }
  return true;
}

export function findPath(
  state: GameState,
  startX: number,
  startY: number,
  goalX: number,
  goalY: number
): { x: number; y: number }[] {
  const sx = Math.max(0, Math.min(state.gridSize - 1, Math.round(startX)));
  const sy = Math.max(0, Math.min(state.gridSize - 1, Math.round(startY)));
  const gx = Math.max(0, Math.min(state.gridSize - 1, Math.round(goalX)));
  const gy = Math.max(0, Math.min(state.gridSize - 1, Math.round(goalY)));

  if (sx === gx && sy === gy) return [];
  if (!isCellWalkable(state, gx, gy)) return [];

  const key = (x: number, y: number) => `${x},${y}`;
  const open: { x: number; y: number; g: number; f: number }[] = [
    { x: sx, y: sy, g: 0, f: Math.abs(gx - sx) + Math.abs(gy - sy) },
  ];
  const cameFrom = new Map<string, { x: number; y: number }>();
  const gScore = new Map<string, number>();
  const closed = new Set<string>();
  gScore.set(key(sx, sy), 0);

  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1],
  ];

  let iterations = 0;
  while (open.length > 0 && iterations < 1200) {
    iterations++;
    open.sort((a, b) => a.f - b.f);
    const current = open.shift()!;
    const ck = key(current.x, current.y);
    if (current.x === gx && current.y === gy) {
      const path: { x: number; y: number }[] = [];
      let curr: { x: number; y: number } | undefined = { x: gx, y: gy };
      while (curr && !(curr.x === sx && curr.y === sy)) {
        path.unshift(curr);
        curr = cameFrom.get(key(curr.x, curr.y));
      }
      return path;
    }
    closed.add(ck);

    for (const [dx, dy] of dirs) {
      const nx = current.x + dx;
      const ny = current.y + dy;
      const nk = key(nx, ny);
      if (closed.has(nk)) continue;
      if (!isCellWalkable(state, nx, ny)) continue;

      if (dx !== 0 && dy !== 0) {
        // Diagonal move: require both adjacent cardinal tiles walkable & unblocked by walls
        if (
          !isCellWalkable(state, current.x + dx, current.y) ||
          !isCellWalkable(state, current.x, current.y + dy) ||
          !canCrossCardinalEdge(state.walls, current.x, current.y, current.x + dx, current.y) ||
          !canCrossCardinalEdge(state.walls, current.x, current.y, current.x, current.y + dy) ||
          !canCrossCardinalEdge(state.walls, current.x + dx, current.y, nx, ny) ||
          !canCrossCardinalEdge(state.walls, current.x, current.y + dy, nx, ny)
        ) {
          continue;
        }
      } else {
        if (!canCrossCardinalEdge(state.walls, current.x, current.y, nx, ny)) {
          continue;
        }
      }

      const stepCost = dx !== 0 && dy !== 0 ? 1.414 : 1;
      const tentativeG = current.g + stepCost;
      const prevG = gScore.get(nk);
      if (prevG === undefined || tentativeG < prevG) {
        cameFrom.set(nk, { x: current.x, y: current.y });
        gScore.set(nk, tentativeG);
        const h = Math.hypot(gx - nx, gy - ny);
        const existing = open.find((o) => o.x === nx && o.y === ny);
        if (existing) {
          existing.g = tentativeG;
          existing.f = tentativeG + h;
        } else {
          open.push({ x: nx, y: ny, g: tentativeG, f: tentativeG + h });
        }
      }
    }
  }

  return [];
}

export function findInteractionSpot(
  state: GameState,
  simX: number,
  simY: number,
  furniture: PlacedFurniture
): { spot: { x: number; y: number }; path: { x: number; y: number }[] } | null {
  const cat = FURNITURE_BY_ID[furniture.typeId];
  const cells = getFurnitureFootprint(furniture.typeId, furniture.x, furniture.y, furniture.rotation);

  if (cat?.walkable) {
    const center = cells[0];
    const path = findPath(state, simX, simY, center.x, center.y);
    if (path.length > 0 || (Math.round(simX) === center.x && Math.round(simY) === center.y)) {
      return { spot: center, path };
    }
  }

  const candidates: { x: number; y: number }[] = [];
  const seen = new Set<string>();

  for (const c of cells) {
    const neighbors = [
      { x: c.x, y: c.y + 1 },
      { x: c.x + 1, y: c.y },
      { x: c.x, y: c.y - 1 },
      { x: c.x - 1, y: c.y },
    ];
    for (const n of neighbors) {
      const k = `${n.x},${n.y}`;
      if (seen.has(k)) continue;
      seen.add(k);
      if (cells.some((fc) => fc.x === n.x && fc.y === n.y)) continue;
      if (!isCellWalkable(state, n.x, n.y)) continue;
      if (!canCrossCardinalEdge(state.walls, c.x, c.y, n.x, n.y)) continue;
      candidates.push(n);
    }
  }

  candidates.sort(
    (a, b) => Math.hypot(a.x - simX, a.y - simY) - Math.hypot(b.x - simX, b.y - simY)
  );

  for (const spot of candidates) {
    if (Math.round(simX) === spot.x && Math.round(simY) === spot.y) {
      return { spot, path: [] };
    }
    const path = findPath(state, simX, simY, spot.x, spot.y);
    if (path.length > 0) {
      return { spot, path };
    }
  }

  return null;
}

export function getMoodInfo(sim: Sim): {
  label: string;
  score: number;
  color: string;
  badgeBg: string;
} {
  const vals = Object.values(sim.needs);
  const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
  const minNeed = Math.min(...vals);
  const score = Math.round(avg * 0.7 + minNeed * 0.3);

  if (score >= 76) {
    return { label: 'Счастлив', score, color: '#10B981', badgeBg: 'bg-emerald-50 text-emerald-800' };
  }
  if (score >= 54) {
    return { label: 'Хорошее', score, color: '#22C55E', badgeBg: 'bg-green-50 text-green-800' };
  }
  if (score >= 35) {
    return { label: 'Нормальное', score, color: '#F59E0B', badgeBg: 'bg-amber-50 text-amber-800' };
  }
  return { label: 'Напряжён', score, color: '#EF4444', badgeBg: 'bg-red-50 text-red-800' };
}

export function formatGameTime(minuteOfDay: number): string {
  const total = Math.floor(minuteOfDay) % 1440;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
