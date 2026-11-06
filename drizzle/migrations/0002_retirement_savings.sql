CREATE TABLE public.retirement_accounts (
  user_id uuid PRIMARY KEY,
  unlock_date date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.retirement_accounts TO authenticated;
GRANT ALL ON public.retirement_accounts TO service_role;
ALTER TABLE public.retirement_accounts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own retirement or staff" ON public.retirement_accounts FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_staff(auth.uid()));

CREATE OR REPLACE FUNCTION public.open_retirement_account(_unlock_date date)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF EXISTS (SELECT 1 FROM public.retirement_accounts WHERE user_id = auth.uid()) THEN RAISE EXCEPTION 'Retirement Savings account already open'; END IF;
  IF _unlock_date IS NULL OR _unlock_date < (current_date + interval '1 year')::date THEN RAISE EXCEPTION 'Unlock date must be at least one year from today'; END IF;
  IF _unlock_date > (current_date + interval '60 years')::date THEN RAISE EXCEPTION 'Unlock date is too far in the future'; END IF;
  INSERT INTO public.retirement_accounts(user_id, unlock_date) VALUES (auth.uid(), _unlock_date);
  PERFORM public.write_audit('retirement.opened','retirement_account',auth.uid()::text, jsonb_build_object('unlock_date',_unlock_date));
END $$;

CREATE OR REPLACE FUNCTION public.retirement_contribute(_asset text, _amount numeric, _idem text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE avail numeric; t uuid; k text;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.retirement_accounts WHERE user_id = auth.uid()) THEN RAISE EXCEPTION 'Open a Retirement Savings account first'; END IF;
  IF _amount IS NULL OR _amount <= 0 THEN RAISE EXCEPTION 'Invalid amount'; END IF;
  IF _idem IS NULL OR length(_idem) < 8 OR length(_idem) > 100 THEN RAISE EXCEPTION 'Invalid request key'; END IF;
  k := 'retirement_in:'||auth.uid()::text||':'||_idem;
  SELECT id INTO t FROM public.ledger_transactions WHERE idempotency_key = k;
  IF t IS NOT NULL THEN RETURN t; END IF;
  PERFORM pg_advisory_xact_lock(hashtext(auth.uid()::text||':'||_asset));
  SELECT coalesce(sum(credit - debit),0) INTO avail FROM public.ledger_entries
    WHERE user_id = auth.uid() AND asset_code = _asset AND account = 'user_available';
  IF avail < _amount THEN RAISE EXCEPTION 'Insufficient available balance'; END IF;
  t := public.post_transfer('retirement_contribution', k, 'retirement', NULL, _asset, _amount,
    'user_available', auth.uid(), 'user_retirement', auth.uid());
  PERFORM public.write_audit('retirement.contribution','ledger_transaction',t::text, jsonb_build_object('asset',_asset,'amount',_amount));
  RETURN t;
END $$;

CREATE OR REPLACE FUNCTION public.retirement_withdraw(_asset text, _amount numeric, _idem text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE bal numeric; t uuid; k text; ud date;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT unlock_date INTO ud FROM public.retirement_accounts WHERE user_id = auth.uid();
  IF ud IS NULL THEN RAISE EXCEPTION 'No Retirement Savings account'; END IF;
  IF current_date < ud THEN RAISE EXCEPTION 'Savings are locked until %', ud; END IF;
  IF _amount IS NULL OR _amount <= 0 THEN RAISE EXCEPTION 'Invalid amount'; END IF;
  IF _idem IS NULL OR length(_idem) < 8 OR length(_idem) > 100 THEN RAISE EXCEPTION 'Invalid request key'; END IF;
  k := 'retirement_out:'||auth.uid()::text||':'||_idem;
  SELECT id INTO t FROM public.ledger_transactions WHERE idempotency_key = k;
  IF t IS NOT NULL THEN RETURN t; END IF;
  PERFORM pg_advisory_xact_lock(hashtext(auth.uid()::text||':'||_asset));
  SELECT coalesce(sum(credit - debit),0) INTO bal FROM public.ledger_entries
    WHERE user_id = auth.uid() AND asset_code = _asset AND account = 'user_retirement';
  IF bal < _amount THEN RAISE EXCEPTION 'Insufficient retirement balance'; END IF;
  t := public.post_transfer('retirement_release', k, 'retirement', NULL, _asset, _amount,
    'user_retirement', auth.uid(), 'user_available', auth.uid());
  PERFORM public.write_audit('retirement.release','ledger_transaction',t::text, jsonb_build_object('asset',_asset,'amount',_amount));
  RETURN t;
END $$;

REVOKE ALL ON FUNCTION public.open_retirement_account(date) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.retirement_contribute(text, numeric, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.retirement_withdraw(text, numeric, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.open_retirement_account(date) TO authenticated;
GRANT EXECUTE ON FUNCTION public.retirement_contribute(text, numeric, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.retirement_withdraw(text, numeric, text) TO authenticated;