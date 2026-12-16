import type {
  HandMeasurements,
  LengthOption,
  NailLength,
  NailShape,
  ShapeOption,
  SizingMode,
  StandardSize,
  StandardSizeSpec,
} from '../shared/nailOptions.ts';

export interface Product {
  id: number;
  slug: string;
  name: string;
  category: 'CUSTOM_BASE' | 'READY_SET' | 'PREP_KIT';
  description: string;
  basePriceInr: number;
  imageUrl: string | null;
  stockQty: number;
  isActive: boolean;
}

export interface NailDesign {
  id: number;
  slug: string;
  name: string;
  category: string;
  finish: string;
  description: string;
  priceModifierInr: number;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  patternKey: string;
  imageUrl: string | null;
  isFeatured: boolean;
  isActive: boolean;
}

export interface PromoSummary {
  code: string;
  description: string;
  minOrderInr: number;
}

export interface CatalogResponse {
  products: Product[];
  designs: NailDesign[];
  shapes: ShapeOption[];
  lengths: LengthOption[];
  standardSizes: Record<StandardSize, StandardSizeSpec>;
  promos: PromoSummary[];
}

export interface CartItem {
  localId: string;
  productId: number;
  productName: string;
  category: Product['category'];
  designId?: number | null;
  designName?: string | null;
  designColors?: { primary: string; secondary: string; accent: string };
  shape?: NailShape | null;
  length?: NailLength | null;
  sizingMode?: SizingMode | null;
  standardSize?: StandardSize | null;
  leftHandJson?: HandMeasurements | null;
  rightHandJson?: HandMeasurements | null;
  quantity: number;
  estimatedUnitPriceInr: number;
}

export interface PricedCartLine {
  productId: number;
  designId: number | null;
  itemName: string;
  designName: string | null;
  shape: NailShape | null;
  length: NailLength | null;
  sizingMode: SizingMode | null;
  standardSize: StandardSize | null;
  leftHandJson: HandMeasurements | null;
  rightHandJson: HandMeasurements | null;
  quantity: number;
  unitPriceInr: number;
  lineTotalInr: number;
}

export interface ServerQuote {
  items: PricedCartLine[];
  subtotalInr: number;
  discountInr: number;
  shippingInr: number;
  totalInr: number;
  appliedCoupon: {
    code: string;
    description: string;
    discountType: string;
    discountValue: number;
  } | null;
  couponError: string | null;
}

export interface UserProfile {
  id: number;
  uid: string;
  email: string;
  displayName: string;
  phone: string | null;
  role: 'CUSTOMER' | 'ADMIN';
}

export interface SavedMeasurement {
  id: number;
  label: string;
  sizingMode: SizingMode;
  standardSize: StandardSize | null;
  leftHandJson: HandMeasurements;
  rightHandJson: HandMeasurements;
  isDefault: boolean;
  createdAt: string;
}

export interface SavedNailSet {
  id: number;
  title: string;
  productId: number;
  designId: number;
  shape: NailShape;
  length: NailLength;
  sizingMode: SizingMode;
  standardSize: StandardSize | null;
  leftHandJson: HandMeasurements | null;
  rightHandJson: HandMeasurements | null;
  designName: string;
  primaryColor: string;
  secondaryColor: string;
  patternKey: string;
  createdAt: string;
}

export interface OrderItemRecord {
  id: number;
  productId: number;
  designId: number | null;
  itemName: string;
  designName: string | null;
  shape: string | null;
  length: string | null;
  sizingMode: string | null;
  standardSize: string | null;
  leftHandJson: HandMeasurements | null;
  rightHandJson: HandMeasurements | null;
  quantity: number;
  unitPriceInr: number;
  lineTotalInr: number;
}

export interface OrderRecord {
  id: number;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: {
    line1: string;
    line2?: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
  };
  status: string;
  paymentStatus: string;
  paymentMethod: string;
  razorpayOrderId: string | null;
  razorpayPaymentId: string | null;
  couponCode: string | null;
  subtotalInr: number;
  discountInr: number;
  shippingInr: number;
  totalInr: number;
  trackingCode: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  items: OrderItemRecord[];
}

export interface InventoryItemRecord {
  id: number;
  sku: string;
  name: string;
  itemType: 'NAIL_TIP' | 'PACKAGING' | 'ADHESIVE';
  shape: string | null;
  length: string | null;
  stockQty: number;
  reorderLevel: number;
  updatedAt: string;
}

export interface CouponRecord {
  id: number;
  code: string;
  description: string;
  discountType: 'PERCENT' | 'FIXED_INR';
  discountValue: number;
  minOrderInr: number;
  maxUses: number;
  usedCount: number;
  isActive: boolean;
  createdAt: string;
}

export interface CustomerSummary {
  id: number;
  uid: string;
  email: string;
  displayName: string;
  phone: string | null;
  role: 'CUSTOMER' | 'ADMIN';
  orderCount: number;
  totalSpentInr: number;
  createdAt: string;
}
