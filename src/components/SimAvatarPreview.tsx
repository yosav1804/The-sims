import React from 'react';
import { SimAppearance } from '../types/game';

interface SimAvatarPreviewProps {
  appearance: SimAppearance;
  mode?: 'full' | 'portrait';
  className?: string;
}

export const SimAvatarPreview: React.FC<SimAvatarPreviewProps> = ({
  appearance,
  mode = 'full',
  className = '',
}) => {
  const a = appearance;

  if (mode === 'portrait') {
    return (
      <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
        {/* Shoulders */}
        <path
          d="M12 64 C12 48, 22 44, 32 44 C42 44, 52 48, 52 64 Z"
          fill={a.topColor}
        />
        {a.topStyle === 'blazer' || a.topStyle === 'shirt' ? (
          <path d="M26 44 L32 54 L38 44 Z" fill="#FFFFFF" />
        ) : null}
        {/* Long hair back layer */}
        {a.hairStyle === 'long' && (
          <rect x="17" y="14" width="30" height="32" rx="12" fill={a.hairColor} />
        )}
        {/* Neck & Head */}
        <rect x="28" y="37" width="8" height="9" rx="3" fill={a.skinTone} />
        <circle cx="32" cy="27" r="14" fill={a.skinTone} />
        {/* Eyes */}
        <circle cx="27" cy="27" r="2" fill={a.eyeColor} />
        <circle cx="37" cy="27" r="2" fill={a.eyeColor} />
        {/* Smile */}
        <path
          d="M28 33 Q32 36 36 33"
          stroke="#7C2D12"
          strokeWidth="1.6"
          fill="none"
          strokeLinecap="round"
        />
        {/* Glasses */}
        {a.glasses === 'round' && (
          <g stroke="#1F2937" strokeWidth="1.5" fill="none">
            <circle cx="27" cy="27" r="4" />
            <circle cx="37" cy="27" r="4" />
            <line x1="31" y1="27" x2="33" y2="27" />
          </g>
        )}
        {a.glasses === 'square' && (
          <g stroke="#1F2937" strokeWidth="1.5" fill="none">
            <rect x="23" y="23.5" width="8" height="6" rx="1.2" />
            <rect x="33" y="23.5" width="8" height="6" rx="1.2" />
            <line x1="31" y1="26.5" x2="33" y2="26.5" />
          </g>
        )}
        {a.glasses === 'sunglasses' && (
          <g fill="#111827">
            <rect x="22.5" y="23.5" width="8.5" height="6.2" rx="1.5" />
            <rect x="33" y="23.5" width="8.5" height="6.2" rx="1.5" />
            <line x1="31" y1="26" x2="33" y2="26" stroke="#111827" strokeWidth="1.6" />
          </g>
        )}
        {/* Hair front */}
        {a.hairStyle === 'short' && (
          <path d="M18 25 C18 13, 46 13, 46 25 C41 19, 23 19, 18 25 Z" fill={a.hairColor} />
        )}
        {a.hairStyle === 'bob' && (
          <path
            d="M17 31 C16 12, 48 12, 47 31 C44 21, 20 21, 17 31 Z"
            fill={a.hairColor}
          />
        )}
        {a.hairStyle === 'long' && (
          <path d="M18 24 C18 12, 46 12, 46 24 C40 19, 24 19, 18 24 Z" fill={a.hairColor} />
        )}
        {a.hairStyle === 'bun' && (
          <g fill={a.hairColor}>
            <circle cx="32" cy="10" r="6" />
            <path d="M18 24 C18 13, 46 13, 46 24 C40 19, 24 19, 18 24 Z" />
          </g>
        )}
        {a.hairStyle === 'curly' && (
          <g fill={a.hairColor}>
            <circle cx="22" cy="17" r="6" />
            <circle cx="32" cy="14" r="6.5" />
            <circle cx="42" cy="17" r="6" />
          </g>
        )}
        {a.hairStyle === 'mohawk' && (
          <rect x="28" y="6" width="8" height="13" rx="3.5" fill={a.hairColor} />
        )}
        {/* Hat */}
        {a.hat === 'cap' && (
          <g>
            <path d="M18 21 C18 10, 46 10, 46 21 Z" fill="#DC2626" />
            <rect x="28" y="18" width="22" height="4" rx="2" fill="#B91C1C" />
          </g>
        )}
        {a.hat === 'beanie' && (
          <path d="M18 22 C18 9, 46 9, 46 22 Z" fill="#F59E0B" />
        )}
        {a.hat === 'headband' && (
          <path
            d="M19 21 Q32 12 45 21"
            stroke="#EC4899"
            strokeWidth="3.5"
            fill="none"
            strokeLinecap="round"
          />
        )}
      </svg>
    );
  }

  // Full body studio preview
  return (
    <svg viewBox="0 0 160 250" className={className} aria-label="Предпросмотр персонажа">
      {/* Ground shadow */}
      <ellipse cx="80" cy="232" rx="34" ry="8" fill="rgba(15,23,42,0.12)" />

      {/* Long hair back */}
      {a.hairStyle === 'long' && (
        <rect x="52" y="28" width="56" height="62" rx="20" fill={a.hairColor} />
      )}

      {/* Legs / Bottom */}
      {a.bottomStyle === 'shorts' ? (
        <g>
          <rect x="61" y="146" width="16" height="32" rx="4" fill={a.bottomColor} />
          <rect x="83" y="146" width="16" height="32" rx="4" fill={a.bottomColor} />
          <rect x="63" y="176" width="12" height="40" rx="4" fill={a.skinTone} />
          <rect x="85" y="176" width="12" height="40" rx="4" fill={a.skinTone} />
        </g>
      ) : a.bottomStyle === 'skirt' ? (
        <g>
          <rect x="63" y="174" width="12" height="42" rx="4" fill={a.skinTone} />
          <rect x="85" y="174" width="12" height="42" rx="4" fill={a.skinTone} />
          <path d="M60 144 L100 144 L110 184 L50 184 Z" fill={a.bottomColor} />
        </g>
      ) : (
        <g>
          <rect x="61" y="144" width="16" height="72" rx="5" fill={a.bottomColor} />
          <rect x="83" y="144" width="16" height="72" rx="5" fill={a.bottomColor} />
        </g>
      )}

      {/* Shoes */}
      <g fill={a.shoeColor}>
        {a.shoeStyle === 'boots' ? (
          <>
            <rect x="59" y="206" width="19" height="22" rx="4" />
            <rect x="82" y="206" width="19" height="22" rx="4" />
          </>
        ) : (
          <>
            <ellipse cx="68" cy="222" rx="11" ry="6.5" />
            <ellipse cx="92" cy="222" rx="11" ry="6.5" />
          </>
        )}
      </g>

      {/* Arms */}
      <rect
        x="43"
        y="86"
        width="13"
        height="52"
        rx="6"
        fill={a.topStyle === 'tshirt' ? a.skinTone : a.topColor}
      />
      <rect
        x="104"
        y="86"
        width="13"
        height="52"
        rx="6"
        fill={a.topStyle === 'tshirt' ? a.skinTone : a.topColor}
      />
      {/* Hands */}
      <circle cx="49.5" cy="140" r="6" fill={a.skinTone} />
      <circle cx="110.5" cy="140" r="6" fill={a.skinTone} />
      {a.topStyle === 'tshirt' && (
        <>
          <rect x="42" y="84" width="15" height="20" rx="5" fill={a.topColor} />
          <rect x="103" y="84" width="15" height="20" rx="5" fill={a.topColor} />
        </>
      )}

      {/* Torso */}
      <rect x="56" y="82" width="48" height="66" rx="12" fill={a.topColor} />
      {a.topStyle === 'hoodie' && (
        <g>
          <path d="M64 82 Q80 96 96 82" fill="rgba(0,0,0,0.14)" />
          <rect x="65" y="122" width="30" height="18" rx="5" fill="rgba(0,0,0,0.12)" />
        </g>
      )}
      {(a.topStyle === 'blazer' || a.topStyle === 'shirt') && (
        <g>
          <path d="M70 82 L80 105 L90 82 Z" fill="#FFFFFF" />
          {a.topStyle === 'blazer' && (
            <line x1="80" y1="105" x2="80" y2="146" stroke="rgba(0,0,0,0.22)" strokeWidth="2" />
          )}
        </g>
      )}
      {a.topStyle === 'sweater' && (
        <rect x="62" y="80" width="36" height="8" rx="4" fill="rgba(255,255,255,0.2)" />
      )}

      {/* Neck & Head */}
      <rect x="72" y="68" width="16" height="16" rx="5" fill={a.skinTone} />
      <circle cx="80" cy="48" r="24" fill={a.skinTone} />

      {/* Eyes */}
      <circle cx="71" cy="48" r="3" fill={a.eyeColor} />
      <circle cx="89" cy="48" r="3" fill={a.eyeColor} />
      <circle cx="72" cy="47" r="1" fill="#FFFFFF" />
      <circle cx="90" cy="47" r="1" fill="#FFFFFF" />

      {/* Mouth */}
      <path
        d="M73 59 Q80 64 87 59"
        stroke="#8C3B2B"
        strokeWidth="2.2"
        fill="none"
        strokeLinecap="round"
      />

      {/* Glasses */}
      {a.glasses === 'round' && (
        <g stroke="#1F2937" strokeWidth="2" fill="none">
          <circle cx="71" cy="48" r="6.8" />
          <circle cx="89" cy="48" r="6.8" />
          <line x1="77.8" y1="48" x2="82.2" y2="48" />
        </g>
      )}
      {a.glasses === 'square' && (
        <g stroke="#1F2937" strokeWidth="2" fill="none">
          <rect x="63.5" y="42" width="14" height="11" rx="2" />
          <rect x="82.5" y="42" width="14" height="11" rx="2" />
          <line x1="77.5" y1="47.5" x2="82.5" y2="47.5" />
        </g>
      )}
      {a.glasses === 'sunglasses' && (
        <g fill="#111827">
          <rect x="63" y="42" width="15" height="11" rx="3" />
          <rect x="82" y="42" width="15" height="11" rx="3" />
          <line x1="78" y1="46.5" x2="82" y2="46.5" stroke="#111827" strokeWidth="2.2" />
        </g>
      )}

      {/* Hair */}
      {a.hairStyle === 'short' && (
        <path d="M55 44 C55 21, 105 21, 105 44 C95 34, 65 34, 55 44 Z" fill={a.hairColor} />
      )}
      {a.hairStyle === 'bob' && (
        <path d="M53 56 C52 20, 108 20, 107 56 C100 36, 60 36, 53 56 Z" fill={a.hairColor} />
      )}
      {a.hairStyle === 'long' && (
        <path d="M55 43 C55 20, 105 20, 105 43 C95 33, 65 33, 55 43 Z" fill={a.hairColor} />
      )}
      {a.hairStyle === 'bun' && (
        <g fill={a.hairColor}>
          <circle cx="80" cy="18" r="10" />
          <path d="M55 43 C55 22, 105 22, 105 43 C95 34, 65 34, 55 43 Z" />
        </g>
      )}
      {a.hairStyle === 'curly' && (
        <g fill={a.hairColor}>
          <circle cx="62" cy="30" r="10" />
          <circle cx="80" cy="24" r="11" />
          <circle cx="98" cy="30" r="10" />
          <circle cx="56" cy="40" r="7" />
          <circle cx="104" cy="40" r="7" />
        </g>
      )}
      {a.hairStyle === 'mohawk' && (
        <rect x="74" y="10" width="12" height="22" rx="5" fill={a.hairColor} />
      )}

      {/* Hat */}
      {a.hat === 'cap' && (
        <g>
          <path d="M55 37 C55 18, 105 18, 105 37 Z" fill="#DC2626" />
          <rect x="74" y="33" width="38" height="6" rx="3" fill="#B91C1C" />
        </g>
      )}
      {a.hat === 'beanie' && (
        <path d="M55 38 C55 16, 105 16, 105 38 Z" fill="#F59E0B" />
      )}
      {a.hat === 'headband' && (
        <path
          d="M57 38 Q80 22 103 38"
          stroke="#EC4899"
          strokeWidth="5"
          fill="none"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
};
