-- Round 21: ky1 2021 audit fixes
BEGIN;
UPDATE public.questions SET explanation = $q$［考点提炼］句内语义＋常识。
［解题思路］①句说明“流体智力（Fluid intelligence）”的含义：与短期记忆和快速、逻辑、抽象思维能力相关的智力。②句指出，它在青年时期________，保持一段时间的平稳，然后开始随年龄增长而逐渐衰退。不难看出②句是在描述流体智力随年龄变化的过程，其中 levels out（升/跌后呈平稳状态）暗示此前存在持续的升/降，starts to slowly decline（开始逐渐衰退）提示此前未曾出现衰退，由此可推知流体智力应该是年少时持续上升，直至青年期“增至峰值”。此外，由常识也可知，青少年时期人的短期记忆力最强，思维敏捷度最佳。综上，［C］peaks 正确。
［错项排除］［A］pauses 意为“停顿，暂停”，表示“（某一情形持续一段时间之后）暂时静止/停顿（之后再重新开始同一情形）”，而空格前未提及某一情形的开始/延续，空格后也并非指出同一情形的继续，故不合情景。［B］returns 作不及物动词时表示“事物/情形（消失一段时间后）返回，回归”，而空格前并未提到流体智力的消失/降低，故错误。［D］fades 与 decline 近义，均表示“衰退，减少”，填入空中与 starts to decline 所提示的“流体智力在衰老开始前未曾有过衰退”不符；此外，任何事物必有增长过程才有下降余地，不会一直处于下降状态，故［D］错误。$q$ WHERE id = 'acbb9b3c-bc8f-58ef-8558-d17314d4a7c4'::uuid AND exam_id = 'e7dfeb60-9e71-5912-8e2c-0828e345b98c'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］句内逻辑＋连词辨析。
［解题思路］空格句指出，________衰老无可避免，科学家们发现大脑功能的某些变化或许并不是这样（并非不可避免）。利用句内情形对比“衰老无可避免 vs 大脑功能的某些变化可以避免”可推知句子前后为“让步—转折”逻辑，［A］while 可用于从句之首，引出与主句内容相对比的信息，符合文意。
［错项排除］［B］since 用于引出主句现象发生的原因，［C］once 表示只要从句现象发生，主句现象就会随之发生（即用于引出主句现象发生的前提条件），而文中“衰老无可避免”显然不是“大脑功能的某些变化可以避免”的原因/前提条件，均可排除。［D］until 用于引出主句所述持续状态最终结束的时刻，例：Until recently they were living in New York.（直到不久前他们还住在纽约。）而“直到衰老无可避免前，科学家发现大脑某些功能的变化可以避免”显然逻辑不通，［D］错误。$q$ WHERE id = '5a62b3d9-b041-533c-803f-8df6f31d22ea'::uuid AND exam_id = 'e7dfeb60-9e71-5912-8e2c-0828e345b98c'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文语义＋常识。
［解题思路］空格句指出，研究发现“肌肉流失”及“腹部体脂________”与“流体智力的衰退”相关。由句中并列关系可知“肌肉流失”与“腹部体脂________”同向，而肌肉（muscle）和脂肪（fat）对立，所以空格词应与 loss（失去、流失）反向，表示“增加/累积”。另外，由首段已知，流体智力随年龄的增长而衰退，而由常识可知随年龄增长，往往会肌肉流失、腹部脂肪堆积。此外，下文多处信息均表明过多的腹部脂肪对流体智力不利（如 higher ... abdominal fat ... worse ... fluid intelligence）。综上三条线索可确定［B］accumulation 正确。
［错项排除］空格词所在短语的并列事物 muscle loss 以及与之相连的现象 a decline in fluid intelligence 均为生理变化，所以空格词也应表示某种生理变化才能合理，而［A］detection 意为“（对已存在事物的）察觉，探测”，为瞬间动作或持续状态，不涉及实质性变化，不合文意。［C］consumption 填入空格后，“脂肪消耗”与“肌肉流失”为反向变化，无法以 and 连接，且违背通常情形“腹部脂肪随年龄增长而增加”，可排除。［D］separation 指“将一个整体分为几个部分”，与 loss 看似同向可并列，但 muscle 和 body fat 对立，且后文并未提及“腹部脂肪的分隔”。$q$ WHERE id = 'ed21f8ac-b659-5de5-a217-2f13f05a918f'::uuid AND exam_id = 'e7dfeb60-9e71-5912-8e2c-0828e345b98c'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文语义＋句内语义。
［解题思路］空格句指出，这（肌肉流失及腹部体脂堆积与流体智力的衰退有关）表明了一种________：生活方式因素可能有助于防止或……这种流体智力的衰退。可见空格名词应聚焦研究意义（This suggests the ________），体现 that 从句的性质。而从句的整体语义和其中用词 might help，以及主句的 suggests 均指向一种“可能情形”。综合两方面推理可知［A］possibility 为正确项。
［错项排除］［B］decision（决定）、［C］goal（目标）、［D］requirement（要求）分别指“某人主观上做出的选择/希望实现的目标/提出的要求”，因此三项均不合语义要求。$q$ WHERE id = 'c47861ba-e798-5b82-91e3-84f7138ebc2f'::uuid AND exam_id = 'e7dfeb60-9e71-5912-8e2c-0828e345b98c'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］并列结构＋句内语义。
［解题思路］空格词与 prevent 以并列连词 or 连接，共同宾语为 this type of decline（流体智力的衰退），这表明两者方向一致，空格词应表示“避免/消除/延缓”等，［A］delay 正确。
［错项排除］［B］ensure（确保）、［C］seek（寻求）、［D］utilize（利用）填入后意为“确保/寻求/利用（这种衰退）”，均含有“正面肯定流体智力衰退的价值”之意，既无法与 prevent 形成语义上的并列，也违背了“流体智力衰退是一种负面变化”这一文中反复强调的内容，故三项均错误。$q$ WHERE id = '044be981-d0b3-5223-a7ca-ec19b26c0ba2'::uuid AND exam_id = 'e7dfeb60-9e71-5912-8e2c-0828e345b98c'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］句内语义。
［解题思路］空格所在定语从句说明研究者所分析的数据（data）的特征：（这些数据）________ 4,000 多名中老年男性和女性的精瘦肌肉及腹部脂肪测量值（measurements）。“数据（that/data）”与“测量值（measurements）”为同类事物，故空格词只能表示“包含关系”。另外联系上文可知，本句与上段为“说明研究发现→介绍研究数据”的对应关系，“数据包含研究对象的精瘦肌肉及腹部脂肪测量值”恰能对应上文提及的“影响流体智力的两个具体因素”，确认［C］included 正确。
［错项排除］“数据调整/预测测量值”显然搭配不当（应是研究者调整/预测测量值），［A］modified、［D］predicted 均错误。［B］supported 表示“证实/支持某事是事实/情形/观点”，而空格后内容为研究的“观测值”（而非研究结论或需要验证的情形），［B］错误。$q$ WHERE id = 'da64bf42-59e9-5691-87b8-e0c56d0cc605'::uuid AND exam_id = 'e7dfeb60-9e71-5912-8e2c-0828e345b98c'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文语义＋介词辨析。
［解题思路］空格句以 They found 引出研究发现：“________更高腹部脂肪测量值”的“中年人”流体智力测量值……结合上句提到的研究方式“将 4,000 多名中老年人的腹部脂肪测量值和其流体智力变化数据相比对”以及上段说明的研究发现“流体智力下降与人们的体脂增加相关”，可知空格词应表示“具有/显示出”等，［A］with 可表示“拥有或携带某物/具有某种特征”，符合文意。
［错项排除］［B］above 表示“（数目、水平等）超过；（重要性、质量）胜过”，随后一般跟“一个定值”而不是“比较级”，例：above 6% / average（超过 6% / 超过平均值）；［C］by 常用于引出“方式”或“施动者”，例：pay by cheque / knocked down by a bus（用支票付款 / 被公共汽车撞倒）。［D］against 表示“比照某物，和某物相比”，例：weigh the benefits against the cost（权衡利益与成本得失）。三项均无法在“中年人”与“更高的腹部脂肪测量值”间构成合理逻辑，故排除。$q$ WHERE id = 'c9c1bcf0-7ebd-5ed6-8bc2-1560f79cd2f5'::uuid AND exam_id = 'e7dfeb60-9e71-5912-8e2c-0828e345b98c'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文语义＋固定搭配。
［解题思路］结合上文可知，空格动词应体现“腹部脂肪越多，流体智力越易衰退”这一关系以及“将腹部脂肪测量值和受试者流体智力变化值进行比较”的研究方法，即腹部脂肪测量值越高，流体智力测量得分越低，“score ＋ 具体数值或表示好/差的副词及其比较级 ＋ on ＋ 某一方面”表示“在某项指标或测试中的具体得分情况”，例：scored 98 / highly / higher on TOEFL，［C］scored 符合文意。
［错项排除］［A］lived (on)、［B］managed (on) 表示“靠……生活”，后面接“谋生所依（物品/工作等）”，而空格后的“更差的流体智力测量值”显然不属此类。［D］played (on) 后常跟表示情绪的词，意为“利用某人的感情”，例：Advertisements often play on people's fears.，该词也无法与“测量值”搭配。$q$ WHERE id = 'c0c0fc04-8389-5d37-b32a-234a6448a4e0'::uuid AND exam_id = 'e7dfeb60-9e71-5912-8e2c-0828e345b98c'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文语义＋固定搭配。
［解题思路］空格句大意为：随着岁月________，腹部脂肪越多的中年人流体智力越低。结合首段所述流体智力的变化规律“随年龄增长而衰退”，以及腹部脂肪的通常变化规律“随年龄增长而增加”，可知空格词应表示“（岁月）流逝/（时间）推移”，as the years go by 为固定表达，意为“随着时光流逝”，［D］went by 正确。
［错项排除］［A］ran out 表示“（资源、燃料等）耗尽，用完”，例：Supplies are running out.（给养快耗尽了。）。［B］set off 表示“（某人）出发（前往某地）”，例：They set off at a steady pace.。［C］drew in 通常与 days/nights 搭配，表示“（天黑）渐早；（白昼）渐短”，例：The nights/days are drawing in.。三项均无法表示“（时间）流逝/人的变老”，故排除。$q$ WHERE id = '4c1aafde-a8cd-5a91-b956-b024f1bf1e7f'::uuid AND exam_id = 'e7dfeb60-9e71-5912-8e2c-0828e345b98c'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］句内语义＋因果逻辑链。
［解题思路］空格所在分句指出，这种联系（腹部体脂堆积与流体智力衰退相关）可能________腹部脂肪过多导致的免疫力变化。resulted from 提示“免疫力变化”为“腹部体脂堆积→流体智力衰退”的中间环节，因此空格词应引出原因，搭建“根本原因（腹部脂肪增加）→直接原因（免疫力变化）→最终结果（流体智力衰退）”的完整因果链条，［B］attributable (to) 符合文意。
［错项排除］［A］superior (to)、［C］parallel (to) 分别用于比较两种事物的优劣性/相似性，而本句显然是在围绕同一主题展开（the association ... resulted from excess abdominal fat）。［D］resistant (to) 表示“前一种事物不受后一种事物的影响”，与文意恰恰相悖。$q$ WHERE id = '982f28ab-aabb-5a04-a764-d57725fea308'::uuid AND exam_id = 'e7dfeb60-9e71-5912-8e2c-0828e345b98c'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］句内平行对比。
［解题思路］句中 For women ... attributable to changes in immunity ...; in men ... the immune system did not appear to ... 形成平行对仗结构，分别说明“女性/男性的免疫力”对“这种联系（腹部体脂堆积与流体智力衰退相关）”的影响，空格词应与 attributable 语义指向一致，表示“有因果关联/牵涉”等，［C］involved 可表示“某物是某种情况/事件/活动的重要参与者或影响因素”，符合文意。
［错项排除］［A］restored（恢复）、［B］isolated（隔离）、［D］controlled（控制）均无法在句内形成“女性身上的这种联系跟免疫力有关 vs 男性身上的这种联系跟免疫力无关”的句内平行对比关系，故均可排除。$q$ WHERE id = '402911f2-dc0a-591b-92bb-bc04c37fd1e3'::uuid AND exam_id = 'e7dfeb60-9e71-5912-8e2c-0828e345b98c'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］句内语义＋文章主旨。
［解题思路］and perhaps lead to ... 引出对未来研究的另一项期许：带来针对男性和女性的不同________。结合本句 could ... and perhaps lead to 带有的递进语义、上句“腹部脂肪与流体智力相关的原因存在性别差异”以及第二段②句“研究的根本目的是通过改变生活方式延缓流体智力衰退”，可知 lead to different ________ for men and women 应体现对症下药，即针对男性和女性研制出不同的疗法/药物来延缓流体智力衰退，［D］treatments 符合文意。
［错项排除］［A］compensations 指“对某人所受伤害或损失做出补偿”，似乎符合语义要求，但随后不能是“人（men and women）”，而应该是“流体智力的衰退”。［B］symptoms 指“表明身体或精神状况不佳的变化/症状”，“带来不同症状”不符合研究的作用。［C］demands 与 for 搭配时表示“对……的需求”，“未来研究带来对男性和女性的不同需求”显然不符合逻辑。$q$ WHERE id = '2a1df685-31c7-5c04-9701-6ec371875230'::uuid AND exam_id = 'e7dfeb60-9e71-5912-8e2c-0828e345b98c'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］段间逻辑＋副词辨析。
［解题思路］上段末句憧憬未来研究成果（It is hoped that future studies could ...），空格句转而向读者提出建议（there are steps you can ...），可见空格词应体现平行并列关系，指向两个方面的建议。［B］Meanwhile 意为“与此同时”，用于引出某种情况/事物的不同方面，符合文意。
［错项排除］［A］Likewise 用于“引出前一事物的同类或相似事物”，强调相似性。［C］Therefore 用于“引出前一事物造成的结果”，体现因果关系。［D］Instead 用于“引出前一事物的替代做法”，强调选择性。空格词前后两句为“解决同一问题的两个并行努力方向”，而非强调相似性、因果关联或取舍选择，故三项均可排除。$q$ WHERE id = 'e3871e32-2908-559f-8f90-8a544a7a6093'::uuid AND exam_id = 'e7dfeb60-9e71-5912-8e2c-0828e345b98c'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］句内语义＋固定搭配。
［解题思路］空格词位于嵌套了定语从句的 there be 句型中，从句可改写为 you can ________ steps to ...。to 后的内容指向目的（减少腹部脂肪，保持肌肉量），可见空格词应表示“采取/使用（方法）”等，take steps to 为固定搭配，表示“采取措施以做到某事”，［D］take 正确。
［错项排除］［A］change (steps)、［C］count (steps) 分别表示“改变步骤”、“计算步数”，而上下文中并未提及做某事的具体步骤/程序，可排除。［B］watch 常用于 watch your steps 这一固定表达中，意为“当心台阶；小心走路”，该表达既不符合文中语境，也与文中形式有出入，可排除。$q$ WHERE id = '52eb6681-6649-5925-827d-d1742d6658c3'::uuid AND exam_id = 'e7dfeb60-9e71-5912-8e2c-0828e345b98c'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］句内因果逻辑链＋上下文语义＋固定搭配。
［解题思路］空格句中以 to ... in order to ... 构建因果目的链：采取措施→减少腹部脂肪、保持肌肉量→维护自身的身心________。联系贯穿全文的主旨“减少腹部脂肪、增加肌肉量可延缓流体智力衰退”，可知空格词意在说明“采取措施”的根本目的。physical and mental well-being 为固定搭配，表示“身心健康”，［A］well-being 正确。
［错项排除］［B］process、［C］formation 分别指向事物的“发展”和“形成”过程，而文中的建议对象为“中老年人”，身心状态已趋向成熟和稳定，且“形成”“发展”通常不与 protect 以及 physical and mental 搭配。［D］coordination 强调“各部分形成一个整体共同运作”，而文中 both“两者都”表明此处仍将“生理的”和“心理的”看作彼此独立的部分，且上下文中并未涉及“身心的协调”。$q$ WHERE id = '351be514-6a76-5eac-a2c2-7f2582eb9d22'::uuid AND exam_id = 'e7dfeb60-9e71-5912-8e2c-0828e345b98c'::uuid;
UPDATE public.questions SET explanation = $q$［精准定位］首段首句提出事件“今年火车票价又一次上涨”并反问火车运营商如何才能对此作出合理解释，暗传作者态度“此举不合理”；②③句介绍运营商涨价的两大特点“涨价频繁”“涨幅过大”，进一步明确作者态度：今年火车客运票价上涨不合理，［C］正确。
［命题解密］unreasonable 概括 How can ... possibly justify ...、well above ... CPI ... 暗含的作者态度。
［错项排除］［A］将末句“今年的涨幅远高于（well above）通胀水平”篡改为“二者水平相当（kept pace with）”。［B］对①句反问 How can ... possibly ... 断章取义，认为“涨价令通勤者大感惊讶”，但由②句“火车票价每年必涨”可知，通勤者对此应该是“毫不意外”。［D］由②句“票价上涨给通勤者带来沉重的负担”过度推出“火车运营者的负担相应减轻”，但文中并未提及这种关系，该项属于主观臆断。
［技巧总结］本题就首段命制作者观点态度题，文中并未明示作者态度，考生需从反问（How can ... possibly）及频率/幅度描述（grimly reliable annual ritual / well above CPI）中提炼出作者的不满立场，锁定［C］。$q$ WHERE id = '18273da9-a241-5a85-8748-90ad5fa3e02a'::uuid AND exam_id = 'e7dfeb60-9e71-5912-8e2c-0828e345b98c'::uuid;
UPDATE public.questions SET explanation = $q$［精准定位］第二段①句介绍政府允许提价的原因：铁路网的投资运营成本理应由其使用者（those who use it）而非全体纳税人承担。②句列举两个典型的人物具体说明①句所述原因：一位驾车出行、靠退休金度日的人凭什么要补贴一位股票经纪人的日常通勤（the daily commute）？即谁乘车，谁买单，不乘车者没有义务为火车乘客买单。股票经纪人是“火车乘客/铁路网使用者”的典型代表，［B］正确。
［命题解密］rail travelers 同义替换①句 those who use it / the rail network，也体现②句 daily commute。
［错项排除］［A］指向“林肯郡一位开车出行的领养老金者”，与股票经纪人所代表的“火车乘客”正相对。［C］利用①句中的 investing 设置干扰，但“投资者”未在文中出现，更非股票经纪人所代表的对象。［D］指向①句“普通纳税人（the general taxpayer）”，但本文中强调其有别于其他纳税人的“火车乘客”身份，选项忽略了这一点。
［技巧总结］本题就第二段的例子命制写作目的题，锁定①句取舍结构 should be borne by ... rather than ... 与②句对比关系，明确股票经纪人代表“火车乘客”，锁定［B］。$q$ WHERE id = '2bae4104-0bc6-5ebd-aac2-851a420f7c1a'::uuid AND exam_id = 'e7dfeb60-9e71-5912-8e2c-0828e345b98c'::uuid;
UPDATE public.questions SET explanation = $q$［精准定位］第三段①句指出事实：过去一年，通勤者遭遇了严重的铁路罢工活动。②句中，作者提出，乘客既然支付了高昂的乘车费用，就理应能够要求基本水平的服务。联系两句可知，罢工导致铁路停摆，火车运营商未能提供基本的服务，［C］正确。
［命题解密］［C］项中的 failed to 明确 should be able to 传达的“实际未能”这层否定含义。
［错项排除］［A］源自④句 should receive compensation，但这是作者的看法，实际上运营商并未进行补偿，选项与事实相悖。［B］根据③句 the unions 以及常识主观臆测而来，实际原文并未提及。［D］源自①句 the worst rail strikes、④句 have been worst affected，但张冠李戴：原文强调罢工给“通勤者”造成严重影响，而非给“火车运营商”带来巨大损失。
［技巧总结］本题难点在于利用两重让步—转折逻辑反推运营商“未能提供基本服务且并未补偿乘客”，锁定［C］。$q$ WHERE id = '7f640a39-c8ce-5c30-bbe9-9fe5219c288a'::uuid AND exam_id = 'e7dfeb60-9e71-5912-8e2c-0828e345b98c'::uuid;
UPDATE public.questions SET explanation = $q$［精准定位］末段末句指出，虽然国有化威胁可能目前暂时得以解除，但是火车运营商若不立即处理乘客的愤怒情绪，这一威胁将会更猛烈地卷土重来。可见［D］a change of ownership 正确。
［命题解密］［D］a change of ownership 是对 The threat of nationalisation ... will return 的正确解读，体现铁路公司面临的终极威胁：若不能平息乘客怒火，铁路运营很可能将面临所有权变更——“私有”变“国有”。
［错项排除］［A］the loss of investment、［C］a reduction of revenue 由③句推测若乘客不满则不愿支付高额票价，但这两项一方面夸大了事实（减少的是车票收入而非所有投资/收入），另一方面未能体现运营商面临的终极威胁“国有化”。［B］由①句 can continue to operate 反向推测而来，误以为乘客的愤怒情绪会导致铁路运营瘫痪，但原文实际指“罢工”会导致服务瘫痪。
［技巧总结］本题为广义因果细节题，顺藤摸瓜锁定 if the justified anger of passengers is not addressed → The threat of nationalisation will return，确认［D］正确。$q$ WHERE id = 'b76dfeaf-1282-5b86-8489-8dc974c15b5d'::uuid AND exam_id = 'e7dfeb60-9e71-5912-8e2c-0828e345b98c'::uuid;
UPDATE public.questions SET explanation = $q$［精准定位］根据 CCT 定位至第二段。②句指出，被称作“有条件现金转移（CCTs）”的这类社会援助计划旨在减少不平等，打破贫困的恶性循环，故 CCT 计划旨在帮助贫困家庭改善经济状况，［B］正确。
［命题解密］“题干＋正确项［B］”是对②句信息的同义改写，题干中 aim to、选项中 help poor families get better off 分别同义改写句中的 are designed to、break the cycle of poverty。
［错项排除］［A］、［C］根据段中碎片信息“要求人们让孩子接受教育或接受常规医疗服务”捏造出改善医疗和教育体系，原文提及教育、医疗信息是为了举例说明 CCT 计划提供资金的前提条件，两项均将该前提条件曲解为计划宗旨。［D］源自首段①句所述情形 rate of deforestation has slowed，但由首段②句可知，该情形是印尼 CCT 计划产生的意料之外的附带效果，而非计划初衷。
［技巧总结］本题就 CCT 计划创立目的设题，依据 CCT 定位至第二段 are designed to 短语，紧跟其后的 reduce inequality and break the cycle of poverty 直接锁定［B］。$q$ WHERE id = '9cd0087a-6b6a-5ae2-b529-7626da24b515'::uuid AND exam_id = 'e7dfeb60-9e71-5912-8e2c-0828e345b98c'::uuid;
UPDATE public.questions SET explanation = $q$［精准定位］第五段②句引出费拉罗的研究：他想了解印度尼西亚的扶贫计划（即上文的 CCT 计划）是否影响森林砍伐。第六段①句指出其研究方法（根据卫星数据分析了该国七千多个林村的年度林木减少情况）及研究发现（扶贫计划与森林砍伐的变化有关）。综合可知，此项研究意在探究 CCT 计划与森林减少的关联，［C］正确。
［命题解密］正确项［C］是对第五段研究目的及第六段研究发现的合理概括，其中 relation (CCTs, forest loss) 分别对应文中的 is associated with、poverty-alleviation program、deforestation。
［错项排除］［A］由第四段③④句中 CCTs、supported、people 望文生义而来，supported 指向“研究结果证实传统看法”而非“印尼居民接受 CCT 计划”。［B］将首段及第六段费拉罗分析的对象 annual forest loss（“年度森林减少量”）偷换为 annual rate of poverty alleviation（“年度减贫率”）。［D］由第五段末句信息以及末段信息臆断而来，非费拉罗的研究内容。
［技巧总结］只有［C］同时涵盖了“扶贫（CCT）”和“森林（forest loss）”两个核心对象，其他三项均偏离研究主题。$q$ WHERE id = 'a049af7d-18aa-548e-be7d-528b344d2739'::uuid AND exam_id = 'e7dfeb60-9e71-5912-8e2c-0828e345b98c'::uuid;
UPDATE public.questions SET explanation = $q$［精准定位］文末句引述了费拉罗对 CCT 计划价值的看法：该计划即使没有减贫效果，也有利于减少森林砍伐，而减少森林砍伐有利于应对二氧化碳排放问题，单就这一方面的价值就超越了该扶贫计划的成本。由此可知，费拉罗认为 CCT 计划有巨大环保价值（即可以通过减少森林砍伐缓解气候变化），［C］正确。
［命题解密］正确项［C］是对末段末句人物引语的合理推断与提炼，文中 the value of the avoided deforestation just for carbon dioxide emissions alone 强调减少森林砍伐在吸收二氧化碳方面的价值意义。
［错项排除］［A］曲解末段②句信息（针对印尼 CCT 计划的研究结果也许适用于亚洲其他地区），且把原文的委婉语气（may）偷换为肯定语气（will）。［B］将第二段②句的 reduce inequality 与地区信息杂糅，捏造出“地区间经济不平等”，但文中 inequality 指社会阶层间贫富差距。［D］用第七段②句水稻生产相关信息设置干扰，贫困农民把 CCT 资金当作歉收临时保险，不必再毁林开地，故实际上不利于扩大水稻生产。
［技巧总结］结合末段引语与全文主旨（印尼 CCT 扶贫计划有助于减少森林砍伐），直接锁定体现环保作用的［C］。$q$ WHERE id = 'fc6d5e9a-e21a-5ba6-a87f-4a30e8f6d9a1'::uuid AND exam_id = 'e7dfeb60-9e71-5912-8e2c-0828e345b98c'::uuid;
UPDATE public.questions SET explanation = $q$［精准定位］本文首段先点明全文主旨（印尼的一项扶贫计划有助于减少森林砍伐，即有环保作用），随后第二段详述印尼实施的扶贫计划（即 CCT 计划），第三、四段转而阐述“扶贫可能与环保相矛盾”这一传统看法；第五至末段围绕 Ferraro 的研究展开论述，指出印尼的扶贫计划实际上有环保作用（呼应开篇主旨）。综合可知，本文意在论述一项扶贫计划（CCT 计划）所带来的环保效果，［A］最贴合此意。
［命题解密］正确项［A］是对全文主述内容的高度概括，a program 对应印尼实施的一项扶贫计划（CCT 计划），effects 对应该扶贫计划产生的效果/影响。
［错项排除］［B］中 debates（对立看法）虽然呼应了传统看法与新发现，但文中并非并列陈述两种观点，而是以新发现驳斥旧看法。［C］聚焦研究过程，［D］仅聚焦研究结果的适用性层面，两项均偏离全文论述的重点（研究发现）。
［技巧总结］先把握全文主旨“印尼一项扶贫计划有助于减缓森林砍伐率”，再将其抽象为“某项计划产生的效果”，故锁定［A］。$q$ WHERE id = 'e7e0e0e8-0ebf-543f-b590-64b5ef4c45a2'::uuid AND exam_id = 'e7dfeb60-9e71-5912-8e2c-0828e345b98c'::uuid;
UPDATE public.questions SET explanation = $q$［精准定位］第一段指出，作者在推特上发布“微笑的维多利亚人”照片持续引发热议，人们惊讶地看到他们其实也会开怀大笑、显得更加生动真实（more human），彻底颠覆了人们此前认为维多利亚人过分拘谨刻板的印象。故［A］changed people's impression of the Victorians 正确。
［命题解密］正确项［A］契合首段人们对维多利亚人印象的变化：过分拘谨（19th-century prudery）→开心嬉闹且确实会笑（had fun and could, and did, laugh ... more human）。
［错项排除］［B］由②句中“这些推文持续引发热议”臆断出“社交媒体对于维多利亚时代研究很重要”，无任何信息支持；［C］偷换主语，重新评估维多利亚人对公众形象理解的是“看到照片的人们”，而非“作者在 Twitter 上的推文”；［D］根据首段关键词 Victorian 和 photographs 捏造选项，与第一段所述内容无关。
［技巧总结］本题为事实细节题，定位至②句后需继续往后读③④句具体影响（People have been surprised to see ... laugh / seem to become more human），即可锁定［A］。$q$ WHERE id = '23fddf12-ae28-5a1f-a266-4e821a2072b7'::uuid AND exam_id = 'e7dfeb60-9e71-5912-8e2c-0828e345b98c'::uuid;
UPDATE public.questions SET explanation = $q$［精准定位］题干问及作者引用马克•吐温之言的目的，应到马克•吐温的话语之外寻找作者观点，由此锁定第六段首句。该句首先指出，露齿笑有失身份，也即拍照时不应该笑，随后对比两类人（drunks, tramps, and music hall performers vs properly bred persons）指出，粗俗之人才会咧嘴大笑，而这种举止与教养良好的人并不相称。再结合马克•吐温的例子“尽管他喜欢纵情大笑，却认为拍照时微笑是愚蠢之举”，可见“在维多利亚时代，拍照时不得微笑的观念已根深蒂固、深入人心”，［A］正确。
［命题解密］正确项［A］符合第六段首句“露齿笑有失身份”这一社会观念，同时也符合例子本身“马克•吐温虽喜欢开怀大笑，却认为拍照时绝对不能微笑”之意。
［错项排除］［B］结合首段“作者发现了不少维多利亚时期人微笑的照片”推断而来，但第二段即指出“大部分摄影作品中的人物表情严肃”，末段亦体现社会主流观点“微笑有失身份”。［C］将 nothing more damning than a silly, foolish smile vs enjoyed a hearty laugh 传递的“马克•吐温观点与其自身性格矛盾”误解为“马克•吐温观点与他人观点相矛盾”。［D］由马克•吐温的写作风格臆断出“其观点发人深省、引人深思”。
［技巧总结］本题为写作目的题，解题技巧是跳出例子本身，寻找上下文中的作者观点，因为例子永远是为观点服务的。如本题，根据题干中 Mark Twain 定位至第六段②句，该段只有两句话，因此该例子要证明的观点就是①句所揭示的社会观念“露齿笑有失身份”。结合例子本身来理解，就可以“既见树木，又见森林”了。$q$ WHERE id = '1908c78f-7326-5751-89b3-b21e8d56a442'::uuid AND exam_id = 'e7dfeb60-9e71-5912-8e2c-0828e345b98c'::uuid;
UPDATE public.questions SET stem = $s$There has long been concern that broadband providers would ________.$s$ WHERE id = '4dfd010c-9b7d-5e11-b5ef-00958a74fb7a'::uuid AND exam_id = 'e7dfeb60-9e71-5912-8e2c-0828e345b98c'::uuid;
UPDATE public.questions SET stem = $s$Faced with the demand for net neutrality rules, the FCC ________.$s$ WHERE id = 'b59e2edb-8039-5fb4-96a1-a6f398578784'::uuid AND exam_id = 'e7dfeb60-9e71-5912-8e2c-0828e345b98c'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文逻辑＋内容一致性。
［答案敲定］由选项分析可知，［G］为本题备选项。［G］指出人工智能招聘相较于人工招聘的优势“能查看更多简历，筛选出更具潜力的求职者”，即人工智能可以让更多求职者得到被考虑的机会，并更多基于求职者的能力（而非性别、种族等因素）确定人选。［G］与空格所在段标题“助益企业招聘”相符，且可视作是在阐明人工智能招聘在公平性上的出色表现，以论证空格上文观点“人工智能招聘更加公正，可以去除偏见”，并导出空格下文例子“人工智能如何去除偏见”（doing this 回指 using artificial intelligence to remove ... bias），故［G］为正确项。$q$ WHERE id = 'f8a0a20d-34c2-5bd6-8d54-b2302e095ec6'::uuid AND exam_id = 'e7dfeb60-9e71-5912-8e2c-0828e345b98c'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文逻辑＋代词指代＋内容一致性。
［答案敲定］由选项分析可知，［A］［B］［C］为本题备选项。［C］介绍 Acquisio 这类公司可以分析各个网络平台的广告投放效果并就此作出调整及建议，可与空格上文例子“Phrasee 公司借人工智能分析营销邮件主题以提高邮件打开率，并因此带来巨大收入提升”形成并列（One company ... There are also companies ...），共同说明人工智能在营销领域的应用，契合空格所在段标题“提升营销效果”，又可与空格下文专家评论“These ... tools”构成回指，因此［C］正确。
［干扰项排除］［A］着眼于人工智能代员工完成枯燥查找任务，与标题“提升营销效果”不符，故排除。［B］举安永会计事务所借用人工智能辅助审查合同为例，同样无法与“提升营销效果”契合，故排除。$q$ WHERE id = 'f2e64196-d69e-5cfb-9032-f077f96e3461'::uuid AND exam_id = 'e7dfeb60-9e71-5912-8e2c-0828e345b98c'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文逻辑衔接＋词义复现。
［答案敲定］由选项分析可知，［A］［B］［G］为本题备选项。［B］叙述安永会计事务所利用人工智能协助员工审查合同，从而使审计过程更快、结果更准确（faster and more accurate），即人工智能的审查功能可以提高数据准确度和工作效率。空格前两句概述人工智能可以提高数据的价值，帮助人们做出更明智的决策，［B］项是对前两句的具体例证，而且选项中的 more accurate 恰好呼应小标题 Improved accuracy，故［B］为正确项。
［干扰项排除］［A］侧重人工智能帮人分担枯燥的任务，未提及使数据或信息更准确，故排除。［G］说明人工智能浏览更多简历筛选求职者，无法彰显“更可靠、更准确”，且更契合空 41 语义，故排除。$q$ WHERE id = '740d2d45-5cf5-51ab-9ee9-67e39b853450'::uuid AND exam_id = 'e7dfeb60-9e71-5912-8e2c-0828e345b98c'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］语义一致性＋上下文逻辑衔接。
［答案敲定］由选项分析可知，［D］为本题备选项。［D］描述理想情况“（利用人工智能）预测需要立即予以关注的问题并指引员工去做有益（于解决问题）的事情”，可与空格前一句虚拟情形“（未利用人工智能）出了问题再去弥补会耗费太多财力”形成对比，凸显人工智能在检修基础设施、防止发生设备故障及泄漏等方面的作用，也可与本段小标题“保护和维护基础设施”相契合，故［D］正确。
［干扰项排除］［E］涉及保险定价风险，［F］涉及金融客服聊天机器人，均与“保护和维护基础设施”主题无关，故排除。$q$ WHERE id = '319e8a88-16b2-54d3-9a30-cdd5f223d922'::uuid AND exam_id = 'e7dfeb60-9e71-5912-8e2c-0828e345b98c'::uuid;
COMMIT;
