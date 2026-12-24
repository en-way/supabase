-- Round 18: ky1 2018 audit fixes (10 reading blanks, strip Cloze headers/leaks, complete truncations)
BEGIN;
UPDATE public.questions SET explanation = $q$［考点提炼］句内语义+介词用法。
［解题思路］it回指首句主题词Trust（信任），空格前后信息分别为a necessary condition（必要条件）和many worthwhile things...（儿童看护、友谊等有价值之事），故文意只能是：要想（为了）实现这些有价值的事，信任是一项前提条件。空格介词一方面要“明确前提的涉及对象（对谁来说是必要条件）”，另一方面还应体现"（为达成某事的）目的性”,for既能“引出陈述/问题的相关对象（=concerning）”，还有“为了（某目的）”的含义，因此[C]正确，a condition for/of sth为常见搭配，表示“某事的先决条件”。
［错项排除］[A] on干扰点有二:一、表“关于（某特定内容）”时,on之后是对其前内容的“范围、内容等的具体说明"，如some books on India（有关印度的一些书）；二、表"对 造成影响/和 有关"时，on之前的名词实际上包含动作意味，其后内容是该动作的承受者，如new restrictions on the sales of weapons（武器买卖的新限制）。[B] like作介词只有“类比”和“举例”两种功能；[D] from表示“来源或出处”;均与“某事以……为前提条件”的逻辑相去甚远。$q$ WHERE id = '17035a1c-b1bd-5451-996a-5b73c5794fec'::uuid AND exam_id = 'e95fe05a-07f4-53d1-a11f-9b636acc6469'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］名词辨析。
［解题思路］由逻辑关联词 On the one hand ... On the other hand ...（用于“引出两个相对立的观点、事实等”）可知，②③句是对首句“信任是一件玄妙的事”的正反两方面说明，已知②句“信任是许多有价值之事的前提”在说明信任好的一面，③句“将________放在错误的地方通常……”应该是解释“信任的不利一面”，所以空格词也应表示“信任”的语义，［A］faith 是对 trust 的同义替换，符合文意。
［错项排除］［B］concern（担心、关怀）、［C］attention（注意、关注）与［D］interest（兴趣、关注）都属于人与人之间的情感联系或注意力，与“信任”有一定关联，但并不能简单等同于“信任”。$q$ WHERE id = 'f8b3104e-12ed-5f5e-9eb4-241134bee024'::uuid AND exam_id = 'e95fe05a-07f4-53d1-a11f-9b636acc6469'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文语义+名词辨析。
［解题思路］由上题分析结合句中in the wrong place可知，③句解释的应该是“信任的不利一面”，故carries a high________应该表示"信任可能的负面后果/影响"，carry a high price表不"承受巨大的代价/损失"，[D] price符合文意。
［错项排除］[A] benefit与[C] hope都可以由high修饰，表示“很大的好处/希望”，但两者为正向语义，与文中“错置信任的负面后果”矛盾。[B] debt利用“信任不当会让人负债累累”的语义干扰，此处“债”主要有两层内涵：金钱方面以及人情方面，而“错置信任”时受伤者是自己，故不会欠下人情债；把这种负面影响归结于金钱方面，又过于细化绝对，忽略了其他形式的代价。$q$ WHERE id = 'bdf86abd-60c4-5513-bd19-16db915ac929'::uuid AND exam_id = 'e95fe05a-07f4-53d1-a11f-9b636acc6469'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文语义逻辑。
［解题思路］上段末指出“信任不当的弊端”，本段空格后 why do we trust at all 提示前后逻辑为：既然信任有巨大的潜在风险，那人们为何还彼此信任。Then 除表示时间先后以外，还有 if that is the situation（“既然那样、那样的话”）的逻辑内涵，［B］Then 正确。
［错项排除］［A］Therefore 引出前述内容的逻辑结果，其引出的文章内容应是“（因而）我们应谨慎付出自己的信任”，而非发出“人们为何信任彼此”的疑问。［C］Instead 用于表示“（没有做 A，）而是做了 B”，［D］Again 用于给出能够解释或补充前述内容的事实或观点，但上下文不存在“取舍”或“补充说明”逻辑。$q$ WHERE id = '1991674f-e361-5835-a8e3-8efc1facd673'::uuid AND exam_id = 'e95fe05a-07f4-53d1-a11f-9b636acc6469'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］句内语义逻辑。
［解题思路］本题考查从句“人们寄予信任”与主句“大脑释放oxytocin”的逻辑关系。上文已知“人们信任他人是因为这让他们感觉很好（feels good）”，所以应先确认oxytocin是好是坏，同位语 a hormone that... pleasurable feelings 信息不足，结合第6题的四个选项大方向可知 oxytocin 与“愉悦感”是正向关系，所以空格句逻辑应该是：付出信任时，就会产生这种快乐荷尔蒙，[D] When 表示“当（某种条件出现）时会（产生某种状况）”，符合语义逻辑。
［错项排除］[A] Until 引出主句事件终止的时间，如：I waited until it got dark.（意即：天黑后我就没等了。），但“人们寄予信任后，大脑就不再释放快乐荷尔蒙”恰好与上文相悖。[B] Unless 在意义上相当于 if... not，如：I can't leave her unless I know she's all right.（意即：如果我知道她不顺利，我不会离开她。），但“如果人们不付出信任，大脑就会释放快乐荷尔蒙”也与文意相悖；[C] Although 表让步转折，而空格前后为顺承条件关系，故排除。$q$ WHERE id = '8ecc3999-82a4-5ad7-99fe-27df1f8d8687'::uuid AND exam_id = 'e95fe05a-07f4-53d1-a11f-9b636acc6469'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］句内语义＋动词辨析。
［解题思路］由空格后 and 可知，________ pleasurable feelings（________愉悦感）与 triggers the herding instinct（激发群居本能）为同向并列关系，表明这一荷尔蒙的积极作用，而“愉悦感”与“群居本能”性质相同，同属感知意识类内容，故空格处应该与 triggers 对应，表示“激发，产生”等类似语义，［B］produces 正确。
［错项排除］［A］selects 利用“人会有各种情绪，oxytocin 会挑选出愉悦的情绪将其展示出来”的语义逻辑干扰，但显然“荷尔蒙”不可能主观思考并发出“挑选、精选”的动作。［C］applies 一方面利用“使……起作用”这层意义干扰，但此时与机械相关，如 apply the brakes（踩刹车）；另一方面利用文中出现的 to 制造 apply sth. to sth.（把……运/应用于某特定情形中）这一固定搭配干扰，但与文中 to 搭配的动词为 prompts 而非 applies，“荷尔蒙运用愉悦感”的说法逻辑不完整。［D］maintains 表示“维持现状、保持水平或速度”，但“维持愉悦感”表明“愉悦感”本就存在，与“释放催产素、触发群居本能”所含的“从无到有”的逻辑不符。$q$ WHERE id = 'e428237e-b303-5dff-bb5c-caddc775858d'::uuid AND exam_id = 'e95fe05a-07f4-53d1-a11f-9b636acc6469'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］句内语义＋动词辨析。
［解题思路］空格句指出，群居本能促使人类________彼此。由关键词 herding instinct 可知，群居生活是人类的本能追求，所谓群居本能，自然是人们与生俱来想要与他人联系、沟通，再结合“人们往往愿意彼此信任”的上下文语境，判断空格部分只能表示“群居本能促使人们和谐相处”的语义，［C］connect 符合文意。
［错项排除］“向他人咨询、与他人商议”属于社会学范畴下的行为，而“荷尔蒙所催生的人类原始本能（instinct）”属于生理学范畴，故排除［A］consult。［B］compete 和［D］compare 表示“与他人相竞争/比较”，它们与“争夺/努力争上游、互相比较”的环境相关联，而与上下文“彼此信任、愉悦感、群居本能”无法构成统一的语义场；不过［D］compare 还表示“与……相似”的含义，如 This school compares with the best in the country.（这所学校可与全国最好的学校媲美。），但潜含“能力、水平相当”之意，仍然具有“竞争”的内在逻辑。$q$ WHERE id = 'b571f26a-bcc0-5587-a213-087e8cfea4f6'::uuid AND exam_id = 'e95fe05a-07f4-53d1-a11f-9b636acc6469'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］固定搭配。
［解题思路］由冒号后内容“研究人员将oxytocin喷进一半受试者的鼻子中”可知，受试者在研究中处于这种荷尔蒙环境中，受到该荷尔蒙的作用/影响‘exposure to为固定搭配，表示“暴露于……环境，受到……的影响”，故[D] to正确。
［错项排除］[A] at表方位、时间或引出原因，可首先排除。[B] by和[C] of两者区别在于，前者引出动作的施动者或达成动作的方式，如to avoid chemical exposure by opting for formula（通过选择配方奶粉来避免化学物质接触/影响），后者引出动作的主体，如the exposure of information（信息的披露）；文中空格后宾语为“荷尔蒙”，既不是exposure的施动者，也不是其主体，故排除两项。$q$ WHERE id = '39b95d9d-4154-51b2-85b2-8dcb41a07afb'::uuid AND exam_id = 'e95fe05a-07f4-53d1-a11f-9b636acc6469'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］ 上下文语义+名词辨析。
［解题思路］ 由上文“oxytocin 能产生愉悦感”可知，文中主要论及该荷尔蒙对“情绪、心理”的影响；同时结合空格前关键词 trusting（容易信任他人的）及后文实例（吸入催产素的人更愿意借钱给陌生人）中所体现的心理状态，空格处应表示一种心理倾向或心境，[B] mood（情绪；心境，put sb in a ... mood 为常见搭配）最符合文意。
［错项排除］ [A] context 意为“（事情发生的）背景、语境”，侧重外部客观环境，而非人们的内部心境；[C] period（时期）和 [D] circle（圈子）分别受“有一阵子容易信任他人”和“置入思维圈”的字面干扰，但 put sb in a ... period 不合英语搭配，circle 亦不能用于描述内在心理倾向。$q$ WHERE id = '31688c09-79e7-5dad-b213-ed8550d13e14'::uuid AND exam_id = 'e95fe05a-07f4-53d1-a11f-9b636acc6469'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］句内语义+名词辨析。
［解题思路］分号前为实验行为：研究人员将oxytocin喷进一半受试者的鼻腔中；分号后为结论：那些（被喷入oxytocin的）受试者比起吸入其他东西的______ ，愿意借给陌生人更多的钱。很明显，their______ 应该指“同一实验中另一半施与条件不同的受试者”，[A] counterparts符合文意。
［错项排除］根据文意可知，实验将受试者分为两部分，分别设定两种不同的条件后对其心态进行比较，因此两部分人不会是“替代和被替代”或“支持与被支持”的关系，排除[B] substitutes和[D] supporterso [C] colleagues表示"（在同一个专业岗位的）一起共事的人"，而文中为实验对象。$q$ WHERE id = 'e65c96a3-2c63-50bf-8ad0-8ae3090ba20a'::uuid AND exam_id = 'e95fe05a-07f4-53d1-a11f-9b636acc6469'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文语义逻辑＋形容词辨析。
［解题思路］空格上文指出 oxytocin 会让我们容易信任他人，而空格后内容“针对不可信行为的第六感”应该是对我们有利的，故空格词应体现从上文的“暗藏危机”到本段“大可不必担心”的语义反转，同时引出下文对这一乐观情况的详细说明，［B］Lucky 符合文意。
［错项排除］［A］Funny 和［C］Odd 利用“人既具备信任本能，同时又具备不信任本能，这种情况很奇怪，难以解释”这一语义干扰，但两词侧重强调“和惯常情况不同、怪异（unusual）”，更倾向于“感叹、疑问或发表看法”，而非“试图解释或说明什么”，如 It's funny that the kids are so quiet.（真怪，孩子们这么安静。）；odd 还往往带有“对情况不满”的内涵，如 It was an odd thing to say.（这话说得很奇怪。），因此两词与“整段均围绕该内容展开解释说明，并非单纯感叹且并无不满”的语境不符。［D］Ironic 用于引出“可笑或古怪的内容（amusing or odd）”，而“对不可信行为的第六感”并非作者反对的内容，不含讽刺意味。$q$ WHERE id = '8acf846a-8193-5153-bb74-b7e1b2ca9d49'::uuid AND exam_id = 'e95fe05a-07f4-53d1-a11f-9b636acc6469'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］句内语义＋上下文语义。
［解题思路］已知“对不可信行为的第六感”对我们有利，下文“14 个月大的孩童能区别……可信与不可信之人”进一步印证该内容，再辅以上文“信任不当会让我们承受高昂代价”可推知，这种第六感应该能保护我们免受危害，［B］protect 符合文意。
［错项排除］［A］monitor 意为“认真观察和检查某情况，监视”，但空格逻辑主语“第六感”属于正常感官之外的一种直觉，并不能做出“监督”这一有意识的行为。［C］surprise 干扰与上题［A］Funny、［C］Odd 类似，单纯认为“我们拥有这种第六感”让人意外，却忽略上下文用意：虽然信任暗藏危机，但我们也拥有识别可信 vs 不可信行为的天然机能。［D］delight 根据上段“信任让我们感觉良好”设置相近语义干扰，但全段并非分析我们对这种第六感“非常欣喜”的主观感受，而是侧重解释其对不良情况的积极防范作用。$q$ WHERE id = '017945e0-04b7-571f-ab88-143255b2b8b4'::uuid AND exam_id = 'e95fe05a-07f4-53d1-a11f-9b636acc6469'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］动词短语搭配。
［解题思路］由空格前关键词differentiate（区分，区别）及空格后a credible person and a dishonest one（可信与不可信的人）可知，文意意在说明孩童可以区别开这两类人‘differentiate between A and B为固定搭配，表示“将A和B区分开来”，[A] between符合文意。
［错项排除］[B] within可以接sb表示"在一群人里面（inside a group of people）",同时sb必须为复数形式，而 sb 在文中为 a credible person and a dishonest one。[C] toward 表7K"朝向某人/物",[D] over其后为sb时意为“超过某人”或“关于某人”，均不能与differentiate构成合理的语义逻辑。$q$ WHERE id = 'aaff8951-1dd7-5800-bddf-b94d8d73f53a'::uuid AND exam_id = 'e95fe05a-07f4-53d1-a11f-9b636acc6469'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文语义＋动词辨析。
［解题思路］空格上文指出一项研究发现：14 个月大的孩童就能区分可信与不可信之人。空格句具体介绍研究过程，60 个学步儿童在此之前应该从未与成人测试员有过接触，这样才不会代入已有的认知，使实验结果失效。因而文意只能是：受试儿童被介绍给测试员认识，［C］introduced 正确。
［错项排除］［A］transferred 表示“转移（地方或感情）”或“移交权力/责任/控制权（给某人）”，但实验并不涉及“位置/感情的转移或权力的移交”。［B］added 常用于 add A to B（把 A 添加入 B 中）结构中，文中 A＝儿童，B＝成人测试者，“将儿童加到测试员中”显然不会是实验内容。［D］entrusted 利用与本文主题词 trust 形似设置干扰，但“将孩童委托给成人测试员照料”脱离了实验的目的，即“测试孩童对于不可信行为的第六感”。$q$ WHERE id = '7490bbe4-77f1-5617-b084-65d4f45569f4'::uuid AND exam_id = 'e95fe05a-07f4-53d1-a11f-9b636acc6469'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文语义＋副词辨析。
［解题思路］由空格上文④句 What's in here?（这里面是什么？）可推知，测试员问的是“容器内部有什么东西”，故受试者应该是往容器内部看，才能发现玩具或其他东西，固定表达 look inside 准确体现“向容器内查看”的动作方向，［D］inside 符合文意。
［错项排除］［A］(look) out 表示“朝外看”或“注意，当心”；［B］(look) back 表示“回顾，回头看”；［C］(look) around 表示“环顾，四下察看”。三项均与“探究容器内部物品”的实验场景不符，故排除。$q$ WHERE id = '5b829933-383d-5fb3-8152-0bbb2028c69f'::uuid AND exam_id = 'e95fe05a-07f4-53d1-a11f-9b636acc6469'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］句内语义逻辑。
［解题思路］由空格句并列结构 Half of them ... the other half ... 可知，本句意在对比两组受试者的不同情况，前半句指出“其中一半人发现了玩具”，由此推知空格所在半句应该说明另外一半人的发现，故空格处语义应该与 found 接近，［A］discovered 符合文意。
［错项排除］［B］proved 与［D］remembered 言外之意是“孩子们已经知道容器内并无东西”，与“他们事先并不知晓容器内为何物”的文意相悖，同时也偏离实验目的。［C］insisted 表示“坚决认为某事为真”，但“坚决认为容器是空的”与上文“测试员朝容器里看同时惊呼”给受试者营造“容器内有东西”的氛围不符。$q$ WHERE id = 'fad944ac-f005-52de-98b9-d1c755535c2b'::uuid AND exam_id = 'e95fe05a-07f4-53d1-a11f-9b636acc6469'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文语义＋动词辨析。
［解题思路］由上文“测试员朝容器内部看并惊呼一声→另一半受试者发现容器是空的”及下文关键信息“没有被测试员欺骗的孩子（not been tricked）”可推知，测试员是通过花招让孩子们相信容器内有东西，而他们应该是意识到自己被测试员“欺骗、愚弄”了，［C］fooled 与 tricked 语义接近，符合文意。
［错项排除］其余三项均涉及“欺骗”之意，但语义色彩不同。［A］betrayed 和［D］mocked 分别利用“让信任你的人受伤/失望”以及“使希望/预期落空”的含义干扰，但前者相对于“忠贞的信仰、坚决的信念”而说，含有“端正的”批判意味，后者是“借助嘲讽受伤者的信任”来侧面批判犯事者，如 He betrayed/mocked my trust over and over again.（他一次又一次辜负了我的信任。betrayed 侧重“他可恨”，mocked 侧重“我可悲”。）；实验中孩童们虽可能一开始倾向于相信测试员，但这种信任属于本能，并非“坚决的信仰/信任”，所以两项均用词过大。［B］wronged 表“欺骗”时，侧重表示“道德/法律方面的欺骗行径”，与文中科学实验的背景不符。$q$ WHERE id = '92cd42bd-0d60-5016-9d79-b9712c22ffbf'::uuid AND exam_id = 'e95fe05a-07f4-53d1-a11f-9b636acc6469'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］句内语义+形容词辨析。
［解题思路］空格后 demonstrating that they trusted his leadership 表明这些没有被欺骗过的孩子信任测试员的指挥，既然如此，他们肯定“乐意配合测试员的下一步行动”，［B］ willing 符合文意。
［错项排除］［A］ forced 表示“违背个人意愿、被迫做某事”；［C］ hesitant 表示“迟疑不决的”，两项均与“信任测试员指挥”相悖；［D］ entitled 表示“被赋予法律/正式权利或资格”，文中实验为游戏性质，与权利无关。$q$ WHERE id = 'e7f81a88-df6c-522d-8a39-4d822473f9ae'::uuid AND exam_id = 'e95fe05a-07f4-53d1-a11f-9b636acc6469'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文语义逻辑+介词短语辨析。
［解题思路］上文“大部分没有被欺骗过的孩子乐意配合测试员”与空格句“30个孩子中只有5个参与了后续活动”存在明显语义对比（the majority vs only five），也与“两组孩子分别面对可信 vs 不可信行为，反应截然不同”的实验预期相符，［A］ In contrast 用于引出与前述内容完全不同的对照情形，符合文意。
［错项排除］［B］ As a result 引出结果；［C］ On the whole 用于引出总体概括；［D］ For instance 用于引出事例；空格后为两组受试儿童的对比数据，故排除其他三项。$q$ WHERE id = 'd5f26827-7590-58b8-a699-41ffce76cb58'::uuid AND exam_id = 'e95fe05a-07f4-53d1-a11f-9b636acc6469'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文语义+形容词辨析。

［解题思路］空格处所述的30个孩子经历了“被骗”，与上句“未被欺骗过的孩子”为两组受试对象，

再辅以后者“信任其测试员的指挥”可推知，与“被骗孩子”组对的测试员应该是“不可信、不可靠的”，同

时也与上段②句内容“学步的儿童就能区分可信与不可信之人”吻合，[C] unreliable正确。

［错项排除］[A] inflexible表示“态度、计划等顽固的、僵化的”；[B] incapable表示“无能力做某事

的”或“（某人）软弱、愚蠢的”；[D] unsuitable表示“对某人、目的或情形来说不合适的；不适宜的”；三项

均脱离文中实验内容，偏离全文主旨。

…$q$ WHERE id = '8b384d23-6b19-5a36-978d-2bbf344a754e'::uuid AND exam_id = 'e95fe05a-07f4-53d1-a11f-9b636acc6469'::uuid;
UPDATE public.questions SET explanation = $q$［精准定位］第二段②句指出，美国的工作中约一半处于被自动化的高风险，中产阶级尤其不堪负担。④句进一步指出，许多中产职业已经引起、或很快会引起机器人的兴趣。可见，受自动化威胁最大的是中产阶级工人，［D］正确。
［命题解密］正确项［D］Middle-class workers 是对原文 the middle class、middle-class occupations 的同义替换，是文中以 disproportionately squeezed ... have aroused their interest, or soon will 指向的“受自动化威胁最大的群体”。
［错项排除］［A］利用第一段 the next presidential campaign 暗示群体“政治领袖”设置干扰，但这并非“自动化威胁对象”，而是“应该关注自动化威胁的主体”。［B］对第二段③句反向干扰：将“低薪工作不能吸引机器人/受到自动化威胁较低（don't appeal to robots）”改为与之相悖的“受最大威胁”。［C］对第二段⑤句反向干扰：将“富人/机器人拥有者将会很好/不受威胁（will be fine）”改为与之完全相反的“受最大威胁”。
［技巧总结］本题设问 Who will be most threatened by automation? 考查对文中分类比较信息的判断。将各群体按受威胁程度排序即可：富人很安全（The rich / robot owners will be fine）→低薪者受威胁较低（Lower-income jobs don't appeal to robots）→中产阶级受威胁最大（middle class / middle-class occupations），故锁定［D］。$q$ WHERE id = 'fb467114-5e67-56c5-95c3-8576073588d8'::uuid AND exam_id = 'e95fe05a-07f4-53d1-a11f-9b636acc6469'::uuid;
UPDATE public.questions SET explanation = $q$［精准定位］第三段①句作者指出，这（自动化对中产阶级工人的巨大威胁）并非危言耸听。⑤句提出：在（自动化使工人受益之前的）中期阶段，中产阶级工人需要大量帮助以做出调整。可见，作者认为自动化会引发诸多问题，［C］正确。
［命题解密］正确项［C］为第三段①⑤句 This isn't to be alarmist ... middle-class workers may need a lot of help adjusting 的言外之意。
［错项排除］［A］将第三段①句“这/对自动化问题的担忧并非杞人忧天/而是有理有据（isn't to be alarmist）”改为与之相悖的“没有根据的（in fact groundless）”。［B］将第三段②③④句整体含义“乐观主义者基于历史情形，提出自动化最终会使工人受益”改为与之相反的“几乎找不到依据（find little support）”。［D］对第三段①⑤句推导过度：将“应帮助工人应对（adjusting）新技术产生的问题（言外之意：难以避免）”改为“新技术的负面影响可以避免（avoided）”。
［技巧总结］本题针对作者观点和人物观点交杂的段落命题，需剥离乐观主义者的历史视角，紧扣作者自己的转折与警告（This isn't to be alarmist / may need a lot of help adjusting），即可锁定［C］。$q$ WHERE id = '4a82b552-70e8-5e7f-93f6-f539eb65fa0a'::uuid AND exam_id = 'e95fe05a-07f4-53d1-a11f-9b636acc6469'::uuid;
UPDATE public.questions SET explanation = $q$［精准定位］第六段①句指出，自动化很可能导致资本收入和劳动收入之间差距拉大，所以必须重新考虑税收政策。②句进一步指出，应削减对低薪劳动的税收、扩大薪资补贴，以提高收入，鼓励工作，减少不平等。概括可知，作者建议通过税收政策阻止收入差距扩大，［D］正确。
［命题解密］正确项［D］是对第六段①句因果关系以及②句“行为—目的”关系的概括。正确项 the income gap 对应文中 the gap between capital income and labor income。
［错项排除］［A］将第六段①句所述调整税收政策的目的“应对自动化造成的问题（because automation threatens to ...）”改为“促进自动化的发展”。［B］将①句所述调整税收政策的目的“防止资本收入和劳动收入之间的差距进一步扩大/提高劳动收入”曲解为与之相反的“提高投资回报/资本收入（increasing the return on capital investment）”。［C］捏造文中没有的信息 hostility，文中并未提及穷人和富人之间的敌视。
［技巧总结］本题针对作者提出的方向性建议（be aimed at）命题，锁定第六段“cut taxes on low-wage labor / expand wage subsidies / reduce inequality”等关键举措，即可明确政策目标是阻止收入差距扩大，锁定［D］。$q$ WHERE id = '303f941c-4933-5de6-b3db-355cbaa81b87'::uuid AND exam_id = 'e95fe05a-07f4-53d1-a11f-9b636acc6469'::uuid;
UPDATE public.questions SET stem = $s$In the text, the author presents a problem with ________.$s$ WHERE id = '0d7b16a9-741e-5ebd-9c6b-5aba4934625c'::uuid AND exam_id = 'e95fe05a-07f4-53d1-a11f-9b636acc6469'::uuid;
UPDATE public.questions SET explanation = $q$［精准定位］先由首段“超 2/3 美国年轻人反对总统特朗普使用推特，他们更倾向于从别的渠道而非总统社交平台获取白宫消息”可推知“美国年轻人不太信任由推特这一社交媒体作为白宫新闻的可靠来源”，再结合第二段①②句“美国人依靠社交媒体获取新闻资讯，却又越来越不信任媒体”不难敲定“美国人对社交媒体作为可靠新闻来源产生了怀疑”，即［D］正确。
［命题解密］题干＋正确项［D］是对第一二段段落主旨（尤其是第二段①②句）的合理概括。
［错项排除］［A］由首段末句 prefer news ... filtered through ... not ... 捏造出“新闻过滤这一做法不被年轻人认可”，而文意实为“年轻人认为由总统推特透露出来的白宫消息没有其他渠道透露出来的更可靠”。［B］根据第二段①句“人们依赖社交媒体获取新闻资讯”捏造而来，虽属事实，却并非年轻人质疑的对象（即②句“（包括社交媒体在内的）所有媒体（信息资讯）”）。［C］根据第二段④句“2016 年总统选举期间，密歇根州推特用户分享的网络内容中充斥虚假信息”捏造出“年轻人质疑政府处理（网络虚假）信息的能力”。
［技巧总结］概括推理题意在考查学生明辨整体语义的能力，解题过程中重在关联第一、二段的核心信息，排除以偏概全或无中生有的［A］［B］［C］，锁定［D］。$q$ WHERE id = 'ccf952ea-892d-53b3-9b83-1f6060dfd88f'::uuid AND exam_id = 'e95fe05a-07f4-53d1-a11f-9b636acc6469'::uuid;
UPDATE public.questions SET stem = $s$According to the Knight Foundation survey, young people ________.$s$ WHERE id = '2b9a7d6f-d9d9-5dee-bf9c-2284537f35c1'::uuid AND exam_id = 'e95fe05a-07f4-53d1-a11f-9b636acc6469'::uuid;
UPDATE public.questions SET stem = $s$The Barna survey found that a main cause for the fake news problem is ________.$s$, explanation = $q$［精准定位］第五段③④⑤⑥句介绍巴纳调查结果，其中③句指出虚假新闻问题的最重要原因是“读者错误”，④句进而做出解释：对事实新闻信息的误读或夸大，故［C］readers' misinterpretation 正确。
［命题解密］题干＋正确项［C］是对③④句中 top reason、reader error、misinterpretation or exaggeration of actual news 的完美替换。
［错项排除］［A］由①句碎片信息 re-share / their values 捏造而来，而句子并无“读者价值观过时”之意；［B］由前文第三段③句中 bias 及本段③句中 in reporting 捏造而来，而文中仅言及“记者报道中可能会捏造新闻、或者会犯事实性错误”而并未言及“记者报道带有偏见”；［D］由③句 made-up stories ... in reporting 而来，可它并非题干所考查的“主要原因”。
［技巧总结］主次因果细节题的解题思路为：于文中找寻因果关联词，再于关联词前后定位主次因果，最后可借主次因果的注释性内容辅助解答。如本题，首先由题干 main cause for the fake news problem 定位至③句 the top reason ... for the fake news phenomenon，然后借其后 more so than 锁定 reader error，最后再借 reader error 的解释性表达 misinterpretation or exaggeration of actual news 锁定［C］。$q$ WHERE id = 'e1dcfb71-970b-5ceb-b499-d65e4f6f4231'::uuid AND exam_id = 'e95fe05a-07f4-53d1-a11f-9b636acc6469'::uuid;
UPDATE public.questions SET stem = $s$The trust responded to Denham's verdict with ________.$s$ WHERE id = '70a49408-9013-5d1a-8828-8b59cf2792db'::uuid AND exam_id = 'e95fe05a-07f4-53d1-a11f-9b636acc6469'::uuid;
UPDATE public.questions SET stem = $s$The author argues in Paragraph 2 that ________.$s$ WHERE id = '0f6121b8-f2b4-5d20-b3b2-413a174a9604'::uuid AND exam_id = 'e95fe05a-07f4-53d1-a11f-9b636acc6469'::uuid;
UPDATE public.questions SET explanation = $q$［精准定位］根据题干关键词 real worry 定位至末段②句：“聚焦隐私”并不能解决真正的烦恼；④句指出真正的问题所在（What matters is ...）：那些利用公共资源得以开发的算法，竟归属私人垄断企业（也即①句提到的 the tech giants）；并在⑤句类比说明其危险：会和大制药企业如今所做的那样（即垄断药物，伤及患者利益），可见作者认为这一事件的矛头应指向垄断数据的科技巨头，［D］正确。
［命题解密］［D］是对原文 they will belong to a private monopoly 的同义改写。
［错项排除］［A］由第⑤句枝节信息 monopoly / a big pharma 捏造而出，但大制药公司仅作为垄断的一个例子出现，并非作者在文中关注的焦点，且 vicious rivalry（恶性竞争）存在与否无从推知。［B］将末段①句“此案中用隐私法约束科技巨头不太合适（The use of privacy law to curb the tech giants ... maladapted）”篡改为“隐私法执法效率低下（the ineffective enforcement of privacy law）”。［C］利用④句软件与算法词汇捏造“新软件的失控使用”，偏离了作者对私人垄断（private monopoly）的批判核心。$q$ WHERE id = 'aa2b7f36-a882-531f-8286-04ee3eed8fad'::uuid AND exam_id = 'e95fe05a-07f4-53d1-a11f-9b636acc6469'::uuid;
UPDATE public.questions SET stem = $s$The author's attitude toward the application of AI to healthcare is ________.$s$ WHERE id = '32f840d4-21a6-5d55-822b-c69f1d72acb0'::uuid AND exam_id = 'e95fe05a-07f4-53d1-a11f-9b636acc6469'::uuid;
UPDATE public.questions SET stem = $s$The financial problem with the USPS is caused partly by ________.$s$ WHERE id = '8541688b-4f45-57c6-9d98-e5196ab145a3'::uuid AND exam_id = 'e95fe05a-07f4-53d1-a11f-9b636acc6469'::uuid;
UPDATE public.questions SET stem = $s$The USPS fails to modernize itself due to ________.$s$ WHERE id = '62c906ee-588b-5b01-90cb-21dcde5cb0af'::uuid AND exam_id = 'e95fe05a-07f4-53d1-a11f-9b636acc6469'::uuid;
UPDATE public.questions SET stem = $s$The long-standing complaint by the USPS and its unions can be addressed by ________.$s$ WHERE id = 'bb26e308-72e1-54ec-8548-230f3a5ac39a'::uuid AND exam_id = 'e95fe05a-07f4-53d1-a11f-9b636acc6469'::uuid;
UPDATE public.questions SET stem = $s$The author seems to view legislators with ________.$s$, explanation = $q$［精准定位］末段先评价法案“仅够邮政局勉强维持的最基本的必要之举，而非全面改革”，随后指出法案的两项重大疏漏，最后总结评价立法者“只是害怕 USPS 的短期崩溃令其政治难堪，并非认真对待邮政系统转型”，可见作者对立法者十分不满，［C］正确。
［命题解密］正确项［C］是对末段⑥⑦句 legislators are getting frightened about ... not, however ... they're getting serious about ... 的合理归纳。
［错项排除］［A］将末段①句“参议院中必然会有人指出法案不全面彻底”曲解为“作者尊重立法者，相信其正直”，但作者实则强调“法案缺陷明显”。［B］将末段①句“该法案只是最基本的必要之举（it amounts to the bare, bare minimum）”所暗含的“强烈否定”错误理解为“勉强接受”。［D］将末段①句“作者肯定推测——参议院中定会有人不得不指出法案不全面彻底”曲解为“已发生事实——作者感激立法者履职尽责之举”。
［技巧总结］本题考查作者对立法者（legislators）的态度，紧扣两处否定评述结构 it amounts to ... not ... 和 legislators are getting frightened about ... not ... getting serious about ... 即可判断作者不满，故［C］正确。$q$ WHERE id = 'de7886ed-d430-5ad3-b1d9-2aab8af35b26'::uuid AND exam_id = 'e95fe05a-07f4-53d1-a11f-9b636acc6469'::uuid;
UPDATE public.questions SET explanation = $q$［精准定位］文章首两段提出问题“USPS 财政赤字严重”并分析原因“技术冲击、管理僵化、改革阻力大”，末两段介绍新近法案内容并予以评价“虽会有所成效，却遗漏重点/治标不治本”。可见，全文论述对象为“USPS 改革脱困”，文章观点为“权宜之计无用，还需标本兼治”，［D］正确。
［命题解密］正确项［D］中 The Postal Service 贯穿全文；a Band-Aid（本意“创可贴”，引申为“权宜之计”）符合作者对新近法案的评述 amounts to the bare, bare minimum necessary to keep the Postal Service afloat；Needs More Than 正确解读 not comprehensive reform / a major omission / Also omitting ... 传递的作者观点“立法举措需标本兼治”。
［错项排除］［A］利用首段④句“USPS 曾经财务稳健 vs 如今濒临破产”设置干扰，但全文论述基调并非“怀念美好往昔”，而是“走出当前困境”。［B］利用首段⑤句“技术变革导致 USPS 普通邮件需求减少”设置干扰，但文章并未展开论述邮政如何“对抗竞争对手”，而是如何“进行自身改革”。［C］Chronic Illness Requires a Quick Cure（慢性病需要速效疗法）与作者强调“需要全面改革而非短期创可贴式权宜之计”正好相反。$q$ WHERE id = 'ed0df785-8d6f-5527-976a-887d14d179b3'::uuid AND exam_id = 'e95fe05a-07f4-53d1-a11f-9b636acc6469'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文衔接＋逻辑衔接。
［选项推测］已定位的［A］首句 new 表明上文可能提及“国务院旧办公楼因某种原因而不能继续使用”。固定段［C］内容相对独立，下文可能继续介绍历史意义，或另起话头，介绍大楼其他方面的信息。
［答案敲定］由路标词解析可知，本题的备选项可能为［D］［G］。［G］首末句“奠基前（before its foundations were laid）”、“拆旧楼（the demolition of ...）”与［A］首末句“建新楼（new ... / construction ... began）”符合事件发展顺序（拆→建，奠基前→开建时），两段时间线索也吻合先后顺序（1799—1820 / 1866→1869 / 1871）；且［G］开启对 EEOB 自身历史的介绍，与［C］并无冲突。故［G］正确。
［干扰项排除］［D］首句 the most celebrated national figures / historical events 似乎与［C］末句 most significant diplomats and politicians / historic events 近义复现，但借由［D］首句中 the EEOB's granite walls 可知其上文应提及 EEOB 的内饰细节，即［D］应在之后，故排除。$q$ WHERE id = '0b615fef-dc18-5585-b569-0d801ec549bb'::uuid AND exam_id = 'e95fe05a-07f4-53d1-a11f-9b636acc6469'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文衔接＋逻辑衔接。
［选项推测］已经给出位置的［F］首句 Construction / the building 表明上文提及“某建筑的建造”。
［答案敲定］由路标词解析可知，［A］［G］为本题备选项。［A］若与［F］相连，两段内容“1871 年建筑动工→耗时 17 年逐翼完工”符合建造的先后顺序，也与已定位的［E］中时间线索（1871—1888 年）完全相符；且［A］末句 construction / a building to house all three departments 与［F］首句 Construction / the building 可形成完美衔接。故［A］正确。
［干扰项排除］［G］若与［F］衔接，［F］首句 the building 所指“EEOB（由［F］段中的②句可知）”与［G］末句 the Treasury Building 产生冲突，故排除。$q$ WHERE id = '950936c5-fad3-5514-a102-d2052d68e5c2'::uuid AND exam_id = 'e95fe05a-07f4-53d1-a11f-9b636acc6469'::uuid;
COMMIT;
