-- 2020 Kaoyan English II (ky2) Quality Audit Fixes
-- Exam ID: ee996af1-3aaa-5380-9465-08125c4db713
-- Fixes: rewrite Q26 mismatched explanation; strip leaked YB vocab/two-column OCR blocks in Q7,11,17,20,21,33; fix unadapted Part B quotes in Q41,43,45; polish OCR typos.

BEGIN;

UPDATE public.questions SET explanation = '［考点提炼］句间语义逻辑+副词短语辨析。
［解题思路］空格词在句中作插入语，可先看句子主干信息A calm，rule-following child...better... than...a younger sibling，可知该句是针对上句宽泛结论children respond differently...（不同孩子对同种育儿风格反应不同）给出的具体实例——性格、年龄不同，则反应不同（更稳重、守规和年长的孩子适应力更强），故空格词应表“举例说明”，[B]正确。
［错项排除］[A]in addition（=also，as well）表并列，位于句中时，前后信息完整（其后常为省略形式），互为补充，如They study their instruments and，in addition，theory and music history.（他们研究其乐器，还研究其理论和音乐史。），文中空格前后皆不完整，需相连才能构成完整信息（better...than... a younger sibling），故两者并非并列关系。注：副词短语In addition多见于句首，位于句中时常由and、but等连词引出。[C]at once（=immediately；without delay或at the same time）表时间，用于强调动作在短时内或同时发生/实现，如Come here at once！（马上到这里来！），Don''t all speak at once！（大家不要同时讲！）；[D]by accident表方式，用于说明某事的发生是偶然、非刻意的，如Helen got into acting purely by accident.（海伦当演员完全出于偶然。）；文中③句谓语为respond better，为普遍状况，而非短时内或偶然之事，故排除两项。' WHERE id = 'f69d94e1-5233-57eb-90d8-ce14d93e700c' AND exam_id = 'ee996af1-3aaa-5380-9465-08125c4db713';
UPDATE public.questions SET explanation = '［考点提炼］句内语义逻辑+形容词辨析。
［解题思路］maintain a style框定父母在疲惫而沮丧时无法做到的事情，空格词与composed（沉着的）并列，而选项中同属正面、与“耐心”相关的只有[A]tolerant。
［错项排除］干扰项均无法与composed构成并列关系，脱离“耐心”语义场，具体来看，[B]formal用于说明穿着、言语、行为等适合正式或重要场合，而文中育儿行为不涉及正式或重要场合。formal还用于说明教育或培训是“在学校获得的（而非个人实践所得）、正规的”，如She didn''t have any formal dance training.（她没受过任何正规的舞蹈训练。），但文中空格词限定的是父母育儿方式/姿态（style），而非孩子所受教导。[C]rigid利用其表面义“严格”干扰，但该词实为负面导向，用于说明法律或制度僵死不变从而过于严格，当说明“人”时，意为“古板、头脑僵化”，不合文意。[D]critical同样利用“严格出教育”这一常见认知干扰，但该词修饰名词、作“批评的”讲时，后接“含批评内容的载体”，如critical comments/articles（批判性的评论/文章）；critical还表“有判断力的”，此时可接“方式、方法”，但此义侧重“思考与审慎能力”，与“耐心育儿”并无关联。' WHERE id = 'dcaecf51-171f-514a-bf87-7eb6e77cefd3' AND exam_id = 'ee996af1-3aaa-5380-9465-08125c4db713';
UPDATE public.questions SET explanation = '［考点提炼］上下文语义+固定搭配。
［解题思路］空格句前句描述父母对孩子发怒时的表现及后果，too...does nobody any good说明表现过度。空格句指出，你（父母）希望可以[11]（让时光倒流）、重新开始。可见空格句应体现“父母为此前的发怒行为感到懊悔”；由句内逻辑（and提示衔接/并列）可进一步明确，[11]the clock 应与 start over 语义同向，表“回到过去、重新再来”。turn back the clock为固定搭配，表“使时光倒流”，[A]正确。
［错项排除］由语境可知，文中 the clock 以具象的“时钟”指代抽象的“时间”，[B]take apart（拆解；拆开）只体现对时钟的物理操作，无法传达抽象含义；[C]set aside（留出；不顾）“将时钟放在一边”指向“不顾时间（流逝）”；[D]cover up（掩盖）“遮盖时钟”指向“掩盖时间（流逝）”，均不符合原文所要传达的“悔恨过往行为、期盼时光倒转”之意。' WHERE id = '1092e8ea-d56a-5af5-8cc4-c3e93e6584a9' AND exam_id = 'ee996af1-3aaa-5380-9465-08125c4db713';
UPDATE public.questions SET explanation = '［考点提炼］上下文语义逻辑。
［解题思路］空格句指出，我们都愈发认识到为年轻一代树立宽容、耐心典范的。结合前句“父母失去冷静会给孩子树立缺乏情绪控制的范例”、下两句“这（指代“情绪控制”）是一项可让孩子受益终身的技能（help...throughout life）”、“情绪调节/控制是最重要的生活技能（most important... skills）”可推知本段逻辑链：①句暗示缺乏情绪控制力的后果→②句点明情绪控制力的重要性/价值/意义→③④句具体解释情绪控制力的意义，[C]符合文意。
［错项排除］[A]指向“树立宽容、耐心典范”的“本质、属性（the basic qualities）”[B]指向其“方法、技巧”[D]指向其“外在条件、环境”，虽能使②句单独成为逻辑自洽的句子，但与上下文逻辑链条脱节。' WHERE id = '6485db02-5f90-5a73-a225-7e8853312537' AND exam_id = 'ee996af1-3aaa-5380-9465-08125c4db713';
UPDATE public.questions SET explanation = '［考点提炼］上下文语义。
［解题思路］In fact（确切地说）提示④句在③句基础上说明“控制情绪”更重要/具体的作用，空格后stress呼应第二至四段所述父母发怒的诱因“压力、疲劳（exhausted、frustrated、fatigue）”，表明空格句所述“在被压力时调节/控制情绪的能力”能解决前文所述问题“父母在疲惫时易向孩子发怒”，空格词应表“影响/困扰”之意，be confronted by sth.指“面对（有威胁或难处理的事物）”，故[D]正确。
［错项排除］[A]、[C]均歪曲了压力对父母的影响，文中只提到压力会使父母无法控制情绪，并未提到压力会使父母思维混乱、虚实不分。[B]暗含“父母已被压力击溃、无可救药”之意，与文中建议的隐含义“父母可通过控制情绪避免被压力影响”相反。' WHERE id = '76df95d5-a5ad-5b2e-8695-95c5001c4199' AND exam_id = 'ee996af1-3aaa-5380-9465-08125c4db713';
UPDATE public.questions SET explanation = '［考点提炼］上下文语义+熟词僻义。
［解题思路］空格句指出，一个更现实可行的目标是父母在面临涉及孩子的情况时尽可能地保持镇静。回溯上文多次复现的信息“成为耐心的父母并不容易，父母时常被孩子逼得情绪失控”可知，situations involving your children应为“令人烦恼或失去耐心的、难应付的育儿时刻”，[A]trying用于说明“某事/人惹人烦、难对付”，故正确。
［错项排除］由上下文可知，空格词应体现处境对父母不利，首先排除含正向语义的[C]exciting。
[B]changing、[D]surprising虽可传达负面语义，但前者表意过于宽泛，不能直接指向文中关注的焦点情况“育儿中失去耐心而暴怒”，而后者与文中I understand this、We''ve all been there、it''scommon所暗示的该情况“司空见惯，父母皆有体会”相矛盾。' WHERE id = 'b8798c5f-8a80-58f0-9eac-1fd1ee11a1ed' AND exam_id = 'ee996af1-3aaa-5380-9465-08125c4db713';
UPDATE public.questions SET explanation = '［考点提炼］上下文语义+动词辨析。
［解题思路］空格句说明目标达成（goal与②句A more practical goal同指）的结果（promise you this、As a result... this goal）：父母和孩子都将从紧张的时刻中获益并[20]（摆脱出来），身心状态都得到提升。根据上下文以及and可知，[20]from stressful moments应和“从中获益”一样，皆体现积极结果，emerge from sth意为“（从困境或苦难经历中）幸存下来，摆脱出来”，故[B]符合文意。
［错项排除］[A]、[C]、[D]均可表示“与…分离，从…中出来”，但均含“因无法解决问题/被击溃而被动消极地逃避”之意，谈不上“最终结果积极、结局良好”。' WHERE id = 'a5439ffd-d7e6-5d7c-8338-89e3e4883c40' AND exam_id = 'ee996af1-3aaa-5380-9465-08125c4db713';
UPDATE public.questions SET explanation = '［精准定位］首段末句介绍奎因等的研究目标（tested whether）：测试老鼠是否能察觉机器鼠发出的社交信号，[A]正确。
［命题解密］“题干+[A]”同义改写首段末句，if...pickup...from non-living rats替换whether... detect...from robotic rats/non-living beings。
[B]、[C]均利用①句已知信息干扰，[B]改写identify friends...and enemies，但“接收社交信号以分辨敌友”是老鼠已被证实的能力，而非待证实的能力；[C]将need to be highly attuned to social signals断章取义为“老鼠对社交信号不够敏感”，并在此基础上臆断研究者想要观察是否可通过特殊训练提升其技能（attain...through special training）。[D]将研究目标“观察老鼠能否接收/识别（detect）机器鼠（其相似物）发出的社交信息”窜改为完全反向的“观察老鼠是否会向其发出（send out）信息”。
［技巧总结］本题就首段命制事实题，意在考查新研究的目的，要求考生辨别“研究背景/已知信息”与“研究目标/待验证信息”。可采用思路：先由②句To find out if this extends to...梳理首段逻辑“①句先介绍已知信息，②句引出研究者在已知信息基础之上的进一步研究”，从而明确“②句为正确项来源，且①句很可能被用于设置干扰”。随后重点分析②句，可进一步锁定正确项来源whether rats can detect social signals from robotic rats，并结合前半句得知robotic rats代表non-living beings，从而确定
[A]正确。其余选项或利用①句背景信息干扰（[B]、[C]），或窜改研究目标（[D]）。' WHERE id = 'c1e6378a-6818-577c-a6ae-2116d521addd' AND exam_id = 'ee996af1-3aaa-5380-9465-08125c4db713';
UPDATE public.questions SET explanation = '［精准定位］第六段①句指出，老鼠与设计简陋的机器鼠交朋友的行为出人意料；②③句解释：研究人员原以为要给机器鼠加上可活动的头和尾巴等，以使其更像老鼠，但事实证明这并不必要。第七段得出结论：老鼠对社交信号非常敏感，即使这些信号来自简单的机器鼠。可见，老鼠对社交信号的敏感超出研究者预期，[D]正确。
［命题解密］[D]正确解读第六段The readiness of the rats...was surprising...及第七段how sensitive...are to social cues，even when...传达的研究人员的“惊讶之情”。
[A]夸大其词：文中只提及“老鼠愿意与机器鼠交朋友”，由此无法推知“老鼠擅长适应新环境”。
[B]捏造比较：文中只提及老鼠对社交信号高度敏感，并未涉及与其他动物的比较。[C]与第七段②句相悖：“老鼠与儿童均可察觉到机器人发出的社交信号”表明“老鼠与儿童在社交方面表现相同”。
［技巧总结］根据题目位置（最后一题）及各选项内容（关于“老鼠”的论断）可知本题很可能考查研究结论。解题时需先把握核心发现，再确认具体细节：首先从首尾段快速提取核心信息：老鼠对社交信号十分敏感，即便这些信号来自简单的机器鼠，大致确定[D]为正确项。随后确认细节：[D]涉及研究人员对研究的预期，可定位至第六段首句surprising，并确认选项正确。而“老鼠适应新环境的能力”、“老鼠社交能力与其他动物的比较”文中均未提及，可排除[A]、[B]；[C]与第七段②句相悖，也错误。' WHERE id = '5bd17948-2aa2-5235-871a-60c49cf03a83' AND exam_id = 'ee996af1-3aaa-5380-9465-08125c4db713';
UPDATE public.questions SET explanation = '［精准定位］第二段解释CEO薪酬上涨的原因（①句The best model及③句one reason...）：全球顶级公司的商业机会在迅速增长，而CEO人才紧缺，可推知商业机会的增加扩大了顶级公司对CEO的需求，由此CEO薪酬上涨。故[C]Increased business opportunities for top firms.正确。
［命题解密］题干+[C]是对第二段①句的合理推断，其中Increased对应原文are growing rapidly。
［错项排除］[A]将①句中“迅速增长”的主体“顶级公司的商业机会”偷换为“公司数量（The growth in the number of corporations）”。[B]、[D]由①句“商业机会增多”及后几句global economy、U.S. economy等词捏造出原文并未提及的“经济好转（导致工资普遍上涨）”“主要经济体之间的密切合作”。
［技巧总结］结合题文同序原则可把解题范围锁定集中论述CEO pay rise的前两段，解题关键是在两段中找寻因果表达。第二段③句显性因果词one reason将原因指向“CEO的个人表现”，但没有选项可匹配；再进一步分析发现①②句出现了隐性因果表达The best model for understanding...及dynamic elements，分别指向“顶级企业商机暴增、CEO稀缺（故涨薪）”与“CEO人少却是推动全球经济的主力之一”，前者与[C]契合，后者虽与[B]似有交集却偷换因果（文中CEO努力是因，经济活力是果）。' WHERE id = '54323095-be2e-5176-90c9-b7c5c928c360' AND exam_id = 'ee996af1-3aaa-5380-9465-08125c4db713';
UPDATE public.questions SET explanation = '［精准定位］第四段②③句以让步转折逻辑指出：虽然上世纪70年代以来公司治理变得更为严格，但CEO高薪及上涨趋势恰恰出现于该强化治理时期，故[B]正确。
［命题解密］[B]是对②③句让步转折逻辑中让步信息corporate governance has become a lot tighter and more rigorous的合理概括。
[A]由①句普遍看法“CEO的高薪很大程度上是对员工的剥削”过度推断出原文未论及的信息“公司内部员工一直反对CEO拿高薪”。[C]源自商业常识“企业的商业战略往往影响薪酬水平：如果企业采取保守性战略，其薪酬水平通常也较保守”，但原文并未论及“商业战略”。[D]将②③句关键信息“公司治理力度不断强化（公司自我治理趋严）”曲解为“政府一再告诫公司强化治理（政府对公司的监管趋严）”。
［技巧总结］本题考查让步转折逻辑中的让步信息（由despite体现），定位句②③句中，②句为让步信息，可初步定为答案来源，③句为转折信息（Yet），可用于验证答案来源。具体来看，③句用强调句式“it is + 特定时期 + that + 发生的事件”凸显CEO薪酬上涨情形的特定时期背景during this period of stronger governance，其中stronger governance是对②句主干corporate governance... tighter and more rigorous的高度概括，由此提炼两句逻辑“正是在70年代以来公司治理趋严的这段时期CEO薪酬却在不断上涨”，可确定答案[B]。本题还可借助段落主旨解题：首尾句提示段落主旨要义——驳斥惯常看法“CEO高薪伤害普通员工利益/不合理”，认定其“保障总体利益/合理”，故②③句为论据，表面上介绍CEO涨薪的发生背景，实则以子之矛攻子之盾：既然CEO高薪不合理，则治理严时应“修正”；而事实却正相反。选项“内部反对”“战略保守”和“政府警告”与题干“CEO薪酬上涨”虽能构成矛盾关系，但恰恰迎合了惯常看法，无益于佐证段落主旨。' WHERE id = '8352b1f6-fedd-52fb-9482-b36ed5d5bbdd' AND exam_id = 'ee996af1-3aaa-5380-9465-08125c4db713';
UPDATE public.questions SET explanation = '［精准定位］第二段末句明确指出：马德里“清洁空气区”的未来看起来很不明朗。也即，它的命运尚未确定。故[D]正确。
［命题解密］正确项[D]fate...yet to be decided同义改写第二段末句future looks uncertain。
[A]根据第一段末句“市议会暂停实施”第二段首句“市长反对”捏造出其反对理由“（实施）效果不确定”，但很明显与第二段①句despite所引出的客观事实 its success in improving air quality（‘清洁空气区’在改善空气质量方面取得良好效果）相悖；[C]则根据第一段②句“暂停实施”第二段①句客观事实“在改善空气质量方面取得良好效果”糅杂臆造出“清洁空气区”效果良好，市议会不应该暂停实施，理应得到更严厉的执行”，且由第二段②句“市政府中止实施VS法官责令恢复”可知“马德里清洁空气区”面临的问题并非“执行不力”，而是“能否继续实施”。[B]将反对“清洁空气区”的主体由第二段①句中的“市长”偷换为②句中的“法官”，而②句明确指出“法官推翻市议会决定，并责令恢复收取罚金（也即，支持“清洁空气区”）。
［技巧总结］Which型事实细节题的典型解题思路是“利用选项关键词回文对应——比对判别对错”。如本题，首先根据试题命制顺序按照文章由前至后原则以及题干关键词将范围限定至第一、二段，再根据选项关键词（核心名词/动词）将各选项回文定位：[A]effects对应第二段①句its success in improving、[B]a judge对应第二段②句，[C]tougher enforcement对应第一段②句suspended enforcement，[D]Its fate对应第二段③句the zone''s future。随后一一比对发现，[D]为原文同义转述。' WHERE id = '90261b64-0cbf-5416-8616-78fe1f6fd83c' AND exam_id = 'ee996af1-3aaa-5380-9465-08125c4db713';
UPDATE public.questions SET explanation = '［精准定位］第三段①句指出市级污浊空气治理措施的一个薄弱之处：引发政治争议、易招致抨击；②句阐释原因：市级措施将空气清洁成本加诸车主个人而非引发有毒污染的真正“凶手”汽车生产商。可见，车主个人被迫承担了本不属于自己而应属于汽车生产商的责任，故[D]正确。
［命题解密］题干+[D]put too much burden on individual motorists是对第三段段落主旨句 Among other weaknesses，the measures...are...That''s because they put the costs...on to individual drivers...rather than on to the car manufacturers...的高度概括。
[A]将第三段②句取舍结构put the costs...onto A...rather than onto B中的A、B对调，将不公允对象由“车主个人”调换为“汽车生产商”（注：biased against...“对……有成见/不公允”与biasedfor/towards/in favor of...“偏袒……”为反向关系）。[B]将第一段②句作者观点“马德里市议会（city council）中止实施‘清洁空气区’这一行为可能致使该措施走向失败（demise）”曲解为市议会观点“马德里清洁空气区可能失败、不切实际（impractical）”，并将其上升为各城市措施的薄弱之处。[C]源自第三段①句politically contentious...vulnerable，错误有二：一将“引发政治争议（即，各派政治家们观点对立）”曲解为“观点一致：政治家们认为处罚力度不够”；二将“易招致抨击、脆弱不堪（即，措施可能被否决/推翻）”曲解为“治理力度不够、太轻”。
［技巧总结］常规思路：定位段围绕“市级措施的薄弱之处”展开论述，关键是理清其中论述逻辑、剥离次要信息、明确weaknesses所指。首先由①句从属结构Among other weaknesses，the measures... are A确定A为所举市级措施的薄弱处：引发政治争议。再由回指词 + 因果标志词结构（That''s because）可知②句解释①句，而取舍结构Bratherthan（而非）C提示争议来源：将空气净化成本错误施加于车主个人而非汽车生产商。最终敲定[D]。非常规思路：纵观选项发现各选项指向不同人物主体，其中B、C的city councils、politicians在段落中（由weakness可定位至第三段）并无明确提及，而A的car manufacturers、individual motorists则原词复现或同义复现段末原文，进而细读该句发现取舍结构put...onto A rather than onto B，最终锁定[D]为正确项。' WHERE id = 'f7205989-7a7a-55d8-ac84-ac612c79b4d5' AND exam_id = 'ee996af1-3aaa-5380-9465-08125c4db713';
UPDATE public.questions SET explanation = '［精准定位］第四段③句指出：如果2021年将超低排放新区扩展至南北环路，一定会激起众多即将受影响的汽车车主的强烈反对，故[A]正确。
［命题解密］正确项[A]arouse strong resistance同义改写③句spark intense opposition。
[B]将第四段③句“萨迪克·汗选举成功将扩展Ulez”颠倒为“扩展Ulez将使萨迪克·汗选举成功”。[C]将第五段③④句所述Ulez的作用“改善空气质量、保障居民生命健康”偷换为“改善交通状况”。[D]将第四段③句Ulez扩展的影响对象“汽车车主”偷换为“汽车生产商”，进而得出Ulez扩展阻碍汽车的生产制造。
［技巧总结］本题考查作者针对Ulez扩展后果/影响的看法。解题关键在利用关键词定位，再于定位句中借助观点表达、因果表达以锁定正确答案。如本题，可先借助题干中extension、Ulez定位到第四段③句，随后借助句内观点表达it is sure to、因果表达spark intense opposition即可锁定正确答案[A]。' WHERE id = '2598625d-36e8-5343-a627-a6b80c073e95' AND exam_id = 'ee996af1-3aaa-5380-9465-08125c4db713';
UPDATE public.questions SET explanation = '［精准定位］第二段③句首先指出，Z世代清楚经济火车失事的惨状。④句紧接着解释：Z世代在2008年经济危机到来之时正是易受影响的孩子，当时他们许多人的父母失去了工作或毕生积蓄。由此可知，Z世代非常明白“严酷的经济形势是什么样子”，[C]正确。
［命题解密］正确项[C]中（keenly aware）what a tough economic situation is like是对③句（know）what an economic train wreck looks like的同义转换。
[A]对④⑤句强加因果，认为Z世代“对冒险不感兴趣”是迎合经济危机中“丢掉工作或毕生积蓄”的父母之“期待”的结果，但文中并未提及他们父母的期待。[B]将②句内容“职业顾问和专家认为Z世代是头脑清醒的经济实用主义者”歪曲为“Z世代认同并珍惜职业顾问的建议”。[D]将①句事实“Z世代与千禧一代不同”歪曲为“Z世代知道自己与前几代人的区别”。
［技巧总结］本题继续围绕Z世代进行考查，涉及Z世代的主观感受，解题关键是结合题干和选项中的关键词回文定位，然后比对信息确定答案。具体来看：题干中Generation Zs are keenly aware同义替换原文③句中Gen Zs know，因此正确答案应该是对原文what an economic train wreck looks like的同义改写，故可直接锁定[C]。其他三项均利用该段中涉及的其他对象进行干扰（[A]涉及“父母”、[B]涉及“顾问”[D]涉及“千禧一代”），均不是Z世代的认识对象。' WHERE id = '2cfa1cba-1f8c-5537-9e54-07e3ecc2aa39' AND exam_id = 'ee996af1-3aaa-5380-9465-08125c4db713';
UPDATE public.questions SET explanation = '［精准定位］根据题干人名Michelsen及关键词Generation Zs定位至第四段③④句。两句指出，Z世代寻求确定性与稳定性、不愿冒风险，[B]是对这一性格特点的同义改写。
［命题解密］正确项[B]是对looking for more certainty and stability、quite risk averse的同义改写。
[A]与Z世代“高度重视（工作）稳定性”所体现的“讲求现实（practical、pragmatist）”相悖。[C]、[D]将第三段个别词汇inspiring purpose、a sense of being dedicated to a cause体现的“崇高的职业目标、为崇高事业作贡献”分别歪曲为“Z世代辛勤工作”和“Z世代乐于帮助别人”，既不符合原文信息，原文中也未将Z世代与千禧一代在这两个方面的差异进行比较。
［技巧总结］本题考查两个群体之间的特征对比，可按照“分类整理各群体特征——与选项比对后确定答案”的思路解题，具体来看：1.Michelsen针对千禧一代和Z世代分别给出“追求更多灵活性”和“追求更多确定性和稳定性、极力规避风险”的描述；2.题干询问Z世代的特征，浏览各选项后可轻松锁定[B]。' WHERE id = 'af897db4-f759-5b85-bd9b-954409170201' AND exam_id = 'ee996af1-3aaa-5380-9465-08125c4db713';
UPDATE public.questions SET explanation = '［定位/考点］段落主旨匹配（第二段）。
［解题思路］第二段先借具体事例指出“在与同事相处时不要刻意隐瞒自己看法”，再说明理由：“刻意隐瞒的人会失去他人信任，坦承自我的人会受到好评（will be appreciated）”；最后给出明确行动建议：面对是“主动说出个人细节”还是“刻意将其隐瞒”之时，要选择坦诚（you should just be honest）。［E］Reveal, don''t hide, information（吐露信息，不要隐瞒）精准概括全段主旨。
［错项排除］其余干扰项（如［C］Tailor your interactions 对应末段“根据对象调整交流方式”、［F］Slow down and listen 对应第三段“学会倾听”）均偏离本段“坦诚相待、切勿藏私”的核心。' WHERE id = '82e47a1a-dad7-57e2-8c88-3b7454dc7b0d' AND exam_id = 'ee996af1-3aaa-5380-9465-08125c4db713';
UPDATE public.questions SET explanation = '［定位/考点］段落主旨匹配（第四段）。
［解题思路］第四段先从职场常态“工作中有固定的隔间搭档或密友（have a "cubicle mate" or special confidant）”切入，提出改进建议“拓展视野、去了解周围所有人（expand your horizons and find out about all the people around you）”，随后介绍具体做法“利用休息时间走动并结识不同同事”，并阐明这样做的好处——不仅能丰富工间休息时间，还能拓展公司内部人脉。［D］Spend time with everyone（花时间与所有人相处）精准契合该段主旨。
［错项排除］干扰项如［C］Tailor your interactions 强调的是沟通风格因人而异地调整（对应末段），而［G］Put yourselves in others'' shoes 侧重换位思考，均未体现本段“主动走出小圈子、与每位同事多接触相处”的重点。' WHERE id = '67639d59-e844-5ed0-9af8-bb8b8840b6fb' AND exam_id = 'ee996af1-3aaa-5380-9465-08125c4db713';
UPDATE public.questions SET explanation = '［定位/考点］段落主旨匹配（第六段）。
［解题思路］第六段建议读者留心所有同事喜欢或惯用的沟通方式（communication style），并在与他们互动交流时相应地调整自己的说话风格，使自己的互动方式与对方的偏好相契合。［C］Tailor your interactions（调整你的互动方式）与该段主旨完全一致。
［错项排除］［G］Put yourselves in others'' shoes（站在他人的角度看问题）的干扰源自末句 Consider the person that you''re dealing with in advance（预先考虑互动对象），但设身处地重在“理解他人立场或苦衷”，而本段预先考虑对方的目的是为了调整自身交流方式以匹配对方风格。' WHERE id = '8947e2e6-e3a2-58dc-9e94-c5b384b72e1e' AND exam_id = 'ee996af1-3aaa-5380-9465-08125c4db713';

COMMIT;
