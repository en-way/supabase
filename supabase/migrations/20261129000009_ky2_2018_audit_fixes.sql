-- 2018 Kaoyan English II (ky2) Quality Audit Fixes
-- Exam ID: 8868dd40-75bf-590b-98a4-a516c5e1c161
-- Fixes: append ' ________.' to Part A stems Q21-Q28, Q30-Q40 (Q29 ends with '?').

BEGIN;

UPDATE public.questions SET stem = 'A broken bike chain is mentioned to show students'' lack of ________.' WHERE id = 'aabcdf3f-02cb-50c1-bf5b-c4187bb43f65' AND exam_id = '8868dd40-75bf-590b-98a4-a516c5e1c161';
UPDATE public.questions SET stem = 'There exists the prejudice that vocational education is for kids who ________.' WHERE id = 'e2f7fb07-a122-5ee1-b647-de1c8c6443fe' AND exam_id = '8868dd40-75bf-590b-98a4-a516c5e1c161';
UPDATE public.questions SET stem = 'We can infer from Paragraph 5 that high school graduates ________.' WHERE id = '82eeac46-292f-549b-8a19-846232e66a3e' AND exam_id = '8868dd40-75bf-590b-98a4-a516c5e1c161';
UPDATE public.questions SET stem = 'The headlong push into bachelor''s degrees for all ________.' WHERE id = '27e30145-09be-548c-8e9b-647c7de7128a' AND exam_id = '8868dd40-75bf-590b-98a4-a516c5e1c161';
UPDATE public.questions SET stem = 'The author''s attitude toward Koziatek''s school can be described as ________.' WHERE id = '43f49c8e-caf2-575b-a970-ffb770837088' AND exam_id = '8868dd40-75bf-590b-98a4-a516c5e1c161';
UPDATE public.questions SET stem = 'The word "plummeting" (Para. 2) is closest in meaning to ________.' WHERE id = '065b2d66-6a23-5450-9bbb-59b1c7f70fd6' AND exam_id = '8868dd40-75bf-590b-98a4-a516c5e1c161';
UPDATE public.questions SET stem = 'According to Paragraph 3, the use of renewable energy in America ________.' WHERE id = '67bf6310-abba-5f5c-ba33-38b4f42ae8d5' AND exam_id = '8868dd40-75bf-590b-98a4-a516c5e1c161';
UPDATE public.questions SET stem = 'It can be learned that in Iowa, ________.' WHERE id = '8c96576d-2663-54e9-8ab2-37c48d22d04e' AND exam_id = '8868dd40-75bf-590b-98a4-a516c5e1c161';
UPDATE public.questions SET stem = 'It can be inferred from the last paragraph that renewable energy ________.' WHERE id = 'a47f4413-f2eb-5b8b-a3f4-b760f32ba065' AND exam_id = '8868dd40-75bf-590b-98a4-a516c5e1c161';
UPDATE public.questions SET stem = 'According to Paragraph 1, Facebook acquired WhatsApp for its ________.' WHERE id = 'b40a8264-84ba-58d0-88a4-e91c6c380c1d' AND exam_id = '8868dd40-75bf-590b-98a4-a516c5e1c161';
UPDATE public.questions SET stem = 'Linking phone numbers to Facebook identities may ________.' WHERE id = '498f1cd4-cdeb-55df-b4fb-86081cd848c4' AND exam_id = '8868dd40-75bf-590b-98a4-a516c5e1c161';
UPDATE public.questions SET stem = 'According to the author, competition law ________.' WHERE id = '8b0f3f5e-3080-5a90-b0d9-e0501aecbc05' AND exam_id = '8868dd40-75bf-590b-98a4-a516c5e1c161';
UPDATE public.questions SET stem = 'Competition law as presently interpreted can hardly protect Facebook users because ________.' WHERE id = '1a30c7a2-c630-5beb-ae92-245cb1bbe8d3' AND exam_id = '8868dd40-75bf-590b-98a4-a516c5e1c161';
UPDATE public.questions SET stem = 'The ants analogy is used to illustrate ________.' WHERE id = 'f5d63b81-7702-5d86-9fe2-4ad756c987f0' AND exam_id = '8868dd40-75bf-590b-98a4-a516c5e1c161';
UPDATE public.questions SET stem = 'The key to mastering the art of deep work is to ________.' WHERE id = '497dd171-727b-5532-bddf-121fb89432b1' AND exam_id = '8868dd40-75bf-590b-98a4-a516c5e1c161';
UPDATE public.questions SET stem = 'The study in the early 1980s cited by Harford shows that ________.' WHERE id = 'b3daf8d9-3679-5795-bc8c-cef3e978caf4' AND exam_id = '8868dd40-75bf-590b-98a4-a516c5e1c161';
UPDATE public.questions SET stem = 'According to Newport, idleness is ________.' WHERE id = 'cdc9d9fa-6558-5d2c-a4e2-3ba15b7be02f' AND exam_id = '8868dd40-75bf-590b-98a4-a516c5e1c161';
UPDATE public.questions SET stem = 'Pillay believes that our brains'' shift between being focused and unfocused ________.' WHERE id = 'fb4a2a25-db56-55dc-94ea-a09a314a765c' AND exam_id = '8868dd40-75bf-590b-98a4-a516c5e1c161';
UPDATE public.questions SET stem = 'This text is mainly about ________.' WHERE id = 'fdcc858c-5c03-5f7e-8094-a1354832446b' AND exam_id = '8868dd40-75bf-590b-98a4-a516c5e1c161';

COMMIT;
