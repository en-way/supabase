-- Round 17: ky1 2017 audit fixes (standardize Q31/32/34 blanks, fix Q17/34/35/42)
BEGIN;
UPDATE public.questions SET explanation = $q$［考点提炼］句内语义＋动词用法。
［解题思路］本题考查谓语动词，句子较长，首先明确宾语为“拥抱的减压、有益健康等好处”，介词 to 引出宾语复合结构“某种荷尔蒙的释放”。上文“拥抱表明关系亲密，有助于产生被支持感（从而减缓压力）”暗示“拥抱发挥作用的关键在于它能加强亲密感”，再结合空格句后半句“它（荷尔蒙）促进关系亲密感”，推知“该荷尔蒙是拥抱作用背后的生理因素”，attribute 常用于 attribute A to B 的结构，［C］attribute 符合文意。
［错项排除］［A］transfer 或表示“地理位置的搬迁，转移”，或表示“感觉、疾病、权力等的转移，传染，转让等”，常用于 transfer (sth./sb.) (from ...) to ... 结构中。［B］commit 或表示“某人承诺做某事、遵守协议或遵从安排等”，常用于 commit sb./yourself to sth. / to doing sth. 结构中；两种用法均不能用于说明“拥抱的好处（抽象内容）vs 荷尔蒙（生理激素）”之间的关系。［D］return 作及物动词与 to 搭配时，用于三种结构：（1）return sth. to somewhere；（2）return sb. to sth.；（3）return sth. to sth.，均不能用于说明两者关系。$q$ WHERE id = '5ced15dc-ad32-5c30-ae9e-f41a93d060c6'::uuid AND exam_id = '4fd42872-4822-5786-8d16-0317051bf03d'::uuid;
UPDATE public.questions SET stem = $s$Robert F. Kennedy is cited because he ________.$s$ WHERE id = 'fdc8f8b0-cbd2-594b-bccd-23639890981f'::uuid AND exam_id = '4fd42872-4822-5786-8d16-0317051bf03d'::uuid;
UPDATE public.questions SET stem = $s$It can be inferred from Paragraph 2 that ________.$s$ WHERE id = 'f5b7793d-a361-53df-8e88-4867123fc060'::uuid AND exam_id = '4fd42872-4822-5786-8d16-0317051bf03d'::uuid;
UPDATE public.questions SET stem = $s$In the last two paragraphs, the author suggests that ________.$s$, explanation = $q$［精准定位］第六段指出 GDP 不足以衡量国家的整体发展状况，因为它无法衡量“环境质量、教育成果”等能提升民众幸福感的重要因素。第七段则给出应对建议：政策制定者不应一味忧心 GDP，而应采取实际行动、努力提升社会福利。可见，考虑 GDP 以外的因素极为重要，［C］正确。
［命题解密］正确项［C］是对第六段 it is no longer enough / It does not include important factors ... 和第七段 refocus efforts on improving well-being rather than simply worrying about GDP ... 的概括改写。
［错项排除］［A］将第七段“预测显示英国经济将因脱欧遭受重创”篡改为与之完全相悖的“英国将迎来经济繁荣”。［B］将第七段①句 a decline 和文中关键词 high GDP 之间强加因果关联：实际并非“高 GDP 预示经济下滑”，而是“经济打击会导致日常服务下滑，从而影响国民幸福感，只求高 GDP 则无法避免这一厄运”。［D］将第七段②句“要重新努力‘提升福利’而非‘忧心 GDP 数字’”偷换为“要谨慎处理经济问题”。
［技巧总结］本题借作者认可之观点考查末两段主旨。解答此类题时需注意：（1）否定词、否定句以及取舍关系词尤其体现文章观点，应作为重点关注对象；（2）干扰项常由细节信息篡改而来或把细节信息与文章高频词杂糅而得，应予以警惕。具体来说，第六段完全否定词 no longer，否定句 it does not include 明确 GDP 局限、暗示对“关乎民众幸福感、生活质量等民生因素”进行衡量之重要；第七段再度以取舍关系词 rather than 强调民生因素（well-being）的重要性及“唯 GDP 论”的错误性，选项［C］最为契合。［A］、［D］由细节信息篡改而来，［B］将细节信息与高频词杂糅。$q$ WHERE id = 'd1ebd962-7006-52e7-9362-c0357c273afe'::uuid AND exam_id = '4fd42872-4822-5786-8d16-0317051bf03d'::uuid;
UPDATE public.questions SET explanation = $q$［精准定位］文章首两段质疑 GDP 的观点，并聚焦“英国脱欧事件”予以强调；第三至五段则以近期研究发现“英国及其他主要经济体未能将高 GDP 转化为民生福祉”暗示高 GDP 并不等同于国民幸福；第六、七段则明确指出“GDP 无法衡量环境质量、教育成果等关乎民生的重要因素，因此政策制定者不能一味忧心 GDP，而应努力提升社会福利”。可见，全文以“英国脱欧”为反例，指出高 GDP 并非等同于幸福感，不足以衡量国家发展，［A］正确。
［命题解密］正确项［A］既锁定了文章核心论点“GDP 在衡量民生方面存在局限性（High GDP But Inadequate Well-being）”，又明确了文章切入点：“以英国为反例，给各国以警醒（a UK lesson）”。
［错项排除］［B］将文章观点“GDP 不足以衡量国家经济活动”篡改为与之完全相反的“GDP 是全球经济健康之窗”。［C］肯尼迪只是 GDP 的批判者，并非终结者，无力概括全篇。［D］将文中信息“英国人选择脱欧在一定程度上是不满幸福感的持续下降”篡改夸大为“脱欧是英国实现幸福之路”。$q$ WHERE id = '9f9617c1-4907-5dc3-8c1b-d9b7758bdc40'::uuid AND exam_id = '4fd42872-4822-5786-8d16-0317051bf03d'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文逻辑衔接。
［选项推测］已经确定位置的［A］段首句提及“狄更斯发表了第一篇随笔”，故推知上文必定涉及狄更斯开始写随笔并向杂志社投稿的过程。
［答案敲定］［E］段先介绍了狄更斯早年工作经历（父亲出狱后在律师事务所当差），之后指出他在当议会记者期间注意观察并记录周围生活中的奇闻趣事，写成随笔后开始向不知名的杂志投稿，与［A］段“第一篇随笔发表”正好形成“写稿投稿→发表”的叙述顺序，逻辑合理，衔接顺畅，故敲定［E］为正确项。
［干扰项排除］其余未选段落（如［C］［G］）均发生在《博兹札记》或《匹克威克外传》出版之后，时间顺序明显晚于［A］段，无法置于［A］之前。$q$ WHERE id = 'b2eb06e9-efab-51fb-a2d7-af6cce12a16f'::uuid AND exam_id = '4fd42872-4822-5786-8d16-0317051bf03d'::uuid;
COMMIT;
