🌐 [English](README.md) | **简体中文**

<div align="center">

# 🎮 TV MiniGames 33 · 电视手柄小游戏合集

**专为安卓电视 / TV 盒子打造的 33 款离线手柄小游戏合集 · 开源可二次定制封装框架**

[![Platform](https://img.shields.io/badge/Platform-Android%20TV%20%7C%20Android%207.0%2B-brightgreen)](https://github.com/sunff2050/tv-minigames-33)
[![Resolution](https://img.shields.io/badge/Screen-1920%C3%971080%20FullHD-blue)](https://github.com/sunff2050/tv-minigames-33)
[![Games](https://img.shields.io/badge/Games-33%20Offline-orange)](https://github.com/sunff2050/tv-minigames-33)
[![Version](https://img.shields.io/badge/Version-v1.3.4%20(vc11)-purple)](https://github.com/sunff2050/tv-minigames-33/releases/latest)
[![License](https://img.shields.io/badge/Wrapper%20License-MIT-yellow)](LICENSE)

**[📥 一键下载官方签名 APK（v1.3.4）](https://github.com/sunff2050/tv-minigames-33/releases/download/v1.3.4/tv-minigames-33-v1.3.4.apk)** · **[📦 全部 Releases](https://github.com/sunff2050/tv-minigames-33/releases)**

</div>

---

## ✨ 这是什么？

**TV MiniGames 33（小游戏合集）** 是一套面向低端安卓电视 / 电视盒子的开源手柄游戏合集与自研游戏容器工程。项目以公开网页游戏原型为基础，经过**深度自研二次开发、渲染管线重构与安卓大屏/手柄专项适配**，内置 **33 款精品离线小游戏**，现已独立演进为适配低算力盒子的完整作品。

它既是一个**装上就能玩的成熟电视游戏应用**，也是一个**专门方便开发者 Fork 后做二次定制开发（二次封装、换皮、加游戏、接自己的账号/积分/广告系统）的开源底座**。

### 🎯 核心亮点

- **📺 真·电视大屏原生体验**：横屏 1920×1080 全屏铺满；17 款竖屏游戏居中显示，左右两侧自动配上高清中文玩法与按键说明书，绝不拉伸变形。
- **🕹 手柄 & 红外遥控器双支持**：无需鼠标触屏！针对手柄按键做了统一契约重映射（B 键绝不乱弹菜单、SELECT 换卡换种子、START 呼出菜单），并兼容红外遥控器的方向键 / OK / 菜单 / 返回键。
- **⚡ 卡顿专项治理**：针对低端电视盒子（如 RK3566 四核）的 WebView 软件渲染瓶颈做了渲染管线优化，池塘塔防等重度场景实测帧率大幅提升（详见下文实测数据）。
- **🔌 完全离线、零联网权限、零广告**：应用 **不声明 `INTERNET` 网络权限**，所有 33 款游戏资源与音效均内置在 APK 中，断网也能畅玩，没有任何广告 SDK。
- **🧩 模块化易二次开发**：原生外壳为**纯 Java（10 个核心类）**，游戏层为**纯静态 HTML/CSS/JS**，无需 NDK、无需复杂前端构建链。加一款新游戏只需放进目录 + 加一行配置，大厅自动分页、自动生成说明书卡片。

---

## 📱 支持平台与运行形态

| 运行平台 | 支持情况 | 说明 |
| :--- | :--- | :--- |
| **Android TV / 安卓电视盒子**（推荐） | ⭐⭐⭐⭐⭐ 原生主打 | 专为无触摸屏 + 手柄/红外遥控器 + 1080p 横屏电视设计（已在 RK3566 / Android 11 真机逐款验证）。 |
| **PC（Windows / macOS / Linux）** | ✅ 两种方式 | ① 用 Android Studio 电视模拟器或安卓模拟器直接运行 APK；② **免安装直接玩网页版**：`app/src/main/assets/games/` 下每款游戏都是纯静态网页，直接用 Chrome / Edge 浏览器打开对应 `index.html` 即可游玩。 |
| **普通 Android 手机 / 平板** | ✅ 可安装运行 | APK 可直接安装（minSdk 24 / Android 7.0 及以上）。本工程主攻手柄/遥控交互，触屏用户建议主要将其作为二次开发底座，自行扩展触屏控件。 |

---

## 🖼 实机效果与功能展示

以下是 1080p 真机实拍（非设计稿）：

| START 暂停菜单（继续/重开/回大厅） | 塔防守护战手柄实战 |
| :---: | :---: |
| <img src="screenshots/menu_overlay.jpg" width="440"/> | <img src="screenshots/pondtd_stress.jpg" width="440"/> |

| 花园塔防手柄操作 + 专属映射 | 池塘小镇建造手柄黄框选地 |
| :---: | :---: |
| <img src="screenshots/gardtd_pad.jpg" width="440"/> | <img src="screenshots/town_pad.jpg" width="440"/> |

### 🚀 流畅度实测对比（RK3566 电视盒子真机采样）

针对盒子 WebView 软件绘制瓶颈，对绘制滤镜、文字排版、背景重绘与特效频率做了针对性优化，部分代表游戏实测平均帧率变化：

| 游戏 | 优化前 (fps) | 优化后 (fps) | 优化手段摘要 |
| :--- | :---: | :---: | :--- |
| **池塘塔防（虫潮 3 倍速压测最差窗口）** | **29.9** | **42.1**（帧间隔中位数回 16.6ms） | 移除高开销 `ctx.filter` 亮度滤镜改为光环绘制、金币飞行动画并发限流、刷新请求合并到渲染帧前 |
| **贪吃蛇 snake（v1.3.4 WebGL 批量渲染改造）** | **8.8–10.6** | **55.40**（play 均值，约 5.3–6.5 倍） | 单 WebGL 画布批量绘制世界+UI、空间网格碰撞检测，保留原版画风 |
| 五子棋 `gomoku` | 11.5 | 46.3 | 减少无效重绘与文字测量 |
| 四轨音乐 `beat` | 4.9 | 18.7 | 视口高度单位修正（dvh→vh）与画布重绘优化 |
| 青蛙射箭 `archer` | 6.2 | 13.7 | 绘制路径与静态元素缓存 |
| 麻将连连看 `tiles` | 6.1 | 15.2 | 芦苇背景离屏缓存 + 文字绘制优化 |
| 宇宙弹珠 `cospin` | 12.8 | 22.2 | 渲染循环精简 |

> 诚实说明：受低端盒子 WebView 软件光栅化限制，个别重度特效游戏（如 `neon`、`word`、`metro`、`deep` 等）帧率仍有提升空间，欢迎社区 PR 一起优化！

---

## 🎯 33 款游戏全图鉴（分类 + 实拍 + 操作说明）

33 款游戏按玩法分为 **7 大类**。每款都标注了屏幕模式、玩法特色和专属按键（以下操作均在真机用同键码注入逐款验证通过）：

**分类目录：**

  - [1. 竞速与飞行（4 款）](#cat-1)
  - [2. 动作冒险与平台闯关（6 款）](#cat-2)
  - [3. 跑酷与音乐节奏（5 款）](#cat-3)
  - [4. 街机弹珠与游艺（5 款）](#cat-4)
  - [5. 棋类与休闲益智（7 款）](#cat-5)
  - [6. 塔防、建造与模拟（4 款）](#cat-6)
  - [7. 吞噬与 IO 竞技（2 款）](#cat-7)

<a id="cat-1"></a>
### 1. 竞速与飞行（4 款）

速度感拉满的横屏竞速与空战飞行：漂移攒氮气、检查点限时冲刺、俯仰穿环，全部支持方向键/摇杆直接操控，画面全屏铺满 1080p。

| 真机实拍 | 游戏与屏幕模式 | 玩法特色 | 专属手柄操作说明 |
| :--- | :--- | :--- | :--- |
| <img src="screenshots/03_racer.jpg" width="300" alt="霓虹赛车实拍"/> | **霓虹赛车**<br>`racer` · 横屏（全屏铺满） | 限时冲检查点，漂移攒氮气加速 | 方向键：转向、油门与刹车<br>A/OK：开局 / 比赛中漂移（按住）<br>X/Y/LB/RB：氮气加速<br>B：刹车    SELECT：开局确认<br>倒计时归零按得分结算 |
| <img src="screenshots/06_drift.jpg" width="300" alt="漂移赛车实拍"/> | **漂移赛车**<br>`drift` · 横屏（全屏铺满） | 三圈环道赛，甩尾漂移攒高分 | 上油门  下刹车  左右转向<br>A/OK：开局/重开，赛中手刹漂移<br>X/Y/LB/RB：氮气加速<br>B：复位车辆（跑偏时按）<br>跑完 3 圈按名次与漂移分结算 |
| <img src="screenshots/22_neon.jpg" width="300" alt="NEON RUSH实拍"/> | **NEON RUSH**<br>`neon` · 横屏（全屏铺满） | 俯视视角霓虹赛道，冲线争前三名 | 左右转向   上油门   下刹车<br>A/OK：开局 / 赛中按住冲刺<br>X / Y / B（按住）：加速冲刺<br>冲过终点线按用时名次结算<br>漂移过弯攒氮气冲刺 |
| <img src="screenshots/08_pilot.jpg" width="300" alt="穿环飞行实拍"/> | **穿环飞行**<br>`pilot` · 横屏（全屏铺满） | 驾驶螺旋桨机连穿金环得分 | 方向键/摇杆：俯仰与转向穿环<br>X：加油门    Y：减油门减速<br>B：拉起机头爬升<br>A/OK：暂停恢复 / 坠机后重开<br>穿环加分，坠地后结算发金币 |

---

<a id="cat-2"></a>
### 2. 动作冒险与平台闯关（6 款）

拳脚格斗、八 Boss 像素平台闯关、跳荷叶攀高、藤条摆荡送货、看风射箭、深海潜航寻宝——强调即时反应与连招配合，X/Y/LB/RB 多键位分工明确。

| 真机实拍 | 游戏与屏幕模式 | 玩法特色 | 专属手柄操作说明 |
| :--- | :--- | :--- | :--- |
| <img src="screenshots/05_fighter.jpg" width="300" alt="青蛙格斗实拍"/> | **青蛙格斗**<br>`fighter` · 横屏（全屏铺满） | 三局两胜格斗，拳脚组合击败对手 | 左右移动  上跳  下防<br>A/OK：轻拳（标题结算时开局）<br>X 踢腿  Y 重拳  LB/RB 重踢<br>B：格挡防御<br>SELECT：开局 / 再赛一场 |
| <img src="screenshots/25_doge.jpg" width="300" alt="柴犬侠：决战要塞实拍"/> | **柴犬侠：决战要塞**<br>`doge` · 横屏（全屏铺满） | 像素平台闯关，击败八Boss夺武器 | 左右移动   上：跳跃<br>A/OK：跳跃（菜单时确认）<br>X / B：射击主武器<br>Y/RB 下一武器  LB/SELECT 上一<br>击败 Boss 夺武器逐关推进 |
| <img src="screenshots/11_leap.jpg" width="300" alt="青蛙跃莲实拍"/> | **青蛙跃莲**<br>`leap` · 竖屏（两侧说明书） | 左右跳荷叶向上攀高，踩怪射气球 | 左右（按住）：空中左右漂移<br>A/OK：射击 / 标题结算时开局<br>X / B：射击气球与怪物<br>连续落在荷叶上自动向上跳<br>落水后按高度与得分结算 |
| <img src="screenshots/33_vine.jpg" width="300" alt="青蛙荡秋千送货实拍"/> | **青蛙荡秋千送货**<br>`vine` · 横屏（全屏铺满） | 荡藤条赶时间，把包裹送进村 | 按住 A/OK：勾住藤条摆荡<br>松开 A/OK：飞出荡向下一根<br>左右：调整摆荡与飞行方向<br>X / B：也可勾住与松开藤条<br>限时内送达越多户分越高 |
| <img src="screenshots/15_archer.jpg" width="300" alt="青蛙射箭实拍"/> | **青蛙射箭**<br>`archer` · 横屏（全屏铺满） | 调角度力度拉弓射靶，看风闯关 | 上下：调角度   左右：调力度<br>A/OK / X / B：放箭与开局<br>瞄准环心加分多，注意风向<br>每关 6 支箭用完按环分结算<br>过关后按 A 进入下一关 |
| <img src="screenshots/09_deep.jpg" width="300" alt="深海寻宝实拍"/> | **深海寻宝**<br>`deep` · 竖屏（两侧说明书） | 潜航捡金币宝箱，小心水雷缺氧 | 方向键：潜艇四向潜行<br>A/OK：开局下潜 / 重开<br>X / B / LB / RB：声呐探宝<br>捡金币宝箱加分，气泡补氧<br>氧气耗尽艇损后按分数结算 |

---

<a id="cat-3"></a>
### 3. 跑酷与音乐节奏（5 款）

三车道跑酷换道、下坡滑雪连跳、旋转圆盘跳塔、四轨音乐踩点。方向键为主、A/X/B 辅助跳滑，节奏游戏支持肩键轨道击键。

| 真机实拍 | 游戏与屏幕模式 | 玩法特色 | 专属手柄操作说明 |
| :--- | :--- | :--- | :--- |
| <img src="screenshots/10_run.jpg" width="300" alt="神庙跑酷实拍"/> | **神庙跑酷**<br>`run` · 竖屏（两侧说明书） | 三车道跑酷转弯，跳跃下滑躲障碍 | 左右换道  上跳  下滑<br>A/OK：开局重开 / 奔跑中跳跃<br>X：跳跃    B：下滑躲避<br>看路标提前左右转弯<br>漏转弯或被抓按距离结算 |
| <img src="screenshots/29_metro.jpg" width="300" alt="地铁青蛙跑酷实拍"/> | **地铁青蛙跑酷**<br>`metro` · 竖屏（两侧说明书） | 三车道闪避列车，跳滑攒金币 | 左/右换道  上跳  下滑铲<br>A/OK：开局/再来 / 奔跑中跳跃<br>X：跳跃    B：下滑铲<br>吃金币躲列车跑得越远分越高<br>撞停后按距离与金币结算 |
| <img src="screenshots/30_ski.jpg" width="300" alt="滑雪冲刺实拍"/> | **滑雪冲刺**<br>`ski` · 竖屏（两侧说明书） | 下坡滑雪攒连跳，空中翻越得分 | A/OK：开始下滑（开局界面）<br>上 / Y / A：滑行中跳跃<br>X 或 B（按住）：加速冲刺<br>腾空翻越障碍得分更高<br>摔倒三次或到坡底按分数结算 |
| <img src="screenshots/18_helix.jpg" width="300" alt="旋转跳塔实拍"/> | **旋转跳塔**<br>`helix` · 竖屏（两侧说明书） | 旋转圆盘让青蛙穿缺口往下跳 | 左右（按住）：旋转圆盘塔<br>A/OK：开始 / 下一关 / 重玩<br>X：暂停 / 继续<br>对准缺口连跳可砸碎平台<br>踩到红区按已下塔层结算 |
| <img src="screenshots/24_beat.jpg" width="300" alt="四轨音乐节奏实拍"/> | **四轨音乐节奏**<br>`beat` · 横屏（全屏铺满） | 四轨音符踩点连击，冲最高精度 | 左/下/上/右：四条轨道击键<br>X 第2轨   Y/B 第3轨<br>LB 第1轨  RB 第4轨<br>A/OK：开始演奏 / 再来一曲<br>音符落到判定线瞬间按得分 |

---

<a id="cat-4"></a>
### 4. 街机弹珠与游艺（5 款）

街机厅经典玩法集合：双弹珠台（含宇宙版）、打砖块、抓娃娃机与图鉴收集、炮台捕鱼。支持 LB/RB 左右挡板与蓄力发射。

| 真机实拍 | 游戏与屏幕模式 | 玩法特色 | 专属手柄操作说明 |
| :--- | :--- | :--- | :--- |
| <img src="screenshots/02_pinball.jpg" width="300" alt="弹珠台实拍"/> | **弹珠台**<br>`pinball` · 竖屏（两侧说明书） | 左右挡板接球，蓄力发射冲高倍分 | 左/右、LB/RB 或 X/Y：左右挡板<br>A/OK 或 B：按住蓄力松开发射<br>下键：辅助蓄力发射<br>SELECT：开局 / 发球<br>3 颗球用完按得分结算 |
| <img src="screenshots/31_cospin.jpg" width="300" alt="宇宙弹珠台实拍"/> | **宇宙弹珠台**<br>`cospin` · 竖屏（两侧说明书） | 太空主题弹珠台，三连挡板射球 | 左 / 右（或 LB/RB）：两侧挡板<br>A/OK 或 B：按住蓄力松开发射<br>下键：辅助蓄力发射<br>撞目标攒连击倍率与特殊奖励<br>3 颗球用完按得分结算 |
| <img src="screenshots/14_bricks.jpg" width="300" alt="打砖块实拍"/> | **打砖块**<br>`bricks` · 竖屏（两侧说明书） | 挡板接球消砖块，三命挑战更高关 | 左右或 LB/RB：移动挡板接球<br>A/OK：发球 / 激光射击 / 开局<br>X / B：也可发球与射击<br>清完砖块自动下一关<br>3 颗球用完按总分结算 |
| <img src="screenshots/19_claw.jpg" width="300" alt="抓娃娃机实拍"/> | **抓娃娃机**<br>`claw` · 竖屏（两侧说明书） | 移动抓臂对准娃娃堆，下爪抓奖品 | 上下左右：移动天车对准娃娃<br>A/OK 或 Y：下爪抓取 / 开局<br>X 或 SELECT：打开/关闭图鉴<br>B：关闭图鉴展示柜<br>10 枚机币用完按抓中数结算 |
| <img src="screenshots/16_fishing.jpg" width="300" alt="池塘捕鱼实拍"/> | **池塘捕鱼**<br>`fishing` · 横屏（全屏铺满） | 转炮撒网捕鱼，鱼越大赏金越高 | 左右：旋转炮台瞄准方向<br>A/OK / X / B：开炮撒网捕鱼<br>上/下 或 SELECT：调炮台倍率<br>60 秒或捕满 40 条结算<br>鱼越大赏金与得分越高 |

---

<a id="cat-5"></a>
### 5. 棋类与休闲益智（7 款）

全家老小都能上手的慢节奏益智区：五子棋（带 AI 提示/悔棋）、井字棋连胜闯关、宝石三消、合成大西瓜、麻将连连看、泡泡龙与找单词。内置光标选格，无触屏也能精准操作。

| 真机实拍 | 游戏与屏幕模式 | 玩法特色 | 专属手柄操作说明 |
| :--- | :--- | :--- | :--- |
| <img src="screenshots/01_gomoku.jpg" width="300" alt="五子棋实拍"/> | **五子棋**<br>`gomoku` · 竖屏（两侧说明书） | 方向键选格落子，先连成五子获胜 | 方向键：移动光标选格（可长按）<br>A/OK：落子 / 开局再来一局<br>X：提示一步    Y：悔棋<br>LB / RB / SELECT：切换关卡<br>B：悔棋（不弹菜单） |
| <img src="screenshots/27_ttt.jpg" width="300" alt="井字棋进阶实拍"/> | **井字棋进阶**<br>`ttt` · 竖屏（两侧说明书） | 连环对战井字棋，连胜攒星 | 方向键：移动棋盘光标<br>A/OK：落子 / 开局 / 下一位对手<br>X：提示一步    Y：悔棋<br>先连成三子获胜，平局也得分<br>连胜越多倍率与星数越高 |
| <img src="screenshots/12_gems.jpg" width="300" alt="宝石三消实拍"/> | **宝石三消**<br>`gems` · 竖屏（两侧说明书） | 交换相邻宝石三连消除过关 | 方向键：移动棋盘光标（可长按）<br>A/OK：选宝石，再选相邻交换<br>X / SELECT：提示可消的一步<br>提示会标出可交换的位置<br>步数用完按是否达标结算 |
| <img src="screenshots/13_merge.jpg" width="300" alt="合成大西瓜实拍"/> | **合成大西瓜**<br>`merge` · 竖屏（两侧说明书） | 左右瞄准投水果，同级碰合成更大 | 左 / 右：左右移动瞄准位置<br>A/OK 或 B：投下水果（可开局）<br>X 或 下键：也可投下水果<br>同级水果相碰合成更大<br>堆过警戒线后按总分结算 |
| <img src="screenshots/20_tiles.jpg" width="300" alt="麻将连连看实拍"/> | **麻将连连看**<br>`tiles` · 竖屏（两侧说明书） | 配对相同自由牌，清空牌堆赢星星 | 方向键：移动牌面高亮框<br>A/OK：配对消除 / 开局 / 下一局<br>X 或 SELECT：提示一对<br>Y：撤销一步   B：洗牌重排<br>无牌可消时 A 自动洗牌 |
| <img src="screenshots/04_bubble.jpg" width="300" alt="泡泡龙实拍"/> | **泡泡龙**<br>`bubble` · 横屏（全屏铺满） | 瞄准发射泡泡球，三消清台冲关 | 左 / 右（按住）：旋转瞄准炮台<br>A/OK：发射泡泡球<br>X / SELECT：交换当前与下一球<br>Y 或 B：也可换球<br>消除过关，触顶结算发金币 |
| <img src="screenshots/28_word.jpg" width="300" alt="字母方阵找单词实拍"/> | **字母方阵找单词**<br>`word` · 竖屏（两侧说明书） | 字母网里圈英文单词，限时过关 | 方向键：移动字母（可长按）<br>A/OK：选定起终点确认单词<br>X 或 SELECT：提示一个单词<br>B：取消当前字母连线<br>找全提示单词过关进下一关 |

---

<a id="cat-6"></a>
### 6. 塔防、建造与模拟（4 款）

重点手柄深度优化区：方向键移动高亮黄框/菜园格、A 键放置、SELECT 切换卡牌或工具、肩键调整倍率与种子顺序，把原本需要鼠标的塔防建造改成了纯手柄流畅操作；另有硬核推力姿态模拟的飞船对接。

| 真机实拍 | 游戏与屏幕模式 | 玩法特色 | 专属手柄操作说明 |
| :--- | :--- | :--- | :--- |
| <img src="screenshots/21_pondtd.jpg" width="300" alt="池塘塔防实拍"/> | **池塘塔防**<br>`pondtd` · 横屏（全屏铺满） | 地图布防青蛙炮台，拦截虫群保荷叶 | 方向键：移动黄框选格（16×12）<br>SELECT 或 X：换选炮台卡<br>A/OK：建塔；对准已有塔看详情<br>Y：升级本格塔  B：取消/关窗<br>LB：发虫潮  RB：切 1/2/3 倍速 |
| <img src="screenshots/23_gardtd.jpg" width="300" alt="花园植物塔防实拍"/> | **花园植物塔防**<br>`gardtd` · 横屏（全屏铺满） | 收阳光种植物炮台，守住花园小院 | 方向键：移动菜园格（可长按）<br>A/OK：开局 / 种下选中植物<br>SELECT/X/RB 下一种子 LB 上一<br>Y：一键收集所有阳光<br>B：取消选种子 / 关弹窗 |
| <img src="screenshots/32_town.jpg" width="300" alt="池塘小镇建造实拍"/> | **池塘小镇建造**<br>`town` · 横屏（全屏铺满） | 60 秒自由盖房，让小镇兴旺 | 方向键：移动黄框选地（10×10）<br>SELECT/X/RB 下一工具 LB 上一<br>A/OK：放置当前建筑或道路<br>Y：切推土机（再按 A 拆除）<br>B：暂停 / 继续小镇时间 |
| <img src="screenshots/07_dock.jpg" width="300" alt="飞船对接实拍"/> | **飞船对接**<br>`dock` · 竖屏（两侧说明书） | 微调推力姿态，低速对接空间站 | 上下前后推力  左右平移<br>A/OK：开始 / 重试 / 下一关<br>LB/RB 或 Y：旋转姿态<br>X：刹车减速   B：向下微调<br>SELECT：菜单选关切换 |

---

<a id="cat-7"></a>
### 7. 吞噬与 IO 竞技（2 款）

快节奏单局对抗：90 秒黑洞吞噬成长争排名、与 AI 蛇抢食拼长度活到最后。适合快速来一局的合家欢对战氛围。

| 真机实拍 | 游戏与屏幕模式 | 玩法特色 | 专属手柄操作说明 |
| :--- | :--- | :--- | :--- |
| <img src="screenshots/17_hole.jpg" width="300" alt="黑洞大作战实拍"/> | **黑洞大作战**<br>`hole` · 横屏（全屏铺满） | 90 秒吞万物长大，争做最大黑洞 | 方向键/摇杆（按住）：移动黑洞<br>A/OK：开局 / 暂停后继续<br>先吞小物件变大再吞大物件<br>按方向移动即退出自动演示<br>90 秒结束按大小排名结算 |
| <img src="screenshots/26_snake.jpg" width="300" alt="贪吃蛇竞技场实拍"/> | **贪吃蛇竞技场**<br>`snake` · 横屏（全屏铺满） | 与AI蛇抢食拼长，活到最后 | 方向键：四向转向（不可掉头）<br>A/OK：开始 / 再来一局<br>X 或 B：加速冲刺（掉长度）<br>与 AI 蛇抢食拼长活到最后<br>按长度、击杀与名次结算 |

---

## 🕹 全局手柄与遥控器操作契约

### 1. 统一按键设计原则

- **A / OK**：确认、开始、主动作（射击/跳跃/落子/建造）。
- **B**：**纯游戏内操作（如取消、格挡、下滑、射击），局内绝不弹菜单！**（只有在大厅卡片上按 B 才是返回/退出大厅）。
- **X / Y / LB / RB**：各游戏专属进阶操作（提示、升级、换卡、发波、氮气、倍速等）。
- **SELECT（Back/View 键）**：游戏内负责**切换类设置**（换塔防卡牌、换种子、换工具、换关、换炮台倍率）；在菜单弹窗内等价于**确认**。
- **START（或遥控器 MENU 键）**：游戏内打开/关闭原生暂停菜单（**继续游戏 / 重新开始 / 返回大厅**）；菜单内用方向键选、A/SELECT 确认、B/START 关菜单继续。
- **遥控器 BACK（返回键）**：游戏内同样呼出菜单（不会误直接闪退丢进度）；大厅内退出合集。

### 2. 大厅操作说明

| 按键 | 大厅中的作用 |
| :--- | :--- |
| 方向键 / 左摇杆 | 移动游戏卡片焦点（3 列网格，左右到头自动跨页）；第一行按「上」进入顶部玩家/手册栏 |
| A / OK | 打开选中的游戏；在顶部栏切换玩家或打开玩法手册 |
| LB / RB（兼容键盘 PageUp/PageDown） | 上一页 / 下一页（大厅共 6 页卡片） |
| X 或 SELECT | 循环切换当前玩家（用于积分归属） |
| START / MENU | 打开**大厅玩法手册**（每页 8 款游戏规则汇总；手册内左右或 LB/RB 翻页，A/OK/B/BACK 关闭） |
| B 或 BACK | 从顶部栏退回卡片；在卡片区退出合集回到系统桌面 |

### 3. 原生键码对照（供二次开发者查阅）

| 抽象动作 | Android KeyEvent 常量（KeyCode） | 局内桥接事件名 |
| :--- | :--- | :--- |
| 方向上下左右 | `DPAD_UP/DOWN/LEFT/RIGHT`（19/20/21/22）及 `SYSTEM_NAVIGATION_*` | `"up" / "down" / "left" / "right"` |
| OK | `BUTTON_A`(96)、`DPAD_CENTER`(23)、`ENTER`(66)、`NUMPAD_ENTER`(160)、`SPACE`(62) | `"ok"` |
| B | `BUTTON_B`(97) | `"b"` |
| X | `BUTTON_X`(99) | `"x"` |
| Y | `BUTTON_Y`(100)、`TAB`(61) | `"y"` |
| LB / RB | `BUTTON_L1`(102) / `BUTTON_R1`(103)，兼容 L2/R2(104/105)、`PAGE_UP`(92)/`PAGE_DOWN`(93) | `"lb"` / `"rb"` |
| SELECT | `BUTTON_SELECT`(109) | `"sel"` |
| MANUAL（菜单/手册） | `BUTTON_START`(108)、`BUTTON_MODE`(110)、`KEYCODE_MENU`(82) | 原生层拦截弹菜单（大厅为开手册） |
| BACK | `KEYCODE_BACK`(4) | 游戏内弹菜单 / 大厅返回 |

音量加减与静音键直接放行给系统处理，不会被游戏拦截。

---

## 📥 下载与安装

### 直接安装签名 APK（最快）

1. 点击下载 **[tv-minigames-33-v1.3.4.apk](https://github.com/sunff2050/tv-minigames-33/releases/download/v1.3.4/tv-minigames-33-v1.3.4.apk)**（也可在 [Releases 页面](https://github.com/sunff2050/tv-minigames-33/releases) 获取最新版）。
2. 校验包完整性：
   - 文件大小：**4,335,055 字节（约 4.33 MB）**
   - MD5：`f241d76e484081fc4034c9960f228c45`
3. 安装到电视/盒子（任选其一）：
   - **U 盘安装**：把 APK 拷进 U 盘插到电视 USB 口，用电视自带文件管理器打开安装（需允许「未知来源应用安装」）。
   - **ADB 安装**（开发者推荐）：
     ```bash
     adb connect <电视盒子IP>:5555
     adb install -r tv-minigames-33-v1.3.4.apk
     ```
   - 若部分电视桌面不显示新装应用图标，可用命令直接拉起：
     `adb shell am start -n com.family.minigames/.MainActivity`

**应用信息**：包名 `com.family.minigames` · 版本 `1.3.4 (versionCode 11)` · minSdk 24（Android 7.0）· targetSdk 34（Android 14）· 纯 Java 无第三方原生依赖。

---

## 🛠 二次定制开发指南（Fork 友好）

本仓库专门面向**希望快速做出自己品牌电视游戏合集**的开发者设计，二次开发门槛极低。

### 1. 环境要求

- **JDK 17**
- **Android SDK Platform 34** 与 **Build-Tools 34.0.0**
- **Gradle 8.7**（仓库已自带官方 Gradle Wrapper，联网环境下直接运行 `gradlew` / `gradlew.bat` 会自动下载；也可使用本机已装的 Gradle 8.7）
- Android Gradle Plugin **8.5.2**，**无需 NDK / CMake**

> 国内网络提示：如果下载 Gradle Wrapper 发行包较慢，可先手动下载 `gradle-8.7-bin.zip` 放到 Gradle Wrapper 缓存目录，或直接用本机 `gradle` 命令构建。

### 2. 一键编译

```bash
git clone https://github.com/sunff2050/tv-minigames-33.git
cd tv-minigames-33

# 编译调试包（自带 debug 签名，可直接 adb install）
./gradlew assembleDebug        # Windows: gradlew.bat assembleDebug
```

调试包输出路径：`app/build/outputs/apk/debug/app-debug.apk`。

### 3. Release 签名发布

**方式 A（推荐，自动签名）**：在项目根目录新建 `keystore.properties`（已加入 `.gitignore`，不会被 git 提交）：

```properties
storeFile=D:/path/to/your-release.keystore
storePassword=你的库密码
keyAlias=你的别名
keyPassword=你的密钥密码
```

然后执行 `./gradlew assembleRelease`，签名成品自动生成在 `app/build/outputs/apk/release/app-release.apk`。

**方式 B（手动签名）**：不创建 `keystore.properties` 直接运行 `./gradlew assembleRelease`，再用 Android SDK 自带的 `zipalign` 与 `apksigner` 对输出 APK 签名即可。

### 4. 工程结构与核心模块

```text
tv-minigames-33/
├── app/
│   ├── build.gradle                  # 单模块配置（含可选 keystore.properties 自动签名）
│   └── src/main/
│       ├── AndroidManifest.xml       # 无 INTERNET 权限；可选与家庭外壳联动的签名级权限
│       ├── java/com/family/
│       │   ├── minigames/             # 合集原生外壳（纯 Java）
│       │   │   ├── MainActivity.java  # 大厅 Activity：全屏、方向键重复节流、摇杆导航
│       │   │   ├── HallView.java      # 自绘卡片大厅（3列×2行分页、矢量图标、玩法手册、玩家切换）
│       │   │   ├── PlayActivity.java  # 游戏容器 Activity：横竖屏布局、菜单弹窗、按键拦截分发
│       │   │   ├── PadKeys.java       # 物理键码 -> 统一语义动作映射（改键位首选文件）
│       │   │   ├── SidePanelView.java # 竖屏游戏左右两侧中文说明书绘制
│       │   │   ├── Games.java         # 33 款游戏目录与每款 5 条说明（纯 Java 数据类）
│       │   │   ├── MiniWebBridge.java # JavascriptInterface：网页结算/积分/音效调用桥
│       │   │   ├── MiniStore.java     # 本地最佳成绩、积分与偏好存储
│       │   │   ├── RewardCore.java    # 金币与积分发放规则核心
│       │   │   └── StickNav.java      # 手柄左摇杆（MotionEvent 轴）转方向导航
│       │   ├── audio/AudioKit.java    # 音效/BGM 播放工具（支持可选外壳音频服务）
│       │   ├── coins/CoinReport.java  # 可选：向外部家庭外壳广播上报金币
│       │   └── score/ScoreReport.java # 可选：向外部家庭外壳广播上报成绩
│       ├── assets/games/
│       │   ├── bridge.js              # 统一注入每款 HTML 的桥接脚本：手柄事件转发 + 各游戏专属适配
│       │   └── <游戏id>/index.html    # 33 款独立离线 HTML5 游戏（静态资源，可直接浏览器打开）
│       └── res/                      # 应用图标与字符串资源
└── screenshots/                      # README 展示用的真机压缩截图
```

### 5. 常见二次定制场景

#### ➕ 新增一款你自己的游戏（第 34 款）

1. 把你的离线网页游戏放进 `app/src/main/assets/games/mygame/`，确保入口为 `index.html`（所有图片/音频/JS 用相对路径，不要引用外部 CDN 链接，保证离线可玩）。
2. 在 `Games.java` 的 `ITEMS` 数组末尾追加一项：
   ```java
   new Item("mygame", "我的新游戏", "一句话玩法介绍",
           "mygame", false, 0xFF6EC6FF,   // 目录名、portrait(false=横屏全屏/true=竖屏带侧栏)、主题色
           "方向键：移动",
           "A/OK：确认或射击",
           "B：取消",
           "SELECT：切换模式",
           "START：打开菜单"),
   ```
3. 重新编译即可——大厅页数、矢量卡片布局、手册页数、START 菜单底部提示**全部自动按 `ITEMS.length` 计算**，无需改 UI 代码。
4. 如果这款游戏原有键盘事件与手柄不一致，打开 `app/src/main/assets/games/bridge.js`，仿照现有 `pondtd`/`gardtd`/`town` 的分支逻辑加一段键位转发即可（注意把 `bridge.js` 的改动同步注入各 HTML 的内联 bridge 块，见下方说明）。

#### ⌨ 修改手柄按键映射

- **全局键码映射**：改 `PadKeys.java` 的 `actionOf(int keyCode)`（决定什么物理键映射成 OK/B/X/START 等）。
- **单款游戏内映射**：改 `app/src/main/assets/games/bridge.js`（通过模拟键盘事件或直接调用游戏内部函数实现）。
  - ⚠️ **注意**：为了离线加载稳定，每个游戏的 `index.html` 内联了 `bridge.js` 的快照块。修改 `bridge.js` 后，请同步更新各 HTML 中对应的内联脚本块，保证两边一致。

#### 🎨 换皮 / 改 UI / 改尺寸

- 大厅颜色与卡片样式：`HallView.java`（Canvas 自绘，改配色和圆角矩形参数即可）。
- 竖屏侧栏宽度与字号：`SidePanelView.java` 与 `PlayActivity.java` 中 WebView 的 LayoutParams（默认竖屏游戏宽 576px、居中，两侧各约 672px 画说明书）。

#### 🔗 与「家庭盒子外壳」联动（可选，默认独立运行）

本合集原生支持**独立安装单独运行**：积分和最佳纪录存在本地（`MiniStore`），金币奖励走内部规则。
如果你在设备上另外安装了自己的家庭主控外壳（包名 `com.family.box` 且签名一致），`CoinReport`/`ScoreReport`/`AudioKit` 会通过系统广播和 ContentProvider 自动向其同步金币与成绩；**没有安装外壳时这些调用会安全忽略，不会崩溃、不会弹窗、也不需要联网权限**。二次开发时也可以把 `CoinReport` 里的目标包名和广播 Action 改成你自己的后端或宿主 App。

### 6. 用 PC 浏览器直接试玩网页游戏

无需编译 Android 工程，直接进入 `app/src/main/assets/games/` 目录，用现代浏览器打开任意子目录下的 `index.html` 即可试玩原生网页版本（如 `games/pondtd/index.html`、`games/doge/index.html`）。

---

## 🤝 参与贡献

欢迎通过 Issue 或 Pull Request 提交：
- 更多安卓盒子与芯片平台（如晶晨 S905 系列、瑞芯微 RK 系列、全志等）的适配方案与实测帧率数据
- 更多低端电视盒子的流畅度优化方案
- 新手柄型号键位兼容表
- 新的离线 HTML5 小游戏接入与手柄适配

提交代码前请确保：① 不引入联网权限或外部追踪 SDK；② 新增游戏附上手柄可玩说明；③ 已实机或模拟器验证基本流程可玩。

---

## 📄 项目定位、开源许可与致谢

**关于「这套代码是谁的」**：本仓库是以公开网页游戏原型为起点、经过我们**深度自研二次开发与持续重构**而形成的独立开源作品。33 款游戏的初始网页原型来自公开网络小游戏与开源作品（在此感谢原作者们的分享），但经过多轮 Android TV 原生外壳开发、手柄/红外交互层自研、渲染与碰撞管线重写、针对低端盒子的批处理与缓存优化、横屏中文说明书与离线工程整合，**今天仓库里的工程架构与大量游戏核心代码已与原始原型完全不同——这是我们自己的作品**。

**为什么开源**：我们发现市面上大量低端安卓盒子算力有限、生态老旧，原版网页小游戏直接塞进去根本跑不动。我们把这些针对低算力设备的重构和适配经验开源出来，希望它们能真正帮到更多人——**欢迎大家拿这套代码去适配更多安卓盒子、芯片平台与手柄型号，并回传你们的实测数据和兼容方案**。

- **自研代码与二次开发成果（MIT License）**：Android 原生外壳、大厅与说明书 UI、手柄/红外键位桥接适配层，以及我们在游戏内自研重写的渲染/逻辑优化代码与新增功能，均采用 **[MIT License](LICENSE)** 开源。你可以自由学习、修改、二次封装、适配更多设备或集成进商业项目（保留本项目版权声明即可）。
- **原始原型与素材致谢（如实保留）**：部分游戏的基础玩法原型、初始网页代码与原始美术素材源自公开作品，原始著作权归各自原作者与团队所有（例如《柴犬侠：决战要塞 / Doge Man》原作者 DScheezy；部分游戏内嵌音效或资源组件沿用原附带的 MIT 许可，原许可文件原样保留在对应子目录如 `doge/assets/fx/LICENSE`）。**我们尊重并从未抹去原始署名**，上述原有声明与授权关系继续有效；如计划将整套合集打包商业发行，建议顺手核实个别原始素材的授权条款。
