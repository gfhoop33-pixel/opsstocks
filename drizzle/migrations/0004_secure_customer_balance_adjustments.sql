CREATE OR REPLACE FUNCTION public.adjust_customer_balance(_user uuid, _asset text, _amount numeric, _operation text, _note text, _request_key text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  available_balance numeric;
  existing_id uuid;
  existing_kind text;
  existing_user uuid;
  existing_actor uuid;
  transaction_id uuid;
  idempotency_key text;
  expected_kind text;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF NOT public.has_role(auth.uid(), 'super_admin') THEN RAISE EXCEPTION 'Not authorized'; END IF;
  IF _user IS NULL OR _user = auth.uid() THEN RAISE EXCEPTION 'Choose a customer other than yourself'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = _user)
    OR NOT public.has_role(_user, 'customer')
    OR public.is_staff(_user) THEN
    RAISE EXCEPTION 'Customer account not found';
  END IF;
  IF _operation NOT IN ('credit', 'debit') THEN RAISE EXCEPTION 'Choose credit or debit'; END IF;
  IF _amount IS NULL OR _amount <= 0 THEN RAISE EXCEPTION 'Amount must be positive'; END IF;
  IF _note IS NULL OR length(btrim(_note)) < 3 OR length(_note) > 500 THEN RAISE EXCEPTION 'Enter a reason of 3 to 500 characters'; END IF;
  IF _request_key IS NULL OR _request_key !~ '^[A-Za-z0-9_-]{8,100}$' THEN RAISE EXCEPTION 'Invalid request key'; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.assets
    WHERE code = _asset AND is_active AND asset_class IN ('crypto', 'fiat')
  ) THEN RAISE EXCEPTION 'Unsupported wallet asset'; END IF;

  expected_kind := 'admin_balance_adjustment_' || _operation;
  idempotency_key := auth.uid()::text || ':admin_balance_adjustment:' || _request_key;
  PERFORM pg_advisory_xact_lock(hashtext('admin_adjustment:' || idempotency_key));

  SELECT id, kind, reference_id, created_by
    INTO existing_id, existing_kind, existing_user, existing_actor
    FROM public.ledger_transactions
    WHERE idempotency_key = idempotency_key;
  IF existing_id IS NOT NULL THEN
    IF existing_kind <> expected_kind OR existing_user IS DISTINCT FROM _user OR existing_actor IS DISTINCT FROM auth.uid()
      OR NOT EXISTS (
        SELECT 1 FROM public.ledger_entries e
        WHERE e.transaction_id = existing_id
          AND e.user_id = _user
          AND e.asset_code = _asset
          AND e.account = 'user_available'
          AND e.credit = CASE WHEN _operation = 'credit' THEN _amount ELSE 0 END
          AND e.debit = CASE WHEN _operation = 'debit' THEN _amount ELSE 0 END
      ) THEN
      RAISE EXCEPTION 'Request key was already used for a different adjustment';
    END IF;
    RETURN existing_id;
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext(_user::text || ':' || _asset));
  IF _operation = 'debit' THEN
    SELECT coalesce(sum(credit - debit), 0)
      INTO available_balance
      FROM public.ledger_entries
      WHERE user_id = _user AND asset_code = _asset AND account = 'user_available';
    IF available_balance < _amount THEN RAISE EXCEPTION 'Deduction exceeds available balance'; END IF;
    transaction_id := public.post_transfer(
      expected_kind, idempotency_key, 'customer_balance_adjustment', _user, _asset, _amount,
      'user_available', _user, 'platform_custody', NULL
    );
  ELSE
    transaction_id := public.post_transfer(
      expected_kind, idempotency_key, 'customer_balance_adjustment', _user, _asset, _amount,
      'platform_custody', NULL, 'user_available', _user
    );
  END IF;

  PERFORM public.write_audit(
    'customer.balance_adjusted', 'profile', _user::text,
    jsonb_build_object('operation', _operation, 'asset', _asset, 'amount', _amount,
      'note', btrim(_note), 'transaction_id', transaction_id)
  );
  PERFORM public.notify(
    _user,
    CASE WHEN _operation = 'credit' THEN 'Wallet balance added' ELSE 'Wallet balance adjusted' END,
    'Your ' || _asset || ' available balance was ' || _operation || 'ed by ' || _amount::text || '. Reason: ' || btrim(_note)
  );
  RETURN transaction_id;
END
$function$;

REVOKE ALL ON FUNCTION public.adjust_customer_balance(uuid, text, numeric, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.adjust_customer_balance(uuid, text, numeric, text, text, text) TO authenticated, service_role;