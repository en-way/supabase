-- Round 16: 2025 Kaoyan English II (ky2) word-by-word audit fixes
-- Target exam_id: 59181a61-cd5e-560e-b413-d3ecd3fc1e32
BEGIN;

-- Q4
UPDATE public.questions
SET stem = 'Choose the best option for blank [4] in the passage:',
    explanation = '［考点提炼］句间同义释义逻辑与短语辨析。
［解题思路］前句指出“求助需要表达自己的需要，也就是有些事情你做不到（there''s something you can''t do）”；紧接空格句从本质上重新解读这一行为：“你是在向外界宣扬自己的弱点（broadcasting your own weaknesses）”。两句语义等价、表层与深层互相诠释，故需填入表“换言之、也就是说”的［B］In other words。
［错项排除］［A］At any time（随时随地）抹杀了“仅在开口求助特定情形下”的条件限制；［C］By all means（无论如何、务必）与［D］On the contrary（恰恰相反）分别表示强烈允许或直接语义对立，均不符合前后同义换言逻辑。'
WHERE id = '47bc461f-6211-5a1d-ada4-7d357310ac91' AND exam_id = '59181a61-cd5e-560e-b413-d3ecd3fc1e32';

-- Q16
UPDATE public.questions
SET stem = 'Choose the best option for blank [16] in the passage:',
    explanation = '［考点提炼］学术研究设计与动词语义辨析。
［解题思路］斯坦福大学 2022 年发表的论文采用了双轨研究方式：既包含实验设计的求助互动（contrived help-seeking interactions），也包括让受试者“[16]（回忆、回溯）”自己过往求助的经历（[16] times they''d sought help in the past）。recall（回忆）与前项“人工模拟实验”形成“回忆真实过往 vs 现场模拟交互”的经典研究对照，故选［A］。
［错项排除］［B］classify（分类）、［C］analyse（分析）及［D］compare（比较）多为研究人员自身处理数据的方法，而非要求普通受试者报告个人经历的常见诱导步骤。'
WHERE id = '6bf6a90c-875b-5773-b6e3-a164f85694cc' AND exam_id = '59181a61-cd5e-560e-b413-d3ecd3fc1e32';

-- Q17
UPDATE public.questions
SET stem = 'Choose the best option for blank [17] in the passage:',
    explanation = '［考点提炼］句内并列阳性情感与形容词辨析。
［解题思路］研究结果显示：求助者通常会双双低估两件事——既低估别人有多么“[17]（乐意、愿意）提供帮助（how [17] other people will be to help）”，又低估助人能让对方有多开心（how good it''ll make the help-giver feel）。be willing to do sth 与助人收获愉悦构成强烈因果呼应，故选［C］。
［错项排除］［A］brave（勇敢的）主体错置，文段说缺乏勇气的是求助者而非施助者；［B］disapproving（不赞成的）与［D］hesitant（犹豫迟疑的）均与下文“对方乐在其中”的乐观研究结论彻底相反。'
WHERE id = '4e6b144e-3f2e-5d5f-8f53-35f88adc76aa' AND exam_id = '59181a61-cd5e-560e-b413-d3ecd3fc1e32';

-- Q18
UPDATE public.questions
SET stem = 'Choose the best option for blank [18] in the passage:',
    explanation = '［考点提炼］句内解释呼应与形容词词义辨析。
［解题思路］括弧内句子解释前文“让助人者感觉良好（how good it''ll make the help-giver feel）”，指出对大多数人而言，有机会帮别人本身是一件“极有成就感、极为有益令人满足的（highly [18]）”事情。rewarding（令人收获满满的、有成就感的）完美解释为何助人令人心情愉悦，故选［C］。
［错项排除］［A］relaxing（轻松惬意的）指不费力的休闲放松，而助人往往需主动付出时间心力；［B］surprising（令人惊讶的）重点在出乎意料，并非正效价收益感；［D］demanding（费力苛求的）强调负担繁重，与“feel good”正相反。'
WHERE id = 'b02d96ef-e8db-5982-9cc8-92f2e44cb666' AND exam_id = '59181a61-cd5e-560e-b413-d3ecd3fc1e32';

-- Q21
UPDATE public.questions
SET stem = 'According to Paragraph 1, the practice of tipping in the U.S. ________.',
    explanation = '［考点提炼］细节事实题（首段历史渊源定位）。
［精准定位］根据题干关键词 Paragraph 1 与 tipping in the U.S. 定位至第一段首句。该句指出，从历史上看，美国顾客习惯向那些“人们假定主要靠小费维生”的从业者支付小费，典型例子便是“基本时薪低于法定最低工资标准的餐馆服务员（such as restaurant servers earning less than the minimum wage）”。由于基本底薪不足，小费对餐厅服务员而言自然是至关重要的基本生计支撑，故［B］was considered essential for waiters 正确。
［错项排除］［A］被视为慷慨的象征、［C］作为奖励勤奋的方式及［D］在大多数行业属自愿之举虽在全文其余语境偶有似是而非表述，但首段第一句对传统美国小费合法性与普遍前提的界定明确落在“弥补低底薪员工主要收入”。'
WHERE id = 'e8e6dad8-863b-5a89-af0a-22ab6a329d21' AND exam_id = '59181a61-cd5e-560e-b413-d3ecd3fc1e32';

-- Q22
UPDATE public.questions
SET stem = 'Compared with tips in the past, today''s tips ________.',
    explanation = '［考点提炼］对比推断题（今昔小费属性对比）。
［精准定位］根据题干比较对象 tips in the past 与 today''s tips 定位至第二段及文章末尾总结句。第二段指出过去小费几乎总是在体验完毕后才付，以此“奖赏优质服务（reward high-quality service）”；而末段末句直接点出当今现状的蜕变——小费如今“显得更具强迫性、缺少慷慨感，且常常与服务质量完全脱钩（often completely disassociated from service quality）”。由此可见如今小费与服务优劣的关系大为削弱，故［C］have less to do with service quality 正确。
［错项排除］［A］支付频率大幅降低与第三、四段“小费索要渗透至各行各业”事实相反；［B］更少预先索要与末句前文“更常见事先被索要小费（requested beforehand）”相反；［D］占工人收入比例更低缺乏正文对应。'
WHERE id = 'f2dd9d61-9069-522a-baf5-9033e0b98e2f' AND exam_id = '59181a61-cd5e-560e-b413-d3ecd3fc1e32';

-- Q23
UPDATE public.questions
SET stem = 'Tip requests are creeping into new kinds of services as a result of ________.',
    explanation = '［考点提炼］因果细节题（新行业索要小费诱因）。
［精准定位］根据题干关键词 creeping into new kinds of services 定位至第四段。该段开篇明晰因果：“数字支付设备的普及让商家向顾客索要小费变得更轻而易举（The prevalence of digital payment devices has made it easier to ask customers for a tip）；这也解释了为什么如今连以往从未收过小费的新型服务也纷纷出现小费请求。”由此可知正是收银支付科技进步催生了这一蔓延现象，故［A］the advancement of technology 正确。
［错项排除］［B］增加收入的愿望只是商家/雇员潜在动因，原文归因句 That helps explain 明确指向前句的数字设备硬件普及；［C］业务多元化及［D］小费膨胀现象出现系本末倒置（tipflation 本身正是第四段描述的现象统称而非深层原因）。'
WHERE id = 'aa0bef16-5605-565f-a744-465b27b0e200' AND exam_id = '59181a61-cd5e-560e-b413-d3ecd3fc1e32';

-- Q24
UPDATE public.questions
SET stem = 'The movement toward no-tipping services was intended to ________.',
    explanation = '［考点提炼］目的意图题（取消小费改革初衷定位）。
［精准定位］根据题干关键词 movement toward no-tipping services 定位至第六段。文章在此揭示餐饮业内部矛盾：高额小费大多落入前台服务员口袋，而后厨厨师和洗碗工却常被排除在外；“为了确保全体员工都能获得公平报酬（To ensure that all employees were paid fair wages），一些餐馆全面禁止小费并相应提高菜品定价”。可见取消小费运动旨在保障员工收入公平，故［D］guarantee income fairness 正确。
［错项排除］［A］刺激消费、［B］丰富收入来源及［C］维持合理价格均偏离第六段核心——实际上该举措甚至需要“提高菜单价格（increased prices）”而非降价保价。'
WHERE id = '3c5d01d8-179c-5417-95a3-2baa9f6c2998' AND exam_id = '59181a61-cd5e-560e-b413-d3ecd3fc1e32';

-- Q25
UPDATE public.questions
SET stem = 'It can be learned from the last paragraph that tipping ________.',
    explanation = '［考点提炼］段落主旨推断题（末段消费者体验定位）。
［精准定位］根据题干关键词 last paragraph 与 tipping 定位至文章最后一段。末段指出，雇主为在不涨价的前提下提高员工工资而纷纷迎合小费蔓延与小费膨胀，然而“许多顾客倍感沮丧，因为他们觉得被索要的小费比例过高、频率太勤（asked for too high of a tip, too often）”，导致给小费显得愈发具有强制压迫感（more coercive）。这清晰反映出小费正日益沦为消费者的心理及财务负担，故［A］is becoming a burden for customers 正确。
［错项排除］［B］有助于激励优质服务恰被末句“与服务质量完全脱钩”反驳；［C］对商业发展至关重要与前段不少餐馆试水去小费引发争议及流失不符；［D］反映降价需要毫无依据。'
WHERE id = 'fd278c89-208f-5748-9272-45359bc0fb92' AND exam_id = '59181a61-cd5e-560e-b413-d3ecd3fc1e32';

-- Q26
UPDATE public.questions
SET stem = 'According to the first two paragraphs, the NHS ________.',
    explanation = '［考点提炼］细节理解题（前两段机构困境概括）。
［精准定位］根据题干关键词 first two paragraphs 与 the NHS 定位至第一、二段。第一段指出建立近 75 年后，面对截然不同的健康挑战，NHS 现行模式显然已经过时（out of date）；第二段进一步给出具体事实论证：无论预期寿命还是癌症与婴儿死亡率都落后于众多同等国家，且“超过 680 万人仍在排队候诊名单上，医疗服务对于无力自费选择私立医疗的人而言变得愈发难以企及（healthcare is becoming increasingly inaccessible）”。可见 NHS 当下已难以满足民众的正常医疗需求，故［B］can hardly satisfy people''s needs 正确。
［错项排除］［A］资金短缺困扰偏颇，原文第二段仅指出医疗成本日益挤占其他公共服务投资（squeezing out investment in other public services）及医护人力已近崩溃边缘，而非聚焦“经费拨款本身不足”；［C］难以留住现有员工在原文前两段并未提及（第二段只提到需求增长令本已濒临极限的员工压力更加严峻）；［D］受到私营医疗冲击在前两段全无影子。'
WHERE id = '04e960f5-948f-5c25-ba7d-2f80fb6af646' AND exam_id = '59181a61-cd5e-560e-b413-d3ecd3fc1e32';

-- Q27
UPDATE public.questions
SET stem = 'One answer to the crisis in health and care is to ________.',
    explanation = '［考点提炼］细节事实题（医疗危机解决对策定位）。
［精准定位］根据题干关键词 answer to the crisis in health and care 定位至第三段。针对医院人满为患的危机，作者提出切实方向：“我们需要更善于减少并分流医疗服务需求，而不只是应付需求；必须在基层社区和初级保健上投入更多（Much more needs to be invested in communities and primary care），以降低我们对大型医院体系的依赖。”选项［C］increase resources for primary care（增加初级医疗保健资源）准确复现核心对策，故正确。
［错项排除］［A］提升大医院内部效率及［B］减轻社会护理负担偏离作者核心提议“分流至初级社区医疗而非继续独木难支堆高大医院投入”；［D］减轻社区压力正好反向——原文主张向社区倾注资源强化社区分担能力。'
WHERE id = '05a5a235-32a5-57e1-9a52-dda6b8175db4' AND exam_id = '59181a61-cd5e-560e-b413-d3ecd3fc1e32';

-- Q28
UPDATE public.questions
SET stem = '"Reimagining health" is aimed to ________.',
    explanation = '［考点提炼］主旨目标题（专栏项目意图定位）。
［精准定位］根据题干关键词 Reimagining health 定位至第四段。文中提到智库 Reform 发起该项目，旨在呼吁就英国医疗未来展开更坦诚公开的讨论，并“对我们保留至今的以医院为核心的模式进行紧迫反思（"urgent rethink" of the hospital-centric model）”；并在后文第六段进一步探索医疗卫生体制内部应当如何分配权力与资源（how power and resources should be distributed in our health system）。由此可见该项目志在重塑与重构整个医疗体系，故［C］restructure the health system 正确。
［错项排除］［A］强化医院管理仍停留在被批评的“以医院为中心”旧框架内；［B］调整医疗行业法规及［D］重启搁置的医疗改革在第四段均未作为该项目的根本目标出现。'
WHERE id = '2e9e89df-6d1d-5a7c-b345-992644fc1251' AND exam_id = '59181a61-cd5e-560e-b413-d3ecd3fc1e32';

-- Q29
UPDATE public.questions
SET stem = 'To maximise the nation''s health, the author suggests ________.',
    explanation = '［考点提炼］细节建议题（国民健康决定因素定位）。
［精准定位］根据题干关键词 maximise the nation''s health 与 author suggests 定位至第五段。作者明确指出医疗救治其实只决定了约 20% 的健康结果（healthcare accounts for only about 20% of health outcomes）；“远比医疗本身更为重要的是我们生活、工作和社交的场所——然而跨政府层面却没有明确战略来改善这些健康的社会决定因素（improving these social determinants of health）”。作者意在呼吁正视并着力改善这些社会影响因子，故［B］paying due attention to social factors 正确。
［错项排除］［A］出台相关税收政策系对第五段末尾“废除国家肥胖战略后纳税人（taxpayers）需为糖尿病等疾病买单”的反向误读；［C］重新评估主要健康指标与［D］提升医疗服务质量均错把占比仅 20% 的传统医疗环节当作最大抓手。'
WHERE id = 'c058ac06-d0f9-579f-8b49-2ef0b2da11d0' AND exam_id = '59181a61-cd5e-560e-b413-d3ecd3fc1e32';

-- Q30
UPDATE public.questions
SET stem = 'It can be inferred that local leaders should ________.',
    explanation = '［考点提炼］推理判断题（末段权力下放诉求定位）。
［精准定位］根据题干关键词 local leaders should 定位至最后一段。末段末尾以设问作结，直言重构系统时必须直面“哪些卫生职能应留在中央，而哪些应该下放给通常负责创造健康相关服务且更了解当地民众需求的地方领导人（what should be given to local leaders... with a much better understanding of the needs of their populations）”。言下之意正是倡导赋权地方、让地方领导在医疗卫生体系中扮演更重要的角色，故［C］play a bigger role in the health system 正确。
［错项排除］［A］更合理地行使手中现有权力回避了“中央向地方放权”的核心；［B］培养更高责任感偏离体制权责分配；［D］更好了解民众需求其实原文已肯定地方原本就“much better understanding”，关键在于能否获权落实。'
WHERE id = 'e454c0d2-c406-53c4-bf61-847680304d36' AND exam_id = '59181a61-cd5e-560e-b413-d3ecd3fc1e32';

-- Q31
UPDATE public.questions
SET stem = 'According to Paragraph 1, Nagpur''s plan proposes measures to ________.',
    explanation = '［考点提炼］细节事实题（首段地方应对措施定位）。
［精准定位］根据题干关键词 Paragraph 1 与 Nagpur''s plan 定位至第一段。近年来高温行动计划（HAPs）在印度各地迅速普及，其中第一段以那格浦尔（Nagpur）市的计划为例：例如要求医院在夏季专为救治中暑病例预留“降温病房（cold wards）”，并建议建筑工地在酷暑日停工休整。不难看出这一系列举措都是为了积极应对高温等极端天气事件，故［A］tackle extreme weather 正确。
［错项排除］［B］保证建筑质量篡改了“工地在酷暑日停工防暑”的主旨；［C］监测紧急警报在第一段尚未触及（属于第二段全印计划争议）；［D］解决超负荷工作量把极端热天临时停工曲解为日常劳工工时改革。'
WHERE id = 'db7465ad-7eba-5c00-a08d-75554b76a20f' AND exam_id = '59181a61-cd5e-560e-b413-d3ecd3fc1e32';

-- Q32
UPDATE public.questions
SET stem = 'One problem with existing HAPs is that they ________.',
    explanation = '［考点提炼］事实细节题（既有计划短板定位）。
［精准定位］根据题干关键词 problem with existing HAPs 定位至第二段。政策研究中心（Center for Policy Research）的报告发现既有 HAPs 的落实情况参差不齐，除了资金不足外，另一大问题便是“其触发预警的门槛阈值往往未能结合当地具体气候特征加以量身定制（triggering thresholds often are not customized to the local climate）”，例如有些地方不能只看白天高温还需兼顾夜间温度或湿度。这正说明现行 HAPs 缺乏因地制宜的本地化预警标准，故［B］lack localized alert-issuing criteria 正确。
［错项排除］［A］实施成本过于高昂与原文提及“缺乏足够资金（lack adequate funding）”不是一回事；［C］对热浪响应滞后与［D］令医院承压过重均不是第二段报告指出的触发机制标准漏洞。'
WHERE id = '876d1d26-7368-5134-8c99-752e604fbb30' AND exam_id = '59181a61-cd5e-560e-b413-d3ecd3fc1e32';

-- Q33
UPDATE public.questions
SET stem = 'Mumbai''s case shows that India''s heat alert systems need to ________.',
    explanation = '［考点提炼］例证目的题（个案折射制度缺陷定位）。
［精准定位］根据题干关键词 Mumbai''s case 与 heat alert systems 定位至第三段。孟买 4 月发生中暑死亡悲剧当天，当地气温约 36℃，甚至还比国家气象局划定的热浪预警线低了 1℃；研究人员复盘指明致命真凶：“高温的危害被高湿度（humidity）——预警系统中常被忽视的一个因子——以及缺乏遮荫处急剧放大”。由此可知高温预警体系不能唯温度论，急需纳入温度以外的其他环境风险要素，故［A］include other factors besides temperature 正确。
［错项排除］［B］把微妙天气变化算入偏离“湿度/遮阳等跨维度指标”；［C］优先关注潜在灾难级热浪忽视了“未达传统温度门槛却因高湿照样夺命”；［D］争取地方政府进一步支持偏离个案揭示的气象技术标准缺失。'
WHERE id = '464bf9b3-9bd6-5eda-b781-de5601264385' AND exam_id = '59181a61-cd5e-560e-b413-d3ecd3fc1e32';

-- Q34
UPDATE public.questions
SET stem = 'Kotharkar holds that a vulnerability map can help ________.',
    explanation = '［考点提炼］人物观点题（科研学者建议工具作用定位）。
［精准定位］根据题干人名 Kotharkar 与关键词 vulnerability map 定位至第四、五段。学者 Kotharkar 在第四段末尾建议绘制脆弱性分布图，以便“帮助将应急响应资源精准集中到风险最高的人群（focus responses on the populations most at risk）”；紧接第五段展开她在那格浦尔项目的实践成效：Kotharkar 表示绘制此类地图并不需要很复杂，例如老年人口较多或防热能力较差的简易居所街区可获得特别预警或降温中心支持，而那格浦尔项目已绘制出的风险与脆弱性地图“能清晰告知官员在今夏热浪来袭时究竟应当重点关照哪些街区（tell officials which neighborhoods to focus on）”。选项［B］target areas needing special attention（锁定并瞄准最需要特别关注的区域）贴切概括，故正确。
［错项排除］［A］杜绝高湿伤害（地图主要用于精准筛选高危区域配置资源而非直接改变大气湿度）；［C］扩大那格浦尔项目覆盖面及［D］为中暑者制定具体医疗救治方案皆非脆弱性地图的直接定位功能。'
WHERE id = '4786a54f-027b-5f2d-be5d-b1f59145e6f5' AND exam_id = '59181a61-cd5e-560e-b413-d3ecd3fc1e32';

-- Q35
UPDATE public.questions
SET stem = 'According to the last paragraph, researchers suggest that HAPs should ________.',
    explanation = '［考点提炼］段落推断题（末段未来改进愿景定位）。
［精准定位］根据题干关键词 last paragraph 与 researchers suggest that HAPs should 定位至最后一段。研究人员主张高温行动计划不能仅仅停留在“短期应急抢救（short-term emergency responses）”（如发预警避暑减死），更应纳入“让社区长久凉爽下来的中长期举措（medium-to-long-term measures）”，并且应当“指导房屋节能翻新或修订建筑规范（guide efforts to retrofit homes or modify building regulations）”，包括为城市街道选址种树以提供遮荫等。可见学界呼吁 HAPs 服务于更广泛深远的目标，故［D］serve a broader range of purposes 正确。
［错项排除］［A］把更多精力集中在现症中暑救治恰与呼吁突破短期医疗救急相反；［B］吸引更广泛公众参与及［C］申请更多政府经费虽可能重要，但偏离末段强调功能从短期避险延伸至建筑、城市规划等长远用途。'
WHERE id = '0b6fa875-e999-5c45-9255-87c13e76bd6e' AND exam_id = '59181a61-cd5e-560e-b413-d3ecd3fc1e32';

-- Q36
UPDATE public.questions
SET stem = 'According to Paragraph 1, desire paths are a result of ________.',
    explanation = '［考点提炼］细节理解题（首段现象定义定位）。
［精准定位］根据题干关键词 Paragraph 1 与 desire paths 定位至第一段。文章定义“欲望路径（desire paths）”为社区留下的非官方足迹、未曾明言的偏好、共同选择的捷径（shared shortcuts），并进一步解释它们“代表了人类（以及动物）以最高效方式从 A 点抵达 B 点的自然能力（the natural capability of people (and animals) to go from point A to point B most effectively）”。追求高效直达少走弯路正反映了人们图方便的天性倾向，故［C］the tendency to pursue convenience 正确。
［错项排除］［A］探索周围山丘的好奇心、［B］保护绿地的必要性（恰恰相反，踩踏草地往往被认为破坏绿地）以及［D］在独处中寻找慰藉均非首段揭示的捷径动因。'
WHERE id = '460727d4-5002-5ad2-bfe3-0aa3c012edd5' AND exam_id = '59181a61-cd5e-560e-b413-d3ecd3fc1e32';

-- Q37
UPDATE public.questions
SET stem = 'It can be inferred that Ohio State University ________.',
    explanation = '［考点提炼］推理判断题（高校案例体现校方态度）。
［精准定位］根据题干关键词 Ohio State University 定位至第二段中间。文章描述俄亥俄州立大学面对学生踩踏椭圆大草坪的行为并未一味设障惩罚，而是“先允许学生自由穿行校园草地，随后顺势将他们踏出的小路直接铺设成正规硬化路面（proceeded to pave the desire paths），从而打造出一张高效实用的通路网”。校方这种顺应尊重学生自然行进需求并予以硬化转正的做法，彰显了校方对欲望路径持肯定积极态度，故［D］takes a positive view of desire paths 正确。
［错项排除］［A］打算改良自身现有欲望路径曲解时态与语义（学校当年并非觉得欲望路径不好要改造它，而是认可并铺平固化学生走出的路线）；［B］引领欲望路径学术研究属无中生有；［C］主动引导规定欲望路径的形成正好与“允许自由走踏（navigate... freely）”之后再顺应铺路相反。'
WHERE id = '42bbfdb8-497a-578b-997b-a442893f2883' AND exam_id = '59181a61-cd5e-560e-b413-d3ecd3fc1e32';

-- Q38
UPDATE public.questions
SET stem = 'The images on the Reddit webpage reflect ________.',
    explanation = '［考点提炼］细节理解题（网络图集所折射的社会冲突）。
［精准定位］根据题干关键词 images on the Reddit webpage 定位至第三段。文中提到 Reddit 论坛专题页面收集了无数对比鲜明的照片：人们踏出的斜向泥土捷径旁边，偏偏竖着冷冰冰要求绕行官方铺砖步道的警示牌。作者随后直接点破其深意：“这种冲突凸显了使用者自发需求与追求整齐规划的城市审美愿景之间持续不断的博弈（This clash highlights an ongoing struggle...）”。可见照片反映出关于如何使用与看待欲望路径的分歧对立观点，故［A］conflicting opinions on the use of desire paths 正确。
［错项排除］［B］呼吁全面升级公共空间设计及［C］要求妥善规划欲望路径皆把作者后续反思拔高为图片自带的单一呼吁；［D］对绿地/公共空间丧失的担忧片面夸大了规范派的单方立场，未能反映照片展示的“双方冲突（clash/struggle）”。'
WHERE id = 'fe281eea-4982-5682-9756-aac43a75b294' AND exam_id = '59181a61-cd5e-560e-b413-d3ecd3fc1e32';

-- Q39
UPDATE public.questions
SET stem = 'The example of the Wickquasgeck Trail illustrates ________.',
    explanation = '［考点提炼］例证目的题（历史著名案例作用定位）。
［精准定位］根据题干关键词 Wickquasgeck Trail 定位至第四段。本段以美洲原住民在曼哈顿森林中为快速往返聚落而踩出的历史性欲望路径 Wickquasgeck Trail 为例，说明这条小径在荷兰殖民者到来后被拓宽成为横穿全岛的主要贸易道路之一，英国接管纽约后更将其更名为百老汇大道（Broadway），使其成为纽约少数打破全城棋盘式网格规划、斜穿市区的主要街道。该知名实例有力论证了民间欲望路径被正式接纳承认的真实历程，故［D］the recognition of desire paths 正确。
［错项排除］［A］说明纽约城市发展扩张与［B］说明欲望路径源自荷兰（原文称荷兰殖民者当年也借用了原住民早就踩出的通道）均系次要背景信息；［C］说明正规城市规划的重要性恰与百老汇打破正交网格格局相悖。'
WHERE id = 'c4065de4-7282-5b92-8e3c-b7ad64d4b981' AND exam_id = '59181a61-cd5e-560e-b413-d3ecd3fc1e32';

-- Q40
UPDATE public.questions
SET stem = 'It can be learned from the last paragraph that desire paths ________.',
    explanation = '［考点提炼］段落推断题（末段人类与动物共性定位）。
［精准定位］根据题干关键词 last paragraph 与 desire paths 定位至最后一段。本段作者进一步介绍，继而举出鸭子踏穿结冰池塘、家犬在花园抄近道的生动实例（Animal desire paths...），并在首尾呼应指出：这些现象凸显了无论是人类还是动物体验中共通的适应能力与直觉捷径天性（highlight the adaptability of these trails in both human and animal experiences）。这揭示了人类与动物在行为适应性上共有的路径选择特征，故［D］show a shared trait in humans and animals 正确。
［错项排除］［A］揭示人类对自然的深切敬畏及［B］对人类心理健康至关重要在末段全无依据；［C］称欲望路径是人类刻意模仿动物行为将并列“共同本能”歪曲成了“模仿借鉴”。'
WHERE id = 'dff32c1d-b50d-5722-bc56-455157190a1b' AND exam_id = '59181a61-cd5e-560e-b413-d3ecd3fc1e32';

-- Q45
UPDATE public.questions
SET stem = 'Choose the most suitable subheading from A-G for paragraph [45]:',
    explanation = '［定位/考点］段落小标题匹配（第[45]段）。
［解题思路］本段最后谈论游说变革时的语言表达基调：推销新构想时应当多用“充盈积极的词汇（the language of abundance）”，取代挑刺指责的“匮乏负向词句（language of deficit）”；少盯着“哪里出错、破败、次优（wrong, broken, or suboptimal）”做文章，多谈论“什么是可行、可修补或理想状态（right, fixable, or ideal）”，做到乐观而务实（Be optimistic but realistic）。全文紧扣正面积极的心态与措辞，故［A］Stay positive（保持积极乐观）完美收尾，故选［A］。
［错项排除］［F］Be a salesman 已分配给专门强调阐释产品优点的第 41 段；本段虽也用 pitching 一词，但其独一无二的重心完全集中在正负用语对比与“optimistic（乐观）”态度上。'
WHERE id = 'af83eca4-d09c-5a35-acef-7f54dff2d6dc' AND exam_id = '59181a61-cd5e-560e-b413-d3ecd3fc1e32';

COMMIT;
