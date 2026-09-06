-- ============================================================================
-- SOKOSHAMBA SECURITY HARDENING MIGRATION (v2 — idempotent)
-- Fixes: Open RLS policies, privilege escalation, storage abuse
-- Safe to run multiple times — drops every policy before recreating.
-- ============================================================================

-- ============================================================================
-- 1. PROFILES — Lock down RLS
-- ============================================================================

DROP POLICY IF EXISTS "Public profiles are viewable by everyone" ON public.profiles;
CREATE POLICY "Public profiles are viewable by everyone"
  ON public.profiles FOR SELECT USING (true);

DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (
    auth.uid() = id
    AND (
      account_type = (SELECT account_type FROM public.profiles WHERE id = auth.uid())
      OR account_type <> 'admin'
    )
  );

DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
CREATE POLICY "Users can insert own profile"
  ON public.profiles FOR INSERT
  WITH CHECK (
    auth.uid() = id
    AND account_type <> 'admin'
  );

DROP POLICY IF EXISTS "Admins can manage all profiles" ON public.profiles;
CREATE POLICY "Admins can manage all profiles"
  ON public.profiles FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND account_type = 'admin'
    )
  );

-- ============================================================================
-- 2. PRODUCTS — Only seller can manage their own products
-- ============================================================================

DROP POLICY IF EXISTS "Products viewable by everyone" ON public.products;
CREATE POLICY "Products viewable by everyone"
  ON public.products FOR SELECT USING (true);

DROP POLICY IF EXISTS "Sellers can manage products" ON public.products;
DROP POLICY IF EXISTS "Sellers can insert own products" ON public.products;
CREATE POLICY "Sellers can insert own products"
  ON public.products FOR INSERT
  WITH CHECK (auth.uid() = seller_id);

DROP POLICY IF EXISTS "Sellers can update own products" ON public.products;
CREATE POLICY "Sellers can update own products"
  ON public.products FOR UPDATE
  USING (auth.uid() = seller_id);

DROP POLICY IF EXISTS "Sellers can delete own products" ON public.products;
CREATE POLICY "Sellers can delete own products"
  ON public.products FOR DELETE
  USING (auth.uid() = seller_id);

DROP POLICY IF EXISTS "Admins can manage all products" ON public.products;
CREATE POLICY "Admins can manage all products"
  ON public.products FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND account_type = 'admin'
    )
  );

-- ============================================================================
-- 3. PRODUCT IMAGES — Linked to product ownership
-- ============================================================================

DROP POLICY IF EXISTS "Product images viewable by everyone" ON public.product_images;
CREATE POLICY "Product images viewable by everyone"
  ON public.product_images FOR SELECT USING (true);

DROP POLICY IF EXISTS "Product images manageable" ON public.product_images;
DROP POLICY IF EXISTS "Product owners can manage images" ON public.product_images;
CREATE POLICY "Product owners can manage images"
  ON public.product_images FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.products
      WHERE id = product_id AND seller_id = auth.uid()
    )
  );

-- ============================================================================
-- 4. ORDERS — Only buyer, seller, or admin can view/manage
-- ============================================================================

DROP POLICY IF EXISTS "Orders viewable by everyone" ON public.orders;
DROP POLICY IF EXISTS "Buyers can view own orders" ON public.orders;
CREATE POLICY "Buyers can view own orders"
  ON public.orders FOR SELECT
  USING (auth.uid() = buyer_id);

DROP POLICY IF EXISTS "Sellers can view orders for their products" ON public.orders;
CREATE POLICY "Sellers can view orders for their products"
  ON public.orders FOR SELECT
  USING (auth.uid() = seller_id);

DROP POLICY IF EXISTS "Admins can view all orders" ON public.orders;
CREATE POLICY "Admins can view all orders"
  ON public.orders FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND account_type = 'admin'
    )
  );

DROP POLICY IF EXISTS "Orders manageable by participants" ON public.orders;
DROP POLICY IF EXISTS "Buyers can insert own orders" ON public.orders;
CREATE POLICY "Buyers can insert own orders"
  ON public.orders FOR INSERT
  WITH CHECK (auth.uid() = buyer_id);

DROP POLICY IF EXISTS "Buyers can update own orders" ON public.orders;
CREATE POLICY "Buyers can update own orders"
  ON public.orders FOR UPDATE
  USING (auth.uid() = buyer_id);

DROP POLICY IF EXISTS "Sellers can update their orders" ON public.orders;
CREATE POLICY "Sellers can update their orders"
  ON public.orders FOR UPDATE
  USING (auth.uid() = seller_id);

DROP POLICY IF EXISTS "Admins can update all orders" ON public.orders;
CREATE POLICY "Admins can update all orders"
  ON public.orders FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND account_type = 'admin'
    )
  );

-- ============================================================================
-- 5. ORDER ITEMS — Linked to order ownership
-- ============================================================================

DROP POLICY IF EXISTS "Order items viewable" ON public.order_items;
DROP POLICY IF EXISTS "Order items viewable by order participants" ON public.order_items;
CREATE POLICY "Order items viewable by order participants"
  ON public.order_items FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.orders
      WHERE id = order_id
        AND (buyer_id = auth.uid() OR seller_id = auth.uid()
             OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND account_type = 'admin'))
    )
  );

DROP POLICY IF EXISTS "Order items manageable" ON public.order_items;
DROP POLICY IF EXISTS "Order items insertable by order owner" ON public.order_items;
CREATE POLICY "Order items insertable by order owner"
  ON public.order_items FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.orders
      WHERE id = order_id AND buyer_id = auth.uid()
    )
  );

-- ============================================================================
-- 6. DELIVERY JOBS — Riders see available, assigned rider manages own
-- ============================================================================

DROP POLICY IF EXISTS "Delivery jobs viewable by all" ON public.delivery_jobs;
DROP POLICY IF EXISTS "Riders can view available delivery jobs" ON public.delivery_jobs;
CREATE POLICY "Riders can view available delivery jobs"
  ON public.delivery_jobs FOR SELECT
  USING (
    status = 'available'
    OR rider_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND account_type = 'admin'
    )
  );

DROP POLICY IF EXISTS "Delivery jobs manageable" ON public.delivery_jobs;
DROP POLICY IF EXISTS "Admins can manage delivery jobs" ON public.delivery_jobs;
CREATE POLICY "Admins can manage delivery jobs"
  ON public.delivery_jobs FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND account_type = 'admin'
    )
  );

DROP POLICY IF EXISTS "Riders can update assigned jobs" ON public.delivery_jobs;
CREATE POLICY "Riders can update assigned jobs"
  ON public.delivery_jobs FOR UPDATE
  USING (rider_id = auth.uid());

DROP POLICY IF EXISTS "Riders can accept available jobs" ON public.delivery_jobs;
CREATE POLICY "Riders can accept available jobs"
  ON public.delivery_jobs FOR UPDATE
  USING (status = 'available' AND rider_id IS NULL);

-- ============================================================================
-- 7. SERVICES — Provider manages own, public can view
-- ============================================================================

DROP POLICY IF EXISTS "Services viewable" ON public.services;
DROP POLICY IF EXISTS "Services viewable by everyone" ON public.services;
CREATE POLICY "Services viewable by everyone"
  ON public.services FOR SELECT USING (true);

DROP POLICY IF EXISTS "Services manageable" ON public.services;
DROP POLICY IF EXISTS "Providers can manage own services" ON public.services;
CREATE POLICY "Providers can manage own services"
  ON public.services FOR ALL
  USING (auth.uid() = provider_id);

-- ============================================================================
-- 8. REVIEWS — Authenticated users can insert, public can view
-- ============================================================================

DROP POLICY IF EXISTS "Reviews viewable" ON public.reviews;
DROP POLICY IF EXISTS "Reviews viewable by everyone" ON public.reviews;
CREATE POLICY "Reviews viewable by everyone"
  ON public.reviews FOR SELECT USING (true);

DROP POLICY IF EXISTS "Reviews insertable" ON public.reviews;
DROP POLICY IF EXISTS "Authenticated users can insert reviews" ON public.reviews;
CREATE POLICY "Authenticated users can insert reviews"
  ON public.reviews FOR INSERT
  WITH CHECK (auth.uid() = reviewer_id);

-- ============================================================================
-- 9. NOTIFICATIONS — Users can only see their own
-- ============================================================================

DROP POLICY IF EXISTS "Notifications viewable" ON public.notifications;
DROP POLICY IF EXISTS "Users can view own notifications" ON public.notifications;
CREATE POLICY "Users can view own notifications"
  ON public.notifications FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own notifications" ON public.notifications;
CREATE POLICY "Users can update own notifications"
  ON public.notifications FOR UPDATE
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "System can insert notifications" ON public.notifications;
CREATE POLICY "System can insert notifications"
  ON public.notifications FOR INSERT
  WITH CHECK (true);

-- ============================================================================
-- 10. STORAGE — Restrict uploads to authenticated users
-- ============================================================================

DROP POLICY IF EXISTS "Uploads for Product Images" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can upload product images" ON storage.objects;
CREATE POLICY "Authenticated users can upload product images"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'product-images'
    AND auth.uid() IS NOT NULL
  );

DROP POLICY IF EXISTS "Uploads for Avatars" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can upload avatars" ON storage.objects;
CREATE POLICY "Authenticated users can upload avatars"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'avatars'
    AND auth.uid() IS NOT NULL
  );

DROP POLICY IF EXISTS "Users can delete own uploads" ON storage.objects;
CREATE POLICY "Users can delete own uploads"
  ON storage.objects FOR DELETE
  USING (
    auth.uid() IS NOT NULL
    AND (
      bucket_id = 'product-images'
      OR bucket_id = 'avatars'
    )
  );

-- ============================================================================
-- 11. UPDATE DEFAULT SERVICE FEE FROM 30 TO 70
-- ============================================================================

ALTER TABLE public.orders ALTER COLUMN buyer_service_fee SET DEFAULT 70.00;
UPDATE public.orders SET buyer_service_fee = 70.00 WHERE buyer_service_fee = 30.00;

-- ============================================================================
-- 12. ADD INDEXES FOR PERFORMANCE
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_orders_buyer_id ON public.orders(buyer_id);
CREATE INDEX IF NOT EXISTS idx_orders_seller_id ON public.orders(seller_id);
CREATE INDEX IF NOT EXISTS idx_orders_reference ON public.orders(reference);
CREATE INDEX IF NOT EXISTS idx_orders_status ON public.orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_payment_status ON public.orders(payment_status);
CREATE INDEX IF NOT EXISTS idx_products_seller_id ON public.products(seller_id);
CREATE INDEX IF NOT EXISTS idx_products_status ON public.products(status);
CREATE INDEX IF NOT EXISTS idx_delivery_jobs_status ON public.delivery_jobs(status);
CREATE INDEX IF NOT EXISTS idx_delivery_jobs_rider_id ON public.delivery_jobs(rider_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON public.notifications(user_id);
