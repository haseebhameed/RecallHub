# Manual rollback scripts

Files here are reviewed inverse operations for matching migrations. Supabase does not apply this directory automatically. Never run a rollback against a hosted or data-bearing database without an approved backup, dependency review and explicit target confirmation.

The Phase 1 foundation rollback drops `user_settings` before `profiles`, then removes the private trigger helper. It is valid only while no later migration depends on these objects.

The private Storage foundation rollback is deliberately two-stage because Supabase protects managed Storage metadata from direct SQL deletion. First, the SQL file verifies both RecallHub buckets are empty and removes only RecallHub policies. Second, remove the empty buckets through the official Storage API. `remove-empty-storage-buckets.mjs` performs that second stage only for a synthetic loopback stack and only for the two exact RecallHub bucket IDs. It refuses remote URLs. A hosted rollback requires a separate approved operator procedure, verified target, backup and dependency review. Files must be reviewed and removed through the Storage API under the approved memory-protection or privacy-erasure workflow before any rollback.

The import provenance foundation rollback drops `conversations`, then `import_files`, then `import_runs`. It is valid only after confirming no later message, evidence, search, asset or job tables depend on these records. It does not remove source objects from Storage.

The message revision foundation rollback drops immutable `message_revisions` before stable `messages`. It is valid only before later evidence, search, asset or extracted-domain records reference either table.

The taxonomy foundation rollback removes the breadcrumb view, conversation tag/category links, tags, categories and the private cycle-prevention trigger function in dependency order. It is valid only before later search or domain records depend on taxonomy IDs.

The asset metadata foundation rollback removes derivatives, source links and original metadata in dependency order. It never removes objects from either private Storage bucket; hosted/data-bearing rollback requires separately reviewed reference and erasure handling.

The original upload size rollback clears the `source-originals` bucket limit. It changes no objects, but afterwards only the project-wide limit applies to direct uploads.

The hybrid lexical search rollback removes the search functions, triggers, vocabulary and `search_chunks`. All of it is derived from preserved titles and message revisions, and reapplying the migration rebuilds it. The web application requires `hybrid_search`, so deploy a compatible application version first.

The knowledge records rollback removes the record tables, view and functions. Records are entered by the owner and cannot be rebuilt, so the script stops when any record exists.
