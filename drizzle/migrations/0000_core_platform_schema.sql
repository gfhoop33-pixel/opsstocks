
CREATE TYPE public.app_role AS ENUM ('customer','support','finance_admin','super_admin');
CREATE TYPE public.kyc_status AS ENUM ('not_submitted','pending','approved','rejected');
CREATE TYPE public.request_status AS ENUM ('pending','approved','rejected','completed','cancelled');

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text,
  full_name text,
  phone text,
  country text,
  date_of_birth date,
  address text,
  id_document_type text,
  id_document_number text,
  kyc_status public.kyc_status NOT NULL DEFAULT 'not_submitted',
  kyc_note text,
  kyc_submitted_at timestamptz,
  kyc_reviewed_by uuid,
  kyc_reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;
CREATE OR REPLACE FUNCTION public.is_staff(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role IN ('support','finance_admin','super_admin'))
$$;
CREATE OR REPLACE FUNCTION public.is_finance(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role IN ('finance_admin','super_admin'))
$$;

CREATE POLICY "own roles or staff" ON public.user_roles FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_staff(auth.uid()));
CREATE POLICY "own profile or staff read" ON public.profiles FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.is_staff(auth.uid()));
CREATE POLICY "own profile update" ON public.profiles FOR UPDATE TO authenticated
  USING (id = auth.uid()) WITH CHECK (id = auth.uid());

CREATE OR REPLACE FUNCTION public.protect_profile_fields()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF current_setting('app.kyc_review', true) = 'on' THEN
    NEW.updated_at := now(); RETURN NEW;
  END IF;
  NEW.kyc_status := OLD.kyc_status;
  NEW.kyc_note := OLD.kyc_note;
  NEW.kyc_reviewed_by := OLD.kyc_reviewed_by;
  NEW.kyc_reviewed_at := OLD.kyc_reviewed_at;
  NEW.kyc_submitted_at := OLD.kyc_submitted_at;
  NEW.email := OLD.email;
  NEW.id := OLD.id;
  NEW.updated_at := now();
  RETURN NEW;
END $$;
CREATE TRIGGER profiles_protect BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_profile_fields();

CREATE TABLE public.audit_logs (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor_id uuid,
  action text NOT NULL,
  entity text NOT NULL,
  entity_id text,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.audit_logs TO authenticated;
GRANT ALL ON public.audit_logs TO service_role;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "staff read audit" ON public.audit_logs FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));

CREATE OR REPLACE FUNCTION public.write_audit(_action text, _entity text, _entity_id text, _details jsonb)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  INSERT INTO public.audit_logs(actor_id, action, entity, entity_id, details) VALUES (auth.uid(), _action, _entity, _entity_id, coalesce(_details,'{}'::jsonb));
$$;
REVOKE EXECUTE ON FUNCTION public.write_audit(text,text,text,jsonb) FROM PUBLIC, anon, authenticated;

CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  title text NOT NULL,
  body text,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.notifications TO authenticated;
GRANT ALL ON public.notifications TO service_role;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own notifications" ON public.notifications FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "mark own read" ON public.notifications FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.notify(_user uuid, _title text, _body text)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  INSERT INTO public.notifications(user_id, title, body) VALUES (_user, _title, _body);
$$;
REVOKE EXECUTE ON FUNCTION public.notify(uuid,text,text) FROM PUBLIC, anon, authenticated;

CREATE TABLE public.platform_config (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  updated_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.platform_config TO authenticated;
GRANT ALL ON public.platform_config TO service_role;
ALTER TABLE public.platform_config ENABLE ROW LEVEL SECURITY;
CREATE POLICY "auth read config" ON public.platform_config FOR SELECT TO authenticated USING (true);
INSERT INTO public.platform_config(key, value) VALUES
  ('dual_approval_threshold', '10000'::jsonb),
  ('min_deposit_confirmations', '3'::jsonb);

CREATE TABLE public.assets (
  code text PRIMARY KEY,
  name text NOT NULL,
  asset_class text NOT NULL CHECK (asset_class IN ('crypto','stock')),
  decimals int NOT NULL DEFAULT 8,
  is_active boolean NOT NULL DEFAULT true,
  deposits_enabled boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.assets TO anon, authenticated;
GRANT ALL ON public.assets TO service_role;
ALTER TABLE public.assets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "public read assets" ON public.assets FOR SELECT TO anon, authenticated USING (true);
INSERT INTO public.assets(code,name,asset_class,decimals,deposits_enabled) VALUES
  ('BTC','Bitcoin','crypto',8,true),('ETH','Ethereum','crypto',18,true),('USDT','Tether USD','crypto',6,true),
  ('SOL','Solana','crypto',9,false),
  ('AAPL','Apple Inc.','stock',4,false),('MSFT','Microsoft Corp.','stock',4,false),('NVDA','NVIDIA Corp.','stock',4,false),
  ('AMZN','Amazon.com Inc.','stock',4,false),('GOOGL','Alphabet Inc.','stock',4,false),('TSLA','Tesla Inc.','stock',4,false);

CREATE TABLE public.deposit_addresses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_code text NOT NULL REFERENCES public.assets(code),
  network text NOT NULL,
  address text NOT NULL,
  memo text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (asset_code, network, address)
);
GRANT SELECT ON public.deposit_addresses TO authenticated;
GRANT ALL ON public.deposit_addresses TO service_role;
ALTER TABLE public.deposit_addresses ENABLE ROW LEVEL SECURITY;
CREATE POLICY "auth read active addresses" ON public.deposit_addresses FOR SELECT TO authenticated USING (is_active OR public.is_staff(auth.uid()));

CREATE TABLE public.ledger_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL,
  idempotency_key text NOT NULL UNIQUE,
  reference_type text,
  reference_id uuid,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.ledger_entries (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  transaction_id uuid NOT NULL REFERENCES public.ledger_transactions(id),
  account text NOT NULL CHECK (account IN ('user_available','user_reserved','platform_custody')),
  user_id uuid,
  asset_code text NOT NULL REFERENCES public.assets(code),
  debit numeric(38,18) NOT NULL DEFAULT 0 CHECK (debit >= 0),
  credit numeric(38,18) NOT NULL DEFAULT 0 CHECK (credit >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((debit > 0) <> (credit > 0)),
  CHECK ((account = 'platform_custody') = (user_id IS NULL))
);
CREATE INDEX ON public.ledger_entries(user_id, asset_code);
CREATE INDEX ON public.ledger_entries(transaction_id);
GRANT SELECT ON public.ledger_transactions, public.ledger_entries TO authenticated;
GRANT ALL ON public.ledger_transactions, public.ledger_entries TO service_role;
ALTER TABLE public.ledger_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ledger_entries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own entries or staff" ON public.ledger_entries FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_staff(auth.uid()));
CREATE POLICY "own txns or staff" ON public.ledger_transactions FOR SELECT TO authenticated
  USING (public.is_staff(auth.uid()) OR EXISTS (SELECT 1 FROM public.ledger_entries e WHERE e.transaction_id = ledger_transactions.id AND e.user_id = auth.uid()));

CREATE OR REPLACE FUNCTION public.ledger_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'Ledger records are immutable'; END $$;
CREATE TRIGGER ledger_entries_immutable BEFORE UPDATE OR DELETE ON public.ledger_entries FOR EACH ROW EXECUTE FUNCTION public.ledger_immutable();
CREATE TRIGGER ledger_txn_immutable BEFORE UPDATE OR DELETE ON public.ledger_transactions FOR EACH ROW EXECUTE FUNCTION public.ledger_immutable();

CREATE OR REPLACE FUNCTION public.ledger_check_balanced() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE d numeric; c numeric;
BEGIN
  SELECT coalesce(sum(debit),0), coalesce(sum(credit),0) INTO d, c FROM public.ledger_entries WHERE transaction_id = NEW.transaction_id;
  IF d <> c THEN RAISE EXCEPTION 'Unbalanced ledger transaction %', NEW.transaction_id; END IF;
  RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER ledger_balanced AFTER INSERT ON public.ledger_entries
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.ledger_check_balanced();

CREATE VIEW public.account_balances WITH (security_invoker = true) AS
SELECT user_id, asset_code,
  coalesce(sum(CASE WHEN account='user_available' THEN credit - debit END),0) AS available,
  coalesce(sum(CASE WHEN account='user_reserved' THEN credit - debit END),0) AS reserved
FROM public.ledger_entries WHERE user_id IS NOT NULL
GROUP BY user_id, asset_code;
GRANT SELECT ON public.account_balances TO authenticated;

CREATE OR REPLACE FUNCTION public.post_transfer(_kind text, _idem text, _ref_type text, _ref uuid, _asset text, _amount numeric,
  _from_account text, _from_user uuid, _to_account text, _to_user uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE t uuid;
BEGIN
  IF _amount <= 0 THEN RAISE EXCEPTION 'Amount must be positive'; END IF;
  INSERT INTO public.ledger_transactions(kind, idempotency_key, reference_type, reference_id, created_by)
    VALUES (_kind, _idem, _ref_type, _ref, auth.uid()) RETURNING id INTO t;
  INSERT INTO public.ledger_entries(transaction_id, account, user_id, asset_code, debit) VALUES (t, _from_account, _from_user, _asset, _amount);
  INSERT INTO public.ledger_entries(transaction_id, account, user_id, asset_code, credit) VALUES (t, _to_account, _to_user, _asset, _amount);
  RETURN t;
END $$;
REVOKE EXECUTE ON FUNCTION public.post_transfer(text,text,text,uuid,text,numeric,text,uuid,text,uuid) FROM PUBLIC, anon, authenticated;

CREATE TABLE public.deposits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  asset_code text NOT NULL REFERENCES public.assets(code),
  network text NOT NULL,
  address_id uuid NOT NULL REFERENCES public.deposit_addresses(id),
  amount numeric(38,18) NOT NULL CHECK (amount > 0),
  tx_hash text NOT NULL,
  status public.request_status NOT NULL DEFAULT 'pending',
  verified_amount numeric(38,18),
  confirmations int,
  review_note text,
  reviewed_by uuid,
  reviewed_at timestamptz,
  ledger_transaction_id uuid UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX deposits_unique_hash ON public.deposits (lower(network), lower(tx_hash));
GRANT SELECT ON public.deposits TO authenticated;
GRANT ALL ON public.deposits TO service_role;
ALTER TABLE public.deposits ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own deposits or staff" ON public.deposits FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.is_staff(auth.uid()));

CREATE OR REPLACE FUNCTION public.submit_deposit(_address_id uuid, _amount numeric, _tx_hash text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE a public.deposit_addresses; d uuid; h text; recent int;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  h := btrim(_tx_hash);
  IF h !~ '^(0x)?[A-Za-z0-9]{32,128}$' THEN RAISE EXCEPTION 'Invalid transaction hash format'; END IF;
  IF _amount IS NULL OR _amount <= 0 OR _amount > 1e12 THEN RAISE EXCEPTION 'Invalid amount'; END IF;
  SELECT * INTO a FROM public.deposit_addresses WHERE id = _address_id AND is_active;
  IF NOT FOUND THEN RAISE EXCEPTION 'Deposit address not available'; END IF;
  SELECT count(*) INTO recent FROM public.deposits WHERE user_id = auth.uid() AND created_at > now() - interval '1 hour';
  IF recent >= 10 THEN RAISE EXCEPTION 'Too many deposit submissions. Try again later.'; END IF;
  IF EXISTS (SELECT 1 FROM public.deposits WHERE lower(network)=lower(a.network) AND lower(tx_hash)=lower(h)) THEN
    RAISE EXCEPTION 'This transaction hash has already been submitted';
  END IF;
  INSERT INTO public.deposits(user_id, asset_code, network, address_id, amount, tx_hash)
    VALUES (auth.uid(), a.asset_code, a.network, a.id, _amount, h) RETURNING id INTO d;
  PERFORM public.write_audit('deposit.submitted','deposit',d::text, jsonb_build_object('amount',_amount,'asset',a.asset_code,'network',a.network));
  RETURN d;
END $$;

CREATE OR REPLACE FUNCTION public.review_deposit(_id uuid, _approve boolean, _verified_amount numeric, _confirmations int, _note text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE dep public.deposits; t uuid; minconf int;
BEGIN
  IF NOT public.is_finance(auth.uid()) THEN RAISE EXCEPTION 'Not authorized'; END IF;
  SELECT * INTO dep FROM public.deposits WHERE id = _id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Deposit not found'; END IF;
  IF dep.status <> 'pending' THEN RAISE EXCEPTION 'Deposit already reviewed'; END IF;
  IF dep.user_id = auth.uid() THEN RAISE EXCEPTION 'Cannot review your own deposit'; END IF;
  IF _approve THEN
    SELECT (value)::text::int INTO minconf FROM public.platform_config WHERE key='min_deposit_confirmations';
    IF _verified_amount IS NULL OR _verified_amount <= 0 THEN RAISE EXCEPTION 'Verified on-chain amount required'; END IF;
    IF coalesce(_confirmations,0) < coalesce(minconf,1) THEN RAISE EXCEPTION 'Insufficient confirmations (minimum %)', minconf; END IF;
    t := public.post_transfer('deposit','deposit:'||dep.id,'deposit',dep.id,dep.asset_code,_verified_amount,
      'platform_custody',NULL,'user_available',dep.user_id);
    UPDATE public.deposits SET status='approved', verified_amount=_verified_amount, confirmations=_confirmations,
      review_note=_note, reviewed_by=auth.uid(), reviewed_at=now(), ledger_transaction_id=t WHERE id=_id;
    PERFORM public.notify(dep.user_id,'Deposit credited', _verified_amount||' '||dep.asset_code||' has been credited to your account.');
  ELSE
    UPDATE public.deposits SET status='rejected', review_note=_note, reviewed_by=auth.uid(), reviewed_at=now() WHERE id=_id;
    PERFORM public.notify(dep.user_id,'Deposit rejected', coalesce(_note,'Your deposit could not be verified.'));
  END IF;
  PERFORM public.write_audit(CASE WHEN _approve THEN 'deposit.approved' ELSE 'deposit.rejected' END,'deposit',_id::text,
    jsonb_build_object('verified_amount',_verified_amount,'confirmations',_confirmations,'note',_note));
END $$;

CREATE TABLE public.withdrawals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  asset_code text NOT NULL REFERENCES public.assets(code),
  network text NOT NULL,
  destination_address text NOT NULL,
  amount numeric(38,18) NOT NULL CHECK (amount > 0),
  idempotency_key text NOT NULL UNIQUE,
  status public.request_status NOT NULL DEFAULT 'pending',
  requires_dual_approval boolean NOT NULL DEFAULT false,
  first_approver uuid,
  first_approved_at timestamptz,
  second_approver uuid,
  second_approved_at timestamptz,
  tx_hash text,
  review_note text,
  completed_by uuid,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (second_approver IS NULL OR second_approver <> first_approver)
);
CREATE UNIQUE INDEX withdrawals_unique_hash ON public.withdrawals (lower(network), lower(tx_hash)) WHERE tx_hash IS NOT NULL;
GRANT SELECT ON public.withdrawals TO authenticated;
GRANT ALL ON public.withdrawals TO service_role;
ALTER TABLE public.withdrawals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own withdrawals or staff" ON public.withdrawals FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.is_staff(auth.uid()));

CREATE OR REPLACE FUNCTION public.request_withdrawal(_asset text, _network text, _destination text, _amount numeric, _idem text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE avail numeric; w uuid; thr numeric; kyc public.kyc_status; existing uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT id INTO existing FROM public.withdrawals WHERE idempotency_key = auth.uid()::text||':'||_idem;
  IF existing IS NOT NULL THEN RETURN existing; END IF;
  SELECT kyc_status INTO kyc FROM public.profiles WHERE id = auth.uid();
  IF kyc IS DISTINCT FROM 'approved' THEN RAISE EXCEPTION 'Identity verification must be approved before withdrawing'; END IF;
  IF _amount IS NULL OR _amount <= 0 THEN RAISE EXCEPTION 'Invalid amount'; END IF;
  IF length(btrim(_destination)) < 20 OR length(_destination) > 128 OR btrim(_destination) !~ '^[A-Za-z0-9:_-]+$' THEN RAISE EXCEPTION 'Invalid destination address'; END IF;
  IF length(btrim(_network)) = 0 OR length(_network) > 40 THEN RAISE EXCEPTION 'Invalid network'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.assets WHERE code=_asset AND asset_class='crypto' AND is_active) THEN RAISE EXCEPTION 'Unsupported asset'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext(auth.uid()::text||':'||_asset));
  SELECT coalesce(sum(credit - debit),0) INTO avail FROM public.ledger_entries
    WHERE user_id = auth.uid() AND asset_code = _asset AND account = 'user_available';
  IF avail < _amount THEN RAISE EXCEPTION 'Insufficient available balance'; END IF;
  SELECT (value)::text::numeric INTO thr FROM public.platform_config WHERE key='dual_approval_threshold';
  INSERT INTO public.withdrawals(user_id, asset_code, network, destination_address, amount, idempotency_key, requires_dual_approval)
    VALUES (auth.uid(), _asset, btrim(_network), btrim(_destination), _amount, auth.uid()::text||':'||_idem, _amount >= coalesce(thr, 10000))
    RETURNING id INTO w;
  PERFORM public.post_transfer('withdrawal_reserve','withdrawal_reserve:'||w,'withdrawal',w,_asset,_amount,
    'user_available',auth.uid(),'user_reserved',auth.uid());
  PERFORM public.write_audit('withdrawal.requested','withdrawal',w::text, jsonb_build_object('amount',_amount,'asset',_asset,'network',_network));
  RETURN w;
END $$;

CREATE OR REPLACE FUNCTION public.review_withdrawal(_id uuid, _action text, _note text, _tx_hash text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE w public.withdrawals;
BEGIN
  IF NOT public.is_finance(auth.uid()) THEN RAISE EXCEPTION 'Not authorized'; END IF;
  SELECT * INTO w FROM public.withdrawals WHERE id = _id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Withdrawal not found'; END IF;
  IF w.user_id = auth.uid() THEN RAISE EXCEPTION 'Cannot review your own withdrawal'; END IF;

  IF _action = 'approve' THEN
    IF w.status <> 'pending' THEN RAISE EXCEPTION 'Withdrawal is not pending'; END IF;
    IF w.first_approver IS NULL THEN
      UPDATE public.withdrawals SET first_approver=auth.uid(), first_approved_at=now(),
        status = CASE WHEN w.requires_dual_approval THEN 'pending'::public.request_status ELSE 'approved'::public.request_status END,
        review_note=coalesce(_note, review_note) WHERE id=_id;
    ELSIF w.requires_dual_approval AND w.second_approver IS NULL THEN
      IF w.first_approver = auth.uid() THEN RAISE EXCEPTION 'A different administrator must provide the second approval'; END IF;
      UPDATE public.withdrawals SET second_approver=auth.uid(), second_approved_at=now(), status='approved', review_note=coalesce(_note, review_note) WHERE id=_id;
    ELSE RAISE EXCEPTION 'Already approved'; END IF;
  ELSIF _action = 'reject' THEN
    IF w.status NOT IN ('pending','approved') THEN RAISE EXCEPTION 'Cannot reject at this stage'; END IF;
    PERFORM public.post_transfer('withdrawal_release','withdrawal_release:'||w.id,'withdrawal',w.id,w.asset_code,w.amount,
      'user_reserved',w.user_id,'user_available',w.user_id);
    UPDATE public.withdrawals SET status='rejected', review_note=_note WHERE id=_id;
    PERFORM public.notify(w.user_id,'Withdrawal rejected', coalesce(_note,'Your withdrawal was rejected and funds were returned to your available balance.'));
  ELSIF _action = 'complete' THEN
    IF w.status <> 'approved' THEN RAISE EXCEPTION 'Withdrawal must be fully approved first'; END IF;
    IF _tx_hash IS NULL OR btrim(_tx_hash) !~ '^(0x)?[A-Za-z0-9]{32,128}$' THEN RAISE EXCEPTION 'Valid on-chain transaction hash required'; END IF;
    PERFORM public.post_transfer('withdrawal_settle','withdrawal_settle:'||w.id,'withdrawal',w.id,w.asset_code,w.amount,
      'user_reserved',w.user_id,'platform_custody',NULL);
    UPDATE public.withdrawals SET status='completed', tx_hash=btrim(_tx_hash), completed_by=auth.uid(), completed_at=now() WHERE id=_id;
    PERFORM public.notify(w.user_id,'Withdrawal sent', w.amount||' '||w.asset_code||' was sent. Tx: '||btrim(_tx_hash));
  ELSE RAISE EXCEPTION 'Unknown action'; END IF;
  PERFORM public.write_audit('withdrawal.'||_action,'withdrawal',_id::text, jsonb_build_object('note',_note,'tx_hash',_tx_hash));
END $$;

CREATE OR REPLACE FUNCTION public.cancel_withdrawal(_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE w public.withdrawals;
BEGIN
  SELECT * INTO w FROM public.withdrawals WHERE id=_id AND user_id=auth.uid() FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Not found'; END IF;
  IF w.status <> 'pending' OR w.first_approver IS NOT NULL THEN RAISE EXCEPTION 'Withdrawal can no longer be cancelled'; END IF;
  PERFORM public.post_transfer('withdrawal_release','withdrawal_release:'||w.id,'withdrawal',w.id,w.asset_code,w.amount,
    'user_reserved',w.user_id,'user_available',w.user_id);
  UPDATE public.withdrawals SET status='cancelled' WHERE id=_id;
  PERFORM public.write_audit('withdrawal.cancelled','withdrawal',_id::text,'{}'::jsonb);
END $$;

CREATE TABLE public.investment_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  asset_code text NOT NULL REFERENCES public.assets(code),
  side text NOT NULL CHECK (side IN ('buy','sell')),
  amount_usd numeric(20,2) NOT NULL CHECK (amount_usd > 0),
  note text,
  status public.request_status NOT NULL DEFAULT 'pending',
  provider_reference text,
  review_note text,
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.investment_requests TO authenticated;
GRANT ALL ON public.investment_requests TO service_role;
ALTER TABLE public.investment_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own inv or staff" ON public.investment_requests FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.is_staff(auth.uid()));

CREATE OR REPLACE FUNCTION public.submit_investment_request(_asset text, _side text, _amount numeric, _note text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF _side NOT IN ('buy','sell') THEN RAISE EXCEPTION 'Invalid side'; END IF;
  IF _amount IS NULL OR _amount < 10 OR _amount > 10000000 THEN RAISE EXCEPTION 'Amount must be between 10 and 10,000,000 USD'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.assets WHERE code=_asset AND is_active) THEN RAISE EXCEPTION 'Unsupported asset'; END IF;
  INSERT INTO public.investment_requests(user_id, asset_code, side, amount_usd, note) VALUES (auth.uid(), _asset, _side, _amount, left(_note, 500)) RETURNING id INTO r;
  PERFORM public.write_audit('investment.requested','investment_request',r::text, jsonb_build_object('asset',_asset,'side',_side,'amount_usd',_amount));
  RETURN r;
END $$;

CREATE OR REPLACE FUNCTION public.review_investment_request(_id uuid, _status public.request_status, _provider_ref text, _note text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r public.investment_requests;
BEGIN
  IF NOT public.is_finance(auth.uid()) THEN RAISE EXCEPTION 'Not authorized'; END IF;
  IF _status NOT IN ('approved','rejected','completed') THEN RAISE EXCEPTION 'Invalid status'; END IF;
  SELECT * INTO r FROM public.investment_requests WHERE id=_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Not found'; END IF;
  IF r.status IN ('rejected','completed','cancelled') THEN RAISE EXCEPTION 'Request already closed'; END IF;
  IF _status = 'completed' AND coalesce(btrim(_provider_ref),'') = '' THEN RAISE EXCEPTION 'Provider execution reference required'; END IF;
  UPDATE public.investment_requests SET status=_status, provider_reference=coalesce(_provider_ref, provider_reference), review_note=_note, reviewed_by=auth.uid(), reviewed_at=now() WHERE id=_id;
  PERFORM public.notify(r.user_id,'Investment request '||_status::text, r.side||' '||r.asset_code||' $'||r.amount_usd);
  PERFORM public.write_audit('investment.'||_status::text,'investment_request',_id::text, jsonb_build_object('provider_ref',_provider_ref,'note',_note));
END $$;

CREATE TABLE public.watchlist (
  user_id uuid NOT NULL,
  asset_code text NOT NULL REFERENCES public.assets(code),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, asset_code)
);
GRANT SELECT, INSERT, DELETE ON public.watchlist TO authenticated;
GRANT ALL ON public.watchlist TO service_role;
ALTER TABLE public.watchlist ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own watchlist read" ON public.watchlist FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "own watchlist insert" ON public.watchlist FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "own watchlist delete" ON public.watchlist FOR DELETE TO authenticated USING (user_id = auth.uid());

CREATE TABLE public.support_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  subject text NOT NULL CHECK (length(subject) BETWEEN 3 AND 150),
  message text NOT NULL CHECK (length(message) BETWEEN 5 AND 4000),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','answered','closed')),
  staff_reply text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.support_tickets TO authenticated;
GRANT ALL ON public.support_tickets TO service_role;
ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own tickets or staff" ON public.support_tickets FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.is_staff(auth.uid()));
CREATE POLICY "create own ticket" ON public.support_tickets FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid() AND status='open' AND staff_reply IS NULL);

CREATE OR REPLACE FUNCTION public.reply_ticket(_id uuid, _reply text, _close boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE t public.support_tickets;
BEGIN
  IF NOT public.is_staff(auth.uid()) THEN RAISE EXCEPTION 'Not authorized'; END IF;
  UPDATE public.support_tickets SET staff_reply=left(_reply,4000), status=CASE WHEN _close THEN 'closed' ELSE 'answered' END WHERE id=_id RETURNING * INTO t;
  IF t.id IS NULL THEN RAISE EXCEPTION 'Not found'; END IF;
  PERFORM public.notify(t.user_id,'Support replied', t.subject);
  PERFORM public.write_audit('ticket.replied','support_ticket',_id::text,'{}'::jsonb);
END $$;

CREATE OR REPLACE FUNCTION public.submit_kyc()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p public.profiles;
BEGIN
  SELECT * INTO p FROM public.profiles WHERE id = auth.uid();
  IF p.full_name IS NULL OR p.country IS NULL OR p.date_of_birth IS NULL OR p.id_document_type IS NULL OR p.id_document_number IS NULL OR p.address IS NULL THEN
    RAISE EXCEPTION 'Complete all identity fields before submitting';
  END IF;
  IF p.kyc_status IN ('pending','approved') THEN RAISE EXCEPTION 'Verification already %', p.kyc_status; END IF;
  PERFORM set_config('app.kyc_review','on',true);
  UPDATE public.profiles SET kyc_status='pending', kyc_submitted_at=now(), kyc_note=NULL WHERE id=auth.uid();
  PERFORM set_config('app.kyc_review','off',true);
  PERFORM public.write_audit('kyc.submitted','profile',auth.uid()::text,'{}'::jsonb);
END $$;

CREATE OR REPLACE FUNCTION public.review_kyc(_user uuid, _approve boolean, _note text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT (public.has_role(auth.uid(),'support') OR public.is_finance(auth.uid())) THEN RAISE EXCEPTION 'Not authorized'; END IF;
  IF _user = auth.uid() THEN RAISE EXCEPTION 'Cannot review your own verification'; END IF;
  PERFORM set_config('app.kyc_review','on',true);
  UPDATE public.profiles SET kyc_status = CASE WHEN _approve THEN 'approved'::public.kyc_status ELSE 'rejected'::public.kyc_status END,
    kyc_note=_note, kyc_reviewed_by=auth.uid(), kyc_reviewed_at=now() WHERE id=_user AND kyc_status='pending';
  IF NOT FOUND THEN RAISE EXCEPTION 'No pending verification for this user'; END IF;
  PERFORM set_config('app.kyc_review','off',true);
  PERFORM public.notify(_user, CASE WHEN _approve THEN 'Identity verified' ELSE 'Identity verification rejected' END, _note);
  PERFORM public.write_audit(CASE WHEN _approve THEN 'kyc.approved' ELSE 'kyc.rejected' END,'profile',_user::text, jsonb_build_object('note',_note));
END $$;

CREATE OR REPLACE FUNCTION public.set_user_role(_user uuid, _role public.app_role, _grant boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(),'super_admin') THEN RAISE EXCEPTION 'Not authorized'; END IF;
  IF _user = auth.uid() AND _role = 'super_admin' AND NOT _grant THEN RAISE EXCEPTION 'You cannot remove your own super admin role'; END IF;
  IF _grant THEN INSERT INTO public.user_roles(user_id, role) VALUES (_user,_role) ON CONFLICT DO NOTHING;
  ELSE DELETE FROM public.user_roles WHERE user_id=_user AND role=_role; END IF;
  PERFORM public.write_audit(CASE WHEN _grant THEN 'role.granted' ELSE 'role.revoked' END,'user',_user::text, jsonb_build_object('role',_role));
END $$;

CREATE OR REPLACE FUNCTION public.set_config_value(_key text, _value jsonb)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(),'super_admin') THEN RAISE EXCEPTION 'Not authorized'; END IF;
  IF _key NOT IN ('dual_approval_threshold','min_deposit_confirmations') THEN RAISE EXCEPTION 'Unknown setting'; END IF;
  IF jsonb_typeof(_value) <> 'number' OR (_value)::text::numeric < 0 THEN RAISE EXCEPTION 'Value must be a non-negative number'; END IF;
  UPDATE public.platform_config SET value=_value, updated_by=auth.uid(), updated_at=now() WHERE key=_key;
  PERFORM public.write_audit('config.updated','platform_config',_key, jsonb_build_object('value',_value));
END $$;

CREATE OR REPLACE FUNCTION public.upsert_deposit_address(_asset text, _network text, _address text, _memo text, _active boolean)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r uuid;
BEGIN
  IF NOT public.is_finance(auth.uid()) THEN RAISE EXCEPTION 'Not authorized'; END IF;
  IF length(btrim(_address)) < 20 OR btrim(_address) !~ '^[A-Za-z0-9:_-]+$' THEN RAISE EXCEPTION 'Invalid address'; END IF;
  INSERT INTO public.deposit_addresses(asset_code, network, address, memo, is_active)
    VALUES (_asset, btrim(_network), btrim(_address), nullif(btrim(_memo),''), _active)
    ON CONFLICT (asset_code, network, address) DO UPDATE SET is_active=EXCLUDED.is_active, memo=EXCLUDED.memo
    RETURNING id INTO r;
  PERFORM public.write_audit('address.upserted','deposit_address',r::text, jsonb_build_object('asset',_asset,'network',_network,'active',_active));
  RETURN r;
END $$;

CREATE OR REPLACE FUNCTION public.set_asset_flags(_code text, _active boolean, _deposits boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(),'super_admin') THEN RAISE EXCEPTION 'Not authorized'; END IF;
  UPDATE public.assets SET is_active=_active, deposits_enabled=_deposits WHERE code=_code;
  PERFORM public.write_audit('asset.updated','asset',_code, jsonb_build_object('active',_active,'deposits',_deposits));
END $$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles(id, email, full_name) VALUES (NEW.id, NEW.email, NEW.raw_user_meta_data->>'full_name');
  INSERT INTO public.user_roles(user_id, role) VALUES (NEW.id, 'customer');
  IF NOT EXISTS (SELECT 1 FROM public.user_roles WHERE role='super_admin') THEN
    INSERT INTO public.user_roles(user_id, role) VALUES (NEW.id, 'super_admin');
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.submit_deposit(uuid,numeric,text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.review_deposit(uuid,boolean,numeric,int,text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.request_withdrawal(text,text,text,numeric,text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.review_withdrawal(uuid,text,text,text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.cancel_withdrawal(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.submit_investment_request(text,text,numeric,text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.review_investment_request(uuid,public.request_status,text,text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.reply_ticket(uuid,text,boolean) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.submit_kyc() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.review_kyc(uuid,boolean,text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.set_user_role(uuid,public.app_role,boolean) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.set_config_value(text,jsonb) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.upsert_deposit_address(text,text,text,text,boolean) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.set_asset_flags(text,boolean,boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_deposit(uuid,numeric,text), public.review_deposit(uuid,boolean,numeric,int,text),
  public.request_withdrawal(text,text,text,numeric,text), public.review_withdrawal(uuid,text,text,text), public.cancel_withdrawal(uuid),
  public.submit_investment_request(text,text,numeric,text), public.review_investment_request(uuid,public.request_status,text,text),
  public.reply_ticket(uuid,text,boolean), public.submit_kyc(), public.review_kyc(uuid,boolean,text),
  public.set_user_role(uuid,public.app_role,boolean), public.set_config_value(text,jsonb),
  public.upsert_deposit_address(text,text,text,text,boolean), public.set_asset_flags(text,boolean,boolean) TO authenticated;
