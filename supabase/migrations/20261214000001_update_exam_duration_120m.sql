-- Standardize all Kaoyan English objective-section mock exams from 75m to 120m (2 hours)
ALTER TABLE public.exams
  ALTER COLUMN duration_minutes SET DEFAULT 120;

UPDATE public.exams
SET duration_minutes = 120
WHERE duration_minutes IS NULL OR duration_minutes = 75;
