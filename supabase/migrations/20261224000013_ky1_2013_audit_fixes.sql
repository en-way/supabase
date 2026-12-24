-- Round 13: ky1 2013 audit fixes (strip headers/leaks, fix Q26/Q37/Q42/Q44)
BEGIN;
UPDATE public.questions SET explanation = $q$［考点提炼］动宾搭配＋上下文语义辨析。
［解题思路］首句指出人们在作单个决定时往往不善于考虑背景信息，第二句承接道：“乍一看，这似乎是一种优点，它______我们作出不受无关因素干扰的判断的能力（a strength that [1] the ability to make judgments which are unbiased ...）”。动词 grant 常构成 grant sb./sth. the ability to do sth.（赋予某人/某物做某事的能力），语义与搭配均最贴合，故［A］grants 正确。
［错项排除］［B］submits（提交，使屈服）无法与 ability 构成“赋予能力”的搭配；［C］transmits（传输信号、传播疾病或信息）和［D］delivers（递送包裹、发表演讲）均不与 ability 搭配表达“赋予某种能力”。$q$ WHERE id = '0ca0eb6d-66ee-5130-8c30-2a652a0cdd7f'::uuid AND exam_id = '6c56eb6e-75e7-54d2-a03e-3ad93fc61fa5'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文语义。正确率：25%
［解题思路］空格所在部分说明“做决定时不擅长考虑背景信息”为何看似是一种优势：使人们能做出不受________因素影响的判断。are unbiased by ________ factors 与上文“不擅长考虑背景信息（poor at considering background information）”同指，故空格部分 ________ factors 与“背景信息”语义相同，［B］external 正确。
［错项排除］［A］minor 表示“（与其他事物相比）小的，次要的”，而上下文并未提及做决定时的因素有“主要因素”、“次要因素”之分；［C］crucial、［D］objective 无法与上文 background information 形成对应，且“做决定时不受关键、客观因素干扰这种能力看似是一种优势”也与惯常认识相悖，故排除。$q$ WHERE id = '570a4111-1eb6-5d25-9bf9-6ab570147ea3'::uuid AND exam_id = '6c56eb6e-75e7-54d2-a03e-3ad93fc61fa5'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文语义＋熟词僻意。正确率：20%
［解题思路］空格句与上文为转折关系（But），说明“不能考虑背景信息”的弊端（使做决定者产生偏见）。an inability to consider the big ________ 复现首句中 poor at considering background information，即 the big ________ 与“背景信息”语义相近，big picture 指“整体情形，全局”，符合文意，故［C］picture 正确。注：picture 文中使用其僻意“（某地方、组织等的）情况，局面”。
［错项排除］［A］issue 指“人们讨论或争论的重要话题、问题”，而上文并未提及某议题或争论的问题，可排除；［B］vision 指“头脑中想象的念头或景象”或“远见卓识”，但“背景信息”既不是“头脑中宏大的念头或景象”，也不是“远见”；［D］moment 与 big 连用，表示“重大时刻”，不合文意。$q$ WHERE id = '5a93c6aa-0f21-583c-9397-5428d57cf09e'::uuid AND exam_id = '6c56eb6e-75e7-54d2-a03e-3ad93fc61fa5'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文逻辑。正确率：85%
［解题思路］上文句介绍 Simonsohn 博士的观点：不能考虑全局会导致做决定者受经手的日常信息样本的影响而产生偏见，本句“法官在几次轻判后重罚下一位被告”为具体的例子，恰能论证“因经手的日常信息样本而产生偏见”这一观点，故空格句与上文为例证关系，［D］For example 符合文意。
［错项排除］［A］Above all 指出所述内容中最重要或特别的一点（most important of all / especially），表强调，但空格句与上文并未列举多方面内容，不存在语义轻重的对比；［B］On average 表示“综合多项数值所得出的平均数值或水平”，而空格句“法官判案”为单个例子，而非综合多方得出的结果；［C］In principle 或表示“某事在理论上可行，但尚未得以实践”，或表示“大体上，基本上（in general but not in detail）”，但空格后 he theorized that ... 表明空格句为 Simonsohn 提出的理论，并非论述某事在理论上的可行性，“法官判案”亦不是对某事的总结，故排除。$q$ WHERE id = '76d9edc9-5a41-55f8-9267-61508d996cf9'::uuid AND exam_id = '6c56eb6e-75e7-54d2-a03e-3ad93fc61fa5'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文语义＋形容词用法。正确率：38%
［解题思路］空格所在部分 ________ of appearing ... 修饰 a judge，说明法官当时的想法：________对犯罪表现得心慈手软。由空格后“他在多次轻判（强制社区服务）之后更可能对下一位被告加重刑罚（送入监狱）”可推知，法官应该是“担心会被认为‘对犯罪宽容’，所以才加重对下一位被告的处罚”，故空格处应表示“担心、忧虑”的语义，［B］fearful 符合文意。
［错项排除］［A］fond (of) 表示“喜爱（做某事，尤指长期喜爱的事物）”或“喜欢（做令人不快的事）”；［C］capable (of) 表示“有能力或才能做某事”，此两项均与文意相悖。［D］thoughtless 表示“未考虑到自身言语或行为的可能影响（not caring about the possible effects of your words or actions）”，常用作定语或用于 it is thoughtless of sb. to do sth. 结构中，如：a thoughtless remark（轻率的言论），而此处“对犯罪表现得心慈手软”是法官主观上有所顾虑而不希望发生的事情，而不是其未考虑到的事情，故排除。$q$ WHERE id = 'bf4d0591-0b29-5078-a590-919819abeb02'::uuid AND exam_id = '6c56eb6e-75e7-54d2-a03e-3ad93fc61fa5'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］句内语义＋固定搭配。正确率：41%
［解题思路］空格处介词表明“心慈手软（soft）”与“犯罪（crime）”之间的关系，“心慈手软”是种态度，“犯罪”是种行为，故空格词应能引出对某行为的态度，即“对犯罪心慈手软”，be soft on sth. / with sb. 为固定搭配，指“对……同情的，心肠软的”，故［D］on 符合文意。
［错项排除］［A］in 可表示方位、时间或状态等，还可表示某事完成或发生的方式，如：We waited in silence.（我们静静地等候着。）；［B］for 表示对象或用途时，其后为“得到或使用……的某人/某事物”，如：I've got a present for you.（我有件礼物送给你。）；［C］to 可表示目的或意愿，还可用于描述某种行为或状态，如：It's nice to be wanted.（被人需要感觉很好。）。此三项均不能与 soft 搭配表示“对某事心慈手软”，故排除。$q$ WHERE id = '27f637dd-18ed-52b8-b34d-2d3cc26cd6ca'::uuid AND exam_id = '6c56eb6e-75e7-54d2-a03e-3ad93fc61fa5'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］句内语义逻辑＋虚拟语气。正确率：20%
［解题思路］从语义角度看，空格前“法官因害怕表现得对犯罪宽容，更可能对下一位被告加重处罚”是结果，空格后“法官已经对五六名其他被告轻判”是前提条件，故空格处应引导条件逻辑；从语法角度看，根据关键词 theorised（理论情况，是一种假设）以及句中时态（might be ... had sentenced）可判断本句为虚拟语气，选项中既能引出条件，又可用于虚拟语气的只有［A］if。
［错项排除］［B］until 表时间，但“将某人送入监狱直到他对五六位其他被告予以轻判”与文意不符；［C］though 可表让步，还可表轻微转折，用于主句后，引出补充说明，使语气变弱，但语义重点仍在主句，此处空格上下文为顺承逻辑，不存在让步或转折逻辑；［D］unless 虽表条件，但用于否定句或虚拟句时语义与 if not 相当，置入文中表示“除非他此前对五六名其他被告轻判，否则法官才会对下一名被告重判”，语义相反。$q$ WHERE id = '7f812c56-89b5-5b69-b7d7-37d99c282e63'::uuid AND exam_id = '6c56eb6e-75e7-54d2-a03e-3ad93fc61fa5'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文语义。正确率：20%
［解题思路］空格句介绍大学录取过程的面试环节：申请者的________不应取决于其他人的表现。由空格下段“9323 场 MBA 的面试结果（the results of 9,323 MBA interviews）”、“面试中决定是否录用某申请者（make a decision on whether to accept him or her）所考虑的因素”等内容可推知，此处意在说明申请者被成功录取的条件，［D］success 符合文意。
［错项排除］［A］decision 利用文中多次原词复现设置干扰，但面试结果与“申请者自己的决定”无关（而是由面试官来决定）；［B］quality、［C］status 利用面试中的常见考虑因素（申请者的个人素质、地位）设置干扰，但此处介绍的是面试结果，而非申请者的个人情况，故排除。$q$ WHERE id = 'f42579c0-a418-5daf-a5a2-bde3796e2b14'::uuid AND exam_id = '6c56eb6e-75e7-54d2-a03e-3ad93fc61fa5'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］句内语义。正确率：73%
［解题思路］空格部分 ________ randomly for ... 修饰 the few others，指“在同一天中被随机________参加面试的其他几位申请者”。本段介绍大学录取过程中的面试安排，由关键词 randomly 可推知，“其他几位申请者”与“某位申请者”在同一天参加面试是随机的，应该是随机选择的结果，［C］chosen 正确。
［错项排除］［A］found 表示“找到，发现一直在寻找的事物”，［D］identified 表示“确认身份、属性、特点”或“发现某物或其本质”时，均有明确的目的性，与 randomly 所体现的随机性相悖；found 还可表示“（意外或偶然地）碰到（to discover sb./sth. unexpectedly or by chance）”，虽包含偶然性，但申请者显然不是被“偶然碰到或发现”的，而是经历了“提交申请→被挑选→安排面试时间→参加面试”的过程；“被随机研究”与“大学录取中的面试安排”这一主题无关，排除［B］studied。$q$ WHERE id = '56cf5d05-da94-5245-9306-87fbb0a50ceb'::uuid AND exam_id = '6c56eb6e-75e7-54d2-a03e-3ad93fc61fa5'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文语义＋形容词辨析。正确率：18%
［解题思路］由空格上文 In theory（理论上，暗示事实并非如此）与空格前转折连词 but 可知，Simonsohn 认为实情与理论情形不同，即实情并非是“一位申请者的成功不取决于同一天内被随机抽取的其他申请者”，且下文“一位申请者的分数确实会受到之前的人的得分的影响”印证了其观点，故空格处应表示“不同”，［A］otherwise 符合文意。注：otherwise 文中用作形容词，意为 other than supposed; different。
［错项排除］［B］defensible 意为“（意见、想法或行动等）合理的，说得过去的”，［D］exceptional 侧重“不同寻常、罕见（unusual and likely not to happen often）”，但“认为事实是合理的或不同寻常的”无法与上文的理论情形构成转折逻辑；［C］replaceable 侧重“可替换性、可替代性”，强调并非必不可少，用于此处不合文意。$q$ WHERE id = 'dd6e3c40-3aa7-57ee-8fe3-40d0d298744b'::uuid AND exam_id = '6c56eb6e-75e7-54d2-a03e-3ad93fc61fa5'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文语义＋动宾搭配。正确率：85%
［解题思路］空格处考查“招生人员（admissions officers）”与“MBA 面试（MBA interviews）”之间的关系。不难看出，招生人员是面试的组织者，应该负责“实施面试”，下文也介绍了他们在面试中是如何操作的，只有［C］conducted 符合文意。
［错项排除］［A］inspired 指“鼓舞某人”或“（使）某人产生（某种感情或反应），激起”，［B］expressed 表示“通过话语、表情或行动来表达想法、情绪等”，但“被招生人员所鼓舞的面试”与文意不符，interviews 也不是某种感情、反应或想法，可排除此两项；［D］secured 表示“使某物安全，保护某物”或“（尤指经过努力而）获得，得到某物”，但“面试”是针对“入学申请者”，而非由“招生人员”得到，“被招生人员保护”也不合文意。$q$ WHERE id = '2cfc90d1-0252-535f-8669-0040becf8de6'::uuid AND exam_id = '6c56eb6e-75e7-54d2-a03e-3ad93fc61fa5'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］句内语义＋动词辨析。正确率：20%
［解题思路］空格句指出：面试官按照一到五级来________申请者。由本句关键词“一到五级（on a scale of one to five）”及下文句“该分数（The scores）”的语义回指功能可推知，此处是在介绍面试官对申请者的评分等级，［B］rated 符合文意。
［错项排除］［A］assigned 表示“分配（某物），分派（工作、任务等）”，由上下文可知，面试官是对申请者进行面试，而非给申请者分配工作或任务；［C］matched 表示“找相称（或相关）的人（或物），配对”或“与……相匹敌，不相上下（to be as good, interesting, successful, etc. as sb./sth. else）”，常用于 match sb./sth. to/with sb./sth. 或 match sb./sth. 结构中，而文中既不是将申请者与不同等级进行匹配（此时需用 match applicants to/with five levels），也不是比较面试官与申请者的高下；［D］arranged 接表示事物的名词作宾语（sth.），如表示“安排某人做某事”需要用 for sb. to do，文中空格后为 applicants，语法上不合要求，且“按照一到五的等级来安排申请者”亦无法体现评分等级。$q$ WHERE id = '841b1373-03ec-59a0-a540-6d5204fed222'::uuid AND exam_id = '6c56eb6e-75e7-54d2-a03e-3ad93fc61fa5'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］固定搭配。正确率：90%
［解题思路］由空格后 into consideration 可知，本句指出“这一分级考虑到了多方因素”，只有［C］took 能以物（This scale）做主语，且与 into consideration 构成固定搭配，表示“把……考虑在内”，故为正确项。
［错项排除］［A］put 虽可与 into consideration 搭配，但 put sth. into consideration 通常表示“某人将某事纳入考虑范围内”，而此处主语为 The scale，可排除；［B］got、［D］gave 均可与 consideration 构成动宾搭配，如：They've got no consideration for others.（他们一点都不为别人着想。），We would have to give serious consideration to banning it altogether.（我们将不得不认真地考虑全面禁止这种情况。），但无法与 into consideration 构成合理搭配，故排除。$q$ WHERE id = 'ef665076-ae1f-562c-a223-d6b25bf91eb2'::uuid AND exam_id = '6c56eb6e-75e7-54d2-a03e-3ad93fc61fa5'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文逻辑。正确率：70%
［解题思路］空格句“该分数________与申请者在 GMAT 测试中的分数一起作为决定是否录用该申请者的考虑因素”与上文“面试官会对申请者按照 1 到 5 级来评分”均是对 MBA 录取过程的介绍（面试评分辅以 GMAT 分数→决定是否录用），两句间存在顺承逻辑，［B］then 符合文意。
［错项排除］［A］instead 意为“代替；反而（in the place of sb./sth.）”，表取舍；［D］rather 也可表取舍，用于提出不同或相反的观点，常用于 not ... but rather 结构中；还可做程度副词，修饰形容词或副词，表示轻微的批判、失望或惊讶等，如：The instructions were rather complicated.（这些说明相当复杂。）；但空格上下文之间并非取舍逻辑，空格处也不是意在说明程度，故排除此两项。［C］ever 常用于疑问句、否定句、if 从句中，表示“在任何时候，从来（at any time）”，如：Do you ever wish you were rich?（你曾希望过自己很富有吗？）；或用于比较结构中以加强语气，表示“比以往任何时候，曾经”，如：It was raining harder than ever.（当时下着前所未有的大雨。）；空格所在句为陈述句，且无比较结构，语义与语法均不合要求，故排除。$q$ WHERE id = '429446f1-b2de-503d-b718-e22d140190f3'::uuid AND exam_id = '6c56eb6e-75e7-54d2-a03e-3ad93fc61fa5'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文语义＋动词用法。正确率：60%
［解题思路］空格句说明 GMAT 这种标准化测试，由关键词 exam、out of 800 points 可知，空格处与考试得分有关，应该是说明该测试的评分标准（从 800 的总分中________），选项中可以表示“评分、得分”的只有［C］marked，此处表示“按照 800 的总分评出考试成绩”。
［错项排除］［A］selected 表示“从……中挑选”时，常用 select A out of B，其中 A 和 B 为同质事物，而文中 a standardised exam 与 800 points 并非同质事物；［B］passed 与［D］introduced 虽可与 exam 连用，表示“通过考试、引入/介绍考试”，但无法与空格后内容 out of 800 points 连用。$q$ WHERE id = 'd1637b53-581a-53c1-8550-521d847ef660'::uuid AND exam_id = '6c56eb6e-75e7-54d2-a03e-3ad93fc61fa5'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］句内逻辑语义。正确率：50%
［解题思路］本句介绍 Simonsohn 的研究发现：在面试中，如果前一位面试者比他/她________一位的得分高 0.75，则下一位的分数会________平均 0.075 分。首段 Simonsohn 的理论指出，法官因害怕对犯罪表现得过于心慈手软，如果他在一天中已经对五六名被告轻罚，那么就更可能对某人重罚。由主旨一致性可知，Simonsohn 的研究发现应与其理论一致，故面试中的得分应该是在前几位都很高的情况下，下一位的分数才会变低，故此处应该是“前一位面试者比他/她前面的得分高 0.75”，［D］before 符合文意。
［错项排除］［A］below 与［C］above 表示方位、位置（在……之上/之下）或数目、数量、水平、年龄等（超过/低于），不合文意；［B］after 与文意相悖。$q$ WHERE id = '13d4bf00-a10c-5c7a-8a57-30f7c3205a41'::uuid AND exam_id = '6c56eb6e-75e7-54d2-a03e-3ad93fc61fa5'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文语义＋动词辨析。正确率：90%
［解题思路］空格处说明申请者的分数受到的影响：平均________0.075 分。由上题分析及下文关键词 such a decrease（这种减少）的语义回指功能可知，此处表示分数的减少、降低，［D］drop 符合文意。
［错项排除］［A］jump 表示“数量、水平、价格、程度等暴涨，激增”，与文意相反；［B］float 表示“在水上漂流，浮动”或“声音、香味等的飘动”或“货币汇率的浮动”，不合文意；［C］fluctuate 表示“大小、数量、质量等的波动，起伏不定”，是波浪线型变化，而非单向的向上或向下变化，故排除。$q$ WHERE id = '89095817-d910-5f42-9424-3126275c702b'::uuid AND exam_id = '6c56eb6e-75e7-54d2-a03e-3ad93fc61fa5'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文语义。正确率：25%
［解题思路］根据上文，后一位申请者的分数被无端降低了 0.075。本句转折，指出 0.075 虽然听起来很少，但需要多出 30 分的 GMAT 成绩来________其影响。面试分数降低，GMAT 分数提高，这是两相相抵的过程。［B］undo 指“抵消其影响”，符合文意。
［错项排除］［A］achieve 侧重“成功完成某事或取得好的结果”，［C］maintain 侧重“维持现状、保持水平或速度”，但“达到、维持面试分数降低这一影响”均与文意相悖；［D］disregard 表示“不理会，忽视；轻视（to not consider sth.; to treat sth. as unimportant）”，但仅仅“忽视、无视面试分数降低的影响”并不需要 GMAT 成绩高出 30 分，故排除。$q$ WHERE id = '16ff7fca-aa23-5918-bb64-238647aea2ac'::uuid AND exam_id = '6c56eb6e-75e7-54d2-a03e-3ad93fc61fa5'::uuid;
UPDATE public.questions SET explanation = $q$［精准定位］第一段①句指出“过半广告预算被浪费”；②③句进而作解“互联网时代，这部分被浪费的预算可大幅减少，因为企业（即广告商）可根据用户网上所搜、所点及所说向潜在客户发送行为广告”。由此可见，互联网行为广告能够帮助广告商省钱。故［D］lower their operational costs 正确。

［命题解密］题干＋正确项［D］是对②③句的最有力概括。

［错项排除］［A］provide better online services 根据第一段③句“投放给最有可能购买的潜在客户（at those most likely to buy）”以及第二段①句“人们很高兴被投放行为广告”捏造，但前者旨在说明“行为广告具有针对性（从而有效减轻广告费用）”，后者意在指出“广告商太过武断地认为客户收到行为广告会很开心”；［B］ease competition among themselves 由第二段①句 a quarrel ... advertisers 捏造出争斗缓和，且错将第一段②句 fraction“部分”视为 friction“竞争”，段中并未提及广告商竞争；［C］avoid complaints from consumers 与第二段“消费者因感到隐私被侵犯而与广告商产生矛盾（a quarrel）”恰恰相反，原文并未说明行为广告能够避免消费者投诉。

［技巧总结］细节推理题的解答关键：先借助题干关键词定位，再借助定位信息与上下文关联找寻与之匹配的正确项。如本题，由题干 “behavioural” ads 定位至③句，而该句仅谈及“广告商可以投放行为广告”而未谈及“投放行为广告能够帮助广告商做什么”，由此需上行追溯其他句以把握句群语义逻辑关联：广告浪费钱（首句）→ 互联网能省广告费（②句）→ 互联网行为广告能瞄准目标客户（③句），不难推断，行为广告能帮广告商省钱。$q$ WHERE id = '7933b377-e798-5422-a51a-04713b5bd39e'::uuid AND exam_id = '6c56eb6e-75e7-54d2-a03e-3ad93fc61fa5'::uuid;
UPDATE public.questions SET explanation = $q$［精准定位］第四段指出：大法官表示允许亚利桑那州警察对疑似非法移民者进行法律身份核查。可见，大法官认同各州在移民执法问题上的合法角色，［C］States' legitimate role in immigration enforcement 正确。
［命题解密］［C］中 States' legitimate role 和 immigration enforcement 分别对应句中 Arizona police would be allowed to 和 verify the legal status。
［错项排除］［A］把第四段句“对法官之所以同意各州有权核查移民身份的解释，即国会希望各州与联邦在移民问题上合作”曲解为“法官认同国会有权干预执法”。［B］利用第四段暗含之意“法官支持国会意愿”干扰，但句后半句“国会鼓励联邦与各州在移民问题上能共享信息”与“对信息保密”矛盾；其次选项将文中“移民事务相关信息”缩小为“移民者信息”。［D］利用全段总基调“认可州执法权”干扰，但“独立于联邦法之外”属臆造内容，违背上下文对宪法“联邦法优先于州法”的强调。
［技巧总结］针对段落内容的细节题通常选项信息繁多，可以先进行纵向对比分析，把信息化整为零，分别比对原文。本题的选项共涉及三个主体：（1）国会、（2）联邦官员、（3）各州；而题干锁定的句子仅提及“州警察”，故可以锁定答案的主体为“各州”。其次在文中寻找各主体的对应行为：（1）设想联邦和各州在移民执法上能合作、（2）被国会鼓励和各州同事分享信息、（3）被法官允许盘查疑似移民身份、（4）被国会鼓励与联邦合作。很明显只有第三项（［C］）能与题干信息“大法官认可”对应，其余项实质上是国会认可的内容。$q$ WHERE id = '03c9bfb6-6cac-5003-a727-48861e9310fb'::uuid AND exam_id = '6c56eb6e-75e7-54d2-a03e-3ad93fc61fa5'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］代词指代＋上下文衔接。
［空格推测］由空格后句 This is a shame—the community should be ... 以及 creative destruction 可推知空格处介绍了某一具有创新性、颠覆性的事件，并指出社会科学界对此反应不当（原本能借此机会提升影响力，实际上却采取了相反的错误做法）。
［答案敲定］由选项分析可知，［F］为备选项。［F］第二句介绍具体事例“欧洲社科专家极力反对终止社科专用基金、拒绝有利于可持续发展的跨领域协作”，可以是 This is a shame 所批评的做法“社会科学家错误不当举措”。选项首句“尽管存在这种种因素，许多社会科学家却似乎并不愿意解决此类问题”，与空格上文“当前诸多全球问题是社会性的”存在明显转折逻辑（Despite），these factors 可指代第二段内容“社会科学家有潜能去解决全球性问题”，such problems 可指代第二段 global challenges，故敲定［F］为答案。$q$ WHERE id = '472e3c4b-dc67-529c-8295-9c57e40d4707'::uuid AND exam_id = '6c56eb6e-75e7-54d2-a03e-3ad93fc61fa5'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］代词指代＋上下文内容一致性。
［空格推测］第六段空格上下文均围绕“社科基金”（the amount of available funding、This is an adequate amount、funding）展开，可推知空格内容也应与之相关。
［答案敲定］由选项分析可知，［G］为备选项。［G］围绕“各国对人文社科领域的资金投入比例”展开，与上下文论述内容一致，空格后句 This 可回指空格中关于欧洲国家社科资金投入的情况（it is about 15%），前后衔接顺畅，故敲定［G］为本题答案。$q$ WHERE id = '031c362b-b60e-5315-af68-a5af8344d82a'::uuid AND exam_id = '6c56eb6e-75e7-54d2-a03e-3ad93fc61fa5'::uuid;
COMMIT;
