alter table public.course_payments
  add column if not exists usd_to_ngn_rate numeric(18, 8);

alter table public.course_payments
  drop constraint if exists course_payments_currency_check,
  add constraint course_payments_currency_check
    check (currency in ('NGN', 'USD')),
  drop constraint if exists course_payments_usd_to_ngn_rate_check,
  add constraint course_payments_usd_to_ngn_rate_check
    check (
      usd_to_ngn_rate is null
      or (currency = 'USD' and usd_to_ngn_rate > 0)
    );

update public.referral_program_settings
set commission_rate = 20, updated_at = now()
where singleton = true;

alter table public.referral_program_settings
  alter column commission_rate set default 20;
