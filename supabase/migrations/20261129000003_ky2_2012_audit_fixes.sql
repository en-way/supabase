-- Round 3: 2012 KY2 Audit Fixes (Q20, Q21, Q22, Q23, Q28, Q36)
BEGIN;

-- 2012 Q20
UPDATE public.questions
SET
    stem = 'Choose the best option for blank [20] in the passage:',
    explanation = '【命题解密】上下文语义与介词短语。空格修饰表语“the most important person in their lives”。at that point指代“在那个历史关头/在二战爆发的生死存亡时刻”，对于被纳粹铁蹄践踏而获得解放的各国民众而言，冲锋陷阵的美国大兵正是彼时他们生命中最重要的人，呼应开篇“that''s not how it used to be”，故选[D]。[A] on the contrary（恰恰相反）逻辑转折不当；[B] by this means（以此方式）表手段；[C] from the outset（从一开始）超出二战特定时间范围。'
WHERE id = 'ed90a071-3a6c-5403-8b5d-74b7c4dc29c4';

-- 2012 Q21
UPDATE public.questions
SET
    stem = 'It is implied in Paragraph 1 that nowadays homework ______.',
    explanation = '【命题解密】推理判断题。定位至第一段①句“Homework has never been terribly popular with students and even many parents, but in recent years it has been particularly scorned”。句中“has been particularly scorned（近年来尤其受到唾弃/受到指责）”与选项[A]“is receiving more criticism（正在受到更多批评）”构成同义替换，故选[A]。[B]项忽略否定词never，将文意彻底反向曲解；[C]项曲解②句“revising their thinking on this educational ritual”，学区只是在重新思考这一惯例，并未取消；[D]项与③句“with the exception of some advanced courses（高级课程除外）”完全相悖。'
WHERE id = '9774aad1-0438-5a69-bdd4-392fa375928f';

-- 2012 Q22
UPDATE public.questions
SET
    stem = 'L.A. Unified has made the rule about homework mainly because poor students ______.',
    explanation = '【命题解密】事实细节题。定位至第二段①句“This rule is meant to address the difficulty that students from impoverished or chaotic homes might have in completing their homework”。句中“the difficulty... in completing their homework（来自贫困或混乱家庭的学生在完成作业方面可能遇到的困难）”与选项[C]“may have problems finishing their homework”完美同义对应，故选[C]。[A]项无中生有推断贫困生期望不高；[B]项将第二段作者指出的新规危险倾向“降低对贫困生的要求”颠倒为学生主动要求；[D]项并未提及贫困生大发抱怨。'
WHERE id = 'd0a7d759-dd38-50ef-b92f-cc70db74c393';

-- 2012 Q23
UPDATE public.questions
SET
    stem = 'According to Paragraph 3, one problem with the policy is that it may ______.',
    explanation = '【命题解密】推理判断题。定位至第三段②句“But with homework counting for no more than 10% of their grades, students can easily skip half their homework and see very little difference on their report cards”。作者指出，由于家庭作业在总分中占比极低，学生即使少做一半作业在成绩单上也看不出任何区别，这必然会严重挫伤学生完成作业的积极性。选项[D]“discourage students from doing homework（打击学生做作业的积极性）”是对此处文意的准确归纳，故选[D]。[A]项混淆very little difference与indifference（漠不关心）；[B]项无端引申州考权威性受损；[C]项将未能授权教师夸大为限制权力。'
WHERE id = 'ab1ba06f-3dc2-52ae-b6b3-6c068089d818';

-- 2012 Q28
UPDATE public.questions
SET
    stem = 'The author suggests that our perception of children''s psychological development was much influenced by ______.',
    explanation = '【命题解密】事实细节题。
【精准定位】定位至第三段①至③句“I had not realised how profoundly marketing trends dictated our perception of what is natural to kids, including our core beliefs about their psychological development. Take the toddler. I assumed that phase was something experts developed after years of research into children''s behaviour: wrong. Turns out, according to Daniel Cook, a historian of childhood consumerism, it was popularised as a marketing trick by clothing manufacturers in the 1930s”。
作者直白指出，商业营销趋势深刻支配了我们对儿童天性及心理发展的核心认知，甚至连“学步期（toddler）”也是1930年代服装制造商为促销发明的营销手段。[B]项“the marketing of products for children（针对儿童产品的市场营销）”精准对应，故选[B]。
【错项排除】[A]项“对儿童天性的观察”只是受营销趋势支配的认知对象（what is natural to kids），并非原因；[C]项“对儿童行为的研究”在③句被作者以“wrong”明确否定；[D]项“儿童消费研究”偷换了童年消费主义历史学家Daniel Cook的身份背景。'
WHERE id = '89e9ba07-9ec6-535e-a8f7-5aa64df6ce79';

-- 2012 Q36
UPDATE public.questions
SET
    stem = 'By saying "to find silver linings" (Line 1, Para. 2) the author suggests that the jobless try to ______.',
    explanation = '【命题解密】词句推断题。定位至第二段①②句“No one tries harder than the jobless to find silver linings in this national economic disaster. Many said that unemployment, while extremely painful, had improved them in some ways: they had become less materialistic...”。英语成语every cloud has a silver lining意为“黑暗中总有一丝光明”。后文具体解释失业者虽然痛苦，但也在努力寻找积极意义（如变得不那么贪图物质、理财更为审慎、更加体谅他人艰辛）。选项[D]“look on the bright side of the recession（看到经济萧条中积极光明的一面）”与find silver linings语义完全一致，故选[D]。[A]寻求补贴、[B]牟取暴利、[C]探究失业原因均与语境无关。'
WHERE id = 'cfcc2197-ad15-557d-9f92-f5565b791e88';

COMMIT;
