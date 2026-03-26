-- ============================================================
-- DR S3: Essence Evidence Linking — Source Message IDs
-- ============================================================
-- Stores the 1-N message IDs that plausibilize each essence card.
-- Server-only audit trail — NOT exposed to clients via the view.
-- The existing essence_cards_view already selects specific columns,
-- so source_message_ids is automatically excluded from client reads.
-- ============================================================

ALTER TABLE essence_cards ADD COLUMN IF NOT EXISTS
  source_message_ids UUID[] DEFAULT '{}';

COMMENT ON COLUMN essence_cards.source_message_ids IS
  'DR S3: Message UUIDs that served as evidence for this essence card. Server-only audit trail, not exposed via essence_cards_view.';
