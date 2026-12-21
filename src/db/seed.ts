import { count } from 'drizzle-orm';
import { db, pool } from './index.ts';
import {
  coupons,
  inventoryItems,
  nailDesigns,
  orderItems,
  orders,
  products,
  users,
} from './schema.ts';

let seedPromise: Promise<void> | null = null;

const SCHEMA_BOOTSTRAP_SQL = `
CREATE TABLE IF NOT EXISTS "users" (
  "id" serial PRIMARY KEY NOT NULL,
  "uid" text NOT NULL UNIQUE,
  "email" text NOT NULL,
  "display_name" text DEFAULT 'Whimsy Guest' NOT NULL,
  "phone" text,
  "role" text DEFAULT 'CUSTOMER' NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "products" (
  "id" serial PRIMARY KEY NOT NULL,
  "slug" text NOT NULL UNIQUE,
  "name" text NOT NULL,
  "category" text NOT NULL,
  "description" text NOT NULL,
  "base_price_inr" integer NOT NULL,
  "image_url" text,
  "stock_qty" integer DEFAULT 25 NOT NULL,
  "is_active" boolean DEFAULT true NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "nail_designs" (
  "id" serial PRIMARY KEY NOT NULL,
  "slug" text NOT NULL UNIQUE,
  "name" text NOT NULL,
  "category" text NOT NULL,
  "finish" text NOT NULL,
  "description" text NOT NULL,
  "price_modifier_inr" integer DEFAULT 0 NOT NULL,
  "primary_color" text NOT NULL,
  "secondary_color" text NOT NULL,
  "accent_color" text NOT NULL,
  "pattern_key" text NOT NULL,
  "image_url" text,
  "is_featured" boolean DEFAULT false NOT NULL,
  "is_active" boolean DEFAULT true NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "inventory_items" (
  "id" serial PRIMARY KEY NOT NULL,
  "sku" text NOT NULL UNIQUE,
  "name" text NOT NULL,
  "item_type" text NOT NULL,
  "shape" text,
  "length" text,
  "stock_qty" integer DEFAULT 50 NOT NULL,
  "reorder_level" integer DEFAULT 15 NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "coupons" (
  "id" serial PRIMARY KEY NOT NULL,
  "code" text NOT NULL UNIQUE,
  "description" text NOT NULL,
  "discount_type" text NOT NULL,
  "discount_value" integer NOT NULL,
  "min_order_inr" integer DEFAULT 0 NOT NULL,
  "max_uses" integer DEFAULT 100 NOT NULL,
  "used_count" integer DEFAULT 0 NOT NULL,
  "is_active" boolean DEFAULT true NOT NULL,
  "expires_at" timestamp,
  "created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "saved_measurements" (
  "id" serial PRIMARY KEY NOT NULL,
  "user_id" integer NOT NULL REFERENCES "public"."users"("id") ON DELETE cascade,
  "label" text NOT NULL,
  "sizing_mode" text DEFAULT 'CUSTOM' NOT NULL,
  "standard_size" text,
  "left_hand_json" jsonb NOT NULL,
  "right_hand_json" jsonb NOT NULL,
  "is_default" boolean DEFAULT false NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "saved_nail_sets" (
  "id" serial PRIMARY KEY NOT NULL,
  "user_id" integer NOT NULL REFERENCES "public"."users"("id") ON DELETE cascade,
  "title" text NOT NULL,
  "product_id" integer NOT NULL REFERENCES "public"."products"("id"),
  "design_id" integer NOT NULL REFERENCES "public"."nail_designs"("id"),
  "shape" text NOT NULL,
  "length" text NOT NULL,
  "sizing_mode" text NOT NULL,
  "standard_size" text,
  "left_hand_json" jsonb,
  "right_hand_json" jsonb,
  "created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "orders" (
  "id" serial PRIMARY KEY NOT NULL,
  "order_number" text NOT NULL UNIQUE,
  "user_id" integer REFERENCES "public"."users"("id"),
  "customer_name" text NOT NULL,
  "customer_email" text NOT NULL,
  "customer_phone" text NOT NULL,
  "shipping_address" jsonb NOT NULL,
  "status" text DEFAULT 'PENDING_PAYMENT' NOT NULL,
  "payment_status" text DEFAULT 'PENDING' NOT NULL,
  "payment_method" text DEFAULT 'RAZORPAY' NOT NULL,
  "razorpay_order_id" text,
  "razorpay_payment_id" text,
  "coupon_code" text,
  "subtotal_inr" integer NOT NULL,
  "discount_inr" integer DEFAULT 0 NOT NULL,
  "shipping_inr" integer DEFAULT 0 NOT NULL,
  "total_inr" integer NOT NULL,
  "tracking_code" text,
  "notes" text,
  "created_at" timestamp DEFAULT now() NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "order_items" (
  "id" serial PRIMARY KEY NOT NULL,
  "order_id" integer NOT NULL REFERENCES "public"."orders"("id") ON DELETE cascade,
  "product_id" integer NOT NULL REFERENCES "public"."products"("id"),
  "design_id" integer REFERENCES "public"."nail_designs"("id"),
  "item_name" text NOT NULL,
  "design_name" text,
  "shape" text,
  "length" text,
  "sizing_mode" text,
  "standard_size" text,
  "left_hand_json" jsonb,
  "right_hand_json" jsonb,
  "quantity" integer DEFAULT 1 NOT NULL,
  "unit_price_inr" integer NOT NULL,
  "line_total_inr" integer NOT NULL
);
`;

function isMissingTableError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const err = error as { code?: string; cause?: { code?: string } };
  return err.code === '42P01' || err.cause?.code === '42P01';
}

export async function ensureSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = runIdempotentSeed().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  return seedPromise;
}

async function runIdempotentSeed(): Promise<void> {
  let productCount = 0;
  try {
    const [{ value }] = await db.select({ value: count() }).from(products);
    productCount = value;
  } catch (error) {
    if (!isMissingTableError(error)) {
      throw error;
    }
    await pool.query(SCHEMA_BOOTSTRAP_SQL);
    const [{ value }] = await db.select({ value: count() }).from(products);
    productCount = value;
  }

  if (productCount > 0) {
    return;
  }

  const seededProducts = await db
    .insert(products)
    .values([
      {
        slug: 'bespoke-press-on-set',
        name: 'Custom Atelier Press-On Set (10 Nails)',
        category: 'CUSTOM_BASE',
        description:
          'Hand-sculpted salon-grade soft gel tips tailored to your exact shape, length, and 10-finger fit. Includes wooden cuticle stick, mini file, prep pads, brush-on glue, and adhesive tabs.',
        basePriceInr: 1199,
        imageUrl: '/src/assets/images/hero_whimsy_nails_1797230641599.jpg',
        stockQty: 80,
        isActive: true,
      },
      {
        slug: 'milk-pearl-ready-set',
        name: 'Milk Pearl Glaze Ready-to-Wear Set',
        category: 'READY_SET',
        description:
          'Sheer glazed porcelain finish with iridescent pearl topcoat. Pre-sized in 20 inclusive tips so anyone can find a seamless fit immediately.',
        basePriceInr: 1299,
        imageUrl: '/src/assets/images/design_milk_glaze_1797230641194.jpg',
        stockQty: 34,
        isActive: true,
      },
      {
        slug: 'cherry-ribbon-ready-set',
        name: 'Cherry Ribbon Coquette Ready-to-Wear Set',
        category: 'READY_SET',
        description:
          'Sheer ballet blush base hand-dotted with micro cherries and raised 3D pearl ribbon bows. Reusable up to 4 wears.',
        basePriceInr: 1499,
        imageUrl: '/src/assets/images/design_cherry_bow_1797230641148.jpg',
        stockQty: 22,
        isActive: true,
      },
      {
        slug: 'whimsy-atelier-prep-kit',
        name: 'Atelier Prep & Sizing Kit',
        category: 'PREP_KIT',
        description:
          'Complete manicure prep pouch with double-sided buffer, birch cuticle pusher, alcohol wipes, gentle brush-on glue, 24 wear-tab stickers, and reusable linen pouch.',
        basePriceInr: 399,
        imageUrl: '/src/assets/images/studio_prep_kit_1797230642313.jpg',
        stockQty: 60,
        isActive: true,
      },
    ])
    .onConflictDoNothing()
    .returning();

  const seededDesigns = await db
    .insert(nailDesigns)
    .values([
      {
        slug: 'milk-pearl-glaze',
        name: 'Milk Pearl Glaze',
        category: 'Glazed & Sheer',
        finish: 'Pearl Glaze',
        description: 'Translucent oat-milk gel layered with fine pearl chrome powder.',
        priceModifierInr: 0,
        primaryColor: '#F6EDE8',
        secondaryColor: '#EAD7D3',
        accentColor: '#FFFDFB',
        patternKey: 'milk_glaze',
        imageUrl: '/src/assets/images/design_milk_glaze_1797230641194.jpg',
        isFeatured: true,
        isActive: true,
      },
      {
        slug: 'cherry-ribbon-bow',
        name: 'Cherry Ribbon Bow',
        category: 'Playful Art',
        finish: 'Glossy',
        description: 'Blush jelly base with hand-painted twin cherries and 3D pearl bow accents.',
        priceModifierInr: 250,
        primaryColor: '#F2CED6',
        secondaryColor: '#D97F96',
        accentColor: '#9E1B32',
        patternKey: 'cherry_bow',
        imageUrl: '/src/assets/images/design_cherry_bow_1797230641148.jpg',
        isFeatured: true,
        isActive: true,
      },
      {
        slug: 'matcha-botanical-swirl',
        name: 'Matcha Botanical Swirl',
        category: 'Botanical',
        finish: 'Glossy',
        description: 'Creamy sage and ivory marble ribbons kissed with 24k gold-leaf flecks.',
        priceModifierInr: 200,
        primaryColor: '#EAE4D3',
        secondaryColor: '#8CA07E',
        accentColor: '#C5A059',
        patternKey: 'matcha_swirl',
        imageUrl: '/src/assets/images/design_matcha_swirl_1797230640487.jpg',
        isFeatured: true,
        isActive: true,
      },
      {
        slug: 'velvet-berry-cat-eye',
        name: 'Velvet Mulberry Cat-Eye',
        category: 'Velvet & Chrome',
        finish: 'Velvet Cat-Eye',
        description: 'Deep mulberry plum magnetic shimmer that shifts from rosewood to wine in sunlight.',
        priceModifierInr: 250,
        primaryColor: '#4E1A33',
        secondaryColor: '#8D3F61',
        accentColor: '#E5B4C6',
        patternKey: 'velvet_berry',
        imageUrl: '/src/assets/images/design_velvet_berry_1797230641475.jpg',
        isFeatured: true,
        isActive: true,
      },
      {
        slug: 'parisian-micro-french',
        name: 'Parisian Micro French',
        category: 'Glazed & Sheer',
        finish: 'Glossy',
        description: 'Sheer rosewater bed finished with a razor-thin crisp ivory smile line.',
        priceModifierInr: 100,
        primaryColor: '#F5DCE0',
        secondaryColor: '#E9BCC5',
        accentColor: '#FFFCFA',
        patternKey: 'french_blush',
        imageUrl: null,
        isFeatured: false,
        isActive: true,
      },
      {
        slug: 'apricot-blush-aura',
        name: 'Apricot Blush Aura',
        category: 'Glazed & Sheer',
        finish: 'Matte Soft',
        description: 'Diffused airbrushed coral-pink halo fading softly into a cloud-cream base.',
        priceModifierInr: 150,
        primaryColor: '#F8E6E0',
        secondaryColor: '#EE9B8D',
        accentColor: '#D96473',
        patternKey: 'peach_aura',
        imageUrl: null,
        isFeatured: false,
        isActive: true,
      },
      {
        slug: 'espresso-tortoiseshell',
        name: 'Espresso Tortoiseshell',
        category: 'Botanical',
        finish: 'Glossy',
        description: 'Warm amber honey jelly layered with caramel tortoiseshell spots and slim gold trim.',
        priceModifierInr: 250,
        primaryColor: '#B8743B',
        secondaryColor: '#562B14',
        accentColor: '#D4AF6A',
        patternKey: 'tortoise_gold',
        imageUrl: null,
        isFeatured: false,
        isActive: true,
      },
      {
        slug: 'lavender-pearl-clouds',
        name: 'Lavender Cloud & Stars',
        category: 'Playful Art',
        finish: 'Pearl Glaze',
        description: 'Soft periwinkle-lilac sheer base adorned with dreamy clouds and tiny champagne stars.',
        priceModifierInr: 200,
        primaryColor: '#E9E2F5',
        secondaryColor: '#C5B4E3',
        accentColor: '#F7E7B4',
        patternKey: 'pearl_clouds',
        imageUrl: null,
        isFeatured: false,
        isActive: true,
      },
    ])
    .onConflictDoNothing()
    .returning();

  await db
    .insert(inventoryItems)
    .values([
      {
        sku: 'TIP-ALM-SHORT',
        name: 'Soft Gel Tips — Almond Short',
        itemType: 'NAIL_TIP',
        shape: 'Almond',
        length: 'Short',
        stockQty: 140,
        reorderLevel: 30,
      },
      {
        sku: 'TIP-ALM-MED',
        name: 'Soft Gel Tips — Almond Medium',
        itemType: 'NAIL_TIP',
        shape: 'Almond',
        length: 'Medium',
        stockQty: 95,
        reorderLevel: 25,
      },
      {
        sku: 'TIP-COF-MED',
        name: 'Soft Gel Tips — Coffin Medium',
        itemType: 'NAIL_TIP',
        shape: 'Coffin',
        length: 'Medium',
        stockQty: 62,
        reorderLevel: 25,
      },
      {
        sku: 'TIP-SQR-SHORT',
        name: 'Soft Gel Tips — Square Short',
        itemType: 'NAIL_TIP',
        shape: 'Square',
        length: 'Short',
        stockQty: 48,
        reorderLevel: 20,
      },
      {
        sku: 'TIP-STI-LONG',
        name: 'Soft Gel Tips — Stiletto Long',
        itemType: 'NAIL_TIP',
        shape: 'Stiletto',
        length: 'Long',
        stockQty: 14,
        reorderLevel: 20,
      },
      {
        sku: 'PREP-ADHESIVE-TABS',
        name: 'Ultra-Hold Gel Adhesive Tabs (24-pk)',
        itemType: 'ADHESIVE',
        shape: null,
        length: null,
        stockQty: 210,
        reorderLevel: 50,
      },
      {
        sku: 'PKG-VELVET-BOX',
        name: 'Blush Linen Magnetic Keepsake Box',
        itemType: 'PACKAGING',
        shape: null,
        length: null,
        stockQty: 11,
        reorderLevel: 20,
      },
    ])
    .onConflictDoNothing();

  await db
    .insert(coupons)
    .values([
      {
        code: 'WHIMSY15',
        description: '15% off your custom nail atelier order',
        discountType: 'PERCENT',
        discountValue: 15,
        minOrderInr: 999,
        maxUses: 500,
        usedCount: 18,
        isActive: true,
      },
      {
        code: 'FIRSTSET200',
        description: '₹200 welcome gift on orders ₹1,299+',
        discountType: 'FIXED_INR',
        discountValue: 200,
        minOrderInr: 1299,
        maxUses: 250,
        usedCount: 41,
        isActive: true,
      },
      {
        code: 'FREESHIP',
        description: 'Complimentary atelier express shipping',
        discountType: 'FIXED_INR',
        discountValue: 0,
        minOrderInr: 0,
        maxUses: 1000,
        usedCount: 12,
        isActive: true,
      },
    ])
    .onConflictDoNothing();

  const [sampleCustomer] = await db
    .insert(users)
    .values([
      {
        uid: 'seed-customer-ananya',
        email: 'ananya.kapoor@example.com',
        displayName: 'Ananya Kapoor',
        phone: '+91 98201 44210',
        role: 'CUSTOMER',
      },
      {
        uid: 'seed-admin-kumkum',
        email: 'kumkumverma0106@gmail.com',
        displayName: 'Kumkum Verma',
        phone: '+91 98110 11220',
        role: 'ADMIN',
      },
    ])
    .onConflictDoNothing()
    .returning();

  const customBase = seededProducts.find((p) => p.slug === 'bespoke-press-on-set') ?? seededProducts[0];
  const cherryDesign = seededDesigns.find((d) => d.slug === 'cherry-ribbon-bow') ?? seededDesigns[0];
  const matchaDesign = seededDesigns.find((d) => d.slug === 'matcha-botanical-swirl') ?? seededDesigns[1];

  if (customBase && cherryDesign) {
    const [sampleOrder1] = await db
      .insert(orders)
      .values({
        orderNumber: 'WN-2026-1042',
        userId: sampleCustomer?.id ?? null,
        customerName: 'Ananya Kapoor',
        customerEmail: 'ananya.kapoor@example.com',
        customerPhone: '+91 98201 44210',
        shippingAddress: {
          line1: '402 Rose Villa, Pali Hill',
          line2: 'Bandra West',
          city: 'Mumbai',
          state: 'Maharashtra',
          postalCode: '400050',
          country: 'India',
        },
        status: 'CRAFTING',
        paymentStatus: 'PAID',
        paymentMethod: 'RAZORPAY',
        razorpayOrderId: 'order_sample_1042',
        razorpayPaymentId: 'pay_sample_1042',
        couponCode: 'WHIMSY15',
        subtotalInr: 1699,
        discountInr: 255,
        shippingInr: 99,
        totalInr: 1543,
        trackingCode: 'BD-WN-88421',
        notes: 'Extra glossy topcoat please!',
      })
      .onConflictDoNothing()
      .returning();

    if (sampleOrder1) {
      await db.insert(orderItems).values({
        orderId: sampleOrder1.id,
        productId: customBase.id,
        designId: cherryDesign.id,
        itemName: customBase.name,
        designName: cherryDesign.name,
        shape: 'Almond',
        length: 'Medium',
        sizingMode: 'CUSTOM',
        standardSize: null,
        leftHandJson: { thumb: 15.5, index: 12, middle: 13, ring: 12, pinky: 9 },
        rightHandJson: { thumb: 16, index: 12, middle: 13.5, ring: 12, pinky: 9 },
        quantity: 1,
        unitPriceInr: 1699,
        lineTotalInr: 1699,
      });
    }

    const [sampleOrder2] = await db
      .insert(orders)
      .values({
        orderNumber: 'WN-2026-1041',
        userId: sampleCustomer?.id ?? null,
        customerName: 'Meera Nair',
        customerEmail: 'meera.nair@example.com',
        customerPhone: '+91 99450 22319',
        shippingAddress: {
          line1: '18 Indiranagar 12th Main',
          city: 'Bengaluru',
          state: 'Karnataka',
          postalCode: '560038',
          country: 'India',
        },
        status: 'SHIPPED',
        paymentStatus: 'PAID',
        paymentMethod: 'RAZORPAY',
        razorpayOrderId: 'order_sample_1041',
        razorpayPaymentId: 'pay_sample_1041',
        subtotalInr: 1399,
        discountInr: 0,
        shippingInr: 99,
        totalInr: 1498,
        trackingCode: 'DL-WN-55301',
      })
      .onConflictDoNothing()
      .returning();

    if (sampleOrder2 && matchaDesign) {
      await db.insert(orderItems).values({
        orderId: sampleOrder2.id,
        productId: customBase.id,
        designId: matchaDesign.id,
        itemName: customBase.name,
        designName: matchaDesign.name,
        shape: 'Almond',
        length: 'Short',
        sizingMode: 'STANDARD',
        standardSize: 'S',
        leftHandJson: { thumb: 15, index: 11.5, middle: 12.5, ring: 11.5, pinky: 9 },
        rightHandJson: { thumb: 15, index: 11.5, middle: 12.5, ring: 11.5, pinky: 9 },
        quantity: 1,
        unitPriceInr: 1399,
        lineTotalInr: 1399,
      });
    }
  }
}
