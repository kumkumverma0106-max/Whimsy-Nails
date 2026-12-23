import { useEffect, useState } from 'react';
import { Minus, Plus, ShoppingBag, Tag, Trash2, X } from 'lucide-react';
import { FREE_SHIPPING_THRESHOLD_INR } from '../shared/nailOptions.ts';
import type { CartItem, PromoSummary, ServerQuote } from '../types/whimsy.ts';

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  items: CartItem[];
  onUpdateQty: (localId: string, delta: number) => void;
  onRemoveItem: (localId: string) => void;
  couponCode: string;
  onChangeCouponCode: (code: string) => void;
  promos: PromoSummary[];
  onProceedToCheckout: (quote: ServerQuote) => void;
}

export function CartDrawer({
  isOpen,
  onClose,
  items,
  onUpdateQty,
  onRemoveItem,
  couponCode,
  onChangeCouponCode,
  promos,
  onProceedToCheckout,
}: CartDrawerProps) {
  const [couponInput, setCouponInput] = useState(couponCode);
  const [quote, setQuote] = useState<ServerQuote | null>(null);
  const [loadingQuote, setLoadingQuote] = useState(false);
  const [quoteError, setQuoteError] = useState<string | null>(null);

  useEffect(() => {
    setCouponInput(couponCode);
  }, [couponCode]);

  useEffect(() => {
    if (!isOpen) return;
    if (!items.length) {
      setQuote(null);
      setQuoteError(null);
      return;
    }

    let cancelled = false;
    setLoadingQuote(true);
    setQuoteError(null);

    fetch('/api/cart/quote', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: items.map((item) => ({
          productId: item.productId,
          designId: item.designId ?? null,
          shape: item.shape ?? null,
          length: item.length ?? null,
          sizingMode: item.sizingMode ?? null,
          standardSize: item.standardSize ?? null,
          leftHandJson: item.leftHandJson ?? null,
          rightHandJson: item.rightHandJson ?? null,
          quantity: item.quantity,
        })),
        couponCode: couponCode || null,
      }),
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Unable to verify bag prices.');
        return data as ServerQuote;
      })
      .then((data) => {
        if (!cancelled) setQuote(data);
      })
      .catch((err) => {
        if (!cancelled) setQuoteError(err instanceof Error ? err.message : 'Unable to quote cart.');
      })
      .finally(() => {
        if (!cancelled) setLoadingQuote(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, items, couponCode]);

  if (!isOpen) return null;

  const subtotal = quote?.subtotalInr ?? items.reduce((s, i) => s + i.estimatedUnitPriceInr * i.quantity, 0);
  const freeShipRemaining = Math.max(0, FREE_SHIPPING_THRESHOLD_INR - (subtotal - (quote?.discountInr ?? 0)));

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/35 backdrop-blur-[2px]">
      <div className="w-full max-w-md bg-[#F6E3E6] h-full flex flex-col border-l border-[#D7B4B4] shadow-2xl">
        {/* Header */}
        <div className="px-6 py-5 bg-[#FFF8F7] border-b border-[#D7B4B4] flex items-center justify-between">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#3E211D]">Your Atelier Bag</h2>
            <p className="text-xs text-[#6E4443]">
              {items.reduce((acc, i) => acc + i.quantity, 0)} item(s) · Server-verified pricing
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close bag"
            className="p-2 rounded-lg text-[#6E4443] hover:text-[#3E211D] hover:bg-[#EDD0D8]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Free shipping progress */}
        {items.length > 0 && (
          <div className="px-6 py-2.5 bg-[#EDD0D8] border-b border-[#D7B4B4] text-xs text-[#3E211D]">
            {freeShipRemaining === 0 ? (
              <span>You unlocked complimentary express atelier shipping.</span>
            ) : (
              <span>
                Add <strong className="font-mono-tabular">₹{freeShipRemaining}</strong> more for
                complimentary shipping.
              </span>
            )}
          </div>
        )}

        {/* Item List */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {items.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <ShoppingBag className="w-10 h-10 text-[#9E6C6C] mx-auto" />
              <h3 className="font-display text-2xl font-semibold text-[#3E211D]">
                Your bag is empty
              </h3>
              <p className="text-sm text-[#6E4443] max-w-xs mx-auto">
                Customize a bespoke 10-nail set in our studio or explore ready-to-wear favorites.
              </p>
            </div>
          ) : (
            items.map((item, idx) => {
              const serverLine = quote?.items[idx];
              const unitPrice = serverLine?.unitPriceInr ?? item.estimatedUnitPriceInr;
              return (
                <div
                  key={item.localId}
                  className="bg-[#FFF8F7] border border-[#D7B4B4] rounded-xl p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      {item.designColors && (
                        <div
                          className="w-10 h-10 rounded-lg shrink-0 border border-black/10 mt-0.5"
                          style={{
                            background: `linear-gradient(135deg, ${item.designColors.primary}, ${item.designColors.secondary})`,
                          }}
                        />
                      )}
                      <div className="min-w-0">
                        <h4 className="text-sm font-semibold text-[#3E211D] truncate">
                          {item.designName ? `${item.designName} Press-On Set` : item.productName}
                        </h4>
                        {item.shape && item.length && (
                          <p className="text-xs text-[#6E4443] mt-0.5">
                            {item.shape} · {item.length} ·{' '}
                            {item.sizingMode === 'STANDARD'
                              ? `Size ${item.standardSize}`
                              : 'Custom 10-Finger'}
                          </p>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveItem(item.localId)}
                      aria-label="Remove item"
                      className="text-[#87585A] hover:text-[#9E1B32] p-1"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-[#EDD0D8]">
                    <div className="inline-flex items-center border border-[#BD8F8E] rounded-lg bg-[#F6E3E6]">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.localId, -1)}
                        className="p-1.5 text-[#3E211D] hover:bg-[#FFF8F7] rounded-l-lg"
                        aria-label="Decrease quantity"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="px-3 text-xs font-mono-tabular font-medium">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.localId, 1)}
                        className="p-1.5 text-[#3E211D] hover:bg-[#FFF8F7] rounded-r-lg"
                        aria-label="Increase quantity"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <span className="font-mono-tabular text-sm font-semibold text-[#3E211D]">
                      ₹{(unitPrice * item.quantity).toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer Totals & Checkout */}
        {items.length > 0 && (
          <div className="p-6 bg-[#FFF8F7] border-t border-[#D7B4B4] space-y-4">
            {/* Promo Code Form */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onChangeCouponCode(couponInput.trim().toUpperCase());
              }}
              className="flex gap-2"
            >
              <div className="relative flex-1">
                <Tag className="w-3.5 h-3.5 text-[#87585A] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  placeholder="Promo code (e.g. WHIMSY15)"
                  className="w-full pl-8 pr-3 py-2 text-xs border border-[#BD8F8E] rounded-lg focus:outline-none focus:border-[#6B273A] uppercase font-mono-tabular"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold rounded-lg border border-[#BD8F8E] hover:border-[#6B273A] hover:text-[#6B273A] transition-colors whitespace-nowrap shrink-0"
              >
                Apply
              </button>
            </form>

            {promos.length > 0 && !quote?.appliedCoupon && (
              <div className="flex flex-wrap gap-2 text-[11px] text-[#6E4443]">
                <span>Available:</span>
                {promos.slice(0, 3).map((p) => (
                  <button
                    key={p.code}
                    type="button"
                    onClick={() => {
                      setCouponInput(p.code);
                      onChangeCouponCode(p.code);
                    }}
                    className="font-mono-tabular text-[#6B273A] hover:underline"
                  >
                    {p.code}
                  </button>
                ))}
              </div>
            )}

            {quote?.couponError && (
              <p className="text-xs text-[#9E1B32]">{quote.couponError}</p>
            )}
            {quote?.appliedCoupon && (
              <div className="flex items-center justify-between text-xs text-[#2B6B46]">
                <span>
                  Applied {quote.appliedCoupon.code}: {quote.appliedCoupon.description}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setCouponInput('');
                    onChangeCouponCode('');
                  }}
                  className="underline"
                >
                  Remove
                </button>
              </div>
            )}

            {quoteError && <p className="text-xs text-[#9E1B32]">{quoteError}</p>}

            <div className="space-y-1.5 text-sm border-t border-[#D7B4B4] pt-3">
              <div className="flex justify-between text-[#6E4443]">
                <span>Subtotal</span>
                <span className="font-mono-tabular text-[#3E211D]">
                  ₹{(quote?.subtotalInr ?? subtotal).toLocaleString('en-IN')}
                </span>
              </div>
              {(quote?.discountInr ?? 0) > 0 && (
                <div className="flex justify-between text-[#2B6B46]">
                  <span>Promo Discount</span>
                  <span className="font-mono-tabular">
                    -₹{quote!.discountInr.toLocaleString('en-IN')}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-[#6E4443]">
                <span>Atelier Shipping</span>
                <span className="font-mono-tabular text-[#3E211D]">
                  {quote?.shippingInr === 0 ? 'FREE' : `₹${quote?.shippingInr ?? 99}`}
                </span>
              </div>
              <div className="flex justify-between text-base font-semibold text-[#3E211D] pt-1.5 border-t border-[#D7B4B4]">
                <span>Total</span>
                <span className="font-mono-tabular">
                  {loadingQuote
                    ? 'Calculating...'
                    : `₹${(quote?.totalInr ?? subtotal).toLocaleString('en-IN')}`}
                </span>
              </div>
            </div>

            <button
              type="button"
              disabled={loadingQuote || !quote}
              onClick={() => quote && onProceedToCheckout(quote)}
              className="w-full py-3 rounded-xl bg-[#6B273A] text-white text-sm font-semibold hover:bg-[#4B1927] disabled:opacity-50 transition-colors"
            >
              Proceed to Checkout
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
