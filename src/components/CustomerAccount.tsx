import { useState, type FormEvent } from 'react';
import { Bookmark, LogIn, LogOut, Package, Ruler, Trash2, User } from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import { FINGER_KEYS, type HandMeasurements } from '../shared/nailOptions.ts';
import type {
  OrderRecord,
  SavedMeasurement,
  SavedNailSet,
  UserProfile,
} from '../types/whimsy.ts';

interface CustomerAccountProps {
  currentUser: UserProfile | null;
  authLoading: boolean;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onProfileUpdated: (user: UserProfile) => void;
  measurements: SavedMeasurement[];
  savedSets: SavedNailSet[];
  orders: OrderRecord[];
  onRefreshAccount: () => Promise<void>;
  onLoadSetIntoBuilder: (set: SavedNailSet) => void;
  onTrackOrder: (orderNumber: string, email: string) => void;
}

export function CustomerAccount({
  currentUser,
  authLoading,
  onSignIn,
  onSignOut,
  onProfileUpdated,
  measurements,
  savedSets,
  orders,
  onRefreshAccount,
  onLoadSetIntoBuilder,
  onTrackOrder,
}: CustomerAccountProps) {
  const [tab, setTab] = useState<'measurements' | 'sets' | 'orders' | 'profile'>('measurements');
  const [newLabel, setNewLabel] = useState('');
  const [leftHand, setLeftHand] = useState<HandMeasurements>({
    thumb: 15,
    index: 11.5,
    middle: 12.5,
    ring: 11.5,
    pinky: 9,
  });
  const [rightHand, setRightHand] = useState<HandMeasurements>({
    thumb: 15,
    index: 11.5,
    middle: 12.5,
    ring: 11.5,
    pinky: 9,
  });
  const [displayName, setDisplayName] = useState(currentUser?.displayName ?? '');
  const [phone, setPhone] = useState(currentUser?.phone ?? '');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (authLoading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center text-sm text-[#6E4443]">
        Loading your Whimsy Nails account...
      </div>
    );
  }

  if (!currentUser) {
    return (
      <section className="max-w-xl mx-auto px-4 py-16">
        <div className="bg-[#FFF8F7] border border-[#D7B4B4] rounded-2xl p-8 text-center space-y-5">
          <User className="w-10 h-10 text-[#6B273A] mx-auto" />
          <div className="space-y-2">
            <h1 className="font-display text-3xl font-semibold text-[#3E211D]">
              Sign in to your Nail Wardrobe
            </h1>
            <p className="text-sm text-[#6E4443]">
              Save your 10-finger nail bed measurements, bookmark custom sets for instant reordering,
              and track your studio orders.
            </p>
          </div>
          <button
            type="button"
            onClick={onSignIn}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#6B273A] text-white text-sm font-semibold hover:bg-[#4B1927] transition-colors"
          >
            <LogIn className="w-4 h-4" />
            Continue with Google
          </button>
        </div>
      </section>
    );
  }

  const handleSaveMeasurement = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setStatusMessage(null);
    try {
      const res = await authFetch('/api/measurements', {
        method: 'POST',
        body: JSON.stringify({
          label: newLabel.trim(),
          sizingMode: 'CUSTOM',
          leftHandJson: leftHand,
          rightHandJson: rightHand,
          isDefault: measurements.length === 0,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save measurements.');
      setNewLabel('');
      setStatusMessage('Measurement profile saved.');
      await onRefreshAccount();
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Unable to save.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteMeasurement = async (id: number) => {
    setBusy(true);
    try {
      await authFetch(`/api/measurements/${id}`, { method: 'DELETE' });
      await onRefreshAccount();
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteSavedSet = async (id: number) => {
    setBusy(true);
    try {
      await authFetch(`/api/saved-sets/${id}`, { method: 'DELETE' });
      await onRefreshAccount();
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateProfile = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setStatusMessage(null);
    try {
      const res = await authFetch('/api/auth/me', {
        method: 'PATCH',
        body: JSON.stringify({
          displayName: displayName || currentUser.displayName,
          phone: phone || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update profile.');
      onProfileUpdated(data.user);
      setStatusMessage('Profile details updated.');
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#D7B4B4] pb-6">
        <div>
          <p className="text-xs font-medium text-[#6B273A] uppercase tracking-wide">
            {currentUser.role === 'ADMIN' ? 'Atelier Administrator' : 'Whimsy Member'}
          </p>
          <h1 className="font-display text-4xl font-semibold text-[#3E211D] mt-1">
            {currentUser.displayName}
          </h1>
          <p className="text-sm text-[#6E4443]">{currentUser.email}</p>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#BD8F8E] text-xs font-medium text-[#3E211D] hover:border-[#6B273A] whitespace-nowrap shrink-0"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign Out
        </button>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EDD0D8] rounded-xl w-fit">
        {(
          [
            { id: 'measurements', label: `Measurements (${measurements.length})`, icon: Ruler },
            { id: 'sets', label: `Saved Nail Sets (${savedSets.length})`, icon: Bookmark },
            { id: 'orders', label: `Orders (${orders.length})`, icon: Package },
            { id: 'profile', label: 'Profile', icon: User },
          ] as const
        ).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              tab === id ? 'bg-[#FFF8F7] text-[#3E211D] shadow-xs' : 'text-[#6E4443] hover:text-[#3E211D]'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            {label}
          </button>
        ))}
      </div>

      {statusMessage && (
        <div className="p-3 rounded-xl bg-[#FFF8F7] border border-[#BD8F8E] text-xs text-[#6B273A]">
          {statusMessage}
        </div>
      )}

      {tab === 'measurements' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-6 space-y-4">
            <h2 className="font-display text-2xl font-semibold text-[#3E211D]">
              Saved Fit Profiles
            </h2>
            {measurements.length === 0 ? (
              <div className="bg-[#FFF8F7] border border-[#D7B4B4] rounded-2xl p-6 text-sm text-[#6E4443]">
                No saved measurements yet. Add your 10-finger millimeter widths to unlock 1-click
                custom ordering.
              </div>
            ) : (
              measurements.map((m) => (
                <div
                  key={m.id}
                  className="bg-[#FFF8F7] border border-[#D7B4B4] rounded-2xl p-5 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-semibold text-[#3E211D]">{m.label}</h3>
                      <span className="text-xs text-[#6E4443]">
                        {m.sizingMode} {m.isDefault ? '· Default Fit' : ''}
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleDeleteMeasurement(m.id)}
                      className="p-1.5 text-[#87585A] hover:text-[#9E1B32]"
                      aria-label="Delete measurement profile"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="text-xs font-mono-tabular text-[#6E4443] space-y-1">
                    <div>
                      L: {FINGER_KEYS.map((f) => `${m.leftHandJson[f.key]}`).join(' / ')} mm
                    </div>
                    <div>
                      R: {FINGER_KEYS.map((f) => `${m.rightHandJson[f.key]}`).join(' / ')} mm
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={handleSaveMeasurement}
            className="lg:col-span-6 bg-[#FFF8F7] border border-[#D7B4B4] rounded-2xl p-6 space-y-4 h-fit"
          >
            <h2 className="font-display text-2xl font-semibold text-[#3E211D]">
              Add Measurement Profile
            </h2>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#3E211D]">Profile Label</span>
              <input
                required
                type="text"
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                placeholder="My Everyday Almond Fit"
                className="w-full px-3 py-2 text-sm border border-[#BD8F8E] rounded-xl focus:outline-none focus:border-[#6B273A]"
              />
            </label>

            <div className="space-y-3">
              <div className="text-xs font-semibold text-[#3E211D]">Left Hand (mm)</div>
              <div className="grid grid-cols-5 gap-2">
                {FINGER_KEYS.map(({ key, label }) => (
                  <label key={key} className="block space-y-1">
                    <span className="text-[11px] text-[#6E4443]">{label}</span>
                    <input
                      type="number"
                      step="0.5"
                      min="6"
                      max="22"
                      value={leftHand[key]}
                      onChange={(e) =>
                        setLeftHand({ ...leftHand, [key]: Number(e.target.value) || 10 })
                      }
                      className="w-full px-2 py-1.5 text-xs font-mono-tabular border border-[#BD8F8E] rounded-lg"
                    />
                  </label>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              <div className="text-xs font-semibold text-[#3E211D]">Right Hand (mm)</div>
              <div className="grid grid-cols-5 gap-2">
                {FINGER_KEYS.map(({ key, label }) => (
                  <label key={key} className="block space-y-1">
                    <span className="text-[11px] text-[#6E4443]">{label}</span>
                    <input
                      type="number"
                      step="0.5"
                      min="6"
                      max="22"
                      value={rightHand[key]}
                      onChange={(e) =>
                        setRightHand({ ...rightHand, [key]: Number(e.target.value) || 10 })
                      }
                      className="w-full px-2 py-1.5 text-xs font-mono-tabular border border-[#BD8F8E] rounded-lg"
                    />
                  </label>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 rounded-xl bg-[#6B273A] text-white text-sm font-semibold hover:bg-[#4B1927]"
            >
              Save Profile
            </button>
          </form>
        </div>
      )}

      {tab === 'sets' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {savedSets.length === 0 ? (
            <div className="md:col-span-2 bg-[#FFF8F7] border border-[#D7B4B4] rounded-2xl p-8 text-center text-sm text-[#6E4443]">
              No saved nail sets yet. Use &ldquo;Save Set&rdquo; in the Custom Studio Builder to
              bookmark combinations here.
            </div>
          ) : (
            savedSets.map((s) => (
              <div
                key={s.id}
                className="bg-[#FFF8F7] border border-[#D7B4B4] rounded-2xl p-5 flex items-start justify-between gap-4"
              >
                <div className="flex items-start gap-3.5">
                  <div
                    className="w-12 h-12 rounded-xl shrink-0 border border-black/10"
                    style={{
                      background: `linear-gradient(135deg, ${s.primaryColor}, ${s.secondaryColor})`,
                    }}
                  />
                  <div>
                    <h3 className="text-sm font-semibold text-[#3E211D]">{s.title}</h3>
                    <p className="text-xs text-[#6E4443] mt-0.5">
                      {s.designName} · {s.shape} · {s.length}
                    </p>
                    <p className="text-[11px] text-[#87585A] mt-1">
                      Sizing: {s.sizingMode === 'STANDARD' ? `Standard ${s.standardSize}` : 'Custom 10'}
                    </p>
                    <button
                      type="button"
                      onClick={() => onLoadSetIntoBuilder(s)}
                      className="mt-3 text-xs font-semibold text-[#6B273A] hover:underline"
                    >
                      Open in Studio Builder
                    </button>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleDeleteSavedSet(s.id)}
                  className="p-1.5 text-[#87585A] hover:text-[#9E1B32]"
                  aria-label="Delete saved set"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'orders' && (
        <div className="space-y-4">
          {orders.length === 0 ? (
            <div className="bg-[#FFF8F7] border border-[#D7B4B4] rounded-2xl p-8 text-center text-sm text-[#6E4443]">
              You haven&rsquo;t placed an order while signed in yet.
            </div>
          ) : (
            orders.map((order) => (
              <div
                key={order.id}
                className="bg-[#FFF8F7] border border-[#D7B4B4] rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4"
              >
                <div>
                  <div className="font-mono-tabular text-xs font-semibold text-[#6B273A]">
                    {order.orderNumber}
                  </div>
                  <div className="text-sm font-semibold text-[#3E211D] mt-0.5">
                    {order.items.map((i) => i.designName || i.itemName).join(', ')}
                  </div>
                  <div className="text-xs text-[#6E4443] mt-0.5">
                    Status: {order.status} · Payment: {order.paymentStatus}
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <span className="font-mono-tabular text-sm font-semibold text-[#3E211D]">
                    ₹{order.totalInr.toLocaleString('en-IN')}
                  </span>
                  <button
                    type="button"
                    onClick={() => onTrackOrder(order.orderNumber, order.customerEmail)}
                    className="px-3.5 py-2 rounded-xl border border-[#BD8F8E] text-xs font-medium hover:border-[#6B273A] hover:text-[#6B273A]"
                  >
                    Track Details
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'profile' && (
        <form
          onSubmit={handleUpdateProfile}
          className="bg-[#FFF8F7] border border-[#D7B4B4] rounded-2xl p-6 max-w-md space-y-4"
        >
          <h2 className="font-display text-2xl font-semibold text-[#3E211D]">Account Details</h2>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-[#3E211D]">Display Name</span>
            <input
              required
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#BD8F8E] rounded-xl"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-[#3E211D]">Phone Number</span>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98201 44210"
              className="w-full px-3 py-2 text-sm border border-[#BD8F8E] rounded-xl"
            />
          </label>
          <button
            type="submit"
            disabled={busy}
            className="px-5 py-2.5 rounded-xl bg-[#6B273A] text-white text-sm font-semibold hover:bg-[#4B1927]"
          >
            Save Profile
          </button>
        </form>
      )}
    </section>
  );
}
