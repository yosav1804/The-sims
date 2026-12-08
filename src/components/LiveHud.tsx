import React, { useState } from 'react';
import { CAREERS } from '../data/careers';
import { NEED_META, SKILL_META, TRAIT_META } from '../data/catalog';
import { getMoodInfo } from '../engine/grid';
import { NeedKey, Sim, SkillKey } from '../types/game';
import { SimAvatarPreview } from './SimAvatarPreview';

interface LiveHudProps {
  sims: Sim[];
  activeSimId: string;
  autonomy: boolean;
  onSelectSim: (id: string) => void;
  onCenterSim: (sim: Sim) => void;
  onToggleAutonomy: () => void;
  onCancelCurrentAction: (simId: string) => void;
  onQuickFixNeed: (simId: string, need: NeedKey) => void;
  onOpenStudio: () => void;
  onOpenCareer: () => void;
}

export const LiveHud: React.FC<LiveHudProps> = ({
  sims,
  activeSimId,
  autonomy,
  onSelectSim,
  onCenterSim,
  onToggleAutonomy,
  onCancelCurrentAction,
  onQuickFixNeed,
  onOpenStudio,
  onOpenCareer,
}) => {
  const [panelTab, setPanelTab] = useState<'needs' | 'skills'>('needs');
  const activeSim = sims.find((s) => s.id === activeSimId) ?? sims[0];
  if (!activeSim) return null;

  const mood = getMoodInfo(activeSim);
  const careerDef = CAREERS[activeSim.career.id];
  const careerLvl = careerDef.levels[activeSim.career.level - 1] ?? careerDef.levels[0];

  const getBarColor = (val: number) => {
    if (val >= 65) return 'bg-emerald-500';
    if (val >= 35) return 'bg-amber-500';
    return 'bg-red-500';
  };

  const getStateWord = (val: number) => {
    if (val >= 70) return 'Отлично';
    if (val >= 40) return 'Норма';
    if (val >= 20) return 'Низко';
    return 'Критично';
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 p-3 sm:p-4 flex flex-col lg:flex-row lg:items-end justify-between gap-3">
      {/* Left: Household Sims & Action Queue */}
      <div className="pointer-events-auto flex flex-col gap-2 max-w-full lg:max-w-md">
        {/* Active action bar */}
        {(activeSim.action !== 'idle' || activeSim.queue.length > 0) && (
          <div className="bg-white/95 backdrop-blur-md border border-stone-200 rounded-xl px-3 py-2 shadow-md flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-bold text-stone-900 truncate">
                {activeSim.thoughtEmoji ? `${activeSim.thoughtEmoji} ` : ''}
                {activeSim.actionLabel}
              </div>
              {activeSim.queue.length > 0 && (
                <div className="text-[11px] text-stone-500 truncate">
                  Далее: {activeSim.queue.map((q) => q.label).join(' → ')}
                </div>
              )}
            </div>
            {!activeSim.career.isAtWork && (
              <button
                onClick={() => onCancelCurrentAction(activeSim.id)}
                className="px-2 py-1 text-xs font-medium text-stone-500 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors shrink-0"
                title="Отменить действие"
              >
                Отмена
              </button>
            )}
          </div>
        )}

        {/* Household switcher */}
        <div className="flex items-center gap-2 overflow-x-auto pb-0.5 custom-scroll">
          {sims.map((s) => {
            const isActive = s.id === activeSim.id;
            const sMood = getMoodInfo(s);
            return (
              <div
                key={s.id}
                onClick={() => onSelectSim(s.id)}
                onDoubleClick={() => onCenterSim(s)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') onSelectSim(s.id);
                }}
                className={`flex items-center gap-2.5 p-2 pr-3 rounded-xl border cursor-pointer transition-all shrink-0 bg-white/95 backdrop-blur-md ${
                  isActive
                    ? 'border-emerald-500 ring-2 ring-emerald-500/20 shadow-md'
                    : 'border-stone-200 hover:border-stone-300 shadow-xs'
                }`}
              >
                <div className="w-10 h-10 rounded-lg bg-[#E6EFE2] overflow-hidden shrink-0 border border-stone-200">
                  <SimAvatarPreview appearance={s.appearance} mode="portrait" className="w-full h-full" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold text-stone-900 whitespace-nowrap">{s.name}</span>
                    {isActive && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onCenterSim(s);
                        }}
                        className="text-[11px] text-emerald-700 hover:underline whitespace-nowrap"
                        title="Найти на участке"
                      >
                        Найти
                      </button>
                    )}
                  </div>
                  <div className="text-[11px] text-stone-500 whitespace-nowrap">
                    {s.career.isAtWork ? 'На работе' : sMood.label} · {sMood.score}%
                  </div>
                </div>
              </div>
            );
          })}

          <button
            onClick={onOpenStudio}
            className="h-14 px-3 rounded-xl border border-dashed border-stone-300 bg-white/85 hover:bg-white text-xs font-semibold text-stone-700 transition-colors shrink-0 whitespace-nowrap"
          >
            + Стиль / Семья
          </button>
        </div>
      </div>

      {/* Right: Needs & Skills Dashboard */}
      <div className="pointer-events-auto bg-white/95 backdrop-blur-md border border-stone-200 rounded-2xl shadow-lg p-3.5 w-full lg:w-[460px]">
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-sm font-bold text-stone-900 truncate">{activeSim.name}</span>
            <span className="text-xs text-stone-400">·</span>
            <button
              onClick={onOpenCareer}
              className="text-xs font-medium text-blue-700 hover:underline truncate"
            >
              {careerLvl.title}
            </button>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={onToggleAutonomy}
              className={`px-2 py-1 text-[11px] font-semibold rounded-md border transition-colors whitespace-nowrap ${
                autonomy
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : 'bg-stone-100 text-stone-600 border-stone-200'
              }`}
              title="Разрешить персонажам самим удовлетворять базовые нужды"
            >
              Свобода воли: {autonomy ? 'Вкл' : 'Выкл'}
            </button>
            <div className="flex bg-stone-100 p-0.5 rounded-lg">
              <button
                onClick={() => setPanelTab('needs')}
                className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap ${
                  panelTab === 'needs' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-600'
                }`}
              >
                Потребности
              </button>
              <button
                onClick={() => setPanelTab('skills')}
                className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap ${
                  panelTab === 'skills' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-600'
                }`}
              >
                Навыки
              </button>
            </div>
          </div>
        </div>

        {panelTab === 'needs' ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-3.5 gap-y-2.5">
            {(Object.keys(NEED_META) as NeedKey[]).map((key) => {
              const val = Math.round(activeSim.needs[key]);
              const meta = NEED_META[key];
              const isLow = val < 50 && !activeSim.career.isAtWork;
              return (
                <div key={key} className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-stone-700 truncate">
                      {meta.label}
                    </span>
                    <span className="font-mono-nums text-stone-500">
                      {val}% · {getStateWord(val)}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div className="flex-1 h-2 bg-stone-100 rounded-full overflow-hidden">
                      <div
                        style={{ width: `${val}%` }}
                        className={`h-full transition-all duration-300 ${getBarColor(val)}`}
                      />
                    </div>
                    {isLow && (
                      <button
                        onClick={() => onQuickFixNeed(activeSim.id, key)}
                        className="px-1.5 py-0.5 text-[10px] font-bold bg-amber-100 hover:bg-amber-200 text-amber-900 rounded transition-colors shrink-0"
                        title={`Автоматически восполнить: ${meta.label}`}
                      >
                        +
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="space-y-2.5">
            <div className="grid grid-cols-2 gap-x-4 gap-y-2">
              {(Object.keys(SKILL_META) as SkillKey[]).map((sk) => {
                const lvl = activeSim.skills[sk];
                const floorLvl = Math.floor(lvl);
                const frac = Math.round((lvl - floorLvl) * 100);
                return (
                  <div key={sk} className="space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span className="font-semibold text-stone-700">{SKILL_META[sk].label}</span>
                      <span className="font-mono-nums text-stone-600">Ур. {floorLvl} / 10</span>
                    </div>
                    <div className="w-full h-2 bg-stone-100 rounded-full overflow-hidden">
                      <div
                        style={{ width: `${floorLvl >= 10 ? 100 : frac}%` }}
                        className="h-full bg-blue-600 transition-all"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="text-[11px] text-stone-500 pt-1 border-t border-stone-100 flex items-center justify-between">
              <span>
                Черты: {activeSim.traits.map((t) => TRAIT_META[t].label).join(' · ')}
              </span>
              <span className="font-mono-nums">Настроение: {mood.label}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
