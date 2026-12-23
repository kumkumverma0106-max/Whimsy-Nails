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
        <p className="text-xs font-medium tracking-wide text-[#6B273A] uppercase">
          First-Time Fit Guide
        </p>
        <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[#3E211D] text-balance">
          Measure your nails in 2 minutes at home
        </h1>
        <p className="text-base text-[#6E4443] leading-relaxed">
          Press-on nails look salon-seamless when each tip matches your natural nail bed from edge
          to edge. Grab a strip of clear tape, a pen, and a millimeter ruler—no salon tools needed.
        </p>
      </div>

      {/* 3-Step Visual Guide */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-[#FFF8F7] border border-[#D7B4B4] rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <span className="font-mono-tabular text-xs font-medium text-[#6B273A]">Step 01</span>
            <Ruler className="w-4 h-4 text-[#6E4443]" />
          </div>
          <h2 className="font-display text-2xl font-semibold text-[#3E211D]">
            Press tape across widest point
          </h2>
          <p className="text-sm text-[#6E4443] leading-relaxed">
            Place a piece of clear Scotch tape horizontally across the widest curved part of your
            nail bed, pressing gently into both side creases.
          </p>
          {/* Clean SVG diagram */}
          <svg viewBox="0 0 220 90" className="w-full h-24 bg-[#F6E3E6] rounded-xl border border-[#D7B4B4]">
            <rect x="75" y="18" width="70" height="58" rx="30" fill="#F2CED6" stroke="#C9647F" strokeWidth="1.5" />
            <rect x="42" y="42" width="136" height="16" rx="2" fill="rgba(255,255,255,0.75)" stroke="#6E4443" strokeDasharray="3 2" />
            <line x1="75" y1="36" x2="75" y2="62" stroke="#6B273A" strokeWidth="2" />
            <line x1="145" y1="36" x2="145" y2="62" stroke="#6B273A" strokeWidth="2" />
          </svg>
        </div>

        <div className="bg-[#FFF8F7] border border-[#D7B4B4] rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <span className="font-mono-tabular text-xs font-medium text-[#6B273A]">Step 02</span>
            <span className="text-xs text-[#6E4443]">Mark & measure</span>
          </div>
          <h2 className="font-display text-2xl font-semibold text-[#3E211D]">
            Lay tape flat on a mm ruler
          </h2>
          <p className="text-sm text-[#6E4443] leading-relaxed">
            Mark where each nail edge meets the skin with a fine-tip pen. Peel off the tape, stick
            it onto a flat millimeter ruler, and read to the nearest 0.5 mm.
          </p>
          <svg viewBox="0 0 220 90" className="w-full h-24 bg-[#F6E3E6] rounded-xl border border-[#D7B4B4]">
            <rect x="20" y="48" width="180" height="24" fill="#FFF" stroke="#BD8F8E" />
            {Array.from({ length: 17 }).map((_, i) => (
              <line
                key={i}
                x1={30 + i * 10}
                y1={48}
                x2={30 + i * 10}
                y2={i % 5 === 0 ? 62 : 56}
                stroke="#3E211D"
                strokeWidth="1"
              />
            ))}
            <line x1="60" y1="26" x2="150" y2="26" stroke="#6B273A" strokeWidth="2" />
            <circle cx="60" cy="26" r="3" fill="#6B273A" />
            <circle cx="150" cy="26" r="3" fill="#6B273A" />
            <text x="105" y="20" textAnchor="middle" fontSize="10" fill="#6B273A" fontFamily="monospace">
              13.5 mm
            </text>
          </svg>
        </div>

        <div className="bg-[#FFF8F7] border border-[#D7B4B4] rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <span className="font-mono-tabular text-xs font-medium text-[#6B273A]">Step 03</span>
            <span className="text-xs text-[#6E4443]">Choose fit</span>
          </div>
          <h2 className="font-display text-2xl font-semibold text-[#3E211D]">
            Pick Standard or Custom 10
          </h2>
          <p className="text-sm text-[#6E4443] leading-relaxed">
            If your nails closely match XS, S, M, or L below, choose Standard Size. If your left and
            right hands differ or you are between sizes, select Custom 10-Finger Sizing.
          </p>
          <div className="pt-2 space-y-2 text-xs text-[#3E211D]">
            <div className="flex items-center gap-2">
              <Check className="w-3.5 h-3.5 text-[#6B273A]" />
              <span>Always round up by 0.5 mm if between sizes</span>
            </div>
            <div className="flex items-center gap-2">
              <Check className="w-3.5 h-3.5 text-[#6B273A]" />
              <span>Every order includes a gentle buffer for micro-tuning</span>
            </div>
          </div>
        </div>
      </div>

      {/* Standard Size Chart Table */}
      <div className="bg-[#FFF8F7] border border-[#D7B4B4] rounded-2xl overflow-hidden">
        <div className="px-6 py-5 border-b border-[#D7B4B4] flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#3E211D]">
              Standard Size Chart (Millimeters)
            </h2>
            <p className="text-sm text-[#6E4443] mt-0.5">
              Select any row to apply that preset directly into the Custom Nail Builder.
            </p>
          </div>
          {onStartCustom && (
            <button
              type="button"
              onClick={onStartCustom}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#6B273A] text-white hover:bg-[#4B1927] transition-colors whitespace-nowrap shrink-0"
            >
              Enter Custom 10 Measurements
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#D7B4B4] bg-[#F6E3E6] text-xs font-medium text-[#6E4443]">
                <th className="py-3.5 px-6">Size</th>
                {FINGER_KEYS.map((f) => (
                  <th key={f.key} className="py-3.5 px-4">
                    {f.label}
                  </th>
                ))}
                <th className="py-3.5 px-6 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D7B4B4] text-sm">
              {(Object.keys(STANDARD_SIZES) as StandardSize[]).map((code) => {
                const spec = STANDARD_SIZES[code];
                return (
                  <tr key={code} className="hover:bg-[#F6E3E6] transition-colors">
                    <td className="py-4 px-6 font-medium text-[#3E211D]">{spec.label}</td>
                    {FINGER_KEYS.map((f) => (
                      <td key={f.key} className="py-4 px-4 font-mono-tabular text-[#3E211D]">
                        {spec.measurements[f.key]} mm
                      </td>
                    ))}
                    <td className="py-4 px-6 text-right">
                      {onApplyStandardSize && (
                        <button
                          type="button"
                          onClick={() => onApplyStandardSize(code, spec.measurements)}
                          className="px-3 py-1.5 text-xs font-medium border border-[#BD8F8E] rounded-lg hover:border-[#6B273A] hover:text-[#6B273A] transition-colors whitespace-nowrap shrink-0"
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
