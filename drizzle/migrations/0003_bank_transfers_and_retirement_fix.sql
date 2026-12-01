-- Fix: allow the retirement ledger account (contributions were rejected)
ALTER TABLE public.ledger_entries DROP CONSTRAINT ledger_entries_account_check;
ALTER TABLE public.ledger_entries ADD CONSTRAINT ledger_entries_account_check
  CHECK (account = ANY (ARRAY['user_available','user_reserved','user_retirement','platform_custody']));

-- Allow fiat currency assets for bank transfers
ALTER TABLE public.assets DROP CONSTRAINT assets_asset_class_check;
ALTER TABLE public.assets ADD CONSTRAINT assets_asset_class_check CHECK (asset_class = ANY (ARRAY['crypto','stock','fiat']));

-- Company bank accounts (admin managed)
CREATE TABLE public.company_bank_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  currency text NOT NULL REFERENCES public.assets(code),
  bank_name text NOT NULL,
  account_name text NOT NULL,
  account_number text NOT NULL,
  routing_code text,
  swift_code text,
  instructions text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.company_bank_accounts TO authenticated;
GRANT ALL ON public.company_bank_accounts TO service_role;
ALTER TABLE public.company_bank_accounts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "read active bank accounts" ON public.company_bank_accounts FOR SELECT TO authenticated
  USING (is_active OR (select public.is_staff((select auth.uid()))));

-- Bank transfer deposits with proof picture
CREATE TABLE public.bank_deposits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  bank_account_id uuid NOT NULL REFERENCES public.company_bank_accounts(id),
  currency text NOT NULL REFERENCES public.assets(code),
  amount numeric NOT NULL CHECK (amount > 0),
  reference text NOT NULL,
  proof_path text NOT NULL,
  status public.request_status NOT NULL DEFAULT 'pending',
  verified_amount numeric,
  review_note text,
  reviewed_by uuid,
  reviewed_at timestamptz,
  ledger_transaction_id uuid UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (bank_account_id, reference)
);
CREATE INDEX bank_deposits_user_idx ON public.bank_deposits (user_id, created_at DESC);
GRANT SELECT ON public.bank_deposits TO authenticated;
GRANT ALL ON public.bank_deposits TO service_role;
ALTER TABLE public.bank_deposits ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own bank deposits or staff" ON public.bank_deposits FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()) OR (select public.is_staff((select auth.uid()))));

-- Customer payout bank accounts
CREATE TABLE public.customer_bank_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  bank_name text NOT NULL CHECK (length(bank_name) BETWEEN 2 AND 100),
  account_name text NOT NULL CHECK (length(account_name) BETWEEN 2 AND 100),
  account_number text NOT NULL CHECK (length(account_number) BETWEEN 4 AND 40),
  routing_code text CHECK (routing_code IS NULL OR length(routing_code) <= 40),
  swift_code text CHECK (swift_code IS NULL OR length(swift_code) <= 20),
  country text CHECK (country IS NULL OR length(country) <= 60),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX customer_bank_accounts_user_idx ON public.customer_bank_accounts (user_id);
GRANT SELECT, INSERT, DELETE ON public.customer_bank_accounts TO authenticated;
GRANT ALL ON public.customer_bank_accounts TO service_role;
ALTER TABLE public.customer_bank_accounts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own bank accounts or staff read" ON public.customer_bank_accounts FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()) OR (select public.is_staff((select auth.uid()))));
CREATE POLICY "own bank accounts insert" ON public.customer_bank_accounts FOR INSERT TO authenticated
  WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "own bank accounts delete" ON public.customer_bank_accounts FOR DELETE TO authenticated
  USING (user_id = (select auth.uid()));

ALTER TABLE public.withdrawals ADD COLUMN bank_account_id uuid REFERENCES public.customer_bank_accounts(id);

-- Admin: add/update company bank account
CREATE OR REPLACE FUNCTION public.upsert_company_bank_account(_id uuid, _currency text, _bank text, _name text, _number text, _routing text, _swift text, _instructions text, _active boolean)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r uuid;
BEGIN
  IF NOT public.is_finance(auth.uid()) THEN RAISE EXCEPTION 'Not authorized'; END IF;
  IF length(btrim(coalesce(_bank,''))) < 2 OR length(btrim(coalesce(_name,''))) < 2 OR length(btrim(coalesce(_number,''))) < 4 THEN RAISE EXCEPTION 'Bank name, account name and account number are required'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.assets WHERE code=_currency AND asset_class='fiat') THEN RAISE EXCEPTION 'Unsupported currency'; END IF;
  IF _id IS NULL THEN
    INSERT INTO public.company_bank_accounts(currency,bank_name,account_name,account_number,routing_code,swift_code,instructions,is_active)
    VALUES (_currency,btrim(_bank),btrim(_name),btrim(_number),nullif(btrim(_routing),''),nullif(btrim(_swift),''),nullif(btrim(_instructions),''),coalesce(_active,true)) RETURNING id INTO r;
  ELSE
    UPDATE public.company_bank_accounts SET currency=_currency,bank_name=btrim(_bank),account_name=btrim(_name),account_number=btrim(_number),
      routing_code=nullif(btrim(_routing),''),swift_code=nullif(btrim(_swift),''),instructions=nullif(btrim(_instructions),''),is_active=coalesce(_active,true)
    WHERE id=_id RETURNING id INTO r;
  END IF;
  PERFORM public.write_audit('bank_account.upsert','company_bank_account',r::text,jsonb_build_object('active',_active));
  RETURN r;
END $$;

-- Customer: submit bank transfer with proof
CREATE OR REPLACE FUNCTION public.submit_bank_deposit(_bank_account_id uuid, _amount numeric, _reference text, _proof_path text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE b public.company_bank_accounts; d uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT * INTO b FROM public.company_bank_accounts WHERE id=_bank_account_id AND is_active;
  IF NOT FOUND THEN RAISE EXCEPTION 'Bank account not available'; END IF;
  IF _amount IS NULL OR _amount <= 0 THEN RAISE EXCEPTION 'Invalid amount'; END IF;
  IF length(btrim(coalesce(_reference,''))) < 4 OR length(_reference) > 80 THEN RAISE EXCEPTION 'Enter the transfer reference'; END IF;
  IF _proof_path IS NULL OR split_part(_proof_path,'/',1) <> auth.uid()::text THEN RAISE EXCEPTION 'Upload a picture of the transfer receipt'; END IF;
  IF EXISTS (SELECT 1 FROM public.bank_deposits WHERE bank_account_id=_bank_account_id AND reference=btrim(_reference)) THEN RAISE EXCEPTION 'This transfer reference was already submitted'; END IF;
  INSERT INTO public.bank_deposits(user_id,bank_account_id,currency,amount,reference,proof_path)
    VALUES (auth.uid(),b.id,b.currency,_amount,btrim(_reference),_proof_path) RETURNING id INTO d;
  PERFORM public.write_audit('bank_deposit.submitted','bank_deposit',d::text,jsonb_build_object('amount',_amount,'currency',b.currency));
  RETURN d;
END $$;

-- Admin: review bank transfer
CREATE OR REPLACE FUNCTION public.review_bank_deposit(_id uuid, _approve boolean, _verified_amount numeric, _note text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE d public.bank_deposits; t uuid;
BEGIN
  IF NOT public.is_finance(auth.uid()) THEN RAISE EXCEPTION 'Not authorized'; END IF;
  SELECT * INTO d FROM public.bank_deposits WHERE id=_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Deposit not found'; END IF;
  IF d.status <> 'pending' THEN RAISE EXCEPTION 'Deposit already reviewed'; END IF;
  IF d.user_id = auth.uid() THEN RAISE EXCEPTION 'Cannot review your own deposit'; END IF;
  IF _approve THEN
    IF _verified_amount IS NULL OR _verified_amount <= 0 THEN RAISE EXCEPTION 'Enter the amount received in the bank account'; END IF;
    t := public.post_transfer('bank_deposit','bank_deposit:'||d.id,'bank_deposit',d.id,d.currency,_verified_amount,'platform_custody',NULL,'user_available',d.user_id);
    UPDATE public.bank_deposits SET status='approved',verified_amount=_verified_amount,review_note=_note,reviewed_by=auth.uid(),reviewed_at=now(),ledger_transaction_id=t WHERE id=_id;
    PERFORM public.notify(d.user_id,'Bank transfer credited',_verified_amount||' '||d.currency||' was added to your wallet.');
  ELSE
    UPDATE public.bank_deposits SET status='rejected',review_note=_note,reviewed_by=auth.uid(),reviewed_at=now() WHERE id=_id;
    PERFORM public.notify(d.user_id,'Bank transfer not verified',coalesce(_note,'We could not verify your bank transfer.'));
  END IF;
  PERFORM public.write_audit(CASE WHEN _approve THEN 'bank_deposit.approved' ELSE 'bank_deposit.rejected' END,'bank_deposit',_id::text,jsonb_build_object('verified_amount',_verified_amount,'note',_note));
END $$;

-- Customer: request withdrawal to own bank account (reuses reservation + approval flow)
CREATE OR REPLACE FUNCTION public.request_bank_withdrawal(_asset text, _bank_account_id uuid, _amount numeric, _idem text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE avail numeric; w uuid; thr numeric; kyc public.kyc_status; existing uuid; ba public.customer_bank_accounts;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT id INTO existing FROM public.withdrawals WHERE idempotency_key = auth.uid()::text||':'||_idem;
  IF existing IS NOT NULL THEN RETURN existing; END IF;
  SELECT kyc_status INTO kyc FROM public.profiles WHERE id = auth.uid();
  IF kyc IS DISTINCT FROM 'approved' THEN RAISE EXCEPTION 'Identity verification must be approved before withdrawing'; END IF;
  IF _amount IS NULL OR _amount <= 0 THEN RAISE EXCEPTION 'Invalid amount'; END IF;
  SELECT * INTO ba FROM public.customer_bank_accounts WHERE id=_bank_account_id AND user_id=auth.uid();
  IF NOT FOUND THEN RAISE EXCEPTION 'Choose one of your saved bank accounts'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.assets WHERE code=_asset AND is_active AND asset_class IN ('fiat','crypto')) THEN RAISE EXCEPTION 'Unsupported asset'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext(auth.uid()::text||':'||_asset));
  SELECT coalesce(sum(credit - debit),0) INTO avail FROM public.ledger_entries WHERE user_id=auth.uid() AND asset_code=_asset AND account='user_available';
  IF avail < _amount THEN RAISE EXCEPTION 'Insufficient available balance'; END IF;
  SELECT (value)::text::numeric INTO thr FROM public.platform_config WHERE key='dual_approval_threshold';
  INSERT INTO public.withdrawals(user_id,asset_code,network,destination_address,amount,idempotency_key,requires_dual_approval,bank_account_id)
    VALUES (auth.uid(),_asset,'Bank transfer',ba.bank_name||' · '||ba.account_name||' · '||ba.account_number,_amount,auth.uid()::text||':'||_idem,_amount >= coalesce(thr,10000),ba.id)
    RETURNING id INTO w;
  PERFORM public.post_transfer('withdrawal_reserve','withdrawal_reserve:'||w,'withdrawal',w,_asset,_amount,'user_available',auth.uid(),'user_reserved',auth.uid());
  PERFORM public.write_audit('withdrawal.requested','withdrawal',w::text,jsonb_build_object('amount',_amount,'asset',_asset,'method','bank'));
  RETURN w;
END $$;

-- review_withdrawal: bank payouts complete with a bank reference instead of an on-chain hash
CREATE OR REPLACE FUNCTION public.review_withdrawal(_id uuid, _action text, _note text, _tx_hash text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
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
    IF w.bank_account_id IS NOT NULL THEN
      IF _tx_hash IS NULL OR length(btrim(_tx_hash)) < 4 OR length(_tx_hash) > 128 THEN RAISE EXCEPTION 'Bank transfer reference required'; END IF;
    ELSIF _tx_hash IS NULL OR btrim(_tx_hash) !~ '^(0x)?[A-Za-z0-9]{32,128}$' THEN RAISE EXCEPTION 'Valid on-chain transaction hash required'; END IF;
    PERFORM public.post_transfer('withdrawal_settle','withdrawal_settle:'||w.id,'withdrawal',w.id,w.asset_code,w.amount,
      'user_reserved',w.user_id,'platform_custody',NULL);
    UPDATE public.withdrawals SET status='completed', tx_hash=btrim(_tx_hash), completed_by=auth.uid(), completed_at=now() WHERE id=_id;
    PERFORM public.notify(w.user_id,'Withdrawal sent', w.amount||' '||w.asset_code||' was sent. Ref: '||btrim(_tx_hash));
  ELSE RAISE EXCEPTION 'Unknown action'; END IF;
  PERFORM public.write_audit('withdrawal.'||_action,'withdrawal',_id::text, jsonb_build_object('note',_note,'tx_hash',_tx_hash));
END $function$;

REVOKE EXECUTE ON FUNCTION public.upsert_company_bank_account(uuid,text,text,text,text,text,text,text,boolean), public.submit_bank_deposit(uuid,numeric,text,text), public.review_bank_deposit(uuid,boolean,numeric,text), public.request_bank_withdrawal(text,uuid,numeric,text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.upsert_company_bank_account(uuid,text,text,text,text,text,text,text,boolean), public.submit_bank_deposit(uuid,numeric,text,text), public.review_bank_deposit(uuid,boolean,numeric,text), public.request_bank_withdrawal(text,uuid,numeric,text) TO authenticated;

-- Private storage policies for transfer receipts (bucket created separately)
CREATE POLICY "upload own transfer proof" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'transfer-proofs' AND (storage.foldername(name))[1] = (select auth.uid())::text);
CREATE POLICY "read own or staff transfer proof" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'transfer-proofs' AND ((storage.foldername(name))[1] = (select auth.uid())::text OR (select public.is_staff((select auth.uid())))));