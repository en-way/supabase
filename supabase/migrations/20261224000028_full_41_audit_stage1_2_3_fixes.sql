-- Full 41-exam audit fixes (Stage 1 ky2 scans + Stage 2 ky1 text-layer + Stage 3 regression)
BEGIN;

-- ky2_2010 P6
UPDATE public.passages SET content = $aud$Copying Birds May Save Aircraft Fuel

Both Boeing and Airbus have trumpeted the efficiency of their newest aircraft, the 787 and A350 respectively. Their clever designs and lightweight composites certainly make a difference. But a group of researchers at Stanford University, led by Ilan Kroo, has suggested that airlines could take a more naturalistic approach to cutting jet-fuel use and it would not require them to buy new aircraft.

The answer, says Dr Kroo, lies with birds. Since 1914, scientists have known that birds flying in formation — a V-shape — expend less energy. The air flowing over a bird's wings curls upwards behind the wingtips, a phenomenon known as upwash. Other birds flying in the upwash experience reduced drag, and spend less energy propelling themselves. Peter Lissaman, an aeronautics expert who was formerly at Caltech and the University of Southern California, has suggested that a formation of 25 birds might enjoy a range increase of 71%.

When applied to aircraft, the principles are not substantially different. Dr Kroo and his team modelled what would happen if three passenger jets departing from Los Angeles, San Francisco and Las Vegas were to assemble over Utah, assume an inverted V-formation, occasionally change places so all could have a turn in the most favourable positions, and proceed to London. They found that the aircraft consumed as much as 15% less fuel (coupled with a reduction in carbon-dioxide output). Nitrogen-oxide emissions during the cruising portions of the flight fell by around a quarter.

There are, of course, knots to be worked out. One consideration is safety, or at least the perception of it. Would passengers feel comfortable travelling in companion? Dr Kroo points out that the aircraft could be separated by several nautical miles, and would not be in the intimate groupings favoured by display teams like the Red Arrows. A passenger peering out of the window might not even see the other planes. Whether the separation distances involved would satisfy air-traffic-control regulations is another matter, although a working group at the International Civil Aviation Organisation has included the possibility of formation flying in a blueprint for new operational guidelines.

It remains to be seen how weather conditions affect the air flows that make formation flight more efficient. In zones of increased turbulence, the planes' wakes will decay more quickly and the effect will diminish. Dr Kroo says this is one of the areas his team will investigate further. It might also be hard for airlines to co-ordinate the departure times and destinations of passenger aircraft in a way that would allow them to gain from formation flight. Cargo aircraft, in contrast, might be easier to reschedule, as might routine military flights.

As it happens, America's armed forces are on the case already. Earlier this year the country's Defence Advanced Research Projects Agency announced plans to pay Boeing to investigate formation flight, though the programme has yet to begin. There are reports that some military aircraft flew in formation when they were low on fuel during the Second World War, but Dr Lissaman says they are unsubstantiated. “My father was an RAF pilot and my cousin the skipper of a Lancaster lost over Berlin,” he adds. So he should know.$aud$ WHERE id = 'fe06d440-a01e-535a-a208-7a3d9b23f27e'::uuid;
-- ky2_2012 P6
UPDATE public.passages SET content = $aud$"Universal history, the history of what man has accomplished in this world, is at bottom the History of the Great Men who have worked here," wrote the Victorian sage Thomas Carlyle. Well, not any more it is not.

Suddenly, Britain looks to have fallen out with its favourite historical form. This could be no more than a passing literary craze, but it also points to a broader truth about how we now approach the past: less concerned with learning from our forefathers and more interested in feeling their pain. Today, we want empathy, not inspiration.

From the earliest days of the Renaissance, the writing of history meant recounting the exemplary lives of great men. In 1337, Petrarch began work on his rambling writing De Viris Illustribus—On Famous Men, highlighting the virtus (or virtue) of classical heroes. Petrarch celebrated their greatness in conquering fortune and rising to the top. This was the biographical tradition which Niccolò Machiavelli turned on its head. In The Prince, he championed cunning, ruthlessness, and boldness, rather than virtue, mercy and justice, as the skills of successful leaders.

Over time, the attributes of greatness shifted. The Romantics commemorated the leading painters and authors of their day, stressing the uniqueness of the artist's personal experience rather than public glory. By contrast, the Victorian author Samuel Smiles wrote Self-Help as a catalogue of the worthy lives of engineers, industrialists and explorers. "The valuable examples which they furnish of the power of self-help, of patient purpose, resolute working, and steadfast integrity, issuing in the formation of truly noble and manly character, exhibit," wrote Smiles, "what it is in the power of each to accomplish for himself." His biographies of James Watt, Richard Arkwright and Josiah Wedgwood were held up as beacons to guide the working man through his difficult life.

This was all a bit bourgeois for Thomas Carlyle, who focused his biographies on the truly heroic lives of Martin Luther, Oliver Cromwell and Napoleon Bonaparte. These epochal figures represented lives hard to imitate, but to be acknowledged as possessing higher authority than mere mortals.

Not everyone was convinced by such bombast. "The history of all hitherto existing society is the history of class struggles," wrote Marx and Engels in The Communist Manifesto. For them, history did nothing, it possessed no immense wealth nor waged battles: "It is man, real, living man who does all that." And history should be the story of the masses and their record of struggle. As such, it needed to appreciate the economic realities, the social contexts and power relations in which each epoch stood. For: "Men make their own history, but they do not make it just as they please; they do not make it under circumstances chosen by themselves, but under circumstances directly found, given and transmitted from the past."

This was the tradition which revolutionised our appreciation of the past. In place of Thomas Carlyle, Britain nurtured Christopher Hill, EP Thompson and Eric Hobsbawm. History from below stood alongside biographies of great men. Whole new realms of understanding—from gender to race to cultural studies—were opened up as scholars unpicked the multiplicity of lost societies. And it transformed public history too: downstairs became just as fascinating as upstairs.$aud$ WHERE id = 'bd9bf6f1-7548-56a2-a34f-798ce97444a1'::uuid;
-- ky2_2013 P1
UPDATE public.passages SET content = $aud$Given the advantages of electronic money, you might think that we would move quickly to the cashless society in which all payments are made electronically. [1], a true cashless society is probably not around the corner. Indeed, predictions have been [2] for two decades but have not yet come to fruition. For example, Business Week predicted in 1975 that electronic means of payment would soon "revolutionize the very [3] of money itself," only to [4] itself several years later. Why has the movement to a cashless society been so [5] in coming?

Although electronic means of payment may be more efficient than a payments system based on paper, several factors work [6] the disappearance of the paper system. First, it is very [7] to set up the computer, card reader, and telecommunications networks necessary to make electronic money the [8] form of payment. Second, paper checks have the advantage that they [9] receipts, something that many consumers are unwilling to [10]. Third, the use of paper checks gives consumers several days of "float" — it takes several days [11] a check is cashed and funds are [12] from the issuer's account, which means that the writer of the check can earn interest on the funds in the meantime. [13] electronic payments are immediate, they eliminate the float for the consumer.

Fourth, electronic means of payment may [14] security and privacy concerns. We often hear media reports that an unauthorized hacker has been able to access a computer database and to alter information [15] there. The fact that this is not an [16] occurrence means that dishonest persons might be able to access bank accounts in electronic payments systems and [17] from someone else's accounts. The [18] of this type of fraud is no easy task, and a new field of computer science is developing to [19] security issues. A further concern is that the use of electronic means of payment leaves an electronic [20] that contains a large amount of personal data. There are concerns that government, employers, and marketers might be able to access these data, thereby violating our privacy.$aud$ WHERE id = 'b599cacf-7052-514f-8446-7e74e5f4358d'::uuid;
-- ky2_2015 P1
UPDATE public.passages SET content = $aud$In our contemporary culture, the prospect of communicating with — or even looking at — a stranger is virtually unbearable. Everyone around us seems to agree by the way they cling to their phones, even without a [1] on a subway.

It's a sad reality — our desire to avoid interacting with other human beings — because there's [2] to be gained from talking to the stranger standing by you. But you wouldn't know it, [3] into your phone. This universal protection sends the [4]: "Please don't approach me."

What is it that makes us feel we need to hide [5] our screens?

One answer is fear, according to Jon Wortmann, an executive mental coach. We fear rejection, or that our innocent social advances will be [6] as "weird." We fear we'll be [7]. We fear we'll be disruptive.

Strangers are inherently [8] to us, so we are more likely to feel [9] when communicating with them compared with our friends and acquaintances. To avoid this uneasiness, we [10] to our phones. "Phones become our security blanket," Wortmann says. "They are our happy glasses that protect us from what we perceive is going to be more [11]."

But once we rip off the band-aid, tuck our smartphones in our pockets and look up, it doesn't [12] so bad. In one 2011 experiment, behavioral scientists Nicholas Epley and Juliana Schroeder asked commuters to do the unthinkable: Start a [13]. They had Chicago train commuters talk to their fellow [14]. "When Dr. Epley and Ms. Schroeder asked other people in the same train station to [15] how they would feel after talking to a stranger, the commuters thought their [16] would be more pleasant if they sat on their own," The New York Times summarizes. Though the participants didn't expect a positive experience, after they [17] with the experiment, "not a single person reported having been embarrassed." [18], these commutes were reportedly more enjoyable compared with those without communication, which makes absolute sense, [19] human beings thrive off of social connections. It's that [20]: Talking to strangers can make you feel connected.$aud$ WHERE id = 'b6c718aa-1ace-58ff-8e8a-847e5ff6782c'::uuid;
-- ky2_2016 P4
UPDATE public.passages SET content = $aud$That everyone's too busy these days is a cliché. But one specific complaint is made especially mournfully: There's never any time to read.

What makes the problem thornier is that the usual time-management techniques don't seem sufficient. The web's full of articles offering tips on making time to read: “Give up TV” or “Carry a book with you at all times.” But in my experience, using such methods to free up the odd 30 minutes doesn't work. Sit down to read and the flywheel of work-related thoughts keeps spinning - or else you're so exhausted that a challenging book's the last thing you need. The modern mind, Tim Parks, a novelist and critic, writes, “is overwhelmingly inclined toward communication... It is not simply that one is interrupted; it is that one is actually inclined to interruption.” Deep reading requires not just time, but a special kind of time which can't be obtained merely by becoming more efficient.

In fact, "becoming more efficient" is part of the problem. Thinking of time as a resource to be maximised means you approach it instrumentally, judging any given moment as well spent only in so far as it advances progress toward some goal. Immersive reading, by contrast, depends on being willing to risk inefficiency, goallessness, even time-wasting. Try to slot it in as a to-do list item and you'll manage only goal-focused reading - useful, sometimes, but not the most fulfilling kind. “The future comes at us like empty bottles along an unstoppable and nearly infinite conveyor belt,” writes Gary Eberle in his book Sacred Time, “and we feel a pressure to fill these different-sized bottles (days, hours, minutes) as they pass, for if they get by without being filled, we will have wasted them.” No mind-set could be worse for losing yourself in a book.

So what does work? Perhaps surprisingly, scheduling regular times for reading. You'd think this might fuel the efficiency mind-set, but in fact, Eberle notes, such ritualistic behaviour helps us “step outside time's flow” into “soul time.” You could limit distractions by reading only physical books, or on single-purpose e-readers. “Carry a book with you at all times” can actually work, too - providing you dip in often enough, so that reading becomes the default state from which you temporarily surface to take care of business, before dropping back down. On a really good day, it no longer feels as if you're “making time to read,” but just reading, and making time for everything else.$aud$ WHERE id = 'eb685298-efa5-52b9-ae98-d84c4c04f5e3'::uuid;
-- ky2_2017 P6
UPDATE public.passages SET content = $aud$The decline in American manufacturing is a common refrain, particularly from Donald Trump. "We don't make anything anymore," he told Fox News, while defending his own made-in-Mexico clothing line.

Without question, manufacturing has taken a significant hit during recent decades, and further trade deals raise questions about whether new shocks could hit manufacturing.

But there is also a different way to look at the data.

Across the country, factory owners are now grappling with a new challenge: Instead of having too many workers, they may end up with too few. Despite trade competition and outsourcing, American manufacturing still needs to replace tens of thousands of retiring boomers every year. Millennials may not be that interested in taking their place. Other industries are recruiting them with similar or better pay.

For factory owners, it all adds up to stiff competition for workers — and upward pressure on wages. "They're harder to find and they have job offers," says Jay Dunwell, president of Wolverine Coil Spring, a family-owned firm, "They may be coming [into the workforce], but they've been plucked by other industries that are also doing as well as manufacturing." Mr. Dunwell has begun bringing high school juniors to the factory so they can get exposed to its culture.

At RoMan Manufacturing, a maker of electrical transformers and welding equipment that his father cofounded in 1980, Robert Roth keeps a close eye on the age of his nearly 200 workers. Five are retiring this year. Mr. Roth has three community-college students enrolled in a work-placement program, with a starting wage of $13 an hour that rises to $17 after two years.

At a worktable inside the transformer plant, young Jason Stenquist looks flustered by the copper coils he's trying to assemble and the arrival of two visitors. It's his first week on the job. Asked about his choice of career, he says at high school he considered medical school before switching to electrical engineering. "I love working with tools. I love creating," he says.

But to win over these young workers, manufacturers have to clear another major hurdle: parents, who lived through the worst US economic downturn since the Great Depression, telling them to avoid the factory. Millennials "remember their father and mother both were laid off. They blame it on the manufacturing recession," says Birgit Klohs, chief executive of The Right Place, a business development agency for western Michigan.

These concerns aren't misplaced: Employment in manufacturing has fallen from 17 million in 1970 to 12 million in 2015. When the recovery began, worker shortages first appeared in the high-skilled trades. Now shortages are appearing at the mid-skill levels.

"The gap is between the jobs that take no skills and those that require a lot of skill," says Rob Spohr, a business professor at Montcalm Community College. "There're enough people to fill the jobs at McDonalds and other places where you don't need to have much skill. It's that gap in between, and that's where the problem is."

Julie Parks of Grand Rapids Community College points to another key to luring Millennials into manufacturing: a work/life balance. While their parents were content to work long hours, young people value flexibility. "Overtime is not attractive to this generation. They really want to live their lives," she says.$aud$ WHERE id = 'ff3e00e5-4c95-5977-85b6-b0f6979d6428'::uuid;
-- ky2_2019 P4
UPDATE public.passages SET content = $aud$American farmers have been complaining of labor shortages for several years. The complaints are unlikely to stop without an overhaul of immigration rules for farm workers.

Congress has obstructed efforts to create a more straightforward visa for agricultural workers that would let foreign workers stay longer in the U.S. and change jobs within the industry. If this doesn't change, American businesses, communities, and consumers will be the losers.

Perhaps half of U.S. farm laborers are undocumented immigrants. As fewer such workers enter the country, the characteristics of the agricultural workforce are changing. Today's farm laborers, while still predominantly born in Mexico, are more likely to be settled rather than migrating and more likely to be married than single. They're also aging. At the start of this century, about one-third of crop workers were over the age of 35. Now more than half are. And picking crops is hard on older bodies. One oft-debated cure for this labor shortage remains as implausible as it's been all along: Native U.S. workers won't be returning to the farm.

Mechanization isn't the answer, either — not yet, at least. Production of corn, cotton, rice, soybeans, and wheat has been largely mechanized, but many high-value, labor-intensive crops, such as strawberries, need labor. Even dairy farms, where robots do a small share of milking, have a long way to go before they're automated.

As a result, farms have grown increasingly reliant on temporary guest workers using the H-2A visa to fill the gaps in the workforce. Starting around 2012, requests for the visas rose sharply; from 2011 to 2016 the number of visas issued more than doubled.

The H-2A visa has no numerical cap, unlike the H-2B visa for nonagricultural work, which is limited to 66,000 a year. Even so, employers complain they aren't given all the workers they need. The process is cumbersome, expensive, and unreliable. One survey found that bureaucratic delays led the average H-2A worker to arrive on the job 22 days late. The shortage is compounded by federal immigration raids, which remove some workers and drive others underground.

In a 2012 survey, 71 percent of tree-fruit growers and almost 80 percent of raisin and berry growers said they were short of labor. Some western farmers have responded by moving operations to Mexico. From 1998 to 2000, 14.5 percent of the fruit Americans consumed was imported. Little more than a decade later, the share of imports was 25.8 percent.

In effect, the U.S. can import food or it can import the workers who pick it.$aud$ WHERE id = '9e8f6aca-24cb-50be-8c96-bd05e46d2966'::uuid;
-- ky2_2019 P5
UPDATE public.passages SET content = $aud$Arnold Schwarzenegger, Dia Mirza and Adrian Grenier have a message for you: It's easy to beat plastic. They're part of a bunch of celebrities starring in a new video for World Environment Day — encouraging you, the consumer, to swap out your single-use plastic staples to combat the plastics crisis.

The key messages that have been put together for World Environment Day do include a call for governments to enact legislation to curb single-use plastics. But the overarching message is directed at individuals.

My concern with leaving it up to the individual, however, is our limited sense of what needs to be achieved. On their own, taking our own bags to the grocery store or quitting plastic straws, for example, will accomplish little and require very little of us. They could even be detrimental, satisfying a need to have "done our bit" without ever progressing onto bigger, bolder, more effective actions — a kind of "moral licensing" that eases our concerns and stops us doing more and asking more of those in charge.

While the conversation around our environment and our responsibility toward it remains centered on shopping bags and straws, we're ignoring the balance of power that implies that as "consumers" we must shop sustainably, rather than as "citizens" hold our governments and industries to account to push for real systemic change.

It's important to acknowledge that the environment isn't everyone's priority — or even most people's. We shouldn't expect it to be. In her latest book, Why Good People Do Bad Environmental Things, Wellesley College professor Elizabeth R. DeSombre argues that the best way to collectively change the behavior of large numbers of people is for the change to be structural.

This might mean implementing policy such as a plastic tax that adds a cost to environmentally problematic action, or banning single-use plastics altogether. India has just announced it will "eliminate all single-use plastic in the country by 2022." There are also incentive-based ways of making better environmental choices easier, such as ensuring recycling is at least as easy as trash disposal.

DeSombre isn't saying people should stop caring about the environment. It's just that individual actions are too slow, she says, for that to be the only, or even primary, approach to changing widespread behavior.

None of this is about writing off the individual. It's just about putting things into perspective. We don't have time to wait. We need progressive policies that shape collective action (and rein in polluting businesses), alongside engaged citizens pushing for change.$aud$ WHERE id = '9a3faac8-4546-5da0-8093-ff85a1eee5ba'::uuid;
-- ky2_2020 P2
UPDATE public.passages SET content = $aud$Rats and other animals need to be highly attuned to social signals from others so they can identify friends to cooperate with and enemies to avoid. To find out if this extends to non-living beings, Laleh Quinn at the University of California, San Diego, and her colleagues tested whether rats can detect social signals from robotic rats.

They housed eight adult rats with two types of robotic rat—one social and one asocial—for four days. The robot rats were quite minimalist, resembling a chunkier version of a computer mouse with wheels to move around and colourful markings.

During the experiment, the social robot rat followed the living rats around, played with the same toys, and opened cage doors to let trapped rats escape. Meanwhile, the asocial robot simply moved forwards and backwards and side to side.

Next, the researchers trapped the robots in cages and gave the rats the opportunity to release them by pressing a lever. Across 18 trials each, the living rats were 52 per cent more likely on average to set the social robot free than the asocial one. This suggests that the rats perceived the social robot as a genuine social being, says Quinn. The rats may have bonded more with the social robot because it displayed behaviours like communal exploring and playing. This could lead to the rats better remembering having freed it earlier, and wanting the robot to return the favour when they get trapped, she says.

"Rats have been shown to engage in multiple forms of reciprocal help and cooperation, including what is referred to as direct reciprocity where a rat will help another rat that has previously helped them," says Quinn.

The readiness of the rats to befriend the social robot was surprising given its minimal design. The robot was the same size as a regular rat but resembled a simple plastic box on wheels. "We'd assumed we'd have to give it a moving head and tail, facial features, and put a scent on it to make it smell like a real rat, but that wasn't necessary," says Janet Wiles at the University of Queensland in Australia, who helped with the research.

The finding shows how sensitive rats are to social cues, even when they come from basic robots, says Wiles. Similarly, children tend to treat robots as if they are fellow beings, even when they display only simple social signals. "We humans seem to be fascinated by robots, and it turns out other animals are too," says Wiles.$aud$ WHERE id = '33ba7d78-c44f-5fcc-b1f5-9974bea301de'::uuid;

-- ky2_2011 Q26
UPDATE public.questions SET stem = $aud$By saying "Newspapers like... their own doom" (Para. 1), the author indicates that newspapers ________.$aud$, options = $aud$[{"key": "A", "text": "neglected the sign of crisis", "value": "A", "content": "neglected the sign of crisis"}, {"key": "B", "text": "failed to get state subsidies", "value": "B", "content": "failed to get state subsidies"}, {"key": "C", "text": "were not charitable corporations", "value": "C", "content": "were not charitable corporations"}, {"key": "D", "text": "were in a desperate situation", "value": "D", "content": "were in a desperate situation"}]$aud$::jsonb, correct_answer = 'D', explanation = $aud$［精准定位］根据题干定位至第一段第四句“Newspapers like the San Francisco Chronicle were chronicling their own doom”。
［命题解密］首段开篇先点明一年前（A year ago）报业末日似乎近在咫尺（the end seemed near），经济衰退差点夺走仅存的广告与读者，随后以《旧金山纪事报》“都在记录着自己的末日/劫数”为例，形象说明一年前报业曾深陷绝境（in a desperate situation），以此反衬如今形势的逆转，故［D］正确。
［错项排除］［A］“neglected the sign of crisis”将第二段首句“现在几乎看不到危机的迹象（little sign of crisis）”篡改为“报业忽视危机迹象”；［B］“failed to get state subsidies”与［C］“were not charitable corporations”均曲解了后文联邦贸易委员会的设问“Should they become charitable corporations? Should the state subsidize them?”，把讨论中的拯救方案误作既定否定事实。$aud$ WHERE id = '8380a95f-6bf9-5898-9d07-c8aa8ce4d998'::uuid;
-- ky2_2016 Q25
UPDATE public.questions SET stem = $aud$The word "coax" (Para. 6) is closest in meaning to ________.$aud$, options = $aud$[{"key": "A", "text": "persuade", "value": "A", "content": "persuade"}, {"key": "B", "text": "frighten", "value": "B", "content": "frighten"}, {"key": "C", "text": "misguide", "value": "C", "content": "misguide"}, {"key": "D", "text": "challenge", "value": "D", "content": "challenge"}]$aud$::jsonb, correct_answer = 'A', explanation = $aud$［精准定位］根据题干指引定位至第 6 段倒数第 2 句：“how to coax the machine into producing what they want”。
［解题思路］句子主干为 how to coax the machine into doing sth.（如何……机器产生他们想要的东西）。在计算机编程语境中，程序员通过输入逻辑代码引导、驱动计算机完成指定任务。coax 本义为“耐心地哄诱、劝导、循序渐进地引导”，此处比喻耐心地调试指令驱使机器运作。选项 [A] persuade 意为“说服、劝说”，最贴近“通过指令引导/哄劝”的比喻义，故为正确答案。
［错项排除］[B] frighten 意为“吓唬、恐吓”；[C] misguide 意为“误导”；[D] challenge 意为“挑战”，均与指导机器正向输出结果的语境完全相悖。$aud$ WHERE id = '061e0664-ca87-5e9c-8ff8-e8d6225fb6b5'::uuid;
-- ky1_2018 Q32
UPDATE public.questions SET stem = $aud$The NHS trust responded to Denham's verdict with ________.$aud$, options = $aud$[{"key": "A", "text": "empty promises", "value": "A", "content": "empty promises"}, {"key": "B", "text": "tough resistance", "value": "B", "content": "tough resistance"}, {"key": "C", "text": "necessary adjustments", "value": "C", "content": "necessary adjustments"}, {"key": "D", "text": "sincere apologies", "value": "D", "content": "sincere apologies"}]$aud$::jsonb, correct_answer = 'C', explanation = $aud$［精准定位］第二段②③句指出 NHS 信托对 Denham 裁定的回应：已纠正了其错误行为；其与 DeepMind 的协议会受到仔细审查以确保所有要使用的内容都取得患者允许，所有不必要的数据则加以清除，可见［C］正确。

［命题解密］［C］意同②句 has mended its ways, 并概括了③句 Further arrangements... will be carefully scrutinised to ensure that all... all... 所体现的具体补救措施。

［错项排除］［A］受到①句 almost (apologized) 干扰，但一方面该句主语为 DeepMind 而非题干中的 NHS, 另一方面“差不多道歉了”不能简单等同于“空头承诺”。［B］将②句 mended its ways 错误理解为“拒不服从判决”。［D］源于第二段①句 apologized, 但这是 DeepMind 做法，其次“诚恳道歉”≠“采取了补救措施”。

［技巧总结］对于涉及到“事件、争议N方做法/观点”的题目，首先要明确题目考查对象，然后理清相关方各自的做法/观点，再对比选项进行排除，混淆各方的做法/观点是常见的干扰。本题中，由第二段前两句提炼出的做法分别是“DeepMind几乎已经道歉”、“NHS信托纠正了其行为方式”，故很容易先排除张冠李戴的［D］，初步推知［C］正确；进而由③句提到的具体改进做法，排除反向干扰的［A］、［B］，最终确定［C］为答案。$aud$ WHERE id = '70a49408-9013-5d1a-8828-8b59cf2792db'::uuid;
-- ky1_2020 Q29
UPDATE public.questions SET stem = $aud$It can be learned from Paragraphs 5 and 6 that open access terms ________.$aud$, options = $aud$[{"key": "A", "text": "allow publishers some room to make money", "value": "A", "content": "allow publishers some room to make money"}, {"key": "B", "text": "render publishing much easier for scientists", "value": "B", "content": "render publishing much easier for scientists"}, {"key": "C", "text": "reduce the cost of publication substantially", "value": "C", "content": "reduce the cost of publication substantially"}, {"key": "D", "text": "free universities from financial burdens", "value": "D", "content": "free universities from financial burdens"}]$aud$::jsonb, correct_answer = 'A', explanation = $aud$［精准定位］第五、六段围绕“开放出版条款”展开论述，其中第五段③句指出“选择开放获取出版”需遵循的方式之二——付费一年或更久，之后转为免费获取（paywalled for a year or more），并指出这种模式使出版机构有一些时间进行盈利（so that the publishers can make a profit）。因此［A］正确。
［命题解密］本题为事实细节题，“题干＋正确项”是对第五段③句 paywalled for a year ... general release 的同义改写。
［错项排除］［B］render publishing much easier for scientists（使论文发表对科学家来说更容易）反向曲解第六段②至④句“开放获取出版向科学文献作者收取高昂的论文准备费用且持续快速增加”，并未让科学家更容易发表。［C］reduce the cost of publication substantially 同样反向曲解第六段所述高昂且上涨的发表成本。［D］free universities from financial burdens 反向曲解第六段①句“开放获取出版对大学而言并未便宜分毫”。
［技巧总结］从选项［B］、［C］、［D］均暗示积极减负效果可知，本题还考查作者态度；而两段中 so that ... can make a profit、not ... any cheaper、rising at a rate above ... 均传达出作者不满，故只有［A］正确体现了作者态度：开放获取模式实质上还是出版商的盈利工具。$aud$ WHERE id = '1c16445d-6456-5a34-a057-cd0ad26dcb00'::uuid;
-- ky1_2020 Q37
UPDATE public.questions SET stem = $aud$It can be learned from Paragraph 2 that the digital services tax ________.$aud$, options = $aud$[{"key": "A", "text": "may trigger countermeasures against France", "value": "A", "content": "may trigger countermeasures against France"}, {"key": "B", "text": "is apt to arouse criticism at home and abroad", "value": "B", "content": "is apt to arouse criticism at home and abroad"}, {"key": "C", "text": "aims to ease international trade tensions", "value": "C", "content": "aims to ease international trade tensions"}, {"key": "D", "text": "will prompt the tech giants to quit France", "value": "D", "content": "will prompt the tech giants to quit France"}]$aud$::jsonb, correct_answer = 'A', explanation = $aud$［精准定位］第二段②句指出，美国贸易代表已展开调查，判断该税是否歧视美国公司，而这可能引发对法国的贸易制裁（could lead to trade sanctions against France）。由此可知，法国数字服务税可能招致针对法国的反制措施，［A］正确。
［命题解密］正确项［A］may trigger countermeasures against France 是对第二段②句 could lead to trade sanctions against France 的同义替换，countermeasures 对应 trade sanctions。
［干扰排除］
［B］is apt to arouse criticism at home and abroad 把已引发的争议（has already sparked significant controversy）偷换为常规倾向“易于”，且将范围由国外（美国）扩大为“国内外”。
［C］aims to ease international trade tensions（旨在缓和国际贸易紧张局势）把该税可能引发的贸易制裁后果反向曲解为缓和局势的“目的”。
［D］will prompt the tech giants to quit France（将促使科技巨头退出法国）无中生有，若歧视属实其后果是美国发起贸易制裁，而非科技巨头退出法国。
［技巧总结］推断细节题需注意情态动词的对应（could lead to 对应选项中的 may trigger）。$aud$ WHERE id = '995340e6-4989-534a-aa07-49f68089bae5'::uuid;
-- ky1_2021 Q39
UPDATE public.questions SET stem = $aud$Judge Patricia Millett argues that the appeals court's decision ________.$aud$, options = $aud$[{"key": "A", "text": "focus on trivialities", "value": "A", "content": "focus on trivialities"}, {"key": "B", "text": "conveys an ambiguous message", "value": "B", "content": "conveys an ambiguous message"}, {"key": "C", "text": "is at odds with its earlier rulings", "value": "C", "content": "is at odds with its earlier rulings"}, {"key": "D", "text": "is out of touch with reality", "value": "D", "content": "is out of touch with reality"}]$aud$::jsonb, correct_answer = 'D', explanation = $aud$［精准定位］第四段②句指出，帕特丽夏·米利特法官在协同意见书中公正地指出“这一裁决结果与现代宽带服务的现实脱节”（the result is unhinged from the realities of modern broadband service）。由此可知，［D］正确。

［命题解密］正确项［D］is out of touch with reality 是对句中 unhinged from the realities of modern broadband service 的同义改写。

［干扰排除］
［A］与［B］对法官指出裁决脱离现实的言论断章取义，歪曲为“关注琐事”或“传达模棱两可的信息”。
［C］与第四段①句上诉法院援引过往类似裁决的事实相悖，且并非法官米利特的观点。

［技巧总结］观点态度题需牢牢锁定观点原句中的核心修饰词（unhinged from reality 即脱节于现实）。$aud$ WHERE id = 'cbeceeb4-a1b7-56da-9add-faf57d067200'::uuid;
-- ky1_2025 Q35
UPDATE public.questions SET stem = $aud$Which of the following is emphasized in the text?$aud$, options = $aud$[{"key": "A", "text": "The need to coordinate anti-piracy action.", "value": "A", "content": "The need to coordinate anti-piracy action."}, {"key": "B", "text": "The criminal nature of copyright violation.", "value": "B", "content": "The criminal nature of copyright violation."}, {"key": "C", "text": "The prospect of eliminating online piracy.", "value": "C", "content": "The prospect of eliminating online piracy."}, {"key": "D", "text": "The economic harm from illegal streaming.", "value": "D", "content": "The economic harm from illegal streaming."}]$aud$::jsonb, correct_answer = 'D', explanation = $aud$［考点提炼］主旨归纳题。
［精准定位］全文反复以触目惊心的经济数据强化盗版流媒体的危害：第一段指出正规平台年亏数十亿而盗版年捞 20 亿美元；第二段指出盗版利润率接近 90%；第三段引用报告指出盗版令美国经济年损约 300 亿美元和 25 万个就业岗位、全球年损约 710 亿美元；末段预测正规美国流媒体累计损失将达 1,130 亿美元。可见文章重点强调非法流媒体造成的巨大经济损害，故［D］The economic harm from illegal streaming 正确。
［错项排除］［A］The need to coordinate anti-piracy action 仅为第四段提及的背景之一，非全文核心；［B］The criminal nature of copyright violation 仅在第四、五段部分出现，以偏概全；［C］The prospect of eliminating online piracy 与末段“no consensus among stakeholders as to when it may begin to decline”不符。$aud$ WHERE id = 'bd9ddf2a-45f1-55dc-bd2a-af1d8196c480'::uuid;

COMMIT;

-- ky2_2015 P1 [18] paragraph break
UPDATE public.passages SET content = $p15$In our contemporary culture, the prospect of communicating with — or even looking at — a stranger is virtually unbearable. Everyone around us seems to agree by the way they cling to their phones, even without a [1] on a subway.

It's a sad reality — our desire to avoid interacting with other human beings — because there's [2] to be gained from talking to the stranger standing by you. But you wouldn't know it, [3] into your phone. This universal protection sends the [4]: "Please don't approach me."

What is it that makes us feel we need to hide [5] our screens?

One answer is fear, according to Jon Wortmann, an executive mental coach. We fear rejection, or that our innocent social advances will be [6] as "weird." We fear we'll be [7]. We fear we'll be disruptive.

Strangers are inherently [8] to us, so we are more likely to feel [9] when communicating with them compared with our friends and acquaintances. To avoid this uneasiness, we [10] to our phones. "Phones become our security blanket," Wortmann says. "They are our happy glasses that protect us from what we perceive is going to be more [11]."

But once we rip off the band-aid, tuck our smartphones in our pockets and look up, it doesn't [12] so bad. In one 2011 experiment, behavioral scientists Nicholas Epley and Juliana Schroeder asked commuters to do the unthinkable: Start a [13]. They had Chicago train commuters talk to their fellow [14]. "When Dr. Epley and Ms. Schroeder asked other people in the same train station to [15] how they would feel after talking to a stranger, the commuters thought their [16] would be more pleasant if they sat on their own," The New York Times summarizes. Though the participants didn't expect a positive experience, after they [17] with the experiment, "not a single person reported having been embarrassed."

[18], these commutes were reportedly more enjoyable compared with those without communication, which makes absolute sense, [19] human beings thrive off of social connections. It's that [20]: Talking to strangers can make you feel connected.$p15$ WHERE id = 'b6c718aa-1ace-58ff-8e8a-847e5ff6782c'::uuid;

-- ky2_2018 P6 [44] remove sentence absent in both YB P54 and official exam PDF P18
UPDATE public.passages SET content = $p18$Five Ways to Make Conversation with Anyone

Conversations are links, which means when you have a conversation with a new person a link gets formed and every conversation you have after that moment will strengthen the link.

You meet new people every day: the grocery worker, the cab driver, new people at work or the security guard at the door. Simply starting a conversation with them will form a link.

Here are five simple ways that you can make the first move and start a conversation with strangers.

[41] ____________________
Suppose you are in a room with someone you don't know and something within you says "I want to talk with this person" - this is something that mostly happens with all of us. You wanted to say something, the first word, but it just won't come out - it feels like it is stuck somewhere. I know the feeling and here is my advice: just get it out.
Just think: what is the worst that could happen? They won't talk with you? Well, they are not talking with you now!
I truly believe that once you get that first word out everything else will just flow. So keep it simple: "Hi", "Hey" or "Hello" - do the best you can to gather all of the enthusiasm and energy you can, put on a big smile and just say "Hi".

[42] ____________________
It's a problem all of us face: you have limited time with the person that you want to talk with and you want to make this talk memorable.
Honestly, if we got stuck in the rut of "hi", "hello", "how are you?" and "what's going on?", you will fail to give the initial jolt to the conversation that can make it so memorable.
So don't be afraid to ask more personal questions. Trust me, you'll be surprised to see how much people are willing to share if you just ask.

[43] ____________________
When you meet a person for the first time, make an effort to find the things which you and that person have in common so that you can build the conversation from that point. When you start conversation from there and then move outwards, you'll find all of a sudden that the conversation becomes a lot easier.

[44] ____________________
Imagine you are pouring your heart out to someone and they are just busy on their phone, and if you ask for their attention you get the response "I can multitask".
So when someone tries to communicate with you, just be in that communication wholeheartedly. Make eye contact. Trust me, eye contact is where all the magic happens. When you make eye contact, you can feel the conversation.

[45] ____________________
You all came into a conversation where you first met the person, but after some time you may have met again and have forgotten their name. Isn't that awkward!
So, remember the little details of the people you met or you talked with; perhaps the places they have been to, the places they want to go, the things they like, the things they hate - whatever you talk about.
When you remember such things you can automatically become investor in their wellbeing. So they feel a responsibility to you to keep that relationship going.

That's it. Five amazing ways that you can make conversation with almost anyone. Every person is a really good book to read, or to have a conversation with!$p18$ WHERE id = '8c62ec77-2d9c-5924-bcf3-94bf65f2c1df'::uuid;

-- ky2_2016 Q33-Q35 paragraph references aligned to YB 4-paragraph Text 3
UPDATE public.questions SET explanation = $q16$［精准定位］根据题干中的 Eberle 和 scheduling regular times for reading 定位至第 4 段前两句。
［解题思路］第 4 段前两句指出：“So what does work? Perhaps surprisingly, scheduling regular times for reading. You'd think this might fuel the efficiency mind-set, but in fact, Eberle notes, such ritualistic behaviour helps us 'step outside time's flow' into 'soul time.'” 安排固定的阅读时间能够帮助人们从传送带般匆忙的时间流中脱离出来，进入宁静的“灵魂时间”，从而实现第 3 段所说的沉浸式阅读（Immersive reading）。选项 [D] achieve immersive reading（实现沉浸式阅读）是对进入不受干扰的阅读境界的高度概括，故为正确答案。
［错项排除］[A] encourage the efficiency mind-set（助长效率至上的心态），文中明确指出“You'd think this might fuel the efficiency mind-set, but in fact... helps us step outside...”，表示它打破了效率迷思；[B] develop online reading habits（培养网络阅读习惯），后文建议读实体书（physical books），而非网络阅读；[C] promote ritualistic reading（促进仪式化阅读），文中是说 ritualistic behavior 带来良好效果，手段是工具而非最终目标。$q16$ WHERE id = 'a5e2930d-fb7e-5174-80c9-aed5ea4a200e'::uuid;
UPDATE public.questions SET explanation = $q16$［精准定位］根据题干中的 "Carry a book with you at all times" can work 定位至第 4 段倒数第 2 句。
［解题思路］第 4 段指出：“'Carry a book with you at all times' can actually work, too — providing you dip in often enough, so that reading becomes the default state from which you temporarily surface to take care of business, before dropping back down.” 前提是足够频繁地翻看，从而让“阅读”成为日常默认状态，处理杂务只是暂时浮出水面，随后又回到阅读之中。也就是说阅读已成为每天最核心要务（primary business），故选 [A]。
［错项排除］[B] all the daily business has been promptly dealt with（所有日常事务已被迅速处理完），原文是暂离阅读处理事务，而非先把事务处理完再读；[C] you are able to drop back to business after reading（阅读后能回到工作事务中），把原文句序与主次彻底颠倒，原文明确说明是处理事务之后“回到阅读之中（dropping back down [to reading]）”；[D] time can be evenly split for reading and business（时间可均分），文中强调以阅读为默认常态，并非平均分配。$q16$ WHERE id = 'e32a1401-e94a-51b1-b131-eaf043a9a1d3'::uuid;
UPDATE public.questions SET explanation = $q16$［精准定位］全文主旨题，通读全文把握核心脉络。
［解题思路］文章开篇提出核心问题：人们普遍抱怨“没有时间读书（There's never any time to read）”。第 2–3 段剖析常规的时间管理方法为何无效，指出现代人的时间焦虑和效率陷阱；第 4 段则针对性地提出破局良方：“So what does work? Perhaps surprisingly, scheduling regular times for reading...”，最终达到“making time for everything else”的境界。整篇文章全方位围绕“如何才能真正挤出时间来读书”展开。选项 [B] How to Find Time to Read（如何找到时间读书）最为精准传神，故为正确答案。
［错项排除］[A] How to Enjoy Easy Reading（如何享受轻松阅读），本文重点探讨的是深度阅读的时间困境而非轻松阅读；[C] How to Set Reading Goals（如何设定阅读目标），第 3 段明确指出 goal-focused reading 容易损害沉浸体验，并非主旨；[D] How to Read Extensively（如何进行泛读），文章倡导的是 deep reading / immersive reading，而非泛读。$q16$ WHERE id = '36656550-8007-5be9-8cd5-17626e51d867'::uuid;
