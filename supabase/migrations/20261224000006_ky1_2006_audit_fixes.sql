-- Round 6: Kaoyan English I (ky1) 2006 Audit Fixes
-- Exam ID: c6e9dbac-6148-532e-90d2-2a8d3682a6ac
-- Fixes: Strip 20 Cloze headers & 3 trailing lists; complete 10 truncated reading explanations; upgrade Q41 & clean Part B Q41-Q45 OCR; unify full-width ［］
-- Preserves all existing UUIDs, duration_minutes (120m), legacy assertions, and ky2 data.
BEGIN;

UPDATE public.questions SET explanation = $e1$［考点提炼］上下文逻辑关系。正确率：37%
［解题思路］首句提到，无家可归者数量越来越多；空格所在的主句指出，无家可归问题已经达到如此规模……。显然后句中 reached such proportions 是对 a growing percentage 的正向肯定及强调，是对其进一步深化说明，［A］Indeed 既能“肯定前文陈述”，还有“强调前文陈述”的功能，因此为正确答案。
［错项排除］［B］Likewise 常用于“比较两种方法、状态、情况等，说明它们的相似性”，而①②两句内容均为“无家可归者人数失控”，最先排除；［C］Therefore 利用②句结果状语从句设置干扰，但句间逻辑词是对①句与②句主句内容逻辑的体现，文中“比例如此之大”与“人数比例日益增长”实属同类情况，而非因果逻辑；［D］Furthermore 似乎也含“递进”逻辑，但该词往往用于“针对前一论据（观点），补充其他论据（观点）”的情况，而两句并非“并列的论据或观点”。$e1$ WHERE id = 'f2fc7818-7390-595a-b8c3-8a66a6162571' AND exam_id = 'c6e9dbac-6148-532e-90d2-2a8d3682a6ac';
UPDATE public.questions SET explanation = $e2$［考点提炼］上下文语义+动词用法。正确率：24%
［解题思路］首句指出事实：无家可归者数量越来越多；空格②句强调无家可归问题的严峻程度：已达到如此规模，以至于地方政府已经不能……。can't possibly（副词 possibly 用于强调某事完全不可能发生）表明空格处动词应表示“政府已经不可能做到某事了”，而政府应有的形象为“主动应对社会问题”，可推知此处应该是“问题严重到地方政府已经处理不了了”；此外，从语法角度来看，空格后为句号，因此空格词必须为不及物动词，选项中只有［B］cope 既符合“处理（问题）”的语义，同时满足“不及物”这一语法要求，因此［B］正确。
［错项排除］［A］stand 利用其“忍受、经受住”这两层含义干扰，但政府不应是被动地“容忍或抵挡”某社会问题；其次，取这两项含义时 stand 为及物动词，其后必须接宾语。［C］approve 作“赞许；赞成”讲时，需使用 approve of 结构，引出赞许的具体对象，且不符合语义。［D］retain 一为“维持住现有情况”，而首句 a growing percentage 表明情势日趋恶化，不存在“维持住”一说；二为“记住”，具体数字并非文章重点；另外 retain 无不及物动词用法。$e2$ WHERE id = 'b1ea9029-e30f-51f7-97e7-3740ec1f07f1' AND exam_id = 'c6e9dbac-6148-532e-90d2-2a8d3682a6ac';
UPDATE public.questions SET explanation = $e3$［考点提炼］上下文语义+介词用法。正确率：21%
［解题思路］空格句指出，为了帮助无家可归者自立，联邦政府必须支持就业培训项目等。To help... independence 为目的状语，而联邦政府措施的目的只能是帮助无家可归的人“从不自立变得自立”。［D］toward 可以传达“产生、达成某种结果”这一目标趋向，即“走向自立”，符合文意。
［错项排除］［A］in 与 help 搭配表示“在某方面帮助某人”时，in 之后通常不直接加名词，而是 help in doing sth；［B］for 与 help 一起出现时通常用于口语 help sb for (doing) sth，且帮忙者须对宾语直接发出动作，而政府不能对“独立性”施以动作；［C］with 构成固定搭配 help sb with sth，但其后内容必须是“有待参与操作或帮忙改进的具体方面”（如 help us with implementation），而文中 independence 是一种期许达成的状态。$e3$ WHERE id = '17d1f168-edca-5dfd-8125-b31010abe68d' AND exam_id = 'c6e9dbac-6148-532e-90d2-2a8d3682a6ac';
UPDATE public.questions SET explanation = $e4$［考点提炼］动宾搭配。正确率：57%
［解题思路］作者在③句对联邦政府展开敦促（must...）。三项措施为并列的动宾结构（and），因此 the minimum wage（最低工资）应该和 support job training programs（支持就业培训项目）、fund more low-cost housing（资助建设更多廉价住房）一样，是对无家可归者有利的积极性政策，只有“提高最低工资（标准）”符合这一逻辑，［A］raise 正确。
［错项排除］［B］add 利用“增加”干扰，但用法为 add X to Y（X 为增加的内容，Y 为被增加的对象），此处“最低工资”是被增加的对象，搭配不当；［C］take 与 the minimum wage 连用表示“拿最低工资”，主语为联邦政府，语义混乱；［D］keep 强调“保持情况不变”，对无家可归者并无实质性帮助。$e4$ WHERE id = 'c439b036-0cf7-5439-acea-5062fbb9bc9b' AND exam_id = 'c6e9dbac-6148-532e-90d2-2a8d3682a6ac';
UPDATE public.questions SET explanation = $e5$［考点提炼］上下文逻辑语义。正确率：45%
［解题思路］根据下文②句 600,000 to 3 million 及③句 the figure may vary 可判断，①句含义应为“人们对于无家可归者的具体数字没有统一定论（此处 agree 指‘对……取得一致意见’）”；［D］Not 常与不定代词 all/both/everyone/everything 等连用，表示部分否定，符合文意。
［错项排除］［A］Generally（普遍地）和［B］Almost（几乎）均表达肯定含义，与句群整体导向不符；［C］Hardly 强调“几乎没有（almost not）”，常与 any 和 anyone 搭配，而不与 everyone 搭配。$e5$ WHERE id = 'b3ed77f3-eaf0-5eed-be9a-2ad8c5ba4602' AND exam_id = 'c6e9dbac-6148-532e-90d2-2a8d3682a6ac';
UPDATE public.questions SET explanation = $e6$［考点提炼］动词辨析。正确率：58%
［解题思路］空格句含义为：（对无家可归者的）估算数字在 60 万到 300 万之间。空格处动词应可以接 anywhere from... to... 结构，表示“从 60 万到 300 万”的变化范围，［C］range 可以与 from... to... 连用，表示“（在一定范围内）变化，变动”，符合文意。
［错项排除］［A］cover 后接数字时指“行走一段距离”或“占一片面积”，宾语为固定数值而非数值范围；［B］change 接 from A to B 时表示“从 A 变成 B”，强调质变而非范围变动；［D］differ 表示不同，estimates differ 后面接介词短语 on the homeless population，不接范围数值。$e6$ WHERE id = 'f839c96d-1fe4-5193-be2b-d63581f77d7e' AND exam_id = 'c6e9dbac-6148-532e-90d2-2a8d3682a6ac';
UPDATE public.questions SET explanation = $e7$［考点提炼］句内逻辑关系。正确率：64%
［解题思路］空格所在分句“估计数值可能各不相同（figure may vary）”与主句“的确达成共识（do agree on）”之间语义存在转折关系，且主句中强调词 do 加强语气，可推知语义重点在后半句，因此前半句应为让步逻辑，即：虽然在一件事上意见不一，但在另一件事上达成了共识，只有［B］Although 符合要求。
［错项排除］［A］Now that 引出某事的原因，［C］Provided 引出某事发生的条件，均不符合两句间的让步转折关系；［D］Except that 常表示“除某部分外，其余部分都适用”（如 The play went well, except that a few people forgot their lines.），而此处关键词 another matter 表明主从句并非“部分与整体”的关系；其表“要不是由于”时主句常使用虚拟语气，而文中“达成共识”是客观事实。$e7$ WHERE id = '8fadbe51-5c27-5d3c-ae19-773af77125c9' AND exam_id = 'c6e9dbac-6148-532e-90d2-2a8d3682a6ac';
UPDATE public.questions SET explanation = $e8$［考点提炼］动词搭配与辨析。正确率：80%
［解题思路］空格下文④句指出，到这个十年结束之时，无家可归者的数量将达到近 1900 万，与上文②句“从 60 万到 300 万不等”相比，无家可归者的数量呈增加趋势，且符合首段“问题相当严峻”的基调，故空格处应表示“增加”的含义。句子主语为 the number，与之搭配的只能是［C］increasing，表示“无家可归者的人数正在增加”。
［错项排除］［A］inflating 表“膨胀、抬高”，一般就“价格”而言（如 the price inflates）；［B］expanding 可表示“某事物在大小、尺寸、体积、范围等方面的扩充”，但其主语一般为“事物本身”而非“数字或数量”（如 the population expands）；［D］extending 强调“长度、时间上的延长或范围上的扩展”，亦无法与 the number 搭配。$e8$ WHERE id = '36d4a8e3-2b7f-5d74-a31e-96f690c080ce' AND exam_id = 'c6e9dbac-6148-532e-90d2-2a8d3682a6ac';
UPDATE public.questions SET explanation = $e9$［考点提炼］句内语义。正确率：72%
［解题思路］由空格后 that 从句中的一般将来时 will reach... 以及表将来的时间状语 by the end of this decade 可推知，研究内容涉及的是尚未发生的事情，故研究只能是推测或预测性的，［A］predicts 符合文意。
［错项排除］［B］displays 针对的对象为“既成的情况或事实”，而文中 that 宾语从句是对未来情况的具体预测（虽可说 display a prediction，但不能直接接预测未来的宾语从句）；［C］proves 可接 that 宾语从句，表示“提出证据证明真实性”，但未来数量尚不确定，谈不上证实；［D］discovers 表示“发现以前不知道但真实存在的事物”，而非未来的内容。$e9$ WHERE id = '9a79ec2f-34cd-5d16-b804-10c2ae8bbc05' AND exam_id = 'c6e9dbac-6148-532e-90d2-2a8d3682a6ac';
UPDATE public.questions SET explanation = $e10$［考点提炼］上下文语义+动词辨析。正确率：33%
［解题思路］空格词和其后 this growing homeless population 构成动宾搭配。由于下文主要围绕“如何解决无家可归者问题（存在困难，需要一揽子计划）”展开，可推知空格处应表示“帮助，协助”，同时也契合首段第三句 To help homeless people... 所传达的全文主旨，［A］assist 符合文意。
［错项排除］［B］track 侧重“跟踪进展”，无益于解决无家可归者问题；［C］sustain 侧重“维持当前现状”，但文章开篇就指出无家可归者数量过多，维持现状无助于解决问题；［D］dismiss 意为“遣散、解雇”，为消极手段，与首段末“积极帮助无家可归者走向自立”不符。$e10$ WHERE id = '3d978d7e-a819-55ca-89ef-76a7e62578c6' AND exam_id = 'c6e9dbac-6148-532e-90d2-2a8d3682a6ac';
UPDATE public.questions SET explanation = $e11$［考点提炼］句内逻辑关系。正确率：52%
［解题思路］空格上文①句指出，找到能够帮助日益增多的无家可归者的方法变得日益困难；空格句继而指出，即使无家可归者设法找到提供三餐与住宿的地方，仍然有很多人每天大部分时间流落街头。主句中关键词 still 暗示从句和主句间为让步转折逻辑，［C］Even 构成 Even when（即使当……时），契合让步语境，［C］正确。
［错项排除］［A］Hence 表因果；［B］But 为并列连词，不能置于 when 从句前引导让步状语；［D］Only 构成 Only when，引导充分必要条件，与主句 still 矛盾。$e11$ WHERE id = '7ff49f25-bcef-522e-a6d7-9a269e4b43a6' AND exam_id = 'c6e9dbac-6148-532e-90d2-2a8d3682a6ac';
UPDATE public.questions SET explanation = $e12$［考点提炼］名词辨析。正确率：48%
［解题思路］空格后 that 引导的定语从句对空格词解释说明：为（无家可归者）提供一日三餐和夜间住宿的地方。空格词必须具备“为流浪者提供三餐和住宿”的属性，四个选项都有“住所、住处”的含义，但只有［B］shelter 特指“收容所”，即“为无家可归者提供食物和住宿的地方”。
［错项排除］［A］lodging 作可数名词时表示“支付租金的租住房间”，而无家可归者正是因为无力租房或买房才无家可归；［C］dwelling 表示“生活的寓所、住所”，［D］house 表示“居住的建筑物”，均泛指“居住的地方”，不涉及“提供三餐”的救济福利。$e12$ WHERE id = '418ea2cb-f746-5d8e-b34f-7e36d8d53c0c' AND exam_id = 'c6e9dbac-6148-532e-90d2-2a8d3682a6ac';
UPDATE public.questions SET explanation = $e13$［考点提炼］动词辨析。正确率：46%
［解题思路］句中 still 表明，大部分无家可归者在找到收容所后仍然继续先前的生活状态（即流浪的生活）。从内容上看，空格处应表示“流浪，游荡”这层含义；从语法上看，此处需要及物动词接 the street 作宾语，表达“在街上四处游荡”，［D］wandering 正确。
［错项排除］［A］searching 作及物动词时指“为寻找某人或某物而搜查某地”，有明确目的性，此处无家可归者并非在搜查街道；［B］strolling 强调“悠闲、放松地散步”，不符合无家可归者居无定所、四处漂泊的境遇；［C］crowding 仅指“将某地挤满”，无法体现漫无目的流浪的特征。
［技巧点拨］动词辨析需考虑：①上下文语义是否对应；②语法搭配是否恰当；③感情色彩是否得当。$e13$ WHERE id = 'b202dc22-35c7-5af4-8337-20e49d1b784d' AND exam_id = 'c6e9dbac-6148-532e-90d2-2a8d3682a6ac';
UPDATE public.questions SET explanation = $e14$［考点提炼］逻辑关系。正确率：47%
［解题思路］空格所在从句意为“这部分人不酗酒也不吸毒，精神正常”，主句意为“他们缺乏……日常技能”。前者强调他们“与正常人无异”，后者指出他们“和正常人不同”的困境，两句之间构成“让步—转折”逻辑，空格词位于从句且应引导让步状语从句。［C］while 位于句首或主语后作让步状语从句引导词时，常等同于 although（虽然，尽管），符合文意。
［错项排除］［A］when 虽也可表让步（如 She stopped when she ought to have continued.），但引出的内容往往使主句事实显得令人吃惊或不太可能；［B］once 表条件，“不酗酒、不吸毒”并非“缺乏日常技能”的条件；［D］whereas 用以对比两种截然对立的主体，此处主从句主语相同，不构成对立主体比较。$e14$ WHERE id = '6895081d-b73a-56f9-950b-7a1c05d0a0ed' AND exam_id = 'c6e9dbac-6148-532e-90d2-2a8d3682a6ac';
UPDATE public.questions SET explanation = $e15$［考点提炼］名词辨析+习惯搭配。正确率：54%
［解题思路］空格所在部分为⑤句主句，指出无家可归者缺乏日常技能。前文指出，他们即使找到了有三餐住宿的收容所，仍然有很多人在流浪。由此可知，无家可归者缺乏的应是人类最根本、最基本的技能，［C］survival 强调“排除危难，存活下来”，survival skills 指基本的“生存技能”，符合文意。
［错项排除］［A］life skills 干扰性较强，但外延更大，不仅包括“生存技能”，还包括“进一步追求发展的技能”；［B］existence 表示“生活方式、存在”，属抽象名词，通常不与 skills 搭配；［D］maintenance 后接 skills 指“维修技能”，不合语境。$e15$ WHERE id = 'd1184402-2c15-566b-a0fa-f6e08271b536' AND exam_id = 'c6e9dbac-6148-532e-90d2-2a8d3682a6ac';
UPDATE public.questions SET explanation = $e16$［考点提炼］固定词组。正确率：19%
［解题思路］根据上下文可知，无家可归者的各种需求目前并未得到满足，因此他们继续流浪生活的原因应该是“缺乏改善生活所必需的技能”，选项中可以与 turn 搭配表示“改善、扭转”生活含义的只有［A］turn around，表示从“不好”到“好”的转变，呼应首段“帮助流浪者走向自立”。
［错项排除］［B］turn over 表示“将物体翻转”或“翻身”，无“生活好转”的喻义；［C］turn on 表示“启动（机器），打开（电视机等）”；［D］turn up 意为“调高（音量等）”，均与无家可归者的生存技能无关。$e16$ WHERE id = 'be967e9f-7b3b-5193-bcae-58e1da765af9' AND exam_id = 'c6e9dbac-6148-532e-90d2-2a8d3682a6ac';
UPDATE public.questions SET explanation = $e17$［考点提炼］上下文语义+形容词辨析。正确率：34%
［解题思路］③至⑤句分析了无家可归问题难以解决的多方面原因，空格所在的⑥句引记者之言提出建议：只有通过……的规划以解决无家可归者的许多问题，局面才会好转。由句中 many needs of the homeless 以及前文多种成因，再结合末句 What's needed is a package deal（需要的是一揽子计划）可知，解决方案肯定是“综合多方面考虑的、全面的”，［B］comprehensive 符合文意。
［错项排除］［A］complex 强调“错综复杂、难以理解”，而方案应全面明了而非难懂；［C］complementary 强调“相互补足”，暗示现有单纯提供收容所的手段大致有效、只需小补，与文意不符；［D］compensating 侧重“补偿损失、弥补过失”，无法解决无家可归者欠缺生存技能的问题。$e17$ WHERE id = '477b81b6-39dd-5ff5-baae-5d6cc8e34103' AND exam_id = 'c6e9dbac-6148-532e-90d2-2a8d3682a6ac';
UPDATE public.questions SET explanation = $e18$［考点提炼］上下文逻辑关系。正确率：60%
［解题思路］空格上文提到，一位记者认为只有通过全面规划解决无家可归者的各种需求，这种局面才能得到改善；空格句引出另一专业人士的观点：需要一揽子计划。由此可见，两位人士谈的都是全面规划的重要性，观点一致，上下文应为顺承关系。［C］As 有“正如，如同”的语用功能，用于引出已有观点佐证前文，符合文意。
［错项排除］［A］So 虽可引出评论或问题，但一般用于口语对话；［B］Since 引出原因或时间；［D］Thus 引出结果，而文中两句为内容类似的平行观点句，故排除。$e18$ WHERE id = '2c553d86-d8cd-56b4-b0eb-a95f9c47f9d1' AND exam_id = 'c6e9dbac-6148-532e-90d2-2a8d3682a6ac';
UPDATE public.questions SET explanation = $e19$［考点提炼］固定搭配+熟词僻意。正确率：13%
［解题思路］空格句引号内的内容是该主任的话语，因此空格处应该体现“表达，说”这层含义，选项中只有［A］puts 符合要求。注：as sb puts it 是固定结构，意为“正如某人所说”。
［错项排除］［B］interprets 指对某事的含义进行“解释、阐释”，而引号内为直白建议而非深层阐释；［C］assumes 侧重假设性设想，与真实观点引用不符；［D］makes 利用 make of（给出意见、理解）干扰，但该用法需要与介词 of 搭配（如 What do you make of the idea?）。$e19$ WHERE id = 'bc5f4b3d-6aea-5847-ba55-d3489a26f335' AND exam_id = 'c6e9dbac-6148-532e-90d2-2a8d3682a6ac';
UPDATE public.questions SET explanation = $e20$［考点提炼］上下文语义+名词辨析。正确率：32%
［解题思路］As Edward Zlotkowski... puts it（正如……所说）暗示本句与上文为顺承关系，即引另一位专家观点来进一步阐释上句内容。句中 a package deal（一揽子计划）对应上句 comprehensive programs（综合、全面的规划），选项中与 of programs 搭配，能表示“各部分规划协调配合、高效运作”的只有［D］coordination。
［错项排除］［A］supervision（监督）与［C］regulation（管理、调节）均为单一的政府监管职能，与“全面综合”相矛盾；［B］manipulation 侧重“为一己之私的操控行为”，含贬义色彩，不符合政府积极解决社会问题的应有角色。$e20$ WHERE id = '40bd0547-b29e-57e5-9631-cc8c9512d013' AND exam_id = 'c6e9dbac-6148-532e-90d2-2a8d3682a6ac';
UPDATE public.questions SET explanation = $e21$［精准定位］文章首句指出，尽管（人们）无休止地谈论差异，美国社会却是an amazing machine for homogenizing people。②句进一步解释指出，美国大众文化有着“服饰和言语上大众化的一致，以及随意和不拘礼节”的特点。可见homogenizing含义和“差异（difference）”相对，而与“大众化的一致（uniformity）”同义，［C］ assimilating（同化，使同化）符合文意。
［命题解密］正确项［C］既把握了文章开篇句中despite一词提示的转折让步逻辑（“同化”与difference相对），又把握了①②句间的解说逻辑（“同化”与uniformity同向），同时紧扣全文中心“移民正迅速融入美国共同文化”。
［A］ identifying意为“确认；识别”，［B］ associating意为“使联系；结合”，［D］ monopolizing意为“垄断，独占”，均偏离“消除差异、实现一致与同化”的行文主旨。
［技巧总结］词义猜测题要求考生根据上下文推测生词的含义。解题时需紧扣上下文逻辑关系：一方面利用句内逻辑（如despite所表达的让步转折），另一方面利用句际关系（第二句对首句的补充说明）。此外，开篇句往往与全文主旨紧密相关，抓住全文主题词“移民融入美国社会”也有助于锁定［C］。$e21$ WHERE id = '0cdea91c-bdf4-508a-bd44-7e17bb086b3c' AND exam_id = 'c6e9dbac-6148-532e-90d2-2a8d3682a6ac';
UPDATE public.questions SET explanation = $e22$［精准定位］首段②句指出大众文化有着服饰和言语上大众化的一致，以及随意和不拘礼节的特点。③④⑤句指出：人们被一种由 19 世纪的百货商店掀起的消费文化同化，当时的百货商店将购物转变为一种公共和大众的行为。概括可知，19 世纪的百货商店在传播大众文化方面发挥了重要作用，［A］正确。
［命题解密］正确项［A］是对文中 ... launched a culture of consumption ... turned shopping into a public and democratic act 等内容的概括。
［干扰排除］
［B］将文中信息“百货商店与私密商店存在本质不同（Instead of intimate shops ... these were stores ...）”改为“百货商店成为了私密商店（became intimate shops）”。
［C］偷换概念：满足有见识的精英人士需求（satisfied the needs of a knowledgeable elite）的不是百货商场（department stores of the 19th century）而是私密商店（intimate shops）。
［D］颠倒因果：将“19 世纪的百货商店是消费文化出现的原因（... a culture of consumption launched by the 19th century department stores）”改为“19 世纪的百货商店出现的原因是消费文化（owed its emergence to the culture of consumption）”。
［技巧总结］本题意在考查学生区分概念、理清关系的能力。解题时需要从“启动逻辑推理，得出正确项”和“理解事实细节，识别干扰项”两个角度同时进行，并不断相互检测排除矛盾、最终确定正确项。$e22$ WHERE id = '22c97389-9f83-52ad-8cd8-91a7ee6b8e10' AND exam_id = 'c6e9dbac-6148-532e-90d2-2a8d3682a6ac';
UPDATE public.questions SET explanation = $e23$［精准定位］根据题干定位到第二段。①句指出，移民正迅速融入美国共同文化，这不大能提升共同文化，但也几乎没什么害处。可见作者认为如今的移民对美国的共同文化几乎不构成威胁。
［命题解密］正确项［C］是对第二段表明作者观点的关键句quickly fitting into this common culture, but doing it with little impact on the common culture的准确提炼，hardly a threat同义替换little impact。
［A］ are resistant to homogenization与第二段①句quickly fitting into...截然相反。［B］ exert a great influence on American culture与little impact相反，夸大了移民对美国文化的影响。［D］ constitute the majority of the population将第二段②句提及的统计数据（如今出生的移民占美国总人口的9.8%）夸大为constitute the majority of the population，属于典型的数量夸大干扰项。
［技巧总结］本题属于事实细节题中的推理引申题。解题关键在于准确理解第二段作者的态度倾向：通过fit into this common culture和little impact，作者客观指出移民既迅速同化又未对主流文化造成负面冲击，因此［C］“几乎不构成威胁”是合乎逻辑的正确推断。$e23$ WHERE id = '8fd357b6-b1d1-5a4a-966f-e614b1c00da5' AND exam_id = 'c6e9dbac-6148-532e-90d2-2a8d3682a6ac';
UPDATE public.questions SET explanation = $e24$［精准定位］第五段首先指出，全世界偏远乡村的儿童都是美国明星的粉丝，随后转折指出，然而某些美国人却担心有些移民不受同化影响（威胁美国社会）。可见，本句实则借两人实例说明：美国文化影响力惊人，无需担心移民会不受同化影响，［D］正确。
［命题解密］正确项［D］是对第五段前半句深层含义的解读，以施瓦辛格和加斯·布鲁克斯为例，旨在证明美国大众文化具有无孔不入的强大征服力和影响力。
［A］ To prove their popularity around the world停留在字面例子本身，未能把握举例的写作目的。［B］ To reveal the public's fear of immigrants将第五段后半句某些美国人的担忧（some Americans fear）与举例目的颠倒，举例是为了反驳这种担忧。［C］ To give examples of successful immigrants偷换概念，施瓦辛格虽是移民，但加斯·布鲁克斯是美国本土乡村歌手，两人并非都是移民范例。
［技巧总结］本题考查例证题（写作目的题）。做例证题的黄金法则是“跳出例子看论点”：例子本身往往是干扰项的来源（如A选项证明他们受欢迎），而举例的目的永远是为了支撑前后的论点。第五段围绕美国大众文化的全球影响力展开，以此打消人们对移民不能被同化的疑虑，因此［D］直指论点核心。$e24$ WHERE id = '794d4a90-3efb-5fd5-84f7-1c56ef1ff4ab' AND exam_id = 'c6e9dbac-6148-532e-90d2-2a8d3682a6ac';
UPDATE public.questions SET explanation = $e25$【精准定位】该题考查作者态度，需纵观全文。第一段提出主旨：美国社会是一部强大的“同化机器”。第二至四段通过“移民成功融入美国大众文化，不会带来威胁”论证主旨。第五、六段提出对立观点“一些美国人担心移民对同化免疫”并加以反驳。由此可见，移民的融入没有给美国社会带来威胁，即美国对移民的吸收同化是成功的，【B】正确。
【命题解密】正确项【B】是对全文主旨的把握，贯穿全文的an amazing machine for homogenizing people, quickly fitting into this common culture, succeeded in taking people from all over the world... 均证明同化是成功的（successful）。
【A】 rewarding表示“有回报的；值得做的”，文中并未从经济回报或利益角度评估同化过程。【C】 fruitless表示“毫无成果的”，与全文“成功同化”的主题背道而驰。【D】 harmful表示“有害的”，属于文中反驳的对立面观点。
【技巧总结】本题属于态度题与主旨题的结合。考生需把握全文情感基调，区分作者观点与他人观点：作者坚信美国文化同化机器的强大力量，对移民同化持积极肯定的态度；文中所出现的担忧（fear, resistant）均为反驳的靶子，不可将其误当成作者观点。$e25$ WHERE id = '45c21ffb-8d8a-554b-b4e7-6e1f884d470b' AND exam_id = 'c6e9dbac-6148-532e-90d2-2a8d3682a6ac';
UPDATE public.questions SET explanation = $e26$［精准定位］第二段首句明确指出：小镇居民怀疑剧院是否为他们增添了哪怕是一分钱的收入。可见，小镇居民不认为剧院（即 RSC）为小镇的财政收入做出了贡献，［A］正确。
［命题解密］正确项［A］是对第二段首句的同义改写，其中 the townsfolk 对应 the residents of Stratford；deny 对应 doubt... adds a penny；the RSC's contribution to the town's revenue 对应 the theater adds... to their revenue。［B］曲解第二段②③句“莎士比亚本人也有 RSC 演员们的某些特点”文意，将其言外之意“靠莎士比亚为生的小镇居民不应厌恶演员们的举止”改为“演员们台上台下均在模仿莎士比亚”。［C］将第一段①句所表明的“有两个敌对分支”的主体由原文的“小镇（in Stratford）”偷换为“皇家莎士比亚剧团（RSC）”。［D］与第一段③句“小镇居民在很大程度上依赖旅游者生活（largely live off the tourists）”相反。$e26$ WHERE id = 'dfd0f630-28b6-5e9e-a9fc-3b71bade0d4c' AND exam_id = 'c6e9dbac-6148-532e-90d2-2a8d3682a6ac';
UPDATE public.questions SET explanation = $e27$［精准定位］第三段中作者比较了两类旅游目的不同的小镇游客的特点：观光客只观光，不看戏，也不留宿；而看戏者既看戏又抽时间观光，还会在小镇上留宿，并将大把的钱花在酒店和餐馆中。据此可推知，看戏者比观光客在小镇上花钱要多，［B］正确。
［命题解密］正确项［B］是对第三段具体信息的概括推理。the playgoers spend more money than the sightseers 囊括段中就 playgoers 和 sightseers 在小镇花费情况暗含的对比（③④句 vs ②⑤句）。［A］将①句 separate 和②句... Castle and... Palace on the side 杂糅，篡改了②句原义“观光客经常会在参观小镇时顺路去参观城堡和宫殿”。［C］将⑤句 The sightseers can take in everything（“观光客会匆匆浏览完所有景点”）曲解为“观光客会大量购物”。［D］对③句反向干扰，与原文“看戏者会设法抽出时间观光（do manage a little sight-seeing along with their playgoing）”完全相悖。
［技巧总结］先明确该段重在对比“观光客”和“看戏者”，说明“看戏者带来小镇大部分收入”，即可锁定［B］。$e27$ WHERE id = 'f4829d5f-5ec3-5736-8a4a-246b7a36ba5e' AND exam_id = 'c6e9dbac-6148-532e-90d2-2a8d3682a6ac';
UPDATE public.questions SET explanation = $e28$［精准定位］第四段②句上文指出，小镇市政没有直接补贴 RSC；下文指出，但小镇上每家旅馆都在扩建，希尔顿集团也在此兴建豪华酒店。可推知本段论述逻辑：小镇以“穷”为借口不给予 RSC 补贴，而事实是小镇并非真穷，否则没能力大兴土木，［C］正确，cry poor 恰好契合中文“哭穷”内涵。
［命题解密］正确项［C］合理解读②句所暗含的作者讽刺态度，且能和上文因果衔接、和下文构成转折。［A］对③句事实“小镇各旅馆均在扩建（every hotel... seems to be adding...）”反向干扰，改为“小镇负担不起扩张项目的费用”。［B］断章取义，将 cries poor（哭穷）直接等同于 poor（真穷）。［D］捕风捉影，利用 poor 一词捏造“小镇居民过去收入较低”，与原文内容无关。
［技巧总结］针对体现作者态度的短句命制句意推断题，须结合语言逻辑与上下文反驳证据（小镇大兴土木），从而揭露“cry poor”的讽刺意味，锁定［C］。$e28$ WHERE id = 'f86eaf88-61b7-5350-a9ce-3898aaf02266' AND exam_id = 'c6e9dbac-6148-532e-90d2-2a8d3682a6ac';
UPDATE public.questions SET explanation = $e29$［精准定位］第五段首句指出小镇居民不明白为什么 RSC 需要补贴，括号内说明其理由：剧院的上座率已经连续三年打破记录，去年全年保持了 94% 的上座率，今年的形势更好。［D］正确。
［命题解密］正确项［D］是对括号内解释内容的高度概括。［A］过度引申④句，但该句是“本文作者观点”，与“小镇居民看法”无直接关联。［B］对括号内容“...broken... this year they'll do better”断章取义，做出有悖原义的理解“公司管理不善，今年有望好转”。［C］强加因果：利用第二段②句事实 They frankly dislike the RSC's actors... 得出“小镇居民认为演员的行为不可接受”，但这和他们“反对给予剧团补贴”没有直接因果关系。
［技巧总结］本题就“文中人物观点”命制因果细节题，须正确划分意群、分清观点所属（区分作者观点与小镇居民观点），并核验因果关联，由此锁定［D］。$e29$ WHERE id = '439020bb-39d7-51dc-89ba-a9e124fb627b' AND exam_id = 'c6e9dbac-6148-532e-90d2-2a8d3682a6ac';
UPDATE public.questions SET explanation = $e30$［精准定位］作者在第一段介绍 RSC 时，使用明显褒义的表达 presents superb productions of the plays；第二段谈到小镇居民对 RSC 演员的厌恶时，用 It's all deliciously ironic 进行了辛辣嘲讽；第三段指出“看戏的人除了看戏之外还会游览景点”，支持 RSC 观点并驳斥小镇居民看法；第四段描述小镇大兴土木，驳斥小镇以穷为借口不支持 RSC 的做法；最后一段借指出“提高票价会将真正热爱莎剧的年轻人拒之门外”表明应当给 RSC 提供补贴。由此可见，作者一直是同情和支持 RSC 的，［D］正确。
［命题解密］正确项［D］高度概括作者立场“RSC 不应受到小镇居民的排斥，理应得到补贴”。［A］与作者在 It's all deliciously ironic、cries poor traditionally 等语句中批驳讽刺小镇居民的态度相悖。［B］只看到作者对双方观点的交叉介绍，未能体会字里行间暗中传达的倾向。［C］将作者态度误判为“中立的、不偏不倚的”，而实际上作者用大量树靶—批驳结构、强调句式以及情感强烈的词语表明自己明显站在 RSC 一方。$e30$ WHERE id = '5a11e894-2007-5a7b-9161-011b5065bf44' AND exam_id = 'c6e9dbac-6148-532e-90d2-2a8d3682a6ac';
UPDATE public.questions SET explanation = $e31$［精准定位］文章首三句描述“史前大型动物灭绝”，末句指出“类似情况可能正在海洋中上演”，下文各段都围绕“海洋生物”展开，故提及“史前大型动物的灭绝”是为了引出“大型海洋生物的灭绝威胁”，［C］正确。
［命题解密］正确项［C］为第一段④句的同义改写（face the same threat 将 something similar 明确化），是对前文 The large, slow-growing animals... easy game... hunted to extinction 与下文 the seas are being overfished 的概括。［A］中 the changing environment 由①句 in new parts of the world 而来，但原文隐性传达“人类到达新大陆后对大型动物的猎杀”，而非大型动物受环境变化影响。［B］因①句 they suddenly became extinct 臆断物种灭绝不可避免，偏离“人类过度捕杀”的警示主题。［D］将人类对大型陆地动物的猎杀延伸为“对海洋生物没有造成危害”，与全文主旨相悖。$e31$ WHERE id = '5f8398b2-0f73-57f8-9b5a-a587d8815b87' AND exam_id = 'c6e9dbac-6148-532e-90d2-2a8d3682a6ac';
UPDATE public.questions SET explanation = $e32$［精准定位］第二段⑤句指出，新渔场在被开发后的 15 年中大型食肉鱼类减少 80%，即剩下 20%。⑥句指出，一些长期捕鱼的地区，生物量自那之后又减少了一半，即再减 10%。因此，旧渔场中大型食肉鱼类共减少了 90%，［A］正确。
［命题解密］正确项［A］是对第二段⑤⑥句内容进行简单计算得出的结果。old fisheries 对应文中 long-fished areas，结合句中的数据计算：减少了 80% + (20% × 1/2) = 90%。
［干扰排除］
［B］误将原文中 15 年前大型食肉鱼类生物量减少了 80% 曲解为渔场数量减少了一半。
［C］曲解文意，新渔场的捕捞量并不是原来总量的 20%，而是生物量减少了 80%。
［D］无中生有，文中并未将新渔场和旧渔场中大型食肉鱼类减少的速度进行比较。
［技巧总结］细节推断题解题时需要严格依据原文提供的数据和逻辑关系进行计算或推导，不能凭常识主观臆断。$e32$ WHERE id = '273f4075-28ba-571f-a99f-42dd5722f1dd' AND exam_id = 'c6e9dbac-6148-532e-90d2-2a8d3682a6ac';
UPDATE public.questions SET explanation = $e33$［精准定位］所考句为第三段首句，②至⑧句均是对其所做的原因解释。其中④句明确指出现在与过去之间的真正差异很可能比捕捞量变化所显示出的差异更大，也即海洋生物量遭受了更严重的损失，远非数据所能体现出来。［C］正确。
［命题解密］正确项［C］是对集中体现首句含义的④句的合理概括：the catch-sizes 对应 these figures 所指；suffered a greater loss 是对 real difference between present and past is likely to be worse 的概括，解释 conservative 含义。［A］利用第三段②句 fishing technology has improved 干扰，但“技术进步”是导致“数据保守”的原因，非其“含义”。［B］利用④句 worse than the one recorded by changes in catch sizes 干扰，将“生物量的减少幅度比捕捞量显示的变化更严重”曲解为“实际捕捞量少于记录的捕捞量”。［D］out of date（过时）是对 conservative 一词的臆断。
［技巧总结］本题借段首句句意推断考查段落主旨与段间逻辑关系，抓住④句解释即可锁定［C］。$e33$ WHERE id = '30fd56c9-4bc9-5300-8a8a-fd33f369dc61' AND exam_id = 'c6e9dbac-6148-532e-90d2-2a8d3682a6ac';
UPDATE public.questions SET explanation = $e34$［精准定位］第四段①句指出 Dr. Myers 认为自己的工作提供了“正确的基线”。②③句说明 Dr. Myers 等对现有变化基线的看法：只回顾过去一段较短时间，因此未能发觉海洋中的巨大变化。④句进一步指出，只有当目标物种的生物量不低于其原始水平的 50% 时，才能从渔场中获得最大持续渔获量。可知研究者认为应根据变化的形势调整并采用更长周期的基线参照，［D］正确。
［命题解密］正确项［D］是对第四段②③句研究者观点的合理推断，同时④句中 its original levels 复数形式也契合“根据情况调整基线”之意。［A］干扰来自③句 looking back only a relatively short time，但该句意在说明“基线测量方法的时间跨度应该更长”，而非强调“基线在更长时间内发挥作用（can work）”。［B］将④句“目标物种的生物量不低于原始水平的 50%”偷换为“渔场产量保持在生物量的 50% 以下”。［C］过度要求“恢复到原始水平”，原文仅强调不低于原始水平的 50% 以维持最大持续渔获量。$e34$ WHERE id = '39c9055b-9d25-54a1-8492-9d0879473663' AND exam_id = 'c6e9dbac-6148-532e-90d2-2a8d3682a6ac';
UPDATE public.questions SET explanation = $e35$［精准定位］第一段指出海洋生物濒临灭绝的现状；第二、三段借一项研究具体说明海洋生物量的急剧减少；第四段建议渔场在正确基线的指导下，合理安排捕捞量，维持一定的生物量水平以确保可持续发展。可见，［B］“生物量水平”是作者始终关注的对象。
［命题解密］正确项［B］为全文的论述对象，biomass 及同义表达 changes in that biomass、the biomass of large predators、real difference (in biomass) between present and past、fish stocks、the massive changes、the biomass of a target species 等多次复现贯穿全文。
［错项排除］［A］干扰源于末段首句 management efforts（管理活动），但这仅涉及研究意义，无法涵盖全篇。［C］利用文中复现词汇 catch-size 设置干扰，具有一定迷惑性，但“捕捞量”仅仅是影响“生物量变化”的一个因素，不是文章中心话题。［D］干扰源于第三段②句的 fishing technology，“技术应用”是解释“实际生物量遭受更大损失”的原因之一，不是全篇中心。
［技巧总结］本题以“中心关注点”的形式考查考生对文章的宏观把握。考生解题的关键在于分清主次：微观层面上，要对每个段落进行句意梳理、大意总结，再抠出段落关键词；宏观层面上，根据每个段落大意，找到或者提炼出能够将各段落意义联系起来的枢纽语段或中心词。正确项应该是贯穿全文的主线、中心词，而错误项则不一定会体现在所有段落中。本文第一段指出海洋生物濒临灭绝（数量剧减）的现状；第二段借研究指出过度捕捞导致“海洋生物量的剧减（changes in biomass）”；第三段指出生物量实际变化其实很可能更为严重；第四段则指出正确的基线应该准确反映生物量的变化，渔场应在此基础上合理安排捕捞，维持一定的生物量水平，实现可持续发展。可见各段落按照“概括指出海洋生物量锐减——以研究发现说明海洋生物量变化之快——进一步指出研究还可能低估了海洋实际生物量的变化——建议维持一定生物量水平以谋求可持续发展”的逻辑展开，“生物量水平”贯彻始终。［B］选项正确。$e35$ WHERE id = '151116e1-ae2f-59d0-8235-bf41c9beafe8' AND exam_id = 'c6e9dbac-6148-532e-90d2-2a8d3682a6ac';
UPDATE public.questions SET explanation = $e36$［精准定位］第一段指出现代艺术家喜欢表达悲伤主题；第二段指出过去并非如此，最早期的艺术形式最适合表达快乐主题，但大约从 19 世纪开始，艺术家们开始认为快乐虚假无聊。随后举例指出华兹华斯《水仙花》向波德莱尔《恶之花》的转变。显然，作者举例意在以点带面说明艺术家关注点从“积极情感”到“负面情感”的改变，［D］正确。
［命题解密］正确项［D］artists have changed their focus of interest 概括前两段 focus on the ones that feel bad ... This wasn’t always so ... best suited for expressing joy 所体现的今昔变化。
［干扰排除］
［A］将第二段用以证实不同论点的例子［绘画和音乐（painting and music）用以说明最早期艺术最适合表达快乐主题，诗歌（daffodils ... flowers of evil）用以说明艺术家对快乐看法的渐次转变］杂糅设置干扰，而文中并未将“绘画”和“音乐与诗歌”进行比较。
［B］将文中的“转变关系——艺术从关注正面情感变化为关注负面情感”改为“共存关系——艺术既产生于正面情感也产生于负面情感（both ... and ...）”。
［C］将第二段③句（所考事例例证对象）“艺术家们开始质疑快乐（began seeing happiness as meaningless ... boring）”改为与之相悖的“艺术家们不再那么质疑快乐”。
［技巧总结］第一、二段重在今昔对比说明变化，紧就其中涉及的举例命题，实则变相考查两段主旨。解答此题时需：先借助“路标词”和“反义表达”识别今昔对比逻辑；后对信息进行具体区分，并理清例子究竟归属于哪一方。$e36$ WHERE id = 'f1211f66-e85a-542a-b98f-15e360b9a5ef' AND exam_id = 'c6e9dbac-6148-532e-90d2-2a8d3682a6ac';
UPDATE public.questions SET explanation = $e37$［精准定位］考查词所在的第五段④句以 Given all this（鉴于这一切）表明该句与上文的因果逻辑：①②③句指出，早期人们周围处处都是痛苦的提示：工作到精疲力竭、生活没有保障、且早早便会去世，同时被宗教提醒灵魂处于危险之中，肉体终将被蠕虫吞噬；④句作结指出结果：这种情况下，人们不再需要艺术也成为一个 bummer。可见，bummer 语义色彩应该同上，与 reminders of misery 相似，只有［B］unpleasant 正确。
［命题解密］正确项［B］unpleasant 是对前文所述“早期人们的悲苦生活”及“教堂的苦难提醒”特征（exhausted、few protections、died young、in danger、become meat for worms）的概括。［A］源自第五段①句，但该句用以说明“宗教教导人们无论是生前还是死后都是痛苦的”，并非“艺术带有宗教性”。［C］利用常识“艺术具有娱乐功能”形成干扰，无法体现上文悲惨处境。［D］源自第六段①句 commercial，但那是关于现代社会的内容，语境错位。
［技巧总结］同义题解题需：①根据路标词判断主要逻辑关系（Given all this 表因果、too 表并列）；②区分古今语境，避免语境错位，即可锁定［B］。$e37$ WHERE id = 'e11bb72b-05e0-566d-9f6b-92ee8a8834d5' AND exam_id = 'c6e9dbac-6148-532e-90d2-2a8d3682a6ac';
UPDATE public.questions SET explanation = $e38$［精准定位］第六段④句指出，商业信息（广告）不可告人的秘密便是诱使人们花钱，这使得幸福这一概念本身变得虚假不可靠，⑤句进而以一则“只宣扬幸福却未提示潜在危险的药品广告”为例加以说明。由此可知广告带给我们的幸福实际上是一种不真实的、不可靠的幸福，［D］正确。
［命题解密］正确项［D］是第六段④⑤句 make the very idea of happiness seem unreliable... increase the risk of heart attacks 的概括引申。［A］颠倒第四段③句中的时间先后：将“反幸福艺术跟随商业文化（以广告为代表）而至”改为“广告尾随反幸福艺术而至”。［B］源自第七段②句 disappointment 一词，但该词旨在说明“最大的快乐隐藏着最大的失望”，而非说明“广告令人失望”。［C］源自第六段①句 the messages... are not religious but commercial，但该句只谈及现代人“被商业信息而非宗教信息包围”，并未言及“信息来源可靠与否”。$e38$ WHERE id = '8c235e7d-f16f-5709-82c2-4065a2a0872f' AND exam_id = 'c6e9dbac-6148-532e-90d2-2a8d3682a6ac';
UPDATE public.questions SET explanation = $e39$［精准定位］末段③句指出：我们需要艺术来告诉我们“你终将死亡，万事皆会结束，幸福的到来不在于否认这一点而在于与之共生”；④句进而指出：（艺术告诉我们的）这个信息比丁香烟还要苦涩却带来一缕清新空气。由此可知，作者认为反幸福艺术令人不悦却使人头脑清醒，［B］正确。
［命题解密］正确项［B］是对末段③④句内容的高度概括，其中 distasteful 对应 you will die, that everything ends、bitter 等；refreshing 对应 we need art to tell us、a breath of fresh air 等。
［错项排除］［A］将②句 carry the greatest potential for loss and disappointment（幸福之中暗藏痛苦的可能）曲解为“幸福以悲伤告终”。［C］将③句中 living with it（应该忍受痛苦）偷换成“应该享受痛苦”。［D］将①句中 our economy depends on us forgetting that happiness is more than pleasure without pain（我们的经济依赖于盲目的幸福）曲解为“反幸福艺术随经济的兴盛而繁荣”。
［技巧总结］作者于末段提出自己观点并升华主题，命题人于此考查考生总结段落信息的能力，侧面考查考生对全篇主旨的把握。解题的关键是结合本段乃至全文信息理解段末比喻修辞。具体解题思路为：首先可从两个层面理解末段前三句信息：我们生活中充斥着幸福的承诺（surrounded by），我们忘记了幸福并非是没有痛苦的快乐（we forget...），基于这一情形，我们需要艺术来提醒我们痛苦的存在以及学会忍受（we need art to tell us...）。借此可理解段末比喻内涵：现代的（反幸福）艺术虽然苦涩却令人清醒，初步判定［B］正确。［D］中言及反幸福艺术与经济的关系，并非文章讨论重点，且违背①句所述关系。［A］、［C］则分别篡改②、③句信息，最终敲定［B］为答案。$e39$ WHERE id = '2a6e84a5-d809-57e7-81c3-681cb3cccb5a' AND exam_id = 'c6e9dbac-6148-532e-90d2-2a8d3682a6ac';
UPDATE public.questions SET explanation = $e40$【精准定位】第五段③句指出教堂提醒信徒们灵魂处于危险之中、肉体会被蠕虫吞噬；第七段③句也表明宗教曾经告诉我们死亡终将降临、一切终将结束。由此不难推知［A］正确。

【命题解密】正确项［A］中 reminder of misery 来自第五段 reminders of misery，是第五段 their souls were in danger... be meat for worms... 及第七段 that you will die, that everything ends 等信息的概括。

【排除干扰】
［B］将艺术的作用“提醒人们痛苦的现实（art to tell us that you will die, that everything ends）”偷换成“提供期望和现实之间的平衡（provides a balance between expectation and reality）”，文中并未谈及“期望与现实之间的平衡”问题。
［C］利用末段②句中 disappointment 设置干扰，而该词是在说明“幸福与失望（即痛苦）并存（joy... carry... disappointment）”，并未谈及人们对现代社会失望（disappointed at the realities of modern society）。
［D］将早期教堂传播的内容（the church... reminded...）说成是现代大众媒体倾向于报道的内容（are inclined to），将过去移位到现在。

【技巧总结】本题是一道典型的考查考生理解和把握全文能力的题目，要求考生抓住全文多个关键词之间关系，充分理解作者观点态度。解题时可采取推理正确项（符合文中的逻辑关系和作者的观点态度）和排除错误项（明确每个错误项的“错点”）相结合的方法。具体来看本题，初步浏览四个选项可发现，全文关键词 art, modern society, mass media, religion, reminder of misery 均出现，这时考生应意识到自己需要结合作者观点（可参考前面几题）来分析这些关键词之间的关系。进一步分析发现，四个选项大体根据第五段以及第七段而来，这时考生可锁定这两段为解题关键信息。最后对比发现，［A］两段都涉及，符合第五段③句信息，并与末段中③句相契合（as religion once did），且符合作者观点（如今的反幸福艺术起到这一功能），判定为正确项；［B］、［C］与第七段信息相矛盾、［D］将第五段所述“早期教堂”所做之事套在现代“大众传媒”身上，故均可排除。$e40$ WHERE id = 'f5607fb8-9373-5d40-995a-f1a5c5c58f4e' AND exam_id = 'c6e9dbac-6148-532e-90d2-2a8d3682a6ac';
UPDATE public.questions SET explanation = $e41$［定位/考点］特征词呼应 + 上下文衔接。正确率：58.7%。
［解题思路］空格位于第二段与第三段之间。第二段末句总结道，对威廉姆斯而言，赌场活动变成了他所谓的“电子海洛因（electronic heroin）”；第三段首句立即列举了具体输钱数据：“In 1997 he lost $21,000 to one slot machine in two days. In March 1997 he lost $72,186.”由此推知，［41］应承接“上瘾（电子海洛因）”进一步过渡到“他越陷越深、不断赌博输钱”的具体经过。［C］项讲述“他输掉 5,000 美元时发誓赢回本就收手，某晚赢了 5,500 美元却仍继续赌下去”，完美衔接第二段“上瘾”与第三段“1997 年惨重亏损”，故［C］正确。
［错项排除］［A］中的 no such evidence 指向后文第四段末的医疗/心理证明，放在此处指代无源；［B］讨论“诱惑与意志力”，需承接第六段赌场预防宣传之后；［D］/［E］/［F］/［G］均为宏观评论或后续发展，无法衔接第二、三段的个人赌博时间线。$e41$ WHERE id = '17b05b02-5369-5d74-a38c-192579a1cb67' AND exam_id = 'c6e9dbac-6148-532e-90d2-2a8d3682a6ac';
UPDATE public.questions SET explanation = $e42$［定位/考点］上下文衔接 + 代词指代。正确率：36%。
［解题思路］第四段介绍赌场针对威廉姆斯的成瘾行为采取表面措施（致信要求其提供已接受治疗的“医疗/心理信息”证明才能重返赌场），第六段引用报道说明赌场预防赌客上瘾的一般性措施。由此可知，［42］也应围绕“赌场对该证明的实际执行与态度”展开。［A］项首句 Although no such evidence was presented 中的 such evidence 精准回指第四段末句的 medical/psychological information，转折指出尽管他没有提供任何证明，赌场营销部仍不断给他寄宣传邮件，使用“Fun Card”也无人制止，揭露了赌场的虚伪与不作为，故［A］正确。
［错项排除］［B］项提及“诱惑（luring）”与“意志力（his will）”，虽然 his compulsive behavior 与第四段首句近义，但第四段并未提及“他的意志（his will）”，无法形成代词衔接，而应放在第六段之后。$e42$ WHERE id = 'e0fb1857-f03d-5c7c-952e-13fec2ab1ee1' AND exam_id = 'c6e9dbac-6148-532e-90d2-2a8d3682a6ac';
UPDATE public.questions SET explanation = $e43$［定位/考点］同义复现 + 上下文衔接。正确率：41%。
［解题思路］上文第六段指出赌场虽然采取措施避免赌客成瘾，但这些措施实为表面功夫、于赌客无益（涉及 lure 与 will）；下文第八段分析“赌瘾的心理学定义”，开启对“赌博问题责任归属”的深入探讨。［B］项中的 luring、his will 精准复现第六段关键词 lure、will，且 his compulsive behavior 与上文“helplessly addicted to gambling”近义，提出“在赌博成为强迫行为的情况下，难以明确赌场诱惑与赌客意志各自责任”的追问，为第八段探讨赌瘾定义做好铺垫，故［B］正确。
［错项排除］［F］项虽然提及“瘾症的定义”，与第八段有所关联，但上文第五至六段聚焦赌场表里不一及威廉姆斯的控诉，突然跳出个案探讨社会倾向“将行为问题医学化”过于突兀，无法自然过渡。$e43$ WHERE id = 'cdc0943c-3f3d-5020-b528-3949f4b103f8' AND exam_id = 'c6e9dbac-6148-532e-90d2-2a8d3682a6ac';
UPDATE public.questions SET explanation = $e44$［定位/考点］同义复现 + 上下文衔接。正确率：45%。
［解题思路］第八段提出赌瘾的心理学解释，第九段末句介绍社会对赌瘾认识的变化（将其重新划归疾病范畴）。［F］项指出社会令人担忧的倾向——“将越来越多行为问题医学化，把过去归咎于意志力薄弱的行为重新定义为瘾症”，其后文进一步解释社会将个人性格和道德问题划为人格疾病，导致问题被归结为个人而非赌场与社会。选项与后文存在多处精准对应（behavioral problems/weakness of will 对应 character flaws or moral failings；defining as... what earlier... explained 对应 reclassifying；medicalizing 呼应第八段 Diagnostic、Mental Disorders、pathological 及第九段 physical disability），故［F］正确。
［错项排除］［D］项涉及社会对“赌博”而非“赌瘾”的认识，且 American life/social policy/government 为新信息，与本段主题衔接不上。$e44$ WHERE id = '378e9d36-43ff-5590-b14a-df3c834af3b2' AND exam_id = 'c6e9dbac-6148-532e-90d2-2a8d3682a6ac';
UPDATE public.questions SET explanation = $e45$［定位/考点］同义复现 + 上下文衔接。正确率：45%
［解题思路］上文指出“‘行为问题’医学化”的社会倾向无益于反思赌博这一社会问题，下文介绍美国赌博业的火爆现状，空格处内容可能继续探讨赌博的社会影响，也可能介绍美国的赌博问题。
［错项排除］由选项分析可知，［D］、［E］、［G］为本题备选项。［D］顺承上文“社会对赌瘾的认识发生变化”，指出社会对赌博的看法也发生了相似的变化：从人民深恶痛绝的社会弊病转变为政府大力支持的社会政策，该内容可以解释下文“为何美国赌博业火爆异常”，形成因果逻辑；government 与下文 states 为近义替换，［D］为本题答案。［E］表达作者期望“借威廉姆斯一案警醒国人”，继而表示可能性不大，是对全文的总结；this gambling nation 提示上文涉及“美国赌博盛行”的情形，应出现在第十一段之后，而不是之前，故排除。［G］提及“在线赌博”的特征、危害及政府对其的态度，而第十一段第二句（And since the first Internet gambling site was created in 1995）表明“在线赌博”这一概念在全文首次出现，故选项应出现在第十一段之后，而不是之前，故排除。$e45$ WHERE id = 'f911d8f8-f358-542b-80cb-dba23423faad' AND exam_id = 'c6e9dbac-6148-532e-90d2-2a8d3682a6ac';

COMMIT;
