-- 2022 Kaoyan English II (ky2) Quality Audit Fixes
-- Exam ID: cc4bf627-e456-538f-87e2-4a99ebb613ed
-- Fixes: append blank to Q31,33,34,35,36; fix Q26,28,43 non-verbatim quotes; polish Q1,4,9,10,27 formatting/typos.

BEGIN;

UPDATE public.questions SET explanation = '［考点提炼］句内语义+上下文语义。
［解题思路］首句说明哈兰•科本的观点：作家总能找到时间来写作；找不到写作时间的人不可称为作家。②句（空格句）指出，对哈兰•科本而言，写作是一份______ 工作—和其他任何工作一样。从②句句内来看，破折号后内容（a job like any other）解释说明a ________ job,即空格词应说明写作的“普通/平常”。再联系①句可知，空格句意在说明写作只是一项普通工作，作家也应像其他行业的工作者一样花时间做好本职工作。综上，空格词应表示“平常的/普通的”，［B］normal正确。
［错项排除］［A］、［C］、［D］均可描述写作的特点，且［A］、［D］看似符合①句暗含之意“人们往往很难找到时间来写作；但写作应是作家的优先项/爱做之事”，但三项都与破折号后的解释说明内容不符。' WHERE id = '81548c26-9d13-54f3-a594-3946fc6d1547' AND exam_id = 'cc4bf627-e456-538f-87e2-4a99ebb613ed';
UPDATE public.questions SET explanation = '［考点提炼］句内语义+句间逻辑。
［解题思路］空格句指出，如果你像大多数作家一样，干着一份养家糊口的工作，则找到写作时间不______。随后一句则转而指出，但这不是不可能（But it''s not impossible.）。联系两句间逻辑以及常识可知句群意在说明作家在养家糊口的同时要找到时间写作“确有难处”，it''s not _________指向“有难度”，空格词应表示“容易/简单”，[D]easy正确。
［错项排除］[A]enough利用“作家需要养家糊口（to pay the bills）”得出貌似合乎逻辑的语义“作家仅仅找时间写作是不够的（还要挣钱养家）”，但从句实则表示“分工并行”（一份工作来养家；同时进行写作），且后句转折指出“但这并非不可能”，故[A]偏离文意。[B]strange / [C]wrong 填入文中表示“找时间写作不奇怪/没有错”，均无法与前后文形成合乎逻辑的语义关系。' WHERE id = 'd60d57ae-e56c-5165-a87f-d2c66610ed2c' AND exam_id = 'cc4bf627-e456-538f-87e2-4a99ebb613ed';
UPDATE public.questions SET explanation = '［考点提炼］词义分析+上下文语义。
［解题思路］空格句指出，要想让写作成为优先项，你必须______ 一些日常活动和一些自己喜欢做的事。根据 priority 含义 sth that you think is more important than other things and should be dealt with first“优先事项；最重要的事”可知，“日常活动(day-to-day activities)”和“喜欢做的事(some things you really enjoy)”位于写作之后，居于次要地位，应做出让步/牺牲。根据下文spending less time、less socialising也可进一步推测，空格词应表达“减少/牺牲/舍弃”，[B]sacrifice 正确。
［错项排除］[A]highlight 意为 to emphasize sth, especially so that people give it more attention“突出；强调；给予更多关注”，与“日常活动”等的次要地位相悖；[C]continue（继续）与[D]explore（探索）虽能与 activities 搭配，但均无法体现“让位给写作”这一优先项与次要项之间的取舍关系，故三项均可排除。' WHERE id = '485e6eb5-8889-5a5d-ab9c-81476b02607f' AND exam_id = 'cc4bf627-e456-538f-87e2-4a99ebb613ed';
UPDATE public.questions SET explanation = '［考点提炼］句内语义+上下文语义。
［解题思路］空格句指出，取决于你的“______”和“生活方式”，这可能意味着要减少花在“看电视”或“听音乐”上的时间。句内分析：your ________ and your lifestyle 应能涵盖 watching television or listening to music 等活动。句间关联：空格句中that指代上句的“Make writing a priority”，watching television or listening to music 属于 day-to-day activities and some things you really enjoy,即 your ________ and your lifestyle 应同样能体现 day-to-day activities and some things you really enjoy。综上，your ________ and your lifestyle 应表示“兴趣爱好以及生活方式”,[B]interests正确。
［错项排除］[A]relations（关系；亲属）、[C]memories（记忆力；回忆）与[D]skills（技术；技能）均既无法涵盖前文所举“看电视”“听音乐”等休闲活动，又无法体现上句的“日常活动和喜欢之事”，故均可排除。' WHERE id = 'f93e8a8d-a351-5994-918c-4e5bd814357d' AND exam_id = 'cc4bf627-e456-538f-87e2-4a99ebb613ed';
UPDATE public.questions SET explanation = '［精准定位］根据survey conducted by Harris Poll定位至第二段。该段介绍两项调查结果（...according to a survey... the survey showed）：①句指出，三分之一的美国人已经或计划在退休后继续工作；②句指出，其中有超过一半的人表示即便他们手头已有足够安享晚年的资金，也仍愿意在晚年继续工作。可见，该调查表明越来越多的美国人选择退休后继续工作，［D］正确。
［命题解密］［D］中的willing to work是对第二段②句they would be employed in their later years even if they had enough money to settle down（即便经济宽裕仍愿继续工作）的同义概括。
［A］曲解第二段②句的内容：该句指出有超过一半的人表示退休后想要继续工作，但并未提及他们的身体状况，physically fit for work在文中无据可依。［B］由第一段的threatens to upend the old workforce model捏造而来，文中并未在年老员工与年轻员工之间作对比，as active as the younger one在文中缺乏依据，亦排除。［C］one in three Americans enjoy earlier retirement曲解第二段①句的信息，文中指出三分之一的美国人打算在退休后继续工作，而非三分之一的美国人乐于提前退休。［D］既与两项具体发现的核心义相一致，也契合该调查所服务的“现象句”，故为正确项。
［技巧总结］本题题干关键词指向第二段的调查，但需结合第一段的主题句理解第二段的调查结果。第一段指出，越来越多的美国人选择退休后继续工作，这一增长趋势可能会颠覆旧有的劳动力模式。第二段紧接着引用哈里斯民调的调查数据对第一段的观点进行数据支撑。因此，正确项不仅要准确反映第二段的具体调查结果，而且要与第一段的主旨句保持高度一致，［D］完美契合这两点要求。' WHERE id = 'aec1555c-0c72-5d55-b4dd-f97e61fc5cf7' AND exam_id = 'cc4bf627-e456-538f-87e2-4a99ebb613ed';
UPDATE public.questions SET explanation = '［精准定位］根据题干定位至第三段。该段①②句指出美国人不退休的两个原因“财务需求”和“个人满足感/情感需求”，③句援引受访者的看法具体说明：有人不退休是为了心理健康，有人是为了生计。可见，美国人认为不退休可以避免财务或健康问题，换言之即退休可能会引发这些问题，故［A］正确。
［命题解密］［A］是对美国人的看法“不退休以避免财务或健康问题”的合理推断。
［错项排除］［B］利用第三段②句boredom干扰，但与该句暗含文意“不退休可防止无聊”恰好相反。
［C］利用第三段②③句复现词mentally fit干扰，但原文实指“一些人不退休是为了保持心理健康”，并未提及“退休人员的心理健康是否得到关注”。
［D］中the economy源自第三段①句Financial needs，但根据本段末句making ends meet（维持生计）及上段末句even if they had enough money可知，文意实指“不退休旨在满足个人的财务需求”，而非“利于宏观经济发展”。
［技巧总结］推理引申题往往难以直接选出正确项，可采用排除法。本题中，［A］没有明显定位词，难以直接判断正误，可先保留。［B］可根据关键词boredom轻松定位，并判断出该项与文意相悖，故排除。［C］虽近义复现文中关键词mentally fit，但其核心义is overlooked在文中并无依据，故排除。［D］可根据the economy定位至第三段①③句，但回文阅读后发现该项曲解原文含义，故排除。此时再检视［A］，发现该项可由本段主旨“美国人为避免财务和心理问题而不退休”反推而来，故正确。' WHERE id = 'ee090953-2ec7-59b2-978c-0bd47960b9a4' AND exam_id = 'cc4bf627-e456-538f-87e2-4a99ebb613ed';
UPDATE public.questions SET explanation = '［精准定位］根据Retirement patterns定位至第五段首句。该句指出，退休模式逐渐转变的一个原因是美国人的寿命越来越长。可见［C］正确。
［命题解密］题干+［C］是对第五段首句的同义转述，其中partly due to...对应One reason..., longer life expectancy对应are living longer。
［A］劳动力短缺源自第一段末尾upend the old workforce model（颠覆旧的劳动力模式），但第一段并未分析退休模式改变的原因。［B］人口增长属无中生有，文章未提及。［D］生活成本上涨利用常识进行干扰，人们可能会直觉认为生活成本上涨迫使人们不得不退休后继续工作，但原文明确指出客观推动力是寿命延长（living longer），生活成本上涨在第五段中并未提及。
［技巧总结］本题属于因果细节题，解题关键在于迅速锁定段落主题句。根据题干中的Retirement patterns are changing定位至第五段首句，该句直接给出原因One reason for the change in retirement patterns: Americans are living longer。考生只要专注段首主题句即可，不必花费过多时间理解段中的长难句，也就不会掉入命题人利用其中细节设立的陷阱。' WHERE id = '8d77e500-62cc-50fd-83d6-a32abf627094' AND exam_id = 'cc4bf627-e456-538f-87e2-4a99ebb613ed';
UPDATE public.questions SET stem = 'It can be learned from the first two paragraphs that dark patterns ________.' WHERE id = '1b388e93-8c9d-5543-9472-c79981ff1bf4' AND exam_id = 'cc4bf627-e456-538f-87e2-4a99ebb613ed';
UPDATE public.questions SET stem = 'To handle digital deception, businesses should ________.' WHERE id = 'ddecbd99-eac0-5b15-913a-4cf98d0ed52a' AND exam_id = 'cc4bf627-e456-538f-87e2-4a99ebb613ed';
UPDATE public.questions SET stem = 'The additional regulations under the CCPA are intended to ________.' WHERE id = 'd336eb7c-450e-5682-b476-31c67923a436' AND exam_id = 'cc4bf627-e456-538f-87e2-4a99ebb613ed';
UPDATE public.questions SET stem = 'According to the last paragraph, a key to coping with dark patterns is ________.' WHERE id = '80bb9c86-3e99-5a9c-851b-147b1bfe8ae5' AND exam_id = 'cc4bf627-e456-538f-87e2-4a99ebb613ed';
UPDATE public.questions SET stem = 'Scientists generally believe that the effects of ethics classes are ________.' WHERE id = '88539a0f-b76b-5daa-800d-5f4fd09c242c' AND exam_id = 'cc4bf627-e456-538f-87e2-4a99ebb613ed';
UPDATE public.questions SET explanation = '［定位/考点］段落主旨匹配（第4段）。
［解题思路］第四段首先点明坚持不懈是增强体力、耐力和毅力的关键因素，随后提出具体可行的建议“每天步行十分钟”并说明原因。由此可见，第四段强调运动不在时长和强度，而在于每天的坚持，也就是说要将运动变成每天的习惯。A项契合本段段意，故正确。
［错项排除］C项的Go Slow所体现的“慢慢来”看似是段中the easiest“最简单的”之意的体现，但本段重在强调将“每天十分钟运动”这一运动方式的简单易行、可坚持，而非强调“要慢慢增加运动强度”，故排除C项。G项的Round Out“完善”之意虽然与段中的“a good start”及“a great first step”所传递的“步行可以作为其他运动形式的补充和过渡”之意相近，但本段段末彰显“步行”的好处，是为了例证“每天运动十分钟”这一建议的可操作性，G项“完善你的常规锻炼”无法概括本段主旨，故排除。' WHERE id = 'ff6d0e7f-bcac-576c-a207-5765b884d0e7' AND exam_id = 'cc4bf627-e456-538f-87e2-4a99ebb613ed';

COMMIT;
