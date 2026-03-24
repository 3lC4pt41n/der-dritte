-- L2: Add 'terminated_safety' to room_status enum
-- When a session is terminated due to accumulated safety incidents,
-- the room is set to this status to prevent further messages.
ALTER TYPE room_status ADD VALUE IF NOT EXISTS 'terminated_safety' AFTER 'closed';
