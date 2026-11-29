-- 2014 Kaoyan English II (ky2) Quality Audit Fixes
-- Exam ID: 307952b3-040c-5ab4-a893-687e97d737ec
-- Fixes: Append ' ________.' to incomplete Part A stems (Q22-Q34, Q36-Q40).

BEGIN;

UPDATE public.questions SET stem = 'The author''s attitude toward Americans'' watching TV is ________.' WHERE id = 'b27dd00d-8f50-5876-96de-0828c089977c' AND exam_id = '307952b3-040c-5ab4-a893-687e97d737ec';
UPDATE public.questions SET stem = 'McRib is mentioned in Paragraph 3 to show that ________.' WHERE id = '37839295-9353-5e12-9f0f-016dcf69126c' AND exam_id = '307952b3-040c-5ab4-a893-687e97d737ec';
UPDATE public.questions SET stem = 'According to the last paragraph, Happy Money ________.' WHERE id = '560c686e-741e-5c45-827a-df55a7121773' AND exam_id = '307952b3-040c-5ab4-a893-687e97d737ec';
UPDATE public.questions SET stem = 'This text mainly discusses how to ________.' WHERE id = 'ca84105c-0599-54e4-a76a-153666e6c28c' AND exam_id = '307952b3-040c-5ab4-a893-687e97d737ec';
UPDATE public.questions SET stem = 'According to the first paragraph, social psychologists have found that ________.' WHERE id = 'c077feae-4c61-5ebd-aa26-cb9176208bab' AND exam_id = '307952b3-040c-5ab4-a893-687e97d737ec';
UPDATE public.questions SET stem = 'Visual recognition is believed to be people''s ________.' WHERE id = '562914d4-088b-50bb-adc5-01a0c2677ec5' AND exam_id = '307952b3-040c-5ab4-a893-687e97d737ec';
UPDATE public.questions SET stem = 'Epley found that people with higher self-esteem tended to ________.' WHERE id = '021f1bdc-b579-5be9-8c90-8160276bbf8f' AND exam_id = '307952b3-040c-5ab4-a893-687e97d737ec';
UPDATE public.questions SET stem = 'The word "viscerally" (Line 2, Para. 5) is closest in meaning to ________.' WHERE id = 'fe2e5928-ce45-53c6-b338-b4cd59f2443d' AND exam_id = '307952b3-040c-5ab4-a893-687e97d737ec';
UPDATE public.questions SET stem = 'It can be inferred that Facebook is a self-enhancer''s paradise because people can ________.' WHERE id = 'b78f7600-b58a-5842-a18f-db7c5d3e8310' AND exam_id = '307952b3-040c-5ab4-a893-687e97d737ec';
UPDATE public.questions SET stem = 'According to the first paragraph, economic downturns would ________.' WHERE id = 'a51d825e-44ee-5ade-81df-d0b352b0ed0d' AND exam_id = '307952b3-040c-5ab4-a893-687e97d737ec';
UPDATE public.questions SET stem = 'The authors of Race Against the Machine argue that ________.' WHERE id = '53ba190a-e9f6-5ec0-8e77-a09feda0d31b' AND exam_id = '307952b3-040c-5ab4-a893-687e97d737ec';
UPDATE public.questions SET stem = 'Hagel argues that jobs in the U.S. are often ________.' WHERE id = 'e7c8fbdd-05dc-57a7-b94d-ec983baee0ab' AND exam_id = '307952b3-040c-5ab4-a893-687e97d737ec';
UPDATE public.questions SET stem = 'According to the last paragraph, Brynjolfsson and McAfee discussed ________.' WHERE id = '2b56a8c1-55df-5a85-9ebf-db130a0cfc37' AND exam_id = '307952b3-040c-5ab4-a893-687e97d737ec';
UPDATE public.questions SET stem = 'The author believes that the housing sector ________.' WHERE id = '0de3a9cb-cd30-5a8c-9cad-5d9d88cfb7f3' AND exam_id = '307952b3-040c-5ab4-a893-687e97d737ec';
UPDATE public.questions SET stem = 'It can be learned that affordable housing has ________.' WHERE id = '3e6064a7-5f7d-59ba-b898-1ce2429ff9a4' AND exam_id = '307952b3-040c-5ab4-a893-687e97d737ec';
UPDATE public.questions SET stem = 'According to Paragraph 5, George Osborne may ________.' WHERE id = 'a3f06882-ace5-5327-a651-bcb38884191d' AND exam_id = '307952b3-040c-5ab4-a893-687e97d737ec';
UPDATE public.questions SET stem = 'It can be inferred that a stable rental environment would ________.' WHERE id = 'f19c6b9b-534b-5026-a0a0-e8cb735e12eb' AND exam_id = '307952b3-040c-5ab4-a893-687e97d737ec';
UPDATE public.questions SET stem = 'The author believes that after 2015, the government may ________.' WHERE id = '333aa60c-b2a0-557b-ac02-3a29e5d736ad' AND exam_id = '307952b3-040c-5ab4-a893-687e97d737ec';

COMMIT;
