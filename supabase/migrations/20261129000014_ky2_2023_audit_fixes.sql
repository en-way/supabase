-- Round 14: 2023 Kaoyan English II (ky2) word-by-word audit fixes
-- Target exam_id: 0a5fc663-29a1-504d-981d-49763767e394
BEGIN;

-- Q21
UPDATE public.questions
SET stem = 'The RHS thinks that plastic grass ________.',
    explanation = '［考点提炼］细节事实题（机构态度观点定位）。
［精准定位］根据题干关键词 RHS 及 plastic grass 定位至第一段末句及第二段。文中明确指出皇家园艺学会（RHS）禁止人造草坪参加切尔西花展，原因正是塑料草坪对环境与生物多样性造成破坏（the damage plastic grass does to the environment and biodiversity / fake grass is just not in line with our ethos）。由此可知 RHS 认为塑料草坪对环境有害，故［A］is harmful to the environment 正确。
［错项排除］［B］园艺界热点话题偏离禁令背后的实质批判；［C］在花展中被过度赞美与“已遭官方禁止参展”直接相反；［D］毁坏伦敦西部景观属于偷换概念，RHS 是从生态与生物多样性层面抵制，而非仅仅抱怨视觉景观。'
WHERE id = 'd574466f-c1c0-5d3a-8540-07b3e4967597' AND exam_id = '0a5fc663-29a1-504d-981d-49763767e394';

-- Q22
UPDATE public.questions
SET stem = 'The petitions mentioned in Paragraph 3 reveal the campaigners'' ________.',
    explanation = '［考点提炼］细节事实题（行为动机与态度定位）。
［精准定位］根据题干关键词 petitions 与 Paragraph 3 定位至第三段。该段指出，宣传反对人造草坪的活动者发起两份请愿书——分别呼吁“禁止出售塑料草坪”以及“对此类草坪征收生态破坏税”，且目前已征集大量签名。这种明确寻求禁售和征税的做法直接揭示了环保活动人士对使用人造草坪的抵制，故［B］resistance to fake grass use 正确。
［错项排除］［A］对 RHS 感到失望与文意相反，请愿活动恰恰与 RHS 的禁展立场站在同一阵线；［C］对拟议征税感到愤怒正反颠倒，税收是请愿者主动呼吁出台的惩罚举措；［D］对天然草坪供应的担忧属无中生有。'
WHERE id = 'dcf71bac-37e8-5096-90af-fd6953671a24' AND exam_id = '0a5fc663-29a1-504d-981d-49763767e394';

-- Q23
UPDATE public.questions
SET stem = 'In Paragraph 4, supporters of fake grass point out ________.',
    explanation = '［考点提炼］细节事实题（立场论据定位）。
［精准定位］根据题干关键词 Paragraph 4 与 supporters of fake grass 定位至第四段。该段开篇以 However 转折引出人造草坪支持者的反驳理由：天然草坪同样会带来环境影响（environmental impact with natural lawns），因为它们需要割草机修剪进而消耗电力或汽油，还需要耗费大量水资源、除草剂及其他化学护理（considerable amounts of water, weed killer or other treatments）。可见他们指出了种植天然草坪的缺点，故［B］the disadvantages of growing real grass 正确。
［错项排除］［A］降低人造草坪成本在第四段未曾涉及；［C］护理人造草坪的方法属于偏离话题；［D］昆虫栖息地保护的挑战与第四段末句“铺人造草坪者平均花 500 英镑种树灌木，反而为昆虫提供了栖息地”矛盾。'
WHERE id = 'd4276f57-a143-57de-a0fe-839d9cda9c10' AND exam_id = '0a5fc663-29a1-504d-981d-49763767e394';

-- Q25
UPDATE public.questions
SET stem = 'It can be learned from the text that fake grass ________.',
    explanation = '［考点提炼］主旨推断题（全文争议脉络梳理）。
［精准定位］纵览全文，首段与第二段介绍切尔西花展和 RHS 严厉抨击并封杀塑料草坪；第三段描述网络活动者征集万人签名要求禁售征税；第四段则展示行业与支持者辩称真草坪耗水耗电且人造草坪业主也栽树护虫；第五、六段呈现政府不加禁止但重申合规的折中回应。由此可见，人造草坪在业内与社会层面引发剧烈分歧，是一种颇具争议的产品，故［D］has been a controversial product 正确。
［错项排除］［A］产品不断改进未在原文着墨；［B］市场份额下滑与首段每年仍卖出约 800 万平方米的表述不符；［C］变得愈发便宜未有提及。'
WHERE id = 'ef17a714-ee83-5d96-8746-2d6643be283f' AND exam_id = '0a5fc663-29a1-504d-981d-49763767e394';

-- Q27
UPDATE public.questions
SET stem = 'Increased privatization of the campgrounds may ________.',
    explanation = '［考点提炼］观点细节与因果推断题。
［精准定位］根据题干关键词 privatization of the campgrounds 定位至第四段末句。文中明确反驳营地商业化与私有化提议，指出扩大私有化必将破坏每年吸引 3 亿游客前来的主要初衷之一（undercut one of the major reasons...）——即让人们亲近自然并暂时远离充斥日常生活的喧嚣商业气息（get a break from the commercial drumbeat）。这说明过度商业私有化将败坏并破坏游客的自然体验，故［A］spoil visitor experience 正确。
［错项排除］［B］有助于保护自然违背公园去商业化初衷；［C］带来运营压力及［D］大幅推高入园人数在第四段均未提及。'
WHERE id = 'e8fbe148-fb83-54f1-8345-cead875ce715' AND exam_id = '0a5fc663-29a1-504d-981d-49763767e394';

-- Q28
UPDATE public.questions
SET stem = 'According to Paragraph 5, most respondents in the survey would ________.',
    explanation = '［考点提炼］细节事实题（民意调查数据定位）。
［精准定位］根据题干关键词 Paragraph 5 与 respondents in the survey 定位至经同行评审的 700 名美国纳税人调查。调查显示，绝大多数民众高度重视国家公园，且愿意拿出可观资金确保公园体系完好保留；具体而言，约 81% 的受访者表示未来 10 年愿意额外缴纳附加税（willing to pay additional taxes），以避免对国家公园削减预算。这直接印证大多数受访者同意为国家公园多掏费用，故［C］agree to pay extra for the national parks 正确。
［错项排除］［A］定期游览国家公园与文中强调“无论本人是否实际去参观（whether or not they actually visit them）都珍视其价值”相悖；［B］呼吁扩大财政预算虽接近态度但不如直接“自愿多缴税款”贴合受访者具体表态；［D］支持近期商业改革恰恰是全文极力批评的对象。'
WHERE id = 'ea785cdd-0e4c-537b-8ee5-d637fcd24cdd' AND exam_id = '0a5fc663-29a1-504d-981d-49763767e394';

-- Q29
UPDATE public.questions
SET stem = 'The national parks are valuable in that they ________.',
    explanation = '［考点提炼］细节事实题（公园多重价值梳理）。
［精准定位］根据题干关键词 national parks are valuable 定位至倒数第二段。该段在说明公园既是精神避风港与自然象征外，着重指出它们还携手全美成千上万地方管辖区保护历史遗迹（protect historical sites—including Ellis Island and Gettysburg），让美国的历史故事鲜活留存（keep America''s past alive）。可见国家公园具备极其重要的历史保存价值，故［B］have historical significance 正确。
［错项排除］［A］引领旅游业发展过度拔高（原文仅客观列举旅游创收与多种公益产出并行）；［C］资助气候研究将原文“公园通过碳汇对气候产生积极影响（positive impact on the climate through carbon sequestration）”篡改为“资助科研”；［D］为当地人创造收入偷换了“与各地协作保护古迹”的语意。'
WHERE id = '7fcc348f-df57-5e97-8a4c-cc19d3dcfdfb' AND exam_id = '0a5fc663-29a1-504d-981d-49763767e394';

-- Q30
UPDATE public.questions
SET stem = 'It can be concluded from the text that the national park system ________.',
    explanation = '［考点提炼］主旨推断题（根源揭示与政策呼吁）。
［精准定位］结合全文主线及第五段 The real problem is that the parks have been chronically starved of funding 与末段（第七段）The parks do all this on a shoestring 可知：国家公园长期经费拮据，国会每年仅拨款 30 亿美元（且自 2001 年起计入通胀后基本停滞，仅 2009 年有一笔一次性刺激拨款），与此同时年均游客人次却较 1980 年猛增超 50% 至 3.3 亿。由此可明确得出结论，国家公园体系亟需增加财政拨款，故［D］is in need of a funding increase 正确。
［错项排除］［A］应对人手短缺与［B］满足游客需求均与资源见肘现状不符；［C］需要制定新定价政策偏离主题，全文批判靠商业开发变现，主张解决公共拨款长期不足问题。'
WHERE id = 'aefd0e74-939f-5ae6-a570-abc604fc6e63' AND exam_id = '0a5fc663-29a1-504d-981d-49763767e394';

-- Q35
UPDATE public.questions
SET stem = 'Neither Sparrow nor Storm would agree that ________.',
    explanation = '［考点提炼］观点态度与排除法推理（两位学者共同否认的立场）。
［精准定位］综合评估 Sparrow 与 Storm 的全部论述：第一段结尾 Sparrow 明确指出“human memory is not deteriorating（人类记忆力并未衰退）”，第二段末补充说明人类“haven''t lost our ability to do it（并未丧失记忆能力）”；末段 Storm 则乐观认为“overall the benefits are going to outweigh those costs（总体上利大于弊）”，且记忆只是在改变形式而非确定变差。由此可见，两位学者都绝不认同“互联网正在削弱我们的记忆力”，故［B］the Internet is weakening our memory 正确。
［错项排除］［A］依赖互联网会有代价是 Storm 亲自承认的前提（There may be costs）；［C］大脑必须锻炼记忆与［D］专注力随年龄下滑均非二人探讨与否定的核心分歧。'
WHERE id = 'ef8e4191-67a1-5aca-b7f9-60cb4e73c643' AND exam_id = '0a5fc663-29a1-504d-981d-49763767e394';

-- Q36
UPDATE public.questions
SET stem = 'According to Paragraph 1, children growing into adolescence tend to ________.',
    explanation = '［考点提炼］细节事实题（首段核心矛盾特征）。
［精准定位］根据题干关键词 Paragraph 1 与 growing into adolescence 定位至第一段。文章开篇点明“Teenagers are paradoxical（青少年充满矛盾）”，随后具体阐释这一双重反差：一方面原本无助且事事依赖成人的孩子变得更加独立、能够自理并互助（independent people）；但与此同时，昔日开朗顺从的孩子却又摇身一变成叛逆爱冒险的少年（rebellious teenage risk-takers）。正负特质并存表明步入青春期的孩子趋于发展出截然相反的性格特征，故［A］develop opposite personality traits 正确。
［错项排除］［B］以不合理方式看世界属于无依据的主观贬低；［C］怀念美好过去及［D］向父母表达爱意均偏离首段对“依赖向独立兼叛逆转型”的剖析。'
WHERE id = 'eaf4e867-acd4-54cf-8617-409130b3e417' AND exam_id = '0a5fc663-29a1-504d-981d-49763767e394';

-- Q37
UPDATE public.questions
SET stem = 'It can be learned from Paragraph 2 that Crone''s study ________.',
    explanation = '［考点提炼］细节理解题（研究视角突破定位）。
［精准定位］根据题干关键词 Paragraph 2 与 Crone''s study 定位至第二段。该段首先指明该研究属于看待青春期新思潮的一部分（a new wave of thinking）；接着与长期以来的传统认知做对比：过去科学家与决策者总把青少年视作“需要解决的麻烦”，而 Crone 的新研究强调青春期“既是充满风险也是蕴含机遇的时期（a time of opportunity as well as risk）”。显然该研究打破成见，提供了认识青春期的全新视角，故［C］provides a new insight into adolescence 正确。
［错项排除］［A］探索青少年社会责任以偏概全，下文调查涵盖助人与叛逆两方面；［B］审视青少年情绪问题及［D］突出消极叛逆行为恰是传统旧观念的局限所在，并非克罗恩研究的突破点。'
WHERE id = '9f39aa89-1fd7-5aff-bf7d-b13444bce87e' AND exam_id = '0a5fc663-29a1-504d-981d-49763767e394';

-- Q39
UPDATE public.questions
SET stem = 'It can be learned from the last two paragraphs that teenagers ________.',
    explanation = '［考点提炼］细节推断题（行为动机深度剖析）。
［精准定位］根据题干关键词 last two paragraphs 与 teenagers 定位至最后两段。倒数第二段归因于“回报敏感性（reward sensitivity）”，末段首句更是直言青少年“对社会性回报尤为敏感（particularly sensitive to social rewards）”，如赢得比赛、给新朋友留下好印象、吸引心仪异性注意等。这鲜明说明青少年非常看重来自同伴和周围人的社会认可，故［B］care a lot about social recognition 正确。
［错项排除］［A］过度强调自己对他人的影响混淆因果，青少年是在意他人评价与认可而非高估自身影响力；［C］对未来感到焦虑及［D］努力过快乐生活均偏离“对社交赞赏敏感度峰值”的主题。'
WHERE id = 'c01fb7d7-5c7f-5565-8e54-0b01a0541e6c' AND exam_id = '0a5fc663-29a1-504d-981d-49763767e394';

COMMIT;
