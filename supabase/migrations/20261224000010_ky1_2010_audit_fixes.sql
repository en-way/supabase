-- Round 10: ky1 2010 full audit fixes (leaks, OCR smudges, quotes/parens, Q10/11/19)
BEGIN;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文语义。正确率：78%
［解题思路］本句承接首句介绍 1924 年霍桑工厂实验的目的。空格下文③句 ... changed subjects' behavior 表明实验内容涉及“什么因素会改变工人（受试者）的行为”，因此判断空格所在部分表达“照明如何影响工人生产效率”之意，故［A］affected 正确。
［错项排除］［B］achieved 表示“经过极大努力达成某种希求的结果”，其宾语多为“具体、特定的目标”；而文中宾语为 workers' productivity，属于未明确方向的泛指内容；其次空格前主语为客观存在的抽象事物（shop-floor lighting），无法与 achieve 构成合理的主谓逻辑。［C］extracted 常用于 extract A from B 结构中，B 和 A 是包含与被包含的关系；而文中“照明”与“生产效率”显然不是这种关系。［D］restored 表示“使回到先前状态”，强调的是一种单向的变化，与下文 changed subjects' behavior 暗含的“影响可好可坏”不符。$q$ WHERE id = '2110674d-0548-55d9-8d34-02122db306de'::uuid AND exam_id = 'e5abf09b-e94d-5994-b944-7c5711cd4e4d'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文语义＋动词短语搭配。正确率：54%
［解题思路］上文②句以 It hoped ... 引出委员会研究的目的；空格句 Instead, ... 体现相反逻辑，说明实验结果与预期不同；end up doing sth. 具有“强调结果出人意料”的语用功能，故［B］up 正确。
［错项排除］［A］at 非固定搭配，at 后一般只接表示“时间或时刻”的内容，而文中 giving their name 显然与“时间”无关。［C］out 用于客观表明“某事或活动结束前最后一部分的内容或形式”；而文中“冠以名字”自然不会是某项研究的收场内容。［D］off 并不常见，一般用于 end sth. off 或 end off with sth. 结构中，分别表示“结束某事/情况”和“以……作为结尾”，而文中主语为 the studies，说“研究结束了给自己命名”显然有违逻辑。$q$ WHERE id = '43b6a41c-9ab1-5d1f-bb0f-b086cc8bfb2f'::uuid AND exam_id = 'e5abf09b-e94d-5994-b944-7c5711cd4e4d'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］句内语义。正确率：38%
［解题思路］空格后介词 of 表明“being experimented upon（受试）”是对空格词的具体化说明。选项中能够被具体信息“受试”修饰，同时可以发出“改变受试者行为”这一动作的名词只有 act，该词表示“某行为过程”，the very act of ... 意即“正是受试本身改变了受试者的行为”，因此［C］act 正确。
［错项排除］［A］truth 内涵较多，但均与“真”相关，文中 being experimented upon 属于客观事实（研究已结束），不涉及“真假问题”。［B］sight 利用中文思维干扰：“工人看到自己正在被实验，从而发生行为改变”看似有道理，但该词强调“眼睛看到某事物这一动作”，文中并非直接针对工人身体进行的实验，所以“看不到”，且实验不是间歇性为之，而是持续性过程，因而“一看到实验”不符合实际；其次从句法角度来看，the very sight of being experimented 缺乏“受视”的主体，应为 the very sight of one's being ...。［D］proof 后接 of，引出“待证明的事”；文中“受试”已然是客观事实，无需证明，且“证据无法改变工人行为”。$q$ WHERE id = 'd70e5f15-c679-5393-81c3-518bd3b65b3e'::uuid AND exam_id = 'e5abf09b-e94d-5994-b944-7c5711cd4e4d'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文语义＋形容词辨析。正确率：30%
［解题思路］空格句指出，上述观点的产生源自工厂女工________行为；下句继而引出对这一行为的具体介绍：无论亮度如何，只要有变化，效率就会提高。而已知实验预期是了解“光线亮度如何影响效率”，因而对于研究者而言，女工这种情况令人不解；［B］perplexing 与［D］ambiguous 都有“难理解”这层意思，但 ambiguous 内涵为“有多种解释或不明确”，而文中女工的行为（产出增加）很明确，也不涉及需要辨别的多种解释，故排除［D］。perplexing 含有“难以理解，不知如何应对”的语义内涵，因而［B］正确。
［错项排除］［A］controversial 内涵为“某情况受外界争论和质疑”；［C］mischievous 或指“调皮的”，或指“招惹是非的，恶意的”，而文中女工正常的工作显然不涉及争议性，亦非调皮或恶意行为。$q$ WHERE id = 'c4837753-d8b7-5725-b928-c83b5d64eb2f'::uuid AND exam_id = 'e5abf09b-e94d-5994-b944-7c5711cd4e4d'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］句内语义＋名词辨析。正确率：11%
［解题思路］空格句指出，根据实验的________，照明强度增加时，女工每小时的产出增加，而照明强度减少时，亦是如此。“无论变亮还是变暗，工人效率都增加”是对实验现象的客观说明，［C］accounts 符合文意。
［错项排除］［A］requirements 表示“所需事物”，或“（大学、雇主等的）要求、条件”，其后介词一般用 for，而主干内容为实验结果，明显与“实验所需”无关。［B］explanations 表示“对于已发生的情况给出的原因说明”，［D］assessments 表示“对某人/事的看法或评价”，而文中主干既不涉及“对实验原因的说明”，也不涉及“主观评判”，故排除此两项。$q$ WHERE id = '11e319d0-9286-54be-ad35-425f4c1026ac'::uuid AND exam_id = 'e5abf09b-e94d-5994-b944-7c5711cd4e4d'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文语义＋动词辨析。正确率：25%
［解题思路］空格句中 productivity rose 是对上句 their hourly output rose ... but also ... 的总结，因此两处语义一致，均表示“照明情况不管怎么变，生产率都提高”，因此空格部分语义逻辑应该是“实验做了什么并不重要，关键是情况有所变化”。matter 常用于 it doesn't matter who/why/what etc. 结构中，表示“……无所谓，不重要”，故［B］matter 正确。
［错项排除］［A］conclude 和［C］indicate 误区在于误认为句首 It 指代②句“实验描述（accounts of the experiments）”，what ... 引导宾语从句，据此逻辑全句意即：实验描述并未断定/表明实验中做了什么。conclude 强调“借助事实、论据来推断”，“实验描述”和“实验内容”之间直接相关，显然不是“借助他者的推断关系”，而“实验描述不表明实验内容”纯属伪命题。［D］work 强调“有成效”，而“实验条件的改变”谈不上“有成效与否”；另外 it doesn't work 后一般不接主语从句，it 非形式主语。$q$ WHERE id = '22f1284e-6481-51c5-821a-c5a88cd7a8a8'::uuid AND exam_id = 'e5abf09b-e94d-5994-b944-7c5711cd4e4d'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］句内逻辑＋上下文语义。正确率：62%
［解题思路］上题推出③句内容：实验中做了什么（不管照明条件怎样变化）不重要，重要的是有变化；也即，只要某些事物改变，生产效率就会提高，能体现这一逻辑的是［D］as long as，用于引出某事发生的充分条件。
［错项排除］［A］as far as 可作介词短语，其后常接“某地”或“某人”，表示“远至某地”或“达到和某人一样的程度”；本文空格词后为句子，该短语作连词时，表“就……而言”；而文中主干 productivity rose 显然不是“针对某问题/情况”所作的结论。［B］for fear that 常接虚拟语气引出目的，表示“为避免……而做……”；而文中“生产率提高”是客观情况，明显不是为避免“某事改变”做出的主观行为。［C］in case 一方面和［B］类似，都可以表“目的（为避免或预防某可能情况的影响而做某事）”，这时也常作 just in case ...；另一方面表“条件（= if）”，但该词并不强调“某事发生的充分条件”，单纯表明“某假设情况下，某事可/会发生”。$q$ WHERE id = '49c03cb0-03af-55d6-ad8a-98dff78aed35'::uuid AND exam_id = 'e5abf09b-e94d-5994-b944-7c5711cd4e4d'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］名词辨析。正确率：43%
［解题思路］本句中 that 引导的同位语从句解释空格词。联系上段末句 the very act of being experimented upon changed subjects' behavior ... 可知，此处重申“霍桑效应”的概念；四项都涉及“主观思维”，可以推知“被试本身之所以会改变行为，是通过影响其思维实现的”，再结合上文“照明无论如何变，效率都提高”可判定：工人因为知道了自己正在受试，所以行为改变，［A］awareness 符合文意。
［错项排除］［B］expectation 表示“对未来情况的预期”，与文中过去进行时态不匹配；或指对事情的“期望或指望”，而文中“他们正被当作实验对象”是真实情况，而非实验对象的期望。［C］sentiment 表示“对某事物的观点、意见或感想”，但空格后 that 从句是对事实的客观阐述。［D］illusion 表示“错误的观念”，或表示“幻想的事物”；而文中 that 从句显然是客观事实。$q$ WHERE id = '77a2534e-4652-5d25-955b-15bd941ff694'::uuid AND exam_id = 'e5abf09b-e94d-5994-b944-7c5711cd4e4d'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］句内语义＋固定短语。
［解题思路］空格句 itself 指代主语 awareness。由上题可知，意识到被当作实验对象这一点就足以改变工人行为。by itself 意为 alone / without anyone else，强调“仅仅这一意识，不需要其他条件”，故［D］by 正确。
［错项排除］其余三项与 itself 一起使用并非表达“仅凭自身”的固定搭配，意义取决于介词本身含义：［A］about 表示“关于（它自身）”，［B］for 表示“为了（它自身）”，［C］on 表示“凭借（它自己）”，三项均无法与上文“任何（照明条件的）变化都能造成效率的提高”构成语义呼应。$q$ WHERE id = '4d66a64c-9176-5bb1-a03e-ed20156ff8d6'::uuid AND exam_id = 'e5abf09b-e94d-5994-b944-7c5711cd4e4d'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］句内语义＋动词用法。正确率：29%
［解题思路］空格动词呈现 data 与 analysis 的被动关系；而“数据”是“分析”的对象，subject sb./sth. to sth. 可以表示“让某人/事经受某行为”，文中表示“这些数据被用于分析检验”，故正确项为［C］subjected。
［错项排除］［A］compared 或用于同类事物之间的比较，或将一事物比作另一事物，此时两事物需有相似之处，但“实验数据”（客观内容）与“计量经济分析”（主观行为）并非同类事物，也不具备相似之处。［B］shown 后一般为“被展示/出示的对象”，［D］conveyed 后一般为“传达（信息或情感）的对象”，常接表示“人物或地点”的词；文中“计量经济学分析”属于研究分析的过程，无法充当“展示或传达的对象”。$q$ WHERE id = 'e87fca20-7185-5871-8901-6365b5242990'::uuid AND exam_id = 'e5abf09b-e94d-5994-b944-7c5711cd4e4d'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文语义＋形容词短语辨析。正确率：48%
［解题思路］空格上文②句指出，霍桑实验还得出另一个惊人结果；空格句具体解释。空格后 the descriptions on record 指“之前的实验描述”；no systematic ... was found that ... 指新的分析结果；而上文已知霍桑效应最初的实验结论：生产率和照明改变有关联，因此与本句 that 从句内容吻合，而该内容由 no ... was found ... 加以否定，判断前后两个结果相反，符合该逻辑的只有［A］contrary to。
［错项排除］［B］consistent with 表示前后内容的“一致性”，［C］parallel with 体现两种事物的“相似性，可比拟性”，两项均违背“前后实验结果不同”的语境。［D］peculiar to 表示“某事/人的特有性或特殊性”，只涉及“一方特性”，而非“两方面内容的对比”。$q$ WHERE id = 'b1847d7c-0254-580b-a013-4e4c15bb3a08'::uuid AND exam_id = 'e5abf09b-e94d-5994-b944-7c5711cd4e4d'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］句内语义。
［解题思路］that 引导的同位语从句解释空格词：生产效率与照明的变化相关。上文已知计量经济学分析结果与先前实验结论相反，因此空格所在句含义应是：新实验未发现两者存在关联的证据，［A］evidence 正确。
［错项排除］［B］guidance 表示“提供给某人的帮助或建议”，［D］source 或指“来源，出处”，或表示“造成某事（尤其是某问题）的根源”，但文中同位语从句“生产效率与照明变化间存在关联”显然不是“帮助或建议”，也非“某情况的来源或根源”。［C］implication 表示“暗示或未直接言明的内容”；从语义上看，that 从句“生产率和照明改变有关”与首次实验结论相同，因此也应属于直接结论，不涉及“深层内涵”。$q$ WHERE id = '389307b7-f44f-56cc-85f2-8f3c9aa7bc09'::uuid AND exam_id = 'e5abf09b-e94d-5994-b944-7c5711cd4e4d'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文语义＋形容词辨析。正确率：33%
［解题思路］上段末句指出没有系统证据表明生产效率水平和照明变化有关联，即之前的实验结论也许有误；空格句指出：结果表明，进行实验的特殊方式可能导致了对所发生现象的________解释。该句是对上段末“之前实验为何得出错误结论”的解释，因此空格词应包含“有误、错误”的含义，［D］misleading（误导性的）正确。
［错项排除］空格词修饰的内容是 interpretations of what happened，即“初次实验结果的解释”，这种解释当时被认为是正确的，并不存在争议，因此排除［A］controversial。［B］perplexing / enlightening 语境均不符（原项为令人困惑或启迪的），［C］强调“可信度高”，均表现对原先实验结论的错误定性，与文中的“质疑误导”态度不符。$q$ WHERE id = '6339bb6c-9971-5ad2-a27c-2530db04c8d1'::uuid AND exam_id = 'e5abf09b-e94d-5994-b944-7c5711cd4e4d'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文语义＋动词辨析。正确率：59%
［解题思路］下文⑤句“无论什么情况下，工人在一周前几天……勤奋工作”表明，工人产出在前几天都“比较高”，可推知在接下来的两三天应该“保持或继续上升”。从语法上看，空格后时间状语 for ... days 为一段时间，故空格处为延续性动词。continued 能够表明工人在一周前几天的高产出趋势，且为延续性动词，语义与语法均符合要求，故［D］continued 正确。
［错项排除］［A］failed 表示“未成功（做成某事）”或“未做到本该做到的事”，［B］ceased 表示“停止或不再（做某事）”，为非延续性动词；两项均与⑤句“前几天都很努力”的逻辑相左。［C］started 表示“开始（做某事）”，而前半句已知“周一产出就开始上升”，并由 and 连接后文，因此不可能是“接下来的几天才开始上升”。$q$ WHERE id = '4beeceb2-a1cb-5545-9bec-ae81770f3451'::uuid AND exam_id = 'e5abf09b-e94d-5994-b944-7c5711cd4e4d'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文语义＋动词辨析。正确率：39%
［解题思路］上文提到，无论是否进行实验，工人的产出总是在周一上升；空格句中 in any case 强调这是工人一种颇具规律性的客观行为，不因是否进行实验而改变，因此空格句是对上文规律性现象的总结，固定搭配 tended to 表示“往往会、有某种客观倾向性”，完美契合实验观察语气，故［B］tended 正确。
［错项排除］［A］attempted（企图、尝试）、［C］chose（选择）与［D］intended（打算、意图）三项均强调人的主观意愿或刻意行为，与原文“客观、规律的实验现象”语境不符。$q$ WHERE id = '3fc632d3-74ff-59c8-a70a-734d91273c70'::uuid AND exam_id = 'e5abf09b-e94d-5994-b944-7c5711cd4e4d'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］句内语义＋熟词僻义。正确率：31%
［解题思路］空格句中时间副词 for the first few days（一开始）、before（继而，“引出紧跟前文动作的状态”）和 and then ...（然后）顺序串联起工人一周工作的三种状态：勤奋→（直到）________稳定状态→懒散下来，表明工人效率呈现“上升→保持→下降”的抛物线态势，因而“________ a plateau”应该表示“到达一个稳定高点”，hit a plateau 为固定搭配“达到停滞期、稳定阶段”，hit 取僻义“达到”，正确项为［D］hitting。
［错项排除］［A］breaking、［C］beating 设置反向干扰，［A］与 plateau 搭配表示“突破瓶颈”之意；［C］表示“比……更好”，前后为比较的对象，前优于后，而文中 workers 和 a plateau 逻辑上不能比较，只有“工人产出（值）vs 瓶颈（值）”才可比较。［B］climbing 强调“攀、爬”这一动作，before climbing a plateau 实际表示“仍在起点，尚未攀爬高地”，而“勤奋→准备开始勤奋”显然逻辑混乱。$q$ WHERE id = '82419f2f-baba-51e9-9426-209728ef86e0'::uuid AND exam_id = 'e5abf09b-e94d-5994-b944-7c5711cd4e4d'::uuid;
UPDATE public.questions SET explanation = $q$［精准定位］第一段指出，英语报纸中艺术报道的范围和严肃性不可遏制地衰落。第二段指出，过去在大多数都市报纸上都能够读到高品质的艺术评论；20 世纪出版的重要艺术评论文集里报纸评论占据大半。可见，英文报纸过去常刊载更多的艺术评论，［B］正确。
［命题解密］［B］carry more arts reviews 概括 in most big-city newspapers, consisted in large part of newspaper reviews 所描绘的曾经情形，且体现 difficult to the point of impossibility to imagine 所表明的现在相反状况：曾经报纸上艺术评论数量大、范围广，今日读者简直难以想象。
［错项排除］［A］对第二段①句 It's difficult to the point of impossibility ... arts criticism could be found in most big-city newspapers 断章取义，实际上该句意为“如今读者很难想象昔日报刊评论之盛况”。另外，回顾首段亦可发现，艺术评论只是 decline（衰落），而非 disappear（消亡），选项夸大其词。［C］将首两段中 English-language newspapers ... decline, reader, high-quality 与惯有认知（报纸品质高则读者多）糅杂，错误推出“低质量报纸衰落，高质量报纸却留住了大部分读者”。但文章实际聚焦的是“新闻评论的质量”，并未提及“报纸的质量”。［D］将第二段③句人们对（昔日）将高质量评论发表在日报上表示赞叹（marvel at），改为与之完全相悖的怀疑（doubt）。
［技巧总结］本题就跨段今昔对比设置推理题，考查学生归纳概括细节信息的能力。针对这类“题干仅限定信息搜索范围、却没有提示方向的关键词”的细节题，考生可：①根据选项中的时态标识和名词标识定位原文对应位置；②比对选项与原文，找到决定选项正误的关键词：正确项多为对原文信息的概括总结或同义改写，而干扰项则常常在原文信息的基础上强加关联或篡改语义。如本题，先由选项时态得知［A］［B］着眼过去，而［C］［D］则说明当前情况，仔细比对 disappeared、more、retain、doubt 与原文细节的异同，即可发现［A］［C］［D］均在不同程度上偏离了原文含义，只有［B］符合原文信息。$q$ WHERE id = '67c15a13-1881-541d-85a2-766479183607'::uuid AND exam_id = 'e5abf09b-e94d-5994-b944-7c5711cd4e4d'::uuid;
UPDATE public.questions SET explanation = $q$［精准定位］根据题干中时间关键词 before World War II 迅速定位到第三段首句。本句承接上段指出，与现在截然不同的是，二战前报纸评论涵盖的内容非常广泛，包罗万象，故［A］为正确项。
［命题解密］有多种方法猜测 unfocused 一词在文中的含义：（1）构词法，un 否定前缀＋focused“集中的”；（2）首段中较远的呼应，decline in the scope and seriousness 暗示过去的艺术报道范围广泛、风格严肃。［A］中 free 是基于 unfocused 在文中含义的同义替换。
［错项排除］［B］源自段中 stylish，但该词指评论的文体十分讲究、华丽，并非“随意”。且 Theirs was a serious business 也表明评论家们严肃认真，而非选项中“随意的”。［C］elaborate 虽涵盖②句 in detail and at length 之意，但“layout（布局）”却偏离文段焦点“艺术评论的内容和风格”。［D］将 serious business 误解为“评论家的观点很激进”，但 serious 指“工作态度”问题，与其所持观点无关。
［技巧总结］本题就二战前英国报纸评论的细节特点设问，实则考查理解关键抽象词在文中具体含义的能力。解答此类题一般：①先从文中寻找选项来源词；②找到来源词后，先结合上下文仔细揣摩其含义，再与选项进行比对。注意：正确项不得与其他表明事物特征的内容相悖。具体到本题：四项分别对应文中 unfocused、stylish、in detail and at length / ornament、serious，各项均由两部分组成（形容词表特征，名词指向特征的载体），选择正确项时不仅要确保选项所言特点在文中有凭据，还需甄别该特点所修饰的对象是否符合原文，如［B］与 serious 相悖；［D］对 seriousness 推导过度；［C］elaborate 虽然符合文意，但其所修饰的 layout 却与原文聚焦的“内容”不符。$q$ WHERE id = '6ae9e610-044c-5446-8ac7-304ca0fa9295'::uuid AND exam_id = 'e5abf09b-e94d-5994-b944-7c5711cd4e4d'::uuid;
UPDATE public.questions SET explanation = $q$［精准定位］第三段⑤句指出，Newman 认为“能拥有足够的智慧和文学天赋从事新闻写作的作家很少”，又从③④句可知 Shaw 和 Newman 被当作那个时代评论家的典型代表，二人观点接近，故［D］正确。
［命题解密］［D］同义改写第三段末句 So few authors have brains enough or literary gift enough to ... in journalism。Not all 和 So few 同义，capable 概括了 have brains enough or literary gift enough。
［错项排除］［A］干扰源自 Theirs was a serious business / know what they were about，但该内容实际上强调“评论家将其工作当做一种严肃的事业”，并非“实现新闻工作的目标是作家的职责”，选项将一种“主观意愿（believe in）”偷换成了“客观要求（duty）”。［B］是对第三段末句 define 'journalism' as 'a term of contempt ...' 的断章取义，结合上文可知，该内容是“平庸作家对新闻写作者的嘲讽”，而非“Newman 观点”。［C］利用段中 tempted 捏造干扰，但实际上 Newman 认为“新闻写作门槛极高，能胜任者寥寥无几”，因此很多作家实际非但不会被这一职业吸引，反而可能望而却步。
［技巧总结］本题就文中人物观点设问，在确定人物观点时，需注意：①直接引语以及诸如 thinks、believes、contends 等转述动词是传达人物观点的重要标志；②人物观点中还可能嵌套他人观点，应加以区分。如本题：第三段③句开始引入 Shaw 和 Newman，但④⑤句才将二者作为主语（These men, Newman），且带有 believed in、wrote 等观点标识词，故应成为分析的重点：对比后发现，［D］和体现 Newman 观点的重点信息（第三段⑤句前半句）一致，故正确。［A］duty、［C］tempted into 均偏离文意。［B］利用第三段⑤句末的嘲讽表述捏造干扰，但结合该句前半句及上文可知，选项违背 Newman 观点。$q$ WHERE id = '148aeae2-c2a0-5452-b7d5-bbc9842f669c'::uuid AND exam_id = 'e5abf09b-e94d-5994-b944-7c5711cd4e4d'::uuid;
UPDATE public.questions SET explanation = $q$［精准定位］第四段提到：卡达斯的大量音乐评论作品除了专业人士之外，现在已无人知晓。第五段③句进而明确指出，后现代的读者不再需要卡达斯所擅长的华丽散文了。［A］符合文意。
［命题解密］［A］not appeal to readers today 对应末段③句 postmodern readers have little use for ...。
［错项排除］［B］将四段②句 is now known solely as a writer of essays on the game of cricket 误解为其“饱受争议”，但该句实际强调卡达斯作为“严肃音乐评论家”的声誉已“被遗忘了”。［C］将 his vast body of writings on music is unknown save to specialists（卡达斯音乐评论除专业人士外鲜有人知）的“客观情况”篡改为卡达斯主观上“迎合专业人士”。［D］fail to follow the amateur tradition 与第五段末句“音乐评论业余传统迅速衰落（乃卡达斯式音乐评论难以复兴的另一原因），即卡达斯式音乐评论遵循着业余传统”相悖。
［技巧总结］本题考查最后两段具体信息。解题时：①以 Cardus 为中心，从选项切入角度出发，寻找原文以该角度阐述的内容；②以选项提及的其他对象为中心，找准原文中其与 Cardus 的真正关联。具体到本题：若以 Cardus 为中心，即可分别以中心词 music criticism、reputation、style、writings 为切入点，但发现仅有 reputation 这一角度可提供明确的判断依据（原文是“被遗忘”，选项是“处于争议中”）；随后再从其他对象出发，即 readers today、modern specialists、amateur tradition，再次回到文中寻找相关内容，即可发现 caters to 和 fail to follow 均不符合这些对象在原文中与 Cardus 的关联，最后确定正确项［A］。$q$ WHERE id = '9e80887f-86a8-56f2-903f-d5343201be46'::uuid AND exam_id = 'e5abf09b-e94d-5994-b944-7c5711cd4e4d'::uuid;
UPDATE public.questions SET explanation = $q$［精准定位］本文开篇直陈主旨：英文报纸艺术报道已“不可遏止”地衰落了。第二、三段追述往昔艺术评论曾盛极一时的情况。最后两段从一位辉煌时期代表评论家的角度再次论证这一趋势，明确复兴前景渺茫的事实。文章通篇都在传达一个信息：艺术评论正逐渐从报纸上消失。［B］为最合适的标题。
［命题解密］［B］以 Horizon（知识、兴趣的范围）喻指“艺术评论”，指向主题词 arts coverage；Lost（无法恢复的）则概括了全文陈述的趋势 inexorable decline / headlong retreat。
［错项排除］［A］中 the Good Old Days 源自文中第二、三段对“过去辉煌”的追溯，未涉及文章实际着意凸显的“衰微现状”；且原文论述的中心在于“艺术评论”而非更大范围的“报纸”。［C］亦将主题词 arts criticism 偷换成更大范围的 journalism。［D］源自最后两段对 Cardus 的追忆，但对 Cardus 的遗忘只是用以论证艺术评论衰落的论据，并非全文主旨。
［技巧总结］标题题历来是各类题型中的难点，需要回顾各段主要内容，然后对整篇主题予以概括和提炼，且需牢记：①标题作为全文概括，有两点必须说清：“文章论述对象是什么”，以及“该对象发生了什么”；②以偏概全（仅截取文中某一部分加以概括）和扩大外延是常用的干扰手段。具体到解题：回顾各段的议论中心词：arts coverage（一段）、arts criticism / newspaper reviews（二、三段）、critics（四段）、Cardus's criticism / music criticism（五段），可归纳本文主题为“艺术评论”；随后纵观篇章布局可发现，对过去报纸评论美好时光的回顾和对卡达斯在世时的种种成就的缅怀，都是为了衬托一种“衰落之势”（inexorable decline / difficult ... to imagine / farther removed from / virtually forgotten / headlong retreat）。只有［B］全面准确地涵盖这两点，其他项要么扩大论述对象外延（［A］、［C］的 Newspapers 和 Journalism），要么以偏概全（［D］只概括了最后两段内容）。$q$ WHERE id = '53d82b25-01fb-519b-9428-a841ed06577c'::uuid AND exam_id = 'e5abf09b-e94d-5994-b944-7c5711cd4e4d'::uuid;
UPDATE public.questions SET explanation = $q$［精准定位］根据题干 have recently aroused concern 定位至第二段①②句（Now / has ... abuzz），此两句明确指出知识产权律师议论纷纷的原因是：最高专利法庭将广泛复审商业方法专利，并已准备好削减此类专利数量。可见商业方法专利最近引发争议是因为它们的授予很有可能要受到限制，［C］正确。
［命题解密］题干＋正确项［C］符合第二段①②句暗含的因果逻辑：最高专利法庭准备限制商业方法专利的授予→该类专利引发关注。the possible restriction 同义改写①句 appears ... scale back。
［错项排除］［A］从“首段暗含的作者对商业方法专利授予过多的不认同态度（what are called ...）”和“第二段权威当局拟对这类专利进行限制”中捕风捉影，但“反对其过滥”不等于“所有的商业方法专利价值有限”；其次首段表明企业争相申请这类专利，可见它们“对企业来说相当重要”。［B］由首段③句中 asset allocation 而来，但该句仅为“过去 10 年来无数商业方法专利被授予”的一个例子，不涉及“新近商业方法专利何以引争议”。［D］将第二段①句中时间“自 10 年前”偷换成“最近”，将多年以来存在的争议说成是“新近引发关注”。
［技巧总结］以“铺垫过去现象（昔）—说明如今情况（今）”方式开篇的文章，命题人或“聚焦过去”，或“直接进入对当前情况的考查”。本题题干 recently 表明考查点落于“今日之变”，根据时间词 Over the past decade（第一段）和 Now（第二段）判定题眼在第二段，最先排除与过去情况相关的［B］和［D］，再追索法庭新举措的具体内容锁定［C］。注：scale back on 的含义可以借助下文的 eliminate an entire class of patents、curbs on ... 推断。$q$ WHERE id = '8e77bc21-2629-5f9e-95ad-5d14895a772a'::uuid AND exam_id = 'e5abf09b-e94d-5994-b944-7c5711cd4e4d'::uuid;
UPDATE public.questions SET explanation = $q$［精准定位］第二段④句指出比尔斯基案可能导致一整类专利的撤销。换而言之，该案可能会改变美国现有的法律实践，［D］正确。
［命题解密］正确项［D］是第二段④句的同义改写。
［错项排除］［A］利用第二段②句“将利用一项特别案例，即比尔斯基案，来对商业方法专利展开广泛复审”、第四段②句“联邦巡回法庭将由全体 12 名法官听审，而非惯常的 3 人组”以及第三和第五段的 ruling 和 decision 编造选项，而文中 ruling 实为“道富银行案”；并且根据第四段②句中 would be heard 可推知比尔斯基案尚未作出终审判决。［B］由第二段③句中 a very big deal 而来，但文中 deal 并非指其本义“商业交易”，而是表示“意义重大的事，非常重要的事”。［C］中 has been dismissed 表明判决结果，与第四段②句中 would be heard（即将听审，尚未作出判决）相矛盾。
［技巧总结］Which of the following is true of ... 为细节推理题的典型提问方式，此类题首先根据考查对象 the Bilski case 定位至第二段③④句；然后结合选项措辞及文章主题（美国专利法庭意欲缩减商业方法专利数量，今昔变化凸显美国专利相关法律实践或遭改变），最终确定［D］正确。$q$ WHERE id = '45457347-fc78-5a23-872e-3d73b621c00b'::uuid AND exam_id = 'e5abf09b-e94d-5994-b944-7c5711cd4e4d'::uuid;
UPDATE public.questions SET explanation = $q$［精准定位］被考词所在句（第三段①句）实为因果句：1998 年引入商业方法专利并使之合法化的是联邦巡回法院，而现在要控制此类专利的也是它，故法院此次举措预示对专利态度的巨大转变，［C］符合文意。
［命题解密］正确项［C］change of attitude 是对第三段①句内在逻辑关系（对比：curbs vs introduced / approving）的合理判断。
［错项排除］［A］实与［B］语义重复，均因 about-face 字面含义“翻脸”而来，不可能同时正确，故排除。［D］dignity 利用 about-face 中 face“脸面”设置干扰，但文中 about-face 与“脸面，尊严”毫无关系。
［技巧总结］词汇题不考查猜词或认词能力，而是考查是否理解文章。本题中 about-face 之前是 curb“控制”，之后是 introduced“引入”/ approving“赞同”，很明显两者是对立关系，［A］［B］［D］表达的都是同一性，只有［C］能体现对立关系。其次，根据 because 可推知限制商业方法专利申请是一次态度逆转，因为正是法庭自己引入的此类申请；唯有［C］置入其中符合这一显性因果关联。$q$ WHERE id = '61936c47-02aa-5ed2-be24-6eef11c0ecd4'::uuid AND exam_id = 'e5abf09b-e94d-5994-b944-7c5711cd4e4d'::uuid;
UPDATE public.questions SET explanation = $q$［精准定位］第五段②句明确指出：最高法院大法官们认为过多无新意的“发明”被授予了专利。换而言之，作者想借最高法院法官们之言来说明太多商业方法专利的颁发实无必要，［B］正确。
［命题解密］正确项［B］是对第五段②句的同义改写，其中 often unnecessarily 符合文中 too many ... too obvious 暗含的语义；issued 近义替代 upheld。
［错项排除］［A］明显与文意相悖：第二段④句“有可能撤销一整类专利（暗指商业方法专利）”、第三段①句“限制商业方法专利申请”、第五段③句“最高法院反（商业方法）专利趋势”深层暗示“商业方法专利已经受到法律质疑，将面临严重的法律威胁”。［C］从第五段②句“太多专利被授予无新意的发明”中过度推出“商业专利拉低了专利持有者本应得到的敬重”，而文中未就“专利所有者是否会因专利性质而有损身份”展开说明。［D］将第四段①句 hedging risk（规避风险）偷换成“增加风险发生率”；且文中用以介绍比尔斯基案（涉及能源市场风险规避方法的专利）而非用以说明商业方法专利的风险问题。
［技巧总结］针对末段的细节题，若题干仅给出全文聚焦对象，往往需胸怀大局联系全文判断。回顾全文，作者认同“如此多的商业方法专利，实际上其中许多都名不副实”，选项中符合这一内容的是［B］，而［A］背离主旨，［C］和［D］均利用无关大局的细节编制干扰。$q$ WHERE id = '76db644f-a33a-585b-b828-8ae8cfdfd747'::uuid AND exam_id = 'e5abf09b-e94d-5994-b944-7c5711cd4e4d'::uuid;
UPDATE public.questions SET explanation = $q$［精准定位］第一、二段引出现象（即全文主题）“最高专利法庭意欲减少商业方法专利的授予”；第三、四段评价现象“这是专利法庭的 180 度态度大逆转”；第五段分析现象原因“应最高法院反（商业方法）专利趋势而为”。由此可见，全文围绕“法庭准备对商业方法专利做出限制”展开论述，［A］正确。
［命题解密］正确项［A］是对全文主题的最佳综合概括。其中 looming 对应文中 appears ready to ... would use ... has the potential ... would be ... 所反映出来的“逼近的，潜在的”之意。
［错项排除］［B］故意遗漏了主题关键词“限制”，全文论述的是“限制对商业方法专利持有人的保护”，而非“保护”本身。［C］错将细节当作主题，其次文中不仅仅讨论 A legal case（一个法律案例），而是讨论了 In re Bilski、State Street case 两个法律案例，而且对它们的论述都是为了证明商业方法专利面临威胁。［D］将“商业方法专利受到的威胁是潜在的（potential）”偷换为“普遍的（prevailing）”；最后两段虽然涉及法院的新举措，但该举措尚处于行动初期，未到“普遍、占优势”的地步。
［技巧总结］主旨题解题技巧在于仔细辨别选项信息，尤其是选项与原文相关句结构相似时，更要注意是否有关键词被偷换。如本题［D］项若不细读很容易误选；但贯穿全文表可能性的词语和将来时态（appears ready to ... would use ... has the potential ... would be ...）明确说明威胁尚属“潜在逼近”，故［A］正确。$q$ WHERE id = '76362e96-2316-52d8-9039-859fe4937d9f'::uuid AND exam_id = 'e5abf09b-e94d-5994-b944-7c5711cd4e4d'::uuid;
UPDATE public.questions SET explanation = $q$［精准定位］首段先介绍《引爆点》观点“社会流行潮由极少数有影响力人士推动”，随后予以否定：该观点并未解释观念的实际传播过程。推理可知，作者引用《引爆点》意在引发对“有影响力人士在观念实际传播过程中的作用”的深入探讨，［B］正确。
［命题解密］正确项［B］是对第一段中心议题的概括：influentials、spreading ideas 分别对应关键词 influentials、social epidemics；function 对应 are driven ... by 体现的推动作用。
［错项排除］［A］将①句关注点由社会流行潮的“推动力量”偷换成“造成后果”。［C］将②句 The idea is intuitively ... 所指“作者认为‘有影响力人士推动社会流行潮’这一观点给人的直觉反应”（The idea 指①句 that 从句）篡改为“人们对‘社会流行潮’的直觉反应”（误解为 The idea 指代 social epidemics）。［D］将①句事实细节“有影响人士的特点（informed, persuasive, or well connected）”等同于“引用的整体目的”。
［技巧总结］命题人就“开篇引用”设置写作目的题间接考查“文章主题”。由第一段逻辑“①句介绍《引爆点》观点→②句做出否定评判”，推知作者意在讨论“有影响力人士在观念传播中的真实作用”，再结合第二段首 The supposed importance of influentials ... 及后文反复出现的 influentials 验证答案为［B］。$q$ WHERE id = '5126dc52-2c1f-5845-971f-d5af07f4ebb8'::uuid AND exam_id = 'e5abf09b-e94d-5994-b944-7c5711cd4e4d'::uuid;
UPDATE public.questions SET explanation = $q$［精准定位］根据题干 two-step flow theory 定位到第二段。该段①句指出，“两级流动理论”虽然听起来有道理，但很大程度上未经证实。可见，作者认为该理论的有效性有待证明，［D］正确。
［命题解密］正确项［D］是第二段①句 largely untested 的反向同义表述，明确作者对两级流动理论的态度。
［错项排除］［A］将②句所述对两级流动理论的看法“可以作为解决营销问题的方法”的持有者由“营销者”改为“本文作者”。［B］将③句 seems to explain（似乎可以解释，暗含否定）偷换成 has helped explain（已经有助于解释，暗含肯定），改变了作者态度。［C］将②句中“两级流动传播”理论的支持者由“营销人员”偷换成“有影响力人士”。
［技巧总结］本题考查“作者对文中观点/理论的态度”，解题时需采用“点”“面”结合的方式：一、直接锁定第二段①句修饰 two-step-flow theory 的形容词 plausible-sounding but largely untested，体味作者对该理论看法“有待验证”；二、概括第二段中 seems to explain、Anecdotal evidence（传闻性证据）等词汇，提炼作者对该理论有效性的怀疑与否定；三、结合本文整体上对 Gladwell 观点及其理论来源的批驳，确定［D］正确。$q$ WHERE id = '9a3e2b77-8f3b-5889-a17b-c30233efb6da'::uuid AND exam_id = 'e5abf09b-e94d-5994-b944-7c5711cd4e4d'::uuid;
UPDATE public.questions SET explanation = $q$［精准定位］第四段指出研究观察发现：除少数名人（这些人的影响力也是由媒体而不是人际交往带来的），即便最有影响力的人也不可能与（足以推动社会流行潮的）那么多人交往；社会流行潮的形成靠的是多级参与者通过与熟人交往而持续地、一层一层地将影响传递下去。可见，影响力随社会交往而产生，影响力大小与交往人数多少有关，［A］正确。
［命题解密］正确项［A］是对第四段①句 ... presence is a function of ... not interpersonal, influence ... don't interact with ... 及③句 ... so affected ... in turn influence ... 的合理概括。
［错项排除］［B］将第四段①句涉及的观念传播的两种不同渠道“媒体”和“人际交往”杂糅在一起，将原文信息“个别名人的影响力会通过媒体得到加强、但一般有影响力人士的影响力来自人际交往”混杂为“人际关系通过媒体得到加强”。［C］将第四段①句所述可用媒体渠道与公众交流的主体由“少数名人”偷换成“有影响力人士”。［D］将第四段①句暗含信息“少数名人享有媒体的广泛关注”夸大为“大多数名人享有媒体的广泛关注”。
［技巧总结］命题人设置“人物观点＋推理引申”混合题型，解题时先由选项关键词定位原文第四段①句，再结合第三、四段“观点—论据”的论证结构（以个人人际影响力的局限性否定少数有影响力人士在流行潮中的巨大作用），对比各项即可确认［A］为正确推理，排除与①句细节不符的［B］［C］［D］。$q$ WHERE id = '1f9100cb-12f5-5425-9d3b-4960231cdc9d'::uuid AND exam_id = 'e5abf09b-e94d-5994-b944-7c5711cd4e4d'::uuid;
UPDATE public.questions SET explanation = $q$［精准定位］第四段③句指出社会流行潮的形成条件：信息多级流动，即每一级参与者都必须将影响传递下去，而这些人（these people）的影响力与最初的有影响力人士并无多大关系。可见 these people 指信息传播的多级参与者，即已经受他人影响并将继续影响他人的人，［C］正确。
［命题解密］正确项［C］are influenced and then influence others 对应 each ... must influence his/her own acquaintance ... must in turn influence theirs，体现社会流行潮形成的关键。
［错项排除］［A］stay outside（处于……之外）干扰源自④句 removed from（远离……），但文中意在说明“初始影响力人士两层级之外的人必须受到影响并影响他人才能将流行潮传播得更远”而非“远离社会影响网络之外”。［B］将 has little to do with the initial influential 的主语篡改为紧邻它的 these people，其主语实为从句结构 just how many others pay attention to each of these people。［D］利用 each person so affected（must then influence his or her own acquaintances）设障，其中 so affected 指②句中 noncelebrity influentials ... influencing their friends and colleagues directly，但 each person 与 these people 单复数不同，显然无法对应。
［技巧总结］命题人借“代词指代”考查句法与上下文逻辑。先以 however 为界锁定 these people 所在的③④句意群，再根据就近指代原则与段落主旨（社会流行潮靠影响的层层扩散即多级流动），确定 these people 指代“受到影响并继续传递影响的人”，即［C］正确。$q$ WHERE id = '1be28617-e24a-5111-aa7d-9275e6aeb370'::uuid AND exam_id = 'e5abf09b-e94d-5994-b944-7c5711cd4e4d'::uuid;
UPDATE public.questions SET explanation = $q$［精准定位］由题干关键词 the dynamics of social influence 定位到第五段，此段首先介绍研究方式：其中具体操作为分析“影响他人的能力”和“被他人影响的倾向”相关变量，随即指出研究发现：影响得以广泛传播的最主要条件是大批易受影响人群的参与。可见，社会影响动态变化的关键要素是有很多人愿意受到影响（题干 essential element 对应②句 principal requirement），［C］正确。
［命题解密］正确项［C］对应①句 tendency to be influenced、②句 easily influenced。
［错项排除］［A］将“易受影响”过度解读为“渴望被接纳”。［B］将实验控制变量“影响他人的能力”偷换成“影响他人的冲动/愿望”。［D］将“易被他人影响的倾向”曲解为“倾向依赖他人”。
［技巧总结］命题人借第五段所述“研究结论”考查“全文主旨”。根据题干定位至第五段研究结论句②句，句子以 not of ... but, rather, of ... 取舍结构强调了社会影响动态变化中的重要因素 a critical mass of easily influenced people，唯有［C］与之一致。结合全文反驳 Gladwell 观点的基调，可排除［B］以及与本文探讨对象无关的［A］、［D］。$q$ WHERE id = 'd6ca57ae-6342-5dab-94ce-f1f88dd3cf78'::uuid AND exam_id = 'e5abf09b-e94d-5994-b944-7c5711cd4e4d'::uuid;
UPDATE public.questions SET explanation = $q$［精准定位］第一段③句指出，银行抱怨会计准则迫使它们报告巨额损失，这不公平。由此可知，银行家抱怨的是于己不利的会计准则，④句继而明确这些准则与资产评估相关，因此［A］正确。
［命题解密］正确项［A］是③④句的综合概括。unfavorable、asset evaluation 分别对应③句 not fair、④句 value some assets。
［错项排除］［B］将④句文意“根据第三方愿意支付的价格来评估资产”偷换为了“从第三方收款”。［C］直接将④句 value at the price ... not the price (managers ... would like to ...) 断章取义为 price managers，即把④句 managers“银行管理者”偷换为 price managers“价格管理者”。［D］根据④句文意“准则要求银行按规定评估资产”过度推出“银行被迫重新评估资产”。
［技巧总结］事实细节题的难点在于定位后对信息有效过滤和提取。根据题干定位到③句，其中 Their rules have forced them to report enormous losses 为 moan（即 complained）的内容，结合段中高频词 standard、rules 可知本段语义重点在“不利的规则”，［A］符合这一核心逻辑，故正确。$q$ WHERE id = '01ff56d3-b2a4-5e74-8065-12e4cd7582d5'::uuid AND exam_id = 'e5abf09b-e94d-5994-b944-7c5711cd4e4d'::uuid;
UPDATE public.questions SET explanation = $q$［精准定位］第二段②句明确指出：会计准则的具体变更内容目前还不得而知，但准则变更这一实质性行为正在削弱准则制定者的独立性，第三段即以 FASB 修改准则予以说明，因此［D］正确。
［命题解密］第三段介绍银行游说起效后 FASB 受到的影响，是对第二段作者观点（准则制定者独立性受损）的例证。［D］是对该观点的同义改写，weakening 对应第二段②句的 being compromised。
［错项排除］［A］将第三段末句 enhance“加强”反向篡改为 diminishing“削弱”。［B］将第二段末句“准则修改反而不利于银行系统复苏”反向曲解为“有利于银行系统复苏”。［C］将第三段②句“银行在认定长期资产损益时更具灵活性”断章取义为“导致银行长期资产损失”。
［技巧总结］本题借作者观点题＋因果细节题考查例证段服务对象。定位段（第三段）并未直接说明后果，顺而往上推至第二段发现 FASB 实为 standard-setters 的下义词，两段为例证关系，第二段②句明确指出后果是“削弱准则制定者的独立性”，故［D］正确。$q$ WHERE id = 'ca89a1b0-71f2-5281-a27f-f4aeb73a535a'::uuid AND exam_id = 'e5abf09b-e94d-5994-b944-7c5711cd4e4d'::uuid;
UPDATE public.questions SET explanation = $q$［精准定位］第四段①②句指出了 IASB 的意图：不愿遵照欧洲各国部长指示，不愿像 FASB 那样仓促修改会计准则，意欲全盘考虑各方因素后再做修改；换言之 IASB 意图在会计准则的制定上保持独立，不受政治施压和业内同行的影响，故［C］正确。
［命题解密］IASB's attempt to ＋正确项［C］是对第四段①②句 European ministers instantly demanded ... do likewise. The IASB says it does not want to act without overall planning 的合理解读。
［错项排除］［A］利用③句 political vacuum 捏造出“IASB 想避开政治影响”，但文意实为“IASB 难以摆脱政治环境”，且用以表达 McCreevy 施压 IASB 的理由，文中无从得知 IASB 有此企图。［B］将①句 IASB 面临“被要求效仿 FASB 修改会计准则”的压力源头由“政府（European ministers）”偷换为“同行（FASB）”。［D］从②句 does not want to act without overall planning 过度推出“IASB 欲推行渐进式改革”，而事实上无论是 IASB 还是 FASB，都不愿在修改准则问题上妥协，IASB 此言更多的是试图“缓兵”而已；同时 McCreevy 对 IASB 不满的落脚点也并非“修改准则快慢与否”，而只是“修改与否”。
［技巧总结］针对人物引言的命题，关键在于透过字面挖掘人物立场与讲话意图。McCreevy 与第三段施压国会官员角色类似，其引言“IASB 并非处于政治真空”意在暗示“保持纯粹独立性不现实，必须妥协修改准则”，由此反向推知他反对的是 IASB 坚持维护准则修订独立性的意图，故［C］正确。$q$ WHERE id = '71009667-520b-5d14-9631-cd2ea25d006d'::uuid AND exam_id = 'e5abf09b-e94d-5994-b944-7c5711cd4e4d'::uuid;
UPDATE public.questions SET explanation = $q$［精准定位］第五段首句借 with 直接明确了作者认为银行不切实际的原因：银行账目严重高估了其资产，因此［B］正确。
［命题解密］正确项［B］是对第五段首句的同义改写，题干中的 in that 对应文中 with（表“原因”），选项中 exaggerated the real value 对应文中 vastly overvalued。
［错项排除］［A］将②句中 reflect 曲解为 indicators，同时将③句“真相多年后才能知晓”直接定性为“misinterpreted（误解）”。［C］把②句 the likely extent of bad debts（坏账可能达到的分量）偷换为“坏账存在的可能性”。［D］将⑤句 fear of booking losses（害怕将损失计入账目）偷换为“否认账面损失”。
［技巧总结］本题为作者观点题＋因果细节题。根据题干直接定位第五段①句，因果关联词 in that 直接对应 with accounts that，只需找到与 vastly overvalued assets 相匹配的选项即可快速锁定［B］。$q$ WHERE id = 'c62dc5a7-cd68-55e4-944d-8c8a44b62641'::uuid AND exam_id = 'e5abf09b-e94d-5994-b944-7c5711cd4e4d'::uuid;
UPDATE public.questions SET explanation = $q$［精准定位］本文主题涉及“银行 vs 会计准则制定者”两方的对抗。第一段提到银行家们将矛头对准了会计准则制定者。第二段作者强调了准则制定者独立性的关键意义，暗示了对银行做法的不认同，第五、六段直接指出银行方的错误，表达出对弱势方的同情态度，［D］正确。
［命题解密］正确项［D］表明了作者对制定者的同情态度，与文中 Unfortunately、It was banks that were on the wrong planet 所体现出的站位相契合。
［错项排除］［A］与文章末段所暗含的“准则制定者 FASB 和 IASB 不应该由于重压就做出妥协，而应坚持维护独立性”不符。［B］与全文大方向不符；另外，虽然作者在末段表示了对准则制定者当前妥协或动摇的不满，但无法上升到“怀疑”。［C］即“以事实为判断依据”，但本文的说理主要基于“预期”而非“已经发生的事实”，第五段③句作者也承认“银行的说辞无法当即判断为错”，因此不能算作客观。
［技巧总结］末段的作者态度题通常是全文主旨题的变体。涉及对立双方“银行 vs 准则制定者”时，根据第五段的 on the wrong planet（不切实际）可知作者反对银行一方，根据第二段情感词 Unfortunately 可推知作者对准则制定者持同情态度，故［D］正确。$q$ WHERE id = '5259b5e5-d68b-5b57-ab70-47dd17e54380'::uuid AND exam_id = 'e5abf09b-e94d-5994-b944-7c5711cd4e4d'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］首段的作用。
［选项推测］文章首段的作用是交代背景，或引入主题，以备后文论述。其特点是内容相对独立完整，一般不会出现与上文衔接的词语，而［C］such variations 指代上文内容、［D］All in all 表承上总结、［F］For example 表承上例证、［G］However 表承上转折，均体现选项与上文存在联系，可不做考虑。
［答案敲定］由上文分析可知［A］［B］为首段备选项。［B］先介绍“欧洲食品零售业陷入停滞、零售商多方努力仍成效甚微”的大背景，之后给出作者观点“零售商可转向食品饮料批发市场来寻求新发展”，内容上相对独立、完整，可以作为首段；这种“由背景引入观点”的行文是议论文较为常见的开篇方式，作者观点是全文论述中心，而剩余选项几乎全部围绕“批发市场有钱可赚、零售商应转至搞批发”展开，故［B］能够起到总领全文的作用，敲定为本题答案。
［干扰项排除］［A］通过介绍“消费者两种相反就餐趋势”来反映“食品批发需求和零售需求的增长”，若作为首段，则下文必定对食品批发和零售市场进行比较分析，但纵观备选段落发现全文明显侧重论述“批发市场”，［A］的内容与全文主旨不符；另外［A］中 The first and more important 省略了某名词，表明与上文存在一定衔接，不能作为首段，故排除。$q$ WHERE id = 'a2312d91-2b1c-58d0-8a2c-6e6f781409a3'::uuid AND exam_id = 'e5abf09b-e94d-5994-b944-7c5711cd4e4d'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文的衔接。
［选项推测］已经确定位置的［B］提出作者观点“食品饮料零售商可转向批发市场获利”，推知下文可能就该话题做出具体说明。
［答案敲定］由上文分析可知，［F］可能与［B］衔接。［F］先举例“欧洲国家食品饮料批发市场的销售额比零售额高出很多，即批发市场规模大、利润多”，与［B］中作者观点相契合；再进一步分析该市场有钱可赚的三点因素“利润高、需求大、易整合”，从而间接鼓励零售商加入其中，可见［F］是通过举例和说理的方式具体说明作者观点，故确定［F］为本题答案。$q$ WHERE id = 'f08bbf61-beb5-5c79-9650-c71cac547b1f'::uuid AND exam_id = 'e5abf09b-e94d-5994-b944-7c5711cd4e4d'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文衔接＋内容一致。
［选项推测］已经确定位置的［F］以例证和说理方式说明“食品饮料批发市场有利可图”，下文可能介绍这些零售商如何做才能获利。
［答案敲定］由上文分析可知，［C］［D］可能与［F］衔接。［D］首句先行总结上文“这显然是一个对大型零售商有利的市场”，与［F］主旨一致，指代词 this ... market 可以回指［F］中 this fragmented industry，即食品批发市场；［D］之后具体介绍零售商应如何做、满足哪些条件才能获利（Retailers that master ... Big retailers must understand ... are needed, too），行文逻辑顺畅合理，故［D］为本题答案。
［干扰项排除］［C］首句指代词 such variations 在单纯语义上可以回指［F］中 changes in the ... industry，但［C］由“这一变化”谈及市场结构和买卖关系，明显脱离了本文关键词“零售商/批发市场”，故排除。$q$ WHERE id = '1aadf998-e327-5eda-a9a2-12e41785d4f7'::uuid AND exam_id = 'e5abf09b-e94d-5994-b944-7c5711cd4e4d'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］逻辑衔接＋代词指代。
［选项推测］已经确定位置的［D］指出“大型零售商需满足多个条件才能获利”，推测后文可能介绍零售商是否满足这些条件、可能遇到哪些问题，也可能介绍其他方面。
［答案敲定］由上文分析可知，［G］可能与［D］衔接。［G］中 these requirements 可回指［D］中“多个条件/要求”；［G］和［D］中 master the intricacies of wholesaling in Europe 复现，stand to reap considerable gains 近义替换 may well expect to rake in substantial profits，两段行文逻辑为：虽然零售商要获利需具备上述多个条件，但只要零售商满足“掌握欧洲批发业的复杂流程”这一首要条件就能赚取巨额利润。However 体现的转折关系成立，故［G］正确。$q$ WHERE id = '2a7c5a8c-f4f9-586b-8425-52c7086d8634'::uuid AND exam_id = 'e5abf09b-e94d-5994-b944-7c5711cd4e4d'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文衔接。
［选项推测］已经给出位置的［E］末句提到“食品批发市场和零售市场虽然增长趋势相同，但却反映两种相反的趋势”，可推知下文很可能具体说明这两种相反趋势是什么。
［答案敲定］由上文分析可知，［A］［C］［F］为本题备选项。［A］以 Meanwhile 为分界线，介绍“消费者两种相反就餐趋势”，并指出“消费者外出就餐增长趋势”促使食品批发需求明显增长、“消费者选择在家就餐的趋势”则促进零售需求，也即［A］通过介绍“消费者两种相反就餐趋势”来反映“食品批发需求和零售需求相同增长趋势背后的不同原因”，与［E］末句相契合，能够起到解释说明的作用，故敲定［A］为本题答案。
［干扰项排除］［C］首句 such variations 虽然复现［E］首句中的 variations 一词，但［C］主要谈及“市场结构”和“买卖关系”，偏离文章主旨，且［E］中并未具体说明有哪些变化之处，无指代对象，故排除。［F］仅围绕“批发市场”展开说明，并未具体说明“零售市场”，与［E］末句不能衔接，故排除。$q$ WHERE id = '2ae6e28f-e683-5318-8f19-3175dc8b5f2d'::uuid AND exam_id = 'e5abf09b-e94d-5994-b944-7c5711cd4e4d'::uuid;
COMMIT;
