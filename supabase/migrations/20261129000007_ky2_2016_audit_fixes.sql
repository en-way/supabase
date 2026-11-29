-- 2016 Kaoyan English II (ky2) Quality Audit Fixes
-- Exam ID: 65f67ba3-fe8c-5113-be4d-48917cef6c59
-- Fixes: Q1, Q29, Q41 explanation refinements; append ' ________.' to 18 Part A stems.

BEGIN;

UPDATE public.questions SET explanation = '［考点提炼］连词辨析与宾语从句引导词。
［解题思路］空格所在句为“And new research suggests that happiness might influence [1] firms work, too.”，其中 influence 之后为宾语从句。结合前文“Happy people work differently...”，此处顺承指幸福感也会影响“企业运作的方式”。how 引导宾语从句，意为“如何、……的方式”，符合句意逻辑。
［错项排除］[A] why 意为“为什么”，表原因，此处文章并非探讨企业为什么运作；[C] where 意为“在哪里”，表地点，后文并无地点逻辑承接；[D] when 意为“何时”，表时间，均与文意不符。' WHERE id = '78a62575-6d2b-5ff4-9d29-3190bcfacb0f' AND exam_id = '65f67ba3-fe8c-5113-be4d-48917cef6c59';
UPDATE public.questions SET stem = 'Cortina holds that early exposure to computer science makes it easier to ________.' WHERE id = '53c9c437-37c4-5c7c-87b9-089ae0c27c7c' AND exam_id = '65f67ba3-fe8c-5113-be4d-48917cef6c59';
UPDATE public.questions SET stem = 'In delivering lessons for high-schoolers, Flatiron has considered their ________.' WHERE id = 'be117f18-982f-5a04-9d92-c28b3182a171' AND exam_id = '65f67ba3-fe8c-5113-be4d-48917cef6c59';
UPDATE public.questions SET stem = 'Deborah Seehorn believes that the skills learned at Flatiron will ________.' WHERE id = 'f0a4e986-0e49-530d-9336-fdc0a144d89f' AND exam_id = '65f67ba3-fe8c-5113-be4d-48917cef6c59';
UPDATE public.questions SET stem = 'According to the last paragraph, Flatiron students are expected to ________.' WHERE id = '75a5d4ad-7fe2-59e3-b304-30bbdec6ab45' AND exam_id = '65f67ba3-fe8c-5113-be4d-48917cef6c59';
UPDATE public.questions SET stem = 'The word "coax" (Line 4, Para. 6) is closest in meaning to ________.' WHERE id = '061e0664-ca87-5e9c-8ff8-e8d6225fb6b5' AND exam_id = '65f67ba3-fe8c-5113-be4d-48917cef6c59';
UPDATE public.questions SET stem = 'The major reason for listing the lesser prairie chicken as threatened is ________.' WHERE id = 'a325cd34-29ac-5b1b-b8ee-e33101287d8c' AND exam_id = '65f67ba3-fe8c-5113-be4d-48917cef6c59';
UPDATE public.questions SET stem = 'The "threatened" tag disappointed some environmentalists in that it ________.' WHERE id = 'a5e9f2ec-e0c6-5489-8131-e06ac39943d0' AND exam_id = '65f67ba3-fe8c-5113-be4d-48917cef6c59';
UPDATE public.questions SET explanation = '［精准定位］根据人名 Ashe 定位至第 3 段最后一句。
［解题思路］第 3 段末尾引用 Ashe 的原话明确指出：“Overall, the idea is to let ''states remain in the driver''s seat for managing the species,'' Ashe said.”。in the driver''s seat 是地道英语习语，意为“处于控制地位、居于主导/领先地位”。由此可知，Ashe 认为主导物种管理的是各个州（the states）。选项 [D] the states 是原文的直接对应，故为正确答案。
［错项排除］[A] the federal government（联邦政府），Ashe 明确主张将控制权下放给州；[B] the wildlife agencies（野生动物机构），文中 WAFWA 负责的是 monitoring progress，并非主导治理的掌舵者；[C] the landowners（土地所有者），土地所有者是合作与补偿对象，并不掌控主导地位。', stem = 'According to Ashe, the leading role in managing the species is ________.' WHERE id = '42b58b3a-f1dc-5f90-b82e-6de589130f29' AND exam_id = '65f67ba3-fe8c-5113-be4d-48917cef6c59';
UPDATE public.questions SET stem = 'Jay Lininger would most likely support ________.' WHERE id = 'a6e37580-37a1-507e-bdb8-afdc21ea75ac' AND exam_id = '65f67ba3-fe8c-5113-be4d-48917cef6c59';
UPDATE public.questions SET stem = 'The usual time-management techniques don''t work because ________.' WHERE id = '6df939b8-31e0-5f28-8ee1-969a496c1512' AND exam_id = '65f67ba3-fe8c-5113-be4d-48917cef6c59';
UPDATE public.questions SET stem = 'The "empty bottles" metaphor illustrates that people feel a pressure to ________.' WHERE id = 'f26d82a8-185d-5285-8a4e-83952980f708' AND exam_id = '65f67ba3-fe8c-5113-be4d-48917cef6c59';
UPDATE public.questions SET stem = 'Eberle would agree that scheduling regular times for reading helps ________.' WHERE id = 'a5e2930d-fb7e-5174-80c9-aed5ea4a200e' AND exam_id = '65f67ba3-fe8c-5113-be4d-48917cef6c59';
UPDATE public.questions SET stem = '"Carry a book with you at all times" can work if ________.' WHERE id = 'e32a1401-e94a-51b1-b131-eaf043a9a1d3' AND exam_id = '65f67ba3-fe8c-5113-be4d-48917cef6c59';
UPDATE public.questions SET stem = 'The best title for this text could be ________.' WHERE id = '36656550-8007-5be9-8cd5-17626e51d867' AND exam_id = '65f67ba3-fe8c-5113-be4d-48917cef6c59';
UPDATE public.questions SET stem = 'One cross-generation mark of a successful life is ________.' WHERE id = '6b5771cf-cf5a-5a5c-9a32-933c6c13f34a' AND exam_id = '65f67ba3-fe8c-5113-be4d-48917cef6c59';
UPDATE public.questions SET stem = 'It can be learned from Paragraph 3 that young people tend to ________.' WHERE id = '338c7252-a273-5f94-9ab4-54747b7754af' AND exam_id = '65f67ba3-fe8c-5113-be4d-48917cef6c59';
UPDATE public.questions SET stem = 'The priorities and expectations defined by the young will ________.' WHERE id = '72a0348f-27ba-58cf-8dbd-420f5de23be9' AND exam_id = '65f67ba3-fe8c-5113-be4d-48917cef6c59';
UPDATE public.questions SET stem = 'Both young and old agree that ________.' WHERE id = '696753cb-bed1-5bdc-a40e-49dad6375722' AND exam_id = '65f67ba3-fe8c-5113-be4d-48917cef6c59';
UPDATE public.questions SET explanation = '［精准定位］根据段落 [41] 的核心内容定位分析。
［解题思路］第 [41] 节开篇提到：“What does a child do when he''s sad? He cries. When he''s angry? He shouts. Scared? Probably a bit of both.” 说明小孩喜怒哀乐自然流露。接着批评成人往往压抑情感（suppressing emotions），最后总结指出成年人应该像孩子一样：“find a way to acknowledge and express what we feel appropriately, and then—again, like children—move on”（找到合理承认和宣泄情感的方式）。选项 [D] Express your emotions（表达你的情绪）精准涵盖了整段主旨，故为正确答案。
［错项排除］[A] Be silly（傻一点），对应后文大笑与顽皮；[B] Have fun（享受乐趣），对应规划时间做喜爱的事；[C] Ask for help（寻求帮助），文中未提及求助；[E] Don''t overthink it（别想太多），对应末尾不过分强求幸福；[F] Be easily pleased（容易满足），对应一件 T 恤就能开心。' WHERE id = '3ccfd460-6ffa-5a9f-af60-6f9f27b08f71' AND exam_id = '65f67ba3-fe8c-5113-be4d-48917cef6c59';

COMMIT;
