-- Defense-in-depth protection for internal Stripe webhook state.
-- These tables are not client-facing. No anon/authenticated policies are intentional:
-- webhook RPCs execute as their postgres-owned SECURITY DEFINER owner, while the
-- pending-subscription queue retains its existing service_role grants and RLS bypass.

alter table private.stripe_webhook_config enable row level security;
alter table private.stripe_webhook_events enable row level security;
alter table private.stripe_subscription_status_pending enable row level security;

-- Explicitly preserve the no-direct-client-access contract.
revoke all on table
  private.stripe_webhook_config,
  private.stripe_webhook_events,
  private.stripe_subscription_status_pending
from anon, authenticated;
