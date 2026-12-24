-- Round 15: ky1 2015 audit fixes (strip option leaks, complete 9 truncations, fix quotes/parens)
BEGIN;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文语义＋名词性从句引导词。
［解题思路］由“空格前 That is（主语＋系动词）”以及“选项均为疑问词”可判断空格词为表语从句引导词。That 回指①句，而从句中主语为 a study（两所大学合作并发表的某研究），可见①句“朋友间没血缘关系却有 1% 基因相同”是该研究所得出的结果，空格词要能表示这一内容。四个选项中，只有 what 为连接代词，能回指上述研究结果，故［D］what 正确。
［错项排除］［A］when 和［C］how 均为连接副词，由 That is 引出时，分别用于“对前面提及的时间、（行为）方式等进行总结”。文中①句为“观点结论”，既非时间，也非方式，先排除［A］和［C］。单看首句内容，可以充当某情况的“原因”，但显然与②句 a study has ... 不能构成“因果逻辑”，故［B］why 错误。注：从语法角度看，关系副词所引导的从句句子成分需完整，连接词在句中作“状语”，而文中从句缺宾语（a study has ________），故不能由关系副词引导。$q$ WHERE id = 'ba3268de-1577-5f5d-9ce9-c876b6d5614f'::uuid AND exam_id = '865e5af8-24a4-58e1-bc9e-640f32d8e946'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］句内语义＋动词辨析。
［解题思路］结合上题分析可知，首句为②句 a study 的研究结果/结论，conclude 可作及物动词，后接“结论性内容”，故［B］concluded 正确。
［错项排除］［A］defended 利用其“支持（被批判方）”这一含义干扰，暗示①句观点广受争议，该研究极力为其辩解，不符合学术研究的宗旨。［C］withdrew 利用其“收回，撤回（之前所坚信的言论、评论、批评等）”这一含义干扰，暗示研究不再认可①句观点，但从句主语为 a study，可以说“撤回某研究”，但“某研究撤回某内容”不符合逻辑。［D］advised 后为“建议性内容”，而“朋友间……同有 1% 基因”明显不涉及建议，而是说明性内容。$q$ WHERE id = '29fac009-87d6-5c7e-89b0-fa0f193e34ea'::uuid AND exam_id = '865e5af8-24a4-58e1-bc9e-640f32d8e946'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］句内语义＋介词辨析。
［解题思路］空格句可还原为：The study conducted a genome-wide analysis ________ 1,932 unique subjects。空格介词要表现“分析”与“实验对象”的关系，on 与 analysis 搭配，表示“对……进行分析”，合乎逻辑，［C］on 正确。conduct an experiment / test / analysis on ... 意为“以……为对象进行实验/测验/分析”。
［错项排除］［D］by 引出动作的施动者，而文中 1,932 unique subjects 为实验对象，是被施动者。［A］for、［B］with 利用中文思维“为了／和 1,932 个实验对象进行分析”干扰，但脱离了实验的语境。$q$ WHERE id = '117401d7-9d6a-5a93-a51e-0be4d10bdf72'::uuid AND exam_id = '865e5af8-24a4-58e1-bc9e-640f32d8e946'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］句内语义。
［解题思路］which 通常指代“事情/物”，故应指代 analysis（分析），定语从句说明“具体的分析方法/过程”；空格后宾语 pairs of ... 指“成对儿的无血缘关系的朋友及陌生人”，已知研究结论为“朋友间具有 1% 相似基因”，而只有“对无血亲关系的朋友以及陌生人加以比较”，才能看出“共有基因”是否源于“朋友”这一亲密关系，［A］compared 意为“对两种事物进行考量从而找出两者异同”，符合文意。
［错项排除］干扰项分别利用“实验可能采取的组织方式（寻找成对的受试者、将成对的受试者分开、使成对的受试者相联系）”设置干扰，但定语从句先行词为“（研究）分析”，“寻找实验对象”属于“分析之前的准备工作”，与分析内容无关，故排除［B］sought。“把研究对象分开/联系起来”无法与 analysis 构成合理的主谓逻辑：“分析”不能发出“分开、联系”的动作，且 analysis 表示“仔细考虑或运用统计学方法理解或解释某物”，［C］separated 和［D］connected 为单纯性动作，不涉及统计学意义。$q$ WHERE id = '85cbfacc-7800-52a5-b60c-1dd6b42b9e48'::uuid AND exam_id = '865e5af8-24a4-58e1-bc9e-640f32d8e946'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文逻辑语义＋形容词辨析。
［解题思路］空格词是对 1% 的相似性定性并且能够与后半句遗传学家的观点构成让步—转折逻辑。首先从数字本身看来，1% 的比例非常小；而 1% 的相同基因已经堪比第四代表亲，显然这一数值对于遗传学来说意义重大。因此空格处语义应与之相反，体现“微不足道”的语义逻辑，［A］insignificant 符合文意。
［错项排除］［B］unexpected 和［D］incredible 都强调某种结果或事实在人们的意料之外，而文中并未涉及对于朋友间基因相似性的预期，故谈不上“出乎意料”或是“难以置信”。［C］unreliable 表示对 1% 这一数据的真实可靠性提出质疑，但文中并不涉及任何对实验结论的质疑。$q$ WHERE id = '6dc83e68-f31e-5f77-b70f-61867a957b2f'::uuid AND exam_id = '865e5af8-24a4-58e1-bc9e-640f32d8e946'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文语义＋动词辨析。
［解题思路］their fourth cousins 也即是指第四代表亲，亲属关系得上溯到共同的“玄（外）祖父”这一辈，可以说是“超远房表亲”，因此可以推断“大部分人”和其“第四代表亲”关系并不亲近，可能不熟悉、不认识其第四代表亲，［D］know 符合文意。
［错项排除］空格部分 do not even ________ their fourth cousins but somehow manage to ... 反向表明：从常理上来说，“their fourth cousins”应该是“manage to select as friend ...”的基本前提，而“‘拜访’或‘想念’第四代表亲”显然不可能是“能够挑出……亲戚的人作为自己的朋友”的基本条件，因此排除［A］visit、［B］miss 两项。［C］seek 利用其字面含义看似呼应后半句 select 一词，但 seek 作及物动词时，其后往往接“物”，如“住所、工作、路线、帮助、建议等”，若表示“挑选出某人”，应为 seek sb. out，因此排除［C］项。$q$ WHERE id = '67b80841-2ff9-5cc8-844f-c306a1db7d3b'::uuid AND exam_id = '865e5af8-24a4-58e1-bc9e-640f32d8e946'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］句内语义＋动词辨析。
［解题思路］空格所在定语从句说明被选作朋友的人的特点，空格词考查这种“人”和“我们的亲戚”的关系。由首段研究结论可知“朋友间有 1% 的相同基因，堪比第四代表亲”，由此可判断出人们选择的朋友与其亲戚之间具备相似之处，［A］resemble 符合文意。
［错项排除］［B］influence 表示“影响，对……起作用”，侧重于“一方对另一方的作用力”，偏离了文中讨论的重点“相似，重叠”，故排除该项。［C］利用其“看上去像”这一含义进行干扰，但其强调“容貌像，长得像（父母或长辈中的某一人）”，而文章中 our kin 强调亲戚的总体概念，而且文章侧重说明基因层面上的相像。［D］表示“好于/优于某人或某物”，而“选择的朋友优于我们的亲戚”，显然与“朋友与第四代表亲之间略等于彼此”的关系相矛盾。$q$ WHERE id = 'd79dff8e-17ea-54e9-a35e-8fe0a049f7b7'::uuid AND exam_id = '865e5af8-24a4-58e1-bc9e-640f32d8e946'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文逻辑。
［解题思路］空格句以“该研究________发现，朋友间共有的基因是嗅觉基因，而不是免疫基因”对“朋友之间共有的基因”展开说明，该内容是对上述研究发现的补充说明，上下文为递进关系，选项中能体现该逻辑关系的只有［B］also，其语用功能为“提供关于某人或物的更多信息，或补充其他相关事实”。
［错项排除］［A］again 主要用法有二：一、表示“又，再一次（用于说明过去发生的事情再次/重复发生）”，但空格句并非是对上文观点的重复；二、表示“如前；复原（用于说明恢复到原来的状态）”，但空格句介绍的是一项研究的结论，并不涉及原来的状态。［C］instead 表示“反而，却”，其语用功能实为“事 2 以事 1 的取代形式出现”，暗示空格句上文预测朋友间相似的基因为免疫基因，但文中并未指出该内容。［D］thus 用于“引出上述内容带来的结果”，文中下文才是对空格句结论原因的分析，上文并不涉及原因。$q$ WHERE id = '00062add-ec29-50a2-92d2-ed07f07ee5d9'::uuid AND exam_id = '865e5af8-24a4-58e1-bc9e-640f32d8e946'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文逻辑。
［解题思路］②句指出：相同的基因为何是嗅觉基因目前还难以解释；空格所在③句随即指出“嗅觉基因（it）把我们吸引到相似的环境中去”，该内容显然是对②句中问题的解释：“气味相投”使大家成为朋友；但同时③句后半句 but there is more ... 又对这一解释补充限制因素，由此，结合上文“难以解释”和 but 后面的补充限制，可知该空后面的解释只是猜测或可能性的一种，能够体现此逻辑的只有［D］Perhaps。
［错项排除］［A］Meanwhile 表“时间上的同时发生”，或“用来对比两种并列的，但完全相反的情况”；［B］Furthermore 用于“引出新信息或观点以补充或支持前述内容”；［C］Likewise 用于“比较，说明相似性”。但空格句与上文“问题—解释”之间既不是同时发生或对比关系，也并非递进和类比关系。$q$ WHERE id = 'ddcd39f0-ad07-5aca-805e-2797b086ded7'::uuid AND exam_id = '865e5af8-24a4-58e1-bc9e-640f32d8e946'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文语义逻辑＋固定搭配。
［解题思路］④句指出“可能有很多机制共同作用……选择基因相似的朋友……”，结合上题分析，可推断②③④句间的逻辑大致可分为逐渐推进的三层：从“难以解释”到“一种可能的解释”，再到“可能还有很多机制……”，上一题填补了第一层到第二层的逻辑，本题则要求填补第二层到第三层的逻辑，即“引出更多可能”，表示“事情没有那么简单”的固定搭配“there is more to it”完美契合这一逻辑，故［B］to 正确。
［错项排除］其余三项从语法上都可以填入空格中，但“关于它（气味相投）有更多的说法”暗示下文围绕“气味相投”这一解释展开讨论，与原文引出另外的解释不符，故排除［A］about；“类似它的还有很多”，暗示下文的解释与“气味相投”相似，但原文引出“可能还有很多机制……”，暗示该解释更进一步，与 but 前的解释并不相似，故排除［D］like；而“来自它还有很多”无任何逻辑可言，故排除［C］from。$q$ WHERE id = '4057dc5c-ba6f-5802-9724-8be1603e43ca'::uuid AND exam_id = '865e5af8-24a4-58e1-bc9e-640f32d8e946'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文逻辑关系＋短语介词辨析。
［解题思路］空格所在句结构为：It could be that people are drawn to each other through many mechanisms that lead us to choose friends with similar genes, [13] "functional kinship" of being friends with ... 句意说明人们之所以拥有相似基因的朋友，可能是多种机制引导我们主动去选择基因相似的人作为朋友，“________仅仅是（与具有相似基因的人交朋友所体现出的）‘功能性亲属关系’”。［B］rather than（而不是）用于对比两种解释机制，准确衔接前文“主动选择机制”与后文“功能性亲属关系”，符合上下文探讨因果归因的逻辑。
［错项排除］［A］according to（根据）后接依据或来源，代入后句意不通；［C］regardless of（不管，不顾）表示让步排除，而下文并不是在强调“不顾某种亲属关系去择友”；［D］along with（连同，以及）表并列叠加，未能体现作者对“多种机制”与单一“功能性亲属关系”之间的区分与对比。$q$ WHERE id = '1998b544-a699-5206-94a9-9028a329a658'::uuid AND exam_id = '865e5af8-24a4-58e1-bc9e-640f32d8e946'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文语义＋名词辨析。
［解题思路］所有格形式 of being friends with [14] 是对 functional kinship 的修饰说明，解释“实用关系是何种亲密关系”，两者应体现一致含义；其中 being friends 与 kinship 相统一，则 with [14] 应与 functional（实用的）相统一，由上题分析可知 functional kinship 强调“能帮助达成特殊目的的”亲密关系，而选项中能体现这一含义的为［D］benefits，friends with benefits 指“（为互惠互利而结成的）利益朋友”。
［错项排除］［A］强调“偶发性、非刻意性”，这与 rather than 之后为“社会性因素（functional 与表示生物因素的 genetically similar 相对）”的大逻辑不符，故排除该项。［B］表示“对已发生的事或说过的话所做出的反应”，该词强调自然而然、而非刻意的行为，being friends with responses 无论从结构还是内容上来说均不合理。［C］具有两层含义：一、表示“客观（硬性的）任务，尤指给予被派遣员的重要任务”，显然不符合文中语境；二、表示“主观（认定的）使命”，而“因使命（自己觉得自己必须）交朋友”与 functional kinship 所揭示的“因目的而交朋友”的语义不符。$q$ WHERE id = 'f61d947b-6ecc-599b-ae0b-8339d0705790'::uuid AND exam_id = '865e5af8-24a4-58e1-bc9e-640f32d8e946'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文语义＋动词辨析。
［解题思路］由上题可知，空格所在句指出了研究发现的意义：有助于________为什么人类进化在过去 30,000 年间加快了步伐。而研究的目的必然是要弄清楚事实背后的原因，选项中只有［C］understand 能体现该含义，完美串联起“why ... → help understand ...”这一问答逻辑。
［错项排除］［A］forecast 表示“基于现有信息，对未来发生的情况进行预测”，而文中 why ... in the last 30,000 years 指过去到现在最近的三万年间的情况，而非对未来情况的描述，故排除该项。［B］remember 表示“记住”、［D］express 表示“表达”，研究的目的和意义通常是揭示原因，而非是“记住或表达”某一种现象的原因，故排除。$q$ WHERE id = '561052ae-a225-541d-8b13-417394031612'::uuid AND exam_id = '865e5af8-24a4-58e1-bc9e-640f32d8e946'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文语义＋形容词辨析。
［解题思路］空格所在短语为 human evolution picked pace in the last 30,000 years 的状语，空格词实际考查“社会环境（social environment）”和“过去三万年间人类进化加快步伐”之间的关系。由①句以及空格句前半部分可以推断，推动人类进化加快的基因是相似的基因。第三段末句以及第四段末两句指出相似基因有助于人们找到要结交的朋友，形成“朋友圈”（social environment 实则隐晦指向人们选择基因相似的人做朋友这一社会行为倾向），由此可推知相似基因形成的社交圈对人类的进化发挥着主要的促进作用，［B］contributory 符合文意。
［错项排除］［A］unpredictable 常用于表示“（因变化太多而）无法预测的”，但由于研究相似基因有助于理解人类进化加速的历史进程，因而社交环境对人类进化的影响是可以预测的；或表示“反复无常的，捉摸不透的”，常用来描述人的特点，但文中空格词的修饰对象为 factor，并不是“人”。［C］controllable 表示“可管理的，可操纵的，可控制的”，但由于人类的进化可能还会受到其他基因的作用和影响，因而由相似基因形成的社交圈不可能对人类进化形成控制性的作用，故排除该项。［D］disruptive 为反向干扰，表示“引起混乱的，扰乱性的，破坏性的”，但文中指出：在过去的三万年间，人类进化的加快实质即为人类社会得到了发展，这是一个正向的作用，故排除该项。$q$ WHERE id = 'bc307365-25fa-52ef-ae21-ed65f09fde80'::uuid AND exam_id = '865e5af8-24a4-58e1-bc9e-640f32d8e946'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文语义。
［解题思路］下文对空格句内容进一步说明：尽管所有实验对象都选自欧洲血统的族群，但研究人员还是确保所有的实验对象都来自欧洲血统中的同一族群。②句中 the same population 为对 a population of European extraction 的进一步细化，指“欧洲血统中的同一族群”。这表明实验尽量排除了族群、种族因素的影响，因此其发现并非简单说明人们和族群、种族背景相似的人做朋友，［C］符合文意。
［错项排除］［A］political、［B］religious、［D］economic 所指代的政治、宗教、经济状况与文中贯穿的观点“朋友间具有相似基因”所体现出的生物学意义无关，均为外部因素。$q$ WHERE id = 'd4eea8ed-9307-5033-8027-c5fc4bf6e51d'::uuid AND exam_id = '865e5af8-24a4-58e1-bc9e-640f32d8e946'::uuid;
UPDATE public.questions SET explanation = $q$［精准定位］由首段②句“令人尴尬的丑闻及新近欧洲选举中左翼共和党的人气迫使胡安·卡洛斯退位”可知“卡洛斯尴尬地结束了他的统治”，故［D］正确。
［命题解密］正确项［D］是对②句的概括与改写，其中 ended his reign 替换 stand down，in embarrassment 对应 embarrassing scandals。
［错项排除］［A］中 ease the relationship（关系趋缓）完全改变首段②句所述卡洛斯与其敌对者的真实关系 forced him ... to stand down（迫使卡洛斯下台，二者敌对性增强）；［B］将首段②句 popularity 所指对象“左翼共和党”偷换为“卡洛斯”；［C］中 European royals 源自首段④句，但句中只谈及卡洛斯退位事件对欧洲其他王室的警示作用，而未提及他本人与他们的关系。
［技巧总结］本题将考查要点指向文首两句。解题最大难点在于关键词 abdicate、stand down 难知其意，唯有利用意群关联、语义重复来辅助解题。首先，由①②句间结构并列、语义对比关联可推知 stand down 与 abdicate 同义；再由①②句与③④句间意群关联“事件（the Spanish crisis）→事件影响（suggest/mean）”可推断①②句所述事件关乎“危机”；最后由③句通俗易懂的细节信息“君主制穷途末路（monarchy is seeing its last days）”可进一步推断①②句所示危机关乎“西班牙国王地位不保”，就此可知 abdicate / stand down 意指“退位、退职”。$q$ WHERE id = 'e5b1c728-1658-5cb5-a690-4f307f0f9425'::uuid AND exam_id = '865e5af8-24a4-58e1-bc9e-640f32d8e946'::uuid;
UPDATE public.questions SET explanation = $q$［精准定位］文末段指出英国王室危险源于查尔斯王子生活方式奢侈、等级观念严重、未能意识到王室君主存留的原因在于他们为民众提供了一位无可争议且备受尊重的国家元首而非一个生活极尽奢侈、等级观念极为严重的真正意义上的君主。可见，英国王室危机感来自“没能调整自己、适应未来君主角色”的查尔斯王子，［A］正确。
［命题解密］［A］是对末段所述查尔斯王子不当行为的高度概括，且体现了段中表明的“国王行为”和“王室危机”的直接因果关系。
［错项排除］［B］源自②句 has an expensive taste of lifestyle，但这不足以概括查尔斯的“错误行为”，且 as advised 无中生有；［C］源自④句 republicans，但该句只暗示他们是英国王室的反对者，并未指出查尔斯将其当作潜在盟友；［D］对③句 failed to ... non-political 过度引申，文中并未指出查尔斯政治立场强硬。
［技巧总结］本题形似考查因果关联，实则考查对查尔斯细节行为的综合概括能力。解题时需“正面概括＋反向推导”：正确项需能概括关于查尔斯的主要信息，以偏概全以及扭曲事实的选项须排除（如［B］中 lifestyle 以偏概全且添加“他人建议”，［C］中把反对者误作盟友，［D］过度引申为政治立场强硬），故锁定［A］。$q$ WHERE id = '8d3ec68b-2293-5d47-b69f-a80c90bfd506'::uuid AND exam_id = '865e5af8-24a4-58e1-bc9e-640f32d8e946'::uuid;
UPDATE public.questions SET explanation = $q$［精准定位］文首段以“西班牙国王卡洛斯被迫退位”事件引发全文探讨问题：欧洲王室是否行将就木？第二至五段分析指出欧洲各王室靠其努力调整仍将持续一段时日；末两段聚焦英国王室，指出查尔斯王子不当行为致其面临危机。纵观全文，作者实以卡洛斯事例警示欧洲王室做出调整，［C］正确。
［命题解密］正确项恰当涵盖全文主要内容：从“卡洛斯退位”看“整个欧洲王室备受争议”的现状。
［错项排除］［A］偏离主线：文章关注点在“欧洲各君主国”，而非“卡洛斯个人荣辱”；［B］利用背景信息“查尔斯已做王储多年、且登上王位依然遥遥无期”捏造干扰，但非文中信息；［D］只在文章末段提及，且将文意“查尔斯给英国王室带来威胁”改为“查尔斯迟于应对面前威胁”。
［技巧总结］本题以“文章标题”形式考查考生对全文的把握。四个选项均为“人物＋短语”形式：［B］、［D］关注人物 Charles 仅出现于最末两段，且随后短语均针对查尔斯个人，故排除；［A］、［C］以人物 Carlos 为文章切入点，但［A］中短语关注的是 Carlos 个人，排除，［C］All European Monarchs 为全文关注对象，a lesson 体现以“卡洛斯被迫退位看欧洲王室现状”的视角，故正确。$q$ WHERE id = '143b4c2b-98eb-56df-9c9d-1fc5cc5b4bc1'::uuid AND exam_id = '865e5af8-24a4-58e1-bc9e-640f32d8e946'::uuid;
UPDATE public.questions SET explanation = $q$［精准定位］第三段①句指出，最高法院若听从加州建议，则是谦虚到不计后果。第四段①句提议最高法院摒弃加州的蹩脚言论。可见作者并不赞同加州观点，［A］正确。
［命题解密］正确项［A］是对作者情感表达词 recklessly modest（谦虚到不计后果）、discard（摒弃）、lame（蹩脚的，站不住脚的）的合理归纳。
［错项排除］［B］将第四段①句 discarding California's ... argument（作者提出高院应摒弃加州观点）曲解为“作者认为应对加州观点不予理睬（indifference）”。［C］将第三段①句 recklessly modest（谦虚到不计后果）所传递的“讽刺、否定”错误理解为“勉强接受/容忍（tolerance）”。［D］利用第三段①句 recklessly（草率，不计后果）设置反向陷阱 cautiousness（小心，谨慎），但该词用以说明高院采纳加州观点的后果，而非作者对加州观点的态度。
［技巧总结］本题考查“本文作者”对“文中人物观点”的态度。一、综合评价性（贬义）词汇 recklessly modest、should discard、lame argument（蹩脚的观点）；二、理解第三段中作者对第二段加州观点的批驳以及第四段③④⑤句的反击。三个干扰项［B］、［C］、［D］本质上都是对个别词汇的断章取义。$q$ WHERE id = 'ddc6b46c-a5bb-5ecb-b8f2-69dc2e4a7621'::uuid AND exam_id = '865e5af8-24a4-58e1-bc9e-640f32d8e946'::uuid;
UPDATE public.questions SET explanation = $q$［精准定位］第五段末句指出：公民有权要求私人文件得到宪法禁止无理搜查的保护。第六段转而指出，申明原则并不能减轻界限划定的挑战：搜查证并不难获取，紧急情况下可越过第四修正案进行搜查，等待搜查证时可采取措施不让嫌疑人删除信息。可见作者认为公民隐私并未受到有效保护，［D］正确。
［命题解密］正确项［D］是对第六段①—④句 ... doesn't ease the challenge of line-drawing ... could still invalidate Fourth Amendment protections ... 的概括与引申。
［错项排除］［A］将第六段首句 stating that principle doesn't ease the challenge of line-drawing（申明原则并不能减轻划定界限的挑战：难在划定界限）曲解为“很难申明原则”。［B］将第六段末句“最高法院可能想要为警方留下更大的行动空间（allow room for police ...）”改为与之完全相反的“给予警方更小的行动空间（giving less room for action）”。［C］利用第五段②句 keeping sensitive information on these devices 设置陷阱，但该句说明“人们将敏感信息存储在手机已成为日常生活的一部分”，作者真正担忧的是“这些敏感信息是否得到法律有效保护”。
［技巧总结］本题要求回答“作者担忧对象”，需从细节定位与整体观点两个方向判断：［A］偷换概念，［B］反向干扰，［C］偏离担忧核心，唯有［D］顺应作者整体担忧“手机隐私未能获得有效法律保护”。$q$ WHERE id = 'b570eda5-8e34-58dc-89d5-7cbf2e79bb25'::uuid AND exam_id = '865e5af8-24a4-58e1-bc9e-640f32d8e946'::uuid;
UPDATE public.questions SET explanation = $q$［精准定位］第二段③④句介绍数据审查的具体流程。③句为流程一，原稿将会被________，以接受额外审查（Manuscripts ... be flagged up for ...），其中 for ... 表目的；④句为流程二：评审编委会请外来统计学家审查这些原稿（will then ... review these manuscripts）。结合末段语句“《科学》把一些论文交给统计学家的想法”可推知流程第一步应是“从众多稿件中挑出部分文稿进行额外审查”，而“挑出”这一动作必须依靠“标记”来完成，因此推测 flag up 为“做标记，标示”之意，［C］项 mark 符合题意。
［命题解密］正确项［C］是基于上下文语义逻辑合理推断而来。文中 flagged up 之后的动作目的 for additional scrutiny（需要额外审查）暗示并非所有文稿需要统计审查，只挑出/标出需要额外审查的文稿，这也呼应了末段末句的“把部分论文交给统计学家”。考生还可以根据 flag 的常用词义“（信号/标志）旗”而推测出“做标记”这一含义。
［错项排除］［A］利用④句中的 will then find 设置干扰，但其后宾语为“统计专家”，与“稿件”无关；［B］利用编辑或研究者惯常行为“对原稿提出修改意见”，但此处关乎初稿数据准确性的审查，只有审查后才涉及“修正”；［D］内涵为“存储，以备不时之需”，显然与“科研论文的审查”无关。
［技巧总结］本题考查通过上下文推测词义的能力。推测词义时可以参考的线索有：1. 构词法；2. 词语搭配及上下文中的近义词、反义词等相关词；3. 上下文中的重述（如定义、解释、同位语等）；4. 句子逻辑关系；5. 常识。对于本题，结合 flagged up 的构词搭配、第二段的具体举措流程以及末段对举措的同义重述（Science's idea to pass some papers to statisticians）可推测出该词组意为“标出、标记”。$q$ WHERE id = 'e13f257b-8aac-581c-9bc4-7a4e4e7d11ec'::uuid AND exam_id = '865e5af8-24a4-58e1-bc9e-640f32d8e946'::uuid;
UPDATE public.questions SET explanation = $q$［精准定位］第四段②③句指出，Parmigiani 认为 SBoRE 的创立富有远见，且可能会产生持久影响。这种影响将不光是辐射《科学》中发表的内容，也有望波及更多想效仿《科学》的出版单位，即会为其他期刊树起榜样，［D］正确。
［命题解密］题干＋［D］是对 Parmigiani 观点的同义转述和改写，set an example for 对应第四段③句中 model their approach after，是变换角度的合理转述。
［错项排除］［A］利用②句“Parmigiani 对《科学》此举的赞美（novel、unique）”臆造而来，但由③句可知“Parmigiani 认为其他期刊可能会效仿《科学》，也即对同行带来积极影响”；［B］利用②③句 have a lasting impact through a larger group 干扰，但与③句文意相悖；［C］错将③句 publications（“文章/论文”）曲解为“发行量”，该句意指《科学》新举措会提升文章质量，而未提及对期刊发行量的影响。
［技巧总结］事实细节题的正确项往往是对原文信息的同义改写、总结概括、或合理引申，本题关键在于识别出 set an example for 是对第四段③句中 model their approach after 的同义转述。干扰项的常见设置方式有偷换概念（如［C］）、反向干扰（如［A］、［B］）等。$q$ WHERE id = '4099b946-5c2a-5946-8a2c-0c0df4fdf177'::uuid AND exam_id = '865e5af8-24a4-58e1-bc9e-640f32d8e946'::uuid;
UPDATE public.questions SET explanation = $q$［精准定位］第六段①②句对《世界新闻报》的电话窃听行为予以强烈谴责：编辑新闻的目的不是为了增进读者认知，客观公正地呈现事实，展现共同的人性，而是为了追求发行量和影响力，不惜以人们的生活为代价。可见，作者通过正向批驳反向强调“正义、人性等道德”对于报纸编辑的重要性，［B］正确。
［命题解密］［B］是从末段①②句对《世界新闻报》错误做法的批驳中反向推知的正确方式，是对 to be fair in what was written、to betray common humanity、not to ruin lives ... 的准确概括。
［错项排除］［A］利用①句 to promote reader understanding 干扰，但该内容意在表明新闻编辑的基本职责“集散信息，传播新闻，以提升读者认知”，并非探讨“新闻写作的水平、质量”。［C］将①句暗含信息“展示共同人性是新闻编辑的使命之一”夸大为“共同人性是新闻报道的核心”。［D］过度推测文意：全文主要从“道德目的”层面阐释现象/问题，虽然通过谴责现象表达了期许，但并未“建议制定硬性的行业规定”。
［技巧总结］针对末段的题目（尤其当该题为文章最后一道题时）均与主旨直接相关，命题人有意“梳理全文，给定结论”，因此在判断细节之外，必须要宏观考虑全文用意。［A］、［C］重心偏离作者“揭示社会道德缺失问题，引导人们做出改变”的终极目的，［D］则误以为存在硬性行业规定，只有［B］符合主旨。$q$ WHERE id = '356a9747-c079-59fa-a6a9-631471745027'::uuid AND exam_id = '865e5af8-24a4-58e1-bc9e-640f32d8e946'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］同义复现＋上下文逻辑衔接。
［空格推测］第二段第二句提出段落主旨“阅读理解还包括主动推理和解决问题”，之后以一个分句具体论述“如何主动推理”，空格为另一个分句，也应对段落主旨作进一步阐释，应重点关注与 inference 和 problem-solving 有关的备选项。
［答案敲定］由选项分析可知，［D］［E］为本题备选项。［E］指出“读者应继续深入推理、超越文本本身”，是对段落主旨的进一步阐释，空格前句 You infer ... 和选项的 You make further inference ... 体现两者递进，完整说明“阅读过程中应如何进行推理”；同时空格前句的初步推理强调“根据作者留下的证据和线索来推理文本中言而未明的信息”，显然受制于文本构思，受到作者影响较大，而选项侧重说明“读者基于个人实际情况而进行推理”，受作者影响相对较小，选项中 the author ... be far less responsible 所体现的前后比较关系成立。另外，［E］所述“读者对文本具有个人独特反应”也与空格下段“如此看来，读者阅读轨迹不尽相同”暗存因果，衔接合理，故［E］正确。
［干扰项排除］［D］中主旨词“重现可能的含义或效果”、“作者意欲表达的信息”虽与读者推理相关，但选项与上句所述推理过程均拘泥于文本框架，很大程度上受制于作者，读者自主思考引申的空间不大，与空格下文第三段“如此看来，读者的阅读轨迹不尽相同”前后矛盾，故排除。$q$ WHERE id = '0ecc8a47-66b8-5167-8710-9e309abe2a65'::uuid AND exam_id = '865e5af8-24a4-58e1-bc9e-640f32d8e946'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文逻辑衔接＋词汇复现。
［空格推测］空格前句以否定排比句式（What is in question is not ... or ... or ...）否定人们对阅读理解的一系列误解，推测空格很可能转折给出作者认为的阅读理解的真正内涵。
［答案敲定］由选项分析可知，［B］［G］为本题备选项。［G］以 Rather 转折指出阅读理解的正确内涵“基于‘文本所呈现的客观信息’和‘语境所体现的读者主观信息’的相互作用来理解文本含义”，与上句人们对阅读理解的误解“仅从文本客观信息角度来理解文本”形成合理转折逻辑，两句一反一正，共同阐释第三段首句主旨“每位读者的阅读轨迹不尽相同”；另外［G］中提及读者的个人因素（various kinds of background, social knowledge, belief and attitude）也与第四段首句的 Such background material 形成照应，故敲定［G］为答案。
［干扰项排除］［B］中 Factors such as ... 列举读者个人背景信息，与第四段首句 Such background material 可能互为指代，但选项与空格前句 What is in question is not ... 存在逻辑断层，关联不大，故排除。$q$ WHERE id = '77536439-e408-5e2f-8e68-15d1142b6680'::uuid AND exam_id = '865e5af8-24a4-58e1-bc9e-640f32d8e946'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］代词指代＋上下文逻辑衔接。
［空格推测］第四段空格后两句转折（however）指出“读者千差万别的背景信息对文本理解具有积极作用”，故推测空格内容很可能暗示“读者背景信息对文本解读存在负面影响”。
［答案敲定］由选项分析可知，［B］为本题备选项。［B］指出“读者的性别、种族、社会阶层等这些个人特质会影响其对文本的解读、使其带上明显个人主观色彩”，暗示读者个人特质可能不利于文本解读，能与空格下两句形成转折关系；同时 Factors such as ... 也呼应首句 Such background material、who we are，实现与上文的衔接，故敲定［B］为答案。$q$ WHERE id = 'e3a3ac32-94f8-529c-8017-16988cb02e86'::uuid AND exam_id = '865e5af8-24a4-58e1-bc9e-640f32d8e946'::uuid;
COMMIT;
