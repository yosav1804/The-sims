import React, { useState } from 'react';
import {
  BOTTOM_COLORS,
  BOTTOM_STYLES,
  EYE_COLORS,
  GLASSES_STYLES,
  HAIR_COLORS,
  HAIR_STYLES,
  HAT_STYLES,
  OUTFIT_PRESETS,
  SHOE_COLORS,
  SHOE_STYLES,
  SKIN_TONES,
  TOP_COLORS,
  TOP_STYLES,
  TRAIT_META,
} from '../data/catalog';
import { Sim, SimAppearance, SimTrait } from '../types/game';
import { SimAvatarPreview } from './SimAvatarPreview';

interface CharacterStudioModalProps {
  sim: Sim;
  canAddMoreSims: boolean;
  onClose: () => void;
  onSaveSim: (updated: {
    id: string;
    name: string;
    ageGroup: 'Молодой' | 'Взрослый';
    traits: SimTrait[];
    appearance: SimAppearance;
  }) => void;
  onCreateNewSim: (newSimData: {
    name: string;
    ageGroup: 'Молодой' | 'Взрослый';
    traits: SimTrait[];
    appearance: SimAppearance;
  }) => void;
}

type StudioTab = 'profile' | 'appearance' | 'clothing';

const RANDOM_NAMES = ['София', 'Артём', 'Милана', 'Кирилл', 'Ева', 'Даниил', 'Полина', 'Лев'];

function randomPick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export const CharacterStudioModal: React.FC<CharacterStudioModalProps> = ({
  sim,
  canAddMoreSims,
  onClose,
  onSaveSim,
  onCreateNewSim,
}) => {
  const [isNewMode, setIsNewMode] = useState(false);
  const [tab, setTab] = useState<StudioTab>('clothing');

  const [name, setName] = useState(sim.name);
  const [ageGroup, setAgeGroup] = useState<'Молодой' | 'Взрослый'>(sim.ageGroup);
  const [traits, setTraits] = useState<SimTrait[]>(sim.traits);
  const [appearance, setAppearance] = useState<SimAppearance>({ ...sim.appearance });

  const switchToNewSim = () => {
    setIsNewMode(true);
    setName(randomPick(RANDOM_NAMES));
    setAgeGroup('Молодой');
    setTraits(['creative', 'social']);
    randomizeAppearance();
  };

  const randomizeAppearance = () => {
    setAppearance({
      skinTone: randomPick(SKIN_TONES),
      hairStyle: randomPick(HAIR_STYLES).id,
      hairColor: randomPick(HAIR_COLORS),
      eyeColor: randomPick(EYE_COLORS),
      glasses: Math.random() < 0.25 ? randomPick(GLASSES_STYLES).id : 'none',
      hat: Math.random() < 0.2 ? randomPick(HAT_STYLES).id : 'none',
      topStyle: randomPick(TOP_STYLES).id,
      topColor: randomPick(TOP_COLORS),
      bottomStyle: randomPick(BOTTOM_STYLES).id,
      bottomColor: randomPick(BOTTOM_COLORS),
      shoeStyle: randomPick(SHOE_STYLES).id,
      shoeColor: randomPick(SHOE_COLORS),
    });
  };

  const toggleTrait = (t: SimTrait) => {
    if (traits.includes(t)) {
      if (traits.length > 1) {
        setTraits(traits.filter((x) => x !== t));
      }
    } else if (traits.length < 2) {
      setTraits([...traits, t]);
    } else {
      setTraits([traits[1], t]);
    }
  };

  const handleSave = () => {
    const cleanName = name.trim() || 'Персонаж';
    if (isNewMode) {
      onCreateNewSim({ name: cleanName, ageGroup, traits, appearance });
    } else {
      onSaveSim({ id: sim.id, name: cleanName, ageGroup, traits, appearance });
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/45 backdrop-blur-xs p-4">
      <div className="bg-[#FAF8F5] border border-stone-200 rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-white border-b border-stone-200">
          <div className="flex items-center gap-4">
            <h2 className="text-lg font-bold text-stone-900">
              {isNewMode ? 'Новый персонаж семьи' : `Студия стиля · ${sim.name}`}
            </h2>
            {!isNewMode && canAddMoreSims && (
              <button
                onClick={switchToNewSim}
                className="px-3 py-1.5 text-xs font-medium bg-emerald-50 text-emerald-700 hover:bg-emerald-100 rounded-lg transition-colors whitespace-nowrap"
              >
                + Создать нового жителя
              </button>
            )}
          </div>
          <button
            onClick={onClose}
            className="px-3 py-1.5 text-xs font-medium text-stone-500 hover:text-stone-900 rounded-lg hover:bg-stone-100 transition-colors"
          >
            Закрыть
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 grid grid-cols-1 md:grid-cols-12 overflow-hidden">
          {/* Left Preview Stage */}
          <div className="md:col-span-4 bg-gradient-to-b from-[#E8EFE4] to-[#DCE6D5] flex flex-col items-center justify-between p-6 border-b md:border-b-0 md:border-r border-stone-200">
            <div className="text-center">
              <div className="text-base font-bold text-stone-900">{name || 'Персонаж'}</div>
              <div className="text-xs text-stone-600 mt-0.5">
                {ageGroup} · {traits.map((t) => TRAIT_META[t].label).join(' · ')}
              </div>
            </div>

            <div className="w-44 h-64 flex items-center justify-center my-2">
              <SimAvatarPreview appearance={appearance} mode="full" className="w-full h-full drop-shadow-md" />
            </div>

            <button
              onClick={randomizeAppearance}
              className="w-full px-4 py-2 text-xs font-semibold bg-white/90 hover:bg-white text-stone-800 rounded-lg border border-stone-200 shadow-xs transition-colors"
            >
              Случайный образ
            </button>
          </div>

          {/* Right Controls */}
          <div className="md:col-span-8 flex flex-col overflow-hidden bg-white">
            {/* Tabs */}
            <div className="flex items-center gap-1 p-2 bg-stone-100/80 border-b border-stone-200">
              {(
                [
                  { id: 'clothing', label: 'Одежда и обувь' },
                  { id: 'appearance', label: 'Внешность и причёска' },
                  { id: 'profile', label: 'Имя и характер' },
                ] as { id: StudioTab; label: string }[]
              ).map((t) => (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id)}
                  className={`flex-1 px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                    tab === t.id
                      ? 'bg-white text-stone-900 shadow-xs'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Tab Content */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6 custom-scroll">
              {tab === 'clothing' && (
                <>
                  <div>
                    <div className="text-xs font-semibold text-stone-500 mb-2">Готовые комплекты</div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {OUTFIT_PRESETS.map((preset) => (
                        <button
                          key={preset.name}
                          onClick={() => setAppearance((prev) => ({ ...prev, ...preset.patch }))}
                          className="px-3 py-2 text-xs font-medium bg-stone-50 hover:bg-emerald-50 hover:text-emerald-800 border border-stone-200 rounded-lg transition-colors"
                        >
                          {preset.name}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Top */}
                  <div>
                    <div className="text-xs font-semibold text-stone-500 mb-2">Верхняя одежда</div>
                    <div className="flex flex-wrap gap-1.5 mb-3">
                      {TOP_STYLES.map((s) => (
                        <button
                          key={s.id}
                          onClick={() => setAppearance((p) => ({ ...p, topStyle: s.id }))}
                          className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                            appearance.topStyle === s.id
                              ? 'bg-stone-900 text-white border-stone-900'
                              : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-50'
                          }`}
                        >
                          {s.label}
                        </button>
                      ))}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {TOP_COLORS.map((col) => (
                        <button
                          key={col}
                          onClick={() => setAppearance((p) => ({ ...p, topColor: col }))}
                          style={{ backgroundColor: col }}
                          className={`w-6 h-6 rounded-full border transition-transform ${
                            appearance.topColor === col
                              ? 'border-stone-900 scale-110 ring-2 ring-emerald-500/40'
                              : 'border-stone-300'
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Bottom */}
                  <div>
                    <div className="text-xs font-semibold text-stone-500 mb-2">Низ</div>
                    <div className="flex flex-wrap gap-1.5 mb-3">
                      {BOTTOM_STYLES.map((s) => (
                        <button
                          key={s.id}
                          onClick={() => setAppearance((p) => ({ ...p, bottomStyle: s.id }))}
                          className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                            appearance.bottomStyle === s.id
                              ? 'bg-stone-900 text-white border-stone-900'
                              : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-50'
                          }`}
                        >
                          {s.label}
                        </button>
                      ))}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {BOTTOM_COLORS.map((col) => (
                        <button
                          key={col}
                          onClick={() => setAppearance((p) => ({ ...p, bottomColor: col }))}
                          style={{ backgroundColor: col }}
                          className={`w-6 h-6 rounded-full border transition-transform ${
                            appearance.bottomColor === col
                              ? 'border-stone-900 scale-110 ring-2 ring-emerald-500/40'
                              : 'border-stone-300'
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Shoes */}
                  <div>
                    <div className="text-xs font-semibold text-stone-500 mb-2">Обувь</div>
                    <div className="flex flex-wrap gap-1.5 mb-3">
                      {SHOE_STYLES.map((s) => (
                        <button
                          key={s.id}
                          onClick={() => setAppearance((p) => ({ ...p, shoeStyle: s.id }))}
                          className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                            appearance.shoeStyle === s.id
                              ? 'bg-stone-900 text-white border-stone-900'
                              : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-50'
                          }`}
                        >
                          {s.label}
                        </button>
                      ))}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {SHOE_COLORS.map((col) => (
                        <button
                          key={col}
                          onClick={() => setAppearance((p) => ({ ...p, shoeColor: col }))}
                          style={{ backgroundColor: col }}
                          className={`w-6 h-6 rounded-full border transition-transform ${
                            appearance.shoeColor === col
                              ? 'border-stone-900 scale-110 ring-2 ring-emerald-500/40'
                              : 'border-stone-300'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                </>
              )}

              {tab === 'appearance' && (
                <>
                  <div>
                    <div className="text-xs font-semibold text-stone-500 mb-2">Тон кожи</div>
                    <div className="flex flex-wrap gap-2.5">
                      {SKIN_TONES.map((tone) => (
                        <button
                          key={tone}
                          onClick={() => setAppearance((p) => ({ ...p, skinTone: tone }))}
                          style={{ backgroundColor: tone }}
                          className={`w-7 h-7 rounded-full border transition-transform ${
                            appearance.skinTone === tone
                              ? 'border-stone-900 scale-110 ring-2 ring-emerald-500/40'
                              : 'border-stone-300'
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-semibold text-stone-500 mb-2">Причёска и цвет волос</div>
                    <div className="flex flex-wrap gap-1.5 mb-3">
                      {HAIR_STYLES.map((h) => (
                        <button
                          key={h.id}
                          onClick={() => setAppearance((p) => ({ ...p, hairStyle: h.id }))}
                          className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                            appearance.hairStyle === h.id
                              ? 'bg-stone-900 text-white border-stone-900'
                              : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-50'
                          }`}
                        >
                          {h.label}
                        </button>
                      ))}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {HAIR_COLORS.map((col) => (
                        <button
                          key={col}
                          onClick={() => setAppearance((p) => ({ ...p, hairColor: col }))}
                          style={{ backgroundColor: col }}
                          className={`w-6 h-6 rounded-full border transition-transform ${
                            appearance.hairColor === col
                              ? 'border-stone-900 scale-110 ring-2 ring-emerald-500/40'
                              : 'border-stone-300'
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-semibold text-stone-500 mb-2">Цвет глаз</div>
                    <div className="flex flex-wrap gap-2">
                      {EYE_COLORS.map((col) => (
                        <button
                          key={col}
                          onClick={() => setAppearance((p) => ({ ...p, eyeColor: col }))}
                          style={{ backgroundColor: col }}
                          className={`w-6 h-6 rounded-full border transition-transform ${
                            appearance.eyeColor === col
                              ? 'border-stone-900 scale-110 ring-2 ring-emerald-500/40'
                              : 'border-stone-300'
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <div className="text-xs font-semibold text-stone-500 mb-2">Очки</div>
                      <div className="flex flex-wrap gap-1.5">
                        {GLASSES_STYLES.map((g) => (
                          <button
                            key={g.id}
                            onClick={() => setAppearance((p) => ({ ...p, glasses: g.id }))}
                            className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                              appearance.glasses === g.id
                                ? 'bg-stone-900 text-white border-stone-900'
                                : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-50'
                            }`}
                          >
                            {g.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="text-xs font-semibold text-stone-500 mb-2">Головной убор</div>
                      <div className="flex flex-wrap gap-1.5">
                        {HAT_STYLES.map((h) => (
                          <button
                            key={h.id}
                            onClick={() => setAppearance((p) => ({ ...p, hat: h.id }))}
                            className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                              appearance.hat === h.id
                                ? 'bg-stone-900 text-white border-stone-900'
                                : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-50'
                            }`}
                          >
                            {h.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </>
              )}

              {tab === 'profile' && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-stone-500 mb-1.5">
                        Имя персонажа
                      </label>
                      <input
                        type="text"
                        maxLength={18}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-white border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-stone-500 mb-1.5">
                        Возраст
                      </label>
                      <div className="flex gap-2">
                        {(['Молодой', 'Взрослый'] as const).map((ag) => (
                          <button
                            key={ag}
                            onClick={() => setAgeGroup(ag)}
                            className={`flex-1 py-2 text-xs font-medium rounded-lg border transition-colors ${
                              ageGroup === ag
                                ? 'bg-stone-900 text-white border-stone-900'
                                : 'bg-white text-stone-700 border-stone-200'
                            }`}
                          >
                            {ag}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-semibold text-stone-500 mb-2">
                      Черты характера (выберите до 2 — влияют на потребности и работу)
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {(Object.keys(TRAIT_META) as SimTrait[]).map((tKey) => {
                        const active = traits.includes(tKey);
                        const meta = TRAIT_META[tKey];
                        return (
                          <button
                            key={tKey}
                            onClick={() => toggleTrait(tKey)}
                            className={`text-left p-3 rounded-xl border transition-colors ${
                              active
                                ? 'bg-emerald-50 border-emerald-500 text-emerald-950'
                                : 'bg-white border-stone-200 hover:bg-stone-50 text-stone-800'
                            }`}
                          >
                            <div className="text-xs font-bold">{meta.label}</div>
                            <div className="text-[11px] text-stone-600 mt-0.5">{meta.description}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-white border-t border-stone-200 flex items-center justify-end gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-stone-600 hover:bg-stone-100 rounded-lg transition-colors"
          >
            Отмена
          </button>
          <button
            onClick={handleSave}
            className="px-5 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg shadow-xs transition-colors"
          >
            {isNewMode ? 'Заселить в дом' : 'Сохранить образ'}
          </button>
        </div>
      </div>
    </div>
  );
};
