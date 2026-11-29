-- 2015 Kaoyan English II (ky2) Quality Audit Fixes
-- Exam ID: 17ca33c3-66f2-5ae0-a1ba-847f507dd6e4
-- Fixes: Q9 & Q30 explanation paragraph/sentence refs; append ' ________.' to 17 Part A stems.

BEGIN;

UPDATE public.questions SET explanation = '［考点提炼］形容词语义辨析与后文词汇照应。
［精准定位］第五段第一至二句：so we are more likely to feel [9]... To avoid this uneasiness, we...
［命题解密］紧接着第二句点出 To avoid this uneasiness（为了避免这种不安），this uneasiness 回指第[9]空，说明与陌生人交流比与熟人相处更容易感到焦虑不安，故 [C] anxious 正确。
［错项排除］[A] comfortable（舒适的）与 [B] confident（自信的）情感极性相反；[D] angry（愤怒的）不符合面对陌生人时的紧张拘束心理。' WHERE id = '3f740472-eb95-515d-8558-6acc622dfe2d' AND exam_id = '17ca33c3-66f2-5ae0-a1ba-847f507dd6e4';
UPDATE public.questions SET stem = 'According to Paragraph 1, most previous surveys found that home ________.' WHERE id = '4394470c-896a-56a9-8fa2-b1293af11b34' AND exam_id = '17ca33c3-66f2-5ae0-a1ba-847f507dd6e4';
UPDATE public.questions SET stem = 'The blurring of working women''s roles refers to the fact that ________.' WHERE id = 'b25a81f5-0b46-5880-9662-4cf12aea8b6b' AND exam_id = '17ca33c3-66f2-5ae0-a1ba-847f507dd6e4';
UPDATE public.questions SET stem = 'The word "moola" (Line 4, Para. 4) most probably means ________.' WHERE id = '823a0ce6-390b-5047-8b41-6254e1e92b37' AND exam_id = '17ca33c3-66f2-5ae0-a1ba-847f507dd6e4';
UPDATE public.questions SET stem = 'The home front differs from the workplace in that ________.' WHERE id = '98538f23-b60a-5fd8-9dfb-2fe1266de0c7' AND exam_id = '17ca33c3-66f2-5ae0-a1ba-847f507dd6e4';
UPDATE public.questions SET stem = 'Recruiting more first-generation students has ________.' WHERE id = '0dcecb1f-4660-512c-8045-dafbbf725ee7' AND exam_id = '17ca33c3-66f2-5ae0-a1ba-847f507dd6e4';
UPDATE public.questions SET stem = 'The authors of the research article are optimistic because ________.' WHERE id = '8c51480b-fb64-5512-9cab-a015014a24ec' AND exam_id = '17ca33c3-66f2-5ae0-a1ba-847f507dd6e4';
UPDATE public.questions SET stem = 'The study suggests that most first-generation students ________.' WHERE id = '64c765b5-aa19-5dc9-b0f4-ea42ee4ac773' AND exam_id = '17ca33c3-66f2-5ae0-a1ba-847f507dd6e4';
UPDATE public.questions SET stem = 'The authors of the paper believe that first-generation students ________.' WHERE id = 'ca2d10ac-4ca3-532d-8c69-821aa8a18b54' AND exam_id = '17ca33c3-66f2-5ae0-a1ba-847f507dd6e4';
UPDATE public.questions SET explanation = '［考点提炼］推理引申题与因果归因。
［精准定位］第五段第二至三句：And this becomes more of a problem when colleges don''t talk about the class advantages and disadvantages... "Because US colleges and universities seldom acknowledge how social class can affect students'' educational experiences..."
［命题解密］最后一段指出，高校对不同群体的阶层优劣势避而不谈，很少承认社会阶层对教育体验的影响，导致第一代学生无法认清自身困境根源。这说明高校对于第一代大学生的学业适应困境“负有部分责任（colleges are partly responsible for the problem in question）”。故 D 项正确。
［错项排除］A项与第五段高校充斥中产阶级文化相悖；B项将责任推给学生，与作者批评高校漠视立场相反；C项正反颠倒，社会阶层差距带来的是困境而非丰富体验。', stem = 'We may infer from the last paragraph that ________.' WHERE id = '8d1111ec-a31d-57a9-8ec0-ea53fe759226' AND exam_id = '17ca33c3-66f2-5ae0-a1ba-847f507dd6e4';
UPDATE public.questions SET stem = 'According to Nancy Koehn, office language has become ________.' WHERE id = 'bb75770c-ea12-5187-b82e-b343d3e7b433' AND exam_id = '17ca33c3-66f2-5ae0-a1ba-847f507dd6e4';
UPDATE public.questions SET stem = '"Team"-oriented corporate vocabulary is closely related to ________.' WHERE id = 'a76cca03-1e01-5907-b7f6-1c444dd8dcac' AND exam_id = '17ca33c3-66f2-5ae0-a1ba-847f507dd6e4';
UPDATE public.questions SET stem = 'Khurana believes that the importation of terminology aims to ________.' WHERE id = '2cd02f6a-e40f-5f62-8005-52d6f3c9f416' AND exam_id = '17ca33c3-66f2-5ae0-a1ba-847f507dd6e4';
UPDATE public.questions SET stem = 'It can be inferred that Lean In ________.' WHERE id = '5afc313b-9ce9-5ec3-b27c-f35374862dbb' AND exam_id = '17ca33c3-66f2-5ae0-a1ba-847f507dd6e4';
UPDATE public.questions SET stem = 'Many people work part-time because they ________.' WHERE id = '241b619c-3f75-546f-ac0a-b966b63854f5' AND exam_id = '17ca33c3-66f2-5ae0-a1ba-847f507dd6e4';
UPDATE public.questions SET stem = 'Involuntary part-time employment in the US ________.' WHERE id = '6ff6118c-6272-50da-bc3e-2c1faea82977' AND exam_id = '17ca33c3-66f2-5ae0-a1ba-847f507dd6e4';
UPDATE public.questions SET stem = 'It can be learned that with Obamacare, ________.' WHERE id = '4ebd9995-67ca-559c-b652-d0fe74f24f54' AND exam_id = '17ca33c3-66f2-5ae0-a1ba-847f507dd6e4';
UPDATE public.questions SET stem = 'The text mainly discusses ________.' WHERE id = '0e9740df-e51c-5eae-a326-e855670b38ca' AND exam_id = '17ca33c3-66f2-5ae0-a1ba-847f507dd6e4';

COMMIT;
