# Whimsy Nails — Standalone PostgreSQL Schema
# Optional: The server automatically creates these tables if missing on first request.
# You can also run this file directly in Neon SQL Editor, Supabase SQL Editor, or psql.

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
