DROP POLICY IF EXISTS "auth read config" ON public.platform_config;
CREATE POLICY "staff read config" ON public.platform_config FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));

DROP POLICY IF EXISTS "public read assets" ON public.assets;
CREATE POLICY "public read active assets" ON public.assets FOR SELECT TO anon, authenticated USING (is_active);
CREATE POLICY "staff read all assets" ON public.assets FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));