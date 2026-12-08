import React, { useState } from 'react';

interface TitleScreenProps {
  hasSavedGame: boolean;
  onContinue: () => void;
  onStartStarterHouse: () => void;
  onStartEmptyLot: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  hasSavedGame,
  onContinue,
  onStartStarterHouse,
  onStartEmptyLot,
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="min-h-screen w-full bg-[#FAF8F5] flex items-center justify-center p-6 overflow-y-auto">
      <div className="max-w-5xl w-full bg-white border border-stone-200 rounded-3xl shadow-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* Left Visual Showcase */}
        <div className="lg:col-span-7 relative bg-[#DCE8D5] min-h-[280px] lg:min-h-[520px] flex items-center justify-center overflow-hidden">
          {!imgFailed ? (
            <img
              src="/src/assets/images/lifesim_title_house_1796771393959.jpg"
              alt="Изометрический уютный загородный дом в игре ЛайфСим"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="p-8 text-center">
              <div className="w-16 h-16 mx-auto mb-3 bg-emerald-600 rotate-45 rounded-lg shadow-md" />
              <div className="text-lg font-bold text-stone-800">Уютный городок ЛайфСим</div>
            </div>
          )}
        </div>

        {/* Right Controls */}
        <div className="lg:col-span-5 p-8 sm:p-10 flex flex-col justify-between gap-8">
          <div className="space-y-4">
            <div className="text-xs font-semibold text-emerald-700 tracking-wide">
              Симулятор жизни · Стройка · Стиль
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold text-stone-900 tracking-tight leading-tight text-balance">
              ЛайфСим
            </h1>
            <p className="text-sm text-stone-600 leading-relaxed">
              Проектируйте дома с нуля, обустраивайте комнаты мебелью, создавайте уникальных персонажей с собственным гардеробом, развивайте навыки и стройте карьеру.
            </p>

            <div className="pt-2 space-y-2 text-xs text-stone-600">
              <div>01. Строительство комнат, стен, дверей, окон и полов</div>
              <div>02. Студия стиля: причёски, одежда, аксессуары и черты характера</div>
              <div>03. Живые потребности, 5 профессий с повышениями и досуг</div>
            </div>
          </div>

          <div className="space-y-2.5">
            {hasSavedGame && (
              <button
                onClick={onContinue}
                className="w-full py-3 px-5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm rounded-xl shadow-sm transition-colors"
              >
                Продолжить сохранённую игру
              </button>
            )}
            <button
              onClick={onStartStarterHouse}
              className={`w-full py-3 px-5 font-semibold text-sm rounded-xl transition-colors ${
                hasSavedGame
                  ? 'bg-stone-900 hover:bg-stone-800 text-white'
                  : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm'
              }`}
            >
              Заселиться в готовый дом (2 персонажа)
            </button>
            <button
              onClick={onStartEmptyLot}
              className="w-full py-3 px-5 bg-stone-100 hover:bg-stone-200 text-stone-800 font-semibold text-sm rounded-xl transition-colors"
            >
              Начать с пустого участка (§15 000)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
