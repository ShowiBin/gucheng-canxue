"""
《孤城残雪 · 崇祯十七年》 AAA Late Ming Total Conversion Compiler
Builds a zero-dependency single-file HTML game upon upstream/ppk-3a-fps.html
by applying complete narrative/copy/theme conversion and injecting modular
Ming architectural dressing, Guqin atmospheric audio, and Historical Relic UI.
"""
from pathlib import Path
import re
import shutil

ROOT = Path(__file__).resolve().parent
UPSTREAM = ROOT / "upstream" / "ppk-3a-fps.html"
MING_DIR = ROOT / "ming_conversion"
OUT_INDEX = ROOT / "index.html"
DIST_OUT = ROOT / "dist" / "gucheng-canxue-aaa.html"

# Longest-first exact UI/narrative copy replacements (never touch internal JS identifiers!)
COPY_REPLACEMENTS = [
    # Title & Boot
    ("<title>ppk3A大作 V8 · 熔金臻品</title>", "<title>孤城残雪 · 崇祯十七年宁石卫</title>"),
    ('<div class="boot-mark">ppk</div>', '<div class="boot-mark">孤城残雪</div>'),
    ('id="boot-msg">正在载入ppk港区</div>', 'id="boot-msg">正在筑造宁石卫孤城雪境</div>'),
    ("ppk启动失败：", "孤城残雪启动失败："),
    ("正在布置集装箱与中枢甲板", "正在筑造宁石卫城垣与民坊"),
    ("正在生成涂装、锈迹与雨水", "正在点染青砖、甲胄与残雪"),
    ("正在生成港区地面", "正在铺设雪夜青石板"),
    ("正在架设起重机", "正在架设箭楼与烽火台"),
    ("正在启动港区主控与港务泰坦", "正在集结宁石卫守军与敌骑"),

    # Main Title & Menu Header
    ('<span class="m-tag">B4</span><span>ppk突击小队</span><span class="m-subtitle" style="display:none"></span>', ''),
    ('<h1 class="m-word">ppk<span class="m-subtitle">3A大作</span></h1>', '<h1 class="m-word">孤城残雪<span class="m-subtitle">崇祯十七年</span></h1>'),
    ('<span class="m-tag">B4</span><span>ppk突击小队</span><span class="m-dim">ppk港区 · 05:42</span>', '<span class="m-tag">卫所</span><span>百户 · 沈孤云</span><span class="m-dim">崇祯十七年春 · 宁石卫</span>'),
    ("港区防御系统失控。切断三处中继，突破封锁，登船撤离。", "塞外孤城断粮绝援。护住义仓与百姓，点燃烽火，守住乱世最后一寸气节。"),
    ('<button class="btn primary" data-act="deploy">开始行动</button>', '<button class="btn primary" data-act="deploy">提铳守城</button>'),
    ('"开始行动 · 第四章"', '"提铳守城 · 第四章"'),
    ('"开始行动 · 第三章"', '"提铳守城 · 第三章"'),
    ('"开始行动 · 第二章"', '"提铳守城 · 第二章"'),
    ('"开始行动 · 第一章"', '"提铳守城 · 第一章"'),
    ('<button class="btn" data-act="about">项目介绍</button>', '<button class="btn" data-act="about">卫所残志</button>'),
    ('data-tab="about" aria-selected="false">项目介绍</button>', 'data-tab="about" aria-selected="false">卫所残志</button>'),
    ('if (eyebrowTag) eyebrowTag.textContent = "C4";', 'if (eyebrowTag) eyebrowTag.textContent = "牌坊";'),
    ('if (eyebrowTag) eyebrowTag.textContent = "C3";', 'if (eyebrowTag) eyebrowTag.textContent = "铸坊";'),
    ('if (eyebrowTag) eyebrowTag.textContent = "C2";', 'if (eyebrowTag) eyebrowTag.textContent = "瓮城";'),
    ('if (eyebrowTag) eyebrowTag.textContent = "B4";', 'if (eyebrowTag) eyebrowTag.textContent = "外坊";'),

    # Chapter Cards & Dynamic Menu Copy
    ("CHAPTER 01 · 潜入破袭", "第一章 · 孤烟护民"),
    ("CHAPTER 02 · 斩首决战", "第二章 · 守土寸心"),
    ("CHAPTER 03 · 断链决战", "第三章 · 孤炉百战"),
    ("第二章：远洋巨轮与泰坦决战", "第二章：残垣瓮城 · 守土寸心"),
    ("第一章：四号泊位封锁线", "第一章：风雪外坊 · 饥寒孤烟"),
    ("第一章 · 四号泊位封锁线", "第一章 · 风雪外坊 · 饥寒孤烟"),
    ("第一章：四号泊位", "第一章 · 风雪外坊"),
    ("切断堆场、仓库与码头三处上行中继，迎击巡飞蜘蛛雷与重装盾卫，登艇突围。", "夺回并点燃外城三处民坊烽火与义仓，护送周阿伯与流民退入瓮城。（近前按 V 可检视残卷 · 按 H 阅览全章剧情）"),
    ("港区防御系统全面失控。配备精工四式武器与手持战术手雷，切断三处中继，登船突围。", "崇祯十七年春，大雪封关。清剿外坊流寇，点燃三处求援烽火，护住城中百姓撤入内城。"),
    ("ppk港区 · 四号泊位 · 05:42", "宁石卫外城民坊 · 崇祯十七年 · 寅时"),
    ("ppk突击小队 · 潜入破袭，切断三处中继", "沈孤云 · 外坊救民，点燃三处孤烟"),
    ("ppk突击小队 · 单兵行动，无人支援", "宁石卫守军 · 孤悬塞外，绝无外援"),
    ("四号泊位 · 行动简报", "外城民坊 · 守城简报"),
    ("四号泊位封锁线", "风雪外坊 · 饥寒孤烟"),

    ("第二章：远洋巨轮与中枢决战", "第二章：残垣瓮城 · 守土寸心"),
    ("第二章 · 远洋巨轮与中枢决战", "第二章 · 残垣瓮城 · 守土寸心"),
    ("第二章：泰坦决战", "第二章 · 残垣瓮城"),
    ("强行登临深水联体中枢甲板，瘫痪双护盾发生器，决战巨型机甲 Boss“ppk巨像”！", "登临瓮城高台，毁去敌军两座攻城护盾架，以重火器决战「闯营先锋 · 铁面阎罗 郝黑虎」！"),
    ("强登深水联体中枢甲板，瘫痪两座护盾发生器，彻底摧毁失控主脑机甲“ppk巨像”！", "贼军猛攻瓮城！先毁两座攻城护盾架，再迎战率铁骑撞破城门的「铁面阎罗 · 郝黑虎」！"),
    ("ppk远洋号 · 深水中枢甲板 · 06:18", "宁石卫瓮城高台 · 守备陆明远阵前"),
    ("ppk远洋 · 深水中枢甲板", "宁石卫 · 瓮城北门高台"),
    ("ppk远洋号 · 06:18", "宁石卫瓮城 · 黎明前"),
    ("ppk突击小队 · 斩首行动 · 摧毁零四型港务泰坦", "沈孤云与陆明远 · 宁为枯骨，不作降奴"),
    ("深水中枢甲板 · 斩首战报", "宁石卫瓮城 · 血战简报"),
    ("远洋巨轮与中枢决战", "残垣瓮城 · 守土寸心"),

    ("第三章：船坞总装厂", "第三章：军器铸坊 · 孤炉百战"),
    ("第三章 · 船坞总装厂", "第三章 · 军器铸坊 · 孤炉百战"),
    ("潜入未完工的分段船体，切断中控塔、熔铸车间与坞门泵站三段供电，把尚未冷却的泰坦总装体按死在船台上！", "夺回神机官造铸炮坊，切断三处乱军破坏机括，迎战统领红衣重炮营的「闯营火器营总管 · 轰天雷 雷镇川」！"),
    ("主脑把巨像残骸拖回零四号船坞重新总装。切断三段供电，趁泰坦总装体尚未上线把它按死在船台上！", "贼军火器营突入神机铸炮坊，企图毁炉断我火药！斩断三处破坏机括，在熔铁炉火中击溃「轰天雷 · 雷镇川」！"),
    ("ppk零四号船坞 · 龙骨总装厂 · 07:46", "宁石卫神机铸炮坊 · 熔铁高炉"),
    ("ppk突击小队 · 断链行动 · 摧毁泰坦总装体", "沈孤云 · 护炉抢药，死战铸坊"),
    ("零四号船坞 · 断链战报", "神机铸坊 · 护炉简报"),
    ("零四号船坞 · 分段总装西线", "宁石卫 · 神机官造铸炮坊"),
    ("总装中控塔 · ASSEMBLY CONTROL", "神机局 · 官造火器署"),
    ("ppk 分段料场 · STOCK YARD", "宁石卫 · 熟铁炭料场"),
    ("船坞总装厂", "军器铸坊 · 孤炉百战"),

    ("第四章：深渊地热环站", "第四章：忠烈孤亭 · 人性悲歌"),
    ("第四章 · 深渊地热环站", "第四章 · 忠烈孤亭 · 人性悲歌"),
    ("潜入海沟底部的地热环站，切断涡轮机房、中控塔与冷却泵站三处供给锁，拾取实验型弧光投射器，猎杀盘踞熔核上空的机械海蛇“ppk渊龙”！", "死守忠烈牌坊校场，斩断三处围城火链，取回神机雷火铳，直面「宣府旧部叛将 · 破关火龙将 赵铁山」！"),
    ("主脑的核心意识逃入海沟底部的地热环站，用岩浆热能孵化终极守卫“ppk渊龙”。切断三处地热供给锁，带上实验型弧光投射器，把它猎杀在熔核上空！", "风雪最寒处，也是天亮前最后一战。斩断三处围城铁锁，取回秘藏神机雷火铳，与「破关火龙将 · 赵铁山」作个生死了断！"),
    ("ppk深渊地热环站 · 熔核环厅 · 23:17", "内城校场 · 忠烈牌坊焦土环坛"),
    ("ppk深渊地热环站 · 23:17", "宁石卫忠烈牌坊 · 寅时末"),
    ("ppk突击小队 · 熔核行动 · 猎杀渊龙", "百户沈孤云 · 掩护三十余口百姓出关"),
    ("深渊地热环站 · 熔核战报", "孤城终局 · 宁石卫残志"),
    ("渊龙已解体，主脑巢穴彻底覆灭", "赵铁山伏诛，南门百姓已随周阿伯安然出关"),
    ("深渊地热环站", "忠烈孤亭 · 人性悲歌"),

    # Radar & HUD Zone Labels
    ("雷达 · 四号泊位", "罗盘 · 外城民坊"),
    ("雷达 · 深水中枢", "罗盘 · 瓮城高台"),
    ("雷达 · 船坞总装厂", "罗盘 · 神机铸坊"),
    ("雷达 · 零四号船坞", "罗盘 · 神机铸坊"),
    ("雷达 · 地热环站", "罗盘 · 忠烈牌坊"),
    ("雷达 · 深渊环站", "罗盘 · 忠烈牌坊"),

    # Weapons & Arsenal Bar
    ("ppk九式突击步枪", "鲁密火绳鸟铳"),
    ("鲁密连珠火绳铳", "鲁密火绳鸟铳"),
    ("ppk破浪十二式·战术霰弹枪", "神机三眼霰弹铳"),
    ("ppk破浪十二式霰弹枪", "神机三眼霰弹铳"),
    ("ppk惊雷式·电磁轨道狙击枪", "红夷抬枪·破甲重铳"),
    ("ppk惊雷式电磁轨道狙击枪", "红夷抬枪·破甲重铳"),
    ("ppk蜂群式·冲锋手枪", "诸葛连弩·迅羽机括"),
    ("ppk蜂群式冲锋手枪", "诸葛连弩·迅羽机括"),
    ("ppk九七式·破片高爆手雷", "震天雷·陶壳破片弹"),
    ("ppk惊蛰式·EMP脉冲手雷", "万人敌·猛火震荡弹"),
    ("实验型弧光投射器（未解锁）", "神机雷火铳（第四章秘藏）"),
    ("实验型弧光投射器", "神机雷火铳"),
    ("弧光投射器尚未解锁 · 第四章西侧潜水钟dock试验台拾取", "神机雷火铳尚未取得 · 第四章西侧军械台拾取"),
    ("弧光投射器已紧急解锁 · 按 [7] 切换！", "神机雷火铳已启封 · 按 [7] 切换！"),
    ("弧光投射器已上线。电弧会在敌群间跳跃，对护盾与蜘蛛雷有奇效——留着对付渊龙的蜂巢护盾！", "陆明远残音：神机雷火铳已取！火雷连跳破盾极厉，留着对付赵铁山的焚城火龙阵！"),
    ("九式步枪", "鲁密鸟铳"),
    ("破浪霰弹", "三眼重铳"),
    ("惊雷电磁狙", "红夷抬枪"),
    ("蜂群冲锋枪", "诸葛连弩"),
    ("破片手雷", "震天雷"),
    ("EMP手雷", "万人敌"),
    ("弧光电弧", "雷火秘铳"),

    # 4 GLSL Weapon Skins
    ("出厂原色", "军造玄铁"),
    ("未涂装原厂磷化表面，磨损见底。", "宁石卫武库制式，冷铁乌木，朴拙耐战。"),
    ("火麒麟 · 鎏金鳞", "御林赤麟 · 飞鱼鎏金"),
    ("深红珐琅底 + 鎏金六棱鳞甲 + 龙脊熔金脉，鳞缝随呼吸明灭。", "天启年间京营赐造，朱漆底叠加鎏金鱼鳞甲纹，寒夜犹存昔日威仪。"),
    ("苍雷 · 电弧纹", "宣大寒霜 · 孤关残雪"),
    ("钛白阳极底 + 电弧蓝电路纹，导轨沟槽持续爬电。", "塞外风雪凝霜之器，素白甲纹间透出冷冽寒芒。"),
    ("熔核 · 地热裂", "烽火烬铁 · 孤城余温"),
    ("黑曜岩冷却壳 + 地热熔缝，裂纹深处透出熔光。", "焦土余烬铸成之器，裂纹深处犹燃未熄炭火，象征守城残兵不灭血性。"),

    # Enemies, Cavalry & Late Ming Historical Bosses
    ("ppk巨像 · 零四型重装港务泰坦", "闯营先锋 · 铁面阎罗 郝黑虎"),
    ("ppk巨像", "铁面阎罗 · 郝黑虎"),
    ("ppk泰坦 · 零四型总装体", "闯营火器营总管 · 轰天雷 雷镇川"),
    ("泰坦总装体", "轰天雷 · 雷镇川"),
    ("ppk渊龙 · 地热环守卫者", "宣府旧部叛将 · 破关火龙将 赵铁山"),
    ("ppk渊龙", "破关火龙将 · 赵铁山"),
    ("机械飞鸥", "游骑长枪突骑"),
    ("机械猎犬", "流寇弯刀轻骑"),
    ("巡飞蜘蛛雷", "连环火药滚雷"),
    ("鹰眼浮游炮", "高台神机弩哨"),
    ("重装能量盾卫", "重甲藤牌盾卫"),
    ("机械守卫", "叛军火铳悍卒"),
    ("渊龙", "火龙将赵铁山"),
    ("[Q/G] 切换雷种 · 滚轮切回枪械", "[T/G] 切换雷种 · [Q] 拔绣春长刀"),

    # Boss UI, Phases, Parts & Tactical Alerts (eliminate all sci-fi Boss terminology)
    ("左肩导弹巢", "左肩火矢筒"),
    ("右肩导弹巢", "右肩火矢筒"),
    ("导弹巢已被摧毁！", "火矢筒已被炸碎！"),
    ("⚡ 咽喉聚变核心暴露 · 集火弱点！", "⚡ 火龙阵眼大开 · 集火破阵！"),
    ("提示：EMP手雷可破盾并瘫痪核心", "要诀：万人敌震荡弹可破重铠，集中打他护心铜镜！"),
    ("阶段 I · 装甲封锁", "阵势一 · 玄铁重铠封城"),
    ("阶段 I · 重装火力封锁", "阵势一 · 玄铁重铠封城"),
    ("阶段 II · 超载护盾", "阵势二 · 铁骑护心硬铠"),
    ("阶段 II · 热熔横扫形态", "阵势二 · 猛火油柜横扫"),
    ("阶段 III · 聚变临界狂暴", "阵势三 · 血战困兽死斗"),
    ("泰坦超载护盾已击碎 · 散热核心暴露！", "郝黑虎铁铠已碎 · 护心铜镜大开！"),
    ("警告 · 泰坦进入第二阶段【超载狂暴】！", "军情危急 · 铁面阎罗「郝黑虎」催动猛火狂攻！"),
    ("指挥中心：泰坦激活了超载护盾与热熔激光！用EMP手雷或电磁轨道枪破盾！",
     "陆明远：郝黑虎举起玄铁护心铠与猛火油柜！快掷万人敌震荡弹或用红夷抬枪破他硬铠！"),
    ("聚变临界 · 泰坦胸腔散热核心永久暴露！", "铁铠尽裂 · 郝黑虎护心要害尽露！"),
    ("泰坦陷入硬直！", "火矢筒碎裂，重铠剧震！"),
    ("泰坦震地重踏 · 立即跃起躲避冲击波！", "铁骑踏阵震地 · 速跃起避开冲击！"),
    ("泰坦激光过热 · 瞄准胸口金色聚变核心全力输出！", "猛火筒哑火过热 · 瞄准胸前护心铜镜全力齐射！"),
    ("高危警报 · 泰坦总装体在出坞闸门完成激活！", "军情危急 · 轰天雷「雷镇川」催动铁甲炮车杀出铸坊闸门！"),
    ("阶段 I · 环游巡弋猎杀", "阵势一 · 火龙盘旋锁关"),
    ("阶段 II · 蜂巢护盾", "阵势二 · 连环火障护阵"),
    ("阶段 II · 地热激光形态", "阵势二 · 焚城猛火吐焰"),
    ("阶段 III · 熔核临界狂暴", "阵势三 · 玉石俱焚死局"),
    ("渊龙蜂巢护盾已击碎 · 咽喉核心暴露！", "火龙阵火障已破 · 中军阵眼大开！"),
    ("警告 · 渊龙进入第二阶段【地热激光形态】！", "军情危急 · 赵铁山引动火龙阵【焚城吐焰】！"),
    ("熔核临界 · 渊龙咽喉核心永久暴露！", "决死时刻 · 赵铁山火龙阵眼尽露！"),
    ("渊龙正在聚焦地热激光 · 远离头部扫掠面！", "火龙吐焰将至 · 速避龙头扫掠范围！"),
    ("双排气节点摧毁 · 渊龙核心强制暴露！", "两翼火眼俱毁 · 赵铁山中军阵眼大开！"),
    ("渊龙脊椎逐节殉爆 · 熔核环厅已肃清！", "火龙阵逐节溃散 · 忠烈牌坊血路已开！"),
    ("渊龙仍在封锁熔核环厅，必须先将其摧毁！", "赵铁山火龙阵仍在封锁校场，须先破阵方能护民出关！"),

    # Radio & Objectives & Narrative Dialogue (Emotional Late Ming Arc)
    ("ppk队员，这里是指挥中心。港区主控已封锁泊位。切断堆场、仓库、码头的三处中继。",
     "陆明远：孤云！流寇已破外坊栅栏，百姓还在义仓与周铁匠铺！快去点燃三处民坊烽火，掩护乡亲退入内城！"),
    ("你已被发现！空中有机械飞鸥，地面有机械猎犬。消灭它们。",
     "沈孤云：铁骑压境！漫山马蹄杀来了——左有长枪突骑包抄，前有弯刀轻骑成群冲阵！"),
    ("第一处中继已断开。敌方已察觉，机械守卫正在赶来。",
     "周阿伯：第一处烽火点着了！义仓米缸还保得住，沈爷小心，叛军火铳队摸过来了！"),
    ("第二处中继已断开。敌方正全力围攻，小心应对。",
     "陆明远：第二处孤烟已起！小满和乡亲们正往地道赶，再撑片刻！"),
    ("三处中继全部断开！撤离艇在码头南端的舷梯旁，快撤！",
     "陆明远：外坊三烽既明，百姓已入地道！快向南门栈道退入瓮城！"),
    ("伤势严重！找掩体躲避，稍作恢复。",
     "沈孤云：甲胄渗血……先退回砖垛后缓一口气，不能倒在这里。"),
    ("ppk队员已登船，港区封锁解除。干得漂亮！",
     "陆明远：外坊百姓已安然入城，外城未辱大明旗号——随我死守瓮城！"),

    ("ppk队员，你已登临深水中枢甲板。瘫痪货舱与舰桥的两座护盾发生器，引出并摧毁主脑泰坦！",
     "陆明远：宁石卫绝粮十四月，朝廷已无救兵！今夜你我以身殉砖——先毁两座攻城护盾架，再迎战破城狂将郝黑虎！"),
    ("指挥中心：两座护盾发生器已瘫痪，但主脑启动了终极防卫机甲“ppk巨像”！前往东侧停机坪摧毁它！",
     "陆明远：护盾架已碎！闯营先锋「铁面阎罗 · 郝黑虎」率黑甲铁骑撞开瓮城东门了！用万人敌破他硬铠，集火他护心铜镜！"),
    ("指挥中心：干得漂亮！ppk巨像已被彻底摧毁！立即前往南侧撤离艇登船！",
     "陆明远：铁面阎罗郝黑虎落马伏诛！可铸炮坊方向火光冲天——孤云，快去护住火药库，我在此替你垫后！"),
    ("决战：摧毁“ppk巨像”港务泰坦", "决战：斩杀「铁面阎罗 · 郝黑虎」"),
    ("前往ppk撤离艇", "前往瓮城退守口"),

    ("ppk队员，中枢甲板的情报确认了最坏的推断：主脑把巨像的残骸拖回零四号船坞，正在重新总装。切断中控塔、熔铸车间与坞门泵站三段供电，趁它尚未完全上线，把它按死在船台上！",
     "周阿伯：沈爷！陆守备还在瓮城死战，可闯营火器营总管「轰天雷 · 雷镇川」带着炮匠抢进了神机铸炮坊！快斩断三处破坏机括，护住最后几炉铅子与火药！"),
    ("指挥中心：中控塔上行链路已断，主脑暂时收不到船台数据了。熔铸车间的配电中继还在给总装线供电，下一个目标！",
     "周阿伯：官署那处机括断了！熔铁高炉旁还有一处，当心天车铁钩与炉火！"),
    ("指挥中心：熔铸车间断电，总装线的吊装与焊装全停了。最后是坞门液压泵站——断了它，闸门就锁死，它出不去了！",
     "沈孤云：熔炉火势未熄，还剩闸门最后一处机括！斩断它，绝不叫雷镇川夺走最后三箱铅子！"),
    ("指挥中心：三段供电全部切断。船台正在断电下沉……等等，总装体在自行启动应急电源！",
     "雷镇川（狂笑）：沈孤云！凭你区区十数残卒，也想护住这破炉子？且尝尝老夫亲造的重甲火炮车！"),
    ("指挥中心：它起来了！总装体没有完全冷却，胸腔散热核心长时间外露——集火打散热口，EMP 手雷可以直接压住它！",
     "沈孤云：好狂妄的「轰天雷 · 雷镇川」！——他那重甲炮车炉门未闭，先掷万人敌震碎他护甲，再集火轰他胸前熔炉！"),
    ("指挥中心：它起来了！集火胸腔散热核心！", "沈孤云：雷镇川催动铁甲炮车杀过来了！集中火力轰他胸前熔炉阵眼！"),

    ("ppk队员，主脑的核心意识逃进了海沟底部的深渊地热环站，正在用岩浆热能孵化终极守卫。切断涡轮机房、中控塔与冷却泵站三处地热供给锁！另外——西侧dock的试验台上有一把实验型弧光投射器，顺路带上它。",
     "周阿伯：沈爷，天快亮了，三十几个妇孺老少已候在南门地道口！斩断校场三处围城火链，西侧军械台还留着先年镇边秘藏的神机雷火铳——请务必保重！"),
    ("指挥中心：涡轮机房供给锁已断，环站输出功率掉了一半。中控塔二层还有一处——从西侧检修口上去！",
     "沈孤云：第一道围城锁链已断！这风雪太冷，可地道里的人还在等天亮。"),
    ("指挥中心：中控塔离线，渊龙的孵化舱开始失温。最后是冷却泵站——断了它，熔核就彻底失控了！",
     "赵铁山：沈孤云，宣府三百弟兄冻死雪夜时，朝廷可曾正眼看我们一眼？降了吧，我保你和这城中百姓活命！"),
    ("指挥中心：三处供给锁全部切断！熔核压力正在飙升……等等，环厅上空有巨大的东西在动——它提前苏醒了！",
     "沈孤云：降字一出口，今日忠烈牌坊下所有白骨便成了笑话！——三十余口百姓出关前，此地一步不退！"),
    ("指挥中心：那就是渊龙！它在熔核上空盘旋——躲开熔岩弹与俯冲，打掉两侧排气节点，EMP和弧光电弧都能破它的盾！",
     "赵铁山：既如此，便以昔年神机营《破关火龙阵》送你最后一程！——看谁的铁骨先碎在这场残雪里！"),
    ("指挥中心：渊龙展开了蜂巢护盾！用EMP手雷或弧光电弧破盾，摧毁两侧排气节点也能逼它露出核心！",
     "沈孤云：他引动了破关火龙阵火障！用万人敌震荡弹或神机雷火铳破阵，击毁两侧火眼节点！"),
    ("指挥中心：渊龙彻底解体了！返回西侧潜水钟dock登钟撤离，主脑的最后一个巢穴完了！",
     "赵铁山（气绝前）：咳……怀里这枚旧日把总腰牌……还有半袋炒面……终究是我走错了路……带百姓……走吧……"),
    ("返回西侧潜水钟dock登钟撤离", "退回西侧南门地道闸口护送百姓出关"),
    ("深潜钟", "地道闸口"),

    # Misc UI & Controls
    ("切断三处上行中继", "点燃三处民坊烽火"),
    ("切断最后一处中继", "点燃最后一处烽火"),
    ("切断剩余 ${P} 处中继", "点燃剩余 ${P} 处烽火"),
    ("瘫痪两座中枢护盾发生器", "摧毁两座攻城护盾架"),
    ("瘫痪最后一座护盾发生器", "摧毁最后一座护盾架"),
    ("切断总装线三段供电", "斩断铸坊三处破坏机括"),
    ("切断最后一段供电（坞门泵站）", "斩断最后机括（闸门）"),
    ("切断最后一段供电", "斩断最后一处机括"),
    ("切断剩余 ${P} 段供电", "斩断剩余 ${P} 处机括"),
    ("切断环站三处地热供给锁", "斩断校场三处围城火链"),
    ("切断最后一处供给锁（冷却泵站）", "斩断最后一处火链（南坛）"),
    ("切断剩余 {P} 处供给锁", "斩断剩余 {P} 处火链"),
    ("切断中继", "点烽/断链"),
    ("已切断中继", "已完成要务"),
    ("已获取ppk战术补给：生命 +42 · 全武器弹药 · 手雷 +1", "已启封宁石卫军械箱：气血 +42 · 铅子箭矢补充 · 火雷 +1"),
    ("突击队员倒下", "百户沈孤云力竭殉城"),
    ("信号中断", "身殉孤城"),
    ("已进入接敌区 · 战术护盾 5 秒", "步入阵前 · 入阵护体 5 秒"),
    ("护盾即将解除", "入阵护体即将消散"),
    ("护盾解除 · 自由开火", "护体已散 · 死战不退"),
    ("继续突击 · ", "转战下章 · "),
    ("指挥中心", "军中传令"),

    ("ppk突击小队 · 单兵突袭，火力全开", "沈孤云 · 外坊救民，死守不退"),
    ("ppk突击小队 · 斩首行动 · 决战零四型港务泰坦", "沈孤云与陆明远 · 死守瓮城，斩杀铁骑"),
    ("ppk港区 · 05:42", "宁石卫 · 崇祯十七年春"),
    ("ppk港区已解除封锁", "外城百姓已安然入城"),
    ("ppk港区封锁已突破", "外城民坊之围已解"),
    ("ppk撤离艇", "瓮城退守门"),
    ("CHAPTER 04 · 熔核猎杀", "第四章 · 忠烈孤亭"),
    ("Berth 04 Blockade", "Ch.01 外城民坊"),
    ("Sever 3 uplink relays, then extract", "点燃三处民坊烽火，掩护百姓退入瓮城"),
    ("Deep-Sea Nexus", "Ch.02 残垣瓮城"),
    ("Disable 2 shield generators", "摧毁两座攻城护盾架"),
    ("ppk Colossus", "铁面阎罗 · 郝黑虎"),
    ("Dockyard Assembly", "Ch.03 神机铸坊"),
    ("Cut 3 power feeds", "斩断三处破坏机括"),
    ("Titan Assembly", "轰天雷 · 雷镇川"),
    ("Abyssal Geothermal Ring", "Ch.04 忠烈牌坊"),
    ("Cut 3 geothermal feeds", "斩断三处围城火链"),
    ("ppk Abyss Wyrm", "破关火龙将 · 赵铁山"),
    ("ppk港区  B4-0271", "宁石卫外坊 · 崇祯十七年"),
    ("ppk04号", "宁石东箭楼"),
    ("API 5L X52  273.1 x 12.5  HEAT 40719", "宁石卫官造 · 熟铁炮料"),
    ("UN 1202", "火药禁火"),
    ("EUR", "官造"),
    ("最大总重 30480 千克", "义仓存粮 · 民命所系"),
    ("最大载重2500千克", "官造军械 · 严禁私动"),
    ("储液箱 1000 升", "救火石缸 · 清水"),
    ("柴油", "火油"),
    ("液化气", "硝磺"),
    ("此面向坞内 · 分段 04-B", "神机铸坊 · 甲字炉台"),
    ("四号登船点", "南门地道口"),
    ("中控 · 一号上行中继", "一烽 · 义仓烽火台"),
    ("中控塔检修口 · 步行入口", "东城敌楼 · 石阶入口"),
    ("环厅东门 · 中控塔", "校场东门 · 敌楼"),
    ("一号供给锁 · 涡轮机房", "一链 · 鼓风铸厅"),
    ("二号供给锁 · 中控塔二层", "二链 · 东敌楼二层"),
    ("三号供给锁 · 冷却泵站", "三链 · 引水石渠"),
    ("岩浆竖井 · 严禁翻越", "焦土火坑 · 慎勿坠落"),
    ("涡轮 0", "风轮 0"),
    ("泵组 0", "水渠 0"),
    ("熔铸 0", "铁炉 0"),
    ("ppk港区", "宁石卫"),
    ("四号泊位", "宁石外坊"),

    # Ch4 & Misc Labels / Slot 7 Secret Weapon
    ("const SPAWN_GRACE_SEC = 5.5;", "const SPAWN_GRACE_SEC = (new URLSearchParams(location.search).has(\"demo\") ? 0.6 : 5.5);"),
    ("s.beaconMat.color.setRGB(0.25 * pulse, 3.4 * pulse, 1.5 * pulse);", "s.beaconMat.color.setRGB(0.95 * pulse, 0.52 * pulse, 0.14 * pulse);"),
    ("s.beaconMat.color.setRGB(0.6, 0.6, 0.7);", "s.beaconMat.color.setRGB(0.45, 0.38, 0.30);"),
    ("pickupBeaconMat.color.setRGB(0.3 * pulse, 3.2 * pulse, 4.6 * pulse);", "pickupBeaconMat.color.setRGB(1.1 * pulse, 0.58 * pulse, 0.16 * pulse);"),
    ("const coil = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.02, 8, 16), matArc);", "const coil = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.008, 8, 12), t.M(\"brass\"));"),
    ("已装备实验武器【ppk弧光·链式电弧投射器】· 按 [7] 切换！", "已取得秘藏兵器【神机雷火铳·天雷秘器】· 按 [7] 切换！"),
    ("ppk弧光·链式电弧投射器", "神机雷火铳·天雷秘器"),
    ("弧光试验台 · 实验武器", "神机秘藏台 · 镇边火器"),
    ("冷却泵站 · COOLANT PUMPS", "引水石渠 · 冰水沟"),
    ("涡轮机房 · TURBINE HALL", "火炉铸厅 · 鼓风坊"),
    ("舰桥主控中枢 · BRIDGE CORE", "瓮城中枢台 · 将台"),
    ("ppk 龙骨总装 · KEEL-04 · ", "宁石神机坊 · 甲字号 · "),
    ("出坞闸门 · GATE 04", "瓮城铁闸 · 东关门"),
    ("thAlt.textContent = `[5]破片(${fc}) · [6]EMP(${ec})`;", "thAlt.textContent = `[5]震天雷(${fc}) · [6]万人敌(${ec})`;"),
    ("thName.textContent = \"切手雷上手再投掷\";", "thName.textContent = \"滚轮择弹 · 投掷火雷\";"),
    ("互换破片 / EMP雷", "互换震天雷 / 万人敌"),
    ("破片手雷 / EMP手雷", "震天雷 / 万人敌"),
    ("EMP脉冲雷", "万人敌震荡雷"),
    ("EMP手雷", "万人敌火雷"),
    ("EMP雷", "万人敌"),
    ("深渊地热环站 · ABYSSAL RING STATION", "宁石卫内城 · 忠烈千秋坛"),
    ("潜水钟DOCK · DIVE BELL DOCK", "南门地道闸口 · 百姓出关道"),
    ("潜水钟dock · DIVE BELL DOCK", "南门地道闸口 · 百姓出关道"),
    ("ppk 忠烈孤亭 · 人性悲歌 · 熔核环厅", "宁石卫内城 · 忠烈牌坊校场"),
    ("ppk 地道闸口 · 撤离载具", "南门地道 · 避难百姓出口"),
    ("ppk 深潜钟 · 撤离载具", "南门地道 · 避难百姓出口"),
    ("new THREE.Color(0.25, 3.4, 1.4)", "new THREE.Color(1.1, 0.62, 0.18)"),
    ("new THREE.Color(0.3, 3.2, 4.6)", "new THREE.Color(1.4, 0.72, 0.22)"),
    ("new THREE.Color(0.35, 2.2 + charge * 1.8, 4.2 + charge * 2.2)", "new THREE.Color(3.2 + charge * 1.2, 1.25 + charge * 0.6, 0.22)"),
    ("0x2ee88a", "0xc88a32"),
    ("0x49d8ff", "0xd8882e"),
    ("0x45d8ff", "0xff9028"),
    ("0x35ffc8", "0xd97626"),
    ("color: 0x0d3547", "color: 0x2b2218"),
    ("熔核环厅 · GEOTHERMAL CORE", "忠烈校场 · 焦土环坛"),
    ("熔核环厅 · CORE ARENA", "忠烈牌坊 · 死战之地"),
    ("四号泊位维修车间", "周铁匠官造修械坊"),
    ("一号通道", "义仓南巷"),
    ("二号通道", "西街民坊"),
    ("三号通道", "鼓楼北道"),
    ("ppk弧光", "神机雷火铳"),
    ("弧光", "雷火"),

    # Credits / About Modal (Keep open-source attribution honest & clear!)
    ("<b>Base project · 基底来源</b> — Built upon the <b>Claude official demo</b>.<br><span class=\"ab-zh\">本项目原版基底源自 Claude 官方示例。</span>",
     "<b>Theme · 叙事重构</b> — 《孤城残雪 · 崇祯十七年》（明末乱世苍生、气节坚守与人性悲歌）。<br><span class=\"ab-zh\">基于开源项目 keaideppk/ppk-3a-fps 进行明末题材深度二次开发，仅供个人学习测试。</span>"),
    ("<b>Secondary development · 二次开发</b> — Extended with the <b>Carbon model</b>.<br><span class=\"ab-zh\">在此之上使用 Carbon 模型进行了深度二次开发（二开）。</span>",
     "<b>Architecture · 架构说明</b> — 保留原项目 WebGL2 光影后期管线、蒙皮敌军与物理框架，新增明代飞檐牌坊建筑、红夷重炮、古琴配乐与十卷历史残卷。<br><span class=\"ab-zh\">结合程序化 3D 建模技能规范进行场景与视觉改造。</span>"),
]


def must_replace(html: str, old: str, new: str, label: str, count: int = 1) -> str:
    hits = html.count(old)
    if hits < 1:
        raise RuntimeError(f"CRITICAL PATCH FAILED [{label}]: pattern not found!")
    if count > 0:
        out = html.replace(old, new, count)
    else:
        out = html.replace(old, new)
    print(f"[patch OK] {label} (matches={hits})")
    return out


def main():
    if not UPSTREAM.exists():
        raise FileNotFoundError(f"Missing {UPSTREAM}")

    html = UPSTREAM.read_text(encoding="utf-8")

    # About Modal Full Replacement
    ABOUT_OLD_RE = re.compile(r'<div class="panel-b about-copy" data-pane="about" hidden>[\s\S]*?</div>\s*<div class="panel-b" data-pane="settings"')
    ABOUT_NEW = """<div class="panel-b about-copy" data-pane="about" hidden>
        <div class="ab-head">
          <h3>孤城残雪 · 崇祯十七年宁石卫</h3>
          <p class="ab-lead"><strong>「山河易主，青史寥寥数行；唯乱世气节与苍生微温，千载犹在。」</strong><br>
          <span class="ab-zh">纯单文件、零外部依赖的明末题材硬核第一人称战术叙事射击游戏，浏览器打开即玩。</span></p>
        </div>

        <h4>核心叙事与特性</h4>
        <ul class="ab-list">
          <li><b>乱世苍生 · 气节坚守</b> — 崇祯十七年春，塞外孤城宁石卫断粮十四月。百户沈孤云与守备陆明远率三十余残卒死守待毙之城，护百姓自南门地道出关。</li>
          <li><b>七槽位明末军械库</b> — 鲁密连珠火绳铳、神机三眼霰弹铳、红夷抬枪、诸葛连弩、震天雷、万人敌与第四章秘藏「神机雷火铳」。</li>
          <li><b>四款程序化 GLSL 兵器涂装</b> — 军造玄铁、御林赤麟（飞鱼鎏金）、宣大寒霜、烽火烬铁，战中按 <code>8</code> 随时切换。</li>
          <li><b>十卷可交互历史残卷</b> — 散落四章战场之中，靠近按 <code>V</code> 展读催饷残榜、老周家书、逃荒流民契与赵铁山旧日调令。</li>
        </ul>

        <h4>四章战役 · 宁石卫守城实录</h4>
        <table class="ab-table">
          <thead><tr><th>#</th><th>章节</th><th>战局与使命</th><th>强敌 / Boss</th></tr></thead>
          <tbody>
            <tr><td>01</td><td>风雪外坊 · 饥寒孤烟</td><td>夺回并点燃外城三处烽火，掩护周阿伯与流民退入瓮城</td><td>—</td></tr>
            <tr><td>02</td><td>残垣瓮城 · 守土寸心</td><td>登城摧毁两座攻城护盾架，迎战撞破东门的贼军悍将</td><td>铁面阎罗 · 郝黑虎</td></tr>
            <tr><td>03</td><td>军器铸坊 · 孤炉百战</td><td>斩断三处破坏机括，护住铸炮炉与最后三箱铅子</td><td>轰天雷 · 雷镇川</td></tr>
            <tr><td>04</td><td>忠烈孤亭 · 人性悲歌</td><td>斩断三处围城火链，取回神机雷火铳，直面旧部降将</td><td>破关火龙将 · 赵铁山</td></tr>
          </tbody>
        </table>

        <h4>来源与致谢</h4>
        <p class="ab-credit"><b>主题与剧本创作</b> — 《孤城残雪》（崇祯十七年明末题材重构），包含原创剧本、历史残卷、明代牌坊/飞檐/红夷炮程序化 3D 建筑及古琴风雪声景。</p>
        <p class="ab-credit"><b>开源引擎基底</b> — 基于开源项目 <a href="https://github.com/keaideppk/ppk-3a-fps" target="_blank" rel="noopener">keaideppk/ppk-3a-fps</a>（源自 Claude 官方示例并经 Carbon 二次开发）进行明末题材深度改作，仅供个人学习与技术测试。</p>
      </div>
      <div class="panel-b" data-pane="settings\""""
    html, n_about = ABOUT_OLD_RE.subn(ABOUT_NEW, html, count=1)
    if n_about != 1:
        print("WARN: About modal regex did not match cleanly!")

    # 1. Apply copy & narrative replacements (longest keys first to avoid clobbering)
    for old, new in sorted(COPY_REPLACEMENTS, key=lambda kv: len(kv[0]), reverse=True):
        html = html.replace(old, new)

    # 2. Inject Late Ming CSS theme right before </style>
    theme_css = (MING_DIR / "theme.css").read_text(encoding="utf-8")
    html = html.replace("</style>", f"\n/* === LATE MING THEME === */\n{theme_css}\n</style>", 1)

    # 3. Inject modular Ming subsystems right before QC() execution at the bottom
    def build_ming_loaders_js():
        gltf_src = (ROOT / "vendor" / "GLTFLoader.js").read_text(encoding="utf-8")
        skel_src = (ROOT / "vendor" / "SkeletonUtils.js").read_text(encoding="utf-8")
        gltf_body = re.sub(r"^import\s*\{[\s\S]*?\}\s*from\s*'three';\s*", "", gltf_src, count=1)
        gltf_body = re.sub(r"import\s*\{\s*toTrianglesDrawMode\s*\}\s*from\s*'../utils/BufferGeometryUtils\.js';\s*", "", gltf_body, count=1)
        gltf_body = re.sub(r"export\s*\{\s*GLTFLoader\s*\}\s*;\s*$", "", gltf_body)
        skel_body = re.sub(r"^import\s*\{[\s\S]*?\}\s*from\s*'three';\s*", "", skel_src, count=1)
        skel_body = re.sub(r"export\s*\{[\s\S]*?\};\s*$", "", skel_body)
        return """window.__createMingLoaders = function(THREE) {
const {
  AnimationClip, AnimationMixer, Bone, Box3, BufferAttribute, BufferGeometry,
  ClampToEdgeWrapping, Color, ColorManagement, DirectionalLight, DoubleSide,
  FileLoader, FrontSide, Group, ImageBitmapLoader, InstancedMesh,
  InterleavedBuffer, InterleavedBufferAttribute, Interpolant, InterpolateDiscrete,
  InterpolateLinear, Line, LineBasicMaterial, LineLoop, LineSegments,
  LinearFilter, LinearMipmapLinearFilter, LinearMipmapNearestFilter, LinearSRGBColorSpace,
  Loader, LoaderUtils, Material, MathUtils, Matrix4, Mesh, MeshBasicMaterial,
  MeshPhysicalMaterial, MeshStandardMaterial, MirroredRepeatWrapping, NearestFilter,
  NearestMipmapLinearFilter, NearestMipmapNearestFilter, NumberKeyframeTrack, Object3D,
  OrthographicCamera, PerspectiveCamera, PointLight, Points, PointsMaterial,
  PropertyBinding, Quaternion, QuaternionKeyframeTrack, RepeatWrapping, Skeleton,
  SkeletonHelper, SkinnedMesh, Sphere, SpotLight, Texture, TextureLoader,
  TrianglesDrawMode, TriangleFanDrawMode, TriangleStripDrawMode,
  Vector2, Vector3, VectorKeyframeTrack, SRGBColorSpace, InstancedBufferAttribute
} = THREE;
function toTrianglesDrawMode(geometry, drawMode) {
  if (drawMode === TrianglesDrawMode) return geometry;
  if (drawMode === TriangleFanDrawMode || drawMode === TriangleStripDrawMode) {
    let index = geometry.getIndex();
    if (index === null) {
      const indices = [];
      const position = geometry.getAttribute('position');
      if (position === undefined) return geometry;
      for (let i = 0; i < position.count; i++) indices.push(i);
      geometry.setIndex(indices);
      index = geometry.getIndex();
    }
    const numberOfTriangles = index.count - 2;
    const newIndices = [];
    if (drawMode === TriangleFanDrawMode) {
      for (let i = 1; i <= numberOfTriangles; i++) {
        newIndices.push(index.getX(0), index.getX(i), index.getX(i + 1));
      }
    } else {
      for (let i = 0; i < numberOfTriangles; i++) {
        if (i % 2 === 0) newIndices.push(index.getX(i), index.getX(i + 1), index.getX(i + 2));
        else newIndices.push(index.getX(i + 2), index.getX(i + 1), index.getX(i));
      }
    }
    const newGeometry = geometry.clone();
    newGeometry.setIndex(newIndices);
    newGeometry.clearGroups();
    return newGeometry;
  }
  return geometry;
}
""" + gltf_body + """
const SkeletonUtils = (function() {
""" + skel_body + """
return { retarget, retargetClip, clone };
})();
return { GLTFLoader, SkeletonUtils };
};
"""

    loaders_js = build_ming_loaders_js()
    asset_loader_js = (MING_DIR / "ming_asset_loader.js").read_text(encoding="utf-8")
    narrative_js = (MING_DIR / "ming_narrative_data.js").read_text(encoding="utf-8")
    world_js = (MING_DIR / "ming_world_dress.js").read_text(encoding="utf-8")
    enemies_js = (MING_DIR / "ming_enemies_replace.js").read_text(encoding="utf-8")
    weapons_js = (MING_DIR / "ming_weapons_replace.js").read_text(encoding="utf-8")
    audio_js = (MING_DIR / "ming_audio_guqin.js").read_text(encoding="utf-8")
    relic_js = (MING_DIR / "ming_relic_ui.js").read_text(encoding="utf-8")
    demo_js = (MING_DIR / "ming_demo_driver.js").read_text(encoding="utf-8")
    input_guard_js = (MING_DIR / "ming_input_guard.js").read_text(encoding="utf-8")
    mobile_js = (MING_DIR / "ming_mobile_controls.js").read_text(encoding="utf-8")

    # 3A. Remove modern white zebra crosswalks & yellow road markings from ground shader (keep puddles & stone cracks!)
    old_paint = (
        "  float pY = smoothstep(0.5 - kw, 0.5 + kw, mp.r + eN) * keep;\n"
        "  float pW = smoothstep(0.5 - kw, 0.5 + kw, mp.g + eN) * keep;"
    )
    new_paint = (
        "  float pY = 0.0;\n"
        "  float pW = 0.0;"
    )
    if old_paint in html:
        html = html.replace(old_paint, new_paint, 1)
    else:
        print("WARN: Ground shader road-paint snippet not found")

    # 3B. Age modern container/plastic/glove/hazard materials into weathered Late Ming tones
    mat_replacements = [
        ("paint_red:Xa(8200729)", "paint_red:Xa(0x5b241d)"),
        ("paint_blue:Xa(2047846)", "paint_blue:Xa(0x434a53)"),
        ("paint_green:Xa(2906692)", "paint_green:Xa(0x3f4742)"),
        ("paint_yellow:Xa(12159516)", "paint_yellow:Xa(0x6e593e)"),
        ("paint_orange:Xa(11751962)", "paint_orange:Xa(0x663a26)"),
        ("paint_white:Xa(12172214)", "paint_white:Xa(0x7c766c)"),
        ("paint_grey:Xa(5922920)", "paint_grey:Xa(0x4a4d52)"),
        ("paint_teal:Xa(2055523)", "paint_teal:Xa(0x414a4c)"),
        ('hazard_stripes:Nt("hazard",{wet:kc})', 'hazard_stripes:Nt("wood",{color:0x4a3424,wet:u3,macro:[.2,.1,.9,.4]})'),
        ('glove_fabric:Nt("fabric",{tint:1,color:2303530', 'glove_fabric:Nt("fabric",{tint:1,color:0x2b2019'),
        ('armor_white:Nt("armor",{tint:1,color:11449528', 'armor_white:Nt("armor",{tint:1,color:0x6e685e'),
        ('armor_orange:Nt("armor",{tint:1,color:12670234', 'armor_orange:Nt("armor",{tint:1,color:0x7a3222'),
        ('plastic_red:Nt("plastic",{tint:1,color:9314074', 'plastic_red:Nt("plastic",{tint:1,color:0x5e2018'),
    ]
    for mo, mn in mat_replacements:
        if mo in html:
            html = html.replace(mo, mn, 1)
        else:
            print(f"WARN: Material patch not found: {mo}")

    # 3C. Override modern prop builders (_i(...)) with weathered Late Ming equivalents
    ming_prop_overrides = r"""
_i("relay_node",B3);
(function mingOverrideProps(){
  const mCol = (w,h,d,surf="metal") => [{min:[-w/2,0,-d/2],max:[w/2,h,d/2],surface:surf}];
  // Replace shipping containers with aged Ming brick & timber courtyard storehouses (preserving exact AABB colliders!)
  for (const cname of ["container20","container40","container40hc"]) {
    const origFn = Xg[cname];
    _i(cname, (i, e={}) => {
      const orig = origFn ? origFn(i, e) : null;
      const sz = (orig && orig.userData && orig.userData.size) || Gi[cname] || [6.06, 2.59, 2.44];
      const cols = (orig && orig.userData && orig.userData.colliders) || mCol(sz[0], sz[1], sz[2], "concrete");
      const [W, H, D] = sz;
      const t = new jn(i);
      const brick = t.M("concrete", { vertexColors: true });
      const timber = t.M("wood_dark");
      const roof = t.M("steel_dark");
      const winGlow = i.mats.emissive(0xffa248, 1.35);
      // Stone plinth + aged brick body
      t.box(brick, W + 0.08, 0.34, D + 0.08, 0, 0.17, 0, { r: 0.02, col: (x,y,z) => [0.55, 0.56, 0.58] });
      t.box(brick, W - 0.06, H - 0.48, D - 0.06, 0, 0.34 + (H - 0.48) * 0.5, 0, {
        r: 0.015,
        col: (x, y, z) => {
          const v = 0.42 + 0.12 * Math.sin(x * 3.1 + y * 5.2);
          return [v * 0.96, v, v * 1.04];
        }
      });
      // Dark timber corner columns & lintel beams
      for (const sx of [-1, 1]) {
        for (const sz2 of [-1, 1]) {
          t.box(timber, 0.22, H - 0.14, 0.22, sx * (W * 0.5 - 0.12), H * 0.5, sz2 * (D * 0.5 - 0.12), { r: 0.01 });
        }
      }
      t.box(timber, W + 0.04, 0.16, D + 0.04, 0, H - 0.22, 0, { r: 0.01 });
      // Grey tile cornice eaves ledge (flush inside stack height so 2-story stacks align cleanly!)
      t.box(roof, W + 0.26, 0.14, D + 0.26, 0, H - 0.07, 0, { r: 0.02 });
      // Recessed warm lattice windows along front/back walls
      const winCount = Math.max(1, Math.floor(W / 3.4));
      for (let k = 0; k < winCount; k++) {
        const wx = -W * 0.5 + (k + 0.5) * (W / winCount);
        for (const s of [-1, 1]) {
          t.box(timber, 1.15, 0.95, 0.08, wx, H * 0.54, s * (D * 0.5 - 0.01), { r: 0.01 });
          t.box(winGlow, 0.92, 0.72, 0.04, wx, H * 0.54, s * (D * 0.5 + 0.02));
        }
      }
      return qi(t.group(), cname, sz, cols);
    });
  }
  // Jersey barrier -> Aged Ming stone parapet + hemp sandbags
  _i("jersey_barrier", (i, e={}) => {
    const t = new jn(i);
    const stone = t.M("concrete", { vertexColors: true });
    const sack = t.M("tarp");
    t.box(stone, 2.95, 0.52, 0.58, 0, 0.26, 0, { r: 0.02, col: () => [0.5, 0.51, 0.53] });
    for (let k = -1; k <= 1; k++) {
      t.box(sack, 0.88, 0.26, 0.44, k * 0.92, 0.65, 0, { r: 0.06 });
    }
    return qi(t.group(), "jersey_barrier", ca("jersey_barrier"), mCol(3.0, 0.81, 0.6, "concrete"));
  });
  // Guard booth -> Ming brick & timber watch-post with red lantern & tiled eaves
  _i("guard_booth", (i, e={}) => {
    const t = new jn(i);
    const brick = t.M("concrete", { vertexColors: true });
    const timber = t.M("wood_dark");
    const roof = t.M("steel_dark");
    const winGlow = i.mats.emissive(0xff9c42, 1.6);
    t.box(brick, 2.5, 2.1, 2.1, 0, 1.05, 0, { r: 0.02, col: () => [0.46, 0.48, 0.51] });
    for (const sx of [-1.2, 1.2]) for (const sz of [-1.0, 1.0]) {
      t.box(timber, 0.18, 2.2, 0.18, sx, 1.1, sz);
    }
    t.box(winGlow, 1.1, 0.8, 2.14, 0, 1.35, 0);
    t.box(timber, 2.9, 0.14, 2.5, 0, 2.15, 0);
    t.box(roof, 3.1, 0.36, 2.7, 0, 2.4, 0, { r: 0.04 });
    return qi(t.group(), "guard_booth", ca("guard_booth"), mCol(2.6, 2.7, 2.2, "concrete"));
  });
  // Gate arm -> Wooden Ming Cheval-de-frise (木质拒马)
  _i("gate_arm", (i, e={}) => {
    const t = new jn(i);
    const timber = t.M("wood_dark");
    t.box(timber, 4.6, 0.14, 0.14, 0, 0.62, 0, { r: 0.02 });
    for (let x = -1.9; x <= 1.91; x += 0.65) {
      t.bar(timber, [x, 0, -0.42], [x, 1.08, 0.42], 0.055, { caps: true });
      t.bar(timber, [x, 0, 0.42], [x, 1.08, -0.42], 0.055, { caps: true });
    }
    return qi(t.group(), "gate_arm", ca("gate_arm"), mCol(4.8, 1.1, 0.8, "wood"));
  });
  // Sign post -> Ming War Banner Pole (明字战旗)
  _i("sign_post", (i, e={}) => {
    const t = new jn(i);
    const timber = t.M("wood_dark");
    const crimson = t.M("paint_red");
    const brass = t.M("brass");
    t.box(t.M("concrete"), 0.34, 0.24, 0.34, 0, 0.12, 0, { r: 0.02 });
    t.cyl(timber, 0.045, 0.055, 2.5, 0, 1.35, 0, { seg: 8 });
    t.cyl(brass, 0.06, 0.02, 0.14, 0, 2.66, 0, { seg: 8 });
    t.box(crimson, 0.72, 1.05, 0.03, 0.38, 2.0, 0, { r: 0.005 });
    return qi(t.group(), "sign_post", ca("sign_post"), mCol(0.4, 2.5, 0.4, "wood"));
  });
  // Floodlight stand -> Tall Timber Lantern Brazier Stand (高杆红灯笼架)
  _i("floodlight_stand", (i, e={}) => {
    const t = new jn(i);
    const timber = t.M("wood_dark");
    const ember = i.mats.emissive(0xff6b24, 5.0);
    t.cyl(timber, 0.06, 0.075, 2.6, 0, 1.3, 0, { seg: 8 });
    t.box(timber, 0.55, 0.06, 0.06, 0.22, 2.52, 0);
    t.cyl(ember, 0.16, 0.16, 0.32, 0.42, 2.28, 0, { seg: 10 });
    return qi(t.group(), "floodlight_stand", [0.8, 2.7, 0.8], mCol(0.5, 2.6, 0.5, "wood"));
  });
  // Bollard post -> Carved Ming Stone Pillar (石拴马桩)
  _i("bollard_post", (i, e={}) => {
    const t = new jn(i);
    const stone = t.M("concrete", { vertexColors: true });
    t.cyl(stone, 0.11, 0.13, 0.9, 0, 0.45, 0, { seg: 10, col: () => [0.55, 0.55, 0.56] });
    t.box(stone, 0.24, 0.16, 0.24, 0, 0.95, 0, { r: 0.04, col: () => [0.58, 0.58, 0.6] });
    return qi(t.group(), "bollard_post", ca("bollard_post"), mCol(0.26, 1.05, 0.26, "concrete"));
  });
  // Fence panel -> Ming Wooden Palisade (木栅栏)
  _i("fence_panel", (i, e={}) => {
    const t = new jn(i);
    const timber = t.M("wood_dark");
    t.box(timber, 2.95, 0.1, 0.08, 0, 0.55, 0);
    t.box(timber, 2.95, 0.1, 0.08, 0, 1.55, 0);
    for (let x = -1.35; x <= 1.36; x += 0.34) {
      t.cyl(timber, 0.045, 0.055, 2.15, x, 1.08, 0, { seg: 6 });
    }
    return qi(t.group(), "fence_panel", [3.0, 2.2, 0.18], mCol(3.0, 2.2, 0.18, "wood"));
  });
  // Light mast -> Tall Dark-Timber Ming Beacon Pole with Red Lantern Basket (NO silver stadium floodlight!)
  _i("light_mast", (i, e={}) => {
    const t = new jn(i);
    const stone = t.M("concrete", { vertexColors: true });
    const timber = t.M("wood_dark");
    const iron = t.M("steel_dark");
    const ember = i.mats.emissive(0xff7828, 5.5);
    t.box(stone, 0.9, 0.45, 0.9, 0, 0.225, 0, { r: 0.03, col: () => [0.5, 0.51, 0.53] });
    t.cyl(timber, 0.14, 0.19, 10.5, 0, 5.5, 0, { seg: 8 });
    t.box(timber, 1.3, 0.14, 0.14, 0.4, 10.4, 0);
    t.cyl(iron, 0.34, 0.28, 0.45, 0.85, 9.85, 0, { seg: 8 });
    t.cyl(ember, 0.26, 0.26, 0.42, 0.85, 10.1, 0, { seg: 10 });
    return qi(t.group(), "light_mast", [0.9, 10.8, 0.9], mCol(0.6, 10.5, 0.6, "wood"));
  });
  // Relay node -> Ming Carved Stone Signal Brazier Altar (NO cyan sci-fi computer terminal!)
  _i("relay_node", (i, e={}) => {
    const t = new jn(i);
    const stone = t.M("concrete", { vertexColors: true });
    const iron = t.M("steel_dark");
    const brass = t.M("brass");
    const ember = i.mats.emissive(0xff6b22, 4.8);
    t.box(stone, 1.35, 0.45, 0.95, 0, 0.225, 0, { r: 0.03, col: () => [0.52, 0.53, 0.55] });
    t.cyl(stone, 0.42, 0.55, 0.85, 0, 0.85, 0, { seg: 8, col: () => [0.48, 0.49, 0.5] });
    t.cyl(iron, 0.62, 0.38, 0.42, 0, 1.45, 0, { seg: 10 });
    t.cyl(brass, 0.64, 0.64, 0.08, 0, 1.62, 0, { seg: 10 });
    t.cyl(ember, 0.44, 0.3, 0.22, 0, 1.68, 0, { seg: 10 });
    return qi(t.group(), "relay_node", [1.35, 1.85, 0.95], mCol(1.2, 1.8, 0.9, "concrete"));
  });
  // Bollard mooring -> Carved Ming Stone Drum Pillar
  _i("bollard_mooring", (i, e={}) => {
    const t = new jn(i);
    const stone = t.M("concrete", { vertexColors: true });
    t.cyl(stone, 0.28, 0.34, 0.55, 0, 0.275, 0, { seg: 12, col: () => [0.52, 0.52, 0.54] });
    return qi(t.group(), "bollard_mooring", ca("bollard_mooring"), mCol(0.68, 0.58, 0.68, "concrete"));
  });
})();
"""
    if '_i("relay_node",B3);' in html:
        html = html.replace('_i("relay_node",B3);', ming_prop_overrides, 1)
    else:
        print("WARN: _i(\"relay_node\",B3) marker not found")

    # 3D. Override second prop registry (J3/eb/sb: traffic_cone, forklift, barrel, tire_stack, dumpster, generator, toolbox_cart, cardboard_boxes, ibc_tote, gas_cylinders)
    ming_prop_overrides_2 = r"""
J3(_i);eb(_i);sb(_i);
(function mingOverrideProps2(){
  const mCol = (w,h,d,surf="wood") => [{min:[-w/2,0,-d/2],max:[w/2,h,d/2],surface:surf}];
  // Traffic cone -> Small Ming Iron Signal Brazier / Wooden Stake (NO orange plastic traffic cones!)
  _i("traffic_cone", (i, e={}) => {
    const t = new jn(i);
    const iron = t.M("steel_dark");
    const ember = i.mats.emissive(0xff6b22, 4.2);
    t.cyl(iron, 0.14, 0.2, 0.42, 0, 0.21, 0, { seg: 8 });
    t.cyl(iron, 0.24, 0.14, 0.18, 0, 0.48, 0, { seg: 8 });
    t.cyl(ember, 0.16, 0.1, 0.1, 0, 0.57, 0, { seg: 8 });
    return qi(t.group(), "traffic_cone", [0.46, 0.65, 0.46], []);
  });
  // Steel barrel / ibc_tote / gas_cylinders / jerry_can -> Ming Wooden Gunpowder Kegs & Hemp Sacks
  const makeWoodenKegs = (name, sz, count=1) => _i(name, (i, e={}) => {
    const t = new jn(i);
    const wood = t.M("wood_dark");
    const iron = t.M("steel_dark");
    const red = t.M("paint_red");
    const offsets = count > 1 ? [[-0.28, -0.15], [0.28, 0.15]] : [[0, 0]];
    for (const [ox, oz] of offsets) {
      t.cyl(wood, 0.26, 0.26, 0.78, ox, 0.39, oz, { seg: 10 });
      t.cyl(iron, 0.275, 0.275, 0.06, ox, 0.18, oz, { seg: 10 });
      t.cyl(red, 0.275, 0.275, 0.08, ox, 0.56, oz, { seg: 10 });
    }
    return qi(t.group(), name, sz, mCol(sz[0], sz[1], sz[2], "wood"));
  });
  makeWoodenKegs("barrel", ca("barrel"), 1);
  makeWoodenKegs("jerry_can", ca("jerry_can"), 1);
  makeWoodenKegs("gas_cylinders", ca("gas_cylinders"), 2);
  makeWoodenKegs("ibc_tote", ca("ibc_tote"), 2);
  // Forklift -> Covered Ming Two-Wheeled Wooden Grain & Munitions Cart (棚车/粮车 — NO flat modern truck!)
  _i("forklift", (i, e={}) => {
    const t = new jn(i);
    const wood = t.M("wood_dark");
    const sack = t.M("tarp");
    const iron = t.M("steel_dark");
    t.box(wood, 2.25, 0.16, 1.15, 0, 0.56, 0, { r: 0.02 });
    // Front pull shafts (辕木)
    for (const sz of [-0.46, 0.46]) {
      t.box(wood, 0.95, 0.08, 0.08, -1.5, 0.54, sz, { r: 0.01 });
      t.box(wood, 2.2, 0.45, 0.06, 0, 0.86, sz, { r: 0.01 });
    }
    for (const sz of [-0.62, 0.62]) {
      t.cyl(wood, 0.44, 0.44, 0.11, 0.15, 0.44, sz, { seg: 14, rot: [Math.PI * 0.5, 0, 0] });
      t.cyl(iron, 0.45, 0.45, 0.06, 0.15, 0.44, sz, { seg: 14, rot: [Math.PI * 0.5, 0, 0] });
    }
    // Tall mounded hemp grain sacks & timber hoop awning on cart bed
    for (const sx of [-0.45, 0.45]) t.box(sack, 0.88, 0.62, 0.88, sx, 0.96, 0, { r: 0.12 });
    t.box(sack, 1.4, 0.38, 0.82, 0, 1.38, 0, { r: 0.12 });
    return qi(t.group(), "forklift", ca("forklift"), mCol(2.4, 1.55, 1.25, "wood"));
  });
  // Toolbox cart / Generator / Dumpster / Cardboard boxes -> Ming Timber Munition Chests & Stone Water Vat
  const makeMingCrate = (name, sz) => _i(name, (i, e={}) => {
    const t = new jn(i);
    const wood = t.M("wood_dark");
    const brass = t.M("brass");
    const [W, H, D] = sz;
    t.box(wood, W * 0.9, H * 0.85, D * 0.9, 0, H * 0.425, 0, { r: 0.02 });
    t.box(brass, W * 0.92, 0.08, D * 0.92, 0, H * 0.72, 0);
    return qi(t.group(), name, sz, mCol(W, H, D, "wood"));
  });
  makeMingCrate("toolbox_cart", ca("toolbox_cart"));
  makeMingCrate("cardboard_boxes", ca("cardboard_boxes"));
  makeMingCrate("generator", ca("generator"));
  _i("dumpster", (i, e={}) => {
    const t = new jn(i);
    const stone = t.M("concrete", { vertexColors: true });
    t.box(stone, 1.8, 1.05, 1.05, 0, 0.525, 0, { r: 0.04, col: () => [0.46, 0.47, 0.49] });
    return qi(t.group(), "dumpster", ca("dumpster"), mCol(1.85, 1.05, 1.05, "concrete"));
  });
  // Tire stack / Cable reel -> Hemp Grain Bundles & Wooden Wheels
  _i("tire_stack", (i, e={}) => {
    const t = new jn(i);
    const sack = t.M("tarp");
    t.cyl(sack, 0.38, 0.4, 0.42, 0, 0.21, 0, { seg: 10 });
    t.cyl(sack, 0.34, 0.36, 0.38, 0.04, 0.58, 0, { seg: 10 });
    return qi(t.group(), "tire_stack", ca("tire_stack"), mCol(0.8, 0.8, 0.8, "wood"));
  });
  // Cable reel & wooden wheel / weapon rack / munition crate stacks / firewood pallets / timber logs
  _i("cable_reel", (i, e={}) => {
    const t = new jn(i);
    const wood = t.M("wood_dark");
    const rope = t.M("rope");
    t.cyl(wood, 0.58, 0.58, 0.1, 0, 0.6, -0.32, { seg: 14, rot: [Math.PI*0.5, 0, 0] });
    t.cyl(wood, 0.58, 0.58, 0.1, 0, 0.6, 0.32, { seg: 14, rot: [Math.PI*0.5, 0, 0] });
    t.cyl(rope, 0.44, 0.44, 0.56, 0, 0.6, 0, { seg: 12, rot: [Math.PI*0.5, 0, 0] });
    return qi(t.group(), "cable_reel", ca("cable_reel"), mCol(1.2, 1.2, 0.8, "wood"));
  });
  _i("shelf_rack", (i, e={}) => {
    const t = new jn(i);
    const wood = t.M("wood_dark");
    const iron = t.M("steel_dark");
    for (const sx of [-1.05, 1.05]) for (const sz of [-0.36, 0.36]) {
      t.box(wood, 0.12, 2.2, 0.12, sx, 1.1, sz);
    }
    for (const sy of [0.4, 1.15, 1.85]) {
      t.box(wood, 2.2, 0.08, 0.82, 0, sy, 0);
    }
    for (let k = -3; k <= 3; k++) {
      t.cyl(wood, 0.025, 0.028, 2.1, k * 0.26, 1.15, 0, { seg: 6 });
      t.cyl(iron, 0.032, 0.008, 0.28, k * 0.26, 2.28, 0, { seg: 6 });
    }
    return qi(t.group(), "shelf_rack", ca("shelf_rack") || [2.3, 2.4, 0.9], mCol(2.3, 2.3, 0.9, "wood"));
  });
  _i("crate_stack", (i, e={}) => {
    const t = new jn(i);
    const wood = t.M("wood_dark");
    const brass = t.M("brass");
    t.box(wood, 1.28, 0.92, 1.02, 0, 0.46, 0, { r: 0.02 });
    t.box(brass, 1.3, 0.08, 1.04, 0, 0.82, 0);
    t.box(wood, 0.92, 0.72, 0.82, -0.08, 1.28, 0.04, { r: 0.02 });
    t.box(brass, 0.94, 0.07, 0.84, -0.08, 1.56, 0.04);
    return qi(t.group(), "crate_stack", [1.35, 1.7, 1.1], mCol(1.3, 1.65, 1.05, "wood"));
  });
  _i("pallet_stack", (i, e={}) => {
    const t = new jn(i);
    const wood = t.M("wood_dark");
    const sack = t.M("tarp");
    t.box(wood, 1.25, 0.16, 1.05, 0, 0.08, 0, { r: 0.01 });
    for (let r = 0; r < 3; r++) {
      t.box(sack, 1.08, 0.28, 0.9, 0, 0.3 + r * 0.27, 0, { r: 0.06 });
    }
    return qi(t.group(), "pallet_stack", [1.3, 1.05, 1.1], mCol(1.25, 1.05, 1.05, "wood"));
  });
  _i("pipe_stack", (i, e={}) => {
    const t = new jn(i);
    const wood = t.M("wood_dark");
    const iron = t.M("steel_dark");
    for (const [oy, ox] of [[0.2, -0.22], [0.2, 0.0], [0.2, 0.22], [0.42, -0.11], [0.42, 0.11]]) {
      t.cyl(wood, 0.11, 0.12, 3.2, ox, oy, 0, { seg: 8, rot: [Math.PI * 0.5, 0, 0] });
    }
    t.cyl(iron, 0.12, 0.14, 3.25, 0, 0.62, 0, { seg: 10, rot: [Math.PI * 0.5, 0, 0] });
    return qi(t.group(), "pipe_stack", [1.0, 0.8, 3.3], mCol(0.9, 0.78, 3.25, "wood"));
  });
})();
"""
    if "J3(_i);eb(_i);sb(_i);" in html:
        html = html.replace("J3(_i);eb(_i);sb(_i);", ming_prop_overrides_2, 1)
    else:
        print("WARN: J3(_i);eb(_i);sb(_i); marker not found")

    # 3E. Suppress modern ground white arrow decal, Ch4 sky octagonal truss, Ch2 helipad H, and override modern structures
    html = must_replace(html, 'i.decal("arrow",2.2,-30.5,.006,6,"y+",0)', 'void 0', "Ch1 white road arrow decal")
    html = must_replace(html, 't.rod("steel_dark", [x0, 11.4, z0], [x1, 11.4, z1], 0.16, { cast: false });', 'void 0;', "Ch4 sky truss outer")
    html = must_replace(html, 't.rod("steel_galv", [x0, 11.9, z0], [x1, 11.9, z1], 0.09, { cast: false });', 'void 0;', "Ch4 sky truss inner")
    html = must_replace(html, 't.rod("steel_galv", [x, 11.4, z], [AX + Math.cos(a) * 4.2, 8.6, AZ + Math.sin(a) * 4.2], 0.035, { cast: false });', 'void 0;', "Ch4 sky truss wires")
    html = html.replace('"diamond_plate"', '"wood_dark"')
    html = html.replace('"chainlink"', '"wood_dark"')

    # 3E-1. Override Global Eb() harbor crane/container-ship/modern-skyline backdrop with Late Ming Fortress & Beacon Towers
    html = must_replace(
        html,
        'var _R=["crane","ship","boat","sky"];function Eb(i,{only:e=null,showcase:t=!1}={}){',
        'var _R=["crane","ship","boat","sky"];function Eb(i,{only:e=null,showcase:t=!1}={}){if(typeof window.buildMingBackdrop==="function"){return window.buildMingBackdrop(i,{only:e,showcase:t,pb,wb,W,wt,on});}',
        "Global backdrop Eb override",
    )

    # 3E-2. Remove Ch2 white helipad H markings
    html = must_replace(
        html,
        '    t.slab("paint_white", 11.2, 0.035, -1.8, 11.9, 0.04, 5.8, { cast: false });\n'
        '    t.slab("paint_white", 15.1, 0.035, -1.8, 15.8, 0.04, 5.8, { cast: false });\n'
        '    t.slab("paint_white", 11.9, 0.035, 1.65, 15.1, 0.04, 2.35, { cast: false });',
        '    void 0;',
        "Ch2 helipad H slabs",
    )

    # 3E-3. Replace Ch3 yellow/orange overhead industrial bridge crane with weathered Ming dark-timber foundry hoist & iron crucible
    html = must_replace(
        html,
        '    craneBridge.add(mesh(new THREE.BoxGeometry(28.8, 0.34, 1.15), "steel_dark", [-12.8, 10.45, 0]));\n'
        '    craneBridge.add(mesh(new THREE.BoxGeometry(2.5, 0.62, 1.05), "paint_yellow", [-12.8, 9.95, 0]));\n'
        '    craneBridge.add(mesh(new THREE.BoxGeometry(2.5, 0.62, 1.05), "paint_yellow", [-12.8, 10.95, 0]));\n'
        '    craneBridge.add(mesh(new THREE.BoxGeometry(0.9, 1.30, 1.40), "steel_galv", [-25.6, 10.45, 0]));\n'
        '    craneBridge.add(mesh(new THREE.BoxGeometry(0.9, 1.30, 1.40), "steel_galv", [0.0, 10.45, 0]));\n'
        '    craneBridge.add(mesh(new THREE.BoxGeometry(2.1, 1.90, 1.90), "armor_orange", [1.6, 11.90, 0]));\n'
        '    for (let i = 0; i < 7; i++) {\n'
        '      craneBridge.add(mesh(new THREE.BoxGeometry(0.16, 1.05, 0.16), "steel_dark", [-24.6 + i * 3.6, 10.90, 0.62]));\n'
        '    }\n\n'
        '    const craneTrolley = new THREE.Group();\n'
        '    craneBridge.add(craneTrolley);\n'
        '    craneTrolley.add(mesh(new THREE.BoxGeometry(1.5, 0.7, 1.5), "armor_orange", [0, 9.55, 0]));\n'
        '    craneTrolley.add(mesh(new THREE.BoxGeometry(1.7, 0.2, 1.7), "steel_dark", [0, 9.22, 0]));\n'
        '    const craneCable = mesh(new THREE.CylinderGeometry(0.055, 0.055, 1, 6), "steel_galv", [0, 9.22, 0]);\n'
        '    craneTrolley.add(craneCable);\n'
        '    const craneHook = new THREE.Group();\n'
        '    craneTrolley.add(craneHook);\n'
        '    craneHook.add(mesh(new THREE.BoxGeometry(1.35, 1.05, 0.95), "paint_orange", [0, -0.55, 0]));\n'
        '    craneHook.add(mesh(new THREE.BoxGeometry(1.42, 0.20, 1.02), "hazard_stripes", [0, -0.06, 0]));\n'
        '    craneHook.add(mesh(new THREE.CylinderGeometry(0.34, 0.20, 0.62, 10), "steel_dark", [0, -1.28, 0]));',
        '    craneBridge.add(mesh(new THREE.BoxGeometry(28.8, 0.42, 1.15), "wood_dark", [-12.8, 10.45, 0]));\n'
        '    craneBridge.add(mesh(new THREE.BoxGeometry(2.5, 0.56, 1.05), "steel_dark", [-12.8, 10.0, 0]));\n'
        '    craneBridge.add(mesh(new THREE.BoxGeometry(0.9, 1.30, 1.40), "wood_dark", [-25.6, 10.45, 0]));\n'
        '    craneBridge.add(mesh(new THREE.BoxGeometry(0.9, 1.30, 1.40), "wood_dark", [0.0, 10.45, 0]));\n'
        '    craneBridge.add(mesh(new THREE.BoxGeometry(2.1, 1.60, 1.80), "wood_dark", [1.6, 11.75, 0]));\n'
        '    for (let i = 0; i < 7; i++) {\n'
        '      craneBridge.add(mesh(new THREE.BoxGeometry(0.18, 1.05, 0.18), "wood_dark", [-24.6 + i * 3.6, 10.90, 0.62]));\n'
        '    }\n\n'
        '    const craneTrolley = new THREE.Group();\n'
        '    craneBridge.add(craneTrolley);\n'
        '    craneTrolley.add(mesh(new THREE.BoxGeometry(1.4, 0.55, 1.4), "wood_dark", [0, 9.55, 0]));\n'
        '    craneTrolley.add(mesh(new THREE.BoxGeometry(1.6, 0.18, 1.6), "steel_dark", [0, 9.22, 0]));\n'
        '    const craneCable = mesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 6), "steel_dark", [0, 9.22, 0]);\n'
        '    craneTrolley.add(craneCable);\n'
        '    const craneHook = new THREE.Group();\n'
        '    craneTrolley.add(craneHook);\n'
        '    craneHook.add(mesh(new THREE.CylinderGeometry(0.68, 0.52, 0.95, 12), "steel_dark", [0, -0.58, 0]));\n'
        '    craneHook.add(mesh(new THREE.CylinderGeometry(0.74, 0.74, 0.14, 12), "brass", [0, -0.16, 0]));\n'
        '    craneHook.add(mesh(new THREE.CylinderGeometry(0.28, 0.18, 0.45, 10), "steel_dark", [0, -1.24, 0]));',
        "Ch3 overhead crane -> Ming foundry hoist",
    )

    # 3E-4. De-sci-fi Ch3/Ch4 sweeping cutter arms & Ch4 spinning radar/dive-bell/turbines
    html = html.replace('arm.add(mesh(new THREE.BoxGeometry(d.len, 0.30, 0.46), "armor_orange", [d.len / 2, 0, 0]));',
                        'arm.add(mesh(new THREE.BoxGeometry(d.len, 0.28, 0.42), "wood_dark", [d.len / 2, 0, 0]));')
    html = html.replace('arm.add(mesh(new THREE.BoxGeometry(d.len, 0.3, 0.46), "armor_orange", [d.len / 2, 0, 0]));',
                        'arm.add(mesh(new THREE.BoxGeometry(d.len, 0.28, 0.42), "wood_dark", [d.len / 2, 0, 0]));')
    html = must_replace(
        html,
        'const arcMat = new THREE.MeshBasicMaterial({\n        color: new THREE.Color(0.3, 1.4, 2.2), transparent: true, opacity: 0.14,',
        'const arcMat = new THREE.MeshBasicMaterial({\n        color: new THREE.Color(1.5, 0.55, 0.12), transparent: true, opacity: 0.14,',
        "Ch4 cutter warm flame arc",
    )
    html = must_replace(
        html,
        '    radar.add(mesh(new THREE.CylinderGeometry(0.16, 0.22, 1.0, 8), "steel_galv", [0, 0.5, 0]));\n'
        '    const dish = mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.1, 14, 1, false, 0, Math.PI), "armor_white", [0, 1.1, 0]);\n'
        '    dish.rotation.z = 0.5;\n'
        '    radar.add(dish);',
        '    radar.add(mesh(new THREE.CylinderGeometry(0.18, 0.26, 1.1, 8), "wood_dark", [0, 0.55, 0]));\n'
        '    const dish = mesh(new THREE.CylinderGeometry(0.68, 0.44, 0.72, 8), "steel_dark", [0, 1.15, 0]);\n'
        '    radar.add(dish);',
        "Ch4 radar dish -> Ming rotating iron beacon cage",
    )
    html = must_replace(
        html,
        '    bell.add(mesh(new THREE.CylinderGeometry(1.7, 1.9, 3.4, 16), "armor_orange", [0, 1.9, 0]));\n'
        '    bell.add(mesh(new THREE.SphereGeometry(1.7, 16, 12, 0, Math.PI * 2, 0, HP), "armor_orange", [0, 3.6, 0]));\n'
        '    bell.add(mesh(new THREE.CylinderGeometry(1.95, 1.95, 0.3, 16), "hazard_stripes", [0, 0.35, 0]));\n'
        '    const bellPort = mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.1, 14), matGlass, [1.72, 2.4, 0], [0, 0, HP]);\n'
        '    bell.add(bellPort);',
        '    bell.add(mesh(new THREE.BoxGeometry(3.8, 0.5, 3.8), "concrete", [0, 0.25, 0]));\n'
        '    for (const bx of [-1.55, 1.55]) for (const bz of [-1.55, 1.55]) {\n'
        '      bell.add(mesh(new THREE.CylinderGeometry(0.22, 0.25, 3.8, 10), "wood_dark", [bx, 2.1, bz]));\n'
        '    }\n'
        '    bell.add(mesh(new THREE.BoxGeometry(3.3, 3.2, 3.3), "concrete", [0, 2.1, 0]));\n'
        '    const bellPort = mesh(new THREE.BoxGeometry(0.18, 1.85, 1.35), "brass", [1.7, 1.45, 0]);\n'
        '    bell.add(bellPort);',
        "Ch4 orange dive-bell -> Ming stone tunnel pavilion",
    )
    html = must_replace(
        html,
        'const casing = mesh(new THREE.CylinderGeometry(1.35, 1.35, 3.6, 16, 1, true), "steel_galv", [tx, 2.5, tz], [0, 0, HP]);',
        'const casing = mesh(new THREE.CylinderGeometry(1.35, 1.35, 3.6, 16, 1, true), "wood_dark", [tx, 2.5, tz], [0, 0, HP]);',
        "Ch4 turbine casing -> wood waterwheel housing",
    )
    html = must_replace(
        html,
        'const blade = mesh(new THREE.BoxGeometry(0.42, 1.2, 0.06), "armor_orange", [0, Math.cos(a) * 0.72, Math.sin(a) * 0.72]);',
        'const blade = mesh(new THREE.BoxGeometry(0.42, 1.2, 0.06), "wood_dark", [0, Math.cos(a) * 0.72, Math.sin(a) * 0.72]);',
        "Ch4 turbine blades -> wood waterwheel paddles",
    )

    html = must_replace(
        html,
        'X=Math.min(window.devicePixelRatio||1,2)',
        'X=Math.min(window.devicePixelRatio||1,1.35)',
        "Cap default HiDPI DPR to 1.35 for high FPS without visual loss",
    )
    html = must_replace(
        html,
        'corrugated_roof:Nt("corrugated",{wet:aa})',
        'corrugated_roof:Nt("wood",{color:0x3d332c,wet:aa})',
        "Replace corrugated sheet-metal siding with aged Ming dark timber walls",
    )
    # Remove Ch2/Ch4 sniper glowing red sci-fi laser sightline completely!
    html = must_replace(
        html,
        'laserMesh.visible = true;',
        'laserMesh.visible = false;',
        "Disable sniper red sci-fi laser beam",
        count=0,
    )
    # Remove Ch4 bright horizontal wall hazard/neon strips, dim glass square cutouts & replace flora glow
    html = html.replace('"hazard_stripes"', '"concrete"')
    html = must_replace(
        html,
        'const matGlass = new THREE.MeshBasicMaterial({\n      color: 0x2b2218, transparent: true, opacity: 0.30,',
        'const matGlass = new THREE.MeshBasicMaterial({\n      color: 0x1c1814, transparent: true, opacity: 0.12,',
        "Dim Ch4 wall glass boxes",
    )
    html = must_replace(
        html,
        'const flora = mesh(new THREE.SphereGeometry(0.35 + (i % 3) * 0.15, 8, 6), i % 2 ? matBio : matArc,',
        'const flora = mesh(new THREE.SphereGeometry(0.28, 8, 6), matLava,',
        "Ch4 trench ember stones",
    )
    html = must_replace(
        html,
        'const arenaRing = mesh(new THREE.RingGeometry(7.4, 7.8, 40), new THREE.MeshBasicMaterial({',
        'const arenaRing = mesh(new THREE.RingGeometry(7.4, 7.65, 40), new THREE.MeshBasicMaterial({ visible: false,',
        "Hide Ch4 floor neon ring",
    )
    html = must_replace(
        html,
        '      rpm: cfg.rpm,\n      moveScale: cfg.moveScale || 1,',
        '      rpm: cfg.rpm,\n      semiAuto: !!cfg.semiAuto,\n      moveScale: cfg.moveScale || 1,',
        "Expose semiAuto flag on custom weapon wrapper",
    )
    html = html.replace("火麒麟：", "御林赤麟：").replace("默认套用火麒麟", "默认套用御林赤麟")

    # 3E-5. Convert ALL Ming Matchlocks & Heavy Firearms to NON-AUTOMATIC Single-Shot / Slow-Volley Cadence
    html = must_replace(html, 'Gv=30,B_=150,O_=720,H_=26,V_=300', 'Gv=1,B_=60,O_=48,H_=96,V_=300', "Slot 0 single-shot matchlock stats")
    html = must_replace(html, 'W_=2.1,G_=2.72', 'W_=1.22,G_=1.32', "Slot 0 matchlock reload timing")
    html = must_replace(
        html,
        'if(Oe&&bt)if(ve.ammo>0){let Je=0;for(;k.cooldown<=0&&ve.ammo>0&&Je<3;)Be(),k.cooldown+=60/O_,Je++}else k.dryDone||(k.dryDone=!0,i.events.emit("weapon:dry",{}),k.bump.v-=.08,ve.reserve>0&&(k.autoReload=.32));',
        'if(pt&&bt)if(ve.ammo>0){if(k.cooldown<=0){Be(),k.cooldown=60/O_;if(ve.ammo<=0&&ve.reserve>0)k.autoReload=.22;}}else k.dryDone||(k.dryDone=!0,i.events.emit("weapon:dry",{}),k.bump.v-=.08,ve.reserve>0&&(k.autoReload=.18));',
        "Slot 0 strict semi-auto trigger edge",
    )
    html = must_replace(html, 'k.kP.v+=1.5*bt', 'k.kP.v+=2.6*bt', "Slot 0 black-powder kick")
    html = must_replace(
        html,
        'basePac9.reserveMax = 180;\n  basePac9.reserve = 180;\n  const origPacReset = basePac9.reset.bind(basePac9);\n  basePac9.reset = () => { origPacReset(); basePac9.reserve = 180; };',
        'basePac9.semiAuto = true;\n  basePac9.reserveMax = 60;\n  basePac9.reserve = 60;\n  const origPacReset = basePac9.reset.bind(basePac9);\n  basePac9.reset = () => { origPacReset(); basePac9.reserve = 60; };',
        "Slot 0 arsenal semiAuto flag & reserve",
    )
    html = must_replace(
        html,
        '    id: "shotgun",\n    name: "神机三眼霰弹铳",\n    shortName: "三眼重铳",\n    slotIndex: 1,\n    shellByShell: true,\n    magSize: 8,\n    reserveMax: 48,\n    rpm: 86,\n    semiAuto: false,',
        '    id: "shotgun",\n    name: "神机三眼霰弹铳",\n    shortName: "三眼重铳",\n    slotIndex: 1,\n    shellByShell: true,\n    magSize: 3,\n    reserveMax: 36,\n    rpm: 56,\n    semiAuto: true,',
        "Slot 1 triple-barrel hand cannon non-auto",
    )
    html = must_replace(
        html,
        '    adsSpread: 0.028,\n    damage: 16,\n    range: 68,\n    weakMult: 1.9,\n    shieldMult: 1.75,\n    reloadTime: 2.1,',
        '    adsSpread: 0.028,\n    damage: 24,\n    range: 68,\n    weakMult: 1.9,\n    shieldMult: 1.75,\n    reloadTime: 1.85,',
        "Slot 1 triple-barrel damage & reload",
    )
    html = must_replace(
        html,
        '    id: "railgun",\n    name: "红夷抬枪·破甲重铳",\n    shortName: "红夷抬枪",\n    slotIndex: 2,\n    shellByShell: false,\n    magSize: 5,\n    reserveMax: 25,\n    rpm: 56,\n    semiAuto: true,',
        '    id: "railgun",\n    name: "红夷抬枪·破甲重铳",\n    shortName: "红夷抬枪",\n    slotIndex: 2,\n    shellByShell: false,\n    magSize: 1,\n    reserveMax: 24,\n    rpm: 38,\n    semiAuto: true,',
        "Slot 2 single-shot wall-gun",
    )
    html = must_replace(
        html,
        '    adsSpread: 0.0002,\n    damage: 82,\n    range: 380,\n    weakMult: 2.65,\n    shieldMult: 2.85,\n    reloadTime: 2.25,',
        '    adsSpread: 0.0002,\n    damage: 148,\n    range: 380,\n    weakMult: 2.65,\n    shieldMult: 2.85,\n    reloadTime: 1.65,',
        "Slot 2 wall-gun stopping power & reload",
    )
    html = must_replace(
        html,
        '    id: "smg",\n    name: "诸葛连弩·迅羽机括",\n    shortName: "诸葛连弩",\n    slotIndex: 3,\n    shellByShell: false,\n    magSize: 28,\n    reserveMax: 168,\n    rpm: 1020,\n    semiAuto: false,',
        '    id: "smg",\n    name: "诸葛连弩·迅羽机括",\n    shortName: "诸葛连弩",\n    slotIndex: 3,\n    shellByShell: false,\n    magSize: 12,\n    reserveMax: 120,\n    rpm: 280,\n    semiAuto: false,',
        "Slot 3 Zhuge repeating crossbow cadence",
    )
    html = must_replace(
        html,
        '    adsSpread: 0.0038,\n    damage: 17.5,',
        '    adsSpread: 0.0038,\n    damage: 34,',
        "Slot 3 crossbow bolt damage",
    )
    html = must_replace(
        html,
        '    slotIndex: 6,\n    shellByShell: false,\n    magSize: 14,\n    reserveMax: 70,\n    rpm: 240,\n    semiAuto: false,',
        '    slotIndex: 6,\n    shellByShell: false,\n    magSize: 3,\n    reserveMax: 30,\n    rpm: 62,\n    semiAuto: true,',
        "Slot 6 Ch4 fire-lance non-auto",
    )
    html = must_replace(
        html,
        '    adsSpread: 0.003,\n    damage: 34,',
        '    adsSpread: 0.003,\n    damage: 78,',
        "Slot 6 fire-lance damage",
    )

    # 3E-6. Add equippable 8th weapon slot ([Q] 绣春长刀), enhance [F] melee reach for cavalry, & wire HUD card
    html = must_replace(
        html,
        'Digit7:"slot7",KeyG:"grenade",KeyQ:"throwSwitch",KeyT:"throwSwitch",',
        'Digit7:"slot7",KeyQ:"slot8",KeyG:"grenade",KeyT:"throwSwitch",',
        "Bind KeyQ to Slot 8 Long Saber and KeyT to throwSwitch",
    )
    html = must_replace(
        html,
        '  const slots = [basePac9, shotgun, railgun, smg, fragWeap, empWeap, arcWeap];',
        '  const longSaber = window.createMingLongSaberSlot(G, helpers);\n  const slots = [basePac9, shotgun, railgun, smg, fragWeap, empWeap, arcWeap, longSaber];',
        "Mount Ming Long Saber into arsenal slot 7",
    )
    html = must_replace(
        html,
        '    if (curSlot < 4 || curSlot === 6) lastGunSlot = curSlot;',
        '    if (curSlot < 4 || curSlot === 6 || curSlot === 7) lastGunSlot = curSlot;',
        "Track Long Saber as primary quick-swap weapon",
    )
    html = must_replace(
        html,
        '      const toE = e.pos.clone().setY(e.pos.y + 0.8).sub(origin);\n      const dist = toE.length();\n      if (dist < 2.65 && toE.normalize().dot(dir) > 0.45) {\n        const meleeDmg = 65 * (G.difficulty ? G.difficulty.playerDmgMult : 1);',
        '      const yOff = e.__isCavalry ? 1.55 : 1.05;\n      const toE = e.pos.clone().setY(e.pos.y + yOff).sub(origin);\n      const dist = toE.length();\n      if (dist < 3.45 && toE.normalize().dot(dir) > 0.36) {\n        const meleeDmg = 115 * (G.difficulty ? G.difficulty.playerDmgMult : 1);',
        "Boost [F] melee strike height & reach for cavalry",
    )
    html = must_replace(
        html,
        '    get isThrowable() { return !!slots[curSlot].isThrowable; },',
        '    get isThrowable() { return !!slots[curSlot].isThrowable; },\n    get isMelee() { return !!slots[curSlot].isMelee; },',
        "Expose isMelee getter on weapon facade",
    )
    html = must_replace(
        html,
        '      for (const w of slots) {\n        if (w.isThrowable) continue;',
        '      for (const w of slots) {\n        if (w.isThrowable || w.isMelee) continue;',
        "Skip melee weapon during ammo resupply",
    )
    html = must_replace(
        html,
        '        else if (inp.pressed("slot7")) selectSlot(6);',
        '        else if (inp.pressed("slot7")) selectSlot(6);\n        else if (inp.pressed("slot8")) selectSlot(7);',
        "Handle slot8 hotkey in arsenal update",
    )
    html = must_replace(
        html,
        '      \'<path d="M7.6 12.6v3.6h2.6v-3.6z"/>\'                // 握把\n  };',
        '      \'<path d="M7.6 12.6v3.6h2.6v-3.6z"/>\',               // 握把\n'
        '    // 绣春长刀：弯弧长刃 + 圆盘护手 + 缠革刀柄\n'
        '    saber:\n'
        '      \'<path d="M3 14.5l4.8-2.2 1.2 1.8-4.8 2.2z"/>\' +\n'
        '      \'<path d="M8 10.6l2.4 4.2-1.4.8-2.4-4.2z"/>\' +\n'
        '      \'<path d="M9.4 11.4Q19.5 6.8 29.2 4.2L27.8 6.4Q19.2 9.8 10.4 13.2z"/>\'\n'
        '  };',
        "Add saber icon to ARSENAL_ICONS",
    )
    html = must_replace(
        html,
        '      \'<kbd>\' + (idx + 1) + \'</kbd>\' +',
        '      \'<kbd>\' + (o.keyLabel || (idx + 1)) + \'</kbd>\' +',
        "Support custom keycap label on arsenal slot cards",
    )
    html = must_replace(
        html,
        '    arsenalSlotHTML("arc", 6, { arc: true, locked: true, label: "雷火秘铳", alt: "7 · 神机雷火铳（第四章秘藏）" })\n  ].join(""));',
        '    arsenalSlotHTML("arc", 6, { arc: true, locked: true, label: "雷火秘铳", alt: "7 · 神机雷火铳（第四章秘藏）" }),\n'
        '    arsenalSlotHTML("saber", 7, { keyLabel: "Q", label: "绣春长刀", alt: "Q · 绣春长刀（左键三连斩 / 右键重劈破甲）" })\n  ].join(""));',
        "Add Slot Q Long Saber card to HUD arsenal bar",
    )
    html = must_replace(
        html,
        '  const baseAmmoReserveEl = root.querySelector(".h-ammo-r");\n  const baseCueEl = root.querySelector(".h-cue");',
        '  const baseAmmoNumEl = root.querySelector(".h-ammo-n");\n  const baseAmmoReserveEl = root.querySelector(".h-ammo-r");\n  const baseCueEl = root.querySelector(".h-cue");',
        "Grab baseAmmoNumEl reference for melee HUD readout",
    )
    html = must_replace(
        html,
        '        const empty = sl.isThrowable ? (sl.ammo <= 0) : ((sl.ammo + sl.reserve) <= 0);',
        '        const empty = sl.isMelee ? false : sl.isThrowable ? (sl.ammo <= 0) : ((sl.ammo + sl.reserve) <= 0);',
        "Keep Long Saber slot active in HUD arsenal strip",
    )
    html = must_replace(
        html,
        '      // 手持手雷时优化右下角原版弹药区的提示词显示\n      if (w.isThrowable) {',
        '      // 手持长刀或手雷时优化右下角弹药区显示\n      if (w.isMelee) {\n'
        '        if (baseAmmoNumEl) baseAmmoNumEl.textContent = "利刃";\n'
        '        if (baseAmmoReserveEl) baseAmmoReserveEl.textContent = "冷兵破甲 · ∞";\n'
        '        if (baseCueEl) {\n'
        '          baseCueEl.textContent = "左键三连斩 · 右键重劈破甲";\n'
        '          baseCueEl.className = "h-cue on";\n'
        '        }\n'
        '      } else if (w.isThrowable) {',
        "Show melee cue & infinite blade indicator in HUD",
    )
    html = must_replace(
        html,
        '      const isReloading = !w.isThrowable && w.state === "reloading" && G.player && G.player.alive;',
        '      const isReloading = !w.isThrowable && !w.isMelee && w.state === "reloading" && G.player && G.player.alive;',
        "Hide reload bar when melee saber is active",
    )

    html = must_replace(
        html,
        'const needAmmo = w && w.slots && w.slots.some(sl => !sl.isThrowable && sl.reserve < (sl.reserveMax || 180));',
        'const needAmmo = w && w.slots && w.slots.some(sl => !sl.isThrowable && !sl.isMelee && sl.reserve < (sl.reserveMax || 180));',
        "Skip melee slot in supply crate needAmmo check",
    )

    # 3E-7. Upgrade Ming Cavalry Squadrons: larger numbers, high gallop mobility, aggressive melee focus
    html = must_replace(
        html,
        'poolGulls:10,poolHounds:8,maxWrecks:5,maxBolts:32',
        'poolGulls:18,poolHounds:18,maxWrecks:6,maxBolts:32',
        "Expand cavalry enemy pools",
    )
    html = must_replace(
        html,
        'maxAlive:11,spawnStagger:.85,spawnFar:18,pursuitEvery:7,pursuitMinAlive:4,pursuitExtra:5',
        'maxAlive:20,spawnStagger:.45,spawnFar:16,pursuitEvery:5.5,pursuitMinAlive:8,pursuitExtra:10',
        "Expand cavalry wave concurrency & pursuit squadron size",
    )
    html = must_replace(
        html,
        'var Kv={hp:140,shotDamage:5,burst:4,burstGap:.11,telegraph:.5,cooldown:[1.8,3],runSpeed:4.5,stalkSpeed:2,patrolSpeed:1.5,accel:7,turnRate:2.5,rangeMin:8,rangeMax:18,spreadFar:.12,spreadNear:.045,lungeRange:3,lungeDamage:15,lungeCooldown:3.5,lungeSpeed:9.5,replan:.6,smokeBelow:.4}',
        'var Kv={hp:135,shotDamage:3,burst:1,burstGap:.16,telegraph:.35,cooldown:[4.2,6.2],runSpeed:8.8,stalkSpeed:5.4,patrolSpeed:3.8,accel:14.5,turnRate:4.2,rangeMin:1.8,rangeMax:5.6,spreadFar:.14,spreadNear:.06,lungeRange:9.5,lungeDamage:26,lungeCooldown:1.55,lungeSpeed:14.2,replan:.42,smokeBelow:.4}',
        "Overhaul hound (Sabre Cavalry) speed & melee charge lethality",
    )
    html = must_replace(
        html,
        'K<1.35&&D.alive&&(D.damage(Gt.lungeDamage,m.pos)',
        'K<2.35&&D.alive&&(D.damage(Gt.lungeDamage,m.pos)',
        "Widen mounted cavalry saber lunge hit reach",
    )
    html = must_replace(
        html,
        'var Zv={hp:45,boltDamage:7,boltSpeed:70,burst:3,burstGap:.12,telegraph:.55,cooldown:[1.9,3.3],rangeMin:12,rangeMax:25,altMin:4,altMax:8,maxSpeed:8,patrolSpeed:3,accel:11,spreadFar:.065,spreadNear:.018,fireRange:42,explodeRadius:3,explodeDamage:30}',
        'var Zv={hp:68,boltDamage:4,boltSpeed:70,burst:1,burstGap:.18,telegraph:.45,cooldown:[3.8,5.6],rangeMin:2.4,rangeMax:8.2,altMin:4,altMax:8,maxSpeed:11.6,patrolSpeed:5.6,accel:18,spreadFar:.09,spreadNear:.04,fireRange:15,explodeRadius:3,explodeDamage:24}',
        "Overhaul gull (Lancer Cavalry) speed, flanking aggressiveness & melee focus",
    )
    html = must_replace(
        html,
        'initialList=s&&s.chapter===2?["gull","gull","spider","spider","sniper","hound"]:["gull","gull","hound","spider"];',
        'initialList=s&&s.chapter===2?["hound","gull","hound","gull","hound","gull","shield","sniper","spider","hound"]:["hound","gull","hound","gull","hound","gull","hound","gull","spider","hound"];',
        "Multiply initial patrol cavalry squadron sizes",
    )
    html = must_replace(
        html,
        'let Y=s&&s.chapter===2?(P===0?["gull","spider","shield","sniper","spider","hound"]:["gull","spider","sniper"]):(P===0?["gull","gull","spider","hound","spider"]:P===1?["gull","gull","sniper","hound","spider","spider"]:["gull","gull","shield","sniper","hound","spider","spider"]);',
        'let Y=s&&s.chapter===2?(P===0?["hound","gull","hound","gull","hound","shield","sniper","spider","gull","hound"]:["hound","gull","hound","gull","hound","sniper","spider","gull"]):(P===0?["hound","gull","hound","gull","hound","gull","spider","hound","gull","spider"]:P===1?["hound","gull","hound","gull","hound","gull","sniper","hound","gull","spider","hound"]:["hound","gull","hound","gull","hound","gull","shield","sniper","hound","gull","spider","hound"]);',
        "Multiply objective wave cavalry squadron sizes",
    )

    # 3F. Expose upstream hard-surface & procedural CAD helpers so Ming weapons/enemies use AAA geometry + sculpted hands
    if "function createPPKArsenal(G, basePac9, helpers) {" in html:
        html = html.replace(
            "function createPPKArsenal(G, basePac9, helpers) {",
            "function createPPKArsenal(G, basePac9, helpers) { window.__PPK_HELPERS = helpers;",
            1,
        )
    else:
        print("WARN: createPPKArsenal helper hook not found")
    if "function createPPKEnemies(G, baseEnemies, cad) {" in html:
        html = html.replace(
            "function createPPKEnemies(G, baseEnemies, cad) {",
            "function createPPKEnemies(G, baseEnemies, cad) { window.__PPK_ENEMY_HELPERS = cad;",
            1,
        )
    else:
        print("WARN: createPPKEnemies helper hook not found")

    boot_hook = """
// === LATE MING TOTAL CONVERSION MODULES ===
""" + "\n".join([loaders_js, asset_loader_js, narrative_js, world_js, enemies_js, weapons_js, audio_js, relic_js, input_guard_js, mobile_js, demo_js]) + """
function __bootMingConversion() {
  const G = window.__G;
  if (!G || !G.scene || !G.events || !G.level) {
    setTimeout(__bootMingConversion, 120);
    return;
  }
  window.__MING_GAME__ = G;
  try { window.initMingAssetLoader(G); } catch (e) { console.warn("[ming] asset loader error:", e); }
  try { window.installMingWorldDress(G); } catch (e) { console.warn("[ming] world dress error:", e); }
  try { window.installMingEnemies(G); } catch (e) { console.warn("[ming] enemies error:", e); }
  try { window.installMingWeapons(G); } catch (e) { console.warn("[ming] weapons error:", e); }
  try { window.installMingAudioScore(G); } catch (e) { console.warn("[ming] audio score error:", e); }
  try { window.installMingRelicUI(G); } catch (e) { console.warn("[ming] relic ui error:", e); }
  try { window.installMingInputGuard(G); } catch (e) { console.warn("[ming] input guard error:", e); }
  try { window.installMingMobileControls(G); } catch (e) { console.warn("[ming] mobile controls error:", e); }
  try { window.installMingDemoDriver(G); } catch (e) { console.warn("[ming] demo driver error:", e); }
}
QC().then(() => setTimeout(__bootMingConversion, 80)).catch(i => bM(i && i.stack || i));
"""

    target_boot = "QC().catch(i=>bM(i&&i.stack||i));})();"
    if target_boot not in html:
        raise RuntimeError("Could not locate QC().catch(...) bottom bootstrap in upstream HTML")
    html = html.replace(target_boot, boot_hook + "\n})();", 1)

    html = must_replace(
        html,
        '<h1 class="m-word">孤城残雪<span class="m-subtitle">崇祯十七年</span></h1>',
        '<h1 class="m-word">孤城残雪<span class="m-subtitle">崇祯十七年</span></h1>\n'
        '        <div class="m-repo-bar"><span>GitHub 仓库：</span><a href="https://github.com/ShowiBin/gucheng-canxue" target="_blank" rel="noopener">https://github.com/ShowiBin/gucheng-canxue</a></div>',
        "Add GitHub repository link badge to home screen menu",
    )

    # 4. Write index.html & dist/gucheng-canxue-aaa.html
    OUT_INDEX.write_text(html, encoding="utf-8")
    DIST_OUT.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(OUT_INDEX, DIST_OUT)

    # 5. Audit leftover sci-fi strings
    leftover_checks = ["ppk港区", "四号泊位", "深水中枢", "船坞总装厂", "深渊地热环站", "ppk突击小队", "火麒麟", "ppk渊龙", "ppk巨像", "导弹巢已被摧毁", "咽喉聚变核心暴露", "地热激光形态", "超载护盾"]
    found_leftovers = [kw for kw in leftover_checks if kw in html]
    print(f"Built {OUT_INDEX} ({OUT_INDEX.stat().st_size:,} bytes) & {DIST_OUT}")
    print(f"Leftover sci-fi check: {found_leftovers if found_leftovers else 'CLEAN (0 leftovers)'}")


if __name__ == "__main__":
    main()
