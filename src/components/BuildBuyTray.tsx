import React, { useState } from 'react';
import {
  FLOOR_CATALOG,
  FURNITURE_BY_ID,
  FURNITURE_CATALOG,
  FURNITURE_CATEGORIES,
  WALL_CATALOG,
} from '../data/catalog';
import { BuildTool, FloorType, FurnitureCategory, GameMode, WallStyle } from '../types/game';

interface BuildBuyTrayProps {
  mode: GameMode;
  funds: number;
  buildTool: BuildTool;
  onSelectBuildTool: (t: BuildTool) => void;
  selectedFloor: FloorType;
  onSelectFloor: (f: FloorType) => void;
  selectedWallStyle: WallStyle;
  onSelectWallStyle: (w: WallStyle) => void;
  selectedBuyItemId: string | null;
  onSelectBuyItem: (id: string | null, defaultColor?: string) => void;
  selectedBuyColor: string;
  onSelectBuyColor: (c: string) => void;
  buyRotation: 0 | 1 | 2 | 3;
  onRotateBuy: () => void;
}

const BUILD_TOOLS: { id: BuildTool; label: string; hint: string }[] = [
  { id: 'room', label: 'Комната', hint: 'Зажмите и протяните на сетке' },
  { id: 'wall', label: 'Стена', hint: 'Нажмите на границу клетки' },
  { id: 'door', label: 'Дверь', hint: 'Установить на существующую стену' },
  { id: 'window', label: 'Окно', hint: 'Вставить в стену' },
  { id: 'wall_paint', label: 'Обои', hint: 'Перекрасить стену (§15)' },
  { id: 'floor', label: 'Пол', hint: 'Нажмите или проведите по полу' },
  { id: 'demolish', label: 'Снос', hint: 'Удалить стену, пол или мебель' },
];

export const BuildBuyTray: React.FC<BuildBuyTrayProps> = ({
  mode,
  funds,
  buildTool,
  onSelectBuildTool,
  selectedFloor,
  onSelectFloor,
  selectedWallStyle,
  onSelectWallStyle,
  selectedBuyItemId,
  onSelectBuyItem,
  selectedBuyColor,
  onSelectBuyColor,
  buyRotation,
  onRotateBuy,
}) => {
  const [buyCategory, setBuyCategory] = useState<FurnitureCategory>('seating');

  if (mode === 'LIVE') return null;

  if (mode === 'BUILD') {
    const activeToolMeta = BUILD_TOOLS.find((t) => t.id === buildTool);
    return (
      <div className="bg-white/95 backdrop-blur-md border-t border-stone-200 shadow-lg px-4 py-3 z-20">
        <div className="max-w-7xl mx-auto flex flex-col gap-3">
          {/* Tools row */}
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-1.5 flex-wrap">
              {BUILD_TOOLS.map((t) => (
                <button
                  key={t.id}
                  onClick={() => onSelectBuildTool(t.id)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                    buildTool === t.id
                      ? t.id === 'demolish'
                        ? 'bg-red-600 text-white border-red-600'
                        : 'bg-blue-600 text-white border-blue-600'
                      : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            {activeToolMeta && (
              <div className="text-xs text-stone-500">{activeToolMeta.hint}</div>
            )}
          </div>

          {/* Material pickers */}
          <div className="flex items-center gap-6 overflow-x-auto pb-1 custom-scroll">
            {(buildTool === 'room' || buildTool === 'floor') && (
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-xs font-semibold text-stone-500 mr-1">Пол:</span>
                {FLOOR_CATALOG.map((fl) => (
                  <button
                    key={fl.id}
                    onClick={() => onSelectFloor(fl.id)}
                    className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs transition-colors whitespace-nowrap ${
                      selectedFloor === fl.id
                        ? 'border-blue-600 bg-blue-50 text-blue-900 font-semibold'
                        : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
                    }`}
                  >
                    <span
                      style={{ backgroundColor: fl.baseColor }}
                      className="w-4 h-4 rounded-sm border border-black/15 shrink-0"
                    />
                    <span>{fl.name}</span>
                    <span className="font-mono-nums text-stone-400">§{fl.price}</span>
                  </button>
                ))}
              </div>
            )}

            {(buildTool === 'room' || buildTool === 'wall' || buildTool === 'wall_paint') && (
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-xs font-semibold text-stone-500 mr-1">Стены:</span>
                {WALL_CATALOG.map((wl) => (
                  <button
                    key={wl.id}
                    onClick={() => onSelectWallStyle(wl.id)}
                    className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs transition-colors whitespace-nowrap ${
                      selectedWallStyle === wl.id
                        ? 'border-blue-600 bg-blue-50 text-blue-900 font-semibold'
                        : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
                    }`}
                  >
                    <span
                      style={{ backgroundColor: wl.lightColor }}
                      className="w-4 h-4 rounded-sm border border-black/15 shrink-0"
                    />
                    <span>{wl.name}</span>
                    <span className="font-mono-nums text-stone-400">§{wl.price}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // BUY MODE
  const items = FURNITURE_CATALOG.filter((it) => it.category === buyCategory);
  const selectedItem = selectedBuyItemId ? FURNITURE_BY_ID[selectedBuyItemId] : null;
  const rotLabels = ['ЮВ (0°)', 'ЮЗ (90°)', 'СЗ (180°)', 'СВ (270°)'];

  return (
    <div className="bg-white/95 backdrop-blur-md border-t border-stone-200 shadow-lg px-4 py-3 z-20">
      <div className="max-w-7xl mx-auto flex flex-col gap-2.5">
        {/* Top Row: Categories + Hand/Move Tool + Rotate + Color Swatches */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-1 bg-stone-100 p-1 rounded-lg overflow-x-auto">
            <button
              onClick={() => onSelectBuyItem(null)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                selectedBuyItemId === null
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              Перемещение / Продажа
            </button>
            {FURNITURE_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                onClick={() => {
                  setBuyCategory(cat.id);
                  const first = FURNITURE_CATALOG.find((i) => i.category === cat.id);
                  if (first && selectedBuyItemId === null) {
                    onSelectBuyItem(first.typeId, first.defaultColor);
                  }
                }}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  buyCategory === cat.id && selectedBuyItemId !== null
                    ? 'bg-white text-stone-900 shadow-xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {selectedItem && (
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-stone-500">Цвет:</span>
                {selectedItem.colors.map((c) => (
                  <button
                    key={c}
                    onClick={() => onSelectBuyColor(c)}
                    style={{ backgroundColor: c }}
                    className={`w-5 h-5 rounded-full border transition-transform ${
                      selectedBuyColor === c
                        ? 'border-stone-900 scale-110 ring-2 ring-blue-500/40'
                        : 'border-stone-300'
                    }`}
                  />
                ))}
              </div>
              <button
                onClick={onRotateBuy}
                className="px-3 py-1.5 text-xs font-semibold bg-stone-100 hover:bg-stone-200 text-stone-800 rounded-lg transition-colors whitespace-nowrap"
              >
                Повернуть (R) · {rotLabels[buyRotation]}
              </button>
            </div>
          )}
        </div>

        {/* Item cards strip */}
        <div className="flex items-stretch gap-2.5 overflow-x-auto pb-1 custom-scroll">
          {items.map((item) => {
            const isSelected = selectedBuyItemId === item.typeId;
            const canAfford = funds >= item.price;
            return (
              <button
                key={item.typeId}
                onClick={() => onSelectBuyItem(item.typeId, item.defaultColor)}
                className={`w-44 shrink-0 text-left p-2.5 rounded-xl border transition-all flex flex-col justify-between ${
                  isSelected
                    ? 'border-blue-600 bg-blue-50/70 ring-1 ring-blue-500/30'
                    : 'border-stone-200 bg-white hover:border-stone-300'
                } ${!canAfford ? 'opacity-60' : ''}`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-stone-900 truncate">{item.name}</span>
                    <span
                      style={{ backgroundColor: isSelected ? selectedBuyColor : item.defaultColor }}
                      className="w-3.5 h-3.5 rounded-full border border-black/15 shrink-0"
                    />
                  </div>
                  <p className="text-[11px] text-stone-500 line-clamp-2 mt-1 leading-snug">
                    {item.description}
                  </p>
                </div>
                <div className="flex items-center justify-between mt-2 pt-1.5 border-t border-stone-100 text-[11px]">
                  <span className="text-stone-400">
                    {item.width}×{item.height} кл.
                  </span>
                  <span
                    className={`font-mono-nums font-bold ${
                      canAfford ? 'text-emerald-700' : 'text-red-600'
                    }`}
                  >
                    §{item.price}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
