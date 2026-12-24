-- Round 5: Kaoyan English I (ky1) 2005 Audit Fixes
-- Exam ID: d8ba7d14-5305-538d-b81b-f0f7ef3db461
-- Fixes: Standardize 14 missing reading blanks; complete 12 truncated explanations; rebuild Part B Q41-Q45; expand Q36/Q40; clean Q1-Q20 headers & OCR garbage; unify full-width ［］
-- Preserves all existing UUIDs, duration_minutes (120m), and ky2 data.
BEGIN;

UPDATE public.questions SET explanation = $e1$［考点提炼］上下文语义逻辑。正确率：18%
［解题思路］首句指出人类鼻子的功用没有得到应有认识。②句前半句引出通常的认识：人类的嗅觉不如动物灵敏；后半句指出原因：人类直立行走。而根据④⑤句可知，作者认为人类鼻子极其灵敏，气味被稀释一百万倍仍能察觉，“直立行走（与地面距离较远）”自然也就不是我们鼻子不灵敏的原因。也就是说，this is largely because... 实为人们得出结论的主要依据，在文中同为作者的批驳对象。空格处需要一个连词诠释前后逻辑，只有［C］but 有“引出下文，表示吃惊或不同意”的语用功能，能体现作者不赞同人们观点且惊异于其依据的情感态度。
［错项排除］［A］although 强调空格后事实不影响主句结论成立，“尽管这主要因为人类直立，但人们仍常被认为嗅觉不如动物灵敏”不符合语义逻辑；且③句进一步解释后半句原因，因此空格后绝非次要补充内容。［B］because 利用文中因果关系干扰，但这一关系已由句中的 because 体现。［D］while 用于引出与主句“形式对仗、内容对比”的内容，而全句架构为“介绍观点→说明观点原因”，并非对比关系。$e1$ WHERE id = 'e2448fc6-3721-5b9a-a7b5-6bd5bcf8929a' AND exam_id = 'd8ba7d14-5305-538d-b81b-f0f7ef3db461';
UPDATE public.questions SET explanation = $e2$［考点提炼］上下文语义+介词用法。正确率：85%
［解题思路］②句前半句为人们的惯常认识；后半句 this is largely because 指出导致这种看法的原因：……动物，我们是直立的。不难看出，全句是通过“对比人和动物的生理差异”来解释“为什么人们通常觉得自己嗅觉不如动物”，因此空格词应该体现“对比两者不同”的逻辑，只有［B］unlike（和……不同）符合文意。
［错项排除］［A］above 误认为“人类直立，因而位置高于动物”，但其表“位置”时两者之间须有一定空间；作“胜过”讲时涉及“程度”，而“直立”属于行走方式。［C］excluding（排除在外）与［D］besides（除……之外还）代入后，“把动物排除在外，人类是直立行走的”暗示“动物属于人类”，“除了动物之外，人类也直立行走”暗示“人和动物都能直立行走”，均不符合逻辑常识。$e2$ WHERE id = '09b4425e-e54c-53ca-81d6-375f8f44dbef' AND exam_id = 'd8ba7d14-5305-538d-b81b-f0f7ef3db461';
UPDATE public.questions SET explanation = $e3$［考点提炼］语义关系+形容词词组辨析。正确率：40%
［解题思路］This means（This 回指 we stand upright，means 意为“产生……的结果，意味着”）引出“站立”引发的逻辑结果，该内容应体现“人类嗅觉受到站立姿势影响（削弱）”的语义逻辑。［A］limited 和［D］confined 虽都能表示空间、面积、时间、活动等方面的限制，但文中重在介绍鼻子功能、能力方面的局限性，只有［A］limited（to）能够用于说明“能力（not very great in ability）”，表现出“能力局限”这一含义。
［错项排除］［B］committed（to）与［C］dedicated（to）均强调“尽心尽力”的努力和奉献，体现一种积极的主观能动性，不符合鼻子作为嗅觉器官无意识感知气味的特征；［D］confined（to）侧重“被局限在特定地域、领域或活动内”，不修饰鼻子对气味的辨识能力。$e3$ WHERE id = '6d80e36b-af69-58c6-bf3e-24058e42a2f9' AND exam_id = 'd8ba7d14-5305-538d-b81b-f0f7ef3db461';
UPDATE public.questions SET explanation = $e4$［考点提炼］上下文语义+动词辨析。正确率：44%
［解题思路］“漂浮在空气中的气味”与“绝大多数依附于地面的气味”隐藏对比关联，判定空格应选填一个与 perceiving（感知到）相对立的词。［C］missing 表示“客观上未能察觉到”，符合题意。
［错项排除］［A］catching（抓住）与［D］tracking（跟踪）实质传递肯定之意，与前文 perceiving 为相似关系而非相对立关系，形成反义干扰；［B］ignoring 虽传递否定之意，但强调“主观上的故意不理睬或忽视”，与鼻子功能的客观局限不符。$e4$ WHERE id = 'a84f13f5-d132-5931-a751-f02298e7bcda' AND exam_id = 'd8ba7d14-5305-538d-b81b-f0f7ef3db461';
UPDATE public.questions SET explanation = $e5$［考点提炼］上下文语义逻辑。正确率：15%
［解题思路］In fact, we are extremely sensitive to smells... 与上文普遍看法 insensitive smellers 截然相反，而且契合首句主旨，由此可知空格所在句为语义重点。能体现逻辑上的转折、同时引出重心内容（核心观点）的逻辑词只有［B］though，注意这里 though 用作副词，位于句中作插入语，表“可是”。
［错项排除］［A］anyway 表“尽管如此”时，主句才是语义重点；表“不过，总之”时用于转换话题或结束谈话；表“至少”时用于补充修正前句，均不适用于“引出与上文相反观点”。［C］instead 表示“事 1 没干，相反干了事 2”的顺承取代关联，与文中“两种观点并存且相反”不符。［D］therefore 表因果关联，与上下文转折逻辑不符。$e5$ WHERE id = '07951ce9-7337-5fe0-960d-91a2d49a70bf' AND exam_id = 'd8ba7d14-5305-538d-b81b-f0f7ef3db461';
UPDATE public.questions SET explanation = $e6$［考点提炼］上下文语义逻辑。正确率：53%
［解题思路］空格后“我们通常没有意识到这一点（it 指代空格前 we are extremely sensitive to smells）”呼应了②句对一般常识的介绍，指出人们认知的局限；而空格前为作者强调的事实（全文观点），故空格前后存在语义转折。逻辑上让步从句使重心落于主句（作者核心观点），选项中只有［A］even if（虽然，即使）能引出让步从句，故［A］正确。
［错项排除］［B］if only 一方面表示“但愿”（常接虚拟语气），而 we do not generally realize it 是一般陈述事实；另一方面作“只要”讲时强加因果关系。［C］only if 强调“唯一条件”，变成“只有我们没意识到时才对气味敏感”，明显不符合事实。［D］as if（好像）引导方式状语从句并常接虚拟语气，前后句不存在可比性。$e6$ WHERE id = 'fb55ef00-5c9d-5dd9-8599-292b108d7d73' AND exam_id = 'd8ba7d14-5305-538d-b81b-f0f7ef3db461';
UPDATE public.questions SET explanation = $e7$［考点提炼］上下文语义+动词辨析。正确率：24%
［解题思路］“甚至在……的情况下，我们的鼻子都能……”表明本句是对上句观点的进一步举例说明，“空格词 + human smells”应体现“鼻子的能力”，主语“鼻子”和宾语“人类气味”决定谓语动词只能与③句 perceiving（闻到、感知到）相近，只有［D］detecting（察觉，尤指不易察觉到的事物）正确。
［错项排除］［A］distinguishing 强调“从许多内容中精准区分出”，有夸大人类鼻子能力之嫌；［B］discovering 常表“发现隐藏或未知的事物”，而气味客观存在并非隐匿未发现之物；［C］determining 强调“经调查、推理或观察后查明、断定”，而鼻子对气味的感知源于直觉而非理性。$e7$ WHERE id = '2cf337a1-5ca6-5845-822e-6858da798202' AND exam_id = 'd8ba7d14-5305-538d-b81b-f0f7ef3db461';
UPDATE public.questions SET explanation = $e8$［考点提炼］动词辨析。正确率：16%
［解题思路］even when 引出让步从句，强调在“极端”情况下人类鼻子仍能发挥作用。空格后为分数表达式“百万分之一（to one part in one million）”，these 回指 human smells，空格处只能表达“气味浓度被稀释变淡”这层含义，选项中唯有［A］diluted 含有“降低（某物的强度、浓度、纯度等）”之意，故［A］正确。
［错项排除］［B］dissolved 专指“固体溶解于液体”，与 human smells 无法构成合理的主谓逻辑；［C］dispersed（散开）和［D］diffused（使扩散、渗透）均可用于说明气体的扩散，但两词侧重空间分布而非浓度降低到特定比例，不能与 to one part in one million 搭配。$e8$ WHERE id = '451fdebd-454d-5ef9-8a7d-58e3f678c8bb' AND exam_id = 'd8ba7d14-5305-538d-b81b-f0f7ef3db461';
UPDATE public.questions SET explanation = $e9$［考点提炼］句内语义逻辑。正确率：59%
［解题思路］空格前指出事实一：一些人发现他们能够闻出某一种花香，却闻不出另一种；空格后指出事实二：另一些人对两种花香都非常敏感。两项事实之间呈现客观对比关系。［D］whereas 意为“而，用以比较或对比两个事实”，符合文意。
［错项排除］［A］when 可表示转折，但“转折”不同于客观并列呈现两种对立情况的“对比”；［B］since（自从；因为）与［C］for（因为）均可表示因果关系，而两个事实之间显然不能构成因果逻辑。$e9$ WHERE id = '12cf5368-ae2e-5f10-a604-f51c076f7b72' AND exam_id = 'd8ba7d14-5305-538d-b81b-f0f7ef3db461';
UPDATE public.questions SET explanation = $e10$［考点提炼］形容词辨析。正确率：59%
［解题思路］This 指代①句所述情况，由 because 可知②句解释这一情况产生的原因。由“只是闻不到某种花香”以及 smell receptors 复数形式可以推知，气味感受器很多，对某气味的感知需要其专门对应的、特定的气味感受器，［B］particular 强调“专指的、特指的”，符合文意。
［错项排除］［A］unusual（不同寻常的）与［C］unique（独一无二的）均强调“罕见、与众不同”，而 Some people..., others... 表明后一部分人不在少数，并非“异类”。［D］typical 侧重说明“特定种类人群或事物最常见、最显著的特征”，而文中 smell receptors 为泛指抽象事物，不能体现“专门对应某种气味”。$e10$ WHERE id = 'fdeed400-4692-534e-916a-15f628e7453d' AND exam_id = 'd8ba7d14-5305-538d-b81b-f0f7ef3db461';
UPDATE public.questions SET explanation = $e11$11. ［考点提炼］名词辨析。正确率：47%
［解题思路］which 定语从句说明气味感受器工作的两个步骤：感知气味，并向大脑发送……。空格应表示“信号”，从而使人们不仅仅是“客观上吸入”气味，而且“主观上闻出”这种气味。［C］messages 表示“（身体某部位向大脑发送的）信息”，文中即“向大脑传递感知气味的信号，从而识别出气味”，故［C］正确。
［错项排除］［A］signs 一方面指“传递警示或说明的具体载体（迹象、标志）”，另一方面指“提醒作用的具体动作或声音”，不符合感受器向大脑发送的抽象神经信息。［B］stimuli（刺激物）和［D］impulses（冲动、动力）利用生物学联想干扰，与 send... to the brain 无法构成合理搭配。$e11$ WHERE id = '68b47e57-48c9-5385-9c82-ea4ecbcaceab' AND exam_id = 'd8ba7d14-5305-538d-b81b-f0f7ef3db461';
UPDATE public.questions SET explanation = $e12$12. ［考点提炼］语义逻辑+副词短语。正确率：43%
［解题思路］空格前后 even people insensitive 与 can suddenly become sensitive 对比鲜明，呈现同一主体的某种变化过程，即“一开始不敏感，后来在某种情况下会突然变得敏感”，从而进一步强调即使缺乏某种基因的鼻子，仍然能培养出对特定气味的感知能力。能体现这一逻辑关系的只有［A］at first。
［错项排除］［B］at all 通常用于否定句或疑问句中（not... at all），而句中 insensitive 并非否定句式。［C］at large 表示“泛指”或“总体情况”，与其前 a certain smell 所限定的特定范围相矛盾。［D］at times 体现“有时、偶尔”，与 when 所限定的条件逻辑不符。$e12$ WHERE id = '82c5dbb5-6365-5716-a4ff-772f2d179b87' AND exam_id = 'd8ba7d14-5305-538d-b81b-f0f7ef3db461';
UPDATE public.questions SET explanation = $e13$［考点提炼］形容词辨析。正确率：57%
［解题思路］when (people are) ［13］ to it often enough 限定人对气味由不敏感而变敏感的条件（其中 it 指代上文的 a certain smell）：使人……这种气味足够频繁。选项都涉及“置于这种气味当中”，但空格词应能体现“闻、接触”这一动作，即常常闻这一气味就会变得敏感。［D］exposed 与 to 搭配，含“使接触、使熟悉”之意，故［D］正确。
［错项排除］［A］subjected（to）常表示“使经受、遭受（危险、困难、批评等令人不快的事物）”，而文中 certain smell 是中性客观事物。［B］left（to）其后只能接“某人”作宾语，表示“留给某人”，若表示“留在某地”应为 be left in...。［C］drawn（to）表示“被吸引到”，而文中假设的气味场景并不涉及“内在吸引力”。$e13$ WHERE id = '65e0748a-545e-58c2-9755-e395e7be0913' AND exam_id = 'd8ba7d14-5305-538d-b81b-f0f7ef3db461';
UPDATE public.questions SET explanation = $e14$［考点提炼］上下文语义+形容词辨析。正确率：33%
［解题思路］that... 表语从句解释人类对气味不敏感的原因，从句中 it 为形式宾语，to keep all smell receptors working... 是 finds 的真正宾语，空格词是对这种大脑运作模式情况好坏的说明；而由末句的对仗句 The brain finds it best to... 可知空格词应该与 best 相对，［C］inefficient（效率低的）符合文义。
［错项排除］［A］ineffective 表示“不起作用的”，而“让所有的感受器一直工作”不可能毫无效果。［B］incompetent（无能力的，不胜任的）从根本上否定了人类鼻子的能力，与主旨“人类鼻子功用未获正确认识”相违背。［D］insufficient 意为“数量或程度上不充足的”，与主旨及大脑运作效率语境不符。$e14$ WHERE id = 'df88615c-e725-5330-a2d8-d6ce6b3a3fe6' AND exam_id = 'd8ba7d14-5305-538d-b81b-f0f7ef3db461';
UPDATE public.questions SET explanation = $e15$［考点提炼］动词辨析。正确率：39%
［解题思路］空格前半句暗示“为了避免低效，大脑只开启一部分感受器”，后半句 but... if necessary 则反向凸显人类大脑的强大：并不是所有感受器没有能力同时工作，而是在必要时相应的新感受器才会被生成。能和 new receptors 体现出的“事物从无到有”特点相契合的只有［D］create（创造，创建）。
［错项排除］［A］introduce 暗含“从外部引进”之意，但感受器为鼻子自身产生。［B］summon（召集，召唤）不能用于说明大脑生成新感受器的生理行为。［C］trigger（启动，引发）表示对已经存在的事物所实施的动作，与句中 new 及“从无到有”的语境相矛盾。$e15$ WHERE id = '452000cb-db87-58e0-8f4e-e2f2344ecd96' AND exam_id = 'd8ba7d14-5305-538d-b81b-f0f7ef3db461';
UPDATE public.questions SET explanation = $e16$［考点提炼］句内语义逻辑。正确率：80%
［解题思路］句首 This 指代上句有关大脑工作原理的解释，句中 explain why we are not usually sensitive to our own smells 呼应上句 The explanation for insensitivity to smells，同时从“泛指的气味”细化至“我们自身的气味”，可见两句之间为顺承递进关系，符合该逻辑的是［B］also。
［错项排除］文中①②两句宏观上看为顺承逻辑，故排除表转折的［D］nevertheless。［A］still 一方面表示“某时间点的继续”，另一方面表示“转折”，均不合语境。［C］otherwise 作“在其他方面”讲表“除此之外”，作“以不同方式”讲若修饰 explain 则暗示①②句包含两种不同的解释方式，违背文意。$e16$ WHERE id = 'e87c6321-54f0-50fa-b655-3cbcc0e598a5' AND exam_id = 'd8ba7d14-5305-538d-b81b-f0f7ef3db461';
UPDATE public.questions SET explanation = $e17$［考点提炼］形容词辨析。正确率：85%
［解题思路］the usual smell of... 是上文 our own smells 的具体化，暗示③句是对②句的例证，即③句中 are not ［17］ of 应与②句中 not usually sensitive to 意义相近，［C］aware（of）（注意到，觉察到）符合文意。
［错项排除］［B］sick（of）与［D］tired（of）均带有负面感情色彩，体现“厌烦、厌倦”，而上文指出我们对自身气味不敏感的客观原因，并未涉及主观厌恶情感。［A］sure（of）表示“确信自己了解、懂得某物”，而文中意在说明鼻子习惯后不再觉察自身气味，而非“是否确信了解”。$e17$ WHERE id = 'bc0d8f1c-a6a3-5fbc-b617-2a277cab94d9' AND exam_id = 'd8ba7d14-5305-538d-b81b-f0f7ef3db461';
UPDATE public.questions SET explanation = $e18$［考点提炼］动词辨析。正确率：85%
［解题思路］but 表明前后两个分句在语义上存在转折，前一分句意为“我们对自己房子的气味不觉察”，因此空格所在分句应表达“但是我们对别人家中的新气味却能注意到”。空格词必须与 not aware of 逻辑相反，选项中只有［D］notice（注意到，意识到）符合要求。
［错项排除］［A］tolerate（容忍）和［B］repel（驱除，使厌恶）均带有主观好恶感情色彩，脱离上下文“鼻子对气味的敏感性”这一客观语境。［C］neglect（忽视）与 but 所体现的转折语义相矛盾，属于反向干扰。$e18$ WHERE id = 'f26e9dc4-a778-5a2e-9a9b-395cf1c0ef28' AND exam_id = 'd8ba7d14-5305-538d-b81b-f0f7ef3db461';
UPDATE public.questions SET explanation = $e19$［考点提炼］形容词辨析。正确率：46%
［解题思路］④句回应①句，进一步说明大脑认定的气味感受器的最佳工作方式。smell receptors 与 signals 是“工具 vs 对象”的关系，相当于“鼻子 vs 气味”的关系，只有［A］available（for）能表达这种关系，即“气味感受器随时可用于接收不熟悉和紧急信号”。
［错项排除］［B］reliable 强调“某人或某物值得信赖、可靠”；［D］suitable 强调“适合于（实现某目标或情况）”，但 for 后为“信号”，感受器“对信号可靠/适合信号”不符合逻辑。［C］identifiable 弄反了主动被动关系：“气味对于感受器来说可识别”合理，而“感受器可识别”违背常识。$e19$ WHERE id = '3d35a338-9864-5df1-a63a-fa9e468750a3' AND exam_id = 'd8ba7d14-5305-538d-b81b-f0f7ef3db461';
UPDATE public.questions SET explanation = $e20$［考点提炼］逻辑关系。正确率：84%
［解题思路］解答关键是明确 emergency signals（紧急信号）和 the smell of smoke（烟味）的关系。烟的味道属于紧急信号的一种，因此两者是例证关系，此处以 the smell of smoke 作例子使叙述更直观，故［B］such as（例如）正确。
［错项排除］［A］similar to 连接的两项事物应属于同类，而空格前后属于上下义词的关系。［C］along with 连接两项并列事物，空格前后不能构成并列关系。［D］aside from（除……以外）与文意相反，两者之间是包含与被包含的关系。$e20$ WHERE id = '3545d0c8-26be-5f84-b6ca-4c6283779d76' AND exam_id = 'd8ba7d14-5305-538d-b81b-f0f7ef3db461';
UPDATE public.questions SET stem = $s21$In the opening paragraph, the author introduces his topic by ________.$s21$, explanation = $e21$［精准定位］第一段首先指出“人们会因感到加薪不公而愤怒”；接着指出这种行为往往被看作是人之常情，而其他动物则不具备这种情感能力；最后转而指出最新研究表明这也是“猴之常情”；随后段落则围绕该研究展开。可见作者是在借“人类的公平意识”类比引出主题“猴子也有公平意识”，［C］making a comparison 正确。
［命题解密］正确项［C］体现了首段 all too human... all too monkey, as well 凸显的类比结构。［A］虽然抓住了以“人类现象”引出“猴子现象”这一点，却将其方向由“关注二者共性”改为了“对比二者差异”（pose a contrast 指对比表明差异，而 make a comparison 指比较发现相同或相异之处）。［B］利用第四句所述假定（with the underlying assumption that...）形成干扰，却将第四、五句之间的“推翻假定”改为了与之相悖的“证明假定”。［D］虽符合前三句详述的“人类现象”，但若本段结构为“引出人类现象—解释该现象”，则下文应继续介绍人类现象，无法与围绕“猴子研究”展开的下文顺利衔接。
［技巧总结］解答开篇方式题需：①借助逻辑词划分句群、把握段落整体结构；②结合下文内容反推确认段落主旨。开篇转折词 Yet 仅针对局部（①句—②③句），并非针对段落整体，因此排除［A］并锁定［C］。$e21$ WHERE id = 'b80a2ed4-4de4-59d3-9023-bb55cec34a8b' AND exam_id = 'd8ba7d14-5305-538d-b81b-f0f7ef3db461';
UPDATE public.questions SET explanation = $e22$［精准定位］所考短语 it is all too monkey 出现于第一段末，理解其具体含义应主要从上文寻找线索。上文首先指出，“因遭到不公待遇而气愤”这种行为被看作是“人之常情”；接着指出研究表明这也是“猴之常情”。可见该陈述表达的意思是猴子也有“厌恶不公”的意识，［B］正确。
［命题解密］正确项［B］中 resenting unfairness 是对文中关键词 sense of grievance（所考短语中 it 所指）的同义改写，also 则对应原文 as well，体现“人猴类比”的开篇方式。
［A］、［C］均抓住了“将人类和猴子类比、说明二者共性”的大方向，但对“类比关注点（it 所指）”推理错误：［A］对②③句 a colleague 断章取义，将人们生气的原因“懒散的同事却得到了比自己更丰厚的加薪”曲解为“懒散的同事”；［C］从②句“你的快乐会因得知同事加薪比自己更丰而突然消失”中主观认为关注点在于“嫉妒心理”；［D］则绝对化，原文并未排除其他动物。$e22$ WHERE id = 'a7ff18eb-d001-5b22-b01b-f99d748651dc' AND exam_id = 'd8ba7d14-5305-538d-b81b-f0f7ef3db461';
UPDATE public.questions SET stem = $s23$Female capuchin monkeys were chosen for the research most probably because they are ________.$s23$, explanation = $e23$［精准定位］根据题干首先定位到第三段首句 Such characteristics make them perfect candidates for... study，随后根据 Such characteristics 的回指功能进一步定位到第二段。第二段 Above all 表明，“更注重商品和服务的价值”是雌性卷尾猴被选作研究对象最重要的原因，［A］正确。
［命题解密］正确项［A］是对第二段④句 pay much closer attention to the value of “goods and services” 的同义改写。［B］利用第二段④句 attention 的形近词 attentive 干扰，却将猴子关注对象由“产品与服务的价值”偷换为原文未提及的“研究者指令”。［C］将第二段②③句所述“次要原因”当作“主要原因”。［D］由第二段③句 they share their food readily 得出 generous，但文中并未提到雌性和雄性谁更大方。
［技巧总结］当文中提及某一事件/情形的多个成因时，命题人常就“主要原因/根本原因”设题。解答时先借助事件关键词、因果词与递进词圈定所有原因，再借 Above all 等主次逻辑词聚焦最关键原因（雌猴更重视“商品与服务的价值”），从而锁定［A］。$e23$ WHERE id = 'f724de61-7f30-5a10-b20b-685eaa6ee462' AND exam_id = 'd8ba7d14-5305-538d-b81b-f0f7ef3db461';
UPDATE public.questions SET stem = $s24$Dr. Brosnan and Dr. de Waal have eventually found in their study that the monkeys ________.$s24$, explanation = $e24$［精准定位］第三、四段详细介绍了两位博士的研究发现，可概括为：通常情况下，猴子乐于和研究者合作，完成以币换物的交易；但一旦感到被不公平对待/被欺骗，她们则会表示愤怒、拒绝合作。另外，第五段中作者提炼指出：只有当每只猴子都感到自己没有受到欺骗时，这种合作才可能稳定。可见［C］为研究最终发现。
［命题解密］正确项［C］是对第三、四段所述发现的高度概括：will not be co-operative 对应原文 reluctant to... either tossed her own token... or refused to accept... resentment 等所述的“猴子不合作反应”；if feeling cheated 则对应一方用相同代币却换得更好奖励或无偿获得葡萄的不公情形，同时呼应末段 Such cooperation is likely to be stable only when each animal feels it is not being cheated。
［A］“喜欢葡萄甚于黄瓜”与［B］“可以被教会交换物品”均只是实验的前提设置或次要事实，而非研究的最终发现；［D］“被与其他猴子分开时会不高兴”无中生有，猴子发怒的原因是受到不公待遇而非被隔开。$e24$ WHERE id = '95acced4-1868-5fb1-bcdb-a7bed7432bdd' AND exam_id = 'd8ba7d14-5305-538d-b81b-f0f7ef3db461';
UPDATE public.questions SET explanation = $e25$【考点】推理引申题
【精准定位】末段第四、五句指出：义愤感并非人类专利，猴子同样具有这一情感；末句则指出这种公平感是从卷尾猴和人类身上各自演化而来，还是来源于他们共同的祖先，至今仍是有待回答的问题。可见人类义愤感的来源尚不得而知，［B］推理正确。
【命题解密】正确项［B］是对末段第四至六句内容的正确推导，其中 human indignation 对应第四句 Feelings of righteous indignation 以及第六句 such a sense of fairness；uncertain source 则对应 whether... evolved independently... or whether it stems from the common ancestor... is... an unanswered question 所蕴含的“来源尚未确定”之意。
［A］干扰源自末段首句，但该句只是指出“猴子受到社会情感支配”，并未提及这种社会情感是“被培养得来的（be trained）”。文中可被训练的是“以币换物行为”而非“社会情感”，故错误。
［C］将文章讨论范围从“猴子”扩大到“动物”。注：第二句虽然出现了 each animal，但根据上下文可知它此处专指“猴子”。
［D］将末段第三句所述猴子合作稳定的基础由“每只猴子都感到自己未被欺骗”改为“处于野外环境（only in the wild）”，偷换原有逻辑关系。
【技巧总结】本题考查对末段信息的推理引申，将“定位法”与“排除法”相结合：严格依照原文挖掘深层次内容，并重点排查扩大讨论范围、偷换讨论对象、改变或强加逻辑关系等致命错误，由此确定［B］正确。$e25$ WHERE id = '1c45371a-40e0-55c5-8df7-b7c27dd77b12' AND exam_id = 'd8ba7d14-5305-538d-b81b-f0f7ef3db461';
UPDATE public.questions SET stem = $s26$An argument made by supporters of smoking was that ________.$s26$, explanation = $e26$［精准定位］由开篇句“怀疑者（doubters）”质疑“科学家（scientists）”的观点“吸烟致命（smoking would kill us）”可知题干中 supporters of smoking 即为文中 doubters，本题答案来源为①②③句 the doubters insisted that... That... That...。③句指出怀疑者坚称：反吸烟游说意在毁掉我们的生活方式，即人们有选择自己生活方式的自由（选择吸烟还是不吸烟）。可见［C］正确。
［命题解密］正确项［C］是第一段③句 anti-smoking lobby was out to destroy our way of life 的反向同义表述。［A］将第一段②句所述怀疑者观点“证据不确凿、科学尚不确定（evidence was inconclusive, the science uncertain）”绝对化，改为“完全不存在科学证据（no scientific evidence）”。［B］用第一段④句事实“过去几十年约 1000 万烟民过早死亡”捏造反向干扰“微不足道”。［D］对④句 Lots of Americans bought that nonsense 张冠李戴，文中 nonsense 指怀疑者的论调而非反吸烟者的说法。$e26$ WHERE id = '587ff62b-5bd7-5230-9dc2-496baecd535b' AND exam_id = 'd8ba7d14-5305-538d-b81b-f0f7ef3db461';
UPDATE public.questions SET stem = $s27$According to Bruce Alberts, science can serve as ________.$s27$, explanation = $e27$［精准定位］第二段④句指出 Bruce Alberts 观点：科学为我们的未来提供了最好的可行性指导，科学关于“人类当前行为对未来影响”的最佳判断应该被用作制定重要决策的依据。可见 Alberts 认为科学可以充当人类未来发展的指引者，［D］正确。
［命题解密］正确项［D］a guide 高度概括第二段④句 the best available guide to the future... the best judgments that science can provide 所体现的科学作用。［A］利用①句 protect 一词设置干扰，却将该句“人类应行动起来（对抗气候变暖）保护自己”篡改为“科学可以担当保护者”。［B］利用④句 judgments 一词设障，却将“科学所提供的最好判断应成为重要决策的基础”改为“科学能担当裁决者”。［C］利用④句 critical 一词设障，但 it is critical that...（……至关重要）与 critic（评论者）并无关联。
［技巧总结］第二段④句为长难句，借助 Science never... But... 可判断话义重点在转折之后，提取主干 science does provide us with the best available guide to the future，即锁定［D］。$e27$ WHERE id = '778491ae-bff1-5632-9da3-844bbed7195c' AND exam_id = 'd8ba7d14-5305-538d-b81b-f0f7ef3db461';
UPDATE public.questions SET explanation = $e28$［精准定位］所考短语前文指出：政府并未严肃对待全球变暖问题，不断要求进行更多研究，却迟迟没有拿出行动计划，即仅纸上谈兵，未采取实际行动。再结合 paralysis by analysis 的字面意思“分析导致瘫痪”，可知大概含义为“议而不决”，［A］正确。
［命题解密］正确项［A］中 Endless studies 是原文 continue to press for more research 的同义表达，是对 analysis 的正确解读；kill action 是对原文 don't take global warming seriously... Instead of a plan of action 的概括，符合 paralysis 内涵。
［B］将 continue to press for more research（过度研究，贬义）曲解为 careful investigation（仔细调查研究，褒义），改变作者态度，并添加无关信息 reveals truth（揭示真相）。［C］将互为对立的 more research 和 a plan of action 揉杂到一起，且“谨慎计划”与原文拖延不作为的态度不符。［D］与作者批判“只研究不行动”的贬义立场完全相反，属于反向干扰。$e28$ WHERE id = '063352eb-625a-57b1-9165-2e313491be73' AND exam_id = 'd8ba7d14-5305-538d-b81b-f0f7ef3db461';
UPDATE public.questions SET explanation = $e29$［精准定位］末段③句指出，如果政府（the Administration）不行使立法动议权（take the legislative initiative），国会就应该帮助政府制定保护措施。④句举例，某参议员提出的一项法案（bill）就是很有希望的开端。可见，作者认为政府应当采取立法措施，［D］正确。
［命题解密］正确项［D］是末段③句中隐含的作者建议的提炼，Take some legislative measures 是对原文中 take the legislative initiative 的同义改写。［A］从末句 it is crucial that those new plants be environmentally sound（新发电厂应对环境无害）主观推出“援助修建更清洁的发电厂”，文中并未提及提供援助。［B］利用常识“提高公众环保意识”设置干扰，并非本文作者的关注点。［C］把①句作者让步承认“我们需要推进研究”当作作者向政府发起的建议，而作者在第四段已对“不断推进研究却不采取行动”的做法进行批判。
［技巧总结］末段建议隐藏于更宽泛的人称代词 we 与 if 引导的条件让步从句之中。分清①句让步承认已有行为、转折之后提出实质建议，并结合③句反向理解即可锁定［D］。$e29$ WHERE id = '140ab66a-6839-590e-9580-cbd38b13281e' AND exam_id = 'd8ba7d14-5305-538d-b81b-f0f7ef3db461';
UPDATE public.questions SET stem = $s30$The author associates the issue of global warming with that of smoking because ________.$s30$, explanation = $e30$［精准定位］作者指出曾经就“吸烟问题”，科学家的警告遭到了怀疑者的反驳，且政府在很大程度上置身事外，结果导致大量烟民早亡。如今在全球变暖问题上又出现类似令人担忧的情形：科学家的警告再次遭到怀疑者的反驳，且政府尚未认真对待。作者在末段提出建议：立即采取立法行动，遏制全球变暖。可见，作者把吸烟问题看作前车之鉴，警示人们不要在全球变暖问题上重蹈覆辙，［B］正确。
［命题解密］正确项［B］恰当概括了本文作者的写作意图：通过反复类比“吸烟问题”，就“全球变暖问题”反驳怀疑者、表明对政府现有做法不满、并提出可行建议。
［A］从首段 the government should stay out of the way 和第四段 advisers still don't take global warming seriously 得出两个问题都被政府忽视，但错误有二：一、政府并非完全忽视全球变暖问题，negligence 不够准确；二、作者意图并非仅指出政府忽视，未能体现“以史为鉴”的真正目的。
［C］在“吸烟问题”和“全球变暖问题”之间强加因果关系，实际上两个问题在文中是类比说明关系。
［D］源自第二、三段提及“全球变暖日益严重”，但文中并未提及吸烟问题的现状变得更糟。
［技巧总结］本题考查贯穿全篇的类比论证方式。把握类比手法的作用（借已知前车之鉴警示当下新问题），即可迅速排除强加因果、局部细节及偏离主旨的选项，锁定［B］。$e30$ WHERE id = 'a1e6d2af-e9fe-5f9a-8fb9-29a9bc3fe660' AND exam_id = 'd8ba7d14-5305-538d-b81b-f0f7ef3db461';
UPDATE public.questions SET stem = $s31$Researchers have come to believe that dreams ________.$s31$, explanation = $e31$［精准定位］第一段④句引出研究者最新观点：梦是情绪调节器，梦可以被有意识地控制；随后⑤⑥⑦句引证说明这一理论，其中⑦句明确指出“这是你的梦，若不喜欢它，改变它”，可见研究者认为梦在形成过程中是可以被改变的。［A］正确。
［命题解密］［A］是对段末句的同义替换，其中 modify（to change sth slightly, usually in order to improve it）用以替换 change 非常贴切。［B］错将文意“梦可以调节情绪”颠倒为“情绪影响梦”。［C］同义替换段中③句 disguised shadows of our unconscious desires and fears，但这是 Freud 的理论，而非题干中 Researchers 的最新理论。［D］同义替换段中③句 the random byproducts of the neural-repair work，但这是 20 世纪 70 年代 neurologists 的观点，而非当今研究者的观点。
［技巧总结］今昔对比、人物观点为常设题点。解答时先弄清题干考查的是哪一阶段的观点（本题“have come to believe”指向现今研究者），再排除因果倒置的［B］与张冠李戴的［C］、［D］，锁定［A］。$e31$ WHERE id = '8fc74b61-558f-50bc-951e-b5ccf3e9901d' AND exam_id = 'd8ba7d14-5305-538d-b81b-f0f7ef3db461';
UPDATE public.questions SET stem = $s32$By referring to the limbic system, the author intends to show ________.$s32$, explanation = $e32$［精准定位］根据题干关键词 limbic system 定位到第二段③句。该句以 But 开始，因而应与②句一起理解：在快速动眼睡眠期（做梦活跃期），脑边缘系统（“情绪大脑”）异常活跃，前额皮层（“理智脑”）相对平静；而②③句旨在说明①句“大脑成像技术支持上述理论（即梦是情绪调节器，可以被控制）”；同时④句引用专家之言说明梦对情绪的影响，再一次说明梦与情绪的关系。因此，［C］正确。
［命题解密］正确项是对该段主旨句中 this view（即首段所述“情绪调节论”——梦与情绪强烈关联）的正确阐述。［A］将③句中描述脑边缘系统在做梦过程中的活跃度错解为“表述脑边缘系统的功能”。［B］将②句“意在说明 REM 睡眠时期是做梦高发期”错解为“用以说明 REM 的机制”。［D］借助③句中 prefrontal cortex 设障，但它并非用来说明前额皮层与边缘系统的区别，而只是表明前额皮层在做梦时处于休息状态。
［技巧总结］引证常为写作目的题题点。解答时采取“双跳”技巧：跳出引证细节本身，回归段落/文章主旨——［A］、［B］、［D］均滞留于局部细节，唯有［C］扣合“梦与情绪的关联”主旨。$e32$ WHERE id = 'e3235ea1-b9c9-5ba9-bef1-5dcf0216e5d0' AND exam_id = 'd8ba7d14-5305-538d-b81b-f0f7ef3db461';
UPDATE public.questions SET stem = $s33$The negative feelings generated during the day tend to ________.$s33$, explanation = $e33$［精准定位］第三段②句指出：“多数人入睡早期易做噩梦而睡醒前易做美梦”，这表明做梦能消除白天的不良情绪，即白天的不良情绪在入睡早期的噩梦中出现，［D］正确。
［命题解密］题干+正确项是对②句 more bad dreams early in the night... working through negative feelings generated during the day 的同义改写。
［A］错将②句中 working through negative feelings（化解不良情绪）篡改为 aggravate（加重，使恶化），反向曲解。［B］将②句中“不良情绪通过前半夜噩梦向睡醒前好梦的转变得以消除（bad dreams... progressing toward happier ones）”偷换概念为“不良情绪转变为好梦（negative feelings... develop into happy dreams）”。［C］将②句“不良情绪在（噩）梦中出现”扭曲为 persist till the time we fall asleep（“一到睡着就没了”）。
［技巧总结］第三段话义重心落于②句“梦中如何调节情绪”。按照“题干+正确项”契合核心句与“梦化解情绪”主旨的原则，排除反向曲解的［A］、偷换概念的［B］和扭曲语义的［C］，最终锁定［D］。$e33$ WHERE id = 'cca2c495-4887-5971-a02d-9ace6a3c5b0c' AND exam_id = 'd8ba7d14-5305-538d-b81b-f0f7ef3db461';
UPDATE public.questions SET stem = $s34$Cartwright seems to suggest that ________.$s34$, explanation = $e34$［精准定位］第四段②句明确指出 Cartwright 观点：人们可以有意识地控制噩梦重现。再根据意群信息，②句旨在引证①句“梦调节情绪这一过程（即做梦）未必是无意识的”。由此可知，［D］正确。
［命题解密］正确项是对第四段②句的合理推断，是①句的同义替换，其中 may not entirely belong to the unconscious 对应 need not be left to the unconscious。
［A］错将④句中 try to wake up just enough to control its course（争取及时醒来以控制梦的进程）定性为“及时醒来对摆脱噩梦至关重要（essential to the ridding of bad dreams）”。［B］错将④句中想象（visualize）的对象“噩梦的另一种结局方式（how you would like it to end instead）”偷换为“噩梦本身（bad dreams）”。［C］错将①句“梦可以有意识地加以改变（need not be left to the unconscious）”反向曲解为“应该让梦自然推进”。$e34$ WHERE id = '4beb5055-d3dd-546e-a094-f44b501f2f70' AND exam_id = 'd8ba7d14-5305-538d-b81b-f0f7ef3db461';
UPDATE public.questions SET explanation = $e35$［精准定位］第五段④⑤句明确指出偶尔做噩梦的人（the rest of us 指代“除掉那些长期做噩梦者之外剩下的人”）可安心睡觉或做（噩）梦，因为大脑可以自动消除不良情绪，第二天梦醒后心情都会不错。换言之，Cartwright 建议偶尔做噩梦的人可以照常生活，［A］正确。
［命题解密］正确项是对该段末两句的概括表达，其中 Lead your life as usual 是对 Sleep — or rather dream — on it 的合理概括。
［B］将原文所述“寻求专家帮助的对象——那些长期受噩梦折磨的人”篡改为“偶尔做噩梦的人”。［C］错将有意识控制的对象由 recurring bad dreams（反复上演的噩梦）转变为 sometimes... bad dreams（偶尔噩梦）。［D］是对第五段②句中 anxiety 的无端捏造，该词主要用以说明人们噩梦不断的原因，并未用于传达 Cartwright 对偶尔噩梦者的建议；且 Cartwright 并未提到避免焦虑。
［技巧总结］对比处常设题点，重在理清比较对象与比较内容。第一步掌握④句 the rest of us 指代“偶尔做噩梦的人”；第二步对比③句“寻求专家帮助”针对长期噩梦者，⑤句 Sleep — or rather dream — on it 针对偶尔噩梦者；最后，对号入座，敲定正确答案［A］。$e35$ WHERE id = 'd3a0107f-ddcb-57da-9045-42a5c6e77887' AND exam_id = 'd8ba7d14-5305-538d-b81b-f0f7ef3db461';
UPDATE public.questions SET stem = $s36$According to McWhorter, the decline of formal English ________.$s36$, explanation = $e36$［精准定位］首段指出语言学家 McWhorter 认为正式英语的衰落源于 20 世纪 60 年代反文化运动的胜利；第二段转折指出，McWhorter 并非又一次抨击教育退步，他把语言变迁视为自然历史过程，例如“whom”的逐渐消失与古英语词尾变化消失一样自然、无可厚非。故［B］正确。
［命题解密］正确项［B］准确对应第二段②句 he sees the gradual disappearance of “whom”... to be natural and no more regrettable than the loss of the case-endings of Old English 所体现的语言演变观。
［A］利用第五段“proposes no radical education reforms”和“inevitable”杂糅干扰，原文并未说正式英语衰落在激进教育改革中不可避免。［C］将第一段“反文化运动导致正式英语衰落”的因果关系倒置为“正式英语衰落引发了关于反文化运动的争议”。［D］同样因果倒置并无中生有，原文并未说正式英语衰落改变了 60 年代的公众态度。$e36$ WHERE id = '13b4134a-481b-5555-a058-22f2f176a13f' AND exam_id = 'd8ba7d14-5305-538d-b81b-f0f7ef3db461';
UPDATE public.questions SET stem = $s37$The word 'talking' (Line 5, Para. 3) denotes ________.$s37$, explanation = $e37$［精准定位］第三段④句意为：在口语和书面语中，talking 胜过 speaking，“自然发挥（spontaneity）”胜过“精雕细琢（craft）”。talking 与“自然发挥”对应，speaking 与“精雕细琢”对应；结合全文“正式英语衰落”及本段“60 年代后追求自然随性”的主旨可知，talking 指代“非正式”，［D］informality 正确。
［命题解密］［A］modesty 利用②句 modestly（较少地）形近干扰，与语义无关；［B］personality 源自①句 personal，侧重个人化而非文体上的“非正式”；［C］liveliness 仅对应③句现代诗歌特点，均不能概括口语和书面语中与“正式演说”相对的 talking。$e37$ WHERE id = '20f39fd6-51a1-50aa-8e55-c0c3af8c7332' AND exam_id = 'd8ba7d14-5305-538d-b81b-f0f7ef3db461';
UPDATE public.questions SET explanation = $e38$［精准定位］第四段④句 He is not arguing... 反向暗示 McWhorter 观点：不认同“讲话不规范会妨碍准确思考”，即说话方式和逻辑思维并无必然关联，［A］正确。
［命题解密］［A］是对第四段末句的同义表达，logical thinking 和 the way we talk 分别对应文中 think straight 和 talk proper。［B］中 more expressive than... 将文中的“同级比较”改为“比较级”，与段落主旨“所有语言都具备强大的表达能力”相悖。［C］将比较的内容 expressive 偷换成 entertaining，偏离段落论述中心“语言的表达力”。［D］中 can best... 将文中的“同级比较”改为“最高级”，与［B］一样违背 McWhorter 对语言表达力的观点。
［技巧总结］题干主体信息有限的判断题可借选项特征突破：［B］、［C］、［D］均强行比较“标准英语 vs 非标准英语”的优劣高低，而原文强调“所有语言变体均具备强大表达力”，且第四段②句 less clear 正暗示“说话方式不影响逻辑思维”，从而锁定［A］。$e38$ WHERE id = 'b4f5f690-bd98-54b2-a90e-19a1cd230347' AND exam_id = 'd8ba7d14-5305-538d-b81b-f0f7ef3db461';
UPDATE public.questions SET stem = $s39$The description of Russians' love of memorizing poetry shows the author's ________.$s39$, explanation = $e39$［精准定位］第五段②句“McWhorter... grieving over the loss of something beautiful more than useful”以及末句“A shame, perhaps, but probably an inevitable one”暗示，在“正式英语衰落”这一问题上，作者与 McWhorter 均流露出惋惜之情；由此可见，作者描述俄罗斯人热爱背诵诗歌，旨在赞赏他们为珍视和传承本国传统语言文化所作的努力，故［B］appreciation of their efforts 正确。
［命题解密］［A］将“俄罗斯人深爱自身语言（a deep love for their own language）”偷换为“作者对他们语言的兴趣”；［C］仅抓 carry large chunks of memorized poetry 过度推断为“钦佩记忆力”，脱离作者叹惋语言传统失落的主旨；［D］针对的是意大利演讲者对英语母语者显得守旧（seem old-fashioned to most English speakers），且态度主体张冠李戴。$e39$ WHERE id = 'ba6d4823-bf77-5ff8-8fa0-f019e61f7de8' AND exam_id = 'd8ba7d14-5305-538d-b81b-f0f7ef3db461';
UPDATE public.questions SET stem = $s40$According to the last paragraph, "paper plates" is to "china" as ________.$s40$, explanation = $e40$［精准定位］结合第三段及全文对 speaking（正式、精雕细琢、富有艺术修辞美感）与 talking（日常随性、实用交际）的对比，以及第五段“loss of something beautiful more than useful. We now take our English ‘on paper plates instead of china’”可知，paper plates（纸盘）重在实用功能性，china（瓷器）重在精美艺术性，因此“paper plates 之于 china”相当于“functional 之于 artistic”，［C］正确。
［命题解密］［A］“temporary（暂时的）之于 permanent（永久的）”未扣住原文“beautiful more than useful”的核心对比维度；［B］“radical（激进的）之于 conservative（保守的）”与纸盘、瓷器的属性无关；［D］“humble（卑微的）之于 noble（高贵的）”强调地位高低，偏离“实用性 vs 美感/艺术性”的类比主旨。$e40$ WHERE id = 'c0286e0a-a958-578d-8206-efade21b89df' AND exam_id = 'd8ba7d14-5305-538d-b81b-f0f7ef3db461';
UPDATE public.questions SET explanation = $e41$［定位/考点］上下文衔接 + 逻辑阐释。正确率：39%。
［解题思路］空格位于第二段与第四段之间。第二段提出核心问题：“省长们都在抱怨医疗预算飙升，其中增长最快的是药品费用（the fastest-growing component of which are pharmaceutical costs）”；第四段以“What to do?”转入对策讨论。由此推知，［41］仍属于“阐释问题”部分，应围绕“药品费用飞涨”进行例证、引证或原因剖析。［E］项首句引用加拿大卫生信息研究所数据，指出自 1997 年以来处方药费用增速是整体医疗支出的两倍，随后三句剖析药费飞涨的三大原因，与第二段形成“提出问题—数据佐证—分析原因”的严密逻辑，故［E］正确。
［错项排除］［D］项虽也继续阐述医疗费用问题，但其重心落在“医疗费用增速快于政府财政收入”，未紧扣第二段关键词“药品费用（pharmaceutical costs）”，且“政府收入”在上下文均未涉及；其余选项［A］/［B］/［C］/［F］/［G］均已进入讨论“全国性药品机构”方案阶段，置于“What to do?”之前明显逻辑倒置。$e41$ WHERE id = '033bd47d-d80d-5052-a69c-ab90898e3ece' AND exam_id = 'd8ba7d14-5305-538d-b81b-f0f7ef3db461';
UPDATE public.questions SET explanation = $e42$［定位/考点］关键词复现 + 代词指代。正确率：87%。
［解题思路］空格前第四段提出专家建议：“成立全国性药品机构（create a national institution）”，工作对象是 Ottawa（联邦政府）与各省合作；空格后第六段首句转折指出：“But ‘national’ doesn't have to mean that. ‘National’ could mean interprovincial...”（但“全国性”不必是那个意思，也可以指各省联合）。这里的引号词“national”及指示代词“that”明确要求［42］给出对“national”的另一种（即联邦与省联合的）解读。［C］项首句设问“What does ‘national’ mean?”，随后明确指出 Romanow 与 Kirby 建议建立类似近期成立的全国卫生委员会那样的“联邦—省联合机构（federal-provincial body）”，恰好成为第六段 that 所指对象，形成无缝转折，故［C］正确。
［错项排除］［A］/［F］/［G］均未解释“national”的含义，无法与第六段首句“doesn't have to mean that”构成指代衔接；［B］与［D］/［E］同样缺少与“federal-provincial”对应的语义枢纽。$e42$ WHERE id = 'fb86999b-54d7-5945-b9f0-9939f17c3510' AND exam_id = 'd8ba7d14-5305-538d-b81b-f0f7ef3db461';
UPDATE public.questions SET explanation = $e43$［定位/考点］上下文衔接 + 篇章并列逻辑。正确率：12%。
［解题思路］空格前第七、八段论述建立全国性药品机构的好处（与制药商议价以获得更低价格）；空格后第十、十一段转入“阻碍与阻力”：部分省份（尤其是魁北克和阿尔伯塔）不愿配合，导致该构想停滞不前。因此［43］既可能继续补充机构好处，也可能引出推进过程中的阻力。［G］项指出“制药公司当然会强烈抗议”，因为它们更喜欢分散的买家以便游说施压，并利用就业转移威胁各省；这既顺承第七段“negotiate better prices... with drug manufacturers”（“Of course”暗指制药商必然反对），又与第十、十一段“某些省份不合作”构成阻力来源的两大并列面，故［G］正确。
［错项排除］［A］项虽也提及魁北克拒绝加入全国性机构，看似与下文相关，但其首句重点在分析魁北克抵制的“地方保护主义意识形态”原因，而第十段末句才首次引出“Predictably, and regrettably, Quebec refused to join”这一事实；按行文逻辑应先陈述事实再分析原因，若置于［43］则与第十段逻辑颠倒。其余选项［B］/［C］/［D］/［E］/［F］均无法衔接“议价—制药商反击—省份阻力”的链条。$e43$ WHERE id = 'e6216d33-0262-55b4-979c-bfb69eaf65a1' AND exam_id = 'd8ba7d14-5305-538d-b81b-f0f7ef3db461';
UPDATE public.questions SET explanation = $e44$［定位/考点］上下文衔接 + 因果承接。正确率：29%。
［解题思路］空格前第十一段刚剖析完某些省份（特别是魁北克和阿尔伯塔）不愿与联邦合作、只想要更多无附加条件联邦拨款的原因；空格后第十三段转向给各省长提出具体建议（选择性引用 Romanow 报告，应该读读他对药品的建议）。［F］项以“So”引出因果顺承结论：“因此，如果各省想全权主导医疗事业，就应证明自己能办好，先从建立省际药品清单开始，消除重复、节省行政开支、避免各省被逐个击破并争取更低药价。”其中“if the provinces want to run the health-care show”精准概括第十一段各省拒绝联邦干预的态度，“provinces”呼应第十三段的“Premiers”，衔接极度顺畅，故［F］正确。
［错项排除］［A］项内容重复了第十一段“魁北克拒绝合作”的原因分析，且后两句转向介绍魁北克民情与学者倡导，偏离对各省长提出行动建议的过渡语境；［B］中的“Or they could read...”缺乏前文“they should read...”的并列铺垫，必须放在第十三段之后而非之前。$e44$ WHERE id = '3914acb0-8a74-58ae-900a-4511d27635d9' AND exam_id = 'd8ba7d14-5305-538d-b81b-f0f7ef3db461';
UPDATE public.questions SET explanation = $e45$［定位/考点］句式并列结构 + 人物观点复现。正确率：41%。
［解题思路］空格前第十三段末尾作者向省长们提出建议：“Perhaps they should read what he (Mr. Romanow) had to say about drugs: ...”；空格后第十五段继续给出行动建议：“So when the premiers gather in Niagara Falls..., they should also get cracking...”。由此可见［45］仍为作者提出的并列建议。［B］项以“Or they could read Mr. Kirby's report:”开头，与第十三段“Perhaps they should read what he had to say...”构成工整的“Perhaps they should read... / Or they could read...”并列句式，且 Romanow 与 Kirby 均在第四段同时出场提倡建立全国性药品机构，人物与核心论点完全呼应，故［B］正确。
［错项排除］［F］项虽也涉及给各省提建议，但其“So, if the provinces want to run the health-care show...”要求紧接在各省拒不配合的段落（第十一段）之后，而非 Romanow 报告引语之后；［A］、［D］、［E］、［G］均不符合第十三段与第十五段之间的建议并列结构。$e45$ WHERE id = '9c8dcfd0-bbfb-5a14-a7d2-ef421185462d' AND exam_id = 'd8ba7d14-5305-538d-b81b-f0f7ef3db461';

COMMIT;
