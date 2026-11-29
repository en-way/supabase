-- 2021 Kaoyan English II (ky2) Quality Audit Fixes
-- Exam ID: 4ebd819e-c832-5890-9048-ba16040a5607
-- Fixes: normalize exam_type='real', polish Q43 bracket formatting, fix Q44 Part B non-verbatim quote and typo.

BEGIN;

UPDATE public.exams SET exam_type = 'real' WHERE id = '4ebd819e-c832-5890-9048-ba16040a5607';
UPDATE public.questions SET explanation = '［定位/考点］段落主旨匹配（第4段）。
［解题思路］第四段先评价“这一做法（This step）”：看似过于顺从，实则是卸下上司心理防卫的明智之举。后举例说明“这一做法”：向上司请求表达异议的许可。最后指出该做法的作用：让上司更可能听取反对意见。综合可见，G项“请求允许表达异议”与该段主旨一致，其中Ask permission与⑤句Would that be OK的请求之意相符。
［错项排除］B项humble虽近义复现段首deferential,也与④⑤句would like to、Would that be OK体现的谦恭态度相符，但由②至⑤句可知，恭顺是为征得表达异议的许可这一目标服务，⑥⑦句也均围绕“上司许可与否（opt in says yes）”展开，［B］Stay humble仅契合段落首句，无法概括余下内容，故排除。' WHERE id = 'bb42d1f8-2299-5833-8fdd-685384bbb560' AND exam_id = '4ebd819e-c832-5890-9048-ba16040a5607';
UPDATE public.questions SET explanation = '［定位/考点］段落主旨匹配（第五段）。
［解题思路］第五段先建议读者在向上司表达异议时尽力在言行上保持克制中立（remain neutral in both your words and actions），随后说明紧张、焦虑等负面情绪对沟通说服力的破坏性影响，并给出两条具体平复情绪的可行做法：先深呼吸（deep breaths）以及更缓慢、更审慎地讲话（speak more slowly and deliberately）。可见本段重在建议避免负面情绪左右进言成败，［A］Stay calm（保持冷静）与本段主旨高度一致。
［错项排除］［B］Stay humble 强调收敛自信、虚心纳谏（第六段），［D］Be realistic about the risks 为常识干扰项，二者均未涉及情绪调控与呼吸语速控制。' WHERE id = 'b593c251-b556-5caf-bc5d-6ed83ccc479c' AND exam_id = '4ebd819e-c832-5890-9048-ba16040a5607';

COMMIT;
