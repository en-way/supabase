-- Round 2: 2011 KY2 Audit Fixes (Q14, Q19, Q21-28, Q30, Q31, Q33, Q36-40)
BEGIN;

-- 2011 Q14
UPDATE public.questions
SET
    stem = 'Choose the best option for blank [14] in the passage:',
    explanation = '［考点提炼］句内语义 + 上下文逻辑。
［解题思路］第七段引述施密特的描述：在这个“自愿生态系统”中，个人和组织能够[14]地完成在线交易，彼此信任对方的身份以及交易运行平台的身份。由后文伴随状语“trusting the identities...”可知，这种信任机制让交易双方得以“满怀信任地、放心地”（with confidence）完成交易，故［C］正确。
［错项排除］［A］caution（谨慎小心）意味着对系统安全仍有戒心，与“trusting”矛盾；［B］delight（高兴）偏离“信任与安全”主线；［D］patience（耐心）暗示流程繁琐耗时，文中并无体现。'
WHERE id = '07c878af-cf6d-5686-9863-f04c5ea71f58';

-- 2011 Q19
UPDATE public.questions
SET
    stem = 'Choose the best option for blank [19] in the passage:',
    explanation = '［考点提炼］句内语义 + 情感色彩一致。
［解题思路］安全专家担心（worry）施密特设想的“自愿生态系统”仍然（still）会使大部分互联网处于[19]的状态。“still”呼应首段网络犯罪猖獗的现状，因此此处应填入消极词，表示“易受攻击的，脆弱的”（vulnerable），故［C］正确。
［错项排除］［A］manageable（可管理的）与［B］defendable（可防御的）均为正面评价，与安全专家的担忧态度冲突；［D］invisible（无形的）虽符合互联网物理属性，但并非专家担心的安全隐患。'
WHERE id = 'd8a68d21-ed48-5ed5-bc31-7907e104482c';

-- 2011 Q21
UPDATE public.questions
SET
    stem = 'According to Paragraph 1, Ms. Simmons was criticized for ________.',
    explanation = '［精准定位］根据题干关键词 Paragraph 1、Ms. Simmons 及 criticized 定位至第一段第三句。
［命题解密］该句先以“was under fire for having sat on Goldman''s compensation committee”点明西蒙斯在高盛薪酬委员会任职期间遭受猛烈抨击，随后分号后的反问句“how could she have let those enormous bonus payouts pass unremarked?”点破批评实质：她本应监督高管薪酬，却放任巨额奖金支出毫无察觉地通过，即“未能履行自身职责（failing to fulfill her duty）”，故［B］正确。
［错项排除］［A］“gaining excessive profits”将“放任高盛发放巨额奖金”偷换为“她自己获取超额收益”；［C］“refusing to make compromises”是对“let...pass unremarked”的望文生义；［D］“leaving the board in tough times”因果倒置，离开董事会是遭受抨击后的结果而非受批评的原因。'
WHERE id = '15193817-a726-5487-85c4-8f4ef2614c17';

-- 2011 Q22
UPDATE public.questions
SET
    stem = 'We learn from Paragraph 2 that outside directors are supposed to be ________.',
    explanation = '［精准定位］根据题干关键词 Paragraph 2 及 outside directors are supposed to be 定位至第二段第一、二句。
［命题解密］第二段首句直接指出“Outside directors are supposed to serve as helpful, yet less biased, advisers on a firm''s board”（外部董事应当在公司董事会中担任有益且较少偏见的顾问），第二句补充说明他们拥有足够独立性（enough independence）去质疑首席执行官的提案。综合可见，外部董事应是“独立的顾问（independent advisers）”，故［D］正确。
［错项排除］［A］“generous investors”曲解了第二句中“made their wealth...elsewhere”（在别处已积累财富）的含义；［B］“unbiased executives”将“advisers（顾问）”偷换为“executives（高管）”；［C］“share price forecasters”属于无中生有，第三句仅指“股价下跌时提供建议”，而非“预测股价”。'
WHERE id = 'eb6cea2d-355b-5d0a-9b83-422502aab341';

-- 2011 Q23
UPDATE public.questions
SET
    stem = 'According to the researchers from Ohio University, after an outside director''s surprise departure, the firm is likely to ________.',
    explanation = '［精准定位］根据题干关键词 researchers from Ohio University 及 surprise departure 定位至第三段第四、五句。
［命题解密］这两句明确列举了外部董事突然离职后的三项后果：公司不得不重申盈利的概率上升近 20%、被列入联邦集体诉讼的可能性增加，以及公司股票表现可能更差（the stock is likely to perform worse）。［C］“do less well in the stock market”是对“the stock is likely to perform worse”的精准同义改写，故［C］正确。
［错项排除］［A］“become more stable”张冠李戴，原文末句指外部董事往往跳槽前往更稳定的大公司（more stable firms），而非原公司变稳定；［B］“report increased earnings”将“restate earnings（被迫重申盈利）”曲解为“报告盈利增长”；［D］“perform worse in lawsuits”偷换主语且过度推理，原文仅说被卷入集体诉讼的可能性增加，且“perform worse”针对的是公司股票而非诉讼表现。'
WHERE id = '482fc379-7b90-593a-8741-bff0fdeeb3a3';

-- 2011 Q24
UPDATE public.questions
SET
    stem = 'It can be inferred from the last paragraph that outside directors ________.',
    explanation = '［精准定位］根据题干关键词 the last paragraph 定位至第四段第二、三句。
［命题解密］末段指出，由于外部董事在坏消息曝光前离职更容易保住声誉，因此“Firms who want to keep their outside directors through tough times may have to create incentives”（想要在艰难时期留住外部董事的公司或许必须制定激励措施），否则他们就会像西蒙斯一样离开。由此合理推知，若公司提供有吸引力的条件（attractive offers 对应 incentives），外部董事可能会选择留下，故［A］正确。
［错项排除］［B］“have often had records of wrongdoings”偷换主语，原文“any wrongdoing occurred”指公司发生不当行为时董事刚好在职，并非董事自身有劣迹；［C］“stress-free work”曲解了“have an easier time of avoiding a blow to their reputations”（更容易避免声誉受损）；［D］“will decline incentives”与末两句“靠激励留人，否则就走（Otherwise...）”的逻辑正好相反。'
WHERE id = '2109c2db-f4c8-5cc7-b68f-314a942a76bf';

-- 2011 Q25
UPDATE public.questions
SET
    stem = 'The author''s attitude toward the role of outside directors is ________.',
    explanation = '［精准定位］本题考察作者对全文核心对象 outside directors 的态度，综合定位第二至四段。
［命题解密］第二段肯定外部董事能作为有益、少偏见、独立的顾问在危机中建言献策；第三段虽指出其突然离职会给公司带来负面冲击，但也特意澄清这并不意味着他们都在“跳离沉船”，而是常常正常“另谋高就”；第四段更是建议公司在艰难时期创设激励机制留住外部董事。可见作者充分肯定其价值与正面作用，持肯定态度（positive），故［B］正确。
［错项排除］［A］“permissive（放任纵容的）”属于无中生有，作者主张用激励制度留住外部董事，并非纵容不负责任；［C］“scornful（蔑视的）”与［D］“critical（批评的）”均以偏概全，仅着眼于外部董事为避嫌而离职的现象，忽视了作者在第二、四段对其作用的正面肯定。'
WHERE id = '26b5dac4-1e0e-50a8-9b00-3f122fdd1019';

-- 2011 Q26
UPDATE public.questions
SET
    stem = 'By saying "Newspapers like... their own doom" (Lines 3-4, Para. 1), the author indicates that newspapers ________.',
    explanation = '［精准定位］根据题干定位至第一段第四句“Newspapers like the San Francisco Chronicle were chronicling their own doom”。
［命题解密］首段开篇先点明一年前（A year ago）报业末日似乎近在咫尺（the end seemed near），经济衰退差点夺走仅存的广告与读者，随后以《旧金山纪事报》“都在记录着自己的末日/劫数”为例，形象说明一年前报业曾深陷绝境（in a desperate situation），以此反衬如今形势的逆转，故［D］正确。
［错项排除］［A］“neglected the sign of crisis”将第二段首句“现在几乎看不到危机的迹象（little sign of crisis）”篡改为“报业忽视危机迹象”；［B］“failed to get state subsidies”与［C］“were not charitable corporations”均曲解了后文联邦贸易委员会的设问“Should they become charitable corporations? Should the state subsidize them?”，把讨论中的拯救方案误作既定否定事实。'
WHERE id = '8380a95f-6bf9-5898-9d07-c8aa8ce4d998';

-- 2011 Q27
UPDATE public.questions
SET
    stem = 'Some newspapers refused delivery to distant suburbs probably because ________.',
    explanation = '［精准定位］根据题干关键词 refused delivery to distant suburbs 定位至第三段第五句，并结合上下句语境分析。
［命题解密］第三段指出，多家报纸为了维持运营（stayed afloat）不惜大幅裁员、涨价瘦身，甚至“胆敢拒绝向偏远郊区投递报纸”，紧接着第六句将这些举措称为“不得已的求生举措（desperate measures）”，且证明行之有效。由于偏远郊区投递成本高、利润低，报社拒绝配送显然是为了“削减成本（reduce costs）”以求生存，故［B］正确。
［错项排除］［A］“readers threatened to pay less”与前句“Readers are paying more”（读者付出更多）正相反；［C］“journalists reported little about these areas”无中生有，文中未提及郊区新闻报道量少；［D］“subscribers complained about slimmer products”将“瘦身”和“拒送郊区”两项并列自救措施强行拼接为因果关系，且文中并未提及订户抱怨。'
WHERE id = '9f95cdbd-d5d5-555f-9a80-25d1a27a6dec';

-- 2011 Q28
UPDATE public.questions
SET
    stem = 'Compared with their American counterparts, Japanese newspapers are much more stable because they ________.',
    explanation = '［精准定位］根据题干关键词 Japanese newspapers are much more stable 定位至第四段第二至五句。
［命题解密］第四段首先点出报纸正变得更加平衡，接着指出美国报纸长期以来极度依赖广告（reliance on ads），2008 年高达 87% 的收入来自广告；而在日本这一比例仅为 35%，因此毫不意外日本报纸要稳定得多。可见日本报业更稳定的核心原因在于“对广告的依赖更少（less dependent on advertising）”，故［C］正确。
［错项排除］［A］“have more sources of revenue”错误，首句明言报纸收入均来自“readers and advertisers”两大渠道，美日并无渠道数量差异；［B］“have more balanced newsrooms”将“more balanced businesses（商业模式更均衡）”偷换为“新闻编辑室”；［D］“are less affected by readership”与数据相反，日本广告占比仅 35%，说明来自读者的发行收入占比更高（65%），受读者群影响反而更大。'
WHERE id = 'd8d01144-bc98-5983-8fc2-e9af101670e7';

-- 2011 Q30
UPDATE public.questions
SET
    stem = 'The most appropriate title for this text would be ________.',
    explanation = '［精准定位］本题为主旨标题题，统筹定位全文各段主旨。
［命题解密］第一、二段指出曾被预言濒死的美国报业通过自救重获盈利；第三段详述裁员、涨价、停送偏远郊区等艰难求生手段；第四段说明收入结构日趋健康；末段点出舍弃求全、立足特色的生存之道。全篇紧扣美国报业在危机中“挣扎求生（Struggling for Survival）”的历程，故［A］正确。
［错项排除］［B］“Gone with the Wind（随风而逝）”和［D］“A Hopeless Story（毫无希望的故事）”均停留在一年前悲观预言的基调上，与全文“死里逃生、重现盈利”的主基调矛盾；［C］“A Thriving Business（蓬勃兴旺的行业）”则过度拔高，原文第二、三段明确指出利润率远不如前且过程艰难（Not the 20% profit margins... It has not been much fun）。'
WHERE id = '6ef4ae6c-bcc4-5fa2-a8f0-f100aabdb1d7';

-- 2011 Q31
UPDATE public.questions
SET
    stem = 'The postwar American housing style largely reflected the Americans'' ________.',
    explanation = '［精准定位］根据题干关键词 postwar American housing style 定位至第二段。
［命题解密］第二段明确指出，在住宅建筑上战后是一个崇尚“少即是多（less could truly be more）”的时期；在大萧条与战争期间，美国人学会了节俭生活，“而正是这种克制（restraint），加之战后对未来的信心（postwar confidence），使得小巧高效的住宅成为流行风尚”。由此直接对应［C］“restraint and confidence”，故［C］正确。
［错项排除］［A］“prosperity and growth”是第一段对二战后总体社会背景的惯常印象，作者在第二段用 But 转折引出住宅风格的节俭取向；［B］“efficiency and practicality”中的高效是住宅本身的物理特点，而非美国人的精神心态；［D］“pride and faithfulness”将“confidence”过度曲解为对国家的自豪与忠诚，于文无据。'
WHERE id = 'ca051bc1-3997-5b5a-9124-2a22df388ff6';

-- 2011 Q33
UPDATE public.questions
SET
    stem = 'Mies held that elegance of architectural design ________.',
    explanation = '［精准定位］根据题干关键词 Mies 及 elegance of architectural design 定位至第四段第一、二句。
［命题解密］第四段首句说明密斯的标志性名言意为“布局得当的精简装饰比繁复堆砌更具震撼力”，第二句紧接着点明其理念核心：“Elegance, he believed, did not derive from abundance”（他认为优雅并非来源于繁复冗余）。［C］“was not reliant on abundant decoration”是对“did not derive from abundance”的精准同义替换，故［C］正确。
［错项排除］［A］“related to large space”与［B］“identified with emptiness”均误解了末句的“masked the fact that the spaces he designed were small and efficient, rather than big and often empty”，原文意为密斯的设计实为“小而精”而非“大而空”；［D］“not associated with efficiency”与文中强调的“small and efficient”正好相反。'
WHERE id = '22bc4627-dcec-54a2-b281-9438eed05f42';

-- 2011 Q36
UPDATE public.questions
SET
    stem = 'The EU is faced with so many problems that ________.',
    explanation = '［精准定位］根据题干关键词 The EU is faced with so many problems 定位至第一段第三句。
［命题解密］首段开篇先发问“欧盟还能挺过去吗？”，随后第三句用 Now 引出严峻现实：“even the project''s greatest cheerleaders talk of a continent facing a ''Bermuda triangle'' of debt, population decline and lower growth”（就连欧盟项目最狂热的支持者也在谈论欧洲大陆正面临债务、人口下降和增长放缓的“百慕大三角”）。cheerleaders 对应选项中的 supporters，说明连支持者也开始感到担忧，故［B］正确。
［错项排除］［A］“lost faith in markets”偷换主语，第二段第二句是“Markets have lost faith（市场失去信心）”，而非欧盟对市场失去信心；［C］“plan to abandon euro”无中生有，第二、三段讨论的是如何挽救单一货币而非计划放弃；［D］“intends to deny the possibility of devaluation”曲解了“denies uncompetitive members the quick fix of devaluation”，意为使用单一货币客观上使成员国无法靠本币贬值救急，并非欧盟有意“否定贬值可能性”。'
WHERE id = 'a6b6b294-51d6-5529-b543-76f0579a646c';

-- 2011 Q37
UPDATE public.questions
SET
    stem = 'The debate over the EU''s single currency is stuck because the dominant powers ________.',
    explanation = '［精准定位］根据题干关键词 debate over the EU''s single currency is stuck 定位至第三段第二句。
［命题解密］第三段明确解释了僵局的原因：“It is stuck because the euro zone''s dominant powers, France and Germany, agree on the need for greater harmonisation within the euro zone, but disagree about what to harmonise”（之所以陷入僵局，是因为欧元区两大主导国法国和德国虽然都同意需要加强协调统一，但在具体协调什么的问题上意见分歧）。［C］“fail to reach an agreement on harmonisation”精准概括此意，故［C］正确。
［错项排除］［A］“competing for the leading position”无中生有，文中仅客观称法德为 dominant powers，未提争夺领导权；［B］“busy handling their own crises”未在文中提及；［D］“disagree on the steps towards disintegration”曲解文意，法德争论的是如何挽救单一货币免于解体（save...from disintegration），而非解体的步骤。'
WHERE id = '287252a4-8105-56ba-aa77-9a93efdb1341';

-- 2011 Q38
UPDATE public.questions
SET
    stem = 'To solve the euro problem, Germany proposed that ________.',
    explanation = '［精准定位］根据题干关键词 solve the euro problem、Germany proposed 定位至第四段第一句。
［命题解密］第四段首句清晰阐明德国的主张：“Germany thinks the euro must be saved by stricter rules on borrowing, spending and competitiveness, backed by quasi-automatic sanctions for governments that do not obey”（德国认为必须通过对借贷、支出和竞争力制定更严格的规则来拯救欧元，并辅以对违规政府的准自动制裁）。［B］“stricter regulations be imposed”与 stricter rules 完全对应，故［B］正确。
［错项排除］［A］“EU funds for poor regions be increased”与原文“freeze EU funds for poorer regions（威胁冻结贫困地区资金）”正相反；［C］“only core members be involved”张冠李戴，德国坚持所有 27 个成员国都应参与经济协调，仅限核心国是法国的主张；［D］“voting rights...be guaranteed”与原文“suspension of a country''s voting rights（暂停投票权）”完全相悖。'
WHERE id = '2961a398-eb72-53df-baf2-52915c4483a5';

-- 2011 Q39
UPDATE public.questions
SET
    stem = 'The French proposal of handling the crisis implies that ________.',
    explanation = '［精准定位］根据题干关键词 French proposal 定位至第五段第一、二句。
［命题解密］第五段指出，以法国为首的“南部阵营”主张在欧元区核心国建立“欧洲经济政府”，第二句解释其含义：“politicians intervening in monetary policy and a system of redistribution from richer to poorer members, via cheaper borrowing for governments through common Eurobonds or complete fiscal transfers”（由政客干预货币政策，并通过共同欧元债券提供的低息贷款或全面财政转移支付，建立从富裕成员国向较贫困成员国的收入再分配体制）。由此推知，较贫困国家更有可能获得资金支持，故［A］正确。
［错项排除］［B］“strict monetary policy”与第五段法国主张政客干预货币政策及德国第四段追求的“经济严纪”相悖；［C］“loans will be readily available to rich countries”与“from richer to poorer members”方向颠倒；［D］“rich countries will basically control Eurobonds”属于偷换概念，共同欧元债券是用来资助困难成员国低息借款的工具，文中并未提及由富国控制。'
WHERE id = 'eecabdde-d188-5ab8-a26b-2dcc3fec1594';

-- 2011 Q40
UPDATE public.questions
SET
    stem = 'Regarding the future of the EU, the author seems to feel ________.',
    explanation = '［精准定位］根据题干关键词 future of the EU 及 author seems to feel 定位至第六段（末段）。
［命题解密］末段首句明确表态：“It is too soon to write off the EU”（现在断言欧盟彻底失败还为时过早），随后列举欧盟仍是世界最大贸易集团、内部市场高度自由开放、致力于缓和全球化冲击并使资本主义向善等重大优势。由此可见作者对欧盟的未来抱有信心，持乐观充满希望的态度（hopeful），故［D］正确。
［错项排除］［A］“pessimistic（悲观的）”与［B］“desperate（绝望的）”均与末段“为时过早”及高度肯定欧盟前景的基调完全相反；［C］“conceited（自负的，骄傲自满的）”将作者客观肯定欧盟制度优势曲解为盲目自负，不符合行文态度。'
WHERE id = 'f3273fe5-853d-5287-9bd1-5687b8da41b0';

COMMIT;
