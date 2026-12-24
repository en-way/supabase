-- Round 25: ky1 2025 full audit fixes (upgrade all 45 explanations to golden standard with verbatim grounding)
BEGIN;
UPDATE public.questions SET explanation = $q$［考点提炼］固定搭配＋形容词辨析。
［精准定位］首段第二句指出：This area of the Aegean Sea is [1] to earthquakes and tsunamis（爱琴海的这一区域________发生地震和海啸）。固定短语 be prone to sth. 意为“易于遭受、倾向于发生（通常指不利事件）”，与 earthquakes and tsunamis 完美搭配，故［B］prone 正确。
［错项排除］［A］relevant（相关的）构成 be relevant to，表示概念或议题上的关联，不用于描述地理灾害频发；［C］available（可获得的、有空的）构成 be available to（供……使用），与灾害语义不符；［D］alien（陌生的、格格不入的）构成 be alien to，与后文“which caused the city to sink”的因果事实恰恰相反。$q$ WHERE id = 'd26f3e2d-44ae-5126-97fd-2a7227f25cd4'::uuid AND exam_id = 'c75ee9ef-ec21-5396-b3bf-4e30260d2918'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］副词语义辨析＋上下文呼应。
［精准定位］首段第二句指出地震和海啸致使这座古城________下沉（caused the city to [2] sink），紧接着第三句呼应说明“The slow sea level rise in the Mediterranean”（地中海缓慢的海平面上升）。与 slow 语义协调一致的是［C］gradually（逐渐地、慢慢地），故正确。
［错项排除］［A］accidentally（意外地、偶然地）不合地质演变特征；［B］frequently（频繁地）无法修饰单次历史沉没过程 sink；［D］temporarily（暂时地）与古城水下沉睡三千余年的事实相矛盾。$q$ WHERE id = '55cda1fb-8b99-54ba-aba2-187a91663cd7'::uuid AND exam_id = 'c75ee9ef-ec21-5396-b3bf-4e30260d2918'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］动词语义辨析＋水下考古语境。
［精准定位］首段第三句指出：地中海海平面缓慢上升在 3,000 多年前________了这座城市（[3] the city more than 3,000 years ago）。下文明确提到该城遗址位于水下约 13 英尺处（unseen below some 13 feet of water），故［B］submerged（淹没、浸没）最精准贴合，正确。
［错项排除］［A］disguised（伪装、掩饰）的主语通常为人；［C］relocated（搬迁、迁移）指把城市迁往别处，与沉入海底不符；［D］isolated（孤立、隔绝）侧重交通或社交隔绝，不能表达“被海水淹没”。$q$ WHERE id = 'cef3e898-ea8d-52f3-b3eb-9eb68b2886e5'::uuid AND exam_id = 'c75ee9ef-ec21-5396-b3bf-4e30260d2918'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］名词语义辨析＋考古搭配。
［精准定位］第二段首句指出：数千年来，这座城市的________静静躺在约 13 英尺深的海水之下（the city's [4] lay unseen below some 13 feet of water）。指代古城留存下来的遗迹、废墟，常用复数名词［C］remains（遗迹、遗址），故正确。
［错项排除］［A］legends（传说、传奇）属于抽象故事，不能躺在海底并被厚沙覆盖；［B］programs（项目、计划）明显脱离古城遗址语境；［D］surroundings（周围环境）指城市周边的环境，而非被发现的城市主体遗迹本身。$q$ WHERE id = 'af1878ec-9b7a-5921-aedd-ec3cf2a685f0'::uuid AND exam_id = 'c75ee9ef-ec21-5396-b3bf-4e30260d2918'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］介词地理搭配。
［精准定位］第二段第二句指出遗址被厚厚一层沙子覆盖，位于拉科尼亚岛________（a thick layer of sand [5] the island of Laconia）。英语中用介词 off ＋ 岛屿/海岸表示“在……附近的海上、离岸处”，故［B］off 正确。
［错项排除］［A］across（穿过、在……对面）不用于准确描述近海海底的位置关系；［C］under（在……下面）代入后意为“在拉科尼亚岛正下方”，违背海陆地理常识；［D］via（经由、通过）表途径或方式，不表静态地理位置。$q$ WHERE id = '6a44b018-2c89-56bd-8767-c76a47ecc209'::uuid AND exam_id = 'c75ee9ef-ec21-5396-b3bf-4e30260d2918'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］名词语义辨析＋海洋语境。
［精准定位］第二段第三句指出：近几十年来，不断变化的________和气候变化侵蚀了保护帕夫洛彼特里的天然屏障（shifting [6] and climate change have eroded a natural barrier）。在海底遗址语境下，与气候变化并列导致海岸泥沙屏障受侵蚀的自然因素应是［A］currents（洋流、水流），故正确。
［错项排除］［B］rivers（河流）与拉科尼亚岛近海海底环境不符；［C］seasons（季节）用 shifting 修饰不自然且季节更替是固有规律而非“近几十年才发生的变化”；［D］winds（风）主要作用于地表而非水下 13 英尺处的海底屏障。$q$ WHERE id = 'e75c6a77-84f8-55d3-9fe7-c38e60697892'::uuid AND exam_id = 'c75ee9ef-ec21-5396-b3bf-4e30260d2918'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］动词语义辨析＋因果逻辑。
［精准定位］第二段第三句指出天然屏障遭到侵蚀后，这座水下古城才得以在 1967 年重被发现。由此可知该天然屏障此前一直________着帕夫洛彼特里遗址（a natural barrier that [7] Pavlopetri），使其免受冲刷与提前暴露，故［D］protected（保护）正确。
［错项排除］［A］elevated（抬高、提升）与古城沉没海底相反；［B］separated（分隔、隔离）后通常需接 from 构成完整搭配；［C］comprised（包含、由……组成）指整体与部分的关系，泥沙屏障不可能“包含”整座古城。$q$ WHERE id = '6c265575-9145-5a6e-8c06-e2f992c5d251'::uuid AND exam_id = 'c75ee9ef-ec21-5396-b3bf-4e30260d2918'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］动词现在分词辨析＋科研搭配。
［精准定位］第二段第四句指出：1967 年针对伯罗奔尼撒海岸的一项科学调查正在________数据，以分析海平面变化（was [8] data to analyze changes in sea levels）。分析数据的前提是“收集、采集”数据，gather data 为高频科研搭配，故［A］gathering 正确。
［错项排除］［B］restoring（恢复、修复）通常用于损坏的数据或古物；［C］updating（更新）暗示已有旧数据库待刷新，原文并未提及；［D］supplying（提供、供应）与“to analyze（供自己分析）”的目的不协调。$q$ WHERE id = '2bec4ff1-d031-5f14-a8c1-a1b4156604f1'::uuid AND exam_id = 'c75ee9ef-ec21-5396-b3bf-4e30260d2918'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］连词句型辨析。
［精准定位］第二段第四句符合经典句型“be doing ... when ...”（正在做某事，这时突然……）：科学考察队正在采集海平面数据，________英国海洋学家 Nicholas Flemming 首次发现了水下构造物。故［A］when 准确衔接背景动作与突发发现，正确。
［错项排除］［B］until（直到……为止）会错误暗示发现遗址后就不采集数据了；［C］after（在……之后）颠倒了“先采集数据时偶然发现”的同步关系；［D］once（一旦）表条件，与过去具体年份 1967 的叙事时态不符。$q$ WHERE id = '5dbf4fbe-9026-5f57-93d9-b0712ef44c44'::uuid AND exam_id = 'c75ee9ef-ec21-5396-b3bf-4e30260d2918'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］名词语义辨析＋上下文复现。
［精准定位］第二段第四句指出 Flemming 首次发现了淹没在水下的________（spotted the submerged [10]），紧接着第六句具体列出“15 buildings, courtyards, a network of streets, and two chamber tombs”（15 座建筑、庭院、街道网与两座墓室）。［D］structures（建筑物、构造物）精准概括这些水下建筑遗存，故正确。
［错项排除］［A］belongings（个人财物、随身物品）范围过窄，无法概括建筑与街道；［B］resources（资源）多指矿产、水力或人力；［C］products（产品、制品）偏重商品，不能统称房屋、庭院与墓葬。$q$ WHERE id = '5c5d5c82-0ea3-5cef-84e9-6c96b3800b8c'::uuid AND exam_id = 'c75ee9ef-ec21-5396-b3bf-4e30260d2918'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］动词语义辨析＋考古语境。
［精准定位］第二段第五句指出一年后他带着几名学生返回，去________该地点并绘制遗址地图（returned with a few students to [11] the location and map the site）。与 map（测绘）并列的合理考古动作是［D］examine（勘查、检验、仔细考察），故正确。
［错项排除］［A］preserve（保护、保存）需要长期工程与资金，与几名学生初步重返绘图的阶段不符；［B］select（选择、挑选）地点已确定无需再选；［C］display（展示、陈列）在尚处初测阶段的遗址语境下不合逻辑。$q$ WHERE id = 'e68c9235-cfac-5d25-82bc-d0180db31df4'::uuid AND exam_id = 'c75ee9ef-ec21-5396-b3bf-4e30260d2918'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］介词逻辑关系。
［精准定位］第二段末句指出：[12] the exciting initial finds, the site would lie ... for decades before archaeologists would return（________有这些令人振奋的初步发现，此后数十年间遗址却无人问津）。前后语义明显反差转折，［A］Despite（尽管、虽然）后接名词短语构成让步逻辑，故正确。
［错项排除］［B］Unlike（不同于）用于比较两类对象差异；［C］Besides（除……之外还）表递进补充；［D］Among（在……之中）表范围，三项均无法体现“发现令人振奋却被搁置数十年”的转折关系。$q$ WHERE id = '106c8f42-240b-5a43-9ea3-fa088ca316b3'::uuid AND exam_id = 'c75ee9ef-ec21-5396-b3bf-4e30260d2918'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］形容词语义辨析＋上下文衔接。
［精准定位］第二段末句指出在考古学家数十年后重返之前，该遗址一直处于________状态（would lie [13] for decades before archaeologists would return）。说明数十年间无人发掘扰动，［D］undisturbed（未受打扰的、原封未动的）最符合语境，故正确。
［错项排除］［A］unchallenged（未受质疑的）多形容权威或观点；［B］unknown（未知的）与前文 1967 年已被发现并测绘矛盾；［C］unorganized（无组织的）不用于修饰沉睡海底的古遗址。$q$ WHERE id = '707321e1-0044-5949-a668-8bd1b3edea3d'::uuid AND exam_id = 'c75ee9ef-ec21-5396-b3bf-4e30260d2918'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］动词语义辨析＋时间线索。
［精准定位］第二段交代 1968 年初步测绘后遗址沉寂数十年；第三段首句指出 2009 年两位考古学家与希腊文化部合作________了帕夫洛彼特里的发掘工作（[14] the excavation）。中断后重新开始，［C］resumed（恢复、重启）准确呼应上下文时间脉络，故正确。
［错项排除］［A］suspended（暂停、中止）与 2009 至 2013 年持续发掘的事实相反；［B］transferred（转移、调动）不与发掘活动搭配；［D］canceled（取消）同样与下文“成功令水下古城重见天日”完全相悖。$q$ WHERE id = 'c38629d4-1ca9-570e-a047-481beef7fc8f'::uuid AND exam_id = 'c75ee9ef-ec21-5396-b3bf-4e30260d2918'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］名词语义辨析＋并列搭配。
［精准定位］第三段第二句指出：自 20 世纪 60 年代以来，水下考古________与工具取得了巨大进步（underwater archaeology [15] and tools had made huge advances）。下文随即列举机器人、声呐测绘与先进图形学，与 tools 并列且能体现科技进步的名词是［D］techniques（技术、技法），故正确。
［错项排除］［A］policies（政策）、［B］theories（理论）与［C］documents（文献、文件）均无法对应后文列举的具体工程设备与勘测方法（robotics, sonar mapping, graphics）。$q$ WHERE id = 'c4bfcfdd-fa28-57e3-a79a-a51b0b8c116c'::uuid AND exam_id = 'c75ee9ef-ec21-5396-b3bf-4e30260d2918'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］动词语义辨析＋动宾搭配。
［精准定位］第三段第三句指出：考古团队________了机器人技术、声呐测绘和最先进的图像技术来勘测遗址（The team [16] robotics, sonar mapping, and state-of-the-art graphics to survey the site）。此处［C］employed 取“使用、运用、采用”之意，符合科研用语习惯，故正确。
［错项排除］［A］ordered（订购、命令）仅指购买或下令，不如 employed 能直接衔接 to survey the site 体现“实际运用于勘测”；［B］provided（提供）主语与宾语关系不当；［D］adjusted（调整）强调微调已有设备，未体现“启用新技术”。$q$ WHERE id = '0775a5a2-7a56-5f94-abd9-8a27712d9ef4'::uuid AND exam_id = 'c75ee9ef-ec21-5396-b3bf-4e30260d2918'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］固定短语搭配。
［精准定位］第三段第四句指出：从 2009 年到 2013 年，他们成功使这座水下古城________（were able to bring the underwater town to [17]）。固定搭配 bring ... to light 意为“使……显露、公之于众、重见天日”，生动契合沉睡千年的水下古城被成功发掘还原，故［B］light 正确。
［错项排除］［A］effect（bring ... into effect 而非 to effect，表使生效）、［C］reality（bring ... to reality 表把梦想变为现实，古城本就真实存在）与［D］mind（bring ... to mind 意为“使想起”，不合考古发掘语境）均错误。$q$ WHERE id = '9bab5736-9fcc-5f79-a513-2b07c5264f36'::uuid AND exam_id = 'c75ee9ef-ec21-5396-b3bf-4e30260d2918'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］动词语义辨析＋空间逻辑。
［精准定位］第三段第五句描述古城布局：“Pavlopetri's three main roads [18] some 50 rectangular buildings”（三条主干道________了约 50 座矩形建筑）。道路在城市格局中所起的职能是把各个建筑“连接、串联”起来，故［B］connected 正确。
［错项排除］［A］crossed（穿过、横穿）指道路穿过建筑内部，违背建筑布局常理；［C］blocked（阻挡、堵塞）与主干道通行功能相反；［D］altered（改变）无法描述道路与建筑之间的静态空间联系。$q$ WHERE id = '56e7f70c-2be4-5493-b6b8-6b6e6d4f8918'::uuid AND exam_id = 'c75ee9ef-ec21-5396-b3bf-4e30260d2918'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］现在分词语义辨析＋推理衔接。
［精准定位］第三段末句指出发掘出土了大量米诺斯风格的织布机铅坠，“[19] Pavlopetri was a thriving trade center ...”（________帕夫洛彼特里曾是一个繁荣的贸易中心）。出土文物作为实物证据“表明、暗示”历史结论，故［B］suggesting 正确。
［错项排除］［A］expecting（期望、预料）与［C］predicting（预测）均指向未来或主观心理，不能以出土文物作逻辑主语推论过去；［D］recalling（回忆、唤起）主语通常为人。$q$ WHERE id = '0690ab58-0d7a-5d9d-ba24-26d6cf1c5726'::uuid AND exam_id = 'c75ee9ef-ec21-5396-b3bf-4e30260d2918'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］形容词语义辨析＋并列情感。
［精准定位］第三段末句指出这里曾是“a thriving trade center with a [20] textile industry”（一个繁荣的贸易中心，拥有________的纺织业）。空格词与 thriving（繁荣的、兴旺的）语义方向一致，［A］robust（强劲的、蓬勃发展的）完美呼应大量出土织布机铅坠所证实的发达纺织业，故正确。
［错项排除］［B］diverse（多样的）原文未提及多种纺织品类；［C］marginal（边缘的、微不足道的）与“大量（a large number of）”铅坠及 thriving 相悖；［D］dependent（依赖的）表意残缺且与经济繁荣基调不符。$q$ WHERE id = '7f60491a-0c2b-537e-a112-9d12dc7ff58e'::uuid AND exam_id = 'c75ee9ef-ec21-5396-b3bf-4e30260d2918'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］事实细节题。
［精准定位］首段点明核心结论：“Shakespeare does benefit children's literacy and emotional development. But only if you act him out.”（莎士比亚确实有益于孩子的读写能力和情感发展，但前提是你得把他演出来。）第二段进一步指出该研究采用的是 “rehearsal room”（排练室）教学法，第四段说明实验组学生“put themselves in the shoes of a literary character and express that character's emotion”。可见该教学法要求学生亲自扮演莎剧角色，故［C］play the roles in Shakespeare 正确。
［错项排除］［A］rewrite the lines from Shakespeare 无中生有，学生写的是漂流瓶信而非重写台词；［B］watch RSC actors' performances 偷换动作，是学生自己排练演绎而非被动观看演员表演；［D］study drama under RSC artists 与第三段由学校推行 30 分钟戏剧活动不符，文中未提由 RSC 艺术家亲自授课。$q$ WHERE id = '2f2db8a6-1ce3-542f-9bf8-350b39b25342'::uuid AND exam_id = 'c75ee9ef-ec21-5396-b3bf-4e30260d2918'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］研究目的细节题。
［精准定位］第三段明确交代随机对照试验的设计与目的：“The randomised control trial involved hundreds of year 5 pupils ... to evaluate the impact of 'RSC pedagogy'. They were split into target and control groups ...”（试验将学生分为目标组和对照组，旨在评估 RSC 教学法的影响。）因此分组是为了检验教学方法的改变能否提升学习成效，故［A］the change in instruction enhances learning outcomes 正确。
［错项排除］［B］expanding vocabulary helps develop reading fluency 因果倒置且偏离，扩大词汇量是研究发现的结果之一而非分组测试目的；［C］emotion affects understanding of sophisticated works 偏离研究核心；［D］the classroom activity stimulates interest in the arts 将评估语言与情感素养偷换为激发艺术兴趣。$q$ WHERE id = '60650065-888e-53d5-b54c-d1efd27623e3'::uuid AND exam_id = 'c75ee9ef-ec21-5396-b3bf-4e30260d2918'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］对比推断题。
［精准定位］第五段将对照组与目标组作直接对比：“while control pupils relied on 'desert island clichés', target group pupils wrote 'richer descriptions, giving a broader picture of the sky, the sea and the atmospheric conditions'.”（对照组学生依赖“荒岛陈词滥调”，而目标组学生写出了更丰富、视野更开阔的描写。）由此反推，依赖陈词滥调反映出对照组在描写表达方面比较薄弱，故［A］weakness in description 正确。
［错项排除］［B］omission of small details 偏离原文对丰富描写与陈词滥调的对比；［C］casual style of writing 偷换概念，陈词滥调不等同于随性文风；［D］preference for big words 与第四段“目标组才使用更罕见复杂的词（more sophisticated or rarer）”恰恰相反。$q$ WHERE id = 'c9852aeb-c36b-5dd6-84f7-3ee212f8d545'::uuid AND exam_id = 'c75ee9ef-ec21-5396-b3bf-4e30260d2918'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］人物观点细节题。
［精准定位］第六段引用 O'Hanlon 对情感素养（emotional literacy）提升原因的分析：“The emotional understanding was very evident and it is probably related to the rehearsal room process ... part of what you do in drama is put yourself in different shoes.”（这可能与排练室过程有关，戏剧活动的一部分就是设身处地站在他人立场。）结合第四段“put themselves in the shoes of a literary character”，可知认同文学角色能提升情感素养，故［B］Identifying with literary characters 正确。
［错项排除］［A］Writing in an imaginative manner 未触及“情感理解与换位代入”的核心原因；［C］Drawing inspiration from nature 错把第五段目标组描写天空、大海的细节当作情感素养来源；［D］Concentrating on real-life situations 与戏剧代入文学虚构角色恰恰相反。$q$ WHERE id = '6f297780-b448-57c2-9ab5-aaf08859ae6a'::uuid AND exam_id = 'c75ee9ef-ec21-5396-b3bf-4e30260d2918'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］段落推理判断题。
［精准定位］末段探讨该成果能否在其他剧作家作品上复现：“O'Hanlon said more research would be needed but suggested that Shakespeare's use of 20,000 words, compared with the everyday 2,000 words, gave a 'massive expansion of language into children's lives', which was combined with children 'using their whole bodies to bring words to life'.”（莎剧 20,000 的词汇量相较日常 2,000 词极大拓展了孩子的语言空间。）这暗示该新教学法配以莎士比亚作品可能效果最佳，故［A］the new teaching method may work best with Shakespeare 正确。
［错项排除］［B］the language of Shakespeare may be formidable for pupils 与第四、六段学生“more comfortable writing in role”的正面效果相悖；［C］other old dramatists may be included in primary education 过度推断，O'Hanlon 仅表示尚需更多研究；［D］pupils may be reluctant to work on other old dramatists 无中生有。$q$ WHERE id = 'f91040e8-b8e6-55ce-bbca-342bbe9141af'::uuid AND exam_id = 'c75ee9ef-ec21-5396-b3bf-4e30260d2918'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］事实细节题。
［精准定位］首段开篇明义：“I was shocked to learn recently that some scientists want to scale back their research in an effort to decrease carbon emissions.”（最近我震惊地得知，一些科学家为了减少碳排放竟想缩减自己的研究规模。）“scale back their research”直接对应 reduce their research，故［B］intention to reduce their research 正确。
［错项排除］［A］unwillingness to cut carbon emissions 与原文“in an effort to decrease carbon emissions”完全相反；［C］suspicions about sustainable energy 曲解，这些科学家反而呼吁能源使用更可持续（make our energy use far more sustainable）；［D］waste of electricity in their projects 偷换重点，第二段谈到数据中心耗电约占全球 1%，但作者震惊的是科学家打算缩减研究。$q$ WHERE id = 'f4ac79fd-81e4-55ad-acee-f97fa8d6cedd'::uuid AND exam_id = 'c75ee9ef-ec21-5396-b3bf-4e30260d2918'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］作者观点态度题。
［精准定位］第三段作者正面回应科研耗能问题：“However, this is a price we must pay for understanding the world ... The carbon emissions from technological research are well spent: ultimately this research will safeguard the future of our planet.”（技术研究产生的碳排放花得非常值：最终这些研究将守护地球的未来。）可见从长远看这些排放是合理正当的，故［D］are justifiable in the long run 正确。
［错项排除］［A］have caused grave consequences 与作者肯定“well spent”的立场相悖；［B］have aroused groundless worries 过于绝对，作者承认“It is unarguable that ... demand significant amounts of energy”；［C］are hard to handle at present 偏离作者聚焦其长期价值的核心判断。$q$ WHERE id = '53e53fcc-b4af-54e7-82f7-7074361a9ef9'::uuid AND exam_id = 'c75ee9ef-ec21-5396-b3bf-4e30260d2918'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］例证目的题。
［精准定位］第五段首句先提出论点：“Recognising the hope that science and engineering can bring was the impetus behind the creation of the Millennium Technology Prize”（认识到科学与工程能带来的希望是设立千禧科技奖的动力），随后举往届得主 Martin Green 教授发明 PERC 太阳能电池技术，使世界切实有机会大幅降低碳排放。该例子旨在证明科学探索带来的丰厚回报，故［C］the rewards of scientific endeavours 正确。
［错项排除］［A］the achievements of great scientists 仅停留于人物事迹表面，忽视了服务全文论证科研价值的论点；［B］the urgency of addressing climate change 偏离第五段论证“科技带来希望与解方”的重点；［D］the value of fostering human ingenuity 虽沾边“celebration of human ingenuity”，但核心论据落在减少全球碳排放这一科研回报上。$q$ WHERE id = '4aeda1ce-84be-5191-9715-e87ab18e0c6c'::uuid AND exam_id = 'c75ee9ef-ec21-5396-b3bf-4e30260d2918'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］细节理解题。
［精准定位］倒数第二段介绍欧洲最大超级计算机芬兰 LUMI：“which is astonishingly carbon-negative. Established in an old paper mill, it is powered by a nearby river and its remote heat warms the people who live in the surrounding town of Kajaani.”（令人惊叹地实现负碳排放，由附近河流发电驱动，余热还为周边小镇居民供暖。）末段随即呼吁“deliver more LUMIs”以实现净零目标。可见 LUMI 是可持续发展的典范标杆，故［A］is a model of sustainability efforts 正确。
［错项排除］［B］is a triumph against energy shortage 无中生有，文中未提及当地遭遇能源短缺；［C］owes much to global net-zero initiatives 因果倒置，末段说的是实现净零目标需要更多 LUMI 这样的设施；［D］aims to explore the power of intelligence 误读“power our intelligence”的修辞表达。$q$ WHERE id = '10162cd6-2118-5c6c-a967-5f88a5601447'::uuid AND exam_id = 'c75ee9ef-ec21-5396-b3bf-4e30260d2918'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］主旨观点推断题。
［精准定位］第二段承认实验室、火箭、卫星及数据中心等科研工具确实耗能巨大，第三段立即指出：“However, this is a price we must pay for understanding the world. How can we inform decision makers about the best ways to bring down carbon emissions if we can't track ...?”（然而这是我们了解世界必须付出的代价。）因此作者认为高能耗的科学研究在解决气候等重大挑战中不可避免，故［C］Energy-intensive research work is inevitable 正确。
［错项排除］［A］Emission-free modelling demands extra funding 无中生有，文中未谈论额外资金需求；［B］The need for supercomputers is difficult to meet 偏离末两段介绍芬兰成功打造负碳超算的积极例证；［D］The goals of researchers ought to be realistic 与作者反对缩减科研规模、倡导积极探索的基调不符。$q$ WHERE id = '9e68331c-f8ed-5079-bd2f-d1276dcca92e'::uuid AND exam_id = 'c75ee9ef-ec21-5396-b3bf-4e30260d2918'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］事实细节题。
［精准定位］第一段指出传统好莱坞旗下正规流媒体（Disney+, Peacock, Paramount+）每年亏损数十亿美元，“But the age of streaming has been a boon for some unintended winners: pirates that use software to rip a film or television show in seconds from legitimate online video platforms and host the titles on their own, illegitimate services, which rake in about $2 billion annually”。可见正规流媒体正面临盗版带来的严峻现实威胁，故［D］are confronted with a real threat 正确。
［错项排除］［A］have drawn lessons from Hollywood 偷换概念，它们本身就是传统好莱坞（old Hollywood）推出的流媒体；［B］have surpassed cable in revenue 与原文“sparking concerns ... that the services will never be as profitable as cable once was”恰恰相反；［C］are unpopular with advertisers 张冠李戴，文中从 ads 牟利约 20 亿美元的是非法盗版网站。$q$ WHERE id = '4230e9c0-c202-548f-863e-f8f68ff733d9'::uuid AND exam_id = 'c75ee9ef-ec21-5396-b3bf-4e30260d2918'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］细节理解题。
［精准定位］第三段首句明确写道：“Initially the rise of legitimate online businesses such as Netflix actually helped curb digital piracy, which had largely been based on file uploads.”（起初，奈飞等正规在线平台的兴起实际上帮助遏制了此前主要基于文件上传的数字盗版。）故［A］played a part in the fight against illegal file-sharing 正确。
［错项排除］［B］reaped benefits from the war with digital pirates 与原文正规平台遭受惨重经济损失相悖；［C］promised to become big job creators in the US 曲解第三段关于盗版导致美国损失 25 万就业岗位的数据；［D］used to collaborate with file-uploading platforms 与 Netflix 遏制了文件上传盗版刚好相反。$q$ WHERE id = '2f6ce8ec-2cfd-53b0-b71d-68c73ca1c56a'::uuid AND exam_id = 'c75ee9ef-ec21-5396-b3bf-4e30260d2918'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］段落推理判断题。
［精准定位］第四段交代 MPA 首席执行官 Charlie Rivkin 的上任背景：“Rivkin joined the MPA in 2017 after the organization failed five years earlier to build consensus between Hollywood and Silicon Valley to win passage of legislation in Congress aimed at stopping online piracy.”（五年前该组织试图在好莱坞与硅谷之间建立共识以推动反盗版立法，却以失败告终。）由此可推知硅谷当年未与 MPA 配合达成反盗版立法共识，故［A］was denied cooperation by Silicon Valley 正确。
［错项排除］［B］led a national protest against online piracy 无中生有，文中未提抗议游行；［C］was urged to form an enforcement task force 曲解，是 MPA 自行组建执法特别工作组 ACE；［D］failed to win support from local authorities 与原文“help local authorities arrest streaming pirates”相反。$q$ WHERE id = 'acf26907-d0d1-5bc5-908e-90032fe07103'::uuid AND exam_id = 'c75ee9ef-ec21-5396-b3bf-4e30260d2918'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］观点引述题。
［精准定位］末段末句引用研究分析师 Sarah Hawley 的判断：“'While there is some optimism that emerging countermeasures and best practices may see piracy begin to plateau by 2027, there is no consensus on when it will actually diminish,' says Parks Associates research analyst Sarah Hawley.”（虽然有观点乐观认为到 2027 年盗版可能趋于平缓，但对于何时真正减少尚无共识。）可见数字盗版在近期不太可能消退减少，故［C］is unlikely to diminish in the near future 正确。
［错项排除］［A］cannot be checked in spite of new legislation 过于绝对，第五段明确说明 2020 年联邦法律与 ACE 执法已使北美非法网站从 1,400 多家降至 126 家；［B］will possibly overwhelm legitimate streamers 过度夸大，末段预测的是盗版趋于平台期而非压垮正规平台；［D］has been underestimated by some analysts 在 Hawley 的发言中并无依据。$q$ WHERE id = '455e50c7-c86e-53a7-9288-d7071cdaf163'::uuid AND exam_id = 'c75ee9ef-ec21-5396-b3bf-4e30260d2918'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］主旨归纳题。
［精准定位］全文反复以触目惊心的经济数据强化盗版流媒体的危害：第一段指出正规平台年亏数十亿而盗版年捞 20 亿美元；第二段指出盗版利润率接近 90%；第三段引用报告指出盗版令美国经济年损约 300 亿美元和 25 万个就业岗位、全球年损约 710 亿美元；末段预测正规美国流媒体累计损失将达 1,130 亿美元。可见文章重点强调非法流媒体造成的巨大经济损害，故［D］The economic harm from illegal streaming 正确。
［错项排除］［A］The need to coordinate anti-piracy action 仅为第四段提及的背景之一，非全文核心；［B］The criminal nature of copyright violation 仅在第四、五段部分出现，以偏概全；［C］The prospect of eliminating online piracy 与末段“no consensus on when it will actually diminish”不符。$q$ WHERE id = 'bd9ddf2a-45f1-55dc-bd2a-af1d8196c480'::uuid AND exam_id = 'c75ee9ef-ec21-5396-b3bf-4e30260d2918'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］写作意图题。
［精准定位］首段列举古董店里历经数十年乃至数百年仍留存的老照片、信件、世博会手册等实体文物，强调它们因“tangible（有形）”而存世；紧接着第二段首句便抛出核心问题：“Have you pondered the life cycle of intangible formats, digital information, given that those who produce these artifacts seldom make provision for their long-term preservation?”（考虑到数字信息的创作者鲜少为其长期保存做准备，你是否思考过这些无形格式的生命周期？）可见开篇提及往昔实体文物是为了引出信息保存问题，故［C］bring up the issue of preservation 正确。
［错项排除］［A］introduce the coming of antiques 曲解意图，古董店只是引出对比的日常场景；［B］contrast them with everyday items 偷换对比对象，文章对比的是“有形实体文物”与“无形数字信息”而非与日常用品；［D］comment on their historical value 偏离全文关注“长期保存挑战”的主旨。$q$ WHERE id = '15a7a4dd-a4e4-56c7-9493-e4618c7f5f6a'::uuid AND exam_id = 'c75ee9ef-ec21-5396-b3bf-4e30260d2918'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］对比细节题。
［精准定位］第二段说明实体模拟材料的特点：“The thing itself is the medium that delivers the information. At the time of creation, no attempts were made at intentional preservation, yet analog materials have a chance of surviving”（物件本身就是传递信息的媒介，即便创作时未刻意保存也能留存）；而第四段指出数字对象即便载体留存，一旦格式过时就无法读取其中信息。可见相较于数字对象，实体文物以更直接的方式传递信息，故［B］convey information in a more direct way 正确。
［错项排除］［A］are less subject to their creators' neglect 偷换含义，两者都会遭遇创作者忽视（often despite their original creators' neglect），差异在于实体即使被忽视也有机会存活；［C］require more intentional preservation 与第三段末句“Digital information requires a great deal more care than analog”恰恰相反；［D］are less likely to suffer serious damage 无中生有，文中未比较物理损坏概率。$q$ WHERE id = '41ae8762-0381-5350-9571-f0f0e9f419a8'::uuid AND exam_id = 'c75ee9ef-ec21-5396-b3bf-4e30260d2918'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］因果细节题。
［精准定位］第三段首句开门见山：“Librarians' selfless devotion can act against us when users point to universality of access by holding up a cellphone and saying, 'it's all in here' as evidence that libraries are less vital for researchers today.”（当用户举起手机说“都在这里面”并以此证明图书馆如今对研究者不那么重要时，图书馆员的无私奉献反而可能适得其反。）这说明图书馆员的数字化工作反而导致图书馆的价值被低估，故［B］undervaluation of libraries 正确。
［错项排除］［A］oversupply of materials 混淆段落，第二段末提到“needle-and-haystack problems”但非第三段所指“适得其反”；［C］researchers' underperformance 无中生有；［D］users' overreliance on technology 偏离原文强调读者误判图书馆“less vital（没那么重要）”的重点。$q$ WHERE id = 'b67a50fc-6aa7-5379-a6c0-4272111324d5'::uuid AND exam_id = 'c75ee9ef-ec21-5396-b3bf-4e30260d2918'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］例证理解题。
［精准定位］第四段先阐述论点：“Even when a digital object is preserved, it may only be the carrier that's saved, not the information itself. As technology advances and a format becomes obsolete, the object is useless.”（随着技术进步与格式过时，即便保存了载体，其中的信息也会失效。）紧接着举 ZIP 软盘为例发问“how do I get the files off this?”。可见该例旨在说明格式过时可能导致信息丢失，故［C］the possibility of losing information in obsolete formats 正确。
［错项排除］［A］the difficulty of retrieving files through unusual means 曲解，难点在于设备/格式过时而非“非常规手段”；［B］the infeasibility of constantly migrating digital assets 与末段呼吁“constant migration”相反；［D］the inconvenience of storing information on analog devices 张冠李戴，ZIP 软盘属于数字存储媒介而非模拟设备。$q$ WHERE id = 'e785baab-e721-5f96-891f-6a8e9f76eeb1'::uuid AND exam_id = 'c75ee9ef-ec21-5396-b3bf-4e30260d2918'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］全文主旨题。
［精准定位］文章首段借有形实体文物引出数字信息长期保存问题；第二至四段逐层揭示数字信息在维护责任、格式迭代与读取失效上的严峻挑战（“a nightmare about the foreseeable future ... a historical record that abruptly stops when digital replaces analog”）；末段指出目前尚无全面保存方案（I'd be lying if I said a comprehensive preservation solution currently exists），尽管图书馆员竭尽所能，未来研究者在数字领域仍将面临挑战。故［D］Keeping digital historical records is a challenge 最精准概括全文。
［错项排除］［A］Hard work should be done to preserve artifacts 范围过于宽泛，遗漏核心限定“digital”；［B］Contributions of librarians should be recognized 仅呼应第三、五段部分信息，以偏概全；［C］Accessing databases is essential to researchers 偏离文章聚焦“数字历史记录保存难题”的主线。$q$ WHERE id = 'fe408cab-f10f-56e3-a277-459decbfe7ec'::uuid AND exam_id = 'c75ee9ef-ec21-5396-b3bf-4e30260d2918'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］段落排序题（首段确认，［D］→［G］→［C］）。
［定位/思路］已知固定段落为第三段［C］、第五段［H］、第七段［A］，故前两段为［41］→［42］。［D］段以明确的时间状语“Five years ago, at summer's end, Andrew Fusek Peters was diagnosed with bowel cancer.”开篇引入人物全名 Andrew Fusek Peters 及他确诊肠癌、在花园注视蝴蝶获得心灵慰藉的动人缘起，作为故事起点最自然完整，故［D］排首位。
［干扰项排除］［G］段只出现姓氏 Peters 且承接“从癌症手术中康复”，必须紧跟［D］段之后；［B］［E］［F］均在［C］段介绍英国蝴蝶背景之后展开摄影细节或总结感悟，不适合置于篇首。$q$ WHERE id = 'c7fa365b-7e78-5ec2-a970-5b0711903ce3'::uuid AND exam_id = 'c75ee9ef-ec21-5396-b3bf-4e30260d2918'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］段落排序题（衔接［D］与固定段［C］，［D］→［G］→［C］）。
［定位/思路］［D］段讲述 Peters 等待肠癌手术时在花园看蝴蝶，认为它们是脆弱生命、希望与抗争的象征。［G］段首句“Peters watched the butterflies and idly wondered if he could capture them in flight. It swiftly became an obsession as he recovered from a successful operation to remove the cancer.”完美衔接［D］段的病情与花园观蝶，并交代他走遍英国拍摄全部 58 种本土蝴蝶结集成书，自然过渡到固定第三段［C］介绍英国本土蝴蝶种类及衰减现状，故［G］正确。
［干扰项排除］［B］段聚焦招牌“起飞”抓拍技术，应在［C］段背景交代之后再引出拍摄技艺；［E］段首句 That makes it sound easy 必须承接［H］段的相机黑科技原理。$q$ WHERE id = 'e085d0d5-500a-5803-a02c-343f4f7e82e2'::uuid AND exam_id = 'c75ee9ef-ec21-5396-b3bf-4e30260d2918'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］段落排序题（衔接固定段［C］与［H］，［C］→［B］→［H］）。
［定位/思路］固定第三段［C］交代英国蝴蝶生态背景，固定第五段［H］直接细讲“half-presses the shutter, the camera saves the 70 previous frames”的预拍操作。［B］段作为承上启下段，先引出“Peters' signature shot is a butterfly 'take-off' ... How does he capture it? Technology helps.”并对比普通单反每秒 20 帧与他使用的高速 OM System 每秒 120 帧，为［H］段具体解释高速预拍与 Photoshop 叠图原理铺平道路，故［B］正确。
［干扰项排除］［E］段首句“That makes it sound easy, and artificial”明显回指［H］段“半按快门时间旅行＋Photoshop 叠图”，只能放在［H］之后；［F］段为全文收束。$q$ WHERE id = '63a2f063-002d-526b-b5e4-eb0c96c3ad43'::uuid AND exam_id = 'c75ee9ef-ec21-5396-b3bf-4e30260d2918'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］段落排序题（衔接固定段［H］与［A］，［H］→［E］→［A］）。
［定位/思路］固定第五段［H］描述了半按快门保存前 70 帧并在 Photoshop 中叠加 10 至 15 帧的技术流程，听上去仿佛轻而易举且带有人为合成感。［E］段首句“That makes it sound easy, and artificial, but Peters insists it is still a massive challenge.”（这听起来很简单、很人工，但彼得斯坚持认为这依然是个巨大挑战）精准回指［H］段技术流程，再转折讲述景深极浅、蝴蝶飞行不直的实拍困难，自然顺接到固定第七段［A］“These take-off shots are even more challenging because ...”（用广角近距离抓拍更是难上加难），故［E］正确。
［干扰项排除］［F］段以 So what's the appeal ... 总结全篇，属于终段，不能插在技术难度讨论的［H］与［A］之间。$q$ WHERE id = 'f11c8e1b-3d09-5ca4-abf2-702aad739732'::uuid AND exam_id = 'c75ee9ef-ec21-5396-b3bf-4e30260d2918'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］段落排序题（尾段收束，［A］→［F］）。
［定位/思路］前一段固定为第七段［A］，介绍 Peters 拒绝把蝴蝶放进冰箱降速，宁可顶着困难在距离不到 2 厘米处用广角抓拍野生蝴蝶的极致追求。至此仅剩［F］段，其首句“So what's the appeal of a long, sweaty day in pursuit of an elusive, fast-moving wild animal?”（那么整日挥汗如雨追逐难以捉摸、飞速移动的野生动物究竟有何魅力？）总结全文并引出他“spirit bank / happy feeling”的内心升华，圆满收尾，故［F］正确。
［干扰项排除］其余［D］［G］［B］［E］均已各自严丝合缝填入 41–44 空，［F］在逻辑衔接与主旨升华上为尾段唯一正解。$q$ WHERE id = 'e6071818-bc20-5007-a7e3-b4caef6ff55a'::uuid AND exam_id = 'c75ee9ef-ec21-5396-b3bf-4e30260d2918'::uuid;
COMMIT;
