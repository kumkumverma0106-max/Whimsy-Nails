import { useEffect, useState } from 'react';
import { Bookmark, Check, HelpCircle, ShoppingBag, Sliders } from 'lucide-react';
import {
  CUSTOM_SIZING_FEE_INR,
  FINGER_KEYS,
  NAIL_LENGTHS,
  NAIL_SHAPES,
  STANDARD_SIZES,
  type HandMeasurements,
  type NailLength,
  type NailShape,
  type SizingMode,
  type StandardSize,
} from '../shared/nailOptions.ts';
import type {
  CartItem,
  NailDesign,
  Product,
  SavedMeasurement,
  UserProfile,
} from '../types/whimsy.ts';
import { NailPreviewStage } from './NailPreviewStage.tsx';

interface CustomNailBuilderProps {
  baseProduct: Product;
  designs: NailDesign[];
  selectedDesignId: number;
  onSelectDesignId: (id: number) => void;
  shape: NailShape;
  onSelectShape: (shape: NailShape) => void;
  length: NailLength;
  onSelectLength: (length: NailLength) => void;
  sizingMode: SizingMode;
  onSelectSizingMode: (mode: SizingMode) => void;
  standardSize: StandardSize;
  onSelectStandardSize: (size: StandardSize) => void;
  leftHand: HandMeasurements;
  onChangeLeftHand: (hand: HandMeasurements) => void;
  rightHand: HandMeasurements;
  onChangeRightHand: (hand: HandMeasurements) => void;
  savedMeasurements: SavedMeasurement[];
  currentUser: UserProfile | null;
  onAddToCart: (item: CartItem) => void;
  onSaveSet: (title: string) => Promise<void>;
  onSaveMeasurement: (label: string) => Promise<void>;
  onOpenSizeGuide: () => void;
  onRequestSignIn: () => void;
}

export function CustomNailBuilder({
  baseProduct,
  designs,
  selectedDesignId,
  onSelectDesignId,
  shape,
  onSelectShape,
  length,
  onSelectLength,
  sizingMode,
  onSelectSizingMode,
  standardSize,
  onSelectStandardSize,
  leftHand,
  onChangeLeftHand,
  rightHand,
  onChangeRightHand,
  savedMeasurements,
  currentUser,
  onAddToCart,
  onSaveSet,
  onSaveMeasurement,
  onOpenSizeGuide,
  onRequestSignIn,
}: CustomNailBuilderProps) {
  const [designFilter, setDesignFilter] = useState<string>('All');
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const [savingAction, setSavingAction] = useState(false);

  const selectedDesign = designs.find((d) => d.id === selectedDesignId) ?? designs[0];
  const shapeOption = NAIL_SHAPES.find((s) => s.id === shape) ?? NAIL_SHAPES[0];
  const lengthOption = NAIL_LENGTHS.find((l) => l.id === length) ?? NAIL_LENGTHS[1];

  const categories = ['All', ...Array.from(new Set(designs.map((d) => d.category)))];
  const filteredDesigns =
    designFilter === 'All' ? designs : designs.filter((d) => d.category === designFilter);

  const estimatedTotalInr =
    baseProduct.basePriceInr +
    (selectedDesign?.priceModifierInr ?? 0) +
    shapeOption.surchargeInr +
    lengthOption.surchargeInr +
    (sizingMode === 'CUSTOM' ? CUSTOM_SIZING_FEE_INR : 0);

  useEffect(() => {
    if (!saveFeedback) return;
    const t = setTimeout(() => setSaveFeedback(null), 3500);
    return () => clearTimeout(t);
  }, [saveFeedback]);

  if (!selectedDesign) return null;

  const activeLeft =
    sizingMode === 'STANDARD' ? STANDARD_SIZES[standardSize].measurements : leftHand;
  const activeRight =
    sizingMode === 'STANDARD' ? STANDARD_SIZES[standardSize].measurements : rightHand;

  const handleUpdateFinger = (
    hand: 'left' | 'right',
    finger: keyof HandMeasurements,
    rawVal: number,
  ) => {
    const clamped = Math.round(Math.max(6, Math.min(22, rawVal)) * 2) / 2;
    if (hand === 'left') {
      onChangeLeftHand({ ...leftHand, [finger]: clamped });
    } else {
      onChangeRightHand({ ...rightHand, [finger]: clamped });
    }
  };

  const handleAdd = () => {
    onAddToCart({
      localId: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      productId: baseProduct.id,
      productName: baseProduct.name,
      category: 'CUSTOM_BASE',
      designId: selectedDesign.id,
      designName: selectedDesign.name,
      designColors: {
        primary: selectedDesign.primaryColor,
        secondary: selectedDesign.secondaryColor,
        accent: selectedDesign.accentColor,
      },
      shape,
      length,
      sizingMode,
      standardSize: sizingMode === 'STANDARD' ? standardSize : null,
      leftHandJson: activeLeft,
      rightHandJson: activeRight,
      quantity: 1,
      estimatedUnitPriceInr: estimatedTotalInr,
    });
  };

  const handleSaveSetClick = async () => {
    if (!currentUser) {
      onRequestSignIn();
      return;
    }
    setSavingAction(true);
    try {
      await onSaveSet(`${selectedDesign.name} · ${shape} ${length}`);
      setSaveFeedback('Saved to your Nail Wardrobe.');
    } catch (err) {
      setSaveFeedback(err instanceof Error ? err.message : 'Unable to save set.');
    } finally {
      setSavingAction(false);
    }
  };

  const handleSaveMeasurementsClick = async () => {
    if (!currentUser) {
      onRequestSignIn();
      return;
    }
    setSavingAction(true);
    try {
      const label =
        sizingMode === 'STANDARD'
          ? `Standard ${standardSize}`
          : `Custom Fit (${leftHand.thumb}/${leftHand.middle}/${leftHand.pinky} mm)`;
      await onSaveMeasurement(label);
      setSaveFeedback('Measurement profile saved.');
    } catch (err) {
      setSaveFeedback(err instanceof Error ? err.message : 'Unable to save measurements.');
    } finally {
      setSavingAction(false);
    }
  };

  return (
    <section id="custom-studio" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
        <div className="max-w-2xl">
          <p className="text-xs font-medium tracking-wide text-[#6B273A] uppercase">
            01. Bespoke Press-On Studio
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#3E211D] mt-1 text-balance">
            Craft your 10-nail set in four guided steps
          </h2>
        </div>
        <button
          type="button"
          onClick={onOpenSizeGuide}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#6B273A] hover:underline whitespace-nowrap shrink-0"
        >
          <HelpCircle className="w-4 h-4" />
          First-time sizing guide
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Sticky Visual Preview + Live Summary */}
        <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-5">
          <NailPreviewStage
            design={selectedDesign}
            shape={shape}
            length={length}
            leftHand={activeLeft}
            rightHand={activeRight}
            sizingLabel={
              sizingMode === 'STANDARD' ? `Size ${standardSize}` : 'Custom 10-Finger'
            }
          />

          {/* Live Customization Summary & Dynamic Pricing */}
          <div className="bg-[#FFF8F7] border border-[#D7B4B4] rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-semibold text-[#3E211D]">
                Live Set Summary
              </h3>
              <span className="font-mono-tabular text-xl font-semibold text-[#6B273A]">
                ₹{estimatedTotalInr.toLocaleString('en-IN')}
              </span>
            </div>

            <div className="space-y-2 text-sm border-t border-[#D7B4B4] pt-3">
              <div className="flex justify-between text-[#6E4443]">
                <span>Base hand-sculpted set (10 tips + prep kit)</span>
                <span className="font-mono-tabular text-[#3E211D]">₹{baseProduct.basePriceInr}</span>
              </div>
              <div className="flex justify-between text-[#6E4443]">
                <span>Design: {selectedDesign.name}</span>
                <span className="font-mono-tabular text-[#3E211D]">
                  {selectedDesign.priceModifierInr > 0
                    ? `+₹${selectedDesign.priceModifierInr}`
                    : 'Included'}
                </span>
              </div>
              <div className="flex justify-between text-[#6E4443]">
                <span>Shape: {shape}</span>
                <span className="font-mono-tabular text-[#3E211D]">
                  {shapeOption.surchargeInr > 0 ? `+₹${shapeOption.surchargeInr}` : 'Included'}
                </span>
              </div>
              <div className="flex justify-between text-[#6E4443]">
                <span>Length: {length}</span>
                <span className="font-mono-tabular text-[#3E211D]">
                  {lengthOption.surchargeInr > 0 ? `+₹${lengthOption.surchargeInr}` : 'Included'}
                </span>
              </div>
              <div className="flex justify-between text-[#6E4443]">
                <span>
                  Sizing:{' '}
                  {sizingMode === 'STANDARD' ? `Standard ${standardSize}` : 'Custom 10-Finger Fit'}
                </span>
                <span className="font-mono-tabular text-[#3E211D]">
                  {sizingMode === 'CUSTOM' ? `+₹${CUSTOM_SIZING_FEE_INR}` : 'Included'}
                </span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <button
                type="button"
                onClick={handleAdd}
                className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#6B273A] text-white text-sm font-semibold hover:bg-[#4B1927] transition-colors whitespace-nowrap"
              >
                <ShoppingBag className="w-4 h-4" />
                Add Custom Set · ₹{estimatedTotalInr.toLocaleString('en-IN')}
              </button>
              <button
                type="button"
                disabled={savingAction}
                onClick={handleSaveSetClick}
                className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-[#BD8F8E] text-sm font-medium text-[#3E211D] hover:border-[#6B273A] hover:text-[#6B273A] transition-colors whitespace-nowrap shrink-0"
              >
                <Bookmark className="w-4 h-4" />
                Save Set
              </button>
            </div>

            {saveFeedback && (
              <p className="text-xs font-medium text-[#6B273A] pt-1">{saveFeedback}</p>
            )}
          </div>
        </div>

        {/* 4-Step Builder Controls */}
        <div className="lg:col-span-7 space-y-8">
          {/* Step 1: Design */}
          <div className="bg-[#FFF8F7] border border-[#D7B4B4] rounded-2xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="text-xs font-medium text-[#6B273A]">Step 1 of 4</span>
                <h3 className="font-display text-2xl font-semibold text-[#3E211D]">
                  Select Nail Art Design
                </h3>
              </div>
              <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EDD0D8] rounded-lg">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setDesignFilter(cat)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      designFilter === cat
                        ? 'bg-[#FFF8F7] text-[#3E211D] shadow-xs'
                        : 'text-[#6E4443] hover:text-[#3E211D]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {filteredDesigns.map((d) => {
                const isSelected = d.id === selectedDesign.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => onSelectDesignId(d.id)}
                    className={`text-left p-4 rounded-xl border transition-all flex items-start gap-3.5 ${
                      isSelected
                        ? 'border-[#6B273A] bg-[#F3D6DE]'
                        : 'border-[#D7B4B4] hover:border-[#9E6C6C]'
                    }`}
                  >
                    <div
                      className="w-11 h-11 rounded-lg shrink-0 border border-black/10"
                      style={{
                        background: `linear-gradient(135deg, ${d.primaryColor}, ${d.secondaryColor})`,
                      }}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-[#3E211D] truncate">
                          {d.name}
                        </span>
                        <span className="font-mono-tabular text-xs font-medium text-[#6B273A] shrink-0">
                          {d.priceModifierInr > 0 ? `+₹${d.priceModifierInr}` : 'Base'}
                        </span>
                      </div>
                      <p className="text-xs text-[#6E4443] mt-0.5 line-clamp-2">{d.description}</p>
                      <div className="text-[11px] text-[#87585A] mt-1.5">
                        {d.finish} · {d.category}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 2: Shape */}
          <div className="bg-[#FFF8F7] border border-[#D7B4B4] rounded-2xl p-6 space-y-4">
            <div>
              <span className="text-xs font-medium text-[#6B273A]">Step 2 of 4</span>
              <h3 className="font-display text-2xl font-semibold text-[#3E211D]">
                Choose Silhouette Shape
              </h3>
              <p className="text-sm text-[#6E4443] mt-0.5">{shapeOption.beginnerNote}</p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {NAIL_SHAPES.map((s) => {
                const active = s.id === shape;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => onSelectShape(s.id)}
                    className={`p-3.5 rounded-xl border text-left transition-colors flex flex-col justify-between gap-2 ${
                      active
                        ? 'border-[#6B273A] bg-[#F3D6DE]'
                        : 'border-[#D7B4B4] hover:border-[#9E6C6C]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-[#3E211D]">{s.label}</span>
                      {active && <Check className="w-3.5 h-3.5 text-[#6B273A]" />}
                    </div>
                    <div className="text-[11px] text-[#6E4443]">{s.tagline}</div>
                    <div className="font-mono-tabular text-xs text-[#6B273A]">
                      {s.surchargeInr > 0 ? `+₹${s.surchargeInr}` : 'Included'}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 3: Length */}
          <div className="bg-[#FFF8F7] border border-[#D7B4B4] rounded-2xl p-6 space-y-4">
            <div>
              <span className="text-xs font-medium text-[#6B273A]">Step 3 of 4</span>
              <h3 className="font-display text-2xl font-semibold text-[#3E211D]">
                Choose Nail Length
              </h3>
              <p className="text-sm text-[#6E4443] mt-0.5">{lengthOption.beginnerNote}</p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {NAIL_LENGTHS.map((l) => {
                const active = l.id === length;
                return (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => onSelectLength(l.id)}
                    className={`p-3.5 rounded-xl border text-left transition-colors space-y-1.5 ${
                      active
                        ? 'border-[#6B273A] bg-[#F3D6DE]'
                        : 'border-[#D7B4B4] hover:border-[#9E6C6C]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-[#3E211D]">{l.label}</span>
                      {active && <Check className="w-3.5 h-3.5 text-[#6B273A]" />}
                    </div>
                    <div className="font-mono-tabular text-xs text-[#6E4443]">{l.mmRange}</div>
                    <div className="font-mono-tabular text-xs text-[#6B273A]">
                      {l.surchargeInr > 0 ? `+₹${l.surchargeInr}` : 'Included'}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 4: Sizing & Individual Nail Measurements */}
          <div className="bg-[#FFF8F7] border border-[#D7B4B4] rounded-2xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="text-xs font-medium text-[#6B273A]">Step 4 of 4</span>
                <h3 className="font-display text-2xl font-semibold text-[#3E211D]">
                  Standard or Custom 10-Finger Sizing
                </h3>
              </div>

              <div className="flex items-center gap-1 p-1 bg-[#EDD0D8] rounded-lg">
                <button
                  type="button"
                  onClick={() => onSelectSizingMode('STANDARD')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    sizingMode === 'STANDARD'
                      ? 'bg-[#FFF8F7] text-[#3E211D] shadow-xs'
                      : 'text-[#6E4443]'
                  }`}
                >
                  Standard Size
                </button>
                <button
                  type="button"
                  onClick={() => onSelectSizingMode('CUSTOM')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    sizingMode === 'CUSTOM'
                      ? 'bg-[#FFF8F7] text-[#3E211D] shadow-xs'
                      : 'text-[#6E4443]'
                  }`}
                >
                  Custom 10 (+₹{CUSTOM_SIZING_FEE_INR})
                </button>
              </div>
            </div>

            {savedMeasurements.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="text-[#6E4443]">Load saved fit:</span>
                {savedMeasurements.map((profile) => (
                  <button
                    key={profile.id}
                    type="button"
                    onClick={() => {
                      onSelectSizingMode(profile.sizingMode);
                      if (profile.standardSize) onSelectStandardSize(profile.standardSize);
                      onChangeLeftHand(profile.leftHandJson);
                      onChangeRightHand(profile.rightHandJson);
                    }}
                    className="px-3 py-1 rounded-lg border border-[#BD8F8E] hover:border-[#6B273A] text-[#3E211D] transition-colors"
                  >
                    {profile.label}
                  </button>
                ))}
              </div>
            )}

            {sizingMode === 'STANDARD' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(Object.keys(STANDARD_SIZES) as StandardSize[]).map((code) => {
                  const spec = STANDARD_SIZES[code];
                  const active = standardSize === code;
                  return (
                    <button
                      key={code}
                      type="button"
                      onClick={() => onSelectStandardSize(code)}
                      className={`p-4 rounded-xl border text-left transition-colors ${
                        active
                          ? 'border-[#6B273A] bg-[#F3D6DE]'
                          : 'border-[#D7B4B4] hover:border-[#9E6C6C]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold text-[#3E211D]">{spec.label}</span>
                        {active && <Check className="w-4 h-4 text-[#6B273A]" />}
                      </div>
                      <p className="font-mono-tabular text-xs text-[#6E4443] mt-1">{spec.summary}</p>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6E4443]">
                  <span className="inline-flex items-center gap-1.5">
                    <Sliders className="w-3.5 h-3.5 text-[#6B273A]" />
                    Enter nail bed width in millimeters (6.0–22.0 mm, 0.5 mm steps).
                  </span>
                  <button
                    type="button"
                    onClick={() => onChangeRightHand({ ...leftHand })}
                    className="font-medium text-[#6B273A] hover:underline"
                  >
                    Copy Left Hand to Right
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {/* Left Hand */}
                  <div className="p-4 rounded-xl bg-[#F6E3E6] border border-[#D7B4B4] space-y-3">
                    <div className="text-xs font-semibold text-[#3E211D]">Left Hand (mm)</div>
                    <div className="grid grid-cols-5 gap-2">
                      {FINGER_KEYS.map(({ key, label }) => (
                        <label key={key} className="block space-y-1">
                          <span className="block text-[11px] text-[#6E4443]">{label}</span>
                          <input
                            type="number"
                            step="0.5"
                            min="6"
                            max="22"
                            value={leftHand[key]}
                            onChange={(e) =>
                              handleUpdateFinger('left', key, Number(e.target.value) || 10)
                            }
                            className="w-full px-2 py-1.5 text-xs font-mono-tabular bg-[#FFF8F7] border border-[#BD8F8E] rounded-lg focus:outline-none focus:border-[#6B273A]"
                          />
                        </label>
                      ))}
                    </div>
                  </div>

                  {/* Right Hand */}
                  <div className="p-4 rounded-xl bg-[#F6E3E6] border border-[#D7B4B4] space-y-3">
                    <div className="text-xs font-semibold text-[#3E211D]">Right Hand (mm)</div>
                    <div className="grid grid-cols-5 gap-2">
                      {FINGER_KEYS.map(({ key, label }) => (
                        <label key={key} className="block space-y-1">
                          <span className="block text-[11px] text-[#6E4443]">{label}</span>
                          <input
                            type="number"
                            step="0.5"
                            min="6"
                            max="22"
                            value={rightHand[key]}
                            onChange={(e) =>
                              handleUpdateFinger('right', key, Number(e.target.value) || 10)
                            }
                            className="w-full px-2 py-1.5 text-xs font-mono-tabular bg-[#FFF8F7] border border-[#BD8F8E] rounded-lg focus:outline-none focus:border-[#6B273A]"
                          />
                        </label>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={onOpenSizeGuide}
                    className="text-xs font-medium text-[#6E4443] hover:text-[#6B273A] underline"
                  >
                    How do I measure?
                  </button>
                  <button
                    type="button"
                    disabled={savingAction}
                    onClick={handleSaveMeasurementsClick}
                    className="text-xs font-semibold text-[#6B273A] hover:underline"
                  >
                    {currentUser ? 'Save Measurements to Profile' : 'Sign in to Save Measurements'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
