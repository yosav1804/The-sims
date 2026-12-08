import React from 'react';
import { CAREER_LIST, CAREERS } from '../data/careers';
import { SKILL_META } from '../data/catalog';
import { CareerId, Sim } from '../types/game';

interface CareerModalProps {
  sim: Sim;
  currentHour: number;
  onClose: () => void;
  onSelectCareer: (careerId: CareerId) => void;
  onSendToWorkNow: () => void;
}

export const CareerModal: React.FC<CareerModalProps> = ({
  sim,
  currentHour,
  onClose,
  onSelectCareer,
  onSendToWorkNow,
}) => {
  const currentCareer = CAREERS[sim.career.id];
  const currentLevelInfo = currentCareer.levels[sim.career.level - 1] ?? currentCareer.levels[0];
  const nextLevelInfo = currentCareer.levels[sim.career.level];

  const canGoNow =
    sim.career.id !== 'unemployed' &&
    !sim.career.isAtWork &&
    currentHour >= currentCareer.startHour - 1 &&
    currentHour < currentCareer.endHour;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/45 backdrop-blur-xs p-4">
      <div className="bg-[#FAF8F5] border border-stone-200 rounded-2xl shadow-2xl w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 bg-white border-b border-stone-200">
          <div>
            <h2 className="text-lg font-bold text-stone-900">Карьера и вакансии · {sim.name}</h2>
            <p className="text-xs text-stone-500 mt-0.5">
              Текущая должность: {currentLevelInfo.title} ({currentCareer.name})
            </p>
          </div>
          <button
            onClick={onClose}
            className="px-3 py-1.5 text-xs font-medium text-stone-500 hover:text-stone-900 rounded-lg hover:bg-stone-100 transition-colors"
          >
            Закрыть
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6 custom-scroll">
          {/* Current Status Summary */}
          {sim.career.id !== 'unemployed' && (
            <div className="bg-white border border-stone-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1.5 flex-1">
                <div className="flex items-center gap-2 text-sm font-bold text-stone-900">
                  <span>{currentLevelInfo.title}</span>
                  <span className="text-stone-400">·</span>
                  <span className="font-mono-nums text-emerald-700">§{currentLevelInfo.dailyPay}/день</span>
                </div>
                <div className="text-xs text-stone-600">
                  График: {String(currentCareer.startHour).padStart(2, '0')}:00–
                  {String(currentCareer.endHour).padStart(2, '0')}:00 · Профильный навык:{' '}
                  {SKILL_META[currentCareer.primarySkill].label} (ур.{' '}
                  {Math.floor(sim.skills[currentCareer.primarySkill])})
                </div>
                <div className="pt-1">
                  <div className="flex justify-between text-[11px] text-stone-500 mb-1">
                    <span>Эффективность работы</span>
                    <span className="font-mono-nums">{Math.round(sim.career.performance)}%</span>
                  </div>
                  <div className="w-full h-2 bg-stone-100 rounded-full overflow-hidden">
                    <div
                      style={{ width: `${Math.min(100, sim.career.performance)}%` }}
                      className="h-full bg-emerald-500 transition-all"
                    />
                  </div>
                  {nextLevelInfo && (
                    <div className="text-[11px] text-stone-500 mt-1">
                      Для повышения до «{nextLevelInfo.title}»: эффективность 85% и{' '}
                      {SKILL_META[currentCareer.primarySkill].label} {nextLevelInfo.requiredSkillLevel} ур.
                    </div>
                  )}
                </div>
              </div>

              <div className="flex sm:flex-col gap-2 shrink-0">
                {sim.career.isAtWork ? (
                  <div className="px-3 py-2 text-xs font-semibold bg-emerald-50 text-emerald-800 rounded-lg text-center">
                    Сейчас на смене
                  </div>
                ) : (
                  <button
                    disabled={!canGoNow}
                    onClick={() => {
                      onSendToWorkNow();
                      onClose();
                    }}
                    className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                      canGoNow
                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        : 'bg-stone-100 text-stone-400 cursor-not-allowed'
                    }`}
                  >
                    {canGoNow ? 'Пойти на работу' : `Смена в ${String(currentCareer.startHour).padStart(2, '0')}:00`}
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Available Careers */}
          <div>
            <div className="text-xs font-semibold text-stone-500 mb-3">Биржа труда</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {CAREER_LIST.map((career) => {
                const isCurrent = sim.career.id === career.id;
                const entry = career.levels[0];
                const top = career.levels[career.levels.length - 1];
                return (
                  <div
                    key={career.id}
                    className={`p-4 rounded-xl border bg-white flex flex-col justify-between gap-3 ${
                      isCurrent ? 'border-emerald-500 ring-1 ring-emerald-500/30' : 'border-stone-200'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="text-sm font-bold text-stone-900">{career.name}</div>
                        {career.id !== 'unemployed' && (
                          <div className="text-xs font-mono-nums font-semibold text-emerald-700 whitespace-nowrap">
                            §{entry.dailyPay}–{top.dailyPay}
                          </div>
                        )}
                      </div>
                      <p className="text-xs text-stone-600 mt-1">{career.description}</p>
                      {career.id !== 'unemployed' && (
                        <div className="text-[11px] text-stone-500 mt-2">
                          {String(career.startHour).padStart(2, '0')}:00–
                          {String(career.endHour).padStart(2, '0')}:00 · Навык:{' '}
                          {SKILL_META[career.primarySkill].label}
                        </div>
                      )}
                    </div>

                    <button
                      disabled={isCurrent}
                      onClick={() => onSelectCareer(career.id)}
                      className={`w-full py-2 text-xs font-semibold rounded-lg transition-colors ${
                        isCurrent
                          ? 'bg-emerald-50 text-emerald-800 cursor-default'
                          : 'bg-stone-900 hover:bg-stone-800 text-white'
                      }`}
                    >
                      {isCurrent
                        ? 'Текущая работа'
                        : career.id === 'unemployed'
                          ? 'Уволиться'
                          : 'Устроиться'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
