import { useState } from 'react';
import {
  FINGER_KEYS,
  type HandMeasurements,
  type NailLength,
  type NailShape,
} from '../shared/nailOptions.ts';
import type { NailDesign } from '../types/whimsy.ts';

interface NailPreviewStageProps {
  design: NailDesign;
  shape: NailShape;
  length: NailLength;
  leftHand: HandMeasurements;
  rightHand: HandMeasurements;
  sizingLabel: string;
}

const LENGTH_SCALE: Record<NailLength, number> = {
  'Extra Short': 0.72,
  Short: 0.86,
  Medium: 1.04,
  Long: 1.24,
};

function buildNailPath(shape: NailShape, widthPx: number, heightPx: number): string {
  const w = widthPx;
  const h = heightPx;
  const cx = w / 2;
  const baseRadius = Math.min(w * 0.42, 16);

  switch (shape) {
    case 'Almond':
      return `M 0 ${h - baseRadius} Q 0 ${h} ${baseRadius} ${h} L ${w - baseRadius} ${h} Q ${w} ${h} ${w} ${h - baseRadius} C ${w} ${h * 0.45}, ${cx + w * 0.24} ${h * 0.08}, ${cx} 2 C ${cx - w * 0.24} ${h * 0.08}, 0 ${h * 0.45}, 0 ${h - baseRadius} Z`;
    case 'Stiletto':
      return `M 0 ${h - baseRadius} Q 0 ${h} ${baseRadius} ${h} L ${w - baseRadius} ${h} Q ${w} ${h} ${w} ${h - baseRadius} C ${w} ${h * 0.48}, ${cx + w * 0.14} ${h * 0.12}, ${cx} 0 C ${cx - w * 0.14} ${h * 0.12}, 0 ${h * 0.48}, 0 ${h - baseRadius} Z`;
    case 'Coffin':
      return `M 0 ${h - baseRadius} Q 0 ${h} ${baseRadius} ${h} L ${w - baseRadius} ${h} Q ${w} ${h} ${w} ${h - baseRadius} L ${cx + w * 0.27} 3 Q ${cx + w * 0.26} 1 ${cx + w * 0.22} 1 L ${cx - w * 0.22} 1 Q ${cx - w * 0.26} 1 ${cx - w * 0.27} 3 Z`;
    case 'Square':
      return `M 0 ${h - baseRadius} Q 0 ${h} ${baseRadius} ${h} L ${w - baseRadius} ${h} Q ${w} ${h} ${w} ${h - baseRadius} L ${w - 1} 6 Q ${w - 1} 1 ${w - 6} 1 L 6 1 Q 1 1 1 6 Z`;
    case 'Round':
    default:
      return `M 0 ${h - baseRadius} Q 0 ${h} ${baseRadius} ${h} L ${w - baseRadius} ${h} Q ${w} ${h} ${w} ${h - baseRadius} L ${w} ${w * 0.46} A ${cx} ${w * 0.46} 0 0 0 0 ${w * 0.46} Z`;
  }
}

export function NailPreviewStage({
  design,
  shape,
  length,
  leftHand,
  rightHand,
  sizingLabel,
}: NailPreviewStageProps) {
  const [activeHand, setActiveHand] = useState<'left' | 'right'>('left');
  const [viewMode, setViewMode] = useState<'interactive' | 'photo'>('interactive');
  const [imageError, setImageError] = useState(false);

  const measurements = activeHand === 'left' ? leftHand : rightHand;
  const lengthMultiplier = LENGTH_SCALE[length];

  return (
    <div className="bg-[#FFF8F7] border border-[#D7B4B4] rounded-2xl p-6 sm:p-8 flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium tracking-wide text-[#6E4443] uppercase">
            Live Nail Studio Preview
          </p>
          <h3 className="font-display text-2xl font-semibold text-[#3E211D] mt-0.5">
            {design.name}
          </h3>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#EDD0D8] rounded-lg">
          <button
            type="button"
            onClick={() => setViewMode('interactive')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              viewMode === 'interactive'
                ? 'bg-[#FFF8F7] text-[#3E211D] shadow-xs'
                : 'text-[#6E4443] hover:text-[#3E211D]'
            }`}
          >
            Shape & Fit
          </button>
          {design.imageUrl && (
            <button
              type="button"
              onClick={() => {
                setImageError(false);
                setViewMode('photo');
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'photo'
                  ? 'bg-[#FFF8F7] text-[#3E211D] shadow-xs'
                  : 'text-[#6E4443] hover:text-[#3E211D]'
              }`}
            >
              Studio Photo
            </button>
          )}
        </div>
      </div>

      {viewMode === 'photo' && design.imageUrl && !imageError ? (
        <div className="aspect-[4/3] w-full overflow-hidden rounded-xl bg-[#EDD0D8] border border-[#D7B4B4]">
          <img
            src={design.imageUrl}
            alt={`${design.name} press-on nail set studio photo`}
            referrerPolicy="no-referrer"
            onError={() => setImageError(true)}
            className="w-full h-full object-cover"
          />
        </div>
      ) : (
        <div className="relative rounded-xl bg-gradient-to-b from-[#F8E6E8] to-[#E6C7C6] border border-[#D7B4B4] px-4 py-8 sm:px-6 sm:py-10 flex flex-col items-center justify-between gap-6">
          <div className="flex items-center justify-between w-full text-xs text-[#6E4443]">
            <span>
              {shape} · {length} ({sizingLabel})
            </span>
            <div className="flex items-center gap-1 bg-[#FFF8F7]/80 p-0.5 rounded-md border border-[#D7B4B4]">
              <button
                type="button"
                onClick={() => setActiveHand('left')}
                className={`px-2.5 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  activeHand === 'left' ? 'bg-[#6B273A] text-white' : 'text-[#6E4443]'
                }`}
              >
                Left Hand
              </button>
              <button
                type="button"
                onClick={() => setActiveHand('right')}
                className={`px-2.5 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  activeHand === 'right' ? 'bg-[#6B273A] text-white' : 'text-[#6E4443]'
                }`}
              >
                Right Hand
              </button>
            </div>
          </div>

          {/* 5 Interactive Nails Row */}
          <div className="w-full flex items-end justify-center gap-3 sm:gap-5 pt-4 pb-2">
            {FINGER_KEYS.map(({ key, label }, idx) => {
              const mm = measurements[key];
              // Proportional pixel width derived from mm measurement (clamped for visual harmony)
              const widthPx = Math.round(Math.max(24, Math.min(48, mm * 2.55)));
              const baseHeight = idx === 0 ? 74 : idx === 2 ? 84 : idx === 4 ? 64 : 78;
              const heightPx = Math.round(baseHeight * lengthMultiplier);
              const pathD = buildNailPath(shape, widthPx, heightPx);
              const clipId = `nail-clip-${key}-${idx}`;
              const gradId = `nail-grad-${key}-${design.patternKey}`;

              return (
                <div key={key} className="flex flex-col items-center gap-3">
                  {/* Nail SVG */}
                  <div className="relative flex flex-col items-center">
                    <svg
                      width={widthPx + 8}
                      height={heightPx + 8}
                      viewBox={`-4 -4 ${widthPx + 8} ${heightPx + 8}`}
                      className="drop-shadow-sm transition-all duration-200"
                      aria-label={`${label} nail preview: ${mm}mm wide, ${shape}, ${length}`}
                    >
                      <defs>
                        <clipPath id={clipId}>
                          <path d={pathD} />
                        </clipPath>
                        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
                          <stop offset="0%" stopColor={design.primaryColor} />
                          <stop offset="55%" stopColor={design.secondaryColor} />
                          <stop offset="100%" stopColor={design.primaryColor} />
                        </linearGradient>
                        <radialGradient id={`aura-${key}`} cx="50%" cy="48%" r="46%">
                          <stop offset="0%" stopColor={design.accentColor} stopOpacity="0.88" />
                          <stop offset="60%" stopColor={design.secondaryColor} stopOpacity="0.6" />
                          <stop offset="100%" stopColor={design.primaryColor} stopOpacity="1" />
                        </radialGradient>
                      </defs>

                      {/* Finger pad silhouette under nail */}
                      <rect
                        x={widthPx * 0.08}
                        y={heightPx * 0.36}
                        width={widthPx * 0.84}
                        height={heightPx * 0.72}
                        rx={widthPx * 0.4}
                        fill="#EED3C5"
                        opacity="0.55"
                      />

                      <g clipPath={`url(#${clipId})`}>
                        {/* Base Coat */}
                        <path
                          d={pathD}
                          fill={
                            design.patternKey === 'peach_aura'
                              ? `url(#aura-${key})`
                              : `url(#${gradId})`
                          }
                        />

                        {/* Pattern Layers */}
                        {design.patternKey === 'french_blush' && (
                          <path
                            d={`M -2 ${heightPx * 0.2} Q ${widthPx / 2} ${heightPx * 0.04} ${
                              widthPx + 2
                            } ${heightPx * 0.2} L ${widthPx + 2} -4 L -2 -4 Z`}
                            fill={design.accentColor}
                          />
                        )}

                        {design.patternKey === 'matcha_swirl' && (
                          <>
                            <path
                              d={`M -4 ${heightPx * 0.25} C ${widthPx * 0.4} ${heightPx * 0.1}, ${
                                widthPx * 0.55
                              } ${heightPx * 0.55}, ${widthPx + 4} ${heightPx * 0.42}`}
                              stroke={design.secondaryColor}
                              strokeWidth={5}
                              fill="none"
                              strokeLinecap="round"
                            />
                            <path
                              d={`M -4 ${heightPx * 0.65} C ${widthPx * 0.35} ${heightPx * 0.5}, ${
                                widthPx * 0.7
                              } ${heightPx * 0.85}, ${widthPx + 4} ${heightPx * 0.72}`}
                              stroke={design.accentColor}
                              strokeWidth={2}
                              fill="none"
                              opacity="0.85"
                            />
                          </>
                        )}

                        {design.patternKey === 'cherry_bow' && (
                          <>
                            {/* Cute micro cherry on ring & thumb, delicate bow on middle */}
                            {idx === 2 ? (
                              <g transform={`translate(${widthPx / 2}, ${heightPx * 0.56})`}>
                                <ellipse cx="-4.5" cy="0" rx="4" ry="2.6" fill="#FFFDFD" />
                                <ellipse cx="4.5" cy="0" rx="4" ry="2.6" fill="#FFFDFD" />
                                <circle cx="0" cy="0" r="2" fill="#F9E5EA" />
                              </g>
                            ) : (
                              <g transform={`translate(${widthPx / 2}, ${heightPx * 0.54})`}>
                                <path
                                  d="M -3 2 Q 0 -6 3 2"
                                  stroke="#4C7A47"
                                  strokeWidth="1.2"
                                  fill="none"
                                />
                                <circle cx="-3.2" cy="3" r="2.8" fill={design.accentColor} />
                                <circle cx="3.2" cy="3" r="2.8" fill={design.accentColor} />
                              </g>
                            )}
                          </>
                        )}

                        {design.patternKey === 'velvet_berry' && (
                          <path
                            d={`M 0 ${heightPx * 0.72} L ${widthPx} ${heightPx * 0.22} L ${widthPx} ${
                              heightPx * 0.45
                            } L 0 ${heightPx * 0.92} Z`}
                            fill={design.accentColor}
                            opacity="0.48"
                          />
                        )}

                        {design.patternKey === 'tortoise_gold' && (
                          <>
                            <circle cx={widthPx * 0.35} cy={heightPx * 0.36} r={5} fill="#3F1D0B" opacity="0.6" />
                            <circle cx={widthPx * 0.7} cy={heightPx * 0.62} r={6} fill="#3F1D0B" opacity="0.55" />
                            <circle cx={widthPx * 0.28} cy={heightPx * 0.75} r={4} fill="#5C2D14" opacity="0.65" />
                            <path
                              d={`M 2 ${heightPx * 0.14} L ${widthPx - 2} ${heightPx * 0.14}`}
                              stroke={design.accentColor}
                              strokeWidth="1.6"
                            />
                          </>
                        )}

                        {design.patternKey === 'pearl_clouds' && (
                          <>
                            <circle cx={widthPx * 0.34} cy={heightPx * 0.42} r={5} fill="#FFFFFF" opacity="0.7" />
                            <circle cx={widthPx * 0.54} cy={heightPx * 0.45} r={6} fill="#FFFFFF" opacity="0.75" />
                            <circle cx={widthPx * 0.68} cy={heightPx * 0.26} r={1.8} fill={design.accentColor} />
                            <circle cx={widthPx * 0.28} cy={heightPx * 0.72} r={1.5} fill={design.accentColor} />
                          </>
                        )}

                        {/* Soft Glossy Specular Highlight */}
                        <path
                          d={`M ${widthPx * 0.22} ${heightPx * 0.14} Q ${widthPx * 0.18} ${
                            heightPx * 0.5
                          } ${widthPx * 0.25} ${heightPx * 0.85}`}
                          stroke="#FFFFFF"
                          strokeWidth={Math.max(1.8, widthPx * 0.08)}
                          strokeLinecap="round"
                          opacity={design.finish === 'Matte Soft' ? '0.18' : '0.45'}
                          fill="none"
                        />
                      </g>

                      {/* Crisp Hairline Outline */}
                      <path
                        d={pathD}
                        fill="none"
                        stroke="rgba(36, 26, 30, 0.16)"
                        strokeWidth="1"
                      />
                    </svg>
                  </div>

                  {/* Finger label & width */}
                  <div className="text-center">
                    <div className="text-xs font-medium text-[#3E211D]">{label}</div>
                    <div className="font-mono-tabular text-[11px] text-[#6E4443]">{mm} mm</div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="w-full pt-4 border-t border-[#D7B4B4] flex flex-wrap items-center justify-between gap-2 text-xs text-[#6E4443]">
            <span>Finish: {design.finish}</span>
            <span>Includes 10 custom tips + prep kit</span>
          </div>
        </div>
      )}
    </div>
  );
}
