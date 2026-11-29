-- 2017 Kaoyan English II (ky2) Quality Audit Fixes
-- Exam ID: 68de78c3-98c6-507b-9a1e-566833a7f00b
-- Fixes: Q23 explanation accurate Para 3 quotes/refs; append ' ________.' to Q21-Q40 stems.

BEGIN;

UPDATE public.questions SET stem = 'According to Paragraph 1, Parkrun has ________.' WHERE id = 'c413129c-78ed-5902-9eb4-4c73ce2ede0d' AND exam_id = '68de78c3-98c6-507b-9a1e-566833a7f00b';
UPDATE public.questions SET stem = 'The author believes that London''s Olympic "legacy" has failed to ________.' WHERE id = 'c6dd7f77-4390-5e92-81af-f2e9e60acbbb' AND exam_id = '68de78c3-98c6-507b-9a1e-566833a7f00b';
UPDATE public.questions SET explanation = '［考点提炼］对比细节题（第三段）。
［解题思路］第三段指出奥运会将大众参与与培养精英混为一谈，过分强调获胜与精英主义（The stress on success over taking part was intimidating for newcomers）。与此形成鲜明对比的是，Parkrun 欢迎所有普通跑者，并不追求少数精英成绩，即不强调精英主义（does not emphasize elitism）。
［错项排除］[A]项发现人才属于奥运体系的追求；[B]项聚焦大众比赛与 Parkrun 不设门槛、重在参与的理念相违背；[D]项与第三段明确提到的欢迎“气喘吁吁的新手（a puffed-out first-timer being clapped over the line）”相矛盾。', stem = 'Parkrun is different from Olympic games in that it ________.' WHERE id = 'ef0ea473-3ce8-5cff-a52b-fb3254587682' AND exam_id = '68de78c3-98c6-507b-9a1e-566833a7f00b';
UPDATE public.questions SET stem = 'With regard to mass sports, the author holds that governments should ________.' WHERE id = '750b56ea-a1b4-5a37-9425-12e9938a25ac' AND exam_id = '68de78c3-98c6-507b-9a1e-566833a7f00b';
UPDATE public.questions SET stem = 'The author''s attitude to what UK governments have done for sports is ________.' WHERE id = '26b482b9-19ba-5d44-bb4d-6b2e75c535a1' AND exam_id = '68de78c3-98c6-507b-9a1e-566833a7f00b';
UPDATE public.questions SET stem = 'According to Jenny Radesky, digital products are designed to ________.' WHERE id = 'a1d07ff3-9a6e-5541-8940-14eddaf52d9b' AND exam_id = '68de78c3-98c6-507b-9a1e-566833a7f00b';
UPDATE public.questions SET stem = 'Radesky''s food-testing exercise shows that mothers'' use of devices ________.' WHERE id = 'ff4843dc-b2f0-516c-b003-d1e9fb0e50b6' AND exam_id = '68de78c3-98c6-507b-9a1e-566833a7f00b';
UPDATE public.questions SET stem = 'Radesky cites the "still face experiment" to show that ________.' WHERE id = '04fa0c38-3b0d-508d-ba2a-bd1535d2b7be' AND exam_id = '68de78c3-98c6-507b-9a1e-566833a7f00b';
UPDATE public.questions SET stem = 'The oppressive ideology mentioned by Tronick requires parents to ________.' WHERE id = 'fd487e28-3307-5f48-9e96-23b5acd2227e' AND exam_id = '68de78c3-98c6-507b-9a1e-566833a7f00b';
UPDATE public.questions SET stem = 'According to Tronick, kids'' use of screens may ________.' WHERE id = 'cd97b415-532d-59e1-b5a3-d3ecde49697c' AND exam_id = '68de78c3-98c6-507b-9a1e-566833a7f00b';
UPDATE public.questions SET stem = 'One of the reasons for high-school graduates not taking a gap year is that ________.' WHERE id = '399792d1-04b4-524f-bfdf-a48e669df59c' AND exam_id = '68de78c3-98c6-507b-9a1e-566833a7f00b';
UPDATE public.questions SET stem = 'Studies from the US and Australia imply that taking a gap year helps ________.' WHERE id = '0d06041a-e982-5273-97cd-05ebffc8bf60' AND exam_id = '68de78c3-98c6-507b-9a1e-566833a7f00b';
UPDATE public.questions SET stem = 'The word "acclimation" (Para. 3) is closest in meaning to ________.' WHERE id = '9a1b1c30-14d7-56ca-96fa-90a11eb4a529' AND exam_id = '68de78c3-98c6-507b-9a1e-566833a7f00b';
UPDATE public.questions SET stem = 'A gap year may save money for students by helping them ________.' WHERE id = '269d7810-ce3e-5aeb-981c-d256153c4aad' AND exam_id = '68de78c3-98c6-507b-9a1e-566833a7f00b';
UPDATE public.questions SET stem = 'The most suitable title for this text would be ________.' WHERE id = '3eb46b03-8b14-5905-b3e1-0d0869973bf0' AND exam_id = '68de78c3-98c6-507b-9a1e-566833a7f00b';
UPDATE public.questions SET stem = 'More frequent wildfires have become a national concern because in 2015 they ________.' WHERE id = '2f22b13c-13f3-5965-9773-70355058acde' AND exam_id = '68de78c3-98c6-507b-9a1e-566833a7f00b';
UPDATE public.questions SET stem = 'Moritz calls for the use of "a magnifying glass" to ________.' WHERE id = 'b48d13e9-b664-5847-aa89-bceb0e768776' AND exam_id = '68de78c3-98c6-507b-9a1e-566833a7f00b';
UPDATE public.questions SET stem = 'While admitting that climate is a key element, Moritz notes that ________.' WHERE id = 'f1cd8c5e-5a05-54f3-bf8c-670acdbdd8ee' AND exam_id = '68de78c3-98c6-507b-9a1e-566833a7f00b';
UPDATE public.questions SET stem = 'The overly simplified view Moritz mentions is a result of failing to ________.' WHERE id = 'eecc91d0-d9f1-54e9-a25b-de280d7d4ce2' AND exam_id = '68de78c3-98c6-507b-9a1e-566833a7f00b';
UPDATE public.questions SET stem = 'Professor Balch points out that fire is something man should ________.' WHERE id = 'da1b1f33-5767-58d7-8dc9-7af2ec00219e' AND exam_id = '68de78c3-98c6-507b-9a1e-566833a7f00b';

COMMIT;
