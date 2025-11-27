/*
  # Add Zoom Integration Fields to Sessions Table

  1. Changes
    - Add `zoom_meeting_id` column to store Zoom meeting ID
    - Add `zoom_join_url` column to store the join URL for participants
    - Add `zoom_start_url` column to store the start URL for hosts
    - Add `zoom_password` column to store meeting password

  2. Notes
    - These fields are optional and will be populated when a Zoom meeting is created
    - Using text type for flexibility with Zoom's ID format
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sesiones' AND column_name = 'zoom_meeting_id'
  ) THEN
    ALTER TABLE sesiones ADD COLUMN zoom_meeting_id text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sesiones' AND column_name = 'zoom_join_url'
  ) THEN
    ALTER TABLE sesiones ADD COLUMN zoom_join_url text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sesiones' AND column_name = 'zoom_start_url'
  ) THEN
    ALTER TABLE sesiones ADD COLUMN zoom_start_url text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sesiones' AND column_name = 'zoom_password'
  ) THEN
    ALTER TABLE sesiones ADD COLUMN zoom_password text;
  END IF;
END $$;
