-- 2019 Kaoyan English II (ky2) Quality Audit Fixes
-- Exam ID: 0c9161be-007f-5eef-87e7-977c93b9e486
-- Fixes: Text 4 Para 1 aligned with Yellow Book; Q23/Q25 explanation fixes; append blank to 16 Part A stems.

BEGIN;

UPDATE public.passages SET content = 'Arnold Schwarzenegger, Dia Mirza and Adrian Grenier have a message for you: It''s easy to beat plastic. They''re part of a bunch of celebrities starring in a new video for World Environment Day — encouraging you, the consumer, to swap out your single-use plastic staples to combat the plastics crisis.

The key messages that have been put together for World Environment Day do include a call for governments to enact legislation to curb single-use plastics. But the overarching message is directed at individuals.

My concern with leaving it up to the individual, however, is our limited sense of what needs to be achieved. On their own, taking our own bags to the grocery store or quitting plastic straws, for example, will accomplish little and require very little of us. They could even be detrimental, satisfying a need to have "done our bit" without ever progressing onto bigger, bolder, more effective actions — a kind of "moral licensing" that allays our concerns and stops us doing more and asking more of those in charge.

While the conversation around our environment and our responsibility toward it remains centered on shopping bags and straws, we''re ignoring the balance of power that implies that as "consumers" we must shop sustainably, rather than as "citizens" hold our governments and industries to account to push for real systemic change.

It''s important to acknowledge that the environment isn''t everyone''s priority — or even most people''s. We shouldn''t expect it to be. In her latest book, Why Good People Do Bad Environmental Things, Wellesley College professor Elizabeth R. DeSombre argues that the best way to collectively change the behavior of large numbers of people is for the change to be structural.

This might mean implementing policy such as a plastic tax that adds a cost to environmentally problematic action, or banning single-use plastics altogether. India has just announced it will "eliminate all single-use plastic in the country by 2022." There are also incentive-based ways of making better environmental choices easier, such as ensuring recycling is at least as easy as trash disposal.

DeSombre isn''t saying people should stop caring about the environment. It''s just that individual actions are too slow, she says, for that to be the only, or even primary, approach to changing widespread behavior.

None of this is about writing off the individual. It''s just about putting things into perspective. We don''t have time to wait. We need progressive policies that shape collective action (and rein in polluting businesses), alongside engaged citizens pushing for change.' WHERE id = '9a3faac8-4546-5da0-8093-ff85a1eee5ba' AND exam_id = '0c9161be-007f-5eef-87e7-977c93b9e486';
UPDATE public.questions SET stem = 'Researchers think that guilt can be a good thing because it may help ________.' WHERE id = '461b9439-1380-5c57-b030-0b03c2f5a4a7' AND exam_id = '0c9161be-007f-5eef-87e7-977c93b9e486';
UPDATE public.questions SET stem = 'According to Paragraph 2, many people still consider guilt to be ________.' WHERE id = 'ec8af097-acaa-5195-a3e0-6f42af623302' AND exam_id = '0c9161be-007f-5eef-87e7-977c93b9e486';
UPDATE public.questions SET stem = 'Vaish holds that the rethinking about guilt comes from an awareness that ________.', explanation = '［考点提炼］观点态度题（考查学者Vaish对内疚感反思根源的认识）。

［解题思路］第二段中Vaish指出对内疚感的新反思源于一种更广泛的认知：情绪并非非黑即白，即“emotions aren''t binary — feelings that may be advantageous in one context may be harmful in another”（情绪并非二元对立——在某种语境下有益的情绪在另一种语境下可能有害）。同一种情绪在不同语境下可发挥相反作用，［D］an emotion can play opposing roles 准确同义转换了 advantageous in one context / harmful in another，故选［D］。

［错项排除］［A］情绪与语境无关与原文“在某一语境中有益、在另一语境中可能有害”直接相悖；［B］强调情绪具社会建设性仅局限于正面，遗漏了有益与无益的辩证对比；［C］情绪稳定有利于健康偏离文本论述核心。' WHERE id = '9450d67d-b64f-5cc0-a2ab-d8848e385878' AND exam_id = '0c9161be-007f-5eef-87e7-977c93b9e486';
UPDATE public.questions SET stem = 'Malti and others have shown that cooperation and sharing ________.' WHERE id = '07008f2f-b765-53dc-babe-bb3b9c49502b' AND exam_id = '0c9161be-007f-5eef-87e7-977c93b9e486';
UPDATE public.questions SET stem = 'The word "transgressions" (Line 4, Para. 5) is closest in meaning to ________.', explanation = '［考点提炼］词义句意题（考查代词语境与词汇含义推断）。

［解题思路］划线词位于第五段②句：In a 2014 study, for example, Malti looked at 244 children... she rated each child''s overall sympathy level and his or her tendency to feel negative emotions after moral transgressions（马尔蒂评估了孩子整体的同情心水平及其在面临道德越轨行为后的负面情绪倾向）。第六段末句进一步通过孩子的亲社会表现解释道："We can be prosocial because we caused harm and we feel regret."（我们可以因自己造成了伤害并感到悔恨而做出亲社会行为）。造成伤害、引发违背道德良知的行为即为道德越轨/过错，transgressions在此即指wrongdoings（违法行为，过失，过错），故选［D］。

［错项排除］［A］teachings（教导）；［B］discussions（讨论）；［C］restrictions（限制），均与道德过失行为的含义相差甚远。' WHERE id = 'd1b17cb7-1d97-5e7b-bd6a-02a2719a7a87' AND exam_id = '0c9161be-007f-5eef-87e7-977c93b9e486';
UPDATE public.questions SET stem = 'By saying "one of the harder challenges", the author implies that ________.' WHERE id = '04da79d1-80ab-5aab-8b8d-b82d8078062f' AND exam_id = '0c9161be-007f-5eef-87e7-977c93b9e486';
UPDATE public.questions SET stem = 'To maintain forests as valuable "carbon sinks", we may need to ________.' WHERE id = '39f990f8-bc30-5cb8-8e75-cf045e251f4a' AND exam_id = '0c9161be-007f-5eef-87e7-977c93b9e486';
UPDATE public.questions SET stem = 'California''s Forest Carbon Plan endeavors to ________.' WHERE id = '5981d5ad-909d-5d6e-81c3-c89d9f3d747e' AND exam_id = '0c9161be-007f-5eef-87e7-977c93b9e486';
UPDATE public.questions SET stem = 'The author''s attitude to California''s plan can best be described as ________.' WHERE id = 'd2c83126-ce8a-59c6-8097-0411f7f74910' AND exam_id = '0c9161be-007f-5eef-87e7-977c93b9e486';
UPDATE public.questions SET stem = 'One trouble with U.S. agricultural workforce is ________.' WHERE id = '8fa6d8e9-2612-51cf-b0e8-b1f8cef699b1' AND exam_id = '0c9161be-007f-5eef-87e7-977c93b9e486';
UPDATE public.questions SET stem = 'Agricultural employers complain about the H-2A visa for its ________.' WHERE id = '8a00299b-6eb5-5515-b66f-85c86eb42851' AND exam_id = '0c9161be-007f-5eef-87e7-977c93b9e486';
UPDATE public.questions SET stem = 'Some celebrities star in a new video to ________.' WHERE id = '4031257c-e9e0-50fe-850c-84825d04cd60' AND exam_id = '0c9161be-007f-5eef-87e7-977c93b9e486';
UPDATE public.questions SET stem = 'The author is concerned that "moral licensing" may ________.' WHERE id = 'e88e3d21-30ae-59e6-a392-0774f937cf3d' AND exam_id = '0c9161be-007f-5eef-87e7-977c93b9e486';
UPDATE public.questions SET stem = 'By pointing out our identity "citizens", the author indicates that ________.' WHERE id = '9af31d69-0bc6-5834-8ee8-fbb3c0020f56' AND exam_id = '0c9161be-007f-5eef-87e7-977c93b9e486';
UPDATE public.questions SET stem = 'DeSombre argues that the best way for a collective change should be ________.' WHERE id = '4d6e5457-9e2c-5149-b022-c9a0e4461cc7' AND exam_id = '0c9161be-007f-5eef-87e7-977c93b9e486';
UPDATE public.questions SET stem = 'The author concludes that individual efforts ________.' WHERE id = '3d02466e-5343-563d-9019-b5301cf7514b' AND exam_id = '0c9161be-007f-5eef-87e7-977c93b9e486';

COMMIT;
