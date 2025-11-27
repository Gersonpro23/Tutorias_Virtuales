/*
  # Add DNI and password fields to profiles table

  1. Changes
    - Add `dni` column (text, unique) to profiles table
    - Add `password_hash` column (text, nullable) to profiles table
    - Add unique constraint on dni column
    - Add index on dni for faster lookups

  2. Security
    - Maintain existing RLS policies
    - No changes to existing security model
*/

-- Add dni column with unique constraint
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS dni text;
ALTER TABLE profiles ADD CONSTRAINT profiles_dni_key UNIQUE (dni);

-- Add password_hash column (nullable for users who haven't set passwords yet)
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS password_hash text;

-- Add index on dni for faster lookups
CREATE INDEX IF NOT EXISTS idx_profiles_dni ON profiles (dni);