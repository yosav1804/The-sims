import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FLOOR_CATALOG, FURNITURE_BY_ID, WALL_CATALOG } from '../data/catalog';
import { canPlaceFurniture, getFurnitureFootprint, getMoodInfo, getRotatedSize } from '../engine/grid';
import {
  BuildTool,
  FloatingPopup,
  FloorType,
  GameMode,
  GameState,
  PlacedFurniture,
  Sim,
  WallDisplayMode,
  WallSegment,
  WallStyle,
} from '../types/game';

interface IsometricWorldProps {
  gameState: GameState;
  mode: GameMode;
  wallMode: WallDisplayMode;
  buildTool: BuildTool;
  selectedFloor: FloorType;
  selectedWallStyle: WallStyle;
  selectedBuyItemId: string | null;
  selectedBuyColor: string;
  buyRotation: 0 | 1 | 2 | 3;
  popups: FloatingPopup[];
  cameraFocusSignal: { x: number; y: number; seq: number } | null;
  zoom: number;
  onZoomChange: (z: number) => void;
  onFloorClickLive: (gx: number, gy: number) => void;
  onSelectFurnitureInteraction: (furnitureId: string, interactionId: string) => void;
  onSelectSimInteraction: (targetSimId: string) => void;
  onSelectActiveSim: (simId: string) => void;
  onPlaceFurniture: (gx: number, gy: number) => void;
  onMoveFurniture: (id: string, gx: number, gy: number) => void;
  onSellFurniture: (id: string) => void;
  onRecolorFurniture: (id: string, color: string) => void;
  onBuildRoom: (x1: number, y1: number, x2: number, y2: number) => void;
  onPaintFloorCell: (gx: number, gy: number) => void;
  onModifyWallEdge: (x: number, y: number, dir: 'N' | 'W') => void;
  onDemolishAt: (gx: number, gy: number, edge?: { x: number; y: number; dir: 'N' | 'W' }) => void;
}

const TILE_W = 64;
const TILE_H = 32;

interface ContextMenuState {
  screenX: number;
  screenY: number;
  title: string;
  subtitle?: string;
  furnitureId?: string;
  targetSimId?: string;
  options: { id: string; label: string; emoji: string }[];
}

interface SelectedBuyObjectMenu {
  furnitureId: string;
  screenX: number;
  screenY: number;
}

function shadeHex(hex: string, percent: number): string {
  const num = parseInt(hex.replace('#', ''), 16);
  if (Number.isNaN(num)) return hex;
  const r = Math.max(0, Math.min(255, ((num >> 16) & 0xff) + percent));
  const g = Math.max(0, Math.min(255, ((num >> 8) & 0xff) + percent));
  const b = Math.max(0, Math.min(255, (num & 0xff) + percent));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

export const IsometricWorld: React.FC<IsometricWorldProps> = ({
  gameState,
  mode,
  wallMode,
  buildTool,
  selectedBuyItemId,
  buyRotation,
  popups,
  cameraFocusSignal,
  zoom,
  onZoomChange,
  onFloorClickLive,
  onSelectFurnitureInteraction,
  onSelectSimInteraction,
  onSelectActiveSim,
  onPlaceFurniture,
  onMoveFurniture,
  onSellFurniture,
  onRecolorFurniture,
  onBuildRoom,
  onPaintFloorCell,
  onModifyWallEdge,
  onDemolishAt,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [pan, setPan] = useState({ x: 0, y: 120 });
  const panRef = useRef(pan);
  panRef.current = pan;
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;

  const isPanningRef = useRef(false);
  const panStartRef = useRef({ x: 0, y: 0, origX: 0, origY: 0 });
  const dragMovedRef = useRef(false);

  const [hoverCell, setHoverCell] = useState<{ x: number; y: number } | null>(null);
  const [hoverEdge, setHoverEdge] = useState<{ x: number; y: number; dir: 'N' | 'W' } | null>(null);
  const [roomDragStart, setRoomDragStart] = useState<{ x: number; y: number } | null>(null);
  const [isPaintingFloor, setIsPaintingFloor] = useState(false);

  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [movingFurnitureId, setMovingFurnitureId] = useState<string | null>(null);
  const [selectedExistingMenu, setSelectedExistingMenu] = useState<SelectedBuyObjectMenu | null>(null);

  // Close menus on mode change
  useEffect(() => {
    setContextMenu(null);
    setSelectedExistingMenu(null);
    setMovingFurnitureId(null);
    setRoomDragStart(null);
  }, [mode, selectedBuyItemId, buildTool]);

  // Center camera on requested coordinates
  useEffect(() => {
    if (!cameraFocusSignal) return;
    const isoX = (cameraFocusSignal.x - cameraFocusSignal.y) * (TILE_W / 2);
    const isoY = (cameraFocusSignal.x + cameraFocusSignal.y) * (TILE_H / 2);
    setPan({ x: -isoX * zoomRef.current, y: -isoY * zoomRef.current });
  }, [cameraFocusSignal]);

  // Initial center on lot center
  useEffect(() => {
    const center = gameState.gridSize / 2;
    const isoY = (center + center) * (TILE_H / 2);
    setPan({ x: 0, y: -isoY + 20 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const screenToGrid = useCallback(
    (clientX: number, clientY: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return { gx: -1, gy: -1, fx: -1, fy: -1 };
      const rect = canvas.getBoundingClientRect();
      const sx = clientX - rect.left - rect.width / 2 - panRef.current.x;
      const sy = clientY - rect.top - rect.height / 2 - panRef.current.y;
      const wx = sx / zoomRef.current;
      const wy = sy / zoomRef.current;

      const fx = (wx / (TILE_W / 2) + wy / (TILE_H / 2)) / 2;
      const fy = (wy / (TILE_H / 2) - wx / (TILE_W / 2)) / 2;
      return {
        gx: Math.floor(fx),
        gy: Math.floor(fy),
        fx,
        fy,
      };
    },
    []
  );

  const findNearestEdge = (fx: number, fy: number): { x: number; y: number; dir: 'N' | 'W' } | null => {
    const gx = Math.floor(fx);
    const gy = Math.floor(fy);
    if (gx < 0 || gy < 0 || gx > gameState.gridSize || gy > gameState.gridSize) return null;

    const rx = fx - gx;
    const ry = fy - gy;
    const candidates: { x: number; y: number; dir: 'N' | 'W'; dist: number }[] = [
      { x: gx, y: gy, dir: 'N', dist: Math.abs(ry) },
      { x: gx, y: gy + 1, dir: 'N', dist: Math.abs(1 - ry) },
      { x: gx, y: gy, dir: 'W', dist: Math.abs(rx) },
      { x: gx + 1, y: gy, dir: 'W', dist: Math.abs(1 - rx) },
    ];
    candidates.sort((a, b) => a.dist - b.dist);
    const best = candidates[0];
    if (
      best.dist < 0.35 &&
      best.x >= 0 &&
      best.y >= 0 &&
      best.x <= gameState.gridSize &&
      best.y <= gameState.gridSize
    ) {
      return { x: best.x, y: best.y, dir: best.dir };
    }
    return null;
  };

  const toScreen = (gx: number, gy: number, cw: number, ch: number) => {
    const wx = (gx - gy) * (TILE_W / 2);
    const wy = (gx + gy) * (TILE_H / 2);
    return {
      x: cw / 2 + panRef.current.x + wx * zoomRef.current,
      y: ch / 2 + panRef.current.y + wy * zoomRef.current,
    };
  };

  // Draw isometric box helper
  const drawIsoBox = (
    ctx: CanvasRenderingContext2D,
    wx: number,
    wy: number,
    wTiles: number,
    hTiles: number,
    heightPx: number,
    topColor: string,
    leftColor: string,
    rightColor: string,
    strokeColor = 'rgba(0,0,0,0.16)'
  ) => {
    const p0 = { x: wx, y: wy }; // top
    const p1 = { x: wx + (wTiles * TILE_W) / 2, y: wy + (wTiles * TILE_H) / 2 }; // right
    const p2 = {
      x: wx + ((wTiles - hTiles) * TILE_W) / 2,
      y: wy + ((wTiles + hTiles) * TILE_H) / 2,
    }; // bottom
    const p3 = { x: wx - (hTiles * TILE_W) / 2, y: wy + (hTiles * TILE_H) / 2 }; // left

    // Left face (p3 -> p2)
    ctx.beginPath();
    ctx.moveTo(p3.x, p3.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.lineTo(p2.x, p2.y - heightPx);
    ctx.lineTo(p3.x, p3.y - heightPx);
    ctx.closePath();
    ctx.fillStyle = leftColor;
    ctx.fill();
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 0.8;
    ctx.stroke();

    // Right face (p2 -> p1)
    ctx.beginPath();
    ctx.moveTo(p2.x, p2.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.lineTo(p1.x, p1.y - heightPx);
    ctx.lineTo(p2.x, p2.y - heightPx);
    ctx.closePath();
    ctx.fillStyle = rightColor;
    ctx.fill();
    ctx.stroke();

    // Top face
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y - heightPx);
    ctx.lineTo(p1.x, p1.y - heightPx);
    ctx.lineTo(p2.x, p2.y - heightPx);
    ctx.lineTo(p3.x, p3.y - heightPx);
    ctx.closePath();
    ctx.fillStyle = topColor;
    ctx.fill();
    ctx.stroke();
  };

  const drawWallSegment = (
    ctx: CanvasRenderingContext2D,
    seg: WallSegment,
    wx: number,
    wy: number,
    alpha = 1
  ) => {
    const wallMeta = WALL_CATALOG.find((w) => w.id === seg.style) ?? WALL_CATALOG[0];
    const h = wallMode === 'FULL' ? 54 : wallMode === 'CUTAWAY' ? 18 : 5;
    const isN = seg.dir === 'N';
    const dx = isN ? TILE_W / 2 : -TILE_W / 2;
    const dy = TILE_H / 2;

    ctx.save();
    ctx.globalAlpha = alpha;

    const x1 = wx;
    const y1 = wy;
    const x2 = wx + dx;
    const y2 = wy + dy;

    const faceColor = isN ? wallMeta.lightColor : wallMeta.darkColor;

    if (seg.opening === 'door' && wallMode !== 'HIDDEN') {
      // Draw two pillars + header lintel for door
      const doorH = wallMode === 'FULL' ? 40 : 18;
      const drawSlice = (t1: number, t2: number, yBot: number, yTop: number) => {
        const ax = x1 + dx * t1;
        const ay = y1 + dy * t1;
        const bx = x1 + dx * t2;
        const by = y1 + dy * t2;
        ctx.beginPath();
        ctx.moveTo(ax, ay - yBot);
        ctx.lineTo(bx, by - yBot);
        ctx.lineTo(bx, by - yTop);
        ctx.lineTo(ax, ay - yTop);
        ctx.closePath();
        ctx.fillStyle = faceColor;
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.18)';
        ctx.lineWidth = 0.8;
        ctx.stroke();
      };
      drawSlice(0, 0.2, 0, h);
      drawSlice(0.8, 1, 0, h);
      if (wallMode === 'FULL') {
        drawSlice(0.2, 0.8, doorH, h);
      }
      // Door frame wood trim
      ctx.beginPath();
      ctx.moveTo(x1 + dx * 0.2, y1 + dy * 0.2);
      ctx.lineTo(x1 + dx * 0.2, y1 + dy * 0.2 - doorH);
      ctx.lineTo(x1 + dx * 0.8, y1 + dy * 0.8 - doorH);
      ctx.lineTo(x1 + dx * 0.8, y1 + dy * 0.8);
      ctx.strokeStyle = '#7C5338';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    } else if (seg.opening === 'window' && wallMode !== 'HIDDEN') {
      const sill = wallMode === 'FULL' ? 16 : 6;
      const topWin = wallMode === 'FULL' ? 42 : 16;
      // Full base under window
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.lineTo(x2, y2 - sill);
      ctx.lineTo(x1, y1 - sill);
      ctx.closePath();
      ctx.fillStyle = faceColor;
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.16)';
      ctx.lineWidth = 0.8;
      ctx.stroke();

      // Side pillars + top
      const drawPart = (t1: number, t2: number, b: number, t: number, fill: string) => {
        const ax = x1 + dx * t1;
        const ay = y1 + dy * t1;
        const bx = x1 + dx * t2;
        const by = y1 + dy * t2;
        ctx.beginPath();
        ctx.moveTo(ax, ay - b);
        ctx.lineTo(bx, by - b);
        ctx.lineTo(bx, by - t);
        ctx.lineTo(ax, ay - t);
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.stroke();
      };
      drawPart(0, 0.22, sill, h, faceColor);
      drawPart(0.78, 1, sill, h, faceColor);
      if (wallMode === 'FULL') {
        drawPart(0.22, 0.78, topWin, h, faceColor);
      }
      // Glass pane
      drawPart(0.22, 0.78, sill, topWin, 'rgba(147, 210, 245, 0.55)');
    } else {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.lineTo(x2, y2 - h);
      ctx.lineTo(x1, y1 - h);
      ctx.closePath();
      ctx.fillStyle = faceColor;
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.18)';
      ctx.lineWidth = 0.9;
      ctx.stroke();

      // Top cap edge
      ctx.beginPath();
      ctx.moveTo(x1, y1 - h);
      ctx.lineTo(x2, y2 - h);
      ctx.strokeStyle = shadeHex(faceColor, -35);
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }

    ctx.restore();
  };

  const drawFurnitureItem = (
    ctx: CanvasRenderingContext2D,
    f: PlacedFurniture,
    wx: number,
    wy: number,
    isNight: boolean,
    isActiveInUse: boolean,
    ghostState?: 'valid' | 'invalid'
  ) => {
    const cat = FURNITURE_BY_ID[f.typeId];
    if (!cat) return;
    const { w, h } = getRotatedSize(cat.width, cat.height, f.rotation);
    const c = f.color || cat.defaultColor;

    ctx.save();
    if (ghostState) {
      ctx.globalAlpha = 0.65;
    }

    // Soft ground shadow
    if (f.typeId !== 'rug') {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
      ctx.beginPath();
      ctx.moveTo(wx, wy + 2);
      ctx.lineTo(wx + (w * TILE_W) / 2, wy + (w * TILE_H) / 2 + 2);
      ctx.lineTo(wx + ((w - h) * TILE_W) / 2, wy + ((w + h) * TILE_H) / 2 + 2);
      ctx.lineTo(wx - (h * TILE_W) / 2, wy + (h * TILE_H) / 2 + 2);
      ctx.closePath();
      ctx.fill();
    }

    const topCol = ghostState === 'invalid' ? '#FCA5A5' : ghostState === 'valid' ? '#A7F3D0' : c;
    const leftCol = shadeHex(topCol, -18);
    const rightCol = shadeHex(topCol, -34);

    switch (f.typeId) {
      case 'rug': {
        ctx.beginPath();
        ctx.moveTo(wx, wy + 2);
        ctx.lineTo(wx + (w * TILE_W) / 2 - 4, wy + (w * TILE_H) / 2);
        ctx.lineTo(wx + ((w - h) * TILE_W) / 2, wy + ((w + h) * TILE_H) / 2 - 2);
        ctx.lineTo(wx - (h * TILE_W) / 2 + 4, wy + (h * TILE_H) / 2);
        ctx.closePath();
        ctx.fillStyle = topCol;
        ctx.fill();
        ctx.strokeStyle = shadeHex(topCol, -28);
        ctx.lineWidth = 2;
        ctx.stroke();
        break;
      }
      case 'bed_single':
      case 'bed_double': {
        // Mattress base
        drawIsoBox(ctx, wx, wy, w, h, 11, '#F8FAFC', '#E2E8F0', '#CBD5E1');
        // Blanket cover on lower 70%
        const bx = wx - (h * 0.28 * TILE_W) / 2;
        const by = wy + (h * 0.28 * TILE_H) / 2;
        drawIsoBox(ctx, bx, by, w * 0.96, h * 0.68, 12, topCol, leftCol, rightCol);
        // Headboard
        drawIsoBox(ctx, wx, wy, w, 0.14, 24, '#8B5E3C', '#70492D', '#5A3A22');
        // Pillows
        const pillowCount = w > 1 ? 2 : 1;
        for (let p = 0; p < pillowCount; p++) {
          const px = wx + (p * 0.9 + 0.12) * (TILE_W / 2) - 4;
          const py = wy + (p * 0.9 + 0.12) * (TILE_H / 2) + 4;
          drawIsoBox(ctx, px, py, 0.65, 0.38, 15, '#FFFFFF', '#E5E7EB', '#D1D5DB');
        }
        break;
      }
      case 'sofa':
      case 'armchair': {
        drawIsoBox(ctx, wx, wy, w, h, 10, topCol, leftCol, rightCol);
        // Backrest
        if (f.rotation === 0 || f.rotation === 2) {
          drawIsoBox(ctx, wx, wy, w, 0.26, 22, shadeHex(topCol, 10), leftCol, rightCol);
        } else {
          drawIsoBox(ctx, wx, wy, 0.26, h, 22, shadeHex(topCol, 10), leftCol, rightCol);
        }
        break;
      }
      case 'dining_table': {
        // Legs + tabletop
        drawIsoBox(ctx, wx + 4, wy + 8, w * 0.85, h * 0.85, 13, '#7A5234', '#5C3D26', '#4A301D');
        drawIsoBox(ctx, wx, wy - 10, w, h, 4, topCol, leftCol, rightCol);
        break;
      }
      case 'dining_chair': {
        drawIsoBox(ctx, wx + 4, wy + 5, 0.65, 0.65, 9, topCol, leftCol, rightCol);
        drawIsoBox(ctx, wx + 4, wy + 5, 0.65, 0.16, 20, topCol, leftCol, rightCol);
        break;
      }
      case 'fridge': {
        drawIsoBox(ctx, wx + 2, wy + 2, 0.88, 0.88, 42, shadeHex(topCol, 12), topCol, rightCol);
        // Door seam line
        ctx.strokeStyle = 'rgba(0,0,0,0.22)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(wx - 24, wy + 15 - 24);
        ctx.lineTo(wx + 2, wy + 29 - 24);
        ctx.lineTo(wx + 28, wy + 15 - 24);
        ctx.stroke();
        break;
      }
      case 'stove': {
        drawIsoBox(ctx, wx + 1, wy + 1, 0.92, 0.92, 20, '#374151', leftCol, rightCol);
        // Burners
        ctx.fillStyle = isActiveInUse ? '#F97316' : '#111827';
        ctx.beginPath();
        ctx.ellipse(wx - 4, wy - 8, 5, 3, 0, 0, Math.PI * 2);
        ctx.ellipse(wx + 8, wy - 2, 5, 3, 0, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'counter': {
        drawIsoBox(ctx, wx + 1, wy + 1, 0.92, 0.92, 19, '#F3F4F6', topCol, rightCol);
        break;
      }
      case 'coffee_machine': {
        drawIsoBox(ctx, wx + 6, wy + 4, 0.72, 0.72, 16, '#E5E7EB', '#D1D5DB', '#9CA3AF');
        drawIsoBox(ctx, wx + 10, wy + 4, 0.42, 0.42, 28, topCol, leftCol, rightCol);
        break;
      }
      case 'toilet': {
        drawIsoBox(ctx, wx + 8, wy + 6, 0.52, 0.56, 10, topCol, leftCol, rightCol);
        drawIsoBox(ctx, wx + 8, wy + 4, 0.52, 0.22, 20, '#FFFFFF', '#E2E8F0', '#CBD5E1');
        break;
      }
      case 'shower': {
        drawIsoBox(ctx, wx + 2, wy + 2, 0.9, 0.9, 4, '#F8FAFC', '#E2E8F0', '#CBD5E1');
        // Translucent glass cabin
        drawIsoBox(
          ctx,
          wx + 2,
          wy + 2,
          0.9,
          0.9,
          40,
          'rgba(186,230,253,0.22)',
          'rgba(186,230,253,0.34)',
          'rgba(125,211,252,0.28)',
          'rgba(14,165,233,0.45)'
        );
        if (isActiveInUse) {
          ctx.fillStyle = 'rgba(56,189,248,0.8)';
          for (let d = 0; d < 6; d++) {
            const dx = wx - 8 + ((d * 7 + Date.now() * 0.02) % 16);
            const dy = wy - 20 + ((d * 9 + Date.now() * 0.05) % 24);
            ctx.fillRect(dx, dy, 2, 4);
          }
        }
        break;
      }
      case 'sink': {
        drawIsoBox(ctx, wx + 4, wy + 4, 0.76, 0.72, 17, '#FFFFFF', leftCol, rightCol);
        ctx.fillStyle = '#93C5FD';
        ctx.beginPath();
        ctx.ellipse(wx + 2, wy - 4, 9, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'tv': {
        drawIsoBox(ctx, wx + 2, wy + 4, w * 0.9, h * 0.7, 11, '#8B5E3C', '#70492D', '#5A3A22');
        drawIsoBox(
          ctx,
          wx + 8,
          wy + 2,
          w * 0.75,
          0.16,
          28,
          '#111827',
          isActiveInUse ? '#38BDF8' : '#1F2937',
          '#111827'
        );
        break;
      }
      case 'desk_pc': {
        drawIsoBox(ctx, wx, wy + 2, w * 0.92, h * 0.8, 15, topCol, leftCol, rightCol);
        // Monitor
        drawIsoBox(
          ctx,
          wx + 10,
          wy + 4,
          0.7,
          0.18,
          27,
          '#1F2937',
          isActiveInUse ? '#60A5FA' : '#374151',
          '#111827'
        );
        break;
      }
      case 'bookshelf': {
        drawIsoBox(ctx, wx + 2, wy + 2, 0.88, 0.65, 38, topCol, leftCol, rightCol);
        // Colored book strips
        ctx.fillStyle = '#DC2626';
        ctx.fillRect(wx - 12, wy - 16, 4, 7);
        ctx.fillStyle = '#2563EB';
        ctx.fillRect(wx - 7, wy - 14, 4, 7);
        ctx.fillStyle = '#10B981';
        ctx.fillRect(wx - 2, wy - 12, 4, 7);
        break;
      }
      case 'easel': {
        // Tripod legs
        ctx.strokeStyle = '#7A5234';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(wx, wy - 36);
        ctx.lineTo(wx - 10, wy + 14);
        ctx.moveTo(wx, wy - 36);
        ctx.lineTo(wx + 12, wy + 14);
        ctx.stroke();
        // Canvas board
        drawIsoBox(ctx, wx - 4, wy - 8, 0.55, 0.14, 24, '#FAF5EB', '#FDE68A', '#E5E7EB');
        ctx.fillStyle = '#EC4899';
        ctx.beginPath();
        ctx.arc(wx - 2, wy - 17, 4, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'mirror': {
        drawIsoBox(ctx, wx + 8, wy + 4, 0.65, 0.18, 38, topCol, '#BAE6FD', rightCol);
        break;
      }
      case 'wardrobe': {
        drawIsoBox(ctx, wx + 2, wy + 2, 0.88, 0.82, 44, topCol, leftCol, rightCol);
        break;
      }
      case 'plant': {
        drawIsoBox(ctx, wx + 10, wy + 10, 0.46, 0.46, 12, topCol, leftCol, rightCol);
        // Leaves
        const leafColors = ['#15803D', '#16A34A', '#22C55E'];
        for (let l = 0; l < 5; l++) {
          const ang = (l / 5) * Math.PI * 2;
          ctx.fillStyle = leafColors[l % 3];
          ctx.beginPath();
          ctx.ellipse(
            wx + Math.cos(ang) * 9,
            wy - 10 + Math.sin(ang) * 5,
            8,
            4.5,
            ang,
            0,
            Math.PI * 2
          );
          ctx.fill();
        }
        break;
      }
      case 'lamp': {
        ctx.strokeStyle = '#4B5563';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(wx, wy + 12);
        ctx.lineTo(wx, wy - 26);
        ctx.stroke();
        drawIsoBox(ctx, wx - 2, wy - 24, 0.45, 0.45, 11, topCol, shadeHex(topCol, -12), shadeHex(topCol, -22));
        if (isNight) {
          const grad = ctx.createRadialGradient(wx, wy - 20, 4, wx, wy - 10, 82);
          grad.addColorStop(0, 'rgba(253, 224, 71, 0.34)');
          grad.addColorStop(1, 'rgba(253, 224, 71, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(wx, wy - 10, 82, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }
      default: {
        drawIsoBox(ctx, wx, wy, w, h, 18, topCol, leftCol, rightCol);
      }
    }

    ctx.restore();
  };

  const drawSim = (ctx: CanvasRenderingContext2D, sim: Sim, wx: number, wy: number, isActive: boolean) => {
    if (sim.career.isAtWork) return;

    const app = sim.appearance;
    const isWalking = sim.action === 'walking';
    const isSleeping = sim.action === 'sleeping' || sim.action === 'napping';
    const bob = isWalking ? Math.abs(Math.sin(sim.animPhase)) * 3.5 : Math.sin(sim.animPhase * 0.7) * 0.8;
    const legSwing = isWalking ? Math.sin(sim.animPhase) * 4.5 : 0;

    ctx.save();
    const baseX = wx;
    const baseY = wy + 14 - (isSleeping ? 8 : 0);

    // Shadow
    ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
    ctx.beginPath();
    ctx.ellipse(baseX, wy + 16, 10, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    if (isSleeping) {
      // Horizontal cozy pose
      ctx.fillStyle = app.topColor;
      ctx.beginPath();
      ctx.roundRect(baseX - 11, baseY - 12, 22, 10, 5);
      ctx.fill();
      ctx.fillStyle = app.skinTone;
      ctx.beginPath();
      ctx.arc(baseX - 12, baseY - 8, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = app.hairColor;
      ctx.beginPath();
      ctx.arc(baseX - 14, baseY - 10, 6.5, Math.PI * 0.6, Math.PI * 1.9);
      ctx.fill();
    } else {
      // Legs + Shoes
      ctx.strokeStyle = app.bottomColor;
      ctx.lineWidth = 4.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(baseX - 3.5, baseY - 14 - bob);
      ctx.lineTo(baseX - 4 - legSwing * 0.5, baseY - 2);
      ctx.moveTo(baseX + 3.5, baseY - 14 - bob);
      ctx.lineTo(baseX + 4 + legSwing * 0.5, baseY - 2);
      ctx.stroke();

      // Skirt overlay if skirt
      if (app.bottomStyle === 'skirt') {
        ctx.fillStyle = app.bottomColor;
        ctx.beginPath();
        ctx.moveTo(baseX - 6, baseY - 16 - bob);
        ctx.lineTo(baseX + 6, baseY - 16 - bob);
        ctx.lineTo(baseX + 8.5, baseY - 7 - bob);
        ctx.lineTo(baseX - 8.5, baseY - 7 - bob);
        ctx.closePath();
        ctx.fill();
      }

      // Shoes
      ctx.fillStyle = app.shoeColor;
      ctx.beginPath();
      ctx.ellipse(baseX - 4 - legSwing * 0.5, baseY - 1, 3.5, 2.2, 0, 0, Math.PI * 2);
      ctx.ellipse(baseX + 4 + legSwing * 0.5, baseY - 1, 3.5, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();

      // Torso / Top
      ctx.fillStyle = app.topColor;
      ctx.beginPath();
      ctx.roundRect(baseX - 7.5, baseY - 29 - bob, 15, 16, 4.5);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.16)';
      ctx.lineWidth = 0.8;
      ctx.stroke();

      if (app.topStyle === 'blazer' || app.topStyle === 'shirt') {
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.moveTo(baseX - 2.5, baseY - 29 - bob);
        ctx.lineTo(baseX + 2.5, baseY - 29 - bob);
        ctx.lineTo(baseX, baseY - 22 - bob);
        ctx.closePath();
        ctx.fill();
      }

      // Arms
      const armWave = sim.action === 'cooking' || sim.action === 'painting' || sim.action === 'chatting'
        ? Math.sin(sim.animPhase * 2) * 3.5
        : legSwing * 0.5;
      ctx.strokeStyle = app.topStyle === 'tshirt' ? app.skinTone : app.topColor;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(baseX - 8, baseY - 26 - bob);
      ctx.lineTo(baseX - 10, baseY - 16 - bob + armWave);
      ctx.moveTo(baseX + 8, baseY - 26 - bob);
      ctx.lineTo(baseX + 10, baseY - 16 - bob - armWave);
      ctx.stroke();

      // Head
      const headY = baseY - 36 - bob;
      ctx.fillStyle = app.skinTone;
      ctx.beginPath();
      ctx.arc(baseX, headY, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.14)';
      ctx.lineWidth = 0.8;
      ctx.stroke();

      // Eyes
      ctx.fillStyle = app.eyeColor;
      ctx.beginPath();
      ctx.arc(baseX - 2.4, headY + 0.5, 1.1, 0, Math.PI * 2);
      ctx.arc(baseX + 2.4, headY + 0.5, 1.1, 0, Math.PI * 2);
      ctx.fill();

      // Glasses
      if (app.glasses !== 'none') {
        ctx.strokeStyle = '#1F2937';
        ctx.lineWidth = 1.1;
        if (app.glasses === 'sunglasses') {
          ctx.fillStyle = '#111827';
          ctx.fillRect(baseX - 5.2, headY - 1.5, 4.4, 3.2);
          ctx.fillRect(baseX + 0.8, headY - 1.5, 4.4, 3.2);
        } else {
          ctx.strokeRect(baseX - 5, headY - 1.5, 4, 3);
          ctx.strokeRect(baseX + 1, headY - 1.5, 4, 3);
        }
      }

      // Hair
      ctx.fillStyle = app.hairColor;
      if (app.hairStyle === 'long') {
        ctx.beginPath();
        ctx.roundRect(baseX - 8.5, headY - 7, 17, 15, 6);
        ctx.fill();
        // Face window over long hair
        ctx.fillStyle = app.skinTone;
        ctx.beginPath();
        ctx.arc(baseX, headY + 1, 6.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = app.eyeColor;
        ctx.beginPath();
        ctx.arc(baseX - 2.3, headY + 1, 1.1, 0, Math.PI * 2);
        ctx.arc(baseX + 2.3, headY + 1, 1.1, 0, Math.PI * 2);
        ctx.fill();
      } else if (app.hairStyle === 'bun') {
        ctx.beginPath();
        ctx.arc(baseX, headY - 9, 4.2, 0, Math.PI * 2);
        ctx.arc(baseX, headY - 3, 7.6, Math.PI, 0);
        ctx.fill();
      } else if (app.hairStyle === 'curly') {
        for (let k = -2; k <= 2; k++) {
          ctx.beginPath();
          ctx.arc(baseX + k * 3.2, headY - 6 + Math.abs(k), 3.6, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (app.hairStyle === 'mohawk') {
        ctx.beginPath();
        ctx.roundRect(baseX - 2.5, headY - 12, 5, 8, 2);
        ctx.fill();
      } else if (app.hairStyle === 'bob') {
        ctx.beginPath();
        ctx.arc(baseX, headY - 2, 8.2, Math.PI * 0.85, Math.PI * 2.15);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(baseX, headY - 3.2, 7.5, Math.PI, 0);
        ctx.fill();
      }

      // Hat
      if (app.hat === 'cap') {
        ctx.fillStyle = '#DC2626';
        ctx.beginPath();
        ctx.arc(baseX, headY - 4, 7.8, Math.PI, 0);
        ctx.fill();
        ctx.fillRect(baseX - 1, headY - 5, 10, 2.5);
      } else if (app.hat === 'beanie') {
        ctx.fillStyle = '#F59E0B';
        ctx.beginPath();
        ctx.arc(baseX, headY - 4.5, 7.8, Math.PI, 0);
        ctx.fill();
      } else if (app.hat === 'headband') {
        ctx.strokeStyle = '#EC4899';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(baseX, headY - 1, 7.6, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
      }
    }

    // Active Sim Plumbob diamond
    if (isActive) {
      const mood = getMoodInfo(sim);
      const floatY = baseY - 56 - bob + Math.sin(Date.now() * 0.004) * 2.5;
      ctx.fillStyle = mood.color;
      ctx.beginPath();
      ctx.moveTo(baseX, floatY - 9);
      ctx.lineTo(baseX + 5.5, floatY);
      ctx.lineTo(baseX, floatY + 9);
      ctx.lineTo(baseX - 5.5, floatY);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    // Thought bubble if active action
    if (sim.thoughtEmoji) {
      const bubbleY = baseY - (isActive ? 74 : 58) - bob;
      ctx.fillStyle = 'rgba(255,255,255,0.94)';
      ctx.beginPath();
      ctx.roundRect(baseX - 11, bubbleY - 11, 22, 18, 8);
      ctx.fill();
      ctx.strokeStyle = 'rgba(120,113,108,0.3)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.font = '11px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(sim.thoughtEmoji, baseX, bubbleY - 1);
    }

    // Name tag cleanly below feet
    ctx.font = '600 10px Manrope, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(28, 25, 23, 0.78)';
    ctx.fillText(sim.name, baseX, wy + 25);

    ctx.restore();
  };

  // Main render loop
  useEffect(() => {
    let animId = 0;

    const render = () => {
      const canvas = canvasRef.current;
      if (!canvas) {
        animId = requestAnimationFrame(render);
        return;
      }
      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      if (canvas.width !== Math.round(rect.width * dpr) || canvas.height !== Math.round(rect.height * dpr)) {
        canvas.width = Math.round(rect.width * dpr);
        canvas.height = Math.round(rect.height * dpr);
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.save();
      ctx.scale(dpr, dpr);

      // Ambient sky / background based on time of day
      const hour = gameState.minuteOfDay / 60;
      const isNight = hour >= 20 || hour < 6;
      const isDusk = (hour >= 18 && hour < 20) || (hour >= 6 && hour < 7.5);

      ctx.fillStyle = isNight ? '#1E293B' : isDusk ? '#D6C8B8' : '#CFE0C8';
      ctx.fillRect(0, 0, rect.width, rect.height);

      ctx.translate(rect.width / 2 + panRef.current.x, rect.height / 2 + panRef.current.y);
      ctx.scale(zoomRef.current, zoomRef.current);

      const N = gameState.gridSize;
      // Draw lot base earth slab
      const topPt = { x: 0, y: 0 };
      const rightPt = { x: (N * TILE_W) / 2, y: (N * TILE_H) / 2 };
      const botPt = { x: 0, y: N * TILE_H };
      const leftPt = { x: -(N * TILE_W) / 2, y: (N * TILE_H) / 2 };

      ctx.fillStyle = '#7C5D43';
      ctx.beginPath();
      ctx.moveTo(leftPt.x, leftPt.y);
      ctx.lineTo(botPt.x, botPt.y);
      ctx.lineTo(botPt.x, botPt.y + 14);
      ctx.lineTo(leftPt.x, leftPt.y + 14);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#5E4632';
      ctx.beginPath();
      ctx.moveTo(botPt.x, botPt.y);
      ctx.lineTo(rightPt.x, rightPt.y);
      ctx.lineTo(rightPt.x, rightPt.y + 14);
      ctx.lineTo(botPt.x, botPt.y + 14);
      ctx.closePath();
      ctx.fill();

      // Floor tiles
      const floorColorMap = Object.fromEntries(FLOOR_CATALOG.map((f) => [f.id, f]));
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const wx = (x - y) * (TILE_W / 2);
          const wy = (x + y) * (TILE_H / 2);
          const fType = gameState.floors[y]?.[x] ?? 'grass';
          const fMeta = floorColorMap[fType] ?? FLOOR_CATALOG[0];

          const checker = (x + y) % 2 === 0;
          let fill = fMeta.baseColor;
          if (fType === 'tile_check') {
            fill = checker ? fMeta.baseColor : fMeta.accentColor;
          } else if (checker) {
            fill = fMeta.accentColor;
          }

          ctx.beginPath();
          ctx.moveTo(wx, wy);
          ctx.lineTo(wx + TILE_W / 2, wy + TILE_H / 2);
          ctx.lineTo(wx, wy + TILE_H);
          ctx.lineTo(wx - TILE_W / 2, wy + TILE_H / 2);
          ctx.closePath();
          ctx.fillStyle = fill;
          ctx.fill();

          if (mode !== 'LIVE' || fType !== 'grass') {
            ctx.strokeStyle =
              mode === 'LIVE' ? 'rgba(0,0,0,0.06)' : 'rgba(37, 99, 235, 0.16)';
            ctx.lineWidth = 0.7;
            ctx.stroke();
          }
        }
      }

      // Draw rugs under everything
      for (const f of gameState.furniture) {
        if (f.typeId !== 'rug') continue;
        const wx = (f.x - f.y) * (TILE_W / 2);
        const wy = (f.x + f.y) * (TILE_H / 2);
        drawFurnitureItem(ctx, f, wx, wy, isNight, false);
      }

      // Room drag preview in Build Mode
      if (mode === 'BUILD' && buildTool === 'room' && roomDragStart && hoverCell) {
        const x1 = Math.max(0, Math.min(roomDragStart.x, hoverCell.x));
        const x2 = Math.min(N - 1, Math.max(roomDragStart.x, hoverCell.x));
        const y1 = Math.max(0, Math.min(roomDragStart.y, hoverCell.y));
        const y2 = Math.min(N - 1, Math.max(roomDragStart.y, hoverCell.y));
        for (let y = y1; y <= y2; y++) {
          for (let x = x1; x <= x2; x++) {
            const wx = (x - y) * (TILE_W / 2);
            const wy = (x + y) * (TILE_H / 2);
            ctx.beginPath();
            ctx.moveTo(wx, wy);
            ctx.lineTo(wx + TILE_W / 2, wy + TILE_H / 2);
            ctx.lineTo(wx, wy + TILE_H);
            ctx.lineTo(wx - TILE_W / 2, wy + TILE_H / 2);
            ctx.closePath();
            ctx.fillStyle = 'rgba(37, 99, 235, 0.25)';
            ctx.fill();
            ctx.strokeStyle = '#2563EB';
            ctx.lineWidth = 1.4;
            ctx.stroke();
          }
        }
      } else if (hoverCell && hoverCell.x >= 0 && hoverCell.y >= 0 && hoverCell.x < N && hoverCell.y < N) {
        // Hover tile highlight
        const wx = (hoverCell.x - hoverCell.y) * (TILE_W / 2);
        const wy = (hoverCell.x + hoverCell.y) * (TILE_H / 2);
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.lineTo(wx + TILE_W / 2, wy + TILE_H / 2);
        ctx.lineTo(wx, wy + TILE_H);
        ctx.lineTo(wx - TILE_W / 2, wy + TILE_H / 2);
        ctx.closePath();
        ctx.strokeStyle = mode === 'LIVE' ? 'rgba(16, 185, 129, 0.6)' : 'rgba(37, 99, 235, 0.7)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      // Depth-sorted renderables: Walls + Solid Furniture + Sims
      type Renderable = { depth: number; draw: () => void };
      const queue: Renderable[] = [];

      // Walls
      for (const seg of Object.values(gameState.walls)) {
        const wx = (seg.x - seg.y) * (TILE_W / 2);
        const wy = (seg.x + seg.y) * (TILE_H / 2);
        const depth = seg.x + seg.y + 0.15;
        queue.push({
          depth,
          draw: () => drawWallSegment(ctx, seg, wx, wy),
        });
      }

      // Solid furniture
      for (const f of gameState.furniture) {
        if (f.typeId === 'rug' || f.id === movingFurnitureId) continue;
        const cat = FURNITURE_BY_ID[f.typeId];
        if (!cat) continue;
        const { w, h } = getRotatedSize(cat.width, cat.height, f.rotation);
        const wx = (f.x - f.y) * (TILE_W / 2);
        const wy = (f.x + f.y) * (TILE_H / 2);
        const inUse = gameState.sims.some((s) => s.targetObjectId === f.id && s.action !== 'idle');
        const depth = f.x + w - 0.35 + (f.y + h - 0.35);
        queue.push({
          depth,
          draw: () => drawFurnitureItem(ctx, f, wx, wy, isNight, inUse),
        });
      }

      // Sims
      for (const sim of gameState.sims) {
        const wx = (sim.x - sim.y) * (TILE_W / 2);
        const wy = (sim.x + sim.y) * (TILE_H / 2);
        const depth = sim.x + sim.y + 0.75;
        queue.push({
          depth,
          draw: () => drawSim(ctx, sim, wx, wy, sim.id === gameState.activeSimId),
        });
      }

      queue.sort((a, b) => a.depth - b.depth);
      for (const item of queue) {
        item.draw();
      }

      // Hover wall edge preview in Build Mode
      if (
        mode === 'BUILD' &&
        hoverEdge &&
        (buildTool === 'wall' ||
          buildTool === 'door' ||
          buildTool === 'window' ||
          buildTool === 'wall_paint' ||
          buildTool === 'demolish')
      ) {
        const wx = (hoverEdge.x - hoverEdge.y) * (TILE_W / 2);
        const wy = (hoverEdge.x + hoverEdge.y) * (TILE_H / 2);
        const dx = hoverEdge.dir === 'N' ? TILE_W / 2 : -TILE_W / 2;
        const dy = TILE_H / 2;
        ctx.strokeStyle = buildTool === 'demolish' ? '#EF4444' : '#2563EB';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.lineTo(wx + dx, wy + dy);
        ctx.stroke();
      }

      // Ghost preview for Buy / Move furniture
      const previewTypeId =
        movingFurnitureId
          ? gameState.furniture.find((f) => f.id === movingFurnitureId)?.typeId
          : selectedBuyItemId;
      if (mode === 'BUY' && previewTypeId && hoverCell) {
        const movingObj = movingFurnitureId
          ? gameState.furniture.find((f) => f.id === movingFurnitureId)
          : undefined;
        const rot = movingObj ? movingObj.rotation : buyRotation;
        const valid = canPlaceFurniture(
          gameState,
          previewTypeId,
          hoverCell.x,
          hoverCell.y,
          rot,
          movingFurnitureId ?? undefined
        );
        const wx = (hoverCell.x - hoverCell.y) * (TILE_W / 2);
        const wy = (hoverCell.x + hoverCell.y) * (TILE_H / 2);
        const ghost: PlacedFurniture = {
          id: 'ghost',
          typeId: previewTypeId,
          x: hoverCell.x,
          y: hoverCell.y,
          rotation: rot,
          color: movingObj ? movingObj.color : FURNITURE_BY_ID[previewTypeId]?.defaultColor ?? '#999',
        };
        drawFurnitureItem(ctx, ghost, wx, wy, false, false, valid ? 'valid' : 'invalid');
      }

      // Floating popups (+§, skill ups)
      const now = Date.now();
      for (const p of popups) {
        const age = (now - p.createdAt) / 1000;
        if (age > 2.2) continue;
        const wx = (p.x - p.y) * (TILE_W / 2);
        const wy = (p.x + p.y) * (TILE_H / 2) - 48 - age * 22;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - age / 2.2);
        ctx.font = '700 13px Manrope, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(p.text, wx + 1, wy + 1);
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, wx, wy);
        ctx.restore();
      }

      // Subtle night vignette overlay
      if (isNight) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
        ctx.beginPath();
        ctx.moveTo(topPt.x, topPt.y);
        ctx.lineTo(rightPt.x, rightPt.y);
        ctx.lineTo(botPt.x, botPt.y);
        ctx.lineTo(leftPt.x, leftPt.y);
        ctx.closePath();
        ctx.fill();
      }

      ctx.restore();
      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animId);
  }, [
    gameState,
    mode,
    wallMode,
    buildTool,
    hoverCell,
    hoverEdge,
    roomDragStart,
    selectedBuyItemId,
    buyRotation,
    movingFurnitureId,
    popups,
  ]);

  // Mouse handlers
  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (e.button === 2 || e.button === 1 || e.shiftKey) {
      isPanningRef.current = true;
      dragMovedRef.current = false;
      panStartRef.current = {
        x: e.clientX,
        y: e.clientY,
        origX: pan.x,
        origY: pan.y,
      };
      return;
    }

    if (e.button !== 0) return;
    const { gx, gy } = screenToGrid(e.clientX, e.clientY);
    if (gx < 0 || gy < 0 || gx >= gameState.gridSize || gy >= gameState.gridSize) {
      setContextMenu(null);
      setSelectedExistingMenu(null);
      return;
    }

    if (mode === 'BUILD') {
      if (buildTool === 'room') {
        setRoomDragStart({ x: gx, y: gy });
      } else if (buildTool === 'floor') {
        setIsPaintingFloor(true);
        onPaintFloorCell(gx, gy);
      }
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (isPanningRef.current) {
      const dx = e.clientX - panStartRef.current.x;
      const dy = e.clientY - panStartRef.current.y;
      if (Math.hypot(dx, dy) > 4) {
        dragMovedRef.current = true;
      }
      setPan({ x: panStartRef.current.origX + dx, y: panStartRef.current.origY + dy });
      return;
    }

    const { gx, gy, fx, fy } = screenToGrid(e.clientX, e.clientY);
    if (gx >= 0 && gy >= 0 && gx < gameState.gridSize && gy < gameState.gridSize) {
      setHoverCell({ x: gx, y: gy });
      if (isPaintingFloor && mode === 'BUILD' && buildTool === 'floor') {
        onPaintFloorCell(gx, gy);
      }
    } else {
      setHoverCell(null);
    }

    if (mode === 'BUILD') {
      setHoverEdge(findNearestEdge(fx, fy));
    } else {
      setHoverEdge(null);
    }
  };

  const handleMouseUp = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (isPanningRef.current) {
      isPanningRef.current = false;
      return;
    }
    setIsPaintingFloor(false);

    if (e.button !== 0) return;
    const { gx, gy, fx, fy } = screenToGrid(e.clientX, e.clientY);

    if (mode === 'BUILD') {
      if (buildTool === 'room' && roomDragStart) {
        const clampedX = Math.max(0, Math.min(gameState.gridSize - 1, gx));
        const clampedY = Math.max(0, Math.min(gameState.gridSize - 1, gy));
        onBuildRoom(roomDragStart.x, roomDragStart.y, clampedX, clampedY);
        setRoomDragStart(null);
        return;
      }
      if (buildTool === 'floor') return;

      const edge = findNearestEdge(fx, fy);
      if (buildTool === 'demolish') {
        onDemolishAt(gx, gy, edge ?? undefined);
        return;
      }
      if (edge) {
        onModifyWallEdge(edge.x, edge.y, edge.dir);
      }
      return;
    }

    if (gx < 0 || gy < 0 || gx >= gameState.gridSize || gy >= gameState.gridSize) return;

    if (mode === 'BUY') {
      if (movingFurnitureId) {
        onMoveFurniture(movingFurnitureId, gx, gy);
        setMovingFurnitureId(null);
        return;
      }
      if (selectedBuyItemId) {
        onPlaceFurniture(gx, gy);
        return;
      }
      // Select existing furniture at clicked cell
      const hit = [...gameState.furniture]
        .reverse()
        .find((f) =>
          getFurnitureFootprint(f.typeId, f.x, f.y, f.rotation).some((c) => c.x === gx && c.y === gy)
        );
      if (hit) {
        const canvas = canvasRef.current;
        const rect = canvas?.getBoundingClientRect();
        const pt = toScreen(hit.x, hit.y, rect?.width ?? 1000, rect?.height ?? 700);
        setSelectedExistingMenu({
          furnitureId: hit.id,
          screenX: Math.min((rect?.width ?? 900) - 240, Math.max(20, pt.x - 100)),
          screenY: Math.max(80, pt.y - 110),
        });
      } else {
        setSelectedExistingMenu(null);
      }
      return;
    }

    // LIVE MODE click
    setContextMenu(null);

    // 1. Check Sim click (near sim position)
    const clickedSim = gameState.sims.find(
      (s) => !s.career.isAtWork && Math.hypot(s.x - (fx - 0.4), s.y - (fy - 0.4)) < 0.85
    );
    if (clickedSim) {
      if (clickedSim.id === gameState.activeSimId) {
        onSelectActiveSim(clickedSim.id);
        return;
      }
      const rect = canvasRef.current?.getBoundingClientRect();
      setContextMenu({
        screenX: Math.min((rect?.width ?? 900) - 230, Math.max(16, e.clientX - (rect?.left ?? 0))),
        screenY: Math.max(70, e.clientY - (rect?.top ?? 0) - 20),
        title: clickedSim.name,
        subtitle: 'Взаимодействие',
        targetSimId: clickedSim.id,
        options: [
          { id: 'chat_sim', label: `Поболтать с ${clickedSim.name}`, emoji: '💬' },
          { id: 'switch_sim', label: `Переключиться на ${clickedSim.name}`, emoji: '👤' },
        ],
      });
      return;
    }

    // 2. Check Furniture click (prioritize non-rug)
    const clickedFurn =
      [...gameState.furniture]
        .reverse()
        .find(
          (f) =>
            f.typeId !== 'rug' &&
            getFurnitureFootprint(f.typeId, f.x, f.y, f.rotation).some((c) => c.x === gx && c.y === gy)
        ) ??
      gameState.furniture.find((f) =>
        getFurnitureFootprint(f.typeId, f.x, f.y, f.rotation).some((c) => c.x === gx && c.y === gy)
      );

    if (clickedFurn) {
      const cat = FURNITURE_BY_ID[clickedFurn.typeId];
      if (cat && cat.interactions.length > 0) {
        const rect = canvasRef.current?.getBoundingClientRect();
        setContextMenu({
          screenX: Math.min((rect?.width ?? 900) - 240, Math.max(16, e.clientX - (rect?.left ?? 0))),
          screenY: Math.max(70, e.clientY - (rect?.top ?? 0) - 20),
          title: cat.name,
          subtitle: cat.description,
          furnitureId: clickedFurn.id,
          options: cat.interactions.map((inter) => ({
            id: inter.id,
            label: inter.label,
            emoji: inter.emoji,
          })),
        });
        return;
      }
    }

    // 3. Otherwise walk to cell
    onFloorClickLive(gx, gy);
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    const delta = e.deltaY > 0 ? -0.1 : 0.1;
    const next = Math.max(0.65, Math.min(1.75, +(zoom + delta).toFixed(2)));
    onZoomChange(next);
  };

  const selectedObj = selectedExistingMenu
    ? gameState.furniture.find((f) => f.id === selectedExistingMenu.furnitureId)
    : undefined;
  const selectedObjCat = selectedObj ? FURNITURE_BY_ID[selectedObj.typeId] : undefined;

  return (
    <div className="relative w-full h-full overflow-hidden">
      <canvas
        ref={canvasRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onWheel={handleWheel}
        onContextMenu={(e) => e.preventDefault()}
        className={`w-full h-full block ${
          mode === 'LIVE' ? 'cursor-pointer' : 'cursor-crosshair'
        }`}
      />

      {/* Helpful subtle camera tip in top-right below topbar */}
      <div className="pointer-events-none absolute top-3 right-4 text-xs text-stone-600 bg-white/80 backdrop-blur-sm px-2.5 py-1 rounded-md border border-stone-200/80 shadow-xs">
        ПКМ + перетаскивание — обзор · Колёсико — зум
      </div>

      {/* Live Mode Context Menu */}
      {contextMenu && mode === 'LIVE' && (
        <div
          style={{ left: contextMenu.screenX, top: contextMenu.screenY }}
          className="absolute z-30 w-60 bg-white rounded-xl shadow-xl border border-stone-200 p-2 animate-in fade-in duration-150"
        >
          <div className="px-2.5 py-1.5 border-b border-stone-100 mb-1">
            <div className="text-sm font-semibold text-stone-900">{contextMenu.title}</div>
            {contextMenu.subtitle && (
              <div className="text-xs text-stone-500 line-clamp-1">{contextMenu.subtitle}</div>
            )}
          </div>
          <div className="flex flex-col gap-0.5">
            {contextMenu.options.map((opt) => (
              <button
                key={opt.id}
                onClick={() => {
                  if (contextMenu.furnitureId) {
                    onSelectFurnitureInteraction(contextMenu.furnitureId, opt.id);
                  } else if (contextMenu.targetSimId) {
                    if (opt.id === 'switch_sim') {
                      onSelectActiveSim(contextMenu.targetSimId);
                    } else {
                      onSelectSimInteraction(contextMenu.targetSimId);
                    }
                  }
                  setContextMenu(null);
                }}
                className="w-full text-left px-2.5 py-2 text-xs font-medium text-stone-800 hover:bg-emerald-50 hover:text-emerald-800 rounded-lg transition-colors flex items-center gap-2"
              >
                <span>{opt.emoji}</span>
                <span className="truncate">{opt.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Buy Mode Existing Object Inspector (Move / Recolor / Sell) */}
      {selectedExistingMenu && selectedObj && selectedObjCat && mode === 'BUY' && (
        <div
          style={{ left: selectedExistingMenu.screenX, top: selectedExistingMenu.screenY }}
          className="absolute z-30 w-60 bg-white rounded-xl shadow-xl border border-stone-200 p-3"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-semibold text-stone-900 truncate">
              {selectedObjCat.name}
            </span>
            <button
              onClick={() => setSelectedExistingMenu(null)}
              className="text-xs text-stone-400 hover:text-stone-700 px-1.5"
            >
              ✕
            </button>
          </div>
          <div className="text-xs text-stone-500 mb-2">Цвет предмета</div>
          <div className="flex items-center gap-1.5 mb-3 flex-wrap">
            {selectedObjCat.colors.map((col) => (
              <button
                key={col}
                onClick={() => onRecolorFurniture(selectedObj.id, col)}
                style={{ backgroundColor: col }}
                className={`w-5 h-5 rounded-full border transition-transform ${
                  selectedObj.color === col
                    ? 'border-stone-900 scale-110 ring-2 ring-blue-500/40'
                    : 'border-stone-300 hover:scale-105'
                }`}
                title="Выбрать цвет"
              />
            ))}
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setMovingFurnitureId(selectedObj.id);
                setSelectedExistingMenu(null);
              }}
              className="flex-1 px-2.5 py-1.5 text-xs font-medium bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap"
            >
              Переместить
            </button>
            <button
              onClick={() => {
                onSellFurniture(selectedObj.id);
                setSelectedExistingMenu(null);
              }}
              className="flex-1 px-2.5 py-1.5 text-xs font-medium bg-stone-100 text-red-700 rounded-lg hover:bg-red-50 transition-colors whitespace-nowrap"
            >
              Продать (+§{Math.round(selectedObjCat.price * 0.7)})
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
