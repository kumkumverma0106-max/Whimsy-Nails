import { useEffect, useState, type FormEvent } from 'react';
import { Package, Search, Truck } from 'lucide-react';
import {
  FINGER_KEYS,
  ORDER_STATUS_LABELS,
  ORDER_STATUS_STEPS,
  type OrderStatus,
} from '../shared/nailOptions.ts';
import type { OrderItemRecord } from '../types/whimsy.ts';

interface TrackedOrder {
  orderNumber: string;
  customerName: string;
  status: OrderStatus;
  paymentStatus: string;
  subtotalInr: number;
  discountInr: number;
  shippingInr: number;
  totalInr: number;
  trackingCode: string | null;
  shippingCity: string;
  shippingState: string;
  createdAt: string;
  updatedAt: string;
  items: OrderItemRecord[];
}

interface OrderTrackerProps {
  initialOrderNumber?: string;
  initialEmail?: string;
}

export function OrderTracker({ initialOrderNumber = '', initialEmail = '' }: OrderTrackerProps) {
  const [orderNumber, setOrderNumber] = useState(initialOrderNumber || 'WN-2026-1042');
  const [email, setEmail] = useState(initialEmail || 'ananya.kapoor@example.com');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [order, setOrder] = useState<TrackedOrder | null>(null);

  const performLookup = async (num: string, mail: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/orders/track?orderNumber=${encodeURIComponent(num)}&email=${encodeURIComponent(mail)}`,
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Order not found.');
      setOrder(data.order);
    } catch (err) {
      setOrder(null);
      setError(err instanceof Error ? err.message : 'Unable to find order.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialOrderNumber && initialEmail) {
      setOrderNumber(initialOrderNumber);
      setEmail(initialEmail);
      performLookup(initialOrderNumber, initialEmail);
    }
  }, [initialOrderNumber, initialEmail]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    performLookup(orderNumber, email);
  };

  const currentStepIdx = order
    ? ORDER_STATUS_STEPS.indexOf(order.status as (typeof ORDER_STATUS_STEPS)[number])
    : -1;

  return (
    <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="space-y-2">
        <p className="text-xs font-medium tracking-wide text-[#6E2547] uppercase">
          Atelier Order Tracking
        </p>
        <h1 className="font-display text-4xl font-semibold text-[#241A1E]">
          Follow your custom set from studio bench to doorstep
        </h1>
        <p className="text-sm text-[#6A5A60]">
          Try our sample order <span className="font-mono-tabular">WN-2026-1042</span> with{' '}
          <span className="font-mono-tabular">ananya.kapoor@example.com</span> or enter your own.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-[#E6DDD6] rounded-2xl p-6 grid grid-cols-1 sm:grid-cols-12 gap-4 items-end"
      >
        <label className="sm:col-span-5 block space-y-1">
          <span className="text-xs font-medium text-[#241A1E]">Order Number</span>
          <input
            required
            type="text"
            value={orderNumber}
            onChange={(e) => setOrderNumber(e.target.value)}
            placeholder="WN-2026-1042"
            className="w-full px-3.5 py-2.5 text-sm font-mono-tabular bg-[#FAF8F6] border border-[#D7CBC2] rounded-xl focus:outline-none focus:border-[#6E2547]"
          />
        </label>
        <label className="sm:col-span-5 block space-y-1">
          <span className="text-xs font-medium text-[#241A1E]">Order Email</span>
          <input
            required
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F6] border border-[#D7CBC2] rounded-xl focus:outline-none focus:border-[#6E2547]"
          />
        </label>
        <button
          type="submit"
          disabled={loading}
          className="sm:col-span-2 py-2.5 px-4 rounded-xl bg-[#6E2547] text-white text-sm font-semibold hover:bg-[#581C38] disabled:opacity-50 inline-flex items-center justify-center gap-2 whitespace-nowrap"
        >
          <Search className="w-4 h-4" />
          {loading ? 'Checking...' : 'Track'}
        </button>
      </form>

      {error && (
        <div className="p-4 rounded-xl bg-[#FDF2F4] border border-[#E7B6C0] text-sm text-[#9E1B32]">
          {error}
        </div>
      )}

      {order && (
        <div className="bg-white border border-[#E6DDD6] rounded-2xl p-6 sm:p-8 space-y-8">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E6DDD6] pb-6">
            <div>
              <div className="font-mono-tabular text-sm text-[#6E2547] font-medium">
                {order.orderNumber}
              </div>
              <h2 className="font-display text-3xl font-semibold text-[#241A1E] mt-1">
                {ORDER_STATUS_LABELS[order.status] ?? order.status}
              </h2>
              <p className="text-xs text-[#6A5A60] mt-1">
                {order.customerName} · Shipping to {order.shippingCity}, {order.shippingState}
              </p>
            </div>
            <div className="text-right space-y-1">
              <div className="font-mono-tabular text-lg font-semibold text-[#241A1E]">
                ₹{order.totalInr.toLocaleString('en-IN')}
              </div>
              <div className="text-xs text-[#6A5A60]">Payment: {order.paymentStatus}</div>
              {order.trackingCode && (
                <div className="inline-flex items-center gap-1.5 text-xs font-mono-tabular text-[#6E2547]">
                  <Truck className="w-3.5 h-3.5" />
                  AWB: {order.trackingCode}
                </div>
              )}
            </div>
          </div>

          {/* 6-step Progress */}
          {order.status === 'CANCELLED' ? (
            <div className="p-4 rounded-xl bg-[#FDF2F4] text-sm text-[#9E1B32]">
              This order has been cancelled. Contact studio support if you need assistance.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
              {ORDER_STATUS_STEPS.map((stepKey, idx) => {
                const completed = currentStepIdx >= idx;
                const isCurrent = currentStepIdx === idx;
                return (
                  <div
                    key={stepKey}
                    className={`p-3 rounded-xl border text-left space-y-1 ${
                      isCurrent
                        ? 'border-[#6E2547] bg-[#FAF4F6]'
                        : completed
                          ? 'border-[#D7CBC2] bg-[#FAF8F6]'
                          : 'border-[#EDE6E0] opacity-55'
                    }`}
                  >
                    <div className="font-mono-tabular text-[11px] text-[#6E2547]">
                      0{idx + 1}
                    </div>
                    <div className="text-xs font-medium text-[#241A1E]">
                      {ORDER_STATUS_LABELS[stepKey]}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Items Breakdown */}
          <div className="space-y-4">
            <h3 className="font-display text-2xl font-semibold text-[#241A1E] flex items-center gap-2">
              <Package className="w-5 h-5 text-[#6E2547]" />
              Order Specification
            </h3>
            <div className="divide-y divide-[#E6DDD6] border border-[#E6DDD6] rounded-xl">
              {order.items.map((item) => (
                <div key={item.id} className="p-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-sm font-semibold text-[#241A1E]">
                      {item.designName ? `${item.designName} · ${item.itemName}` : item.itemName}
                    </div>
                    <div className="font-mono-tabular text-sm font-medium text-[#241A1E]">
                      Qty {item.quantity} · ₹{item.lineTotalInr.toLocaleString('en-IN')}
                    </div>
                  </div>
                  {item.shape && item.length && (
                    <p className="text-xs text-[#6A5A60]">
                      Shape: {item.shape} · Length: {item.length} · Sizing:{' '}
                      {item.sizingMode === 'STANDARD'
                        ? `Standard ${item.standardSize}`
                        : 'Custom 10-Finger'}
                    </p>
                  )}
                  {item.leftHandJson && item.rightHandJson && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-[11px] font-mono-tabular text-[#6A5A60]">
                      <div>
                        L:{' '}
                        {FINGER_KEYS.map((f) => `${f.label[0]} ${item.leftHandJson![f.key]}`).join(
                          ' / ',
                        )}{' '}
                        mm
                      </div>
                      <div>
                        R:{' '}
                        {FINGER_KEYS.map((f) => `${f.label[0]} ${item.rightHandJson![f.key]}`).join(
                          ' / ',
                        )}{' '}
                        mm
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
