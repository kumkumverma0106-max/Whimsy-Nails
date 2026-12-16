import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export interface HandMeasurements {
  thumb: number;
  index: number;
  middle: number;
  ring: number;
  pinky: number;
}

export interface ShippingAddress {
  line1: string;
  line2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name').notNull().default('Whimsy Guest'),
  phone: text('phone'),
  role: text('role').notNull().default('CUSTOMER'), // CUSTOMER | ADMIN
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const products = pgTable('products', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  category: text('category').notNull(), // CUSTOM_BASE | READY_SET | PREP_KIT
  description: text('description').notNull(),
  basePriceInr: integer('base_price_inr').notNull(),
  imageUrl: text('image_url'),
  stockQty: integer('stock_qty').notNull().default(25),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const nailDesigns = pgTable('nail_designs', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  category: text('category').notNull(), // Glazed & Sheer | Playful Art | Velvet & Chrome | Botanical
  finish: text('finish').notNull(),
  description: text('description').notNull(),
  priceModifierInr: integer('price_modifier_inr').notNull().default(0),
  primaryColor: text('primary_color').notNull(),
  secondaryColor: text('secondary_color').notNull(),
  accentColor: text('accent_color').notNull(),
  patternKey: text('pattern_key').notNull(),
  imageUrl: text('image_url'),
  isFeatured: boolean('is_featured').notNull().default(false),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const inventoryItems = pgTable('inventory_items', {
  id: serial('id').primaryKey(),
  sku: text('sku').notNull().unique(),
  name: text('name').notNull(),
  itemType: text('item_type').notNull(), // NAIL_TIP | PACKAGING | ADHESIVE
  shape: text('shape'),
  length: text('length'),
  stockQty: integer('stock_qty').notNull().default(50),
  reorderLevel: integer('reorder_level').notNull().default(15),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const savedMeasurements = pgTable('saved_measurements', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  label: text('label').notNull(),
  sizingMode: text('sizing_mode').notNull().default('CUSTOM'), // STANDARD | CUSTOM
  standardSize: text('standard_size'),
  leftHandJson: jsonb('left_hand_json').$type<HandMeasurements>().notNull(),
  rightHandJson: jsonb('right_hand_json').$type<HandMeasurements>().notNull(),
  isDefault: boolean('is_default').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const savedNailSets = pgTable('saved_nail_sets', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  productId: integer('product_id')
    .references(() => products.id)
    .notNull(),
  designId: integer('design_id')
    .references(() => nailDesigns.id)
    .notNull(),
  shape: text('shape').notNull(),
  length: text('length').notNull(),
  sizingMode: text('sizing_mode').notNull(),
  standardSize: text('standard_size'),
  leftHandJson: jsonb('left_hand_json').$type<HandMeasurements>(),
  rightHandJson: jsonb('right_hand_json').$type<HandMeasurements>(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const coupons = pgTable('coupons', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  description: text('description').notNull(),
  discountType: text('discount_type').notNull(), // PERCENT | FIXED_INR
  discountValue: integer('discount_value').notNull(),
  minOrderInr: integer('min_order_inr').notNull().default(0),
  maxUses: integer('max_uses').notNull().default(100),
  usedCount: integer('used_count').notNull().default(0),
  isActive: boolean('is_active').notNull().default(true),
  expiresAt: timestamp('expires_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const orders = pgTable('orders', {
  id: serial('id').primaryKey(),
  orderNumber: text('order_number').notNull().unique(),
  userId: integer('user_id').references(() => users.id),
  customerName: text('customer_name').notNull(),
  customerEmail: text('customer_email').notNull(),
  customerPhone: text('customer_phone').notNull(),
  shippingAddress: jsonb('shipping_address').$type<ShippingAddress>().notNull(),
  status: text('status').notNull().default('PENDING_PAYMENT'),
  paymentStatus: text('payment_status').notNull().default('PENDING'),
  paymentMethod: text('payment_method').notNull().default('RAZORPAY'),
  razorpayOrderId: text('razorpay_order_id'),
  razorpayPaymentId: text('razorpay_payment_id'),
  couponCode: text('coupon_code'),
  subtotalInr: integer('subtotal_inr').notNull(),
  discountInr: integer('discount_inr').notNull().default(0),
  shippingInr: integer('shipping_inr').notNull().default(0),
  totalInr: integer('total_inr').notNull(),
  trackingCode: text('tracking_code'),
  notes: text('notes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const orderItems = pgTable('order_items', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id')
    .references(() => orders.id, { onDelete: 'cascade' })
    .notNull(),
  productId: integer('product_id')
    .references(() => products.id)
    .notNull(),
  designId: integer('design_id').references(() => nailDesigns.id),
  itemName: text('item_name').notNull(),
  designName: text('design_name'),
  shape: text('shape'),
  length: text('length'),
  sizingMode: text('sizing_mode'),
  standardSize: text('standard_size'),
  leftHandJson: jsonb('left_hand_json').$type<HandMeasurements>(),
  rightHandJson: jsonb('right_hand_json').$type<HandMeasurements>(),
  quantity: integer('quantity').notNull().default(1),
  unitPriceInr: integer('unit_price_inr').notNull(),
  lineTotalInr: integer('line_total_inr').notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  measurements: many(savedMeasurements),
  savedSets: many(savedNailSets),
  orders: many(orders),
}));

export const ordersRelations = relations(orders, ({ one, many }) => ({
  customer: one(users, {
    fields: [orders.userId],
    references: [users.id],
  }),
  items: many(orderItems),
}));

export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, {
    fields: [orderItems.orderId],
    references: [orders.id],
  }),
  product: one(products, {
    fields: [orderItems.productId],
    references: [products.id],
  }),
  design: one(nailDesigns, {
    fields: [orderItems.designId],
    references: [nailDesigns.id],
  }),
}));
