-- Track successful shortlet guest-verification email delivery.
-- Apply this migration only to the MAIN Source Stays website Supabase project.
ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS verification_email_sent_at timestamptz;

COMMENT ON COLUMN public.bookings.verification_email_sent_at IS
  'Timestamp when the guest-verification email for this shortlet booking was successfully sent.';
