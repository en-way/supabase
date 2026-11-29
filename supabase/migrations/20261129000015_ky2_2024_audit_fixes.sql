-- Round 15: 2024 Kaoyan English II (ky2) word-by-word audit fixes
-- Target exam_id: 9286880b-8738-4d73-8697-e70bdd8257c6
BEGIN;

-- Q21
UPDATE public.questions
SET stem = 'Coyle argues in her new book that economic growth should ________.',
    explanation = '［考点提炼］细节事实题（著作主旨与分配正义定位）。
［精准定位］根据题干关键词 Coyle argues in her new book 与 economic growth 定位至第一段。作者援引剑桥经济学家 Diane Coyle 的新书观点指出：若想避免政治秩序分崩离析，经济增长的成果必须比近年来更公平地分享给大众（the gains will have to be more evenly shared than in the recent past）。选项［C］benefit people equally 精准同义改写 more evenly shared，故正确。
［错项排除］［A］催生创新、［B］使职业选择多元化及［D］强力推动经济增速均将“成果分配更加均衡”的政治经济警告偷换为创新手段或单纯总量扩张，偏离首段关切。'
WHERE id = 'e913e19f-b0a4-4b8a-8069-0ca663061d54' AND exam_id = '9286880b-8738-4d73-8697-e70bdd8257c6';

-- Q22
UPDATE public.questions
SET stem = 'According to Paragraph 2, digital technologies should be used to ________.',
    explanation = '［考点提炼］细节理解题（Paragraph 2 措施定位）。
［精准定位］根据题干关键词 Paragraph 2 与 digital technologies 定位至第二段。首句指出：Coyle 认为提升大众生活水平与富足度需要更广泛地运用数字技术，以提高各经济领域的生产效率（to boost productivity in various sectors），从而遏制不平等扩大。选项［C］raise overall work efficiency 是对 boost productivity in various sectors 的标准同义转述，故正确。
［错项排除］［A］带来瞬间繁荣过度夸大（原文用 improving 并强调需长期配套变革）；［B］减轻工作量将“提高生产率”误读为让人少干活；［D］加强跨行业协作在第二段未有论述。'
WHERE id = 'ac02e0dc-a4bc-4152-a0ff-7a20caf65d51' AND exam_id = '9286880b-8738-4d73-8697-e70bdd8257c6';

-- Q24
UPDATE public.questions
SET stem = 'Several American cities are mentioned to show ________.',
    explanation = '［考点提炼］例证目的题（例证结构前后关联定位）。
［精准定位］根据题干关键词 Several American cities 定位至第五、六段。第五段列举旧金山、圣何塞、波士顿和西雅图等 8 座城市吸纳了全美约 38% 的科技岗位，而仅 15 座城市就占据了全美三分之二的人工智能资产与能力（two-thirds of the AI assets and capabilities in the United States）；第六段首句立即点破该例证的核心论证意图：少数城市的垄断主导地位意味着财富的地域失衡（geographical disparities in wealth）将继续加剧。可见举例意在凸显 AI 技术在美国地理分布上的高度不均，故［A］the uneven distribution of AI technologies in the US 正确。
［错项排除］［B］对美国科技就业前景感到失望与文本呼吁重塑应用方向相悖；［C］区域经济快速发展及［D］AI 资产日益重要均把少数城市的极端集中误当作全美普遍态势或重点偏离。'
WHERE id = 'be966a0a-864b-476d-bbcb-e7bc14ab5be6' AND exam_id = '9286880b-8738-4d73-8697-e70bdd8257c6';

-- Q25
UPDATE public.questions
SET stem = 'With regard to Coyle’s concern, the author suggests ________.',
    explanation = '［考点提炼］作者观点与建议定位题（末段收束定位）。
［精准定位］根据题干关键词 Coyle''s concern 与 author suggests 定位至文章最后一段。作者借对“只关心替代人工而漠视分配公平”的反思指出：我们需要拓宽数字想象力（broaden our digital imaginations），重新构想那些不只是淘汰岗位的 AI 技术，让它们在全国各地最关切的领域（如医疗、教育和制造业）扩展新机遇（expand opportunities）。这实质是主张重新界定人工智能技术的社会功能定位，故［D］redefining the role of AI technologies 正确。
［错项排除］［A］筹资开启新项目与［B］鼓励 AI 科研合作在末段均无着落；［C］防范 AI 副作用泛泛而谈，未能切中作者提倡“赋能扩展机会而非单一替代人工”的建设性转折主旨。'
WHERE id = 'c793ae56-01db-4395-9fe6-bd0bf582fdb5' AND exam_id = '9286880b-8738-4d73-8697-e70bdd8257c6';

-- Q26
UPDATE public.questions
SET stem = 'It can be learned from Paragraph 1 that the UK needs to ________.',
    explanation = '［考点提炼］细节事实题（首段核心问题定位）。
［精准定位］根据题干关键词 Paragraph 1 与 UK needs to 定位至第一段。英国木材行业协会 Confor 呼吁采取紧急行动减少对进口木材的依赖（reduce the country''s reliance on timber imports）并提供稳定供应，因目前建筑用材仅 20% 为本国自产（home-grown），英国沦为全球第二大木材净进口国。由此清晰可知英国急需增加国内木材供应，故［A］increase its domestic wood supply 正确。
［错项排除］［B］削减木材需求与建筑环保减碳急需大批用材的现实相反；［C］降低生产成本及［D］解除进口管制在首段均无提及（文中反而是担忧过度依赖进口）。'
WHERE id = '2d33cb5f-44ad-49c8-adbd-0415bf5e7533' AND exam_id = '9286880b-8738-4d73-8697-e70bdd8257c6';

-- Q27
UPDATE public.questions
SET stem = 'According to Confor, the UK government’s fresh incentives ________.',
    explanation = '［考点提炼］观点细节题（行业机构对现行政策的评估）。
［精准定位］根据题干关键词 Confor 与 fresh incentives 定位至第二段首句。在提及英国政府最新推出的鼓励土地所有者多种树的激励举措（fresh incentives from the UK government for landowners to grow more trees）后，Confor 负责人直言“但这些举措远远不够（don''t go far enough），未能有效倡导植树造林提升木材供给的益处”，而前段首句已警示英国正因缺林少木面临未来建筑危机（a future construction crisis）。可见这些新激励远远不足以化解建筑危机，故［A］can hardly address a construction crisis 正确。
［错项排除］［B］时机不当将政策力度不足错改成了时间节点错误；［C］误导土地所有者在第二段并未指明；［D］推行成本高昂在后文未曾讨论。'
WHERE id = '792efb26-f6fa-47fd-8e69-0cf872b187d4' AND exam_id = '9286880b-8738-4d73-8697-e70bdd8257c6';

-- Q28
UPDATE public.questions
SET stem = 'The UK’s exposure to fluctuating wood prices is a result of ________.',
    explanation = '［考点提炼］因果细节题（历史成因追踪定位）。
［精准定位］根据题干关键词 exposure to fluctuating wood prices 定位至第二段末句。Confor 负责人指出：几十年来我们始终未担负起投资本土木材供应的责任（have not taken responsibility for investing in our domestic wood supply），致使国家轻易暴露在动荡的国际市场价格与供应链断裂风险之下。选项［B］inadequate investment in growing wood（对林木种植投资不足）精准对应原文未投资本土供材的历史短板，故正确。
［错项排除］［A］对木材进口的无所作为将缺口根源“本土缺投资”偷换为“政府不管进口”；［C］国内木材贸易商竞争及［D］逐利动机均属无中生有。'
WHERE id = 'd3869fce-aed1-45da-ae3c-cbdd04ca57dc' AND exam_id = '9286880b-8738-4d73-8697-e70bdd8257c6';

-- Q29
UPDATE public.questions
SET stem = 'Which of the following causes the shortage of wood supply in the UK?',
    explanation = '［考点提炼］细节理解题（行业供应链障碍定位）。
［精准定位］根据题干询问英国木材短缺的成因，定位至第三段末句。该段分析缺木的多重原因，包括对生产力林业的陈旧认知（outdated perceptions of productive forestry）、灰松鼠对树木的啃食破坏（decimation of trees by grey squirrels），以及农民与土地所有者对投资长期植树项目的顾虑重重、犹豫不决（significant hesitation on behalf of farmers and other landowners to invest in longer-term planting projects）。选项［D］Farmers'' unwillingness to plant trees 准确提炼这一主观畏难障碍，故正确。
［错项排除］［A］建筑业木材消耗过量与第三段以本土木材建造低碳住宅的倡导方向冲突；［B］自然种植条件不利与英国拥有宜林的理想条件（第三段首句明确指出 The UK has ideal conditions for growing wood，仅第二段指出是人为投资失责所致）不符；［C］木材行业技术过时偷换了原文对生产性林业的“陈旧观念（outdated perceptions of productive forestry）”，文中并未指称行业技术本身落伍。'
WHERE id = 'e06ca123-fecb-49dc-8ccd-b09af39bd4d1' AND exam_id = '9286880b-8738-4d73-8697-e70bdd8257c6';

-- Q31
UPDATE public.questions
SET stem = 'According to Paragraph 1, keeping unsafe aging drivers off the road ________.',
    explanation = '［考点提炼］细节事实题（首段核心难点定位）。
［精准定位］根据题干关键词 Paragraph 1 与 unsafe aging drivers off the road 定位至第一段首句。文中开篇明义：让高龄不安全驾驶者停止开车（keeping unsafe aging drivers off the road）面临的最大挑战之一（One of the biggest challenges），就是说服他们接受是时候交出车钥匙了——而对许多人来说这形同丧失独立生活能力。biggest challenges 直接对应选项［C］can be a tough task to complete（是一项难以完成的棘手任务），故正确。
［错项排除］［A］称其为新安全举措与“长期以来都是棘手挑战”及后文多年争议不符；［B］成为争议话题在首段未强调（首段聚焦说服老人本身的心理困难而非政策争论）；［D］有益健康同样未在首段阐述。'
WHERE id = '03ad2225-8fd9-4a38-8916-5200e6f08ee3' AND exam_id = '9286880b-8738-4d73-8697-e70bdd8257c6';

-- Q32
UPDATE public.questions
SET stem = 'The American Medical Association’s advice ________.',
    explanation = '［考点提炼］细节事实题（各州对行业建议的态度对比）。
［精准定位］根据题干关键词 American Medical Association''s advice 定位至第二段。文中指出美国医学会虽建议医生一旦认为某患者不再适宜驾车即应予以报告（Some states require physicians to report, others allow but do not mandate reports），但各州立法却五花八门：有的州强制规定医生汇报，有的允许但不强求，少数州甚至视之为违反医患保密原则的侵权行为。显然该建议在各地遭遇截然不同的反应，故［D］has met with different responses 正确。
［错项排除］［A］赢得驾驶员普遍支持在文中无据（连医生和州立法都意见不一）；［B］普遍被视为不现实及［C］被广泛斥为多余皆过度概括（实际上不少州已采用并强行要求上报）。'
WHERE id = 'd3fe41b0-90aa-4d54-8025-447b4ec9c27b' AND exam_id = '9286880b-8738-4d73-8697-e70bdd8257c6';

-- Q33
UPDATE public.questions
SET stem = 'According to Dugan, efforts to keep older drivers safe ________.',
    explanation = '［考点提炼］观点推断题（问题症结概括定位）。
［精准定位］根据题干人名 Dugan 与关键词 older drivers safe 定位至第三段。专家 Elizabeth Dugan 抱怨道，当下老年人行车安全难题只是由各个专注点不同的行业分支“零敲碎打（addressed piecemeal）”地各自应付——“我们甚至没有一个全国老年驾驶研究机构”；她指出我们需要从全局顶层加以统筹改进。由此推断有关安全措施亟待良好协调与整合，故［B］need to be well coordinated 正确。
［错项排除］［A］带来了巨大变化与现状停滞破碎相反；［C］已获得公众认可及［D］急需专门法律支持均脱离她批评“各行其是、缺乏顶层研究统筹机构”的核心论点。'
WHERE id = 'fc3fbf0e-6117-4aee-8cbb-092d0d88025a' AND exam_id = '9286880b-8738-4d73-8697-e70bdd8257c6';

-- Q34
UPDATE public.questions
SET stem = 'Some older drivers have trouble driving because they tend to ________.',
    explanation = '［考点提炼］因果细节题（驾驶困难生理原因定位）。
［精准定位］根据题干提问部分老人驾车困难的原因，定位至第五段。该段第二句直接道出常见诱因：一些老年人在驾车时感到吃力，是因为他们无法灵活转头，或是不记得自己正要开往哪里（can''t turn their heads or remember where they are going），或是身高变矮却尚未相应充分调好座椅位置以致难以轻松踩到踏板（haven''t changed their seat settings sufficiently to reach car pedals easily）。其中“记不起目的地”正体现记忆力衰退，故［B］have a weakened memory 正确。
［错项排除］［A］固守坏驾驶习惯、［C］忍受慢性疼痛以及［D］忽视汽车日常保养在原文第五段生理与认知退化说明中均无根据。'
WHERE id = 'c315adab-23fe-468c-bab0-ed1beb286dfe' AND exam_id = '9286880b-8738-4d73-8697-e70bdd8257c6';

-- Q35
UPDATE public.questions
SET stem = 'Dugan thinks that the solution to the problems of crashes may lie in ________.',
    explanation = '［考点提炼］人物观点题（末段未来汽车设计方案定位）。
［精准定位］根据题干人名 Dugan 与 solution to the problems of crashes 定位至文章最后一段。谈及如何减少涉及老龄司机的恶性碰撞事故，Dugan 直言：我们必须着眼于设计制造适应寿命延长时代的交通工具——“既然人能活到百岁，我们就需要打造出 90 岁老人都能自如舒适驾驶的汽车（cars that a 90-year-old can drive comfortably）”。选项［B］developing senior-friendly cars 准确转述，故正确。
［错项排除］［A］单纯升级完全自动驾驶车偏离原文“让 90 岁老人亲手舒适安全驾车”的设计理念；［C］翻新交通基础设施及［D］调整司机法定驾龄上限在末段均未主张。'
WHERE id = 'b397b333-c481-4dac-92eb-1bca747664c8' AND exam_id = '9286880b-8738-4d73-8697-e70bdd8257c6';

-- Q36
UPDATE public.questions
SET stem = 'The research findings are cited in Paragraph 1 to show ________.',
    explanation = '［考点提炼］例证目的题（数据支撑现象定位）。
［精准定位］根据题干关键词 research findings 与 Paragraph 1 定位至第一段。文章首句即指出手机里往往装着不止一款健康类 APP，随即通过调研机构数据（市面上已有 35 万款健康应用，仅 2020 年一年就上线了 9 万款）予以量化夯实。引用庞大增长数据意在生动展示如今健康类 APP 的极度普及与盛行，故［A］the prevalence of health apps 正确。
［错项排除］［B］公众对健康的高度担忧及［C］智能手机本身的普及率均偏离例证主体“健康应用程序的数量爆炸与普及”；［D］泛言科技进步同样不如［A］紧扣全篇聚焦的健康应用监管主题。'
WHERE id = '95927e72-8402-401b-a421-742ace2834e7' AND exam_id = '9286880b-8738-4d73-8697-e70bdd8257c6';

-- Q37
UPDATE public.questions
SET stem = 'What does the author imply about existing health privacy law?',
    explanation = '［考点提炼］推理判断题（现行医疗隐私法规漏洞定位）。
［精准定位］根据题干询问作者对现有健康隐私法律的暗示，定位至第二段。该段指出如《健康保险流通与责任法案》（Health Insurance Portability and Accountability Act）等现行健康隐私法主要关注医院、医生诊室、诊所及保险公司在线存储医疗记录的方式，但这些新兴健康 APP 与科技公司所采集的海量个人健康数据却通常无法享受到同等的法律保护（typically does not receive the same legal protections）。由此合理推出，现有健康隐私法案覆盖面过窄，亟待扩展完善以涵盖新应用，故［A］Its coverage needs to be extended 正确。
［错项排除］［B］执法力度需加强将“法律压根没覆盖管辖新应用”曲解为原有条文执行不力；［C］遏制了医疗不当行为及［D］令保险公司失望均无正文依据。'
WHERE id = '343ab23e-8c1b-4c16-86b7-9f0779f89a07' AND exam_id = '9286880b-8738-4d73-8697-e70bdd8257c6';

-- Q38
UPDATE public.questions
SET stem = 'Before sharing its users’ health information, Flo Health is required to ________.',
    explanation = '［考点提炼］细节事实题（典型判例监管要求定位）。
［精准定位］根据题干关键词 Flo Health 与 sharing its users'' health information 定位至第三段末句。在联邦贸易委员会（FTC）针对健康应用公司 Flo Health 未经授权掌控并向第三方共享用户敏感生育健康数据（sensitive fertility data）的执法和解中，FTC 强制要求该公司在今后分享任何用户健康信息前，必须事先取得用户的“明示肯定同意（get app users'' express affirmative consent）”。选项［D］obtain their explicit permission（获取明确许可）精准对应，故正确。
［错项排除］［A］须先获得 FTC 逐案审批将原本“须征得用户本人明确同意”的主体错换成监管机构；［B］寻找合资格第三方及［C］清除无关个人资料均违背法律强调的授权前置原则。'
WHERE id = 'f5a84c6d-eee2-49fc-b758-a44b88c415a6' AND exam_id = '9286880b-8738-4d73-8697-e70bdd8257c6';

-- Q39
UPDATE public.questions
SET stem = 'What challenge is the FTC currently faced with?',
    explanation = '［考点提炼］细节理解题（监管机构现实困境定位）。
［精准定位］根据题干询问 FTC 当前面临的挑战，定位至第四段末句。文中首先指出《联邦贸易委员会法》第 5 条授权 FTC 对不公平或欺骗性行为（unfair or deceptive acts）发起执法行动，随后紧接着强调：但这些健康 APP 铺天盖地涌向市场的惊人速度本身，便足见这一监管挑战是何等巨大（the rate at which these health apps are hitting the market demonstrates just how immense of a challenge this is）。选项［B］The rapid increase in new health apps 直接照应前句新应用飙升速度，故正确。
［错项排除］［A］健康信息本身的复杂性、［C］应用的隐蔽欺诈性与［D］难以量化消费者损害虽可能属实务难点，但本段末句指出的具体巨量挑战明确定格于“高速涌入市场的新应用浪潮”。'
WHERE id = '00f70977-5d9b-463f-859e-0951733a72aa' AND exam_id = '9286880b-8738-4d73-8697-e70bdd8257c6';

-- Q40
UPDATE public.questions
SET stem = 'It can be learned from the last paragraph that health data protection ________.',
    explanation = '［考点提炼］段落推断题（地方立法推进概括）。
［精准定位］根据题干关键词 last paragraph 与 health data protection 定位至末段。文中指出加州率先通过消费者隐私法案等立法保障本州居民信息安全，而弗吉尼亚、科罗拉多和犹他等州也已接连效仿跟进出台隐私法律。这说明个人健康信息与数据隐私保护已率先在多州赢得明确立法支持，故［D］has gained legislative support in some states 正确。
［错项排除］［A］已受到 APP 开发者普遍拥护违背文中开发者常暗自违约牟利的现象；［B］已成为联邦层面的立法核心恰与前文缺乏联邦层面涵盖 APP 的法律现实矛盾；［C］在加州遭遇强烈阻力与“加州领衔出台隐私保护法”正好相反。'
WHERE id = '7ae2c79d-927d-4ca5-816e-0d09b7c46037' AND exam_id = '9286880b-8738-4d73-8697-e70bdd8257c6';

COMMIT;
