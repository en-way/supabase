-- Round 12: ky1 2012 audit fixes (strip Cloze headers & leaked option blocks, fix Q7 leak & OCR)
BEGIN;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文语义＋句内语义。正确率：42%
［解题思路］首句提到，对最高法院的伦理评判近来已成重要议题，暗示法院正面临职业道德危机；空格句 The court cannot ________ its legitimacy as ... 应与首句一致，即“招致道德评判”，只有“无法维持合法性”与之吻合，［B］maintain 符合文意。
［错项排除］［A］emphasize：cannot emphasize 常常与 too much / enough 等连用，表示“再强调都不为过”，此处无法与上下文构成完整搭配。［C］modify 表示“轻微改变某事物使之改进”，但最高法院合法性不存在“改进”与否的问题。［D］recognize 表示“正式认可或赞成”，但最高法院无法“认可自身合法性”。$q$ WHERE id = 'c1eca3aa-427b-5afa-baed-0aca307480f0'::uuid AND exam_id = 'baa66182-74ec-5a78-b2d2-077ffdcad9dc'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］句内逻辑。正确率：44%
［解题思路］空格处考查“法官如政客行事”与“最高法院不能维持合法性”之间的逻辑关系。政客活动关乎“权势、利益”，所以前者显然是后者发生的条件/情况，选项中符合要求的只有［A］when。
［错项排除］［B］lest 表目的，其后从句一般要用虚拟语气，主句是“为避免某情况而做出的动作”；文中“法庭不能维持其合法性”是一种“结果或情况”，而非为某目的而做出的行为。［C］before 表时间，而“法官无法维持其合法性”应该发生在“法官如政客行事”之后。［D］unless 用于引出“主句所述情形不会发生或不真实”的唯一情况/条件，而“只有法官和政客一样行事，法庭才能维持其合法性”明显颠倒了逻辑。$q$ WHERE id = '957a14d3-d6fc-5200-9d3d-f5d9bf511eae'::uuid AND exam_id = 'baa66182-74ec-5a78-b2d2-077ffdcad9dc'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文语义＋动词辨析。正确率：38%
［解题思路］空格句句首 Yet 表明本句与上文发生句意转折，因此反推得知，法官的行事方式没有维护最高法院独立、公正的声誉，符合该逻辑的选项为［B］weakened。
［错项排除］前文已暗示是“法官基本行为有问题”使法院招致伦理评判，故“恢复法院声誉”与文意相悖，［A］restored 错误。［C］established 内含“从无到有”的逻辑，但“确立最高法院声誉”暗示其在此之前“不被接受，没有独立、公正的声誉”，与事实不符；同时“建立法院声誉”为积极行为，不应是“问题法官”的行为。［D］eliminated 指“完全去除不必要或不想要的事物”，而文中“法院声誉”显然不是“法官认为不必要或不想要的内容”。$q$ WHERE id = '3ce028bc-5887-5822-a0e7-b9e338253a8b'::uuid AND exam_id = 'baa66182-74ec-5a78-b2d2-077ffdcad9dc'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文语义＋动词辨析。正确率：41%
［解题思路］首句 for example 表明本段例证上段末“法官损害了法院声誉”，由此判断这类行为会“降低公众对法院裁定的认可度”，makes it less likely 已表达出否定含义，故空格处应该表明“公众对法院或法官原本的态度”。accepted 表示“相信/认为某事为真”，常用于 accept sth. as sth. 结构中，故［D］accepted 正确。
［错项排除］［A］challenged 与［C］suspected 均含有“怀疑”之意，与 less likely 连用，双重否定表肯定，即人们认可法院裁定的公正性，与文意相反；其次 as 与动词一起使用表示“作为”时，其后内容与动词语义色彩一致，而两项为“否定”内涵，与“作为公正判决”不搭。［B］compromised 作及物动词时有两层含义，或表示“违背（原则）”，或指“使陷入危险”，但文中 decisions 本身并非“遭妥协或被危及”的内容，其次该词与补语 as ... 不搭。$q$ WHERE id = 'c24bab63-f0d9-5299-837b-9b785c659168'::uuid AND exam_id = 'baa66182-74ec-5a78-b2d2-077ffdcad9dc'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文语义＋动词辨析。正确率：28%
［解题思路］Part of the problem 表明本句解释②句“法院裁定认可度下降”。而已知“法官涉政损害了法院声誉”，因此只能是“法官无视道德准则”，也即“不受准则约束”，be bound by 指“受（准则、协议、法规等）约束的”，［C］bound 正确。
［错项排除］［A］advanced 宾语一般为 career / knowledge 等，表示“取得进步”，与 justices 无法搭配；advanced 还可表示“提出（建议或提案等）”，by 后需为人或机构，此处 by 后为 ethics code，主客体颠倒。［B］caught“被道德准则抓住、捕获”显然不合逻辑。［D］founded 错在把句中 justices 理解为“公正”，认为是“道德准绳未能建立起公正”或“公正未能建立在道德准绳上（be founded on/upon）”；但 by 后接“某一机构或个人”。$q$ WHERE id = '84e74fcb-dbd4-59d8-bf99-fc5ecbab3516'::uuid AND exam_id = 'baa66182-74ec-5a78-b2d2-077ffdcad9dc'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文语义＋形容词辨析。正确率：39%
［解题思路］空格后 the code of conduct 与上文 ethics code 为对应成分；At the very least（“最起码、至少”）暗示此两句逻辑为：法官不受道德准则约束（就算了），但最少也要受行为准则约束。因此空格部分要和上句 are not bound by 反向对应，be subject to 可以表示“须遵守某事物”，符合文意，［B］subject 正确。
［错项排除］［A］resistant 表示 opposed to sth. and wanting to prevent it，［C］immune 表示 not affected by sth.，此两项均与文意相反；［D］prone 侧重“可能性、趋向性”，to 后面若为名词，多为“不好之事”，而文中为“准则”。$q$ WHERE id = 'bf66527e-c016-53ec-a9ac-9bc06f89636a'::uuid AND exam_id = 'baa66182-74ec-5a78-b2d2-077ffdcad9dc'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］句内语义＋动词短语。正确率：31%
［解题思路］空格句 that 定语从句具体说明 the code of conduct。最高法院属于联邦司法系统的一部分，故其应该遵守的行为准则应是司法系统内其他部门都适用的，［D］applies (to) 符合文意。
［错项排除］［A］resorts (to) 内涵为“无奈下的最终选择”；而文中 that 定语从句中的主语为“行为准则”，“准则求助于司法部门”显然不当。［B］sticks (to) 或表示“遵守，信守（决定，信念等）”，或表示“继续做或使用某事（尤指困难情况下）”，其后为“遵守或坚持的内容”，但空格后是遵守行为准则的主体，而非遵守的内容。［C］leads (to) 引出导致的结果，而空格后为“具体部门”，并非“结果”。$q$ WHERE id = '7e8b082f-d76a-523e-adbe-f5312586ddfe'::uuid AND exam_id = 'baa66182-74ec-5a78-b2d2-077ffdcad9dc'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文语义＋动词辨析。正确率：59%
［解题思路］句首 This 指代上文“法官现身政治事件”；下文指出宪法制定初衷就是要法律和政治分离；由此推断本句针对法官不当行为提出质疑，并引出论证。［B］raise 用于“唤起对问题的思考”，符合文意。
［错项排除］［A］evade 后接“问题或话题”时，表示“回避谈论”；而文中主语为“事件”，“事件回避问题”不合逻辑。［D］settle 表示“让某问题、纠纷、争论尘埃落定”，强调结果，而本文问题刚刚提出。［C］deny 否认的对象是一面性的，而文中宾语是“两面性问题”，无法“否认”；其次 deny 发出者一般为“人”，而文中为“案例”。$q$ WHERE id = '3821b138-3270-5023-9032-157d7c1760e9'::uuid AND exam_id = 'baa66182-74ec-5a78-b2d2-077ffdcad9dc'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文语义＋名词辨析。正确率：39%
［解题思路］全文主题关乎“法官职业操守问题”，即“司法 vs 政治”应当分离，而近期法官的不当行为引发争议；故推断本句为：公众对最高法院产生质疑，即这二者之间是否还存在（本应有的）界限；line 常用于指“两国/地之间的分界线”，文中喻指“司法和政治两者互不干涉”，故［A］line 正确。
［错项排除］［B］barrier 内涵为“实体所造成的阻隔”，而文中两者为抽象内容。［C］similarity 表示“两者间的相似特点”，在文中暗示“法院和政治两者之间原本很相似，如今消失殆尽”，有违常识。［D］conflict 表示“严重冲突、分歧或争论”，其主体是“国家、群体”或是“信念、观点、利益等”；而“最高法院和政治”之间不涉及“冲突与否”。$q$ WHERE id = 'ca9df23f-59cf-5738-b7b7-bfe73b44b986'::uuid AND exam_id = 'baa66182-74ec-5a78-b2d2-077ffdcad9dc'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］句内逻辑＋上下文语义。正确率：45%
［解题思路］空格句已知信息 be free ... those in power, no need to ... political support 暗中呼应上句 authority apart from politics，推断两句间为解释说明的关系，空格句介绍“法律和政治分离”的实现方式（实行大法官终身制），通过这一方式，法官得以拥有不受政治影响的权力，从而确保司法公正；so 与情态动词连用，表示想要达成某结果的意愿，［A］so 符合文意。
［错项排除］［B］since 引出“理由”，而文中 they would be ... 是对未来结果的预想，明显不符。［C］provided 用于引出某事实现的“充分条件”，而结合首句可知“他们赋予法官终身制”是宪法所规定的内容，不涉及“把后期行为作为前提”。［D］though 除引出让步逻辑外还可表轻微转折，但空格前后为顺承关系，语义不涉及让步或转折。$q$ WHERE id = 'ae57a7d2-fa25-5a42-98ac-aa2dd6b5cc7e'::uuid AND exam_id = 'baa66182-74ec-5a78-b2d2-077ffdcad9dc'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］句内语义＋熟词僻意。正确率：23%
［解题思路］段首句“宪法制定者们的设想是法律拥有独立于政治的权威”，也就是说，受终身制保护的情况下，法官无需惧怕或迎合当权者，可以自由行使司法权；符合文意的只有［C］upset，此处用其僻意“打败实力被认为远超自己的对手”，文中表示“法官可以毫无顾虑地惩治违法的当权者”。
［错项排除］［A］serve 强调“履行义务”；［B］satisfy 表示“使满足”；两项均体现“为当权者的利益服务”，与文意相反。［D］replace 表示“取代”，但法官与当权者（分别为“司法”和“行政”）隶属于不同系统，前者无法取代后者。$q$ WHERE id = '11a39da4-f16d-5f4e-8fae-7b74e029234a'::uuid AND exam_id = 'baa66182-74ec-5a78-b2d2-077ffdcad9dc'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］句内语义＋熟词僻意。正确率：23%
［解题思路］空格句中 and 表明 have no need to ________ political support 和 be free to upset those in power 并列，表现法律制定者“赋予法官不受政治约束的独立地位”的目的，故文意只能是“法官无需寻求政治支持”，cultivate 有“争取支持”的语义，［C］cultivate 正确。
［错项排除］［A］confirm 内涵为“让自身的地位、角色或权力等更强大、更清晰”，暗示“对法官的政治支持本就存在”，显然背离文意“法律和政治之间界限明晰”。根据文章，法律拥有独立于政治的权威，法官具有超然地位，因此其本身没有政治性，故无法“表达”或“提供”政治支持，排除［B］express 和［D］offer。$q$ WHERE id = '002aaa5a-0ef9-5256-9632-85b69500e7b1'::uuid AND exam_id = 'baa66182-74ec-5a78-b2d2-077ffdcad9dc'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文语义。正确率：54%
［解题思路］precisely（表强调，“正是、恰恰是”）修饰 because，使全句传递出“就是因为……，我们才有意设立将两者分开的法律体系”的意味，暗示“法律和政治”在现实中很难脱离干系，［D］tied 符合文意。
［错项排除］［A］guarded 作及物动词时表示“捍卫权利或保守秘密等”；［B］followed 表示“接受，遵循忠告、指示等”；而“两者被严格保密、捍卫”和“两者被严格遵循”均将法律和政治置于一个层面讨论，与文意不符。［C］studied 被 closely 修饰表示“两者经历了全面细致的研究”，同样与文意无关。$q$ WHERE id = '19ac0af4-ab1b-589c-b036-683542855e9d'::uuid AND exam_id = 'baa66182-74ec-5a78-b2d2-077ffdcad9dc'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文语义＋熟词僻意。正确率：33%
［解题思路］空格句中 it ________ 是省略了 that 的定语从句，修饰 the law。it 指代 the court，空格处实际考查“最高法院”与“法律”间的关系。最高法院基于法律判决社会政策案件，而判决后的案例会对法律的制定或修订产生影响，使之具有政治性。shapes 含“对某物的发展有重要影响”之意，故［C］shapes 正确。
［错项排除］［A］excludes 表示“故意不使用或考虑某事”；而最高法院显然不可能故意无视法律。［B］questions 表示“对某事持怀疑态度”；而文中 the law ... is inescapably political 与首句 Constitutional law is political 呼应，描述的是“法律的整体特点”，受质疑的法律仅为少数；且文意根本不涉及“存在问题的法律才具有政治性”。［D］controls：美国法律与立法、司法、行政三方相关，最高法院无权操控或管理法律。$q$ WHERE id = '63bc8c82-36c7-5380-b415-41d98bd0613c'::uuid AND exam_id = 'baa66182-74ec-5a78-b2d2-077ffdcad9dc'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文语义＋动词用法。正确率：27%
［解题思路］空格部分 which 回指破折号前内容：最高法院对有关社会政策案件的判决难以避免使法律带有政治性，由此推知，人们很容易会对“意识形态上存分歧的判决”不接受，只有 dismissed（意为 to refuse to accept or recognize）符合，文中即：公众不接受判决，认为判决是不公正的，［A］dismissed 正确。
［错项排除］［B］(be) released (as) 结构中 as 后只能是名词结构，说明“发布的形式或释放的内容”，文中“不公正”为态度类形容词，语法和语义上均不合要求。［C］(be) ranked (as) 表示“对某事物进行同类事物中的级别划定”，“将判决评为不公正（这一级别）”似乎逻辑可行，但“定级”的对象一般是“成功、重要性、质量等存在不同水平（高低、好坏等）的内容”，而文中逻辑宾语为“判决（decisions）”，be ranked as unjust 暗示“最高法院的判决在公正度方面参差不齐”，显然不现实。［D］(be) distorted (as) 意为“将论述、事实等歪曲为……”，文中即暗示“意识形态上有分歧的判决”是公正的，与文意相反。$q$ WHERE id = '2d6dbe40-7478-5906-a339-64f68063de87'::uuid AND exam_id = 'baa66182-74ec-5a78-b2d2-077ffdcad9dc'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文语义＋熟词僻意。正确率：31%
［解题思路］must（用以引出建议，强调必要性）暗示本段继上文“分析问题（法律和政治不容易完全分开）”后开始“提出建议”；空格后宾语为 doubts about the court's legitimacy，因此空格词只能表达“应对”之意，［C］address 符合要求，表示“考虑某问题并决定如何应对”之意。
［错项排除］［A］suppress 常表示“用武力镇压”，而“用武力压制质疑”显然背离法院应有的公正形象，不会是作者对法官的建议；还可以表示“抑制某过程或行为继续发展”，文中 suppress doubts 从语法上说可以成立，表示“压制（人们的质疑）”，但这仅侧重对外部不良因素的压制，与原文“呼吁法官校正自身行为”的语境不符。［B］exploit 常表示“利用人或事为自己谋私利”，文中宾语为 doubts，“剥削怀疑”显然不成立；该词还可以表示“充分利用优势”，亦不通。［D］ignore 表示“故意无视、忽略”，这背离了文中作者的呼吁。$q$ WHERE id = 'f92a7079-5a63-5b92-854c-ed1ceec337d8'::uuid AND exam_id = 'baa66182-74ec-5a78-b2d2-077ffdcad9dc'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文语义＋形容词短语辨析。正确率：20%
［解题思路］空格所在部分是 by 引导的方式状语，说明法官应如何应对人们的质疑：（法官）使自己________行为准则。句中 making themselves ________ to the code of conduct 近义复现第二段④句 ... make itself subject to the code of conduct（最高法院应该遵守行为准则），故空格词应能体现“服从，遵守”之意，符合要求的只有［D］accountable。
［错项排除］［A］accessible 可以表示“对某人来说，某物/人/地是可到达/接近/使用的等”；或表示“书画等易于理解的，易懂的”，常用于 sth. is accessible to sb. 结构中；文中介词 to 后为 the code of conduct，并非 sb.。［B］amiable 用于“说明人的性格友好、亲切”，但“法官对准则友好”不合逻辑。［C］agreeable 可表示“某人/物令人愉悦，讨人喜欢”，此时义同［B］；还可表示“某事可以接受”，常用于 agreeable to sb. 结构中，此处均不通；还可表示“同意做或允许某事”，只能是“同意遵守准则”，而非“同意准则”。$q$ WHERE id = '3570cd7d-7df7-56d0-bb3f-5548520278e1'::uuid AND exam_id = 'baa66182-74ec-5a78-b2d2-077ffdcad9dc'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］句内逻辑。正确率：38%
［解题思路］空格句指出，这（法官遵守行为准则）会让判决更可能被认为是与政治分离的，________像法律一样令人信服。由前文可知，人们对最高法院合法性的质疑原因在于法律与政治界限模糊，因此反推得知，法律和政治分离，判决便会令人信服，空格后内容是两者分离的“结果”，［D］as a result 正确。
［错项排除］［A］by all means 与［B］at all costs 皆涉及“具体的行为动作”，但原文 convincing as law 是“结论性陈述”，并非“具体动作”。［C］in a word 用于对前文提及的多个观点进行总结，而此处考查句内关系，空格前只有“……被认为是与政治分离”一种观点，不存在多个观点，故总结关系不成立。$q$ WHERE id = '406ed4f4-6684-5e0b-b813-d7fc22882c37'::uuid AND exam_id = 'baa66182-74ec-5a78-b2d2-077ffdcad9dc'::uuid;
COMMIT;
