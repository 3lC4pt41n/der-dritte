-- Migration: Greeting Seeding and Trigger Cleanup
-- Date: 2026-03-17
-- Purpose:
-- 1. Remove the legacy room activation trigger (on_room_activated) and its handler
-- 2. Create a new security-definer RPC to seed private greetings in conversation threads
-- 3. Greetings are only inserted if the thread has no messages yet
-- 4. Greeting messages carry special metadata {"mode": "GREETING"} for UI handling

-- Drop the legacy trigger and its function
DROP TRIGGER IF EXISTS on_room_activated ON rooms;
DROP FUNCTION IF EXISTS handle_room_activated();

-- Create the new security-definer RPC for seeding greetings
CREATE OR REPLACE FUNCTION seed_private_greeting(
  p_thread_id uuid,
  p_greeting_text text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_message_count int;
BEGIN
  -- Check if the thread has any messages yet
  SELECT COUNT(*) INTO v_message_count
  FROM messages
  WHERE thread_id = p_thread_id;

  -- Only insert if no messages exist
  IF v_message_count = 0 THEN
    INSERT INTO messages (
      thread_id,
      sender_id,
      content,
      metadata,
      created_at
    )
    VALUES (
      p_thread_id,
      NULL, -- Mediator message (Der Dritte)
      p_greeting_text,
      '{"mode": "GREETING"}'::jsonb,
      NOW()
    );
  END IF;
END;
$$;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION seed_private_greeting(uuid, text) TO authenticated;
