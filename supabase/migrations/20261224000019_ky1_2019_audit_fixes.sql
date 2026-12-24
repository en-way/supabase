-- Round 19: ky1 2019 audit fixes (standardize Q37/38 blanks, enrich 10 short explanations)
BEGIN;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文语义＋代词辨析。
［解题思路］首句指出如今我们的智能手机拥有各种导航功能；②句切入具体场景：我们中________会不带手机走进森林。可见首句意在为②句结论做铺垫：手机导航功能强大，自然是户外必备“神器”，也即几乎没有人会不带手机就贸然入林，选项中表否定含义的代词只有［C］Few（很少，几乎没有）。
［错项排除］［A］Some（一些）、［B］Most（大部分）与［D］All（全部）均为肯定量词，代入后意为“我们中的一些人/大部分人/所有人会在没有手机的情况下走进森林”，传达“手机并非必需”之意，与首句强调手机导航功能强大的信息相悖。$q$ WHERE id = '9476f94c-6029-5609-8881-c1b92df320d7'::uuid AND exam_id = '5bcba462-0a1e-59b2-9fcb-c171d242db3b'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］句内语义逻辑＋连词辨析。
［解题思路］本题考查句内逻辑，从句、主句大意分别为“在没有导航工具的情况下迷路”和“我们有一些技巧能助你确定路线……”，很明显，“迷路”构成“帮你找路”的“假设性前提条件”，因此［B］If（如果）最符合文意与行文语境。
［错项排除］［A］Since（既然、因为）引出真实情况（既成事实），而原文“在没有导航工具时迷路”仅为假设性情况；［C］Though（尽管）表示让步转折，语义不合；［D］Until（直到……为止）引出动作终止时间，“迷路前提供技巧／迷路后不再提供”逻辑混乱。$q$ WHERE id = '14c03f8e-4f20-5be1-922e-f6cfe5cf154e'::uuid AND exam_id = '5bcba462-0a1e-59b2-9fcb-c171d242db3b'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］句内语义逻辑＋固定搭配。
［解题思路］空格所在句意为：我们有一些技巧可以助你________文明社会，其中一个是沿着陆地走。由生活常识可知，在森林中迷路后的核心诉求是“走出森林，重返文明社会”，短语 navigate back to civilization（导航回到文明社会）准确呼应常识与后文指引，故［A］back 符合文意。
［错项排除］［B］next（紧接着的，在旁边）通常作 next to，表空间邻近而非“返回”；［C］around（围绕，环绕）表示绕行而非回到终点；［D］away（离开，远离）构成远离文明社会，与迷路后寻找出路的核心意图完全相悖。$q$ WHERE id = 'db2ea71d-e27a-5977-be06-dec0b4150bc1'::uuid AND exam_id = '5bcba462-0a1e-59b2-9fcb-c171d242db3b'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文语义逻辑＋副词辨析。
［解题思路］本题考查②③句之间的逻辑关联。②句指出绝大多数人住在山谷中，依靠淡水生活；③句指出如果你朝下坡方向走，顺着水源行进，就应该能看到人类居住的迹象。②句陈述的客观常识构成了③句行动建议的前提与原因，两句构成明显的因果关系，［A］So（因此，所以）最符合文意。
［错项排除］［B］Yet（然而）表转折对立，与前后顺承的因果关系不符；［C］Instead（反而，作为替代）表对比替代，原文并未提出另一种替代方案；［D］Besides（此外，而且）表递进补充，无法体现“因为人逐水而居，所以顺水可寻人烟”的因果逻辑。$q$ WHERE id = '0a2bccc3-14ad-5e32-90de-26b165d31a84'::uuid AND exam_id = '5bcba462-0a1e-59b2-9fcb-c171d242db3b'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文语义＋名词辨析。
［解题思路］第二段介绍迷路后顺着水源下坡走，第三段介绍留意熟悉的景象，第四段冒号后“登高并寻找人类居住的迹象”是与前述方法并列的又一种应对策略。［B］option 表示“可供选择的方案、策略”，准确承接前文，指代另一种脱困对策，故正确。
［错项排除］［A］problem（问题、难题）与“登高寻找人迹”这一积极脱困建议语义相反；［C］view（观点、看法；视野）虽与后文眺望有关，但此处指“策略选项”而非“视角本身”；［D］result（结果）将解决途径误作最终结果，逻辑不通。$q$ WHERE id = '8dd8aea5-08a1-5042-98b4-6551e6d8eaf7'::uuid AND exam_id = '5bcba462-0a1e-59b2-9fcb-c171d242db3b'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文语义逻辑＋短语辨析。
［解题思路］①句引出脱困对策：登高寻找人类居住的迹象（signs of human habitation）；②句指出即便身处茂密森林，你也应该能够发现人们开辟道路、铁轨而形成的林木线缺口。②句的“林木线缺口”是①句“人类居住迹象”的具体例证，前后为“概括—举例”的关系，故［D］For example（例如）正确。
［错项排除］［A］Above all（最重要的是）表重要性递进强调，并非举例关系；［B］In contrast（相比之下）表对比或相反，与前后一致的例证方向相悖；［C］On average（平均来看）用于统计学平均水平，完全不符合户外求生的举例语境。$q$ WHERE id = '83ad7c46-c019-57c0-acc9-9104304754b1'::uuid AND exam_id = '5bcba462-0a1e-59b2-9fcb-c171d242db3b'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文语义＋词汇复现。
［解题思路］由指示代词 these 的回指功能可知，空格处的 these ________ 必然回指上文②句中人们开辟道路和铁轨所形成的“gaps in the tree line（林木线缺口）”。［D］breaks 与 gaps 构成精准的同义/近义复现，意为“缺口、裂口、间断处”，故［D］正确。
［错项排除］［A］posts（柱、杆，哨位）指人为设立的木柱或标识物，并非森林中开辟道路留下的缺口；［B］links（连接、线路、纽带）侧重关联或通道本身，无法同义替代 gaps；［C］shades（树荫、阴凉处）与林木被砍伐形成缺口的光照情况恰恰相反，歪曲了回指对象。$q$ WHERE id = '1313440e-31ad-5039-881e-e60d6eca4f49'::uuid AND exam_id = '5bcba462-0a1e-59b2-9fcb-c171d242db3b'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文语义＋形容词辨析。
［解题思路］④句指出夜间在高处眺望地平线，寻找________ light sources, such as fires and streetlights（例如篝火和路灯之类的________光源）。篝火与路灯都是由人类活动产生的光源，区别于太阳、月亮等自然光源，因此［A］artificial（人造的、人工的）最准确地概括了其共同属性，故正确。
［错项排除］［B］mysterious（神秘的）用来形容未知事物，而篝火与路灯是常见的人造光源；［C］hidden（隐藏的、隐秘的）与“在夜间远眺地平线易于被发现”的目的相矛盾；［D］limited（有限的）仅描述数量或范围，未能揭示火光与路灯作为人类活动标志的本质特征。$q$ WHERE id = '77ff2ef0-6a38-5e30-9806-ad84de83e0ee'::uuid AND exam_id = '5bcba462-0a1e-59b2-9fcb-c171d242db3b'::uuid;
UPDATE public.questions SET explanation = $q$［考点提炼］上下文语义＋名词辨析。
［解题思路］①句指出寻找人类在地面景观上留下的________；②句随即列举小路刻痕（trail blazes）、轮胎痕迹（tire tracks）等具体线索，说明这些线索可以引领迷路者走向文明社会。②句所举例子正是①句宾语的具体体现，［B］marks（痕迹、记号）能够全面概括各种人工印记，故正确。
［错项排除］［A］memories（回忆、记忆）属于抽象心理活动，无法留在物理地貌（landscape）上；［C］notes（笔记、便条）范围过窄，无法涵盖车轮压痕与树木刻痕等户外迹象；［D］belongings（个人财物、随身物品）侧重遗落物件，不能准确概括刻痕与车辙等痕迹。$q$ WHERE id = '49892e39-64fd-5588-9e07-010c2eae4056'::uuid AND exam_id = '5bcba462-0a1e-59b2-9fcb-c171d242db3b'::uuid;
UPDATE public.questions SET stem = $s$It can be learned from paragraphs 2 and 3 that the overruled decisions ________.$s$ WHERE id = '3875c69d-23f1-5853-a5dd-d8fd2f3b16fa'::uuid AND exam_id = '5bcba462-0a1e-59b2-9fcb-c171d242db3b'::uuid;
UPDATE public.questions SET stem = $s$According to Justice Anthony Kennedy, the physical presence rule has ________.$s$, explanation = $q$［精准定位］根据题干定位至法官 Anthony Kennedy 对原有“实体存在规则”（physical presence rule）影响的评述。判决意见明确指出，该旧规则在互联网时代已严重过时，使无实体门店的电商享有免税优势，从而人为扭曲了公平的市场竞争环境，令线下实体零售商处于不公平的竞争劣势，故［C］harmed fair market competition 正确。
［命题解密］正确项［C］是对法官判决意见中关于旧规破坏公平竞争（distorting competition / giving remote sellers an unfair advantage）的精准概括。
［错项排除］［A］阻碍整体经济发展（hindered economic development）将局部市场公平问题夸大为阻碍全局经济发展；［B］带来国家繁荣（brought prosperity to the country）与法官对该规则的批判立场完全相悖；［D］促进各州财政收入增长（boosted growth in states' revenue）与各州因无法征收网购销售税而遭受巨额财政损失的事实完全相反。$q$ WHERE id = 'ac292d50-0dc2-5223-9ebc-6e1f99756795'::uuid AND exam_id = '5bcba462-0a1e-59b2-9fcb-c171d242db3b'::uuid;
COMMIT;
