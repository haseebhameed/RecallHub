# Manual rollback scripts

Files here are reviewed inverse operations for matching migrations. Supabase does not apply this directory automatically. Never run a rollback against a hosted or data-bearing database without an approved backup, dependency review and explicit target confirmation.

The Phase 1 foundation rollback drops `user_settings` before `profiles`, then removes the private trigger helper. It is valid only while no later migration depends on these objects.
