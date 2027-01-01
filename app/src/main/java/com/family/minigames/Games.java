package com.family.minigames;

/**
 * 小游戏合集目录（纯 Java，不依赖 Android，PC 门禁可直接测）。
 * R176 首批 5 款 + R177 后 15 款 + R184 新增 13 款共 33 款，离线 HTML 放在 assets/games/&lt;id&gt;/index.html。
 */
public final class Games {

    public static final class Item {
        public final String id;
        public final String title;
        public final String subtitle;
        public final String file;
        public final boolean portrait;
        public final int accent;
        public final String[] tips;

        Item(String id, String title, String subtitle, String dir, boolean portrait, int accent,
             String... tips) {
            this.id = id;
            this.title = title;
            this.subtitle = subtitle;
            this.file = "file:///android_asset/games/" + dir + "/index.html";
            this.portrait = portrait;
            this.accent = accent;
            this.tips = tips;
        }
    }

    public static final int PAGE_SIZE = 6;
    public static final int COLS = 3;

    public static final Item[] ITEMS = {
            new Item("gomoku", "五子棋", "方向键选格落子，先连成五子获胜",
                    "gomoku", true, 0xFF7BE6C9,
                    "方向键：移动光标选格（可长按）",
                    "A/OK：落子 / 开局再来一局",
                    "X：提示一步    Y：悔棋",
                    "LB / RB / SELECT：切换关卡",
                    "B：悔棋（不弹菜单）"),
            new Item("pinball", "弹珠台", "左右挡板接球，蓄力发射冲高倍分",
                    "pinball", true, 0xFFFFD25A,
                    "左/右、LB/RB 或 X/Y：左右挡板",
                    "A/OK 或 B：按住蓄力松开发射",
                    "下键：辅助蓄力发射",
                    "SELECT：开局 / 发球",
                    "3 颗球用完按得分结算"),
            new Item("racer", "霓虹赛车", "限时冲检查点，漂移攒氮气加速",
                    "racer", false, 0xFF6EC6FF,
                    "方向键：转向、油门与刹车",
                    "A/OK：开局 / 比赛中漂移（按住）",
                    "X/Y/LB/RB：氮气加速",
                    "B：刹车    SELECT：开局确认",
                    "倒计时归零按得分结算"),
            new Item("bubble", "泡泡龙", "瞄准发射泡泡球，三消清台冲关",
                    "bubble", false, 0xFFFF8FB3,
                    "左 / 右（按住）：旋转瞄准炮台",
                    "A/OK：发射泡泡球",
                    "X / SELECT：交换当前与下一球",
                    "Y 或 B：也可换球",
                    "消除过关，触顶结算发金币"),
            new Item("fighter", "青蛙格斗", "三局两胜格斗，拳脚组合击败对手",
                    "fighter", false, 0xFFA8E063,
                    "左右移动  上跳  下防",
                    "A/OK：轻拳（标题结算时开局）",
                    "X 踢腿  Y 重拳  LB/RB 重踢",
                    "B：格挡防御",
                    "SELECT：开局 / 再赛一场"),
            new Item("drift", "漂移赛车", "三圈环道赛，甩尾漂移攒高分",
                    "drift", false, 0xFFFF7A59,
                    "上油门  下刹车  左右转向",
                    "A/OK：开局/重开，赛中手刹漂移",
                    "X/Y/LB/RB：氮气加速",
                    "B：复位车辆（跑偏时按）",
                    "跑完 3 圈按名次与漂移分结算"),
            new Item("dock", "飞船对接", "微调推力姿态，低速对接空间站",
                    "dock", true, 0xFF7FD8FF,
                    "上下前后推力  左右平移",
                    "A/OK：开始 / 重试 / 下一关",
                    "LB/RB 或 Y：旋转姿态",
                    "X：刹车减速   B：向下微调",
                    "SELECT：菜单选关切换"),
            new Item("pilot", "穿环飞行", "驾驶螺旋桨机连穿金环得分",
                    "pilot", false, 0xFFFFD166,
                    "方向键/摇杆：俯仰与转向穿环",
                    "X：加油门    Y：减油门减速",
                    "B：拉起机头爬升",
                    "A/OK：暂停恢复 / 坠机后重开",
                    "穿环加分，坠地后结算发金币"),
            new Item("deep", "深海寻宝", "潜航捡金币宝箱，小心水雷缺氧",
                    "deep", true, 0xFF4FE0C1,
                    "方向键：潜艇四向潜行",
                    "A/OK：开局下潜 / 重开",
                    "X / B / LB / RB：声呐探宝",
                    "捡金币宝箱加分，气泡补氧",
                    "氧气耗尽艇损后按分数结算"),
            new Item("run", "神庙跑酷", "三车道跑酷转弯，跳跃下滑躲障碍",
                    "run", true, 0xFFFFB347,
                    "左右换道  上跳  下滑",
                    "A/OK：开局重开 / 奔跑中跳跃",
                    "X：跳跃    B：下滑躲避",
                    "看路标提前左右转弯",
                    "漏转弯或被抓按距离结算"),
            new Item("leap", "青蛙跃莲", "左右跳荷叶向上攀高，踩怪射气球",
                    "leap", true, 0xFF9CE65C,
                    "左右（按住）：空中左右漂移",
                    "A/OK：射击 / 标题结算时开局",
                    "X / B：射击气球与怪物",
                    "连续落在荷叶上自动向上跳",
                    "落水后按高度与得分结算"),
            new Item("gems", "宝石三消", "交换相邻宝石三连消除过关",
                    "gems", true, 0xFFFF8FD8,
                    "方向键：移动棋盘光标（可长按）",
                    "A/OK：选宝石，再选相邻交换",
                    "X / SELECT：提示可消的一步",
                    "提示会标出可交换的位置",
                    "步数用完按是否达标结算"),
            new Item("merge", "合成大西瓜", "左右瞄准投水果，同级碰合成更大",
                    "merge", true, 0xFFFFC857,
                    "左 / 右：左右移动瞄准位置",
                    "A/OK 或 B：投下水果（可开局）",
                    "X 或 下键：也可投下水果",
                    "同级水果相碰合成更大",
                    "堆过警戒线后按总分结算"),
            new Item("bricks", "打砖块", "挡板接球消砖块，三命挑战更高关",
                    "bricks", true, 0xFF6EE7FF,
                    "左右或 LB/RB：移动挡板接球",
                    "A/OK：发球 / 激光射击 / 开局",
                    "X / B：也可发球与射击",
                    "清完砖块自动下一关",
                    "3 颗球用完按总分结算"),
            new Item("archer", "青蛙射箭", "调角度力度拉弓射靶，看风闯关",
                    "archer", false, 0xFFC5F277,
                    "上下：调角度   左右：调力度",
                    "A/OK / X / B：放箭与开局",
                    "瞄准环心加分多，注意风向",
                    "每关 6 支箭用完按环分结算",
                    "过关后按 A 进入下一关"),
            new Item("fishing", "池塘捕鱼", "转炮撒网捕鱼，鱼越大赏金越高",
                    "fishing", false, 0xFF64D8CB,
                    "左右：旋转炮台瞄准方向",
                    "A/OK / X / B：开炮撒网捕鱼",
                    "上/下 或 SELECT：调炮台倍率",
                    "60 秒或捕满 40 条结算",
                    "鱼越大赏金与得分越高"),
            new Item("hole", "黑洞大作战", "90 秒吞万物长大，争做最大黑洞",
                    "hole", false, 0xFFB39DDB,
                    "方向键/摇杆（按住）：移动黑洞",
                    "A/OK：开局 / 暂停后继续",
                    "先吞小物件变大再吞大物件",
                    "按方向移动即退出自动演示",
                    "90 秒结束按大小排名结算"),
            new Item("helix", "旋转跳塔", "旋转圆盘让青蛙穿缺口往下跳",
                    "helix", true, 0xFF80FFDB,
                    "左右（按住）：旋转圆盘塔",
                    "A/OK：开始 / 下一关 / 重玩",
                    "X：暂停 / 继续",
                    "对准缺口连跳可砸碎平台",
                    "踩到红区按已下塔层结算"),
            new Item("claw", "抓娃娃机", "移动抓臂对准娃娃堆，下爪抓奖品",
                    "claw", true, 0xFFFF9EBB,
                    "上下左右：移动天车对准娃娃",
                    "A/OK 或 Y：下爪抓取 / 开局",
                    "X 或 SELECT：打开/关闭图鉴",
                    "B：关闭图鉴展示柜",
                    "10 枚机币用完按抓中数结算"),
            new Item("tiles", "麻将连连看", "配对相同自由牌，清空牌堆赢星星",
                    "tiles", true, 0xFFE9C46A,
                    "方向键：移动牌面高亮框",
                    "A/OK：配对消除 / 开局 / 下一局",
                    "X 或 SELECT：提示一对",
                    "Y：撤销一步   B：洗牌重排",
                    "无牌可消时 A 自动洗牌"),
            new Item("pondtd", "池塘塔防", "地图布防青蛙炮台，拦截虫群保荷叶",
                    "pondtd", false, 0xFF8AD15A,
                    "方向键：移动黄框选格（16×12）",
                    "SELECT 或 X：换选炮台卡",
                    "A/OK：建塔；对准已有塔看详情",
                    "Y：升级本格塔  B：取消/关窗",
                    "LB：发虫潮  RB：切 1/2/3 倍速"),
            new Item("neon", "NEON RUSH", "俯视视角霓虹赛道，冲线争前三名",
                    "neon", false, 0xFFFF5AC8,
                    "左右转向   上油门   下刹车",
                    "A/OK：开局 / 赛中按住冲刺",
                    "X / Y / B（按住）：加速冲刺",
                    "冲过终点线按用时名次结算",
                    "漂移过弯攒氮气冲刺"),
            new Item("gardtd", "花园植物塔防", "收阳光种植物炮台，守住花园小院",
                    "gardtd", false, 0xFFA3E635,
                    "方向键：移动菜园格（可长按）",
                    "A/OK：开局 / 种下选中植物",
                    "SELECT/X/RB 下一种子 LB 上一",
                    "Y：一键收集所有阳光",
                    "B：取消选种子 / 关弹窗"),
            new Item("beat", "四轨音乐节奏", "四轨音符踩点连击，冲最高精度",
                    "beat", false, 0xFFC084FC,
                    "左/下/上/右：四条轨道击键",
                    "X 第2轨   Y/B 第3轨",
                    "LB 第1轨  RB 第4轨",
                    "A/OK：开始演奏 / 再来一曲",
                    "音符落到判定线瞬间按得分"),
            new Item("doge", "柴犬侠：决战要塞", "像素平台闯关，击败八Boss夺武器",
                    "doge", false, 0xFFFBBF24,
                    "左右移动   上：跳跃",
                    "A/OK：跳跃（菜单时确认）",
                    "X / B：射击主武器",
                    "Y/RB 下一武器  LB/SELECT 上一",
                    "击败 Boss 夺武器逐关推进"),
            new Item("snake", "贪吃蛇竞技场", "与AI蛇抢食拼长，活到最后",
                    "snake", false, 0xFF34D399,
                    "方向键：四向转向（不可掉头）",
                    "A/OK：开始 / 再来一局",
                    "X 或 B：加速冲刺（掉长度）",
                    "与 AI 蛇抢食拼长活到最后",
                    "按长度、击杀与名次结算"),
            new Item("ttt", "井字棋进阶", "连环对战井字棋，连胜攒星",
                    "ttt", true, 0xFFF472B6,
                    "方向键：移动棋盘光标",
                    "A/OK：落子 / 开局 / 下一位对手",
                    "X：提示一步    Y：悔棋",
                    "先连成三子获胜，平局也得分",
                    "连胜越多倍率与星数越高"),
            new Item("word", "字母方阵找单词", "字母网里圈英文单词，限时过关",
                    "word", true, 0xFF60A5FA,
                    "方向键：移动字母（可长按）",
                    "A/OK：选定起终点确认单词",
                    "X 或 SELECT：提示一个单词",
                    "B：取消当前字母连线",
                    "找全提示单词过关进下一关"),
            new Item("metro", "地铁青蛙跑酷", "三车道闪避列车，跳滑攒金币",
                    "metro", true, 0xFF22D3EE,
                    "左/右换道  上跳  下滑铲",
                    "A/OK：开局/再来 / 奔跑中跳跃",
                    "X：跳跃    B：下滑铲",
                    "吃金币躲列车跑得越远分越高",
                    "撞停后按距离与金币结算"),
            new Item("ski", "滑雪冲刺", "下坡滑雪攒连跳，空中翻越得分",
                    "ski", true, 0xFF7DD3FC,
                    "A/OK：开始下滑（开局界面）",
                    "上 / Y / A：滑行中跳跃",
                    "X 或 B（按住）：加速冲刺",
                    "腾空翻越障碍得分更高",
                    "摔倒三次或到坡底按分数结算"),
            new Item("cospin", "宇宙弹珠台", "太空主题弹珠台，三连挡板射球",
                    "cospin", true, 0xFFA78BFA,
                    "左 / 右（或 LB/RB）：两侧挡板",
                    "A/OK 或 B：按住蓄力松开发射",
                    "下键：辅助蓄力发射",
                    "撞目标攒连击倍率与特殊奖励",
                    "3 颗球用完按得分结算"),
            new Item("town", "池塘小镇建造", "60 秒自由盖房，让小镇兴旺",
                    "town", false, 0xFFFDA474,
                    "方向键：移动黄框选地（10×10）",
                    "SELECT/X/RB 下一工具 LB 上一",
                    "A/OK：放置当前建筑或道路",
                    "Y：切推土机（再按 A 拆除）",
                    "B：暂停 / 继续小镇时间"),
            new Item("vine", "青蛙荡秋千送货", "荡藤条赶时间，把包裹送进村",
                    "vine", false, 0xFF4ADE80,
                    "按住 A/OK：勾住藤条摆荡",
                    "松开 A/OK：飞出荡向下一根",
                    "左右：调整摆荡与飞行方向",
                    "X / B：也可勾住与松开藤条",
                    "限时内送达越多户分越高")
    };

    private Games() {
    }

    public static Item byId(String id) {
        if (id != null) {
            for (Item it : ITEMS) {
                if (it.id.equals(id)) return it;
            }
        }
        return ITEMS[0];
    }

    public static boolean isKnownGame(String id) {
        if (id == null) return false;
        for (Item it : ITEMS) {
            if (it.id.equals(id)) return true;
        }
        return false;
    }

    public static int pageCount() {
        return (ITEMS.length + PAGE_SIZE - 1) / PAGE_SIZE;
    }

    public static int maxCursorOnPage(int page, int itemCount) {
        int rem = itemCount - page * PAGE_SIZE;
        int n = Math.max(0, Math.min(PAGE_SIZE, rem));
        return n < PAGE_SIZE ? n : PAGE_SIZE - 1;
    }

    /** 大厅网格左右移动：页首格再按左翻上一页、页末格再按右翻下一页（首尾循环与 LB/RB 一致）。 */
    public static int[] gridMove(int page, int cursor, int dx, int itemCount) {
        int pc = Math.max(1, (itemCount + PAGE_SIZE - 1) / PAGE_SIZE);
        page = ((page % pc) + pc) % pc;
        int maxC = maxCursorOnPage(page, itemCount);
        cursor = Math.max(0, Math.min(maxC, cursor));
        if (dx < 0 && cursor == 0 && pc > 1) {
            page = (page + pc - 1) % pc;
        } else if (dx > 0 && cursor == maxC && pc > 1) {
            page = (page + 1) % pc;
        } else if (dx != 0) {
            cursor = Math.max(0, Math.min(maxC, cursor + dx));
        }
        cursor = Math.min(cursor, maxCursorOnPage(page, itemCount));
        return new int[]{page, cursor};
    }

    public static String rawBestLabel(String gameId) {
        if ("gomoku".equals(gameId)) return "最高局分";
        if ("fighter".equals(gameId)) return "最高连击";
        return "历史最高分";
    }
}
