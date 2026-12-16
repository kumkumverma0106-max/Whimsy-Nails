import { Ruler, Check } from 'lucide-react';
import {
  FINGER_KEYS,
  STANDARD_SIZES,
  type HandMeasurements,
  type StandardSize,
} from '../shared/nailOptions.ts';

interface MeasurementGuideProps {
  onApplyStandardSize?: (size: StandardSize, measurements: HandMeasurements) => void;
  onStartCustom?: () => void;
}

export function MeasurementGuide({ onApplyStandardSize, onStartCustom }: MeasurementGuideProps) {
  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
      <div className="max-w-2xl space-y-3">
        <p className="text-xs font-medium tracking-wide text-[#6E2547] uppercase">
          First-Time Fit Guide
        </p>
        <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[#241A1E] text-balance">
          Measure your nails in 2 minutes at home
        </h1>
        <p className="text-base text-[#6A5A60] leading-relaxed">
          Press-on nails look salon-seamless when each tip matches your natural nail bed from edge
          to edge. Grab a strip of clear tape, a pen, and a millimeter ruler—no salon tools needed.
        </p>
      </div>

      {/* 3-Step Visual Guide */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white border border-[#E6DDD6] rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <span className="font-mono-tabular text-xs font-medium text-[#6E2547]">Step 01</span>
            <Ruler className="w-4 h-4 text-[#6A5A60]" />
          </div>
          <h2 className="font-display text-2xl font-semibold text-[#241A1E]">
            Press tape across widest point
          </h2>
          <p className="text-sm text-[#6A5A60] leading-relaxed">
            Place a piece of clear Scotch tape horizontally across the widest curved part of your
            nail bed, pressing gently into both side creases.
          </p>
          {/* Clean SVG diagram */}
          <svg viewBox="0 0 220 90" className="w-full h-24 bg-[#FAF8F6] rounded-xl border border-[#E6DDD6]">
            <rect x="75" y="18" width="70" height="58" rx="30" fill="#F2CED6" stroke="#C9647F" strokeWidth="1.5" />
            <rect x="42" y="42" width="136" height="16" rx="2" fill="rgba(255,255,255,0.75)" stroke="#6A5A60" strokeDasharray="3 2" />
            <line x1="75" y1="36" x2="75" y2="62" stroke="#6E2547" strokeWidth="2" />
            <line x1="145" y1="36" x2="145" y2="62" stroke="#6E2547" strokeWidth="2" />
          </svg>
        </div>

        <div className="bg-white border border-[#E6DDD6] rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <span className="font-mono-tabular text-xs font-medium text-[#6E2547]">Step 02</span>
            <span className="text-xs text-[#6A5A60]">Mark & measure</span>
          </div>
          <h2 className="font-display text-2xl font-semibold text-[#241A1E]">
            Lay tape flat on a mm ruler
          </h2>
          <p className="text-sm text-[#6A5A60] leading-relaxed">
            Mark where each nail edge meets the skin with a fine-tip pen. Peel off the tape, stick
            it onto a flat millimeter ruler, and read to the nearest 0.5 mm.
          </p>
          <svg viewBox="0 0 220 90" className="w-full h-24 bg-[#FAF8F6] rounded-xl border border-[#E6DDD6]">
            <rect x="20" y="48" width="180" height="24" fill="#FFF" stroke="#D7CBC2" />
            {Array.from({ length: 17 }).map((_, i) => (
              <line
                key={i}
                x1={30 + i * 10}
                y1={48}
                x2={30 + i * 10}
                y2={i % 5 === 0 ? 62 : 56}
                stroke="#241A1E"
                strokeWidth="1"
              />
            ))}
            <line x1="60" y1="26" x2="150" y2="26" stroke="#6E2547" strokeWidth="2" />
            <circle cx="60" cy="26" r="3" fill="#6E2547" />
            <circle cx="150" cy="26" r="3" fill="#6E2547" />
            <text x="105" y="20" textAnchor="middle" fontSize="10" fill="#6E2547" fontFamily="monospace">
              13.5 mm
            </text>
          </svg>
        </div>

        <div className="bg-white border border-[#E6DDD6] rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <span className="font-mono-tabular text-xs font-medium text-[#6E2547]">Step 03</span>
            <span className="text-xs text-[#6A5A60]">Choose fit</span>
          </div>
          <h2 className="font-display text-2xl font-semibold text-[#241A1E]">
            Pick Standard or Custom 10
          </h2>
          <p className="text-sm text-[#6A5A60] leading-relaxed">
            If your nails closely match XS, S, M, or L below, choose Standard Size. If your left and
            right hands differ or you are between sizes, select Custom 10-Finger Sizing.
          </p>
          <div className="pt-2 space-y-2 text-xs text-[#241A1E]">
            <div className="flex items-center gap-2">
              <Check className="w-3.5 h-3.5 text-[#6E2547]" />
              <span>Always round up by 0.5 mm if between sizes</span>
            </div>
            <div className="flex items-center gap-2">
              <Check className="w-3.5 h-3.5 text-[#6E2547]" />
              <span>Every order includes a gentle buffer for micro-tuning</span>
            </div>
          </div>
        </div>
      </div>

      {/* Standard Size Chart Table */}
      <div className="bg-white border border-[#E6DDD6] rounded-2xl overflow-hidden">
        <div className="px-6 py-5 border-b border-[#E6DDD6] flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#241A1E]">
              Standard Size Chart (Millimeters)
            </h2>
            <p className="text-sm text-[#6A5A60] mt-0.5">
              Select any row to apply that preset directly into the Custom Nail Builder.
            </p>
          </div>
          {onStartCustom && (
            <button
              type="button"
              onClick={onStartCustom}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#6E2547] text-white hover:bg-[#581C38] transition-colors whitespace-nowrap shrink-0"
            >
              Enter Custom 10 Measurements
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E6DDD6] bg-[#FAF8F6] text-xs font-medium text-[#6A5A60]">
                <th className="py-3.5 px-6">Size</th>
                {FINGER_KEYS.map((f) => (
                  <th key={f.key} className="py-3.5 px-4">
                    {f.label}
                  </th>
                ))}
                <th className="py-3.5 px-6 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E6DDD6] text-sm">
              {(Object.keys(STANDARD_SIZES) as StandardSize[]).map((code) => {
                const spec = STANDARD_SIZES[code];
                return (
                  <tr key={code} className="hover:bg-[#FAF8F6] transition-colors">
                    <td className="py-4 px-6 font-medium text-[#241A1E]">{spec.label}</td>
                    {FINGER_KEYS.map((f) => (
                      <td key={f.key} className="py-4 px-4 font-mono-tabular text-[#241A1E]">
                        {spec.measurements[f.key]} mm
                      </td>
                    ))}
                    <td className="py-4 px-6 text-right">
                      {onApplyStandardSize && (
                        <button
                          type="button"
                          onClick={() => onApplyStandardSize(code, spec.measurements)}
                          className="px-3 py-1.5 text-xs font-medium border border-[#D7CBC2] rounded-lg hover:border-[#6E2547] hover:text-[#6E2547] transition-colors whitespace-nowrap shrink-0"
                        >
                          Use {code}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
