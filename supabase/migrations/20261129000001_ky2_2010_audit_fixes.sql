-- Round 1: 2010 KY2 Audit Fixes (Q14, Q21, Q22, Q24, Q25, Q27, Q28, Q31, Q34, Q36)
BEGIN;

-- 2010 Q14
UPDATE public.questions
SET
    stem = 'Choose the best option for blank [14] in the passage:',
    explanation = '［考点提炼］动词词义辨析与应急行政调配语境。
［解题思路］全句指出：联邦卫生官员从国家应急储备库（the national stockpile）中为儿童专门“[14]”了一大批抗病毒药物达菲（Tamiflu）。release 在此取“公开投放、紧急调拨发放”之意，准确契合政府解封战备物资流向医院药房的举措，故选［A］。
［错项排除］［B］relayed（转播信号、传递口信）、［C］relieved（缓解疼痛、解救负担）与［D］remained（停留、保持，不及物）均无法与“从国家库存中调拨药物”匹配。'
WHERE id = '2b7a809c-6be6-5386-96ff-3211ece1935b';

-- 2010 Q21
UPDATE public.questions
SET
    stem = 'In the first paragraph, Damien Hirst''s sale was referred to as “a last victory” because ________.',
    explanation = '［精准定位］根据题干关键词Damien Hirst''s sale及a last victory迅速定位至第一段。首句指出：艺术品市场历史上长达一个世纪的牛市在达米恩·赫斯特作品专场拍卖会上以一种戏剧性的方式落幕。②句指出：除两件作品外全部成交，创下单人专场纪录。紧接着③④句点明：“这是最后的一场胜利。当拍卖师叫价之时，华尔街最古老的投行之一雷曼兄弟在纽约申请破产（As the auctioneer called out bids, in New York one of the oldest banks on Wall Street, Lehman Brothers, filed for bankruptcy）”。
［命题解密］正确项［D］ it was successfully made just before the world financial crisis 是对原文事实的精准提纯。赫斯特的拍卖专场在金融风暴（雷曼兄弟破产）全面席卷全球的转折关头抢先完成了巨额套现（successfully made just before），因而成为百年大牛市终结前的“最后一次胜利”，故［D］正确。
［错项排除］［A］将大萧条前的个案偷换为“艺术品市场见证了一连串的胜利”，与牛市终结相悖；［B］将两件未成交的流拍作品颠倒为“拍卖师最终以最高价买下该两件作品”；［C］属于拍卖主题的字面拼凑，偷换为战胜了所有名家杰作，偏离主旨。
［技巧总结］解答观点例证题时，不仅要看事件本身的成交数字，更需紧盯作者在紧邻句中给出的时代背景参照物（Lehman Brothers filed for bankruptcy）。抓住标志性历史事件是锁定正确同义转述的关键。'
WHERE id = '7e49ba48-fe9e-5da5-be95-663106c3caf7';

-- 2010 Q22
UPDATE public.questions
SET
    stem = 'By saying “spending of any sort became deeply unfashionable” (Line 1-2, Para. 3), the author suggests that ________.',
    explanation = '［精准定位］根据题干引语定位至第三段第一、二句：In the weeks and months that followed Mr. Hirst''s sale, spending of any sort became deeply unfashionable. In the art world that meant collectors stayed away from galleries and salerooms.（在赫斯特拍卖会后的数周和数月里，任何形式的消费都变得极不合时宜。在艺术界，这意味着藏家们远离了画廊和拍卖大厅）。
［命题解密］正确项［A］ collectors were no longer actively involved in art-market auctions 直接同义改写了第二句对引语的具象阐释（collectors stayed away from galleries and salerooms），表明收藏家不再积极参与艺术品拍卖市场，故［A］正确。
［错项排除］［B］对原文any sort进行了绝对化、字面化的误读，偷换为全社会所有人停止了所有开销；［C］将经济寒冬导致的购买行为收缩偷换为“艺术品收藏作为一种时尚彻底失去了吸引力”；［D］偷换为艺术品本身过时导致不值一文。
［技巧总结］代词及引语推断题遵循“就近释义”原则。破折号或紧随其后的解释性句式（In the art world that meant...）往往直接提供标准答案的同义对应。'
WHERE id = 'd15b07fa-b4fe-55f5-9e0b-8f3116ddd4a0';

-- 2010 Q24
UPDATE public.questions
SET
    stem = 'The three Ds mentioned in the last paragraph are ________.',
    explanation = '［精准定位］由题干关键词The three Ds定位至最后一段第四句：The three Ds — death, debt and divorce — still deliver works of art to the market.（三大原因——死亡、债务和离婚——依然在为市场供应艺术品）。
［命题解密］正确项［C］ factors promoting artwork circulation 是对原文deliver works of art to the market的高度抽象概括。在买家和藏家均持币观望的萧条严冬，唯有遗产变现、清偿债务和夫妻分产这三大现实困境能够迫使持有者出让藏品，从而维持了艺术品在市场上的最低限度流转，故［C］正确。
［错项排除］［A］偷换为拍卖行最喜欢的偏好；［B］偷换为当代的普遍社会潮流；［D］将现实生活危机移花接木为代表印象派的艺术风格。
［技巧总结］代词与暗喻考查的是考生在语境中的提纯能力。抓取谓语动词 deliver works of art to the market，直接与 circulation（流通）形成同义映射。'
WHERE id = '6ce452c7-5df0-5ef3-b2e6-c4e552a6beae';

-- 2010 Q25
UPDATE public.questions
SET
    stem = 'The most appropriate title for this text could be ________.',
    explanation = '［精准定位］全文主旨标题题需统揽全篇核心脉络。第一段以赫斯特拍卖作为牛市终结的戏剧性警钟；第二段指出全球艺术品市场由650亿美元顶峰滑落；第三段描述藏家远离画廊导致当代艺术销量暴跌三分之二至90%；第四至五段由业内领袖总结市场身处谷底、供给枯竭的萧条现状。
［命题解密］正确项［C］ Art Market in Decline（艺术品市场走向衰落）完美提炼了贯穿全篇的下行基调。全文通篇围绕 losing momentum, downturn, slump, fell by nearly 90% 展开，唯有［C］最全面精准地概括了主旨，故［C］为最佳标题。
［错项排除］［A］将系统性的暴跌衰退弱化为普通的价格日常波动（Fluctuation）；［B］仅着眼于拍卖形式本身，忽视了全行业遭遇重创的宏观背景；［D］偷换为大众艺术兴趣的转移，脱离主旨。
［技巧总结］主旨标题题应紧扣作者的感情色彩与宏观论述走向。全篇无一不在展现繁荣幻灭与市场冷寂，用词 Decline 兼具概括性与准确性。'
WHERE id = '45a763ea-748d-546d-a6c4-71bc2dd08487';

-- 2010 Q27
UPDATE public.questions
SET
    stem = 'Judging from the context, the phrase “wreaking havoc” (Line 3, Para. 2) most probably means ________.',
    explanation = '［精准定位］根据题干词汇定位至第二段末句：And this pattern is wreaking havoc with marriage.（而这种模式正在对婚姻……）。
［命题解密］正确项［C］ causing damage（造成破坏/伤害）是 wreaking havoc 的精确词义。后文第三段紧接着引入社会学家的统计数据：在近50%的高离婚率背景下，绝大多数受访女性将“缺乏沟通”视为离婚原因，每年涉及数百万起案例，形成“沟通失败的流行病”（a virtual epidemic of failed conversation），证明男女沟通障碍正在对婚姻关系造成巨大的破坏，故［C］正确。
［错项排除］［A］generating motivation（产生动力）；［B］exerting influence（施加影响，中性词，未能体现严重破坏性）；［D］creating pressure（制造压力，破坏力程度不足且词义偏离）。
［技巧总结］词义推断题必须结合“逻辑下文”印证感情色彩。后文围绕 divorce（离婚危机）层层展开，说明该短语必然是严重的负面破坏词，锁定 causing damage。'
WHERE id = '3c28d7a4-2e89-5515-8159-bd3a232385ec';

-- 2010 Q28
UPDATE public.questions
SET
    stem = 'All of the following are true EXCEPT ________.',
    explanation = '［精准定位］逆向是非题逐一排查四个选项。
［命题解密］正确项［B］ nearly 50 percent of recent divorces are caused by failed conversation 犯了典型的“数字与因果偷换”逻辑错误。原文第三段第三句为：Given the current divorce rate of nearly 50 percent, that amounts to millions of cases in the United States every year... 原文的意思是“鉴于当前全美总体离婚率接近50%”，而受访女性中绝大多数以缺乏沟通为由离婚。这绝不等于“近50%的离婚案件都是由沟通失败所导致的”，选项歪曲了统计基数与条件从属关系，故［B］为符合题意的反向项。
［错项排除］［A］对应第二段首句American men tend to talk more than women in public situations，符合事实；［C］对应第四段Instead, they focused on communication，符合事实；［D］对应第二段首句they often talk less at home，说明妻子在家里比丈夫更爱说话，符合事实。
［技巧总结］数字细节题是考研出题人的“高频陷阱区”。区分“总体的客观发生率（divorce rate of nearly 50%）”与“特定原因在案件中的占比”，避免概念偷换。'
WHERE id = '8c23fde9-3e67-5269-b166-165287324bd7';

-- 2010 Q31
UPDATE public.questions
SET
    stem = 'According to Dr. Curtis, habits like hand washing with soap ________.',
    explanation = '［精准定位］根据题干关键词Dr. Curtis及hand washing with soap定位至第二段：...fundamental public health problems, like dirty hands instead of a soap habit, that remain killers only because we can''t figure out how to change people''s habits... We wanted to learn from private industry how to create new behaviors that happen automatically.（像不用肥皂洗手这样的根本公共卫生问题依然是致命杀手，仅仅是因为我们尚未弄清如何改变人们的习惯……我们希望向工业界学习如何创造出自动发生的全新行为）。
［命题解密］正确项［A］ should be further cultivated 准确同义转述了柯蒂斯博士的核心诉求。博士指出缺乏用肥皂洗手的习惯导致疾病蔓延，因此公共卫生界必须向企业取经，努力培养和巩固这一习惯（create new behaviors / should be further cultivated），故［A］正确。
［错项排除］［B］将培养好习惯歪曲为“应当逐渐改变肥皂洗手习惯”；［C］歪曲为这一习惯根植于历史，与原文缺乏该习惯的现状相反；［D］歪曲为纯粹的私人问题，原文明确强调这是 fundamental public health problems。
［技巧总结］细节题需看清作者与引述人物的立场动机。柯蒂斯博士呼吁解决“dirty hands instead of soap”，其目标自然是培养（cultivate）用肥皂洗手的健康习惯。'
WHERE id = 'a77ab88d-9bbf-5ac4-9318-8db37f062eb9';

-- 2010 Q34
UPDATE public.questions
SET
    stem = 'From the text we know that some of consumers'' habits are developed due to ________.',
    explanation = '［精准定位］由题干关键词consumers'' habits are developed due to定位至第四段第三句：Today, because of shrewd advertising and public health campaigns, many Americans habitually give their pearly whites a cavity-preventing scrub... 以及末段首句：...tying certain behaviors to habitual cues through ruthless advertising.
［命题解密］正确项［C］ commercial promotions（商业推广/广告营销）准确概括了文中的 shrewd advertising 和 ruthless advertising。正是日用品巨头长年累月铺天盖地的商业广告和促销活动，才促成了大众诸如每天刷牙两次、饭后嚼口香糖等消费习惯的养成，故［C］正确。
［错项排除］［A］将原因歪曲为产品制造技术完美无瑕；［B］automatic behavior creation 本身就是习惯的表现形式，而非其背后的外部驱动因；［D］科学实验只是学者观察总结的工具，并非促使大众养成习惯的原因。
［技巧总结］因果推断题抓准原文中的驱动动因（because of shrewd advertising / through advertising）。广告推广（advertising）的标准高级同义替换即为 commercial promotions。'
WHERE id = '8ab04f3c-58a7-5d7b-ba7b-168d6358babb';

-- 2010 Q36
UPDATE public.questions
SET
    stem = 'From the principles of the US jury system, we learn that ________.',
    explanation = '［精准定位］由题干关键词principles of the US jury system定位至第一段长难句：...and that verdicts should represent the conscience of the community and not just the letter of the law.（并且裁决应当代表社会的良知，而不仅仅是法律的字面条文）。
［命题解密］正确项［D］ judgment should consider the opinion of the public 是对 verdicts should represent the conscience of the community 的精妙同义转述。judgment 替换 verdicts（判决/裁决），opinion of the public 替换 conscience of the community（公众舆论/公众良知），说明审判应当倾听并反映社会公众的意愿，故［D］正确。
［错项排除］［A］与原文who meet minimal qualifications of age and literacy（符合最低识字率与年龄标准）矛盾，文盲不能服役；［B］与原文defendants are entitled to trial by their peers（被告有权接受同侪审判）彻底反向；［C］与原文minimal qualifications of age（存在最低年龄门槛）矛盾。
［技巧总结］长难句平行排比结构中，末尾的核心结论句往往是命题点所在。verdicts 与 judgment，community conscience 与 public opinion 的对应展现了高阶同义转换。'
WHERE id = '44063cb1-9334-5aaa-a580-9202b0717cc8';

COMMIT;
