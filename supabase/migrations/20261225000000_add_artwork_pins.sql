alter table public.artwork
  add column pinned boolean not null default false,
  add column pin_order integer;

alter table public.artwork
  add constraint artwork_pin_order_matches_pinned
  check (
    (pinned = false and pin_order is null)
    or (pinned = true and pin_order is not null)
  );
