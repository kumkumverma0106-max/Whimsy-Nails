import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Boxes,
  Layers,
  PackageCheck,
  Palette,
  Plus,
  RefreshCw,
  Tag,
  Users,
} from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import {
  FINGER_KEYS,
  ORDER_STATUS_LABELS,
  ORDER_STATUS_STEPS,
  type OrderStatus,
} from '../shared/nailOptions.ts';
import type {
  CouponRecord,
  CustomerSummary,
  InventoryItemRecord,
  NailDesign,
  OrderRecord,
  Product,
} from '../types/whimsy.ts';

interface AdminDashboardProps {
  onCatalogMutated: () => void;
}

type AdminTab =
  | 'overview'
  | 'orders'
  | 'products'
  | 'designs'
  | 'inventory'
  | 'customers'
  | 'coupons';

export function AdminDashboard({ onCatalogMutated }: AdminDashboardProps) {
  const [tab, setTab] = useState<AdminTab>('overview');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [kpis, setKpis] = useState<{
    paidRevenueInr: number;
    totalOrders: number;
    activeOrdersCount: number;
    lowStockCount: number;
    totalCustomers: number;
    activeProductsCount: number;
    activeDesignsCount: number;
    activeCouponsCount: number;
  } | null>(null);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [designs, setDesigns] = useState<NailDesign[]>([]);
  const [inventory, setInventory] = useState<InventoryItemRecord[]>([]);
  const [customers, setCustomers] = useState<CustomerSummary[]>([]);
  const [coupons, setCoupons] = useState<CouponRecord[]>([]);

  // Form States
  const [newProd, setNewProd] = useState({
    slug: '',
    name: '',
    category: 'READY_SET' as Product['category'],
    description: '',
    basePriceInr: 1299,
    stockQty: 20,
  });
  const [newDesign, setNewDesign] = useState({
    slug: '',
    name: '',
    category: 'Glazed & Sheer',
    finish: 'Glossy',
    description: '',
    priceModifierInr: 150,
    primaryColor: '#E7B4C4',
    secondaryColor: '#D97F96',
    accentColor: '#FFFFFF',
    patternKey: 'milk_glaze',
  });
  const [newInventory, setNewInventory] = useState({
    sku: '',
    name: '',
    itemType: 'NAIL_TIP' as InventoryItemRecord['itemType'],
    shape: 'Almond',
    length: 'Medium',
    stockQty: 40,
    reorderLevel: 15,
  });
  const [newCoupon, setNewCoupon] = useState({
    code: '',
    description: '',
    discountType: 'PERCENT' as CouponRecord['discountType'],
    discountValue: 15,
    minOrderInr: 999,
    maxUses: 100,
  });

  const loadAllAdminData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ovRes, ordRes, prodRes, desRes, invRes, custRes, coupRes] = await Promise.all([
        authFetch('/api/admin/overview'),
        authFetch('/api/admin/orders'),
        authFetch('/api/admin/products'),
        authFetch('/api/admin/designs'),
        authFetch('/api/admin/inventory'),
        authFetch('/api/admin/customers'),
        authFetch('/api/admin/coupons'),
      ]);

      const [ov, ord, prod, des, inv, cust, coup] = await Promise.all([
        ovRes.json(),
        ordRes.json(),
        prodRes.json(),
        desRes.json(),
        invRes.json(),
        custRes.json(),
        coupRes.json(),
      ]);

      if (!ovRes.ok) throw new Error(ov.error || 'Admin access required.');

      setKpis(ov.kpis);
      setOrders(ord.orders ?? []);
      setProducts(prod.products ?? []);
      setDesigns(des.designs ?? []);
      setInventory(inv.inventory ?? []);
      setCustomers(cust.customers ?? []);
      setCoupons(coup.coupons ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load admin workspace.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAllAdminData();
  }, [loadAllAdminData]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(t);
  }, [toast]);

  const handleUpdateOrder = async (
    orderId: number,
    status: string,
    trackingCode: string | null,
  ) => {
    try {
      const res = await authFetch(`/api/admin/orders/${orderId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status, trackingCode }),
      });
      if (!res.ok) throw new Error('Order update failed.');
      setToast('Order fulfillment updated.');
      await loadAllAdminData();
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const handleCreateProduct = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const res = await authFetch('/api/admin/products', {
        method: 'POST',
        body: JSON.stringify(newProd),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to create product.');
      setNewProd({
        slug: '',
        name: '',
        category: 'READY_SET',
        description: '',
        basePriceInr: 1299,
        stockQty: 20,
      });
      setToast('Product added.');
      onCatalogMutated();
      await loadAllAdminData();
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'Failed.');
    }
  };

  const handleToggleProduct = async (p: Product) => {
    await authFetch(`/api/admin/products/${p.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive: !p.isActive }),
    });
    onCatalogMutated();
    await loadAllAdminData();
  };

  const handleRestockProduct = async (p: Product, delta: number) => {
    await authFetch(`/api/admin/products/${p.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ stockQty: Math.max(0, p.stockQty + delta) }),
    });
    onCatalogMutated();
    await loadAllAdminData();
  };

  const handleCreateDesign = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const res = await authFetch('/api/admin/designs', {
        method: 'POST',
        body: JSON.stringify(newDesign),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to add design.');
      setNewDesign({
        slug: '',
        name: '',
        category: 'Glazed & Sheer',
        finish: 'Glossy',
        description: '',
        priceModifierInr: 150,
        primaryColor: '#E7B4C4',
        secondaryColor: '#D97F96',
        accentColor: '#FFFFFF',
        patternKey: 'milk_glaze',
      });
      setToast('Design published to studio.');
      onCatalogMutated();
      await loadAllAdminData();
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'Failed.');
    }
  };

  const handleToggleDesign = async (d: NailDesign) => {
    await authFetch(`/api/admin/designs/${d.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive: !d.isActive }),
    });
    onCatalogMutated();
    await loadAllAdminData();
  };

  const handleCreateInventory = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const res = await authFetch('/api/admin/inventory', {
        method: 'POST',
        body: JSON.stringify(newInventory),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to add inventory item.');
      setNewInventory({
        sku: '',
        name: '',
        itemType: 'NAIL_TIP',
        shape: 'Almond',
        length: 'Medium',
        stockQty: 40,
        reorderLevel: 15,
      });
      setToast('Inventory SKU added.');
      await loadAllAdminData();
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'Failed.');
    }
  };

  const handleAdjustInventory = async (item: InventoryItemRecord, delta: number) => {
    await authFetch(`/api/admin/inventory/${item.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ stockQty: Math.max(0, item.stockQty + delta) }),
    });
    await loadAllAdminData();
  };

  const handleToggleCustomerRole = async (c: CustomerSummary) => {
    const nextRole = c.role === 'ADMIN' ? 'CUSTOMER' : 'ADMIN';
    const res = await authFetch(`/api/admin/customers/${c.id}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role: nextRole }),
    });
    const data = await res.json();
    if (!res.ok) {
      setToast(data.error || 'Unable to change role.');
      return;
    }
    setToast(`Updated ${c.displayName} to ${nextRole}.`);
    await loadAllAdminData();
  };

  const handleCreateCoupon = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const res = await authFetch('/api/admin/coupons', {
        method: 'POST',
        body: JSON.stringify(newCoupon),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to create coupon.');
      setNewCoupon({
        code: '',
        description: '',
        discountType: 'PERCENT',
        discountValue: 15,
        minOrderInr: 999,
        maxUses: 100,
      });
      setToast('Coupon created.');
      onCatalogMutated();
      await loadAllAdminData();
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'Failed.');
    }
  };

  const handleToggleCoupon = async (c: CouponRecord) => {
    await authFetch(`/api/admin/coupons/${c.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive: !c.isActive }),
    });
    onCatalogMutated();
    await loadAllAdminData();
  };

  if (loading && !kpis) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-16 text-center text-sm text-[#6E4443]">
        Loading Atelier Operations Hub...
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16">
        <div className="bg-[#FFF8F7] border border-[#E7B6C0] rounded-2xl p-8 text-center space-y-3">
          <h2 className="font-display text-3xl font-semibold text-[#3E211D]">
            Admin Access Required
          </h2>
          <p className="text-sm text-[#9E1B32]">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium tracking-wide text-[#6B273A] uppercase">
            Whimsy Atelier Operations
          </p>
          <h1 className="font-display text-4xl font-semibold text-[#3E211D] mt-1">
            Admin Management Hub
          </h1>
        </div>
        <button
          type="button"
          onClick={loadAllAdminData}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#BD8F8E] text-xs font-medium hover:border-[#6B273A] whitespace-nowrap shrink-0"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh Data
        </button>
      </div>

      {toast && (
        <div className="p-3 rounded-xl bg-[#FFF8F7] border border-[#6B273A] text-xs font-medium text-[#6B273A]">
          {toast}
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EDD0D8] rounded-xl w-fit">
        {(
          [
            { id: 'overview', label: 'Overview', icon: Layers },
            { id: 'orders', label: `Orders (${orders.length})`, icon: PackageCheck },
            { id: 'products', label: `Products (${products.length})`, icon: Boxes },
            { id: 'designs', label: `Designs (${designs.length})`, icon: Palette },
            { id: 'inventory', label: `Inventory (${inventory.length})`, icon: Boxes },
            { id: 'customers', label: `Customers (${customers.length})`, icon: Users },
            { id: 'coupons', label: `Coupons (${coupons.length})`, icon: Tag },
          ] as const
        ).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              tab === id ? 'bg-[#FFF8F7] text-[#3E211D] shadow-xs' : 'text-[#6E4443] hover:text-[#3E211D]'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            {label}
          </button>
        ))}
      </div>

      {tab === 'overview' && kpis && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="bg-[#FFF8F7] border border-[#D7B4B4] rounded-2xl p-6 space-y-1">
              <div className="text-xs text-[#6E4443]">Paid Atelier Revenue</div>
              <div className="font-mono-tabular text-3xl font-semibold text-[#3E211D]">
                ₹{kpis.paidRevenueInr.toLocaleString('en-IN')}
              </div>
              <div className="text-xs text-[#6B273A]">{kpis.totalOrders} total orders</div>
            </div>
            <div className="bg-[#FFF8F7] border border-[#D7B4B4] rounded-2xl p-6 space-y-1">
              <div className="text-xs text-[#6E4443]">Active Fulfillment Queue</div>
              <div className="font-mono-tabular text-3xl font-semibold text-[#3E211D]">
                {kpis.activeOrdersCount}
              </div>
              <div className="text-xs text-[#6E4443]">Orders in studio or transit</div>
            </div>
            <div className="bg-[#FFF8F7] border border-[#D7B4B4] rounded-2xl p-6 space-y-1">
              <div className="text-xs text-[#6E4443]">Low Stock Alerts</div>
              <div className="font-mono-tabular text-3xl font-semibold text-[#9E1B32]">
                {kpis.lowStockCount}
              </div>
              <div className="text-xs text-[#6E4443]">Tip & packaging SKUs below reorder</div>
            </div>
            <div className="bg-[#FFF8F7] border border-[#D7B4B4] rounded-2xl p-6 space-y-1">
              <div className="text-xs text-[#6E4443]">Registered Accounts</div>
              <div className="font-mono-tabular text-3xl font-semibold text-[#3E211D]">
                {kpis.totalCustomers}
              </div>
              <div className="text-xs text-[#6E4443]">
                {kpis.activeDesignsCount} active designs · {kpis.activeCouponsCount} promos
              </div>
            </div>
          </div>

          <div className="bg-[#FFF8F7] border border-[#D7B4B4] rounded-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#D7B4B4] flex items-center justify-between">
              <h2 className="font-display text-2xl font-semibold text-[#3E211D]">
                Recent Orders
              </h2>
              <button
                type="button"
                onClick={() => setTab('orders')}
                className="text-xs font-semibold text-[#6B273A] hover:underline"
              >
                Manage All Orders
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#D7B4B4] bg-[#F6E3E6] text-xs text-[#6E4443]">
                    <th className="py-3 px-6">Order #</th>
                    <th className="py-3 px-4">Customer</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Payment</th>
                    <th className="py-3 px-6 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D7B4B4]">
                  {orders.slice(0, 6).map((o) => (
                    <tr key={o.id}>
                      <td className="py-3.5 px-6 font-mono-tabular font-medium text-[#6B273A]">
                        {o.orderNumber}
                      </td>
                      <td className="py-3.5 px-4">{o.customerName}</td>
                      <td className="py-3.5 px-4 text-xs">{ORDER_STATUS_LABELS[o.status as OrderStatus] ?? o.status}</td>
                      <td className="py-3.5 px-4 text-xs">{o.paymentStatus}</td>
                      <td className="py-3.5 px-6 text-right font-mono-tabular font-semibold">
                        ₹{o.totalInr.toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'orders' && (
        <div className="space-y-4">
          {orders.map((order) => (
            <div
              key={order.id}
              className="bg-[#FFF8F7] border border-[#D7B4B4] rounded-2xl p-6 space-y-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="font-mono-tabular text-sm font-semibold text-[#6B273A]">
                    {order.orderNumber} · ₹{order.totalInr.toLocaleString('en-IN')}
                  </div>
                  <div className="text-sm font-semibold text-[#3E211D] mt-0.5">
                    {order.customerName} ({order.customerEmail} · {order.customerPhone})
                  </div>
                  <div className="text-xs text-[#6E4443]">
                    {order.shippingAddress.line1}, {order.shippingAddress.city},{' '}
                    {order.shippingAddress.state} {order.shippingAddress.postalCode}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={order.status}
                    onChange={(e) => handleUpdateOrder(order.id, e.target.value, order.trackingCode)}
                    className="px-3 py-2 text-xs font-medium bg-[#F6E3E6] border border-[#BD8F8E] rounded-lg"
                  >
                    {[...ORDER_STATUS_STEPS, 'CANCELLED'].map((st) => (
                      <option key={st} value={st}>
                        {ORDER_STATUS_LABELS[st as OrderStatus]}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    defaultValue={order.trackingCode ?? ''}
                    placeholder="Tracking AWB..."
                    onBlur={(e) => {
                      if (e.target.value !== (order.trackingCode ?? '')) {
                        handleUpdateOrder(order.id, order.status, e.target.value || null);
                      }
                    }}
                    className="px-3 py-2 text-xs font-mono-tabular bg-[#F6E3E6] border border-[#BD8F8E] rounded-lg w-40"
                  />
                </div>
              </div>

              <div className="border-t border-[#D7B4B4] pt-3 space-y-2">
                {order.items.map((item) => (
                  <div key={item.id} className="text-xs text-[#3E211D] space-y-1">
                    <div className="font-medium">
                      {item.quantity}x {item.designName || item.itemName}{' '}
                      {item.shape && `(${item.shape} · ${item.length} · ${item.sizingMode === 'STANDARD' ? `Size ${item.standardSize}` : 'Custom 10'})`}
                    </div>
                    {item.leftHandJson && item.rightHandJson && (
                      <div className="font-mono-tabular text-[11px] text-[#6E4443]">
                        Left: {FINGER_KEYS.map((f) => `${f.label[0]}:${item.leftHandJson![f.key]}`).join(' ')} | Right:{' '}
                        {FINGER_KEYS.map((f) => `${f.label[0]}:${item.rightHandJson![f.key]}`).join(' ')} mm
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'products' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 space-y-3">
            {products.map((p) => (
              <div
                key={p.id}
                className="bg-[#FFF8F7] border border-[#D7B4B4] rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4"
              >
                <div className="space-y-1 max-w-md">
                  <div className="text-xs text-[#6B273A] font-medium">
                    {p.category} · {p.isActive ? 'Active' : 'Archived'}
                  </div>
                  <h3 className="text-sm font-semibold text-[#3E211D]">{p.name}</h3>
                  <div className="font-mono-tabular text-xs text-[#6E4443]">
                    ₹{p.basePriceInr} · Stock: {p.stockQty}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleRestockProduct(p, 10)}
                    className="px-3 py-1.5 text-xs font-medium border border-[#BD8F8E] rounded-lg hover:border-[#6B273A]"
                  >
                    +10 Stock
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleProduct(p)}
                    className="px-3 py-1.5 text-xs font-medium border border-[#BD8F8E] rounded-lg hover:border-[#6B273A]"
                  >
                    {p.isActive ? 'Archive' : 'Activate'}
                  </button>
                </div>
              </div>
            ))}
          </div>

          <form
            onSubmit={handleCreateProduct}
            className="lg:col-span-5 bg-[#FFF8F7] border border-[#D7B4B4] rounded-2xl p-6 space-y-4 h-fit"
          >
            <h3 className="font-display text-2xl font-semibold text-[#3E211D] flex items-center gap-2">
              <Plus className="w-4 h-4 text-[#6B273A]" />
              Add New Product
            </h3>
            <input
              required
              placeholder="Slug (e.g. rose-chrome-ready-set)"
              value={newProd.slug}
              onChange={(e) => setNewProd({ ...newProd, slug: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-[#BD8F8E] rounded-xl"
            />
            <input
              required
              placeholder="Product Name"
              value={newProd.name}
              onChange={(e) => setNewProd({ ...newProd, name: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-[#BD8F8E] rounded-xl"
            />
            <select
              value={newProd.category}
              onChange={(e) =>
                setNewProd({ ...newProd, category: e.target.value as Product['category'] })
              }
              className="w-full px-3 py-2 text-sm border border-[#BD8F8E] rounded-xl"
            >
              <option value="READY_SET">READY_SET</option>
              <option value="PREP_KIT">PREP_KIT</option>
              <option value="CUSTOM_BASE">CUSTOM_BASE</option>
            </select>
            <textarea
              required
              rows={2}
              placeholder="Product description"
              value={newProd.description}
              onChange={(e) => setNewProd({ ...newProd, description: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-[#BD8F8E] rounded-xl"
            />
            <div className="grid grid-cols-2 gap-3">
              <label className="text-xs space-y-1">
                <span>Price (INR)</span>
                <input
                  type="number"
                  min={50}
                  value={newProd.basePriceInr}
                  onChange={(e) => setNewProd({ ...newProd, basePriceInr: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-sm font-mono-tabular border border-[#BD8F8E] rounded-xl"
                />
              </label>
              <label className="text-xs space-y-1">
                <span>Initial Stock</span>
                <input
                  type="number"
                  min={0}
                  value={newProd.stockQty}
                  onChange={(e) => setNewProd({ ...newProd, stockQty: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-sm font-mono-tabular border border-[#BD8F8E] rounded-xl"
                />
              </label>
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#6B273A] text-white text-sm font-semibold hover:bg-[#4B1927]"
            >
              Create Product
            </button>
          </form>
        </div>
      )}

      {tab === 'designs' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4 h-fit">
            {designs.map((d) => (
              <div
                key={d.id}
                className="bg-[#FFF8F7] border border-[#D7B4B4] rounded-2xl p-4 space-y-3"
              >
                <div className="flex items-start gap-3">
                  <div
                    className="w-10 h-10 rounded-lg shrink-0 border border-black/10"
                    style={{
                      background: `linear-gradient(135deg, ${d.primaryColor}, ${d.secondaryColor})`,
                    }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold text-[#3E211D] truncate">{d.name}</div>
                    <div className="text-xs text-[#6E4443]">
                      {d.category} · +₹{d.priceModifierInr}
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-[#EDD0D8] text-xs">
                  <span className="text-[#6E4443]">{d.isActive ? 'Live in Studio' : 'Hidden'}</span>
                  <button
                    type="button"
                    onClick={() => handleToggleDesign(d)}
                    className="font-semibold text-[#6B273A] hover:underline"
                  >
                    {d.isActive ? 'Disable' : 'Enable'}
                  </button>
                </div>
              </div>
            ))}
          </div>

          <form
            onSubmit={handleCreateDesign}
            className="lg:col-span-5 bg-[#FFF8F7] border border-[#D7B4B4] rounded-2xl p-6 space-y-4 h-fit"
          >
            <h3 className="font-display text-2xl font-semibold text-[#3E211D]">Add Nail Design</h3>
            <input
              required
              placeholder="Slug (e.g. rose-quartz-swirl)"
              value={newDesign.slug}
              onChange={(e) => setNewDesign({ ...newDesign, slug: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-[#BD8F8E] rounded-xl"
            />
            <input
              required
              placeholder="Design Name"
              value={newDesign.name}
              onChange={(e) => setNewDesign({ ...newDesign, name: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-[#BD8F8E] rounded-xl"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                required
                placeholder="Category"
                value={newDesign.category}
                onChange={(e) => setNewDesign({ ...newDesign, category: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#BD8F8E] rounded-xl"
              />
              <input
                required
                placeholder="Finish"
                value={newDesign.finish}
                onChange={(e) => setNewDesign({ ...newDesign, finish: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#BD8F8E] rounded-xl"
              />
            </div>
            <textarea
              required
              rows={2}
              placeholder="Short description"
              value={newDesign.description}
              onChange={(e) => setNewDesign({ ...newDesign, description: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-[#BD8F8E] rounded-xl"
            />
            <div className="grid grid-cols-3 gap-2">
              <label className="text-[11px] space-y-1">
                <span>Primary</span>
                <input
                  type="color"
                  value={newDesign.primaryColor}
                  onChange={(e) => setNewDesign({ ...newDesign, primaryColor: e.target.value })}
                  className="w-full h-9 rounded border border-[#BD8F8E]"
                />
              </label>
              <label className="text-[11px] space-y-1">
                <span>Secondary</span>
                <input
                  type="color"
                  value={newDesign.secondaryColor}
                  onChange={(e) => setNewDesign({ ...newDesign, secondaryColor: e.target.value })}
                  className="w-full h-9 rounded border border-[#BD8F8E]"
                />
              </label>
              <label className="text-[11px] space-y-1">
                <span>Accent</span>
                <input
                  type="color"
                  value={newDesign.accentColor}
                  onChange={(e) => setNewDesign({ ...newDesign, accentColor: e.target.value })}
                  className="w-full h-9 rounded border border-[#BD8F8E]"
                />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="text-xs space-y-1">
                <span>Price Modifier (INR)</span>
                <input
                  type="number"
                  min={0}
                  value={newDesign.priceModifierInr}
                  onChange={(e) =>
                    setNewDesign({ ...newDesign, priceModifierInr: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 text-sm font-mono-tabular border border-[#BD8F8E] rounded-xl"
                />
              </label>
              <label className="text-xs space-y-1">
                <span>Pattern Renderer</span>
                <select
                  value={newDesign.patternKey}
                  onChange={(e) => setNewDesign({ ...newDesign, patternKey: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#BD8F8E] rounded-xl"
                >
                  <option value="milk_glaze">Glazed Pearl</option>
                  <option value="french_blush">Micro French</option>
                  <option value="peach_aura">Airbrush Aura</option>
                  <option value="matcha_swirl">Botanical Swirl</option>
                  <option value="cherry_bow">Cherry & Bow</option>
                  <option value="velvet_berry">Velvet Cat-Eye</option>
                  <option value="tortoise_gold">Tortoiseshell</option>
                  <option value="pearl_clouds">Clouds & Stars</option>
                </select>
              </label>
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#6B273A] text-white text-sm font-semibold hover:bg-[#4B1927]"
            >
              Publish Design
            </button>
          </form>
        </div>
      )}

      {tab === 'inventory' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-8 bg-[#FFF8F7] border border-[#D7B4B4] rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#D7B4B4] bg-[#F6E3E6] text-xs text-[#6E4443]">
                    <th className="py-3 px-5">SKU</th>
                    <th className="py-3 px-4">Item</th>
                    <th className="py-3 px-4">Stock</th>
                    <th className="py-3 px-4">Reorder At</th>
                    <th className="py-3 px-5 text-right">Adjust</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D7B4B4]">
                  {inventory.map((item) => {
                    const isLow = item.stockQty <= item.reorderLevel;
                    return (
                      <tr key={item.id}>
                        <td className="py-3 px-5 font-mono-tabular text-xs">{item.sku}</td>
                        <td className="py-3 px-4">
                          <div className="font-medium text-[#3E211D]">{item.name}</div>
                          <div className="text-xs text-[#6E4443]">{item.itemType}</div>
                        </td>
                        <td
                          className={`py-3 px-4 font-mono-tabular font-semibold ${
                            isLow ? 'text-[#9E1B32]' : 'text-[#3E211D]'
                          }`}
                        >
                          {item.stockQty} {isLow ? '(Low)' : ''}
                        </td>
                        <td className="py-3 px-4 font-mono-tabular text-xs text-[#6E4443]">
                          {item.reorderLevel}
                        </td>
                        <td className="py-3 px-5 text-right space-x-2">
                          <button
                            type="button"
                            onClick={() => handleAdjustInventory(item, -5)}
                            className="px-2.5 py-1 text-xs border border-[#BD8F8E] rounded-lg"
                          >
                            -5
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAdjustInventory(item, 25)}
                            className="px-2.5 py-1 text-xs border border-[#BD8F8E] rounded-lg hover:border-[#6B273A]"
                          >
                            +25
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <form
            onSubmit={handleCreateInventory}
            className="lg:col-span-4 bg-[#FFF8F7] border border-[#D7B4B4] rounded-2xl p-6 space-y-4 h-fit"
          >
            <h3 className="font-display text-2xl font-semibold text-[#3E211D]">Add Stock SKU</h3>
            <input
              required
              placeholder="SKU (e.g. TIP-RND-SHORT)"
              value={newInventory.sku}
              onChange={(e) => setNewInventory({ ...newInventory, sku: e.target.value })}
              className="w-full px-3 py-2 text-sm font-mono-tabular border border-[#BD8F8E] rounded-xl"
            />
            <input
              required
              placeholder="Material Name"
              value={newInventory.name}
              onChange={(e) => setNewInventory({ ...newInventory, name: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-[#BD8F8E] rounded-xl"
            />
            <select
              value={newInventory.itemType}
              onChange={(e) =>
                setNewInventory({
                  ...newInventory,
                  itemType: e.target.value as InventoryItemRecord['itemType'],
                })
              }
              className="w-full px-3 py-2 text-sm border border-[#BD8F8E] rounded-xl"
            >
              <option value="NAIL_TIP">NAIL_TIP</option>
              <option value="ADHESIVE">ADHESIVE</option>
              <option value="PACKAGING">PACKAGING</option>
            </select>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="number"
                min={0}
                placeholder="Stock"
                value={newInventory.stockQty}
                onChange={(e) =>
                  setNewInventory({ ...newInventory, stockQty: Number(e.target.value) })
                }
                className="w-full px-3 py-2 text-sm font-mono-tabular border border-[#BD8F8E] rounded-xl"
              />
              <input
                type="number"
                min={0}
                placeholder="Reorder Level"
                value={newInventory.reorderLevel}
                onChange={(e) =>
                  setNewInventory({ ...newInventory, reorderLevel: Number(e.target.value) })
                }
                className="w-full px-3 py-2 text-sm font-mono-tabular border border-[#BD8F8E] rounded-xl"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#6B273A] text-white text-sm font-semibold hover:bg-[#4B1927]"
            >
              Add Inventory Item
            </button>
          </form>
        </div>
      )}

      {tab === 'customers' && (
        <div className="bg-[#FFF8F7] border border-[#D7B4B4] rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#D7B4B4] bg-[#F6E3E6] text-xs text-[#6E4443]">
                  <th className="py-3 px-6">Customer</th>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Orders</th>
                  <th className="py-3 px-4">Lifetime Spend</th>
                  <th className="py-3 px-6 text-right">Access</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D7B4B4]">
                {customers.map((c) => (
                  <tr key={c.id}>
                    <td className="py-3.5 px-6 font-medium text-[#3E211D]">{c.displayName}</td>
                    <td className="py-3.5 px-4 text-[#6E4443]">{c.email}</td>
                    <td className="py-3.5 px-4 text-xs font-mono-tabular">{c.role}</td>
                    <td className="py-3.5 px-4 font-mono-tabular">{c.orderCount}</td>
                    <td className="py-3.5 px-4 font-mono-tabular">
                      ₹{c.totalSpentInr.toLocaleString('en-IN')}
                    </td>
                    <td className="py-3.5 px-6 text-right">
                      <button
                        type="button"
                        onClick={() => handleToggleCustomerRole(c)}
                        className="px-3 py-1 text-xs border border-[#BD8F8E] rounded-lg hover:border-[#6B273A]"
                      >
                        {c.role === 'ADMIN' ? 'Set Customer' : 'Make Admin'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'coupons' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 space-y-3">
            {coupons.map((c) => (
              <div
                key={c.id}
                className="bg-[#FFF8F7] border border-[#D7B4B4] rounded-2xl p-5 flex items-center justify-between gap-4"
              >
                <div>
                  <div className="font-mono-tabular text-sm font-semibold text-[#6B273A]">
                    {c.code} ·{' '}
                    {c.discountType === 'PERCENT' ? `${c.discountValue}% off` : `₹${c.discountValue} off`}
                  </div>
                  <div className="text-xs text-[#6E4443] mt-0.5">{c.description}</div>
                  <div className="font-mono-tabular text-[11px] text-[#87585A] mt-1">
                    Min ₹{c.minOrderInr} · Redeemed {c.usedCount}/{c.maxUses}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleToggleCoupon(c)}
                  className="px-3 py-1.5 text-xs border border-[#BD8F8E] rounded-lg hover:border-[#6B273A]"
                >
                  {c.isActive ? 'Deactivate' : 'Activate'}
                </button>
              </div>
            ))}
          </div>

          <form
            onSubmit={handleCreateCoupon}
            className="lg:col-span-5 bg-[#FFF8F7] border border-[#D7B4B4] rounded-2xl p-6 space-y-4 h-fit"
          >
            <h3 className="font-display text-2xl font-semibold text-[#3E211D]">Create Coupon</h3>
            <input
              required
              placeholder="Code (e.g. SPRING20)"
              value={newCoupon.code}
              onChange={(e) => setNewCoupon({ ...newCoupon, code: e.target.value.toUpperCase() })}
              className="w-full px-3 py-2 text-sm font-mono-tabular border border-[#BD8F8E] rounded-xl uppercase"
            />
            <input
              required
              placeholder="Description"
              value={newCoupon.description}
              onChange={(e) => setNewCoupon({ ...newCoupon, description: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-[#BD8F8E] rounded-xl"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={newCoupon.discountType}
                onChange={(e) =>
                  setNewCoupon({
                    ...newCoupon,
                    discountType: e.target.value as CouponRecord['discountType'],
                  })
                }
                className="w-full px-3 py-2 text-sm border border-[#BD8F8E] rounded-xl"
              >
                <option value="PERCENT">PERCENT</option>
                <option value="FIXED_INR">FIXED_INR</option>
              </select>
              <input
                type="number"
                min={0}
                value={newCoupon.discountValue}
                onChange={(e) =>
                  setNewCoupon({ ...newCoupon, discountValue: Number(e.target.value) })
                }
                className="w-full px-3 py-2 text-sm font-mono-tabular border border-[#BD8F8E] rounded-xl"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="text-xs space-y-1">
                <span>Min Order (INR)</span>
                <input
                  type="number"
                  min={0}
                  value={newCoupon.minOrderInr}
                  onChange={(e) =>
                    setNewCoupon({ ...newCoupon, minOrderInr: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 text-sm font-mono-tabular border border-[#BD8F8E] rounded-xl"
                />
              </label>
              <label className="text-xs space-y-1">
                <span>Max Uses</span>
                <input
                  type="number"
                  min={1}
                  value={newCoupon.maxUses}
                  onChange={(e) => setNewCoupon({ ...newCoupon, maxUses: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-sm font-mono-tabular border border-[#BD8F8E] rounded-xl"
                />
              </label>
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#6B273A] text-white text-sm font-semibold hover:bg-[#4B1927]"
            >
              Launch Promo Code
            </button>
          </form>
        </div>
      )}
    </section>
  );
}
