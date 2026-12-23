import { useState, type FormEvent } from 'react';
import { CheckCircle2, CreditCard, Lock, ShieldCheck, X } from 'lucide-react';
import { optionalAuthFetch } from '../lib/firebase.ts';
import type { CartItem, OrderRecord, ServerQuote, UserProfile } from '../types/whimsy.ts';

interface CheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  items: CartItem[];
  quote: ServerQuote | null;
  couponCode: string;
  currentUser: UserProfile | null;
  onOrderComplete: (order: OrderRecord) => void;
  onTrackOrder: (orderNumber: string, email: string) => void;
}

interface RazorpayCheckoutResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

async function loadRazorpayScript(): Promise<boolean> {
  if (window.Razorpay) return true;
  return new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export function CheckoutModal({
  isOpen,
  onClose,
  items,
  quote,
  couponCode,
  currentUser,
  onOrderComplete,
  onTrackOrder,
}: CheckoutModalProps) {
  const [customerName, setCustomerName] = useState(currentUser?.displayName ?? '');
  const [customerEmail, setCustomerEmail] = useState(currentUser?.email ?? '');
  const [customerPhone, setCustomerPhone] = useState(currentUser?.phone ?? '');
  const [line1, setLine1] = useState('');
  const [line2, setLine2] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [notes, setNotes] = useState('');

  const [step, setStep] = useState<'shipping' | 'razorpay_sim' | 'confirmed'>('shipping');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingRazorpay, setPendingRazorpay] = useState<{
    orderNumber: string;
    razorpayOrderId: string;
    totalInr: number;
  } | null>(null);
  const [simMethod, setSimMethod] = useState<'UPI' | 'Card' | 'Netbanking'>('UPI');
  const [confirmedOrder, setConfirmedOrder] = useState<OrderRecord | null>(null);

  if (!isOpen || !quote) return null;

  const handleStartCheckout = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const res = await optionalAuthFetch('/api/payments/razorpay/order', {
        method: 'POST',
        body: JSON.stringify({
          customerName,
          customerEmail,
          customerPhone,
          shippingAddress: {
            line1,
            line2,
            city,
            state: stateName,
            postalCode,
            country: 'India',
          },
          items: items.map((i) => ({
            productId: i.productId,
            designId: i.designId ?? null,
            shape: i.shape ?? null,
            length: i.length ?? null,
            sizingMode: i.sizingMode ?? null,
            standardSize: i.standardSize ?? null,
            leftHandJson: i.leftHandJson ?? null,
            rightHandJson: i.rightHandJson ?? null,
            quantity: i.quantity,
          })),
          couponCode: couponCode || null,
          notes: notes || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Unable to initialize Razorpay order.');
      }

      if (data.mode === 'razorpay' && data.keyId) {
        const loaded = await loadRazorpayScript();
        if (!loaded || !window.Razorpay) {
          throw new Error('Could not load Razorpay Checkout script.');
        }

        const rzp = new window.Razorpay({
          key: data.keyId,
          amount: data.amountPaise,
          currency: data.currency,
          name: 'Whimsy Nails',
          description: `Atelier Order ${data.orderNumber}`,
          order_id: data.razorpayOrderId,
          prefill: {
            name: customerName,
            email: customerEmail,
            contact: customerPhone,
          },
          theme: { color: '#6B273A' },
          handler: async (response: RazorpayCheckoutResponse) => {
            try {
              const verifyRes = await fetch('/api/payments/razorpay/verify', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  orderNumber: data.orderNumber,
                  ...response,
                }),
              });
              const verifyData = await verifyRes.json();
              if (!verifyRes.ok) throw new Error(verifyData.error || 'Payment verification failed.');
              setConfirmedOrder(verifyData.order);
              setStep('confirmed');
              onOrderComplete(verifyData.order);
            } catch (err) {
              setError(err instanceof Error ? err.message : 'Verification failed.');
            }
          },
        });
        rzp.open();
      } else {
        setPendingRazorpay({
          orderNumber: data.orderNumber,
          razorpayOrderId: data.razorpayOrderId,
          totalInr: data.totalInr,
        });
        setStep('razorpay_sim');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Checkout failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSimulatedPayment = async (outcome: 'success' | 'failure') => {
    if (!pendingRazorpay) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch('/api/payments/razorpay/simulate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderNumber: pendingRazorpay.orderNumber,
          razorpayOrderId: pendingRazorpay.razorpayOrderId,
          outcome,
          method: simMethod,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Payment simulation failed.');
      }
      setConfirmedOrder(data.order);
      setStep('confirmed');
      onOrderComplete(data.order);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Payment did not complete.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-[2px]">
      <div className="w-full max-w-2xl bg-[#F6E3E6] rounded-2xl border border-[#D7B4B4] shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="px-6 py-5 bg-[#FFF8F7] border-b border-[#D7B4B4] flex items-center justify-between sticky top-0 z-10">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#3E211D]">
              {step === 'confirmed'
                ? 'Order Confirmed'
                : step === 'razorpay_sim'
                  ? 'Razorpay Checkout'
                  : 'Atelier Checkout'}
            </h2>
            <p className="text-xs text-[#6E4443]">
              Secured server-verified pricing · Razorpay INR Checkout
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close checkout"
            className="p-2 rounded-lg text-[#6E4443] hover:text-[#3E211D]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6">
          {error && (
            <div className="mb-4 p-3 rounded-xl bg-[#FDF2F4] border border-[#E7B6C0] text-xs text-[#9E1B32]">
              {error}
            </div>
          )}

          {step === 'shipping' && (
            <form onSubmit={handleStartCheckout} className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#3E211D]">Full Name</span>
                  <input
                    required
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Ananya Kapoor"
                    className="w-full px-3 py-2.5 text-sm bg-[#FFF8F7] border border-[#BD8F8E] rounded-xl focus:outline-none focus:border-[#6B273A]"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#3E211D]">Email Address</span>
                  <input
                    required
                    type="email"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="ananya@example.com"
                    className="w-full px-3 py-2.5 text-sm bg-[#FFF8F7] border border-[#BD8F8E] rounded-xl focus:outline-none focus:border-[#6B273A]"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#3E211D]">Mobile Phone</span>
                  <input
                    required
                    type="tel"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="+91 98201 44210"
                    className="w-full px-3 py-2.5 text-sm bg-[#FFF8F7] border border-[#BD8F8E] rounded-xl focus:outline-none focus:border-[#6B273A]"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#3E211D]">PIN / Postal Code</span>
                  <input
                    required
                    type="text"
                    value={postalCode}
                    onChange={(e) => setPostalCode(e.target.value)}
                    placeholder="400050"
                    className="w-full px-3 py-2.5 text-sm bg-[#FFF8F7] border border-[#BD8F8E] rounded-xl focus:outline-none focus:border-[#6B273A]"
                  />
                </label>
              </div>

              <div className="space-y-4">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#3E211D]">Street Address</span>
                  <input
                    required
                    type="text"
                    value={line1}
                    onChange={(e) => setLine1(e.target.value)}
                    placeholder="402 Rose Villa, Pali Hill"
                    className="w-full px-3 py-2.5 text-sm bg-[#FFF8F7] border border-[#BD8F8E] rounded-xl focus:outline-none focus:border-[#6B273A]"
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-[#3E211D]">Landmark (Optional)</span>
                    <input
                      type="text"
                      value={line2}
                      onChange={(e) => setLine2(e.target.value)}
                      placeholder="Bandra West"
                      className="w-full px-3 py-2.5 text-sm bg-[#FFF8F7] border border-[#BD8F8E] rounded-xl focus:outline-none focus:border-[#6B273A]"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-[#3E211D]">City</span>
                    <input
                      required
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="Mumbai"
                      className="w-full px-3 py-2.5 text-sm bg-[#FFF8F7] border border-[#BD8F8E] rounded-xl focus:outline-none focus:border-[#6B273A]"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-[#3E211D]">State</span>
                    <input
                      required
                      type="text"
                      value={stateName}
                      onChange={(e) => setStateName(e.target.value)}
                      placeholder="Maharashtra"
                      className="w-full px-3 py-2.5 text-sm bg-[#FFF8F7] border border-[#BD8F8E] rounded-xl focus:outline-none focus:border-[#6B273A]"
                    />
                  </label>
                </div>

                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#3E211D]">
                    Studio Notes (Optional)
                  </span>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Extra glossy finish, gift message, etc."
                    className="w-full px-3 py-2.5 text-sm bg-[#FFF8F7] border border-[#BD8F8E] rounded-xl focus:outline-none focus:border-[#6B273A]"
                  />
                </label>
              </div>

              <div className="bg-[#FFF8F7] border border-[#D7B4B4] rounded-xl p-4 space-y-2 text-sm">
                <div className="flex justify-between text-[#6E4443]">
                  <span>Items ({quote.items.length})</span>
                  <span className="font-mono-tabular">₹{quote.subtotalInr.toLocaleString('en-IN')}</span>
                </div>
                {quote.discountInr > 0 && (
                  <div className="flex justify-between text-[#2B6B46]">
                    <span>Promo ({quote.appliedCoupon?.code})</span>
                    <span className="font-mono-tabular">-₹{quote.discountInr.toLocaleString('en-IN')}</span>
                  </div>
                )}
                <div className="flex justify-between text-[#6E4443]">
                  <span>Shipping</span>
                  <span className="font-mono-tabular">
                    {quote.shippingInr === 0 ? 'FREE' : `₹${quote.shippingInr}`}
                  </span>
                </div>
                <div className="flex justify-between font-semibold text-[#3E211D] pt-2 border-t border-[#D7B4B4]">
                  <span>Payable via Razorpay</span>
                  <span className="font-mono-tabular text-base text-[#6B273A]">
                    ₹{quote.totalInr.toLocaleString('en-IN')}
                  </span>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3.5 rounded-xl bg-[#6B273A] text-white text-sm font-semibold hover:bg-[#4B1927] disabled:opacity-60 inline-flex items-center justify-center gap-2 transition-colors"
              >
                <Lock className="w-4 h-4" />
                {submitting
                  ? 'Initializing Razorpay Order...'
                  : `Pay ₹${quote.totalInr.toLocaleString('en-IN')} with Razorpay`}
              </button>
            </form>
          )}

          {step === 'razorpay_sim' && pendingRazorpay && (
            <div className="bg-[#FFF8F7] border border-[#D7B4B4] rounded-2xl p-6 space-y-6">
              <div className="flex items-center justify-between border-b border-[#D7B4B4] pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#6B273A] text-white flex items-center justify-center">
                    <CreditCard className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-[#3E211D]">
                      Razorpay Test Mode Gateway
                    </div>
                    <div className="font-mono-tabular text-xs text-[#6E4443]">
                      {pendingRazorpay.orderNumber} · {pendingRazorpay.razorpayOrderId}
                    </div>
                  </div>
                </div>
                <div className="font-mono-tabular text-xl font-semibold text-[#6B273A]">
                  ₹{pendingRazorpay.totalInr.toLocaleString('en-IN')}
                </div>
              </div>

              <div className="space-y-3">
                <p className="text-xs font-medium text-[#6E4443]">
                  Select a test payment method to verify the end-to-end order flow:
                </p>
                <div className="grid grid-cols-3 gap-3">
                  {(['UPI', 'Card', 'Netbanking'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setSimMethod(m)}
                      className={`py-3 px-4 rounded-xl border text-xs font-semibold transition-colors ${
                        simMethod === m
                          ? 'border-[#6B273A] bg-[#F3D6DE] text-[#6B273A]'
                          : 'border-[#D7B4B4] text-[#3E211D]'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleSimulatedPayment('success')}
                  className="flex-1 py-3 rounded-xl bg-[#6B273A] text-white text-sm font-semibold hover:bg-[#4B1927] disabled:opacity-50 inline-flex items-center justify-center gap-2"
                >
                  <ShieldCheck className="w-4 h-4" />
                  {submitting ? 'Confirming...' : `Complete ${simMethod} Test Payment`}
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleSimulatedPayment('failure')}
                  className="px-4 py-3 rounded-xl border border-[#BD8F8E] text-sm font-medium text-[#6E4443] hover:text-[#9E1B32]"
                >
                  Simulate Decline
                </button>
              </div>
            </div>
          )}

          {step === 'confirmed' && confirmedOrder && (
            <div className="bg-[#FFF8F7] border border-[#D7B4B4] rounded-2xl p-6 sm:p-8 text-center space-y-5">
              <CheckCircle2 className="w-12 h-12 text-[#2B6B46] mx-auto" />
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-[#2B6B46]">
                  Payment Verified · Order Confirmed
                </p>
                <h3 className="font-display text-3xl font-semibold text-[#3E211D] mt-1">
                  Thank you, {confirmedOrder.customerName}
                </h3>
                <p className="text-sm text-[#6E4443] mt-2">
                  Your order{' '}
                  <strong className="font-mono-tabular text-[#3E211D]">
                    {confirmedOrder.orderNumber}
                  </strong>{' '}
                  is now queued for our nail artists.
                </p>
              </div>

              <div className="bg-[#F6E3E6] border border-[#D7B4B4] rounded-xl p-4 text-left text-xs space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-[#6E4443]">Order Number</span>
                  <span className="font-mono-tabular font-semibold">{confirmedOrder.orderNumber}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#6E4443]">Payment Reference</span>
                  <span className="font-mono-tabular">{confirmedOrder.razorpayPaymentId}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#6E4443]">Amount Paid</span>
                  <span className="font-mono-tabular font-semibold text-[#6B273A]">
                    ₹{confirmedOrder.totalInr.toLocaleString('en-IN')}
                  </span>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
                <button
                  type="button"
                  onClick={() => {
                    onTrackOrder(confirmedOrder.orderNumber, confirmedOrder.customerEmail);
                    onClose();
                  }}
                  className="px-6 py-3 rounded-xl bg-[#6B273A] text-white text-sm font-semibold hover:bg-[#4B1927]"
                >
                  Track This Order
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-6 py-3 rounded-xl border border-[#BD8F8E] text-sm font-medium text-[#3E211D]"
                >
                  Return to Storefront
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
