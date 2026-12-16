import { eq, inArray } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { coupons, nailDesigns, products } from '../db/schema.ts';
import {
  CUSTOM_SIZING_FEE_INR,
  FREE_SHIPPING_THRESHOLD_INR,
  NAIL_LENGTHS,
  NAIL_SHAPES,
  STANDARD_SHIPPING_INR,
  type HandMeasurements,
  type NailLength,
  type NailShape,
  type SizingMode,
  type StandardSize,
} from '../shared/nailOptions.ts';

export interface CartItemInput {
  productId: number;
  designId?: number | null;
  shape?: NailShape | null;
  length?: NailLength | null;
  sizingMode?: SizingMode | null;
  standardSize?: StandardSize | null;
  leftHandJson?: HandMeasurements | null;
  rightHandJson?: HandMeasurements | null;
  quantity: number;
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

export interface ServerQuoteResult {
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

export async function calculateServerCartQuote(
  rawItems: CartItemInput[],
  couponCode?: string | null,
): Promise<ServerQuoteResult> {
  if (!rawItems.length) {
    throw new Error('Your cart is empty.');
  }

  const productIds = Array.from(new Set(rawItems.map((i) => i.productId)));
  const designIds = Array.from(
    new Set(rawItems.map((i) => i.designId).filter((id): id is number => typeof id === 'number')),
  );

  const [productRows, designRows] = await Promise.all([
    db.select().from(products).where(inArray(products.id, productIds)),
    designIds.length
      ? db.select().from(nailDesigns).where(inArray(nailDesigns.id, designIds))
      : Promise.resolve([]),
  ]);

  const productMap = new Map(productRows.map((p) => [p.id, p]));
  const designMap = new Map(designRows.map((d) => [d.id, d]));

  const pricedItems: PricedCartLine[] = [];
  let subtotalInr = 0;

  for (const item of rawItems) {
    const product = productMap.get(item.productId);
    if (!product || !product.isActive) {
      throw new Error(`Selected product (#${item.productId}) is no longer available.`);
    }
    if (product.stockQty < item.quantity) {
      throw new Error(`Only ${product.stockQty} units left for ${product.name}.`);
    }

    let unitPriceInr = product.basePriceInr;
    let designName: string | null = null;

    if (product.category === 'CUSTOM_BASE') {
      if (!item.designId) {
        throw new Error('Custom nail sets require a selected design.');
      }
      const design = designMap.get(item.designId);
      if (!design || !design.isActive) {
        throw new Error(`Selected nail design (#${item.designId}) is unavailable.`);
      }
      designName = design.name;
      unitPriceInr += design.priceModifierInr;

      const shapeOpt = NAIL_SHAPES.find((s) => s.id === item.shape);
      if (!shapeOpt) {
        throw new Error('Please choose a valid nail shape.');
      }
      unitPriceInr += shapeOpt.surchargeInr;

      const lengthOpt = NAIL_LENGTHS.find((l) => l.id === item.length);
      if (!lengthOpt) {
        throw new Error('Please choose a valid nail length.');
      }
      unitPriceInr += lengthOpt.surchargeInr;

      if (item.sizingMode === 'CUSTOM') {
        unitPriceInr += CUSTOM_SIZING_FEE_INR;
      }
    } else if (item.designId) {
      const design = designMap.get(item.designId);
      if (design && design.isActive) {
        designName = design.name;
      }
    }

    const lineTotalInr = unitPriceInr * item.quantity;
    subtotalInr += lineTotalInr;

    pricedItems.push({
      productId: product.id,
      designId: item.designId ?? null,
      itemName: product.name,
      designName,
      shape: item.shape ?? null,
      length: item.length ?? null,
      sizingMode: item.sizingMode ?? null,
      standardSize: item.standardSize ?? null,
      leftHandJson: item.leftHandJson ?? null,
      rightHandJson: item.rightHandJson ?? null,
      quantity: item.quantity,
      unitPriceInr,
      lineTotalInr,
    });
  }

  let discountInr = 0;
  let appliedCoupon: ServerQuoteResult['appliedCoupon'] = null;
  let couponError: string | null = null;

  const trimmedCode = couponCode?.trim().toUpperCase();
  if (trimmedCode) {
    const couponRows = await db
      .select()
      .from(coupons)
      .where(eq(coupons.code, trimmedCode))
      .limit(1);
    const coupon = couponRows[0];

    if (!coupon || !coupon.isActive) {
      couponError = 'This promo code is invalid or inactive.';
    } else if (coupon.expiresAt && new Date(coupon.expiresAt).getTime() < Date.now()) {
      couponError = 'This promo code has expired.';
    } else if (coupon.usedCount >= coupon.maxUses) {
      couponError = 'This promo code has reached its redemption limit.';
    } else if (subtotalInr < coupon.minOrderInr) {
      couponError = `Add ₹${coupon.minOrderInr - subtotalInr} more to unlock ${coupon.code}.`;
    } else {
      if (coupon.discountType === 'PERCENT') {
        discountInr = Math.round((subtotalInr * coupon.discountValue) / 100);
      } else {
        discountInr = coupon.discountValue;
      }
      discountInr = Math.min(discountInr, subtotalInr);
      appliedCoupon = {
        code: coupon.code,
        description: coupon.description,
        discountType: coupon.discountType,
        discountValue: coupon.discountValue,
      };
    }
  }

  const netSubtotal = Math.max(0, subtotalInr - discountInr);
  const shippingInr =
    netSubtotal >= FREE_SHIPPING_THRESHOLD_INR || trimmedCode === 'FREESHIP'
      ? 0
      : STANDARD_SHIPPING_INR;
  const totalInr = netSubtotal + shippingInr;

  return {
    items: pricedItems,
    subtotalInr,
    discountInr,
    shippingInr,
    totalInr,
    appliedCoupon,
    couponError,
  };
}
