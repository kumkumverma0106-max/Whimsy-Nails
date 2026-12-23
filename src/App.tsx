import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { Menu, Shield, ShoppingBag, X } from 'lucide-react';
import { AdminDashboard } from './components/AdminDashboard.tsx';
import { CartDrawer } from './components/CartDrawer.tsx';
import { CheckoutModal } from './components/CheckoutModal.tsx';
import { CustomNailBuilder } from './components/CustomNailBuilder.tsx';
import { CustomerAccount } from './components/CustomerAccount.tsx';
import { MeasurementGuide } from './components/MeasurementGuide.tsx';
import { OrderTracker } from './components/OrderTracker.tsx';
import { auth, authFetch, logOut, signInWithGoogle } from './lib/firebase.ts';
import {
  STANDARD_SIZES,
  type HandMeasurements,
  type NailLength,
  type NailShape,
  type SizingMode,
  type StandardSize,
} from './shared/nailOptions.ts';
import type {
  CartItem,
  CatalogResponse,
  OrderRecord,
  Product,
  SavedMeasurement,
  SavedNailSet,
  ServerQuote,
  UserProfile,
} from './types/whimsy.ts';

type ActivePage = 'store' | 'guide' | 'track' | 'account' | 'admin';

const PAGE_PATHS: Record<ActivePage, string> = {
  store: '/',
  guide: '/size-guide',
  track: '/track',
  account: '/account',
  admin: '/admin',
};

function getPageFromPathname(pathname: string): ActivePage {
  const clean = pathname.toLowerCase().replace(/\/+$/, '') || '/';
  if (clean === '/admin') return 'admin';
  if (clean === '/size-guide' || clean === '/guide') return 'guide';
  if (clean === '/track' || clean === '/orders') return 'track';
  if (clean === '/account' || clean === '/wardrobe') return 'account';
  return 'store';
}

const TOP_SHOWCASE_GALLERY: Array<{
  id: string;
  title: string;
  subtitle: string;
  src: string;
  shape: NailShape;
  length: NailLength;
}> = [
  {
    id: 'seashell-pearl',
    title: 'Coastal Seashell & Pearl',
    subtitle: 'Almond · Medium',
    src: '/assets/aistudio/OIP__1__7edf42f2.jpeg',
    shape: 'Almond',
    length: 'Medium',
  },
  {
    id: 'aqua-plumeria',
    title: 'Aqua Plumeria French',
    subtitle: 'Almond · Short',
    src: '/assets/aistudio/summer-nails-press-on-factory_1d930162.webp',
    shape: 'Almond',
    length: 'Short',
  },
  {
    id: 'lemon-blossom',
    title: 'Lemon Blossom Micro-French',
    subtitle: 'Round · Short',
    src: '/assets/aistudio/gallery_1_ef0e775b.jpeg',
    shape: 'Round',
    length: 'Short',
  },
  {
    id: 'molten-chrome',
    title: 'Molten Chrome Aurora',
    subtitle: 'Almond · Medium',
    src: '/assets/aistudio/web_1_img_16011454.jpg',
    shape: 'Almond',
    length: 'Medium',
  },
];

const PREP_IMAGE = '/src/assets/images/studio_prep_kit_1797230642313.jpg';

const CART_STORAGE_KEY = 'whimsy_nails_cart_v1';

export default function App() {
  const [page, setPage] = useState<ActivePage>(() =>
    typeof window !== 'undefined' ? getPageFromPathname(window.location.pathname) : 'store',
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Catalog State
  const [catalog, setCatalog] = useState<CatalogResponse | null>(null);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  // Builder State
  const [selectedDesignId, setSelectedDesignId] = useState<number>(1);
  const [shape, setShape] = useState<NailShape>('Almond');
  const [length, setLength] = useState<NailLength>('Short');
  const [sizingMode, setSizingMode] = useState<SizingMode>('STANDARD');
  const [standardSize, setStandardSize] = useState<StandardSize>('M');
  const [leftHand, setLeftHand] = useState<HandMeasurements>(STANDARD_SIZES.M.measurements);
  const [rightHand, setRightHand] = useState<HandMeasurements>(STANDARD_SIZES.M.measurements);

  // Cart & Checkout State
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as CartItem[]) : [];
    } catch {
      return [];
    }
  });
  const [cartOpen, setCartOpen] = useState(false);
  const [couponCode, setCouponCode] = useState('');
  const [checkoutQuote, setCheckoutQuote] = useState<ServerQuote | null>(null);
  const [checkoutOpen, setCheckoutOpen] = useState(false);

  // Auth & Customer Data
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [savedMeasurements, setSavedMeasurements] = useState<SavedMeasurement[]>([]);
  const [savedSets, setSavedSets] = useState<SavedNailSet[]>([]);
  const [customerOrders, setCustomerOrders] = useState<OrderRecord[]>([]);

  // Order Tracker Prefill
  const [trackPrefill, setTrackPrefill] = useState<{ orderNumber: string; email: string }>({
    orderNumber: '',
    email: '',
  });

  // Image Fallbacks
  const [brokenShowcaseIds, setBrokenShowcaseIds] = useState<Record<string, boolean>>({});
  const [prepImgBroken, setPrepImgBroken] = useState(false);
  const [brokenProductIds, setBrokenProductIds] = useState<Record<number, boolean>>({});
  const [bagNotice, setBagNotice] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota issues
    }
  }, [cart]);

  useEffect(() => {
    if (!bagNotice) return;
    const t = setTimeout(() => setBagNotice(null), 2600);
    return () => clearTimeout(t);
  }, [bagNotice]);

  const fetchCatalog = useCallback(async () => {
    setCatalogLoading(true);
    setCatalogError(null);
    try {
      const res = await fetch('/api/catalog');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to load Whimsy Nails studio.');
      setCatalog(data);
      if (data.designs?.length && !data.designs.some((d: { id: number }) => d.id === selectedDesignId)) {
        setSelectedDesignId(data.designs[0].id);
      }
    } catch (err) {
      setCatalogError(err instanceof Error ? err.message : 'Unable to reach studio server.');
    } finally {
      setCatalogLoading(false);
    }
  }, [selectedDesignId]);

  useEffect(() => {
    fetchCatalog();
  }, [fetchCatalog]);

  const loadCustomerWorkspace = useCallback(async () => {
    try {
      const [meRes, measRes, setsRes, ordRes] = await Promise.all([
        authFetch('/api/auth/me'),
        authFetch('/api/measurements'),
        authFetch('/api/saved-sets'),
        authFetch('/api/orders/my'),
      ]);

      if (meRes.ok) {
        const meData = await meRes.json();
        setCurrentUser(meData.user);
      }
      if (measRes.ok) {
        const measData = await measRes.json();
        setSavedMeasurements(measData.measurements ?? []);
      }
      if (setsRes.ok) {
        const setsData = await setsRes.json();
        setSavedSets(setsData.savedSets ?? []);
      }
      if (ordRes.ok) {
        const ordData = await ordRes.json();
        setCustomerOrders(ordData.orders ?? []);
      }
    } catch (err) {
      console.error('Failed to load customer workspace:', err);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setCurrentUser(null);
        setSavedMeasurements([]);
        setSavedSets([]);
        setCustomerOrders([]);
        setAuthLoading(false);
        return;
      }
      setAuthLoading(true);
      await loadCustomerWorkspace();
      setAuthLoading(false);
    });
    return () => unsubscribe();
  }, [loadCustomerWorkspace]);

  const handleSignIn = async () => {
    await signInWithGoogle();
    await loadCustomerWorkspace();
  };

  const handleSignOut = async () => {
    await logOut();
    if (page === 'admin') setPage('store');
  };

  const handleAddToCart = (item: CartItem) => {
    setCart((prev) => [...prev, item]);
    setBagNotice(
      item.designName ? `Added ${item.designName} to your bag` : `Added ${item.productName} to your bag`,
    );
    setCartOpen(true);
  };

  const handleAddReadyProduct = (product: Product) => {
    handleAddToCart({
      localId: `prod-${product.id}-${Date.now()}`,
      productId: product.id,
      productName: product.name,
      category: product.category,
      quantity: 1,
      estimatedUnitPriceInr: product.basePriceInr,
    });
  };

  const handleUpdateCartQty = (localId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.localId === localId ? { ...item, quantity: item.quantity + delta } : item,
        )
        .filter((item) => item.quantity > 0),
    );
  };

  const handleRemoveCartItem = (localId: string) => {
    setCart((prev) => prev.filter((item) => item.localId !== localId));
  };

  const handleSaveSet = async (title: string) => {
    if (!customBaseProduct) return;
    const res = await authFetch('/api/saved-sets', {
      method: 'POST',
      body: JSON.stringify({
        title,
        productId: customBaseProduct.id,
        designId: selectedDesignId,
        shape,
        length,
        sizingMode,
        standardSize: sizingMode === 'STANDARD' ? standardSize : null,
        leftHandJson:
          sizingMode === 'STANDARD' ? STANDARD_SIZES[standardSize].measurements : leftHand,
        rightHandJson:
          sizingMode === 'STANDARD' ? STANDARD_SIZES[standardSize].measurements : rightHand,
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Unable to save nail set.');
    await loadCustomerWorkspace();
  };

  const handleSaveMeasurement = async (label: string) => {
    const res = await authFetch('/api/measurements', {
      method: 'POST',
      body: JSON.stringify({
        label,
        sizingMode,
        standardSize: sizingMode === 'STANDARD' ? standardSize : null,
        leftHandJson:
          sizingMode === 'STANDARD' ? STANDARD_SIZES[standardSize].measurements : leftHand,
        rightHandJson:
          sizingMode === 'STANDARD' ? STANDARD_SIZES[standardSize].measurements : rightHand,
        isDefault: savedMeasurements.length === 0,
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Unable to save measurements.');
    await loadCustomerWorkspace();
  };

  const handleLoadSavedSet = (set: SavedNailSet) => {
    setSelectedDesignId(set.designId);
    setShape(set.shape);
    setLength(set.length);
    setSizingMode(set.sizingMode);
    if (set.standardSize) setStandardSize(set.standardSize);
    if (set.leftHandJson) setLeftHand(set.leftHandJson);
    if (set.rightHandJson) setRightHand(set.rightHandJson);
    setPage('store');
    setTimeout(() => {
      document.getElementById('custom-studio')?.scrollIntoView({ behavior: 'smooth' });
    }, 80);
  };

  useEffect(() => {
    const onPopState = () => {
      setPage(getPageFromPathname(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigateTo = (target: ActivePage, sectionId?: string) => {
    setPage(target);
    setMobileMenuOpen(false);
    const nextPath = PAGE_PATHS[target];
    if (window.location.pathname !== nextPath) {
      window.history.pushState(null, '', nextPath);
    }
    if (sectionId) {
      setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const totalBagCount = cart.reduce((acc, i) => acc + i.quantity, 0);
  const customBaseProduct =
    catalog?.products.find((p) => p.category === 'CUSTOM_BASE') ?? catalog?.products[0] ?? null;
  const shopProducts =
    catalog?.products.filter((p) => p.category !== 'CUSTOM_BASE') ?? [];

  return (
    <div className="min-h-screen flex flex-col bg-[#F6E3E6] text-[#3E211D]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-[#5A2232]/95 backdrop-blur-sm border-b border-[#7B3D4E] shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => navigateTo('store')}
            className="font-display text-2xl font-semibold tracking-tight text-[#FCEFF2] whitespace-nowrap shrink-0"
          >
            Whimsy Nails
          </button>

          {/* Zone 2: Concise single-line nav links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#EBD1D7]">
            <button
              type="button"
              onClick={() => navigateTo('store', 'custom-studio')}
              className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Custom Studio
            </button>
            <button
              type="button"
              onClick={() => navigateTo('store', 'shop-sets')}
              className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Shop Sets
            </button>
            <button
              type="button"
              onClick={() => navigateTo('guide')}
              className={`hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 ${
                page === 'guide' ? 'text-white underline' : ''
              }`}
            >
              Size Guide
            </button>
            <button
              type="button"
              onClick={() => navigateTo('track')}
              className={`hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 ${
                page === 'track' ? 'text-white underline' : ''
              }`}
            >
              Track Order
            </button>
            <button
              type="button"
              onClick={() => navigateTo('account')}
              className={`hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 ${
                page === 'account' ? 'text-white underline' : ''
              }`}
            >
              {currentUser ? 'Wardrobe' : 'Sign In'}
            </button>
          </nav>

          {/* Zone 3: Top-right Actions */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => navigateTo('admin')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                page === 'admin'
                  ? 'border-[#F2C3D0] bg-[#753044] text-white'
                  : 'border-[#C48C9C] bg-transparent text-[#FCEFF2] hover:bg-[#753044] hover:border-[#F2C3D0]'
              }`}
            >
              <Shield className="w-3.5 h-3.5" />
              <span>Admin</span>
            </button>
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#E9B0C0] text-[#3B1821] text-xs font-semibold hover:bg-[#F3C5D2] transition-colors whitespace-nowrap shrink-0"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>Bag ({totalBagCount})</span>
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="md:hidden p-2 rounded-lg text-[#FCEFF2] hover:bg-[#753044]"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-[#D7B4B4] bg-[#FFF8F7] px-4 py-3 flex flex-col gap-2 text-sm font-medium">
            <button
              type="button"
              onClick={() => navigateTo('store', 'custom-studio')}
              className="text-left py-2 text-[#3E211D]"
            >
              Custom Studio
            </button>
            <button
              type="button"
              onClick={() => navigateTo('store', 'shop-sets')}
              className="text-left py-2 text-[#3E211D]"
            >
              Shop Sets
            </button>
            <button
              type="button"
              onClick={() => navigateTo('guide')}
              className="text-left py-2 text-[#3E211D]"
            >
              Size Guide
            </button>
            <button
              type="button"
              onClick={() => navigateTo('track')}
              className="text-left py-2 text-[#3E211D]"
            >
              Track Order
            </button>
            <button
              type="button"
              onClick={() => navigateTo('account')}
              className="text-left py-2 text-[#3E211D]"
            >
              {currentUser ? 'Wardrobe & Saved Sizing' : 'Sign In'}
            </button>
            <button
              type="button"
              onClick={() => navigateTo('admin')}
              className="text-left py-2 text-[#6B273A] font-semibold"
            >
              Admin Hub
            </button>
          </div>
        )}
      </header>

      {bagNotice && (
        <div className="bg-[#6B273A] text-white text-xs text-center py-2 px-4">
          {bagNotice}
        </div>
      )}

      <main className="flex-1">
        {page === 'store' && (
          <>
            {/* Section 1: Storefront Hero */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-12">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
                <div className="lg:col-span-5 flex flex-col justify-center space-y-6 py-4">
                  <p className="text-xs font-medium tracking-wide text-[#6B273A] uppercase">
                    Hand-Painted Soft Gel Press-Ons · Reusable 4+ Wears
                  </p>
                  <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.35rem] font-semibold leading-[1.08] text-[#3E211D] text-balance">
                    Salon-sculpted press-on nails, sized to every fingertip.
                  </h1>
                  <p className="text-base text-[#6E4443] leading-relaxed max-w-md">
                    Pick your silhouette, length, and hand-painted finish—then choose effortless
                    Standard sizing or your exact 10-finger millimeter measurements.
                  </p>
                  <div className="flex flex-wrap items-center gap-4 pt-1">
                    <button
                      type="button"
                      onClick={() => navigateTo('store', 'custom-studio')}
                      className="px-6 py-3.5 rounded-xl bg-[#6B273A] text-white text-sm font-semibold hover:bg-[#4B1927] transition-colors whitespace-nowrap"
                    >
                      Customize Your Set
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateTo('guide')}
                      className="px-5 py-3.5 rounded-xl border border-[#BD8F8E] text-sm font-medium text-[#3E211D] hover:border-[#6B273A] transition-colors whitespace-nowrap"
                    >
                      2-Minute Size Guide
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-7 grid grid-cols-2 gap-3 sm:gap-4">
                  {TOP_SHOWCASE_GALLERY.map((item) => {
                    const broken = brokenShowcaseIds[item.id];
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setShape(item.shape);
                          setLength(item.length);
                          navigateTo('store', 'custom-studio');
                        }}
                        className="group relative aspect-[4/3] rounded-2xl overflow-hidden border border-[#D7B4B4] bg-[#EDD0D8] text-left focus-visible:outline-2 focus-visible:outline-[#6B273A]"
                      >
                        {!broken ? (
                          <img
                            src={item.src}
                            alt={`${item.title} press-on nail look`}
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setBrokenShowcaseIds((prev) => ({ ...prev, [item.id]: true }))
                            }
                            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                          />
                        ) : (
                          <div className="w-full h-full bg-gradient-to-br from-[#F0CED8] to-[#CFA1AE]" />
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent flex flex-col justify-end p-3.5 sm:p-4">
                          <span className="text-xs sm:text-sm font-semibold text-white leading-tight">
                            {item.title}
                          </span>
                          <span className="text-[11px] text-white/80 mt-0.5">{item.subtitle}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* Section 2: Custom Press-On Nail Builder */}
            {catalogLoading ? (
              <div className="max-w-7xl mx-auto px-4 py-16 text-center text-sm text-[#6E4443]">
                Loading Whimsy Nails studio builder...
              </div>
            ) : catalogError ? (
              <div className="max-w-3xl mx-auto px-4 py-12">
                <div className="bg-[#FFF8F7] border border-[#E7B6C0] rounded-2xl p-6 text-center space-y-3">
                  <p className="text-sm text-[#9E1B32]">{catalogError}</p>
                  <button
                    type="button"
                    onClick={fetchCatalog}
                    className="px-4 py-2 rounded-xl bg-[#6B273A] text-white text-xs font-semibold"
                  >
                    Retry Loading Catalog
                  </button>
                </div>
              </div>
            ) : (
              catalog &&
              customBaseProduct && (
                <CustomNailBuilder
                  baseProduct={customBaseProduct}
                  designs={catalog.designs}
                  selectedDesignId={selectedDesignId}
                  onSelectDesignId={setSelectedDesignId}
                  shape={shape}
                  onSelectShape={setShape}
                  length={length}
                  onSelectLength={setLength}
                  sizingMode={sizingMode}
                  onSelectSizingMode={setSizingMode}
                  standardSize={standardSize}
                  onSelectStandardSize={(sz) => {
                    setStandardSize(sz);
                    setLeftHand(STANDARD_SIZES[sz].measurements);
                    setRightHand(STANDARD_SIZES[sz].measurements);
                  }}
                  leftHand={leftHand}
                  onChangeLeftHand={setLeftHand}
                  rightHand={rightHand}
                  onChangeRightHand={setRightHand}
                  savedMeasurements={savedMeasurements}
                  currentUser={currentUser}
                  onAddToCart={handleAddToCart}
                  onSaveSet={handleSaveSet}
                  onSaveMeasurement={handleSaveMeasurement}
                  onOpenSizeGuide={() => navigateTo('guide')}
                  onRequestSignIn={() => navigateTo('account')}
                />
              )
            )}

            {/* Section 3: Ready-to-Wear & Prep Collection */}
            {shopProducts.length > 0 && (
              <section id="shop-sets" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 border-t border-[#D7B4B4]">
                <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
                  <div>
                    <p className="text-xs font-medium tracking-wide text-[#6B273A] uppercase">
                      02. Ready-to-Ship Editions
                    </p>
                    <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#3E211D] mt-1">
                      Curated 20-tip sets & studio prep kits
                    </h2>
                  </div>
                  <p className="text-sm text-[#6E4443]">
                    Pre-sized for effortless gifting or immediate weekend wear.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {shopProducts.map((product) => {
                    const imgFailed = brokenProductIds[product.id];
                    return (
                      <article
                        key={product.id}
                        className="bg-[#FFF8F7] border border-[#D7B4B4] rounded-2xl overflow-hidden flex flex-col justify-between transition-transform duration-200 hover:-translate-y-0.5"
                      >
                        <div>
                          <div className="aspect-[4/3] bg-[#EDD0D8] overflow-hidden">
                            {product.imageUrl && !imgFailed ? (
                              <img
                                src={product.imageUrl}
                                alt={product.name}
                                referrerPolicy="no-referrer"
                                onError={() =>
                                  setBrokenProductIds((prev) => ({ ...prev, [product.id]: true }))
                                }
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#F0CED8] to-[#CFA1AE] p-6 text-center">
                                <span className="font-display text-2xl text-[#6B273A]">
                                  {product.name}
                                </span>
                              </div>
                            )}
                          </div>
                          <div className="p-5 space-y-2">
                            <div className="text-xs text-[#6E4443]">
                              {product.category === 'PREP_KIT' ? 'Care Essential' : '20-Tip Ready Set'}{' '}
                              · {product.stockQty > 0 ? 'In Stock' : 'Sold Out'}
                            </div>
                            <h3 className="text-base font-semibold text-[#3E211D]">{product.name}</h3>
                            <p className="text-xs text-[#6E4443] leading-relaxed line-clamp-2">
                              {product.description}
                            </p>
                          </div>
                        </div>

                        <div className="px-5 pb-5 pt-2 flex items-center justify-between gap-3">
                          <span className="font-mono-tabular text-base font-semibold text-[#3E211D]">
                            ₹{product.basePriceInr.toLocaleString('en-IN')}
                          </span>
                          <button
                            type="button"
                            disabled={product.stockQty <= 0}
                            onClick={() => handleAddReadyProduct(product)}
                            className="px-4 py-2 rounded-xl bg-[#6B273A] text-white text-xs font-semibold hover:bg-[#4B1927] disabled:opacity-45 transition-colors whitespace-nowrap shrink-0"
                          >
                            {product.stockQty > 0 ? 'Add to Bag' : 'Out of Stock'}
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Section 4: Craftsmanship & Prep Kit */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 border-t border-[#D7B4B4]">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
                <div className="lg:col-span-6">
                  {!prepImgBroken ? (
                    <div className="h-full aspect-[4/3] rounded-2xl overflow-hidden border border-[#D7B4B4] bg-[#EDD0D8]">
                      <img
                        src={PREP_IMAGE}
                        alt="Whimsy Nails included manicure prep kit with file, adhesive tabs, glue, and storage pouch"
                        referrerPolicy="no-referrer"
                        onError={() => setPrepImgBroken(true)}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ) : (
                    <div className="h-full min-h-[260px] rounded-2xl border border-[#D7B4B4] bg-[#EDD0D8]" />
                  )}
                </div>

                <div className="lg:col-span-6 flex flex-col justify-center space-y-5 bg-[#FFF8F7] border border-[#D7B4B4] rounded-2xl p-8">
                  <p className="text-xs font-medium tracking-wide text-[#6B273A] uppercase">
                    03. Included With Every Set
                  </p>
                  <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#3E211D] text-balance">
                    Zero nail damage, 14-day salon hold, and effortless removal
                  </h2>
                  <p className="text-sm text-[#6E4443] leading-relaxed">
                    Every Whimsy Nails box arrives with two adhesive choices: gentle 48-hour gel
                    tabs for weekend events or breathable brush-on glue for two-week wear. Soak in
                    warm soapy water and cuticle oil to remove cleanly and reuse your set again.
                  </p>
                  <div className="grid grid-cols-3 gap-4 pt-2 border-t border-[#D7B4B4] text-xs">
                    <div>
                      <div className="font-mono-tabular text-lg font-semibold text-[#3E211D]">
                        4+ Wears
                      </div>
                      <div className="text-[#6E4443]">Reusable soft gel</div>
                    </div>
                    <div>
                      <div className="font-mono-tabular text-lg font-semibold text-[#3E211D]">
                        0.5 mm
                      </div>
                      <div className="text-[#6E4443]">Sizing precision</div>
                    </div>
                    <div>
                      <div className="font-mono-tabular text-lg font-semibold text-[#3E211D]">
                        10 Min
                      </div>
                      <div className="text-[#6E4443]">At-home application</div>
                    </div>
                  </div>
                </div>
              </div>
            </section>
          </>
        )}

        {page === 'guide' && (
          <MeasurementGuide
            onApplyStandardSize={(sz, meas) => {
              setSizingMode('STANDARD');
              setStandardSize(sz);
              setLeftHand(meas);
              setRightHand(meas);
              navigateTo('store', 'custom-studio');
            }}
            onStartCustom={() => {
              setSizingMode('CUSTOM');
              navigateTo('store', 'custom-studio');
            }}
          />
        )}

        {page === 'track' && (
          <OrderTracker
            initialOrderNumber={trackPrefill.orderNumber}
            initialEmail={trackPrefill.email}
          />
        )}

        {page === 'account' && (
          <CustomerAccount
            currentUser={currentUser}
            authLoading={authLoading}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
            onProfileUpdated={setCurrentUser}
            measurements={savedMeasurements}
            savedSets={savedSets}
            orders={customerOrders}
            onRefreshAccount={loadCustomerWorkspace}
            onLoadSetIntoBuilder={handleLoadSavedSet}
            onTrackOrder={(orderNumber, email) => {
              setTrackPrefill({ orderNumber, email });
              navigateTo('track');
            }}
          />
        )}

        {page === 'admin' && (
          authLoading ? (
            <div className="max-w-3xl mx-auto px-4 py-16 text-center text-sm text-[#6E4443]">
              Verifying administrator session...
            </div>
          ) : !currentUser ? (
            <section className="max-w-lg mx-auto px-4 py-16">
              <div className="bg-[#FFF8F7] border border-[#D7B4B4] rounded-2xl p-8 text-center space-y-5">
                <p className="text-xs font-medium tracking-wide text-[#6B273A] uppercase">
                  Whimsy Atelier Operations
                </p>
                <h1 className="font-display text-3xl font-semibold text-[#3E211D]">
                  Admin Sign-In Required
                </h1>
                <p className="text-sm text-[#6E4443]">
                  Sign in with your administrator Google account to access orders, products,
                  designs, inventory, customers, and coupons.
                </p>
                <button
                  type="button"
                  onClick={handleSignIn}
                  className="px-6 py-3 rounded-xl bg-[#6B273A] text-white text-sm font-semibold hover:bg-[#4B1927] transition-colors"
                >
                  Sign In with Google
                </button>
              </div>
            </section>
          ) : currentUser.role !== 'ADMIN' ? (
            <section className="max-w-lg mx-auto px-4 py-16">
              <div className="bg-[#FFF8F7] border border-[#E7B6C0] rounded-2xl p-8 text-center space-y-4">
                <h1 className="font-display text-3xl font-semibold text-[#3E211D]">
                  Administrator Access Restricted
                </h1>
                <p className="text-sm text-[#6E4443]">
                  Signed in as {currentUser.email}. Only authorized administrator accounts can open
                  the operations dashboard.
                </p>
                <button
                  type="button"
                  onClick={() => navigateTo('store')}
                  className="px-5 py-2.5 rounded-xl border border-[#BD8F8E] text-xs font-semibold hover:border-[#6B273A]"
                >
                  Return to Storefront
                </button>
              </div>
            </section>
          ) : (
            <AdminDashboard onCatalogMutated={fetchCatalog} />
          )
        )}
      </main>

      <footer className="border-t border-[#6D3B40] bg-[#492327] mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-wrap items-center justify-between gap-6 text-xs text-[#EED6DB]">
          <div className="space-y-1">
            <div className="font-display text-xl font-semibold text-[#FFF5F6]">Whimsy Nails</div>
            <p>Hand-sculpted press-on nail studio · Promo codes: WHIMSY15 · FIRSTSET200</p>
          </div>
          <div className="flex flex-wrap items-center gap-6">
            <button type="button" onClick={() => navigateTo('store', 'custom-studio')} className="hover:text-white">
              Custom Studio
            </button>
            <button type="button" onClick={() => navigateTo('guide')} className="hover:text-white">
              Size Guide
            </button>
            <button type="button" onClick={() => navigateTo('track')} className="hover:text-white">
              Track Order
            </button>
            <button type="button" onClick={() => navigateTo('account')} className="hover:text-white">
              Wardrobe
            </button>
          </div>
        </div>
      </footer>

      <CartDrawer
        isOpen={cartOpen}
        onClose={() => setCartOpen(false)}
        items={cart}
        onUpdateQty={handleUpdateCartQty}
        onRemoveItem={handleRemoveCartItem}
        couponCode={couponCode}
        onChangeCouponCode={setCouponCode}
        promos={catalog?.promos ?? []}
        onProceedToCheckout={(quote) => {
          setCheckoutQuote(quote);
          setCartOpen(false);
          setCheckoutOpen(true);
        }}
      />

      <CheckoutModal
        isOpen={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        items={cart}
        quote={checkoutQuote}
        couponCode={couponCode}
        currentUser={currentUser}
        onOrderComplete={() => {
          setCart([]);
          setCouponCode('');
          if (currentUser) loadCustomerWorkspace();
          fetchCatalog();
        }}
        onTrackOrder={(orderNumber, email) => {
          setTrackPrefill({ orderNumber, email });
          navigateTo('track');
        }}
      />
    </div>
  );
}
