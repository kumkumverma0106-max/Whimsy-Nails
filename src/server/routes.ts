import crypto from 'node:crypto';
import express, { type Request, type Response } from 'express';
import { and, desc, eq, ilike, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/index.ts';
import {
  coupons,
  inventoryItems,
  nailDesigns,
  orderItems,
  orders,
  products,
  savedMeasurements,
  savedNailSets,
  users,
} from '../db/schema.ts';
import { ensureSeeded } from '../db/seed.ts';
import { optionalAuth, requireAdmin, requireAuth, type AuthRequest } from '../middleware/auth.ts';
import {
  NAIL_LENGTHS,
  NAIL_SHAPES,
  ORDER_STATUS_STEPS,
  STANDARD_SIZES,
  type HandMeasurements,
} from '../shared/nailOptions.ts';
import { calculateServerCartQuote } from './pricing.ts';

const handMeasurementsSchema = z.object({
  thumb: z.number().min(7).max(24),
  index: z.number().min(7).max(22),
  middle: z.number().min(7).max(22),
  ring: z.number().min(7).max(22),
  pinky: z.number().min(6).max(20),
});

const cartItemSchema = z.object({
  productId: z.number().int().positive(),
  designId: z.number().int().positive().nullable().optional(),
  shape: z.enum(['Almond', 'Coffin', 'Square', 'Stiletto', 'Round']).nullable().optional(),
  length: z.enum(['Extra Short', 'Short', 'Medium', 'Long']).nullable().optional(),
  sizingMode: z.enum(['STANDARD', 'CUSTOM']).nullable().optional(),
  standardSize: z.enum(['XS', 'S', 'M', 'L']).nullable().optional(),
  leftHandJson: handMeasurementsSchema.nullable().optional(),
  rightHandJson: handMeasurementsSchema.nullable().optional(),
  quantity: z.number().int().min(1).max(20),
});

const shippingAddressSchema = z.object({
  line1: z.string().trim().min(4).max(160),
  line2: z.string().trim().max(120).optional().default(''),
  city: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80),
  postalCode: z.string().trim().min(4).max(16),
  country: z.string().trim().min(2).max(60).default('India'),
});

const checkoutOrderSchema = z.object({
  customerName: z.string().trim().min(2).max(100),
  customerEmail: z.string().trim().email().max(140),
  customerPhone: z.string().trim().min(7).max(20),
  shippingAddress: shippingAddressSchema,
  items: z.array(cartItemSchema).min(1).max(20),
  couponCode: z.string().trim().max(32).nullable().optional(),
  notes: z.string().trim().max(400).optional(),
});

function getNumericParam(req: Request, name = 'id'): number | null {
  const val = Number(req.params[name]);
  return Number.isInteger(val) && val > 0 ? val : null;
}

function generateOrderNumber(): string {
  const rand = crypto.randomInt(1000, 9999);
  return `WN-2026-${rand}`;
}

async function finalizePaidOrder(
  orderNumber: string,
  razorpayPaymentId: string,
  paymentMethodLabel: string,
) {
  return db.transaction(async (tx) => {
    const existingRows = await tx
      .select()
      .from(orders)
      .where(eq(orders.orderNumber, orderNumber))
      .limit(1);
    const existingOrder = existingRows[0];
    if (!existingOrder) {
      throw new Error('Order not found.');
    }
    if (existingOrder.paymentStatus === 'PAID') {
      return existingOrder;
    }

    const items = await tx
      .select()
      .from(orderItems)
      .where(eq(orderItems.orderId, existingOrder.id));

    for (const item of items) {
      await tx
        .update(products)
        .set({
          stockQty: sql`GREATEST(0, ${products.stockQty} - ${item.quantity})`,
        })
        .where(eq(products.id, item.productId));

      if (item.shape && item.length) {
        await tx
          .update(inventoryItems)
          .set({
            stockQty: sql`GREATEST(0, ${inventoryItems.stockQty} - ${item.quantity})`,
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(inventoryItems.itemType, 'NAIL_TIP'),
              eq(inventoryItems.shape, item.shape),
              eq(inventoryItems.length, item.length),
            ),
          );
      }
    }

    if (existingOrder.couponCode) {
      await tx
        .update(coupons)
        .set({
          usedCount: sql`${coupons.usedCount} + 1`,
        })
        .where(eq(coupons.code, existingOrder.couponCode));
    }

    const [updated] = await tx
      .update(orders)
      .set({
        status: 'CONFIRMED',
        paymentStatus: 'PAID',
        paymentMethod: paymentMethodLabel,
        razorpayPaymentId,
        updatedAt: new Date(),
      })
      .where(eq(orders.id, existingOrder.id))
      .returning();

    return updated;
  });
}

export function createApiRouter() {
  const router = express.Router();

  router.get('/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Public Catalog
  router.get('/catalog', async (_req: Request, res: Response) => {
    try {
      await ensureSeeded();
      const [activeProducts, activeDesigns, activeCoupons] = await Promise.all([
        db
          .select()
          .from(products)
          .where(eq(products.isActive, true))
          .orderBy(products.id),
        db
          .select()
          .from(nailDesigns)
          .where(eq(nailDesigns.isActive, true))
          .orderBy(desc(nailDesigns.isFeatured), nailDesigns.id),
        db
          .select({
            code: coupons.code,
            description: coupons.description,
            minOrderInr: coupons.minOrderInr,
          })
          .from(coupons)
          .where(eq(coupons.isActive, true)),
      ]);

      res.json({
        products: activeProducts,
        designs: activeDesigns,
        shapes: NAIL_SHAPES,
        lengths: NAIL_LENGTHS,
        standardSizes: STANDARD_SIZES,
        promos: activeCoupons,
      });
    } catch (error) {
      console.error('Failed to load catalog:', error);
      res.status(500).json({ error: 'Unable to load storefront catalog.' });
    }
  });

  // Server-authoritative cart quote & coupon preview
  router.post('/cart/quote', async (req: Request, res: Response) => {
    try {
      await ensureSeeded();
      const parsed = z
        .object({
          items: z.array(cartItemSchema).min(1).max(20),
          couponCode: z.string().trim().max(32).nullable().optional(),
        })
        .safeParse(req.body);

      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid cart items.' });
        return;
      }

      const quote = await calculateServerCartQuote(parsed.data.items, parsed.data.couponCode);
      res.json(quote);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to calculate cart quote.';
      res.status(400).json({ error: message });
    }
  });

  // Public Order Tracking (requires both orderNumber and matching customerEmail)
  router.get('/orders/track', async (req: Request, res: Response) => {
    try {
      await ensureSeeded();
      const orderNumber = String(req.query['orderNumber'] ?? '').trim().toUpperCase();
      const email = String(req.query['email'] ?? '').trim().toLowerCase();

      if (!orderNumber || !email) {
        res.status(400).json({ error: 'Both Order Number and Email are required to track an order.' });
        return;
      }

      const matched = await db
        .select()
        .from(orders)
        .where(and(eq(orders.orderNumber, orderNumber), ilike(orders.customerEmail, email)))
        .limit(1);

      const order = matched[0];
      if (!order) {
        res.status(404).json({ error: 'No matching order found for that number and email.' });
        return;
      }

      const items = await db
        .select()
        .from(orderItems)
        .where(eq(orderItems.orderId, order.id));

      res.json({
        order: {
          orderNumber: order.orderNumber,
          customerName: order.customerName,
          status: order.status,
          paymentStatus: order.paymentStatus,
          subtotalInr: order.subtotalInr,
          discountInr: order.discountInr,
          shippingInr: order.shippingInr,
          totalInr: order.totalInr,
          trackingCode: order.trackingCode,
          shippingCity: order.shippingAddress.city,
          shippingState: order.shippingAddress.state,
          createdAt: order.createdAt,
          updatedAt: order.updatedAt,
          items,
        },
      });
    } catch (error) {
      console.error('Order tracking lookup failed:', error);
      res.status(500).json({ error: 'Unable to look up order status right now.' });
    }
  });

  // Authenticated Customer Profile
  router.get('/auth/me', requireAuth, async (req: AuthRequest, res: Response) => {
    res.json({ user: req.dbUser });
  });

  router.patch('/auth/me', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const parsed = z
        .object({
          displayName: z.string().trim().min(2).max(100),
          phone: z.string().trim().max(24).nullable().optional(),
        })
        .safeParse(req.body);

      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid profile fields.' });
        return;
      }

      const [updated] = await db
        .update(users)
        .set({
          displayName: parsed.data.displayName,
          phone: parsed.data.phone ?? null,
          updatedAt: new Date(),
        })
        .where(eq(users.id, req.dbUser!.id))
        .returning();

      res.json({ user: updated });
    } catch (error) {
      console.error('Failed to update profile:', error);
      res.status(500).json({ error: 'Unable to update profile.' });
    }
  });

  // Saved Measurements
  router.get('/measurements', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const list = await db
        .select()
        .from(savedMeasurements)
        .where(eq(savedMeasurements.userId, req.dbUser!.id))
        .orderBy(desc(savedMeasurements.isDefault), desc(savedMeasurements.createdAt));
      res.json({ measurements: list });
    } catch (error) {
      console.error('Failed to fetch measurements:', error);
      res.status(500).json({ error: 'Unable to fetch saved measurements.' });
    }
  });

  router.post('/measurements', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const parsed = z
        .object({
          label: z.string().trim().min(1).max(60),
          sizingMode: z.enum(['STANDARD', 'CUSTOM']).default('CUSTOM'),
          standardSize: z.enum(['XS', 'S', 'M', 'L']).nullable().optional(),
          leftHandJson: handMeasurementsSchema,
          rightHandJson: handMeasurementsSchema,
          isDefault: z.boolean().optional().default(false),
        })
        .safeParse(req.body);

      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid measurement data.' });
        return;
      }

      const created = await db.transaction(async (tx) => {
        if (parsed.data.isDefault) {
          await tx
            .update(savedMeasurements)
            .set({ isDefault: false })
            .where(eq(savedMeasurements.userId, req.dbUser!.id));
        }

        const [row] = await tx
          .insert(savedMeasurements)
          .values({
            userId: req.dbUser!.id,
            label: parsed.data.label,
            sizingMode: parsed.data.sizingMode,
            standardSize: parsed.data.standardSize ?? null,
            leftHandJson: parsed.data.leftHandJson,
            rightHandJson: parsed.data.rightHandJson,
            isDefault: parsed.data.isDefault,
          })
          .returning();

        return row;
      });

      res.status(201).json({ measurement: created });
    } catch (error) {
      console.error('Failed to save measurement:', error);
      res.status(500).json({ error: 'Unable to save measurements.' });
    }
  });

  router.delete('/measurements/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const id = getNumericParam(req);
      if (!id) {
        res.status(400).json({ error: 'Invalid measurement ID.' });
        return;
      }

      const deleted = await db
        .delete(savedMeasurements)
        .where(and(eq(savedMeasurements.id, id), eq(savedMeasurements.userId, req.dbUser!.id)))
        .returning();

      if (!deleted.length) {
        res.status(404).json({ error: 'Measurement profile not found.' });
        return;
      }
      res.json({ ok: true });
    } catch (error) {
      console.error('Failed to delete measurement:', error);
      res.status(500).json({ error: 'Unable to delete measurement.' });
    }
  });

  // Saved Custom Nail Sets
  router.get('/saved-sets', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const sets = await db
        .select({
          id: savedNailSets.id,
          title: savedNailSets.title,
          productId: savedNailSets.productId,
          designId: savedNailSets.designId,
          shape: savedNailSets.shape,
          length: savedNailSets.length,
          sizingMode: savedNailSets.sizingMode,
          standardSize: savedNailSets.standardSize,
          leftHandJson: savedNailSets.leftHandJson,
          rightHandJson: savedNailSets.rightHandJson,
          createdAt: savedNailSets.createdAt,
          designName: nailDesigns.name,
          primaryColor: nailDesigns.primaryColor,
          secondaryColor: nailDesigns.secondaryColor,
          patternKey: nailDesigns.patternKey,
        })
        .from(savedNailSets)
        .innerJoin(nailDesigns, eq(savedNailSets.designId, nailDesigns.id))
        .where(eq(savedNailSets.userId, req.dbUser!.id))
        .orderBy(desc(savedNailSets.createdAt));

      res.json({ savedSets: sets });
    } catch (error) {
      console.error('Failed to fetch saved sets:', error);
      res.status(500).json({ error: 'Unable to fetch saved nail sets.' });
    }
  });

  router.post('/saved-sets', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const parsed = z
        .object({
          title: z.string().trim().min(1).max(80),
          productId: z.number().int().positive(),
          designId: z.number().int().positive(),
          shape: z.enum(['Almond', 'Coffin', 'Square', 'Stiletto', 'Round']),
          length: z.enum(['Extra Short', 'Short', 'Medium', 'Long']),
          sizingMode: z.enum(['STANDARD', 'CUSTOM']),
          standardSize: z.enum(['XS', 'S', 'M', 'L']).nullable().optional(),
          leftHandJson: handMeasurementsSchema.nullable().optional(),
          rightHandJson: handMeasurementsSchema.nullable().optional(),
        })
        .safeParse(req.body);

      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid nail set specification.' });
        return;
      }

      const [created] = await db
        .insert(savedNailSets)
        .values({
          userId: req.dbUser!.id,
          title: parsed.data.title,
          productId: parsed.data.productId,
          designId: parsed.data.designId,
          shape: parsed.data.shape,
          length: parsed.data.length,
          sizingMode: parsed.data.sizingMode,
          standardSize: parsed.data.standardSize ?? null,
          leftHandJson: (parsed.data.leftHandJson as HandMeasurements | undefined) ?? null,
          rightHandJson: (parsed.data.rightHandJson as HandMeasurements | undefined) ?? null,
        })
        .returning();

      res.status(201).json({ savedSet: created });
    } catch (error) {
      console.error('Failed to save nail set:', error);
      res.status(500).json({ error: 'Unable to save nail set.' });
    }
  });

  router.delete('/saved-sets/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const id = getNumericParam(req);
      if (!id) {
        res.status(400).json({ error: 'Invalid saved set ID.' });
        return;
      }

      const deleted = await db
        .delete(savedNailSets)
        .where(and(eq(savedNailSets.id, id), eq(savedNailSets.userId, req.dbUser!.id)))
        .returning();

      if (!deleted.length) {
        res.status(404).json({ error: 'Saved nail set not found.' });
        return;
      }
      res.json({ ok: true });
    } catch (error) {
      console.error('Failed to delete saved set:', error);
      res.status(500).json({ error: 'Unable to delete saved set.' });
    }
  });

  // Customer Order History
  router.get('/orders/my', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const customerOrders = await db
        .select()
        .from(orders)
        .where(eq(orders.userId, req.dbUser!.id))
        .orderBy(desc(orders.createdAt));

      const results = await Promise.all(
        customerOrders.map(async (order) => {
          const items = await db
            .select()
            .from(orderItems)
            .where(eq(orderItems.orderId, order.id));
          return { ...order, items };
        }),
      );

      res.json({ orders: results });
    } catch (error) {
      console.error('Failed to fetch customer orders:', error);
      res.status(500).json({ error: 'Unable to load your order history.' });
    }
  });

  // Checkout & Razorpay Order Creation (100% Server-Recalculated Pricing)
  router.post('/payments/razorpay/order', optionalAuth, async (req: AuthRequest, res: Response) => {
    try {
      await ensureSeeded();
      const parsed = checkoutOrderSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Please check checkout fields.' });
        return;
      }

      const quote = await calculateServerCartQuote(parsed.data.items, parsed.data.couponCode);
      if (quote.couponError) {
        res.status(400).json({ error: quote.couponError });
        return;
      }

      const orderNumber = generateOrderNumber();
      const amountPaise = quote.totalInr * 100;
      const razorpayKeyId = process.env['RAZORPAY_KEY_ID']?.trim();
      const razorpaySecret = process.env['RAZORPAY_KEY_SECRET']?.trim();

      let razorpayOrderId: string;
      let mode: 'razorpay' | 'test_simulation' = 'test_simulation';

      if (razorpayKeyId && razorpaySecret) {
        const authToken = Buffer.from(`${razorpayKeyId}:${razorpaySecret}`).toString('base64');
        const rpResponse = await fetch('https://api.razorpay.com/v1/orders', {
          method: 'POST',
          headers: {
            Authorization: `Basic ${authToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            amount: amountPaise,
            currency: 'INR',
            receipt: orderNumber,
            notes: {
              customerEmail: parsed.data.customerEmail,
            },
          }),
        });

        if (!rpResponse.ok) {
          const errBody = await rpResponse.text();
          console.error('Razorpay order creation failed:', errBody);
          res.status(502).json({ error: 'Payment gateway initialization failed. Please try again.' });
          return;
        }

        const rpData = (await rpResponse.json()) as { id: string };
        razorpayOrderId = rpData.id;
        mode = 'razorpay';
      } else {
        razorpayOrderId = `order_sim_${crypto.randomBytes(6).toString('hex')}`;
      }

      await db.transaction(async (tx) => {
        const [createdOrder] = await tx
          .insert(orders)
          .values({
            orderNumber,
            userId: req.dbUser?.id ?? null,
            customerName: parsed.data.customerName,
            customerEmail: parsed.data.customerEmail,
            customerPhone: parsed.data.customerPhone,
            shippingAddress: parsed.data.shippingAddress,
            status: 'PENDING_PAYMENT',
            paymentStatus: 'PENDING',
            paymentMethod: 'RAZORPAY',
            razorpayOrderId,
            couponCode: quote.appliedCoupon?.code ?? null,
            subtotalInr: quote.subtotalInr,
            discountInr: quote.discountInr,
            shippingInr: quote.shippingInr,
            totalInr: quote.totalInr,
            notes: parsed.data.notes ?? null,
          })
          .returning();

        for (const line of quote.items) {
          await tx.insert(orderItems).values({
            orderId: createdOrder.id,
            productId: line.productId,
            designId: line.designId,
            itemName: line.itemName,
            designName: line.designName,
            shape: line.shape,
            length: line.length,
            sizingMode: line.sizingMode,
            standardSize: line.standardSize,
            leftHandJson: line.leftHandJson,
            rightHandJson: line.rightHandJson,
            quantity: line.quantity,
            unitPriceInr: line.unitPriceInr,
            lineTotalInr: line.lineTotalInr,
          });
        }
      });

      res.status(201).json({
        orderNumber,
        razorpayOrderId,
        amountPaise,
        totalInr: quote.totalInr,
        currency: 'INR',
        keyId: razorpayKeyId || null,
        mode,
      });
    } catch (error) {
      console.error('Checkout initialization failed:', error);
      const message = error instanceof Error ? error.message : 'Unable to start checkout.';
      res.status(400).json({ error: message });
    }
  });

  // Live Razorpay Signature Verification
  router.post('/payments/razorpay/verify', async (req: Request, res: Response) => {
    try {
      const parsed = z
        .object({
          orderNumber: z.string().trim().min(3),
          razorpay_order_id: z.string().trim().min(3),
          razorpay_payment_id: z.string().trim().min(3),
          razorpay_signature: z.string().trim().min(10),
        })
        .safeParse(req.body);

      if (!parsed.success) {
        res.status(400).json({ error: 'Missing Razorpay verification payload.' });
        return;
      }

      const razorpaySecret = process.env['RAZORPAY_KEY_SECRET']?.trim();
      if (!razorpaySecret) {
        res.status(400).json({ error: 'Razorpay live verification is not configured on the server.' });
        return;
      }

      const expectedHex = crypto
        .createHmac('sha256', razorpaySecret)
        .update(`${parsed.data.razorpay_order_id}|${parsed.data.razorpay_payment_id}`)
        .digest('hex');

      const expectedBuf = Buffer.from(expectedHex, 'utf8');
      const actualBuf = Buffer.from(parsed.data.razorpay_signature, 'utf8');

      if (expectedBuf.length !== actualBuf.length || !crypto.timingSafeEqual(expectedBuf, actualBuf)) {
        res.status(400).json({ error: 'Payment signature verification failed.' });
        return;
      }

      const existing = await db
        .select()
        .from(orders)
        .where(eq(orders.orderNumber, parsed.data.orderNumber))
        .limit(1);

      if (!existing[0] || existing[0].razorpayOrderId !== parsed.data.razorpay_order_id) {
        res.status(404).json({ error: 'Order mismatch during payment verification.' });
        return;
      }

      const confirmedOrder = await finalizePaidOrder(
        parsed.data.orderNumber,
        parsed.data.razorpay_payment_id,
        'RAZORPAY',
      );
      res.json({ order: confirmedOrder });
    } catch (error) {
      console.error('Payment verification error:', error);
      res.status(500).json({ error: 'Unable to verify payment.' });
    }
  });

  // Verified Test-Mode Checkout Completion (Active only when RAZORPAY keys are not configured)
  router.post('/payments/razorpay/simulate', async (req: Request, res: Response) => {
    try {
      if (process.env['RAZORPAY_KEY_ID'] && process.env['RAZORPAY_KEY_SECRET']) {
        res.status(403).json({ error: 'Simulation checkout is disabled when live Razorpay credentials are configured.' });
        return;
      }

      const parsed = z
        .object({
          orderNumber: z.string().trim().min(3),
          razorpayOrderId: z.string().trim().min(3),
          outcome: z.enum(['success', 'failure']),
          method: z.enum(['UPI', 'Card', 'Netbanking']).default('UPI'),
        })
        .safeParse(req.body);

      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid payment simulation payload.' });
        return;
      }

      const existingRows = await db
        .select()
        .from(orders)
        .where(eq(orders.orderNumber, parsed.data.orderNumber))
        .limit(1);
      const order = existingRows[0];

      if (!order || order.razorpayOrderId !== parsed.data.razorpayOrderId) {
        res.status(404).json({ error: 'Matching pending order was not found.' });
        return;
      }

      if (parsed.data.outcome === 'failure') {
        await db
          .update(orders)
          .set({ paymentStatus: 'FAILED', updatedAt: new Date() })
          .where(eq(orders.id, order.id));
        res.status(402).json({ error: 'Payment declined in Razorpay test mode. No charge was made.' });
        return;
      }

      const paymentId = `pay_sim_${crypto.randomBytes(6).toString('hex')}`;
      const confirmedOrder = await finalizePaidOrder(
        parsed.data.orderNumber,
        paymentId,
        `RAZORPAY_TEST_${parsed.data.method.toUpperCase()}`,
      );
      res.json({ order: confirmedOrder });
    } catch (error) {
      console.error('Simulated checkout error:', error);
      res.status(500).json({ error: 'Unable to complete payment simulation.' });
    }
  });

  // ==================== ADMIN ENDPOINTS ====================

  router.get('/admin/overview', requireAdmin, async (_req: AuthRequest, res: Response) => {
    try {
      await ensureSeeded();
      const [allOrders, allCustomers, allInventory, allProducts, allDesigns, allCoupons] =
        await Promise.all([
          db.select().from(orders).orderBy(desc(orders.createdAt)),
          db.select().from(users).orderBy(desc(users.createdAt)),
          db.select().from(inventoryItems).orderBy(inventoryItems.id),
          db.select().from(products).orderBy(products.id),
          db.select().from(nailDesigns).orderBy(nailDesigns.id),
          db.select().from(coupons).orderBy(coupons.id),
        ]);

      const paidRevenueInr = allOrders
        .filter((o) => o.paymentStatus === 'PAID')
        .reduce((acc, o) => acc + o.totalInr, 0);

      const activeOrdersCount = allOrders.filter(
        (o) => !['DELIVERED', 'CANCELLED'].includes(o.status),
      ).length;

      const lowStockCount = allInventory.filter((i) => i.stockQty <= i.reorderLevel).length;

      res.json({
        kpis: {
          paidRevenueInr,
          totalOrders: allOrders.length,
          activeOrdersCount,
          lowStockCount,
          totalCustomers: allCustomers.length,
          activeProductsCount: allProducts.filter((p) => p.isActive).length,
          activeDesignsCount: allDesigns.filter((d) => d.isActive).length,
          activeCouponsCount: allCoupons.filter((c) => c.isActive).length,
        },
        recentOrders: allOrders.slice(0, 8),
      });
    } catch (error) {
      console.error('Admin overview failed:', error);
      res.status(500).json({ error: 'Unable to load admin overview.' });
    }
  });

  // Admin Orders
  router.get('/admin/orders', requireAdmin, async (_req: AuthRequest, res: Response) => {
    try {
      const allOrders = await db.select().from(orders).orderBy(desc(orders.createdAt));
      const enriched = await Promise.all(
        allOrders.map(async (order) => {
          const items = await db
            .select()
            .from(orderItems)
            .where(eq(orderItems.orderId, order.id));
          return { ...order, items };
        }),
      );
      res.json({ orders: enriched });
    } catch (error) {
      console.error('Admin orders fetch failed:', error);
      res.status(500).json({ error: 'Unable to fetch orders.' });
    }
  });

  router.patch('/admin/orders/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const id = getNumericParam(req);
      if (!id) {
        res.status(400).json({ error: 'Invalid order ID.' });
        return;
      }

      const parsed = z
        .object({
          status: z.enum([...ORDER_STATUS_STEPS, 'CANCELLED']).optional(),
          trackingCode: z.string().trim().max(80).nullable().optional(),
          notes: z.string().trim().max(400).nullable().optional(),
        })
        .safeParse(req.body);

      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid order update payload.' });
        return;
      }

      const [updated] = await db
        .update(orders)
        .set({
          ...(parsed.data.status ? { status: parsed.data.status } : {}),
          ...(parsed.data.trackingCode !== undefined
            ? { trackingCode: parsed.data.trackingCode }
            : {}),
          ...(parsed.data.notes !== undefined ? { notes: parsed.data.notes } : {}),
          updatedAt: new Date(),
        })
        .where(eq(orders.id, id))
        .returning();

      if (!updated) {
        res.status(404).json({ error: 'Order not found.' });
        return;
      }
      res.json({ order: updated });
    } catch (error) {
      console.error('Admin order update failed:', error);
      res.status(500).json({ error: 'Unable to update order.' });
    }
  });

  // Admin Products CRUD
  router.get('/admin/products', requireAdmin, async (_req: AuthRequest, res: Response) => {
    const list = await db.select().from(products).orderBy(products.id);
    res.json({ products: list });
  });

  router.post('/admin/products', requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const parsed = z
        .object({
          slug: z.string().trim().min(2).max(80),
          name: z.string().trim().min(2).max(120),
          category: z.enum(['CUSTOM_BASE', 'READY_SET', 'PREP_KIT']),
          description: z.string().trim().min(4).max(600),
          basePriceInr: z.number().int().min(50).max(50000),
          imageUrl: z.string().trim().max(300).nullable().optional(),
          stockQty: z.number().int().min(0).max(10000),
          isActive: z.boolean().default(true),
        })
        .safeParse(req.body);

      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid product fields.' });
        return;
      }

      const [created] = await db.insert(products).values(parsed.data).returning();
      res.status(201).json({ product: created });
    } catch (error) {
      console.error('Create product failed:', error);
      res.status(400).json({ error: 'Unable to create product (slug may already exist).' });
    }
  });

  router.patch('/admin/products/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const id = getNumericParam(req);
      if (!id) {
        res.status(400).json({ error: 'Invalid product ID.' });
        return;
      }
      const parsed = z
        .object({
          name: z.string().trim().min(2).max(120).optional(),
          category: z.enum(['CUSTOM_BASE', 'READY_SET', 'PREP_KIT']).optional(),
          description: z.string().trim().min(4).max(600).optional(),
          basePriceInr: z.number().int().min(50).max(50000).optional(),
          stockQty: z.number().int().min(0).max(10000).optional(),
          isActive: z.boolean().optional(),
        })
        .safeParse(req.body);

      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid product update fields.' });
        return;
      }

      const [updated] = await db
        .update(products)
        .set(parsed.data)
        .where(eq(products.id, id))
        .returning();

      if (!updated) {
        res.status(404).json({ error: 'Product not found.' });
        return;
      }
      res.json({ product: updated });
    } catch (error) {
      console.error('Update product failed:', error);
      res.status(500).json({ error: 'Unable to update product.' });
    }
  });

  router.delete('/admin/products/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const id = getNumericParam(req);
      if (!id) {
        res.status(400).json({ error: 'Invalid product ID.' });
        return;
      }
      const [updated] = await db
        .update(products)
        .set({ isActive: false })
        .where(eq(products.id, id))
        .returning();

      if (!updated) {
        res.status(404).json({ error: 'Product not found.' });
        return;
      }
      res.json({ ok: true });
    } catch (error) {
      console.error('Archive product failed:', error);
      res.status(500).json({ error: 'Unable to archive product.' });
    }
  });

  // Admin Designs CRUD
  router.get('/admin/designs', requireAdmin, async (_req: AuthRequest, res: Response) => {
    const list = await db.select().from(nailDesigns).orderBy(nailDesigns.id);
    res.json({ designs: list });
  });

  router.post('/admin/designs', requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const parsed = z
        .object({
          slug: z.string().trim().min(2).max(80),
          name: z.string().trim().min(2).max(120),
          category: z.string().trim().min(2).max(60),
          finish: z.string().trim().min(2).max(60),
          description: z.string().trim().min(4).max(400),
          priceModifierInr: z.number().int().min(0).max(10000),
          primaryColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
          secondaryColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
          accentColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
          patternKey: z.string().trim().min(2).max(40).default('milk_glaze'),
          imageUrl: z.string().trim().max(300).nullable().optional(),
          isFeatured: z.boolean().default(false),
          isActive: z.boolean().default(true),
        })
        .safeParse(req.body);

      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid design fields.' });
        return;
      }

      const [created] = await db.insert(nailDesigns).values(parsed.data).returning();
      res.status(201).json({ design: created });
    } catch (error) {
      console.error('Create design failed:', error);
      res.status(400).json({ error: 'Unable to create design.' });
    }
  });

  router.patch('/admin/designs/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const id = getNumericParam(req);
      if (!id) {
        res.status(400).json({ error: 'Invalid design ID.' });
        return;
      }

      const parsed = z
        .object({
          name: z.string().trim().min(2).max(120).optional(),
          category: z.string().trim().min(2).max(60).optional(),
          finish: z.string().trim().min(2).max(60).optional(),
          description: z.string().trim().min(4).max(400).optional(),
          priceModifierInr: z.number().int().min(0).max(10000).optional(),
          primaryColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
          secondaryColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
          accentColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
          isFeatured: z.boolean().optional(),
          isActive: z.boolean().optional(),
        })
        .safeParse(req.body);

      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid design update fields.' });
        return;
      }

      const [updated] = await db
        .update(nailDesigns)
        .set(parsed.data)
        .where(eq(nailDesigns.id, id))
        .returning();

      if (!updated) {
        res.status(404).json({ error: 'Design not found.' });
        return;
      }
      res.json({ design: updated });
    } catch (error) {
      console.error('Update design failed:', error);
      res.status(500).json({ error: 'Unable to update design.' });
    }
  });

  router.delete('/admin/designs/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const id = getNumericParam(req);
      if (!id) {
        res.status(400).json({ error: 'Invalid design ID.' });
        return;
      }
      const [updated] = await db
        .update(nailDesigns)
        .set({ isActive: false })
        .where(eq(nailDesigns.id, id))
        .returning();

      if (!updated) {
        res.status(404).json({ error: 'Design not found.' });
        return;
      }
      res.json({ ok: true });
    } catch (error) {
      console.error('Archive design failed:', error);
      res.status(500).json({ error: 'Unable to archive design.' });
    }
  });

  // Admin Inventory CRUD
  router.get('/admin/inventory', requireAdmin, async (_req: AuthRequest, res: Response) => {
    const list = await db.select().from(inventoryItems).orderBy(inventoryItems.id);
    res.json({ inventory: list });
  });

  router.post('/admin/inventory', requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const parsed = z
        .object({
          sku: z.string().trim().min(2).max(50),
          name: z.string().trim().min(2).max(120),
          itemType: z.enum(['NAIL_TIP', 'PACKAGING', 'ADHESIVE']),
          shape: z.string().trim().max(40).nullable().optional(),
          length: z.string().trim().max(40).nullable().optional(),
          stockQty: z.number().int().min(0).max(50000),
          reorderLevel: z.number().int().min(0).max(5000),
        })
        .safeParse(req.body);

      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid inventory item.' });
        return;
      }

      const [created] = await db.insert(inventoryItems).values(parsed.data).returning();
      res.status(201).json({ item: created });
    } catch (error) {
      console.error('Create inventory failed:', error);
      res.status(400).json({ error: 'Unable to create inventory item.' });
    }
  });

  router.patch('/admin/inventory/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const id = getNumericParam(req);
      if (!id) {
        res.status(400).json({ error: 'Invalid inventory ID.' });
        return;
      }
      const parsed = z
        .object({
          stockQty: z.number().int().min(0).max(50000).optional(),
          reorderLevel: z.number().int().min(0).max(5000).optional(),
          name: z.string().trim().min(2).max(120).optional(),
        })
        .safeParse(req.body);

      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid inventory update.' });
        return;
      }

      const [updated] = await db
        .update(inventoryItems)
        .set({ ...parsed.data, updatedAt: new Date() })
        .where(eq(inventoryItems.id, id))
        .returning();

      if (!updated) {
        res.status(404).json({ error: 'Inventory item not found.' });
        return;
      }
      res.json({ item: updated });
    } catch (error) {
      console.error('Update inventory failed:', error);
      res.status(500).json({ error: 'Unable to update inventory.' });
    }
  });

  // Admin Customers & Role Management
  router.get('/admin/customers', requireAdmin, async (_req: AuthRequest, res: Response) => {
    try {
      const allUsers = await db.select().from(users).orderBy(desc(users.createdAt));
      const allOrders = await db.select().from(orders);

      const enriched = allUsers.map((u) => {
        const userOrders = allOrders.filter(
          (o) => o.userId === u.id || o.customerEmail.toLowerCase() === u.email.toLowerCase(),
        );
        const totalSpentInr = userOrders
          .filter((o) => o.paymentStatus === 'PAID')
          .reduce((acc, o) => acc + o.totalInr, 0);
        return {
          ...u,
          orderCount: userOrders.length,
          totalSpentInr,
        };
      });

      res.json({ customers: enriched });
    } catch (error) {
      console.error('Fetch customers failed:', error);
      res.status(500).json({ error: 'Unable to fetch customers.' });
    }
  });

  router.patch('/admin/customers/:id/role', requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const id = getNumericParam(req);
      if (!id) {
        res.status(400).json({ error: 'Invalid user ID.' });
        return;
      }
      const parsed = z.object({ role: z.enum(['CUSTOMER', 'ADMIN']) }).safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid role.' });
        return;
      }

      if (id === req.dbUser!.id && parsed.data.role !== 'ADMIN') {
        res.status(400).json({ error: 'You cannot demote your own active admin session.' });
        return;
      }

      const [updated] = await db
        .update(users)
        .set({ role: parsed.data.role, updatedAt: new Date() })
        .where(eq(users.id, id))
        .returning();

      if (!updated) {
        res.status(404).json({ error: 'Customer not found.' });
        return;
      }
      res.json({ customer: updated });
    } catch (error) {
      console.error('Role update failed:', error);
      res.status(500).json({ error: 'Unable to update role.' });
    }
  });

  // Admin Coupons CRUD
  router.get('/admin/coupons', requireAdmin, async (_req: AuthRequest, res: Response) => {
    const list = await db.select().from(coupons).orderBy(desc(coupons.createdAt));
    res.json({ coupons: list });
  });

  router.post('/admin/coupons', requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const parsed = z
        .object({
          code: z.string().trim().min(3).max(32),
          description: z.string().trim().min(3).max(200),
          discountType: z.enum(['PERCENT', 'FIXED_INR']),
          discountValue: z.number().int().min(0).max(10000),
          minOrderInr: z.number().int().min(0).max(50000),
          maxUses: z.number().int().min(1).max(100000),
          isActive: z.boolean().default(true),
        })
        .safeParse(req.body);

      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid coupon.' });
        return;
      }

      const [created] = await db
        .insert(coupons)
        .values({ ...parsed.data, code: parsed.data.code.toUpperCase() })
        .returning();
      res.status(201).json({ coupon: created });
    } catch (error) {
      console.error('Create coupon failed:', error);
      res.status(400).json({ error: 'Unable to create coupon (code may already exist).' });
    }
  });

  router.patch('/admin/coupons/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const id = getNumericParam(req);
      if (!id) {
        res.status(400).json({ error: 'Invalid coupon ID.' });
        return;
      }

      const parsed = z
        .object({
          isActive: z.boolean().optional(),
          discountValue: z.number().int().min(0).max(10000).optional(),
          minOrderInr: z.number().int().min(0).max(50000).optional(),
          maxUses: z.number().int().min(1).max(100000).optional(),
        })
        .safeParse(req.body);

      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid coupon update.' });
        return;
      }

      const [updated] = await db
        .update(coupons)
        .set(parsed.data)
        .where(eq(coupons.id, id))
        .returning();

      if (!updated) {
        res.status(404).json({ error: 'Coupon not found.' });
        return;
      }
      res.json({ coupon: updated });
    } catch (error) {
      console.error('Update coupon failed:', error);
      res.status(500).json({ error: 'Unable to update coupon.' });
    }
  });

  router.delete('/admin/coupons/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const id = getNumericParam(req);
      if (!id) {
        res.status(400).json({ error: 'Invalid coupon ID.' });
        return;
      }
      await db.delete(coupons).where(eq(coupons.id, id));
      res.json({ ok: true });
    } catch (error) {
      console.error('Delete coupon failed:', error);
      res.status(500).json({ error: 'Unable to delete coupon.' });
    }
  });

  return router;
}
