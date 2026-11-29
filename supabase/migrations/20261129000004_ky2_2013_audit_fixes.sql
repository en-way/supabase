-- Round 4: 2013 KY2 Audit Fixes (Q21-24, Q26-40 stem blanks; Q41-45 official Part B option order, keys F/E/G/C/D, and explanations)
BEGIN;

-- 2013 Q21
UPDATE public.questions
SET
    stem = 'The joke in Paragraph 1 is used to illustrate ________.',
    explanation = '【精准定位】由题干关键词 The joke in Paragraph 1 定位至第一段。首段引述现代纺织厂只有一人一狗的笑话，狗的作用是防止人触碰机器。
【命题解密】第二段紧接着解释该笑话的含义：技术进步和自动化正在前所未有地用机器取代劳动力（advances in both globalization and the information technology revolution... replacing labor with machines）。因此笑话是为了说明技术进步给劳动力市场带来的深远冲击，A项 the impact of technological advances 正确。
【错项排除】[B] 工作压力的缓解，与文意相反；[C] 纺织厂的萎缩属于字面表面现象；[D] 中产阶级收入下降是后果之一，而非该笑话直接隐喻的核心。'
WHERE id = 'e213e941-8398-5395-ab87-744eeaf3204d';

-- 2013 Q22
UPDATE public.questions
SET
    stem = 'According to Paragraph 3, to be a successful employee, one has to ________.',
    explanation = '【精准定位】由题干定位至第三段末句：Therefore, everyone needs to find their extra — their unique value contribution that makes them stand out in whatever is their field of employment.
【命题解密】第三段指出“平庸的时代已经结束”，要想脱颖而出，必须找到自己的附加值，即“独特的价值贡献”（their unique value contribution）。D项 contribute something unique 是原文的同义替换。
【错项排除】[A] 使用廉价软件是雇主的手段而非成功员工的要素；[B] 要求中等薪水与文意相悖；[C] 接受普通生活方式与成为成功员工的目标相反。'
WHERE id = 'fa986182-1eaa-5e83-8688-0a04a6675d19';

-- 2013 Q23
UPDATE public.questions
SET
    stem = 'The quotation in Paragraph 4 explains that ________.',
    explanation = '【精准定位】定位至第四段引语：As Davidson notes, ''In the 10 years ending in 2009, [U.S.] factories shed workers so fast that they erased almost all the gains of the previous 70 years; roughly one out of every three manufacturing jobs... disappeared.''
【命题解密】该引语用 factories shed workers so fast 和 about 6 million in total disappeared 说明工作机会正在以惊人的速度消失。B项 job opportunities are disappearing at a high speed 为精准概括。
【错项排除】[A] 技术收益被抹去曲解了原文“前70年就业增长被抹去”；[C] 工厂赚钱减少文中未提；[D] 新工作和服务出现在第五段，非第四段引语内容。'
WHERE id = '66a69083-32ee-57e3-b7a4-70def6f38429';

-- 2013 Q24
UPDATE public.questions
SET
    stem = 'According to the author, to reduce unemployment, the most important is ________.',
    explanation = '【精准定位】定位至末段核心句：...nothing would be more important than passing some kind of G.I. Bill for the 21st century that ensures that every American has access to post-high school education.
【命题解密】作者明确指出没有什么比确保每个美国人都能获得高中后教育更重要了。B项 to ensure more education for people 是该句的直接同义归纳。
【错项排除】[A] 加速IT革命和[C] 推进全球化是造成劳动力被取代的客观背景而非解决方案；[D] 在21世纪通过更多法案过度泛化，忽略了“教育法案”的核心限定。'
WHERE id = '9d34ee91-8118-5822-9aed-e07999f8014b';

-- 2013 Q26
UPDATE public.questions
SET
    stem = '"Birds of passage" refers to those who ________.',
    explanation = '【精准定位】定位至首段：...those who had no intention to stay, and who would make some money and then go home... They even had an affectionate nickname, ''uccelli di passaggio,'' birds of passage.
【命题解密】首段清晰界定了 birds of passage（候鸟）的定义：那些无意永久居留、赚了钱就返回家乡的暂居劳工。A项 stay in a foreign country temporarily（在外国临时居留）与文意完全契合。
【错项排除】[B] 永久离开祖国与赚了钱就回国相悖；[C] 跨越大西洋只是百年前移民的地理路径，非群体本质定义；[D] 寻找永久性海外工作与暂留赚钱相反。'
WHERE id = 'c44e4a41-8943-5ede-bb57-3a0c06bdae82';

-- 2013 Q27
UPDATE public.questions
SET
    stem = 'It is implied in Paragraph 2 that the current immigration system in the US ________.',
    explanation = '【精准定位】定位至第二段：That framework has contributed mightily to our broken immigration system and the long political paralysis over how to fix it... We might then begin to solve our immigration challenges.
【命题解密】作者指出当前将移民简单非黑即白地二元划分导致了移民体系瘫痪破败，呼吁超越合法与非法的刻板定义，通过顺应新流动趋势来化解移民挑战。C项 should be adapted to meet challenges 为合理推断。
【错项排除】[A] 原文明确说 We don''t need more categories；[B] 放宽对移民管控与文首 we are much more rigid 相悖；[D] 已通过政治手段修复与 long political paralysis（长期政治瘫痪）相悖。'
WHERE id = '1eb69108-28b3-50b0-b8d9-6c7117259e20';

-- 2013 Q28
UPDATE public.questions
SET
    stem = 'According to the author, today''s birds of passage want ________.',
    explanation = '【精准定位】定位至第三段末句：They prefer to come and go as opportunity calls them. They can manage to have a job in one place and a family in another.
【命题解密】come and go as opportunity calls them 表明候鸟型劳工希望根据工作机会随时自由来去，即享有在两国之间居留与离开的自由。C项 the freedom to stay and leave 契合文意。
【错项排除】[A] 经济激励；[B] 全球认可；[D] 获得固定常规工作的机会，均偏离原文随时来去、兼顾两地家庭与工作的流动诉求。'
WHERE id = '57345614-a3f2-5f37-86ec-f6db43fa92e8';

-- 2013 Q29
UPDATE public.questions
SET
    stem = 'The author suggests that the birds of passage today should be treated ________.',
    explanation = '【精准定位】定位至第四、五段：With or without permission, they straddle laws... opening up the middle ground and understanding that managing immigration today requires multiple paths and multiple outcomes...
【命题解密】作者主张不能简单以非法定义惩处他们，应当在法律框架中开辟中间地带，给予其合法的制度包容与多重出入境许可。B项 with legal tolerance（在法律层面予以包容与宽容）是作者的核心建言。
【错项排除】[A] 当作忠诚伙伴；[C] 给予经济恩惠；[D] 视为强大对手，均非法律制度层面的应对主张。'
WHERE id = '7565b301-516e-5435-8a1a-1ca25814d43b';

-- 2013 Q30
UPDATE public.questions
SET
    stem = 'The most appropriate title for this text would be ________.',
    explanation = '【精准定位】全文主旨围绕批评现行“非合法即非法”的粗暴移民分类展开。
【命题解密】作者在第二段和末段重点论述：将所有移民标签化为 legal or illegal 是现行体制的最大弊端，必须摒弃二元对立、认同灰色地带的候鸟人群。因此 D项 Legal or Illegal: Big Mistake 最精准概括了全文批驳核心（文章来源即《华盛顿邮报》评论：We See All Immigrants as Legal or Illegal. Big Mistake）。
【错项排除】[A] 来来往往是大错特错与作者鼓励候鸟流动背道而驰；[B] 和 [C] 均将焦点误置于风险，脱离了反思制度分类的主题。'
WHERE id = 'bb1ceb9c-7834-5a70-931d-aa43a1577267';

-- 2013 Q31
UPDATE public.questions
SET
    stem = 'The time needed in making decisions may ________.',
    explanation = '【精准定位】定位至第二段：...if we are judging whether someone is dangerous, our brains and bodies are hard-wired to react very quickly, within milliseconds. But we need more time to assess other factors.
【命题解密】当面临危险时，我们需要在毫秒间迅速决策；而在评估他人复杂性格时，则需要几分钟甚至更久。这说明决策所需的时间因情境的紧急程度而异。D项 vary according to the urgency of the situation 契合文意。
【错项排除】[A] 预先决定判断的准确性与后文审慎思考能提高准确性矛盾；[B] 证明大脑反应复杂性非文意焦点；[C] 取决于评估的重要性不如依据情境紧迫性准确。'
WHERE id = 'f10ee13c-3ec0-53e9-9e8d-71c48a1dd5fe';

-- 2013 Q32
UPDATE public.questions
SET
    stem = 'Our reaction to a fast-food logo shows that snap decisions ________.',
    explanation = '【精准定位】定位至第三段：Psychologists... found that viewing a fast-food logo... primes us to read 20 percent faster... We unconsciously associate fast food with speed and impatience...
【命题解密】文中明确指出我们无意识地将快餐与速度和急躁产生联想（associate），并在做其他事情时受到传导。A项 can be associative（具有联想性/关联性）为原文原词同义转述。
【错项排除】[B] 并非无意识与原文 We unconsciously associate 相悖；[C] 快餐标识让人阅读变快并不能得出具有危险性；[D] 并非冲动与 carry those impulses 矛盾。'
WHERE id = '343f5e78-30d4-5049-b5ad-1f0b2e40e5ad';

-- 2013 Q33
UPDATE public.questions
SET
    stem = 'To reverse the negative influences of snap decisions, we should ________.',
    explanation = '【精准定位】定位至首段（if we take a moment and think about how we are likely to react, we can reduce or even eliminate the negative effects）与第四段（we can take a moment before buying）。
【命题解密】作者在首段提出“行动前先思考（take a moment and think）”，第四段又呼应建议“购买前稍作停顿（take a moment before buying）”。B项 think before we act（三思而后行）是对这一解决之道的经典提炼。
【错项排除】[A] 相信第一印象属于盲目跟随快速反应；[C] 照常人行事与抵御本能冲动无关；[D] 寻求专家建议文中未提及。'
WHERE id = '8e7daad5-e8cd-5ba2-9f7a-b20bd45cceb3';

-- 2013 Q34
UPDATE public.questions
SET
    stem = 'John Gottman says that reliable snap reactions are based on ________.',
    explanation = '【精准定位】定位至第五段首句：John Gottman, the marriage expert, explains that we quickly ''thin slice'' information reliably only after we ground such snap reactions in ''thick sliced'' long-term study.
【命题解密】戈特曼指出，只有把快速反应建立在大量长期的研究与充足信息基础之上（thick sliced long-term study），快速决断才是可靠的。C项 adequate information（充足的信息）是对 thick sliced study 的准确诠释。
【错项排除】[A] 批判性评估；[B] thin sliced study 是戈特曼批评的片面薄层切片，需要 thick sliced 补充；[D] 合理解释脱离文意。'
WHERE id = 'b68bd842-ce2f-591c-aadd-ff8b17d1e2e8';

-- 2013 Q35
UPDATE public.questions
SET
    stem = 'The author''s attitude toward reversing the high-speed trend is ________.',
    explanation = '【精准定位】定位至末段结尾：We still have the imaginative capacity to rise above temptation and reverse the high-speed trend.
【命题解密】作者在末段强调人类区别于动物的关键在于暂停本能反应的能力，并充满信心地指出我们依然具备战胜诱惑、扭转快速决策倾向的想象与控制能力。态度是乐观的（optimistic）。
【错项排除】[A] 容忍的；[C] 不确定的；[D] 怀疑的，均与作者结尾积极坚定的肯定基调不符。'
WHERE id = '9a04308a-ab4a-52ac-ba6e-2e53f3563faa';

-- 2013 Q36
UPDATE public.questions
SET
    stem = 'In the European corporate workplace, generally ________.',
    explanation = '【精准定位】定位至首段：...Europe''s top corporate-governance positions remain overwhelmingly male. Indeed, women hold only 14 per cent of positions on European corporate boards.
【命题解密】首段指出欧洲最高企业治理层依然由男性占据绝对压倒性优势，女性仅占董事会席位的14%，说明男性掌握决定权。B项 men have the final say（男性拥有最终决定权）是 overwhelmingly male 的同义转述。
【错项排除】[A] 女性占主导与事实完全颠倒；[C] 企业治理不堪重负属于对 overwhelmed 词义的曲解；[D] 高管层对家庭友好与 will never be completely family-friendly 相悖。'
WHERE id = '278b8f5c-f242-58e9-9c1e-a750a33af2b2';

-- 2013 Q37
UPDATE public.questions
SET
    stem = 'The European Union''s intended legislation is ________.',
    explanation = '【精准定位】定位至第二段：The European Union is now considering legislation to compel corporate boards... This proposed mandate was born of frustration... only 24 companies took it up.
【命题解密】第二段表明欧盟起初只是呼吁企业自愿行动，但由于应者寥寥、行动遭遇挫折失败（born of frustration），才不得不考虑立法强制推行配额。C项 a reluctant choice（无奈/勉强的选择）准确概括了这一因自愿行动受挫而被迫采取的强制之举。
【错项排除】[A] 反映性别平衡颠倒了因果，立法是为了解决缺乏平衡的问题；[B] 欧盟立法是雷丁本人在自愿行动失败后推动的，非仅仅回应其呼吁；[D] 自愿行动是之前的号召，而非当前的强制立法。'
WHERE id = '502661fd-bbb6-5cd3-8ca4-2347b517e111';

-- 2013 Q38
UPDATE public.questions
SET
    stem = 'According to Reding, quotas may help women ________.',
    explanation = '【精准定位】定位至第四段：Quotas get action: they ''open the way to equality and they break through the glass ceiling,'' according to Reding, a result seen in France and other countries with legally binding provisions on placing women in top business positions.
【命题解密】雷丁指出配额能够见效，打破玻璃天花板，帮助女性获得顶层商业管理职位（placing women in top business positions）。A项 get top business positions 正确。
【错项排除】[B] 看透玻璃天花板曲解了打破（break through）；[C] 平衡工作和家庭并非配额的直接职场功能；[D] 预测法律结果偏离文意。'
WHERE id = '6ef67af7-573e-5111-a20b-6dc919b69c0c';

-- 2013 Q39
UPDATE public.questions
SET
    stem = 'The author''s attitude toward Reding''s appeal is one of ________.',
    explanation = '【精准定位】定位至第五段：I understand Reding''s reluctance — and her frustration... when one considers the obstacles... it does look as if a fairer world must be temporarily ordered.
【命题解密】作者在第五段阐明虽然自己崇尚精英任用，但面对企业四十年来的回避现实，强制设定配额以实现更公平的世界是必要且暂时的手段。因此对雷丁推动配额的做法持赞同与认可态度（approval）。
【错项排除】[A] 怀疑；[B] 客观；[C] 漠不关心，均与文中明确的理解与支持立场不符。'
WHERE id = 'e82169ff-20b6-5218-83b6-e3fd1d249a91';

-- 2013 Q40
UPDATE public.questions
SET
    stem = 'Women entering top management become headlines due to the lack of ________.',
    explanation = '【精准定位】定位至第六段末句与第七段：...they attract massive attention precisely because they remain the exception to the rule. If appropriate public policies were in place to help all women... Sandberg would be no more newsworthy...
【命题解密】作者指出女性进入高管成为新闻轰动是因为她们仍然是特例，如果出台了合适的公共政策来帮助所有女性，高管女性就不会再成为轰动新闻。因此成为头条是因为缺乏合适的公共政策保障。C项 suitable public policies（对应 appropriate public policies）正确。
【错项排除】[A] 社会正义概念过宽；[B] 大众媒体关注是现状本身而非原因；[D] 更大的软性压力与第六段所述软性压力毫无成效相悖。'
WHERE id = '8351649d-6f3f-50c2-91ec-a6048924ad30';

-- 2013 Q41
UPDATE public.questions
SET
    stem = 'Choose the most suitable subheading from A-G for section [41]:',
    options = '[{"key": "A", "value": "A", "text": "Live like a peasant", "content": "Live like a peasant"}, {"key": "B", "value": "B", "text": "Balance your diet", "content": "Balance your diet"}, {"key": "C", "value": "C", "text": "Shopkeepers are your friends", "content": "Shopkeepers are your friends"}, {"key": "D", "value": "D", "text": "Remember to treat yourself", "content": "Remember to treat yourself"}, {"key": "E", "value": "E", "text": "Stick to what you need", "content": "Stick to what you need"}, {"key": "F", "value": "F", "text": "Planning is everything", "content": "Planning is everything"}, {"key": "G", "value": "G", "text": "Waste not, want not", "content": "Waste not, want not"}]'::jsonb,
    correct_answer = 'F',
    explanation = '【精准定位】定位至 [41] 段落首句与次句：Impulsive spending isn''t an option, so plan your week''s menu in advance, making shopping lists for your ingredients in their exact quantities. I have an Excel template for a week...
【命题解密】该段核心主旨为杜绝冲动消费，提前规划一周菜单，列出所需食材清单，并用 Excel 模板规划三餐。F项 Planning is everything（计划决定一切）完美契合段落主旨。
【错项排除】[B] Balance your diet 虽在段中出现，但只是提前计划带来的附带益处之一，并非全段主旨；其余选项均与提前做购物计划无直接关联。'
WHERE id = '80a2cd20-b914-5811-b1ab-e3fb8fdafde3';

-- 2013 Q42
UPDATE public.questions
SET
    stem = 'Choose the most suitable subheading from A-G for section [42]:',
    options = '[{"key": "A", "value": "A", "text": "Live like a peasant", "content": "Live like a peasant"}, {"key": "B", "value": "B", "text": "Balance your diet", "content": "Balance your diet"}, {"key": "C", "value": "C", "text": "Shopkeepers are your friends", "content": "Shopkeepers are your friends"}, {"key": "D", "value": "D", "text": "Remember to treat yourself", "content": "Remember to treat yourself"}, {"key": "E", "value": "E", "text": "Stick to what you need", "content": "Stick to what you need"}, {"key": "F", "value": "F", "text": "Planning is everything", "content": "Planning is everything"}, {"key": "G", "value": "G", "text": "Waste not, want not", "content": "Waste not, want not"}]'::jsonb,
    correct_answer = 'E',
    explanation = '【精准定位】定位至 [42] 段落：This is where supermarkets and their anonymity come in handy... there''s not the same embarrassment as when buying one carrot... you only need, say, 350g of shin of beef and six rashers of bacon, not whatever weight is pre-packed...
【命题解密】段落指出在超市购物利用其不具名性，可以避免只买一根胡萝卜的尴尬，坚持按自己实际所需的分量购买，不买多余的预包装食品。E项 Stick to what you need（坚持只买所需）为精准概括。
【错项排除】[C] 段落是在对比超市与小菜店，未提及与店主交朋友；[A] 像农民一样生活未在文中出现；其余选项均无法体现按需购买的核心语义。'
WHERE id = 'a6b836aa-12cb-5364-8978-90ac588f24b8';

-- 2013 Q43
UPDATE public.questions
SET
    stem = 'Choose the most suitable subheading from A-G for section [43]:',
    options = '[{"key": "A", "value": "A", "text": "Live like a peasant", "content": "Live like a peasant"}, {"key": "B", "value": "B", "text": "Balance your diet", "content": "Balance your diet"}, {"key": "C", "value": "C", "text": "Shopkeepers are your friends", "content": "Shopkeepers are your friends"}, {"key": "D", "value": "D", "text": "Remember to treat yourself", "content": "Remember to treat yourself"}, {"key": "E", "value": "E", "text": "Stick to what you need", "content": "Stick to what you need"}, {"key": "F", "value": "F", "text": "Planning is everything", "content": "Planning is everything"}, {"key": "G", "value": "G", "text": "Waste not, want not", "content": "Waste not, want not"}]'::jsonb,
    correct_answer = 'G',
    explanation = '【精准定位】定位至 [43] 段落：Planning ahead should eliminate wastage, but if you have surplus vegetables you''ll do a vegetable soup, and all fruits threatening to "go off" will be cooked or juiced.
【命题解密】段落核心围绕冷冻室储备与食材再利用展开：提前计划理应消除浪费（eliminate wastage），即便手头有富余蔬菜也用来煮蔬菜汤，快要变质的水果则拿去熬煮或榨汁。G项 Waste not, want not（不浪费则不匮乏）精准概括了杜绝浪费、物尽其用的中心思想。
【错项排除】[F] Planning is everything 虽然前半句出现 Planning ahead，但随后以 but 转折聚焦于处理剩余食材以避免浪费，并非该段重心；其余选项亦脱离食材零浪费主题。'
WHERE id = 'db1d4d8c-5eca-5d2d-88c1-e8e8cfe11078';

-- 2013 Q44
UPDATE public.questions
SET
    stem = 'Choose the most suitable subheading from A-G for section [44]:',
    options = '[{"key": "A", "value": "A", "text": "Live like a peasant", "content": "Live like a peasant"}, {"key": "B", "value": "B", "text": "Balance your diet", "content": "Balance your diet"}, {"key": "C", "value": "C", "text": "Shopkeepers are your friends", "content": "Shopkeepers are your friends"}, {"key": "D", "value": "D", "text": "Remember to treat yourself", "content": "Remember to treat yourself"}, {"key": "E", "value": "E", "text": "Stick to what you need", "content": "Stick to what you need"}, {"key": "F", "value": "F", "text": "Planning is everything", "content": "Planning is everything"}, {"key": "G", "value": "G", "text": "Waste not, want not", "content": "Waste not, want not"}]'::jsonb,
    correct_answer = 'C',
    explanation = '【精准定位】定位至 [44] 段落：Shop at butchers, delis and fish-sellers regularly, even for small things, and be super friendly. Soon you''ll feel comfortable asking if they''ve any knuckles of ham for soups... they''ll let you have for free.
【命题解密】段落建议经常去肉铺、熟食店和鱼贩那里购物，保持极为友善的态度，与店主搞好关系可以免费拿到骨头和鱼头熬汤。C项 Shopkeepers are your friends（店主是你的朋友）直接契合与店主建立友谊的主题。
【错项排除】[E] Stick to what you need 属于上一段；[A] 像农民一样生活脱离文意；其余选项无关联。'
WHERE id = '24bee573-2bec-5ac6-97aa-3e0a05e8ce28';

-- 2013 Q45
UPDATE public.questions
SET
    stem = 'Choose the most suitable subheading from A-G for section [45]:',
    options = '[{"key": "A", "value": "A", "text": "Live like a peasant", "content": "Live like a peasant"}, {"key": "B", "value": "B", "text": "Balance your diet", "content": "Balance your diet"}, {"key": "C", "value": "C", "text": "Shopkeepers are your friends", "content": "Shopkeepers are your friends"}, {"key": "D", "value": "D", "text": "Remember to treat yourself", "content": "Remember to treat yourself"}, {"key": "E", "value": "E", "text": "Stick to what you need", "content": "Stick to what you need"}, {"key": "F", "value": "F", "text": "Planning is everything", "content": "Planning is everything"}, {"key": "G", "value": "G", "text": "Waste not, want not", "content": "Waste not, want not"}]'::jsonb,
    correct_answer = 'D',
    explanation = '【精准定位】定位至 [45] 段落：You won''t be eating out a lot, but save your pennies and once every few months treat yourself to a set lunch at a good restaurant... Michelin-starred Arbutus... I know which I''d rather eat.
【命题解密】段落指出平时虽然很少下馆子，但可以把积攒的零钱存起来，每隔几个月犒劳自己去米其林餐厅吃一顿优质平价套餐。D项 Remember to treat yourself（记得犒劳自己）是原文 treat yourself 的原词对应。
【错项排除】[A] Live like a peasant 与去米其林餐厅享用大餐完全相反；其余选项均无法概括犒劳自己的主旨。'
WHERE id = '11b399ca-61c2-5f0f-8ccc-c4d51ffeff54';

COMMIT;
