ALTER POLICY "Users read own tracked wallets" ON public.tracked_wallets USING ((select auth.uid()) = user_id);
ALTER POLICY "Users add own tracked wallets" ON public.tracked_wallets WITH CHECK ((select auth.uid()) = user_id);
ALTER POLICY "Users update own tracked wallets" ON public.tracked_wallets USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
ALTER POLICY "Users remove own tracked wallets" ON public.tracked_wallets USING ((select auth.uid()) = user_id);