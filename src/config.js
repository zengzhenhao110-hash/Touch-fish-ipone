'use strict';

// ==================== V1 商业化、合规与全局开关 ====================
const GAME_META = {
  title: '打工人摸鱼大作战',
  version: '12.0.0',
  tagline: '按住摸鱼赚钱 · 松手切屏装忙',
  bottomPenaltyCopy: '本周垫底请喝奶茶'
};

// V1 精简开关：关闭 v4.0 过重系统（12选构筑树/好感对话/通缉星/假结局）
const ENABLE_V4_LEGACY = false;
const FEATURE_FLAGS = {
  ENABLE_V4_LEGACY: ENABLE_V4_LEGACY,
  DEBUG_VERSION_TAPS: 5
};

// 美术资源路径映射（34 张高清卡通素材：9 张 9:16 背景 + 6 张特写 + 19 张透明 PNG 立绘/道具）
const ASSET_PATHS = {
  bg_desk: 'assets/bg_desk.jpg',
  bg_colleague: 'assets/bg_colleague.jpg',
  bg_pantry: 'assets/bg_pantry.jpg',
  bg_rest: 'assets/bg_rest.jpg',
  bg_meeting: 'assets/bg_meeting.jpg',
  bg_overtime_night: 'assets/bg_overtime_night.jpg',
  bg_boss_office: 'assets/bg_boss_office.jpg',
  bg_party_office: 'assets/bg_party_office.jpg',
  bg_rooftop_lounge: 'assets/bg_rooftop_lounge.jpg',
  bg_print_room: 'assets/bg_print_room.jpg',
  bg_canteen: 'assets/bg_canteen.jpg',
  bg_elevator: 'assets/bg_elevator.jpg',
  bg_teambuilding: 'assets/bg_teambuilding.jpg',
  bg_highspeed_train: 'assets/bg_highspeed_train.jpg',
  bg_live_studio: 'assets/bg_live_studio.jpg',
  bg_gym_corner: 'assets/bg_gym_corner.jpg',
  bg_archive_room: 'assets/bg_archive_room.jpg',
  bg_annual_party: 'assets/bg_annual_party.jpg',
  bg_wfh_bedroom: 'assets/bg_wfh_bedroom.jpg',
  boss_angry: 'assets/boss_angry.jpg',
  boss_female_angry: 'assets/boss_female_angry.jpg',
  boss_overtime_angry: 'assets/boss_overtime_angry.jpg',
  boss_hr_angry: 'assets/boss_hr_angry.jpg',
  malou_slack: 'assets/malou_slack.jpg',
  malou_panic: 'assets/malou_panic.jpg',
  char_malou_work: 'assets/char_malou_work.png',
  char_malou_work_away: 'assets/char_malou_work_away.png',
  char_malou_slack: 'assets/char_malou_slack.png',
  char_malou_offwork: 'assets/char_malou_offwork.png',
  char_malou_lobby: 'assets/char_malou_lobby.png',
  char_malou_suit_slack: 'assets/char_malou_suit_slack.png',
  char_malou_suit_work: 'assets/char_malou_suit_work.png',
  char_malou_coder_slack: 'assets/char_malou_coder_slack.png',
  char_malou_coder_work: 'assets/char_malou_coder_work.png',
  char_malou_balcony_slack: 'assets/char_malou_balcony_slack.png',
  char_malou_balcony_work: 'assets/char_malou_balcony_work.png',
  char_malou_suit_run: 'assets/char_malou_suit_run.png',
  char_malou_coder_run: 'assets/char_malou_coder_run.png',
  char_malou_balcony_run: 'assets/char_malou_balcony_run.png',
  char_malou_suit_panic: 'assets/char_malou_suit_panic.png',
  char_malou_coder_panic: 'assets/char_malou_coder_panic.png',
  char_malou_balcony_panic: 'assets/char_malou_balcony_panic.png',
  char_malou_canteen_eat: 'assets/char_malou_canteen_eat.png',
  char_malou_wfh_pajama: 'assets/char_malou_wfh_pajama.png',
  char_boss_back: 'assets/char_boss_back.png',
  char_boss_front: 'assets/char_boss_front.png',
  boss_female_back: 'assets/boss_female_back.png',
  boss_female_front: 'assets/boss_female_front.png',
  boss_hr_back: 'assets/boss_hr_back.png',
  boss_hr_front: 'assets/boss_hr_front.png',
  boss_overtime_back: 'assets/boss_overtime_back.png',
  boss_overtime_front: 'assets/boss_overtime_front.png',
  boss_chairman_back: 'assets/boss_chairman_back.png',
  boss_chairman_front: 'assets/boss_chairman_front.png',
  boss_chairman_angry: 'assets/boss_chairman_angry.jpg',
  boss_director_back: 'assets/boss_director_back.png',
  boss_director_front: 'assets/boss_director_front.png',
  boss_director_angry: 'assets/boss_director_angry.jpg',
  npc_colleague: 'assets/npc_colleague.png',
  npc_pantry_gossip: 'assets/npc_pantry_gossip.png',
  npc_rest_cat: 'assets/npc_rest_cat.png',
  npc_intern: 'assets/npc_intern.png',
  npc_hr_sister: 'assets/npc_hr_sister.png',
  npc_train_steward: 'assets/npc_train_steward.png',
  npc_print_tech: 'assets/npc_print_tech.png',
  npc_canteen_auntie: 'assets/npc_canteen_auntie.png',
  npc_delivery_bro: 'assets/npc_delivery_bro.png',
  npc_camp_coach: 'assets/npc_camp_coach.png',
  npc_live_host: 'assets/npc_live_host.png',
  npc_wfh_dog: 'assets/npc_wfh_dog.png',
  npc_gala_mc: 'assets/npc_gala_mc.png',
  char_badge_run: 'assets/char_badge_run.png',
  prop_punch_clock: 'assets/prop_punch_clock.png',
  prop_golden_keyboard: 'assets/prop_golden_keyboard.png',
  prop_emperor_crown: 'assets/prop_emperor_crown.png',
  prop_mood_angry_cloud: 'assets/prop_mood_angry_cloud.png',
  prop_express_parcel: 'assets/prop_express_parcel.png',
  prop_lunch_bento: 'assets/prop_lunch_bento.png',
  prop_nap_zzz: 'assets/prop_nap_zzz.png',
  prop_codex_badge: 'assets/prop_codex_badge.png',
  prop_gift_box: 'assets/prop_gift_box.png',
  prop_ad_video_badge: 'assets/prop_ad_video_badge.png',
  prop_rules_book: 'assets/prop_rules_book.png',
  prop_save_badge: 'assets/prop_save_badge.png',
  prop_wechat_ad_ticket: 'assets/prop_wechat_ad_ticket.png'
};

// 广告总配置（统一收敛到 src/ad.js 调用）
const AD_CONFIG = {
  // 'REVIEW_FREE' : 提审安全模式（零广告/模拟字样，点击领职场福利，防审核误判）
  // 'MOCK'        : 本地/浏览器开发模式（2秒模拟弹窗）
  // 'WECHAT_LIVE' : 微信正式流量主模式（调用 wx.createRewardedVideoAd 等真接口）
  MODE: 'REVIEW_FREE',
  MOCK_MODE: false, // 保留兼容字段，统一以 MODE 为准（MODE === 'MOCK'）
  INTERSTITIAL_ENABLED: false, // 个人主体初期建议 false；流量主开通后再按需开启
  BANNER_ENABLED: false,       // 个人主体初期建议 false；流量主开通后再按需开启
  INTERSTITIAL_COOLDOWN_SEC: 90,
  INTERSTITIAL_BOOT_GRACE_SEC: 60,
  MAX_IN_RUN_PROMPTS: 2, // 单局主动救命引导上限（急救复活 + 连击保护）
  MOCK_DURATION_SEC: 2,
  // 懒人兜底：如果前期只在微信后台申请了 1 个激励视频广告位，填在这里即可全点位自动复用
  DEFAULT_REWARD_UNIT_ID: '',
  UNIT_IDS: {
    REWARD_REVIVE: '',
    REWARD_DOUBLE: '',
    REWARD_SKIN: '',
    REWARD_BUFF: '',
    REWARD_COMBO: '',
    REWARD_LUNCH_ALL: '',
    REWARD_CHALLENGE: '',
    REWARD_CHECKIN: '',
    INTERSTITIAL: '',
    BANNER: ''
  }
};

// 预留支付开关（个人主体必须为 false；关闭时严禁渲染价格或购买入口）
const IAP_CONFIG = {
  ENABLED: false,
  PRODUCTS: [
    { id: 'remove_ads', name: '永久去插屏广告', priceCNY: 6, type: 'permanent' },
    { id: 'skin_suit', name: '西装吗喽', priceCNY: 3, type: 'skin' },
    { id: 'skin_coder', name: '程序员吗喽', priceCNY: 3, type: 'skin' },
    { id: 'skin_balcony', name: '阳台阿强联动皮肤', priceCNY: 6, type: 'skin' },
    { id: 'monthly_pass', name: '摸鱼月卡（每日双倍+限定称号）', priceCNY: 12, type: 'subscription' }
  ]
};

// ==================== 核心数值与提审合规全套配置 ====================
const CONFIG = {
  maxCaughtStrikes: 3,       // 被抓 3 次结束（第 3 次可看激励视频复活 1 次）
  baseRoundSec: 65,          // 单局 45~75 秒高频节奏（09:00 -> 18:00）
  deskRate: 12.0,            // 工位基础摸鱼收益 ¥/秒
  colleagueRate: 13.5,       // 同事区收益 ¥/秒
  pantryRate: 13.0,          // 茶水间听八卦收益 ¥/秒
  restRate: 15.0,            // 休息区高收益（先进暂存袋，回工位落袋）
  fishInterval: 0.45,
  banweiRiseBusy: 6.0,
  banweiDropSlack: 13.0,
  banweiDropColleague: 20.0,
  suspicionRiseNear: 12.0,
  suspicionRiseStare: 38.0,
  suspicionRiseSlackT1: 5.5, // 贪心 1x 摸鱼缓慢上涨怀疑值
  suspicionRiseSlackT2: 11.0,// 贪心 2x 摸鱼怀疑值加速上涨
  suspicionRiseSlackT3: 18.5,// 贪心 3x 摸鱼怀疑值高压飙升
  suspicionDropBusy: 18.0,   // 松手装忙缓慢回落
  highSuspicionThreshold: 70,// 怀疑值 >= 70% 时老板更容易加速或连环回头
  restAlertRise: 12.0,       // 休息区警觉槽，满 100 引来老板
  restAlertCool: 17.0,
  feverDuration: 9.0,
  intelDuration: 14.0,
  reverseDuration: 8.0,
  catchCooldown: 2.2,

  // V1 新增手感、极限装忙与公平性参数
  minWarnTime: 0.5,          // 老板预警时长下限（保证公平）
  streakDoubleSec: 4.5,      // 贪心 2x 阈值
  greedTier2Sec: 4.5,        // 贪心 2x 时长
  greedTier3Sec: 9.0,        // 贪心 3x 时长
  streakDoubleMult: 2.0,
  clutchWindowSec: 0.35,     // 老板回头预警最后 0.35 秒松手触发「极限装忙」
  clutchBonusCash: 35,       // 极限装忙额外奖金 +¥35
  clutchMultStep: 0.5,       // 极限装忙连击倍率 +0.5
  clutchMultMax: 2.5,
  catchFreezeSec: 1.6,       // 被抓定格特写时长（前 0.6s 防误触锁定）
  catchFreezeLockSec: 0.6,
  popupLockSec: 0.7,         // 选择弹窗防误触输入锁（0.7s）
  modalGuardSec: 0.7,
  npcChatTimeoutSec: 5.0,    // 同事茶话会 5 秒自动选择倒计时
  badgeCatchBonus: 120,      // 18:00 抓住狂奔长腿工牌彩蛋奖金
  pantryRedPacketInterval: 12.0,
  pantryRedPacketBonus: 14,
  pantryRedPacketLife: 6.5,
  npcChatCooldown: 5.5,      // 同事互动对话冷却
  npcChatLockSec: 0.6,       // 同事互动弹窗防误触锁
  universalEggInterval: [7.5, 10.5], // 全4区高频彩蛋刷新间隔
  zoneTransitionSec: 0.18,   // 切区横向丝滑转场时长
  walkExitSec: 0.24,         // 模拟真人走过去：① 离场小跑时长
  walkDoorSec: 0.18,         // 模拟真人走过去：② 走廊推镜过门时长
  walkEnterSec: 0.24,        // 模拟真人走过去：③ 推门落位时长
  maxSalaryMult: 2.0,        // 单帧摸鱼总倍率硬封顶
  maxRunCashMult: 1.8,       // 单局现金硬上限（超出 1:1 转为摸鱼积分）
  finalSprintMult: 1.45,     // 17:30 下班冲刺倍率
  afternoonTeaMult: 1.25,    // 15:00 下午茶倍率
  emperorShowtimeMult: 1.5,  // 影帝时刻倍率
  lunchAfternoonBonus: 0.12, // 午休鸡腿下午收益加成
  l1SprintMult: 1.30,        // 第 1 关 17:30 新人冲刺倍率
  lunchBreakSec: 6.5,        // 12:00-14:00 午休干饭自由期时长
  lunchProgress: 0.333,      // 触发 12:00 午休时间节点的进度
  offworkAnimSec: 2.6,       // 18:00 光速打卡下班演出时长
  offworkSkipLockSec: 0.8,
  reverseBufferSec: 1.0,     // 操作反转 1 秒缓冲提示
  colleagueCoverCooldown: 16.0,
  tutorialDurationSec: 12.0, // 第 1 关新手引导
  tutorialSafeWindowSec: 6.5,// 第 1 关开局 6.5s 安全窗口（老板背对慢走绝不回头）
  emperorStreakCount: 3,     // 3 连极限装忙触发影帝时刻
  emperorShowtimeSec: 5.0,   // 影帝时刻工资 ×2 时长
  keyMashTarget: 8,          // 盯人期连点狂敲满 8 下表彰
  keyMashSuspDrop: 6,        // 每敲一下降低 6% 怀疑值
  keyMashRewardCash: 30,     // 敲满 8 下奖励 +¥30
  keyMashBanweiDrop: 15,     // 敲满 8 下班味 -15%
  tutorialFreeCatches: 2,    // 第 1 关前 2 次被发现只口头吓唬不扣次数
  tutorialCyclesToHideBanner: 2,
  finalSprintProgress: 0.82, // 17:30 下班冲刺节点（收益 ×2 且老板高频回头）
  lightRogueProgress: 0.30,  // 12:00 午休轻量三选一
  bossMemoryProgress: 0.50,
  screenPlayAreaRatio: 0.75  // 上方 75% 交互区 / 下方 25% 切区栏
};

// 四大合规办公区域（严禁敏感擦边词）
const ZONES = [
  {
    id: 0, name: '工位', fullName: '工位·基础区', shortTag: '存钱安全点', icon: '🐟', color: '#4dff9e',
    unlockLevel: 1, rateMult: 1.0,
    idleText: '按住摸鱼 · 松手切Excel', activeText: '正在工位愉快摸鱼！',
    subTip: '基础稳健收益 · 休息区暂存款回工位落袋'
  },
  {
    id: 1, name: '同事区', fullName: '同事区·打掩护', shortTag: '挡枪护盾', icon: '🤝', color: '#f472b6',
    unlockLevel: 2, rateMult: 1.2,
    idleText: '松手切区 · 按住和同事摸鱼', activeText: '同事正在帮你望风打掩护！',
    subTip: '被抓前同事挡枪救命（带冷却条）'
  },
  {
    id: 2, name: '茶水间', fullName: '茶水间·听八卦', shortTag: '预判真假回头', icon: '☕', color: '#fbbf24',
    unlockLevel: 2, rateMult: 1.13,
    idleText: '松手切区 · 按住茶水间听瓜', activeText: '茶水间听瓜预判老板动向！',
    subTip: '提前标出老板下次是真回头还是假动作'
  },
  {
    id: 3, name: '休息区', fullName: '休息区·高收益搜打撤', shortTag: '2倍暂存袋', icon: '🛋️', color: '#38bdf8',
    unlockLevel: 2, rateMult: 2.0,
    idleText: '松手切区 · 按住带薪放空2倍', activeText: '休息区带薪放空（2倍入暂存袋）！',
    subTip: '2倍收益先进头顶暂存袋，回工位才能落袋'
  }
];

// 4 位特色老板人设（各有专属抓包特写与打法规则）
const BOSS_PROFILES = {
  laowu: {
    id: 'laowu',
    name: '画饼老吴',
    backKey: 'char_boss_back',
    frontKey: 'char_boss_front',
    angryKey: 'boss_angry',
    trait: '回头较慢但盯得久',
    catchFine: 0,
    offworkQuote: '等下！今天画的大饼还没吃完呢！',
    lunchLeaveQuote: '12点了！我去吃个盒饭，你们也别太累，下午接着画…接着干！',
    lunchReturnQuote: '下午两点了！大饼消化完了吗？我回来查进度了！',
    patrolQuote: '年底要是全员达标，明年换大办公室…'
  },
  lin: {
    id: 'lin',
    name: '林总',
    backKey: 'boss_female_back',
    frontKey: 'boss_female_front',
    angryKey: 'boss_female_angry',
    trait: '假动作多，爱钓鱼',
    catchFine: 0,
    offworkQuote: '站住！季度复盘 PPT 还没对齐！',
    lunchLeaveQuote: '午休两小时，两点整准时看大家桌面进度！',
    lunchReturnQuote: '时间到，立刻切回工作状态，让我看看谁在发呆！',
    patrolQuote: '细节决定成败，字体对齐了吗？'
  },
  hr: {
    id: 'hr',
    name: '考勤HR·陈主管',
    backKey: 'boss_hr_back',
    frontKey: 'boss_hr_front',
    angryKey: 'boss_hr_angry',
    trait: '查考勤扣工资（被抓-¥80）',
    catchFine: 80,
    offworkQuote: '等等！考勤异常单还没签字呢！',
    lunchLeaveQuote: '午休不记考勤！两点钟指纹机见！',
    lunchReturnQuote: '下午两点准时复工！擅离工位可是要扣钱的！',
    patrolQuote: '我手里这本考勤簿，记得可清楚了…'
  },
  laozhou: {
    id: 'laozhou',
    name: '技术总监老周',
    backKey: 'boss_overtime_back',
    frontKey: 'boss_overtime_front',
    angryKey: 'boss_overtime_angry',
    trait: '二段假动作+连环加速回头',
    catchFine: 0,
    offworkQuote: '别跑！线上发版还没回归测试完！',
    lunchLeaveQuote: '服务器先跑着，我去吃碗牛肉面，两点回来发版！',
    lunchReturnQuote: '两点了！谁刚才把测试服重启了？！',
    patrolQuote: '需求没做完？先加个班把接口联调了吧…'
  },
  director: {
    id: 'director',
    name: '冷面总监·K姐',
    backKey: 'boss_director_back',
    frontKey: 'boss_director_front',
    angryKey: 'boss_director_angry',
    trait: '镜头查岗极敏锐，爱杀回马枪',
    catchFine: 0,
    offworkQuote: '别溜！直播间复盘流量表还没交！',
    lunchLeaveQuote: '午休两小时！两点开播前把脚本全过一遍！',
    lunchReturnQuote: '倒计时准备开播！谁在镜头边缘发呆呢？！',
    patrolQuote: 'GMV 曲线怎么还没拉起来？谁在后台划水？'
  },
  chairman: {
    id: 'chairman',
    name: '董事长·董总',
    backKey: 'boss_chairman_back',
    frontKey: 'boss_chairman_front',
    angryKey: 'boss_chairman_angry',
    trait: '终极威压，盯人极久且二段假回头',
    catchFine: 0,
    offworkQuote: '慢着！全员年终总结致辞还没听完呢！',
    lunchLeaveQuote: '大家吃好喝好，下午两点咱们继续冲刺年度目标！',
    lunchReturnQuote: '两点钟了！精神抖擞起来，我在主席台看着呢！',
    patrolQuote: '年终奖发多少，就看各位今天表现了…'
  }
};

// 5 位可互动同事 NPC 人设（含 42 句独立冒泡台词与满级默契被动）
const NPC_PROFILES = {
  npc_colleague: {
    id: 'npc_colleague',
    name: '热心小姐姐·林小晴',
    spriteKey: 'npc_colleague',
    chatGroup: 'buddy',
    bondPassive: '满级被动：挡枪护盾冷却减半',
    idleLines: [
      '放心摸，我帮你看着走廊！',
      '键盘声敲响一点，像在写周报~',
      '老板刚才从茶水间走过去了',
      '中午要不要一起点轻食沙拉？',
      '我包里有润喉糖，要不要来一颗？',
      '哎呀，这个表格格式调得我头晕',
      '等下如果老板过来，我假装问你问题！',
      '快看群里，行政发下午茶接龙了！',
      '你摸鱼手速好快，教教我呗~',
      '撑到六点，咱们一起光速撤退！'
    ]
  },
  npc_intern: {
    id: 'npc_intern',
    name: '实习生小弟·阿哲',
    spriteKey: 'npc_intern',
    chatGroup: 'buddy',
    bondPassive: '满级被动：老板预警永久 +0.35s',
    idleLines: [
      '哥，这个数据透视表怎么老报错呀？',
      '老板往这边看了！快切 Excel！',
      '我也想早点下班去吃火锅…',
      '刚才老周看我屏幕，吓得我手心冒汗',
      '哥你真是我职场偶像！',
      '我的工牌差点忘在咖啡机旁边',
      '实习工资什么时候发呀呜呜',
      '有风吹草动我第一时间咳嗽提醒你！'
    ]
  },
  npc_pantry_gossip: {
    id: 'npc_pantry_gossip',
    name: '八卦男同事·强哥',
    spriteKey: 'npc_pantry_gossip',
    chatGroup: 'gossip',
    bondPassive: '满级被动：永久看穿真假回头',
    idleLines: [
      '嘘！刚才路过会议室听见个大瓜…',
      '我跟你说，老板今天心情一般',
      '这咖啡机怎么又卡豆了？',
      '听说下周团建预算涨了点！',
      '看我眼神行事，假动作别慌',
      '茶水间最后一块小蛋糕我帮你留着呢',
      '别告诉别人，老板其实也在看剧',
      '有我在茶水间，全楼动向跑不了！'
    ]
  },
  npc_hr_sister: {
    id: 'npc_hr_sister',
    name: '零食行政姐姐·苏姐',
    spriteKey: 'npc_hr_sister',
    chatGroup: 'gossip',
    bondPassive: '满级被动：全区收益永久 +20%',
    idleLines: [
      '刚到的曲奇饼干，快拿两块！',
      '今天考勤查得严，大家注意点哦~',
      '这批酸奶临期福利，随便拿！',
      '谁的快递放前台了，记得去取',
      '别累坏了，喝口热茶歇会儿',
      '下午三点准时发小蛋糕！',
      '我这有老板的行程表，嘘~',
      '工作再忙也要记得按时吃饭呀！'
    ]
  },
  npc_rest_cat: {
    id: 'npc_rest_cat',
    name: '摸鱼橘猫·橘总',
    spriteKey: 'npc_rest_cat',
    chatGroup: 'cat',
    bondPassive: '满级被动：休息区暂存倍率 2.5 倍',
    idleLines: [
      '喵~ 再撸 5 秒，老板没看~',
      '呼噜呼噜…班味散退！',
      '小鱼干分我一根喵！',
      '键盘暖暖的，适合趴着喵~',
      '喵呜！那个两脚兽老板又走过来了',
      '蹭蹭裤脚，给你加个幸运 Buff 喵',
      '晒太阳才是猫生正经事喵~',
      '本猫宣布今天全员提前下班喵！'
    ]
  },
  npc_train_steward: {
    id: 'npc_train_steward',
    name: '乘务姐姐·小琳',
    ico: '🚄',
    bubbleColor: '#0284c7',
    spriteKey: 'npc_train_steward',
    chatGroup: 'buddy',
    voiceKey: 'voice_npc_train',
    bondPassive: '满级被动：隧道暗屏收益额外 +20%',
    idleLines: [
      '前方进长隧道，快抓紧摸鱼！',
      '高铁信号一断，老板根本查不了岗~',
      '需要热美式还是盲盒盒饭呀？',
      '商务座老周刚才戴上降噪耳机啦',
      '还有两站就到，沉住气继续摸！',
      '餐车推过去帮你挡一下过道~',
      '出差报销单记得找我盖章哦',
      '隧道里漆黑一片，双倍工资冲！'
    ]
  },
  npc_print_tech: {
    id: 'npc_print_tech',
    name: 'IT运维老铁·阿明',
    spriteKey: 'npc_print_tech',
    chatGroup: 'buddy',
    voiceKey: 'voice_npc_print',
    bondPassive: '满级被动：挡枪与预警延长效果 +25%',
    idleLines: [
      '别慌，我刚给老板电脑推了个系统大更新！',
      '复印机卡纸我故意慢修，给你挡住过道~',
      '路由器后台显示老板往这边过来了！',
      '机械键盘拿去敲，哒哒响最像加班！'
    ]
  },
  npc_canteen_auntie: {
    id: 'npc_canteen_auntie',
    name: '食堂王阿姨',
    spriteKey: 'npc_canteen_auntie',
    chatGroup: 'buddy',
    voiceKey: 'voice_npc_canteen',
    bondPassive: '满级被动：午休与食堂补贴额外 +20%',
    idleLines: [
      '小伙子瘦了，阿姨这勺大鸡腿稳稳给你颠满！',
      '嘘！陈主管刚才也在左边窗口打菜呢~',
      '后厨刚出锅炸鸡柳，我给你留了半份！',
      '吃饱喝足才有力气摸鱼嘛！'
    ]
  },
  npc_delivery_bro: {
    id: 'npc_delivery_bro',
    name: '外卖小哥·阿飞',
    spriteKey: 'npc_delivery_bro',
    chatGroup: 'buddy',
    voiceKey: 'voice_npc_delivery',
    bondPassive: '满级被动：电梯/切区跑动移速 +15%',
    idleLines: [
      '兄弟别慌，我帮你把电梯开门键按住三秒！',
      '今天满减多两张免单券，分你一张！',
      '林总刚才在 8 楼等电梯呢，先收手机！',
      '五星好评给我点一个，祝你准点下班！'
    ]
  },
  npc_camp_coach: {
    id: 'npc_camp_coach',
    name: '团建教练·阿凯',
    spriteKey: 'npc_camp_coach',
    chatGroup: 'buddy',
    voiceKey: 'voice_npc_camp',
    bondPassive: '满级被动：鼓掌/狂欢期收益 +15%',
    idleLines: [
      '掌声响起来！老板画饼你就使劲鼓掌！',
      '下一个破冰游戏，我把你分到最划水那组！',
      '老吴拿小喇叭过来了，我吹哨帮你岔开他！',
      '草坪吹风比坐工位舒服多了对吧！'
    ]
  },
  npc_live_host: {
    id: 'npc_live_host',
    name: '带货主播·薇薇',
    spriteKey: 'npc_live_host',
    chatGroup: 'gossip',
    voiceKey: 'voice_npc_live',
    bondPassive: '满级被动：直播间弹幕福袋 +25%',
    idleLines: [
      '三二一上链接！顺手领个部门福利再继续摸！',
      '站补光灯灯架后面，摄像头完全拍不到你！',
      '我有前置广角镜，K姐一抬脚我就提醒你！',
      '家人们刷波弹幕，老板看数据正入迷呢！'
    ]
  },
  npc_wfh_dog: {
    id: 'npc_wfh_dog',
    name: '居家柴犬·旺财',
    spriteKey: 'npc_wfh_dog',
    chatGroup: 'cat',
    voiceKey: 'voice_npc_dog',
    bondPassive: '满级被动：居家班味下降翻倍+每局免抓+1',
    idleLines: [
      '汪汪！（旺财叼着拖鞋蹭你腿，让你歇会儿~）',
      '汪！（旺财听见视频连线响了，提前报警！）',
      '呜~汪！（旺财从沙发底叼出个私房福利！）',
      '呼噜呼噜…（一人一狗居家躺平就是爽！）'
    ]
  },
  npc_gala_mc: {
    id: 'npc_gala_mc',
    name: '年会司仪·大鹏',
    spriteKey: 'npc_gala_mc',
    chatGroup: 'gossip',
    voiceKey: 'voice_npc_gala',
    bondPassive: '满级被动：尾牙抽奖福利翻倍',
    idleLines: [
      '让我们掌声有请今晚的摸鱼特等奖得主！',
      '下一轮抽奖我悄悄把你名字多塞两张！',
      '台上黑灯敬酒呢，台下抓紧全速摸！',
      '佛跳墙刚上桌，吃完更有劲冲 18:00！'
    ]
  }
};

// 9 大独立场景坐标配置表（坐标均为相对于 playArea 宽高 0..1 的比例，bottomY 为脚底/桌面落点）
const SCENE_LAYOUT = {
  bg_desk: {
    hasDesk: true,
    bottomFade: false,
    player: { x: 0.44, bottomY: 0.91, size: 124 },
    npc: { x: 0.78, bottomY: 0.88, size: 98 },
    bossWalkBounds: { minX: 0.20, maxX: 0.80, minY: 0.56, maxY: 0.65, baseScale: 1.0 },
    showDeskMonitor: true,
    monitorPos: { x: 0.67, y: 0.76 }
  },
  bg_boss_office: {
    hasDesk: false,
    bottomFade: true,
    player: { x: 0.45, bottomY: 0.95, size: 122 },
    npc: { x: 0.78, bottomY: 0.92, size: 98 },
    bossWalkBounds: { minX: 0.24, maxX: 0.76, minY: 0.56, maxY: 0.64, baseScale: 0.98 },
    showDeskMonitor: false
  },
  bg_meeting: {
    hasDesk: false,
    bottomFade: true,
    player: { x: 0.34, bottomY: 0.95, size: 120 },
    npc: { x: 0.76, bottomY: 0.93, size: 98 },
    bossWalkBounds: { minX: 0.30, maxX: 0.70, minY: 0.50, maxY: 0.58, baseScale: 1.12 },
    showDeskMonitor: false
  },
  bg_party_office: {
    hasDesk: true,
    bottomFade: false,
    player: { x: 0.42, bottomY: 0.91, size: 122 },
    npc: { x: 0.77, bottomY: 0.89, size: 98 },
    bossWalkBounds: { minX: 0.22, maxX: 0.78, minY: 0.56, maxY: 0.64, baseScale: 0.98 },
    showDeskMonitor: true,
    monitorPos: { x: 0.66, y: 0.77 }
  },
  bg_rooftop_lounge: {
    hasDesk: false,
    bottomFade: true,
    player: { x: 0.36, bottomY: 0.95, size: 120 },
    npc: { x: 0.74, bottomY: 0.93, size: 98 },
    bossWalkBounds: { minX: 0.24, maxX: 0.74, minY: 0.56, maxY: 0.65, baseScale: 0.96 },
    showDeskMonitor: false
  },
  bg_overtime_night: {
    hasDesk: true,
    bottomFade: false,
    player: { x: 0.43, bottomY: 0.91, size: 122 },
    npc: { x: 0.78, bottomY: 0.89, size: 98 },
    bossWalkBounds: { minX: 0.20, maxX: 0.78, minY: 0.56, maxY: 0.65, baseScale: 1.0 },
    showDeskMonitor: true,
    monitorPos: { x: 0.66, y: 0.76 }
  },
  bg_colleague: {
    hasDesk: true,
    bottomFade: false,
    player: { x: 0.36, bottomY: 0.92, size: 120 },
    npc: { x: 0.75, bottomY: 0.88, size: 102 },
    bossWalkBounds: { minX: 0.22, maxX: 0.74, minY: 0.50, maxY: 0.57, baseScale: 0.94 },
    showDeskMonitor: false
  },
  bg_pantry: {
    hasDesk: false,
    bottomFade: true,
    player: { x: 0.28, bottomY: 0.965, size: 124 },
    npc: { x: 0.72, bottomY: 0.955, size: 108 },
    bossWalkBounds: { minX: 0.46, maxX: 0.82, minY: 0.60, maxY: 0.69, baseScale: 0.94 },
    showDeskMonitor: false
  },
  bg_rest: {
    hasDesk: false,
    bottomFade: true,
    player: { x: 0.30, bottomY: 0.965, size: 124 },
    npc: { x: 0.60, bottomY: 0.955, size: 98 },
    bossWalkBounds: { minX: 0.68, maxX: 0.86, minY: 0.64, maxY: 0.74, baseScale: 0.94 },
    showDeskMonitor: false
  },
  bg_print_room: {
    hasDesk: false,
    bottomFade: true,
    player: { x: 0.50, bottomY: 0.96, size: 132 },
    npc: { x: 0.78, bottomY: 0.94, size: 96 },
    bossWalkBounds: { minX: 0.24, maxX: 0.78, minY: 0.63, maxY: 0.76, baseScale: 0.96 },
    showDeskMonitor: false
  },
  bg_canteen: {
    hasDesk: false,
    bottomFade: true,
    player: { x: 0.50, bottomY: 0.96, size: 132 },
    npc: { x: 0.78, bottomY: 0.94, size: 96 },
    bossWalkBounds: { minX: 0.28, maxX: 0.72, minY: 0.55, maxY: 0.72, baseScale: 0.95 },
    showDeskMonitor: false
  },
  bg_elevator: {
    hasDesk: false,
    bottomFade: true,
    player: { x: 0.36, bottomY: 0.965, size: 130 },
    npc: { x: 0.74, bottomY: 0.94, size: 96 },
    bossWalkBounds: { minX: 0.22, maxX: 0.78, minY: 0.58, maxY: 0.70, baseScale: 0.96 },
    showDeskMonitor: false
  },
  bg_teambuilding: {
    hasDesk: false,
    bottomFade: true,
    player: { x: 0.42, bottomY: 0.965, size: 130 },
    npc: { x: 0.76, bottomY: 0.94, size: 96 },
    bossWalkBounds: { minX: 0.18, maxX: 0.82, minY: 0.55, maxY: 0.69, baseScale: 0.95 },
    showDeskMonitor: false
  },
  bg_highspeed_train: {
    hasDesk: true,
    bottomFade: true,
    player: { x: 0.50, bottomY: 0.96, size: 132 },
    npc: { x: 0.76, bottomY: 0.94, size: 92 },
    bossWalkBounds: { minX: 0.40, maxX: 0.60, minY: 0.56, maxY: 0.72, baseScale: 0.92 },
    showDeskMonitor: false
  },
  bg_live_studio: {
    hasDesk: false,
    bottomFade: true,
    player: { x: 0.62, bottomY: 0.965, size: 130 },
    npc: { x: 0.26, bottomY: 0.94, size: 96 },
    bossWalkBounds: { minX: 0.22, maxX: 0.78, minY: 0.58, maxY: 0.71, baseScale: 0.96 },
    showDeskMonitor: false
  },
  bg_gym_corner: {
    hasDesk: false,
    bottomFade: true,
    player: { x: 0.64, bottomY: 0.965, size: 128 },
    npc: { x: 0.26, bottomY: 0.94, size: 96 },
    bossWalkBounds: { minX: 0.20, maxX: 0.80, minY: 0.55, maxY: 0.69, baseScale: 0.95 },
    showDeskMonitor: false
  },
  bg_archive_room: {
    hasDesk: false,
    bottomFade: true,
    player: { x: 0.48, bottomY: 0.96, size: 132 },
    npc: { x: 0.78, bottomY: 0.94, size: 96 },
    bossWalkBounds: { minX: 0.24, maxX: 0.76, minY: 0.58, maxY: 0.73, baseScale: 0.94 },
    showDeskMonitor: false
  },
  bg_annual_party: {
    hasDesk: false,
    bottomFade: true,
    player: { x: 0.50, bottomY: 0.96, size: 132 },
    npc: { x: 0.78, bottomY: 0.94, size: 96 },
    bossWalkBounds: { minX: 0.24, maxX: 0.76, minY: 0.58, maxY: 0.73, baseScale: 0.96 },
    showDeskMonitor: false
  },
  bg_wfh_bedroom: {
    hasDesk: true,
    bottomFade: true,
    player: { x: 0.42, bottomY: 0.965, size: 132 },
    npc: { x: 0.76, bottomY: 0.94, size: 96 },
    bossWalkBounds: { minX: 0.25, maxX: 0.75, minY: 0.56, maxY: 0.68, baseScale: 0.92 },
    showDeskMonitor: false
  }
};

// 10 大关卡（覆盖原有工位/老板室 + 10 大新职场场景轮换）
const LEVELS = [
  {
    id: 1, name: '周一淡淡的死感', zone0Name: '工位', duration: 28, target: 220, starTargets: [155, 220, 285], levelPayMult: 1.00,
    bossKey: 'laowu', bossName: '画饼老吴', bossSpeed: 1.08, warnTime: 1.15, stareTime: 1.85,
    eventInterval: [18, 24], fakeoutChance: 0.0, fakeoutLateChance: 0.08,
    zonesUnlocked: false, isTutorial: true, tutorialDuration: 12, tutorialFreeCatches: 2,
    bossMemoryEnabled: false, snitchEnabled: false, eventRateMult: 0.85, badgeSpeedMult: 1.0,
    mainBg: 'bg_desk', mechanic: 'tutorial',
    zoneNpcs: { 1: 'npc_colleague', 2: 'npc_pantry_gossip', 3: 'npc_rest_cat' },
    sceneTag: 'monday_cloud',
    theme: { bgTop: '#172338', bgBot: '#24344d', wall: '#2c3d59', accent: '#60a5fa', weather: 'cloud' }
  },
  {
    id: 2, name: '周二画饼大办公室', zone0Name: '老板室', duration: 52, target: 520, starTargets: [365, 520, 675], levelPayMult: 0.78,
    bossKey: 'laowu', bossName: '画饼老吴', bossSpeed: 1.12, warnTime: 1.05, stareTime: 2.50,
    eventInterval: [14, 19], fakeoutChance: 0.12, fakeoutLateChance: 0.15,
    zonesUnlocked: true, isTutorial: false, tutorialDuration: 0, tutorialFreeCatches: 0,
    bossMemoryEnabled: false, snitchEnabled: false, eventRateMult: 1.0, badgeSpeedMult: 1.0,
    mainBg: 'bg_boss_office', mechanic: 'npc_zones',
    zoneNpcs: { 1: 'npc_colleague', 2: 'npc_pantry_gossip', 3: 'npc_rest_cat' },
    sceneTag: 'kpi_posters',
    theme: { bgTop: '#2e1d14', bgBot: '#43281b', wall: '#4e3224', accent: '#fb923c', weather: 'steam' }
  },
  {
    id: 3, name: '神秘复印室奇遇', zone0Name: '复印室', duration: 54, target: 650, starTargets: [455, 650, 845], levelPayMult: 0.98,
    bossKey: 'lin', bossName: '林总', bossSpeed: 1.25, warnTime: 0.95, stareTime: 2.30,
    eventInterval: [14, 19], fakeoutChance: 0.18, fakeoutLateChance: 0.24,
    zonesUnlocked: true, isTutorial: false, tutorialDuration: 0, tutorialFreeCatches: 0,
    bossMemoryEnabled: true, snitchEnabled: false, eventRateMult: 1.05, badgeSpeedMult: 1.1,
    mainBg: 'bg_print_room', mechanic: 'print_jam',
    zoneNpcs: { 1: 'npc_print_tech', 2: 'npc_pantry_gossip', 3: 'npc_rest_cat' },
    sceneTag: 'meeting_room',
    theme: { bgTop: '#2a121b', bgBot: '#401826', wall: '#4a1f2e', accent: '#fb7185', weather: 'alert' }
  },
  {
    id: 4, name: '员工食堂抢鸡腿', zone0Name: '食堂', duration: 56, target: 720, starTargets: [505, 720, 935], levelPayMult: 1.14,
    bossKey: 'hr', bossName: '考勤HR·陈主管', bossSpeed: 1.26, warnTime: 0.88, stareTime: 2.40,
    eventInterval: [13, 18], fakeoutChance: 0.22, fakeoutLateChance: 0.22,
    zonesUnlocked: true, isTutorial: false, tutorialDuration: 0, tutorialFreeCatches: 0,
    bossMemoryEnabled: true, snitchEnabled: false, eventRateMult: 1.15, badgeSpeedMult: 1.15,
    mainBg: 'bg_canteen', mechanic: 'canteen_leg',
    zoneNpcs: { 1: 'npc_canteen_auntie', 2: 'npc_hr_sister', 3: 'npc_rest_cat' },
    sceneTag: 'milktea',
    theme: { bgTop: '#2c1f10', bgBot: '#4a3216', wall: '#573b1a', accent: '#fbbf24', weather: 'neon' }
  },
  {
    id: 5, name: '早高峰电梯博弈', zone0Name: '电梯间', duration: 58, target: 850, starTargets: [595, 850, 1105], levelPayMult: 1.50,
    bossKey: 'lin', bossName: '林总', bossSpeed: 1.32, warnTime: 0.80, stareTime: 2.40,
    eventInterval: [13, 18], fakeoutChance: 0.26, fakeoutLateChance: 0.28,
    zonesUnlocked: true, isTutorial: false, tutorialDuration: 0, tutorialFreeCatches: 0,
    bossMemoryEnabled: true, snitchEnabled: true, eventRateMult: 1.18, badgeSpeedMult: 1.2,
    mainBg: 'bg_elevator', mechanic: 'elevator',
    zoneNpcs: { 1: 'npc_delivery_bro', 2: 'npc_pantry_gossip', 3: 'npc_rest_cat' },
    sceneTag: 'monday_cloud',
    theme: { bgTop: '#162238', bgBot: '#253859', wall: '#1e293b', accent: '#38bdf8', weather: 'cloud' }
  },
  {
    id: 6, name: '户外露营团建场', zone0Name: '露营地', duration: 60, target: 980, starTargets: [685, 980, 1275], levelPayMult: 1.62,
    bossKey: 'laowu', bossName: '画饼老吴', bossSpeed: 1.36, warnTime: 0.75, stareTime: 2.55,
    eventInterval: [13, 18], fakeoutChance: 0.28, fakeoutLateChance: 0.28,
    zonesUnlocked: true, isTutorial: false, tutorialDuration: 0, tutorialFreeCatches: 0,
    bossMemoryEnabled: true, snitchEnabled: false, eventRateMult: 1.2, badgeSpeedMult: 1.25,
    mainBg: 'bg_teambuilding', mechanic: 'teambuilding_clap',
    zoneNpcs: { 1: 'npc_camp_coach', 2: 'npc_hr_sister', 3: 'npc_rest_cat' },
    sceneTag: 'sunset_orange',
    theme: { bgTop: '#143326', bgBot: '#1e4d3a', wall: '#1f513d', accent: '#4ade80', weather: 'sunset' }
  },
  {
    id: 7, name: '出差高铁过隧道', zone0Name: '高铁车厢', duration: 62, target: 1120, starTargets: [785, 1120, 1455], levelPayMult: 1.80,
    bossKey: 'laozhou', bossName: '技术总监老周', bossSpeed: 1.42, warnTime: 0.70, stareTime: 2.50,
    eventInterval: [12, 17], fakeoutChance: 0.30, fakeoutLateChance: 0.30,
    zonesUnlocked: true, isTutorial: false, tutorialDuration: 0, tutorialFreeCatches: 0,
    bossMemoryEnabled: true, snitchEnabled: true, eventRateMult: 1.22, badgeSpeedMult: 1.3,
    mainBg: 'bg_highspeed_train', mechanic: 'train_tunnel',
    zoneNpcs: { 1: 'npc_train_steward', 2: 'npc_pantry_gossip', 3: 'npc_rest_cat' },
    sceneTag: 'monday_cloud',
    theme: { bgTop: '#172554', bgBot: '#1e3a8a', wall: '#1e293b', accent: '#60a5fa', weather: 'storm' }
  },
  {
    id: 8, name: '公司带货直播间', zone0Name: '直播间', duration: 64, target: 1280, starTargets: [895, 1280, 1665], levelPayMult: 2.00,
    bossKey: 'director', bossName: '冷面总监·K姐', bossSpeed: 1.48, warnTime: 0.65, stareTime: 2.55,
    eventInterval: [12, 17], fakeoutChance: 0.32, fakeoutLateChance: 0.32,
    zonesUnlocked: true, isTutorial: false, tutorialDuration: 0, tutorialFreeCatches: 0,
    bossMemoryEnabled: true, snitchEnabled: true, eventRateMult: 1.25, badgeSpeedMult: 1.35,
    mainBg: 'bg_live_studio', mechanic: 'live_danmu',
    zoneNpcs: { 1: 'npc_live_host', 2: 'npc_hr_sister', 3: 'npc_rest_cat' },
    sceneTag: 'milktea',
    theme: { bgTop: '#2e1065', bgBot: '#4c1d95', wall: '#3b0764', accent: '#e879f9', weather: 'neon' }
  },
  {
    id: 9, name: '居家远程防查岗', zone0Name: '居家书房', duration: 65, target: 1450, starTargets: [1015, 1450, 1885], levelPayMult: 2.22,
    bossKey: 'laozhou', bossName: '技术总监老周', bossSpeed: 1.52, warnTime: 0.62, stareTime: 2.60,
    eventInterval: [12, 17], fakeoutChance: 0.34, fakeoutLateChance: 0.34,
    zonesUnlocked: true, isTutorial: false, tutorialDuration: 0, tutorialFreeCatches: 0,
    bossMemoryEnabled: true, snitchEnabled: true, eventRateMult: 1.25, badgeSpeedMult: 1.45,
    mainBg: 'bg_wfh_bedroom', mechanic: 'wfh_cam',
    zoneNpcs: { 1: 'npc_intern', 2: 'npc_pantry_gossip', 3: 'npc_wfh_dog' },
    sceneTag: 'sunset_orange',
    theme: { bgTop: '#163038', bgBot: '#1f444f', wall: '#1e293b', accent: '#38bdf8', weather: 'sunset' }
  },
  {
    id: 10, name: '年终尾牙大礼堂', zone0Name: '尾牙礼堂', duration: 68, target: 1650, starTargets: [1155, 1650, 2145], levelPayMult: 2.45,
    bossKey: 'chairman', bossName: '董事长·董总', bossSpeed: 1.58, warnTime: 0.58, stareTime: 2.65,
    eventInterval: [11, 16], fakeoutChance: 0.35, fakeoutLateChance: 0.35,
    zonesUnlocked: true, isTutorial: false, tutorialDuration: 0, tutorialFreeCatches: 0,
    bossMemoryEnabled: true, snitchEnabled: true, eventRateMult: 1.30, badgeSpeedMult: 1.65,
    mainBg: 'bg_annual_party', mechanic: 'annual_party',
    doubleFakeoutChance: 0.38, chainTurnChance: 0.35,
    zoneNpcs: { 1: 'npc_gala_mc', 2: 'npc_hr_sister', 3: 'npc_rest_cat' },
    sceneTag: 'milktea',
    theme: { bgTop: '#450a0a', bgBot: '#7f1d1d', wall: '#450a0a', accent: '#facc15', weather: 'neon' }
  }
];

// V1 局内随机事件（超大高对比度横幅）
const RANDOM_EVENTS = [
  {
    id: 'windfall',
    title: '泼天的富贵',
    banner: '💰 泼天的富贵！8 秒摸鱼工资 ×1.8 倍！',
    color: '#d97706',
    duration: 8.0,
    salaryMult: 1.8,
    bufferSec: 0
  },
  {
    id: 'costCut',
    title: '降本增效',
    banner: '📉 降本增效！5 秒摸鱼工资打 7.5 折！',
    color: '#475569',
    duration: 5.0,
    salaryMult: 0.75,
    bufferSec: 0
  },
  {
    id: 'reverse',
    title: '操作反转',
    banner: '反向摸鱼！松手才赚钱，按住才是装忙！',
    color: '#dc2626',
    duration: 8.0,
    salaryMult: 1.0,
    bufferSec: 1.0
  }
];

// V1 轻量局内三选一（单局中段最多弹出 1 次，字大一眼看懂）
const LIGHT_ROGUE_CARDS = [
  { id: 'fastStreak', ico: '⚡', tag: '连摸流', name: '连摸加速', desc: '连摸翻倍触发从 8 秒提前到 5 秒' },
  { id: 'fastCover', ico: '🤝', tag: '掩护流', name: '默契同事', desc: '同事掩护冷却时间直接减半' },
  { id: 'baseBoost', ico: '💰', tag: '暴富流', name: '摸鱼加薪', desc: '本局全区基础工资 +25%' },
  { id: 'earlyRadar', ico: '📡', tag: '反应流', name: '工位雷达', desc: '老板预警时间额外 +0.25 秒' },
  { id: 'restCalm', ico: '🛋️', tag: '撤离流', name: '沙发减压', desc: '休息区警觉涨速降低 30%' },
  { id: 'busyIncome', ico: '📊', tag: '稳健流', name: '假装加班费', desc: '松手装忙时仍保留 20% 保底收益' }
];

// 大厅/开局前移自愿激励视频增益三选一
const OPENING_BUFFS = [
  { id: 'cover_shield', name: '同事掩护盾', desc: '开局免抓 1 次', ico: '🛡️' },
  { id: 'trial_bluescreen', name: '蓝屏大招试用', desc: '开局定身老板 5 秒×2', ico: '💻' },
  { id: 'golden_keyboard', name: '黄金键盘', desc: '摸鱼收益 +35%', ico: '⌨️' }
];

// 皮肤柜配置（当 IAP_CONFIG.ENABLED === false 时仅支持看广告试用 1 局）
const SKINS = [
  { id: 'default', name: '原味显示器吗喽', desc: '经典 CRT 工位打工人造型', ico: '🖥️', isDefault: true, lobbyKey: 'char_malou_lobby', slackKey: 'char_malou_slack', workKey: 'char_malou_work', runKey: 'char_malou_offwork', panicKey: 'malou_panic', voiceKey: '', perkTag: '经典原型' },
  { id: 'skin_suit', name: '西装吗喽', desc: '打上领带，装忙气场 +100%', ico: '🤵', isDefault: false, lobbyKey: 'char_malou_suit_slack', slackKey: 'char_malou_suit_slack', workKey: 'char_malou_suit_work', runKey: 'char_malou_suit_run', panicKey: 'char_malou_suit_panic', voiceKey: 'voice_skin_suit', perkTag: '👔 总监气场 · 工资条带西装水印' },
  { id: 'skin_coder', name: '程序员吗喽', desc: '格子衫配黑框镜，切屏极速', ico: '👨‍💻', isDefault: false, lobbyKey: 'char_malou_coder_slack', slackKey: 'char_malou_coder_slack', workKey: 'char_malou_coder_work', runKey: 'char_malou_coder_run', panicKey: 'char_malou_coder_panic', voiceKey: 'voice_skin_coder', perkTag: '💻 极客切屏 · 工资条带代码水印' },
  { id: 'skin_balcony', name: '阳台阿强联动皮肤', desc: '限定联动款，自带松弛光环', ico: '🪴', isDefault: false, lobbyKey: 'char_malou_balcony_slack', slackKey: 'char_malou_balcony_slack', workKey: 'char_malou_balcony_work', runKey: 'char_malou_balcony_run', panicKey: 'char_malou_balcony_panic', voiceKey: 'voice_skin_balcony', perkTag: '🪴 松弛度假 · 工资条带联动水印' }
];

// 11 个搞笑职场称号（称号收集墙）
const TITLES = [
  { id: 'salary_master', name: '带薪摸鱼王', desc: '单局摸鱼工资达到当前关卡目标 1.3 倍以上' },
  { id: 'crawl_out', name: '连滚带爬', desc: '被抓 2 次后依然坚持撑到 18:00 下班' },
  { id: 'office_ghost', name: '职场隐身人', desc: '零被抓通关任意 1 关' },
  { id: 'pantry_spy', name: '茶水间情报员', desc: '在茶水间累计停留并吃瓜成功' },
  { id: 'ppt_survivor', name: 'PPT幸存者', desc: '通关第 5 关「周五去班味」' },
  { id: 'paid_actor', name: '带薪影帝', desc: '老板盯人期间完美切屏装忙 3 次以上' },
  { id: 'rest_smuggler', name: '休息区搜打撤专家', desc: '单局从休息区安全存回工位 ¥180 以上' },
  { id: 'colleague_buddy', name: '工位好搭子', desc: '触发同事打掩护成功救命 1 次' },
  { id: 'monday_zen', name: '周一死感大师', desc: '通关第 1 关「周一淡淡的死感」' },
  { id: 'overtime_king', name: '加班地狱战神', desc: '通关第 6 关「周末加班地狱」' },
  { id: 'daily_hero', name: '今日限定打工人', desc: '完成当日全部 3 个每日任务' },
  { id: 'checkin_king', name: '全勤摸鱼王', desc: '上班打卡签到第 6 天解锁' }
];

// V8：7 日上班打卡奖励（第 7 天永久免费解锁「西装吗喽」皮肤）
const CHECKIN_REWARDS = [
  { day: 1, type: 'coins', amount: 200, ico: '🪙', label: '+¥200 金币', shortLabel: '+¥200' },
  { day: 2, type: 'consumable', id: 'decoyDoll', count: 1, ico: '🪆', label: '替身草人 ×1', shortLabel: '替身×1' },
  { day: 3, type: 'consumable', id: 'icedAmericano', count: 2, ico: '🧊', label: '加冰美式 ×2', shortLabel: '美式×2' },
  { day: 4, type: 'coins', amount: 400, ico: '🪙', label: '+¥400 金币', shortLabel: '+¥400' },
  { day: 5, type: 'consumable', id: 'fakeoutRadar', count: 2, ico: '📡', label: '假动作雷达 ×2', shortLabel: '雷达×2' },
  { day: 6, type: 'title', id: 'checkin_king', ico: '👑', label: '称号「全勤摸鱼王」', shortLabel: '限定称号' },
  { day: 7, type: 'skin', id: 'skin_suit', ico: '🎩', label: '永久解锁「西装吗喽」皮肤', shortLabel: '西装吗喽' }
];

// V8：今日摸鱼挑战（按星期 0~6 轮换，每日首通奖励 +¥400 金币）
const DAILY_CHALLENGES = [
  { day: 0, id: 'ch_sun', title: '周日·双倍加班狂飙', desc: '全区摸鱼工资 ×2.2，老板巡逻加速 20%', levelIdx: 5, salaryMult: 2.2, bossSpdMult: 1.2, rewardCoins: 400 },
  { day: 1, id: 'ch_mon', title: '周一·全员假动作', desc: '老板假动作率提升至 55%，且会二段回马枪', levelIdx: 2, fakeoutOverride: 0.55, doubleFakeout: 0.35, rewardCoins: 400 },
  { day: 2, id: 'ch_tue', title: '周二·摸鱼茶话会', desc: '同事互动聊天冷却减半，全区摸鱼工资 ×1.5', levelIdx: 1, chatCdMult: 0.5, salaryMult: 1.5, rewardCoins: 400 },
  { day: 3, id: 'ch_wed', title: '周三·午休美食雨', desc: '12:00 午休自由时间延长至 9 秒，午休彩蛋翻倍', levelIdx: 3, lunchSecOverride: 9.0, lunchEggDouble: true, rewardCoins: 400 },
  { day: 4, id: 'ch_thu', title: '周四·疯狂拼单日', desc: '拼单黄金潮每 12 秒触发一次（3 倍收益）', levelIdx: 3, goldRushInterval: 12.0, rewardCoins: 400 },
  { day: 5, id: 'ch_fri', title: '周五·影帝极限赛', desc: '仅需 2 连极限装忙即可触发影帝时刻 ×2', levelIdx: 4, emperorStreakOverride: 2, rewardCoins: 400 },
  { day: 6, id: 'ch_sat', title: '周六·一命极限挑战', desc: '仅 1 颗心容错！全区摸鱼工资 ×2.5 暴富冲刺', levelIdx: 4, oneHeartOnly: true, salaryMult: 2.5, rewardCoins: 400 }
];

// V8：18 种安全词职场摸鱼图鉴（集齐 6/12/18 永久 +5%/+10%/+15% 全局工资）
const SLACK_CODEX = [
  { id: 'excel_zero', ico: '📊', name: '零帧切Excel', desc: '第1关老板盯人下完美装忙1次' },
  { id: 'blue_screen_king', ico: '💻', name: '蓝屏影帝', desc: '释放一次「假装蓝屏」大招' },
  { id: 'delivery_hero', ico: '🛵', name: '外卖救场', desc: '释放一次「外卖敲门」支走老板' },
  { id: 'triple_emperor', ico: '👑', name: '三连影帝', desc: '单局触发「影帝时刻」×2' },
  { id: 'paid_cat', ico: '🐱', name: '带薪撸猫', desc: '在休息区按住撸橘猫触发回血' },
  { id: 'lunch_leg', ico: '🍗', name: '午休炫鸡腿', desc: '12:00 午休选择去食堂加鸡腿' },
  { id: 'colleague_cover', ico: '🤝', name: '同事挡枪术', desc: '在同事区触发同事护盾免抓' },
  { id: 'pantry_gossip', ico: '☕', name: '茶水间听瓜', desc: '在茶水间收到八卦情报或福利' },
  { id: 'badge_catcher', ico: '🏃', name: '狂奔追工牌', desc: '18:00 成功抓住长腿逃跑工牌' },
  { id: 'reverse_master', ico: '🔀', name: '反向摸鱼大师', desc: '在反向摸鱼事件下安全赚取工资' },
  { id: 'key_mash_king', ico: '⌨️', name: '极限狂敲王', desc: '老板盯人期敲满 8 下获劳模表彰' },
  { id: 'smooth_walker', ico: '🚶', name: '丝滑走位王', desc: '单局使用真人走位切区满 5 次' },
  { id: 'tunnel_slack', ico: '🚇', name: '高铁盲摸王', desc: '高铁过隧道暗屏期安全摸鱼' },
  { id: 'wfh_actor', ico: '📷', name: '居家装网卡', desc: '居家书房视频查岗期成功装忙' },
  { id: 'gala_champ', ico: '🎉', name: '年会全能王', desc: '通关第 10 关「年终尾牙大礼堂」' },
  { id: 'daily_challenger', ico: '🔥', name: '全勤打卡王', desc: '通关 1 次今日摸鱼挑战' },
  { id: 'social_star', ico: '💬', name: '社交达人', desc: '累计与同事聊天互动满 10 次' },
  { id: 'gear_tycoon', ico: '🎒', name: '装备大亨', desc: '任意永久摸鱼装备升至满级 Lv.5' }
];

// 每日任务固定 3 目标（按 YYYY-MM-DD 跨天重置）
const DAILY_TASKS_CONFIG = [
  { id: 'daily_salary_500', label: '今日累计摸鱼工资达到 ¥500', target: 500 },
  { id: 'daily_zero_catch', label: '零被抓通关任意 1 关', target: 1 },
  { id: 'daily_zone_skill', label: '使用「同事打掩护」或「休息区存钱」成功 1 次', target: 1 }
];

// 被抓 0.6s/1.6s 定格台词（严格匹配当前场景与老板，绝不串场）
const CATCH_QUOTES_BY_SCENE = {
  bg_desk: ['“报表还没写完，你在工位刷什么呢？”', '“刚才切屏手速挺快啊？把历史记录打开！”'],
  bg_boss_office: ['“画大饼大会刚结束，你就敢在旁边摸鱼？”', '“来来来，到我白板前面聊聊今年 KPI！”'],
  bg_meeting: ['“大会议室开着会呢，你在后排刷什么剧？”', '“投影仪都翻页了，你的笔记怎么还是空的？”'],
  bg_party_office: ['“疯狂星期四是让你吃炸鸡，不是让你上班摸鱼！”', '“全组都在拼单冲业绩，就你在旁边看热闹？”'],
  bg_rooftop_lounge: ['“露台风挺凉快啊，周报写完了吗就来吹风？”', '“夕阳挺好看是吧？跟我回去对齐一下颗粒度！”'],
  bg_overtime_night: ['“全公司就剩咱们加班，你竟然还敢偷懒！”', '“都深夜了还刷手机，明天发版谁来兜底？”'],
  bg_colleague: ['“别以为躲在同事工位后面我就看不见！”', '“两个人在这交头接耳，项目进度对齐了吗？”'],
  bg_pantry: ['“接杯水接了十分钟，茶水间是你家客厅吗？”', '“瓜吃完了没有？吃完跟我回去改报表！”'],
  bg_rest: ['“休息区沙发挺软啊，当这是带薪度假村呢？”', '“橘猫是挺可爱，但你的工作量还差一半！”'],
  bg_print_room: ['“复印机又没卡纸，你蹲在这刷什么视频呢？”', '“印个两页纸印十分钟，墨粉都让你看光了！”'],
  bg_canteen: ['“还没到饭点呢，你在这抢大鸡腿像话吗？”', '“食堂阿姨都看出来你在带薪加餐了！”'],
  bg_elevator: ['“坐电梯上下摸鱼？当我不知道你在躲工位？”', '“叮！6 楼开门查岗，手里的手机收一收！”'],
  bg_teambuilding: ['“露营团建是让你凝心聚力，不是让你在草坪划水！”', '“大家都在喊口号，就你鼓掌慢半拍！”'],
  bg_highspeed_train: ['“出差高铁刚出隧道，信号刚恢复你就刷剧？”', '“小桌板上的电脑还是锁屏状态，解释一下？”'],
  bg_live_studio: ['“直播间镜头还开着呢，你在旁边抢什么神评？”', '“榜一大哥都刷礼物了，你倒在这带薪看戏！”'],
  bg_gym_corner: ['“带薪撸铁很开心啊？乒乓球拍拿反了知道吗！”', '“健康角是让你午休放松，不是让你翘班打球！”'],
  bg_archive_room: ['“来档案室翻什么盲盒？把积灰的文件抱回去！”', '“藏在铁皮柜后面我就找不到你了？”'],
  bg_annual_party: ['“年终尾牙还没散场呢，先别急着领奖摸鱼！”', '“台上在抽奖，你在台下把周报补齐了！”'],
  bg_wfh_bedroom: ['“居家办公摄像头黑屏了？网卡是吧，重连给我看！”', '“别拿床头小桌当掩护，屏幕反光都照出手机了！”']
};

const CATCH_QUOTES = [
  '“报表还没写完，你在刷什么？”',
  '“下班前把颗粒度对齐一下！”'
];

// 老板实时头顶气泡台词（24 句职场热梗）
const BOSS_SPEECH = {
  patrol: [
    '季度 OKR 进度怎么样了…',
    '怎么今天办公室这么安静？',
    '让我巡逻看看谁在划水…',
    '下班前把颗粒度再对齐一下',
    '这个需求底层逻辑是什么？',
    '咱们要打造闭环赋能生态…',
    '我看谁工位屏幕亮得这么刺眼',
    '年底要是全员达标，明年换大办公室…',
    '细节决定成败，字体对齐了吗？',
    '我手里这本考勤簿，记得可清楚了…',
    '需求没做完？先加个班把接口联调了吧…'
  ],
  fakeout: [
    '嗯？谁在刷手机？…算了看错了',
    '刚才好像听见笑声…错觉？',
    '差点以为有人在摸鱼，虚惊！',
    '风吹的吧…继续去别处转转',
    '刚才键盘声挺响，看来很卷嘛'
  ],
  stare: [
    '你在看什么？！',
    '手别藏，切屏给我看！',
    '抓到你了是不是？！',
    'Alt+Tab 按得挺熟练啊？！',
    '把历史记录和周报一起打开！',
    '上班时间这么松弛，KPI 满了吗？'
  ],
  dodgeRetreat: [
    '行吧，表格做得还挺快…',
    '算你小子手快，哼！',
    '继续保持这个工作状态！',
    '不错，很有大厂资深卷王风范',
    '表哥表姐名不虚传，下不为例！',
    '透视表拉得挺丝滑，先放过你'
  ]
};

// 主角吗喽实时台词气泡（严格区分真摸鱼 vs 真装忙）
const PLAYER_SPEECH = {
  slack: [
    '带薪刷剧就是香~',
    '奶茶半糖去冰，快乐翻倍',
    '老板背影真迷人',
    '带薪放空一秒，续命十分钟',
    '世界是个巨大的草台班子',
    '只要我不尴尬，尴尬的就是老板',
    '打工哪有不疯的，摸鱼才能稳住',
    '电费网费公司出，快乐归我自己',
    '工位小憩一下，精神百倍',
    '今天也是带薪养生的一天',
    '先刷会儿手机，灵感马上就来',
    '只要手速够快，老板就追不上我',
    '工资到账前，先把情绪价值赚满',
    '带薪听瓜，效率翻倍！',
    '摸鱼不积极，思想有问题',
    '老板走远了，快乐起飞！'
  ],
  reverseSlack: [
    '反向摸鱼中，松手才赚钱！',
    '双手离开键盘，带薪真放空~',
    '松手就是躺赢，这波太爽了！',
    '逆向思维：越不动越暴富！'
  ],
  streak: [
    '贪心狂飙！双倍工资冲！',
    '火力全开！摸鱼之神附体！',
    '连摸翻倍停不下来！',
    '这波收益直接起飞！',
    '富贵险中求，再摸最后半秒！',
    '暴富光环启动，谁也别拦我！'
  ],
  work: [
    '我在做透视表呢，别误会',
    '认真工作.jpg',
    '秒切 Excel 零帧起手',
    '正在对齐颗粒度，勿扰',
    'VLOOKUP 马上就跑通了',
    '方案已经改到第 18 版了！',
    '键盘敲得震天响，老板放心',
    '年度复盘 PPT 正在全力推进',
    '需求闭环中，请勿打断思路',
    '我在认真记笔记，绝对没摸鱼',
    '数据看板马上刷新完成',
    '纯正牛马气息，毫无破绽',
    '这页周报写得我自己都信了',
    '工作使我快乐，加班使我充实',
    '一脸严肃，假装在看重要邮件',
    '丝滑切屏，奥斯卡欠我一座奖杯'
  ],
  lunchStart: '十二点了！！老板走了！我要炫三个大鸡腿！',
  lunchEnd: '刚吃完饭好困啊…偷偷闭眼摸一会应该没事吧',
  lunchRelax: [
    '干饭时间到！工作先靠边，放松休息班味 -10/s~',
    '趴桌睡一会儿，下午更有精神~',
    '午休不摸鱼，难道还要加班吗？',
    '老板去食堂了，这波安心干饭~',
    '趁午休多喘两口气，班味速速退散！'
  ],
  afterColleagueChat: '有小姐姐放风，上班都变甜了！',
  afterCatChat: '还是橘总懂我，人类太难了！',
  walkBossBump: '😱 老板好！我来送文件的！',
  walkExcuses: {
    0: ['溜回工位交差去~', '带款回巢，速撤！'],
    1: ['借过借过，找同事对个表~', '过去讨杯奶茶去~'],
    2: ['借过借过，去接杯水~', '去茶水间续命啦~'],
    3: ['借过借过，去透透气~', '去沙发撸两把橘猫~']
  },
  sceneEnter: {
    bg_desk: '回到工位安全点，先把现金落袋！',
    bg_boss_office: '老吴办公室眼皮底下摸鱼，刺激！',
    bg_meeting: '大会议室后排才是摸鱼风水宝地',
    bg_party_office: '考勤突击日！小心陈主管扣工资！',
    bg_rooftop_lounge: '吹吹夕阳风，去去身上的班味~',
    bg_overtime_night: '深夜加班地狱…坚持熬到 18:00！',
    bg_colleague: '来找搭子放风，互相打掩护！',
    bg_pantry: '接杯水顺便听个热乎大瓜~',
    bg_rest: '沙发橘猫，带薪续命！',
    bg_print_room: '复印室声音大，正好掩护摸鱼！',
    bg_canteen: '听说今天食堂有现烤大鸡腿~',
    bg_elevator: '电梯门一关，世界与我无关！',
    bg_teambuilding: '草坪团建，老板画饼我就鼓掌~',
    bg_highspeed_train: '高铁出差，过隧道就是黄金摸鱼期！',
    bg_live_studio: '直播间氛围拉满，顺手接个神评弹幕！',
    bg_gym_corner: '带薪撸铁打乒乓，班味光速清零！',
    bg_archive_room: '老档案室灰挺厚，顺便翻翻老板旧把柄~',
    bg_annual_party: '年终尾牙大礼堂，抽中大奖直接起飞！',
    bg_wfh_bedroom: '居家办公自由身，防好视频查岗就行！'
  }
};

// 主动整活大招（攒满 100 能量可二选一释放）
const ULT_SKILLS = [
  {
    id: 'blue_screen',
    ico: '💻',
    name: '一键假装蓝屏',
    desc: '定身老板 5 秒 + 无伤 2 倍摸鱼（怀疑值冻结）',
    duration: 5.0
  },
  {
    id: 'delivery_lure',
    ico: '🛵',
    name: '外卖敲门引走',
    desc: '清零当前怀疑值 + 老板转身离场 6 秒',
    duration: 6.0
  }
];

// 无尽摸鱼狂飙模式随机轮换场景池
const ENDLESS_SCENES = [
  { bgKey: 'bg_print_room', name: '神秘复印室', mechanic: 'print_jam', bossKey: 'lin' },
  { bgKey: 'bg_canteen', name: '员工大食堂', mechanic: 'canteen_leg', bossKey: 'hr' },
  { bgKey: 'bg_elevator', name: '早高峰电梯间', mechanic: 'elevator', bossKey: 'lin' },
  { bgKey: 'bg_teambuilding', name: '户外露营团建', mechanic: 'teambuilding_clap', bossKey: 'laowu' },
  { bgKey: 'bg_highspeed_train', name: '出差高铁车厢', mechanic: 'train_tunnel', bossKey: 'laozhou' },
  { bgKey: 'bg_live_studio', name: '带货直播间', mechanic: 'live_danmu', bossKey: 'hr' },
  { bgKey: 'bg_gym_corner', name: '公司健康角', mechanic: 'gym_ball', bossKey: 'laowu' },
  { bgKey: 'bg_archive_room', name: '尘封老档案室', mechanic: 'archive_box', bossKey: 'lin' },
  { bgKey: 'bg_wfh_bedroom', name: '居家办公书房', mechanic: 'wfh_cam', bossKey: 'laozhou' },
  { bgKey: 'bg_annual_party', name: '年终尾牙礼堂', mechanic: 'annual_party', bossKey: 'lin' },
  { bgKey: 'bg_meeting', name: '玻璃大会议室', mechanic: 'ppt_flip', bossKey: 'lin' },
  { bgKey: 'bg_overtime_night', name: '深夜加班区', mechanic: 'blackout', bossKey: 'laozhou' }
];

// 5 位同事 & 橘猫独立互动剧本（每位 5 套，共 25 套）
const NPC_CHAT_POOL_BY_ID = {
  npc_colleague: [
    {
      prompt: '“我在点下午茶杨枝甘露，第二杯半价，你要不要拼一单？”',
      options: [
        { label: '请小姐姐喝（花 ¥18）', desc: '默契+1 · 挡枪冷却清零 · 班味-20%', cost: 18, fx: { resetCover: true, banwei: -20 }, npcReply: '哇太贴心了吧！今天你的风我包了！', playerReply: '有小姐姐放风，上班都变甜了！' },
        { label: 'AA 各买各的（免费）', desc: '获得 10 秒预警延长', cost: 0, fx: { warnExtendSec: 10 }, npcReply: '行！我喝完这口就继续帮你放风~', playerReply: '稳！喝完继续一起摸鱼！' }
      ]
    },
    {
      prompt: '“救命，老板要的汇报 PPT 字体全乱了，你能帮我瞄一眼吗？”',
      options: [
        { label: '顺手帮她调好', desc: '默契+1 · 老板怀疑值清零', cost: 0, fx: { suspicion: -100 }, npcReply: '天呐你太厉害了！回头我请客！', playerReply: '小意思，排版对齐我最熟~' },
        { label: '教她用快捷键', desc: '获 ¥35 感谢福利', cost: 0, fx: { salary: 35 }, npcReply: '学到了！这 ¥35 奶茶钱你收好！', playerReply: '哈哈不客气，血赚一杯奶茶！' }
      ]
    },
    {
      prompt: '“你今天周报准备怎么凑字数呀？我才写了三行…”',
      options: [
        { label: '分享“赋能/抓手”模板', desc: '默契+1 · 大招能量 +30%', cost: 0, fx: { ult: 30 }, npcReply: '哈哈哈哈绝了，老板绝对爱看！', playerReply: '闭环生态四个字能写两千字！' },
        { label: '互相帮忙把关', desc: '获得 1 次临时挡枪护盾', cost: 0, fx: { shield: 1 }, npcReply: '有我在，老板抓不到你！', playerReply: '最佳搭子，安全感拉满！' }
      ]
    },
    {
      prompt: '“快到午休点了！等下要不要一起溜去食堂抢鸡腿？”',
      options: [
        { label: '必须去！干饭要紧', desc: '默契+1 · 班味 -25%', cost: 0, fx: { banwei: -25 }, npcReply: '走走走，晚了大鸡腿就没啦！', playerReply: '冲鸭，大鸡腿留一个给我！' },
        { label: '我帮你占座你带奶茶', desc: '15 秒摸鱼速度 +15%', cost: 0, fx: { speedBoostSec: 15, speedBoostMult: 1.15 }, npcReply: '成交！占靠窗位置哦~', playerReply: '干饭摸鱼两不误！' }
      ]
    },
    {
      prompt: '“刚才老板看过来的时候，咱俩配合是不是超默契？”',
      options: [
        { label: '必须的，最佳摸鱼搭子', desc: '默契+1 · 工资 +¥45', cost: 0, fx: { salary: 45 }, npcReply: '嘿嘿，下次还跟你一组！', playerReply: '有小姐姐放风，上班都变甜了！' },
        { label: '低调低调，继续装忙', desc: '12 秒老板巡逻减速', cost: 0, fx: { bossSlowSec: 12 }, npcReply: '收到！我去假装接水掩护你！', playerReply: '专业影帝，深藏功与名！' }
      ]
    }
  ],
  npc_intern: [
    {
      prompt: '“哥！这个表 VLOOKUP 老是 #N/A，老板等下要查！”',
      options: [
        { label: '两秒帮他修好', desc: '默契+1 · 大招能量 +25%', cost: 0, fx: { ult: 25 }, npcReply: '哥你简直是神！以后我帮你盯梢！', playerReply: '小场面，格式匹配一下就好~' },
        { label: '丢给他现成模板', desc: '获 ¥30 感谢费', cost: 0, fx: { salary: 30 }, npcReply: '太好用了！这杯美式我请！', playerReply: '拿去用，别客气~' }
      ]
    },
    {
      prompt: '“完蛋，我不小心把测试群发成了全员大群，怎么办？”',
      options: [
        { label: '圆场：“这是压测演练”', desc: '默契+1 · 获 1 次免抓盾', cost: 0, fx: { shield: 1 }, npcReply: '救大命了哥！我给你挡一次！', playerReply: '淡定，只要你不慌老板就信！' },
        { label: '教他秒撤回', desc: '怀疑值 -20%', cost: 0, fx: { suspicion: -20 }, npcReply: '呼…差点以为实习期直接结束了！', playerReply: '两分钟内撤回就当无事发生~' }
      ]
    },
    {
      prompt: '“哥，怎么才能像你一样边摸鱼边不被发现？”',
      options: [
        { label: '传授“极限装忙”绝学', desc: '15 秒极限装忙奖金翻倍', cost: 0, fx: { clutchDoubleSec: 15 }, npcReply: '懂了！这叫极限影帝！', playerReply: '最后 0.35 秒松手才是精髓！' },
        { label: '让他去门口帮你站岗', desc: '15 秒预警时间延长', cost: 0, fx: { warnExtendSec: 15 }, npcReply: '没问题！保证一只蚊子都放不过！', playerReply: '好徒弟，有动静咳嗽一声！' }
      ]
    },
    {
      prompt: '“哥，食堂今天有糖醋里脊，去晚了就没了！”',
      options: [
        { label: '带他冲食堂', desc: '默契+1 · 班味 -20%', cost: 0, fx: { banwei: -20 }, npcReply: '冲鸭！干饭人干饭魂！', playerReply: '糖醋里脊必须抢双份！' },
        { label: '让小弟帮忙打包', desc: '工资 +¥40', cost: 0, fx: { salary: 40 }, npcReply: '收到！顺便帮你带了瓶冰可乐！', playerReply: '懂事！这届实习生能处！' }
      ]
    },
    {
      prompt: '“哥你说我这个月能顺利转正吗？”',
      options: [
        { label: '给他加油打气', desc: '默契+1 · 获 ¥35 喜气福利', cost: 0, fx: { salary: 35 }, npcReply: '借哥吉言！转正请你吃大餐！', playerReply: '稳稳的，转正请我喝奶茶就行！' },,
        { label: '分享老板喜好情报', desc: '看穿接下来 2 次假动作', cost: 0, fx: { predict: 2 }, npcReply: '原来老板喜欢看进度条满的表格！', playerReply: '拿捏老板喜好，职场第一课！' }
      ]
    }
  ],
  npc_pantry_gossip: [
    {
      prompt: '“劲爆消息！想知道老板下一轮是不是假回头吗？”',
      options: [
        { label: '塞 ¥15 买精准行程情报', desc: '看穿接下来 3 次真假回头 · 默契+1', cost: 15, fx: { predict: 3 }, npcReply: '爽快！我把老板鞋底节奏都摸透了！', playerReply: '不愧是情报局局长！' },
        { label: '免费听个二手瓜', desc: '获 +¥25 吃瓜奖金', cost: 0, fx: { salary: 25 }, npcReply: '哈哈，反正不影响咱们摸鱼！', playerReply: '免费瓜吃得真香！' }
      ]
    },
    {
      prompt: '“咖啡机只剩最后一份浓缩了，你要不要？”',
      options: [
        { label: '一口闷提神', desc: '班味 -25% · 12 秒摸鱼速度 +20%', cost: 0, fx: { banwei: -25, speedBoostSec: 12, speedBoostMult: 1.2 }, npcReply: '绝！下午精神拉满！', playerReply: '冰美式一喝，摸鱼效率飙升！' },
        { label: '让给强哥换情报', desc: '默契+1 · 老板怀疑值清零', cost: 0, fx: { suspicion: -100 }, npcReply: '够意思！我刚看见老板去接电话了！', playerReply: '人情世故拿捏了！' }
      ]
    },
    {
      prompt: '“教你一招：拿着空笔记本走动，全公司没人敢拦你！”',
      options: [
        { label: '立刻学以致用', desc: '获 5 秒无伤安全状态', cost: 0, fx: { legalCoverSec: 5 }, npcReply: '高！实在是高！', playerReply: '只要走得快，老板就以为我在忙！' },
        { label: '顺手记下大瓜', desc: '工资 +¥45', cost: 0, fx: { salary: 45 }, npcReply: '这瓜保熟，吃得真香！', playerReply: '边吃瓜边赚工资，双倍快乐！' }
      ]
    },
    {
      prompt: '“听说今年优秀摸鱼…啊不，优秀员工奖金翻倍！”',
      options: [
        { label: '打听具体怎么评', desc: '大招能量 +35% · 默契+1', cost: 0, fx: { ult: 35 }, npcReply: '多做交互少被抓，稳赢！', playerReply: '收到！大招能量瞬间充起来了！' },
        { label: '先领个茶水间福利', desc: '直接 +¥50', cost: 0, fx: { salary: 50 }, npcReply: '来，见者有份！', playerReply: '谢谢强哥，先落袋为安！' }
      ]
    },
    {
      prompt: '“刚才差点把吐槽表情包发进工作群，吓死我了！”',
      options: [
        { label: '帮他撤回打掩护', desc: '默契+1 · 老板当前转向推迟 3 秒', cost: 0, fx: { delayBossSec: 3 }, npcReply: '兄弟救命之恩，没齿难忘！', playerReply: '同是天涯摸鱼人，必须拉一把！' },
        { label: '顺手收藏表情包', desc: '班味 -15%', cost: 0, fx: { banwei: -15 }, npcReply: '这张最适合周五下午发！', playerReply: '好图！班味瞬间少了一半！' }
      ]
    }
  ],
  npc_hr_sister: [
    {
      prompt: '“行政柜里藏了一盒限量海苔脆和气泡水，挑一个？”',
      options: [
        { label: '拿海苔脆', desc: '班味 -25% · 默契+1', cost: 0, fx: { banwei: -25 }, npcReply: '咔嚓咔嚓，烦恼全没啦！', playerReply: '行政姐姐就是全公司最暖的人！' },
        { label: '拿气泡水', desc: '工资 +¥55 · 怀疑值 -15%', cost: 0, fx: { salary: 55, suspicion: -15 }, npcReply: '咕噜咕噜，满血复活！', playerReply: '太解渴了，继续战斗！' }
      ]
    },
    {
      prompt: '“门口来了两箱水果茶，方便搭把手搬一下吗？”',
      options: [
        { label: '立刻帮忙搬进来', desc: '默契+1 · 获 1 次免抓盾', cost: 0, fx: { shield: 1 }, npcReply: '太感谢啦！待会老板问起我说你帮我搬东西呢！', playerReply: '随时叫我，行政特权护盾到手！' },
        { label: '帮她登记签收', desc: '工资 +¥40', cost: 0, fx: { salary: 40 }, npcReply: '字真好看，这杯果茶送你！', playerReply: '谢谢苏姐，果茶真甜！' }
      ]
    },
    {
      prompt: '“我看一眼今天全楼会议安排，想知道老板什么时候最忙吗？”',
      options: [
        { label: '快告诉我！', desc: '看穿接下来 2 次假动作 + 预警延长 12 秒', cost: 0, fx: { predict: 2, warnExtendSec: 12 }, npcReply: '老板马上要进线上会，你可以放心摸一会儿！', playerReply: '行政姐姐的情报最准了！' },
        { label: '顺便蹭个水果盘', desc: '班味清零', cost: 0, fx: { banwei: -100 }, npcReply: '多吃维C，去去班味！', playerReply: '水果一吃，班味退退退！' }
      ]
    },
    {
      prompt: '“看你每天都来得挺早，这张外勤补卡条先备着？”',
      options: [
        { label: '收下备用', desc: '获 1 次免抓盾 · 默契+1', cost: 0, fx: { shield: 1 }, npcReply: '真遇上查考勤就亮出来！', playerReply: '稳！等于多了一条命！' },
        { label: '换成餐补券', desc: '工资 +¥60', cost: 0, fx: { salary: 60 }, npcReply: '直接折现餐补，更实在！', playerReply: '现金最香，感谢苏姐！' }
      ]
    },
    {
      prompt: '“12点到2点记得好好吃饭，别一直盯着屏幕啦！”',
      options: [
        { label: '领行政姐姐的心意', desc: '恢复 1 颗心（满心则 +¥70）', cost: 0, fx: { healHeart: 1, fullHeartCash: 70 }, npcReply: '照顾好自己才是硬道理！', playerReply: '太暖心了！满血继续撑到下班！' },
        { label: '求个大招充能', desc: '大招能量 +40%', cost: 0, fx: { ult: 40 }, npcReply: '能量加满，下午稳过！', playerReply: '能量飙升，随时整活！' }
      ]
    }
  ],
  npc_rest_cat: [
    {
      prompt: '橘总四脚朝天翻出软乎乎的大肚皮：“喵呜~（快摸！）”',
      options: [
        { label: '双手狂撸猫肚皮', desc: '班味清零 · 默契+1 · 暂存袋 +¥35', cost: 0, fx: { banwei: -100, pocket: 35 }, npcReply: '呼噜呼噜呼噜…舒服到起飞喵！', playerReply: '还是橘总懂我，人类太难了！' },
        { label: '轻挠下巴', desc: '工资直接 +¥45', cost: 0, fx: { salary: 45 }, npcReply: '算你小子懂事喵~', playerReply: '橘总招财，直接到账！' }
      ]
    },
    {
      prompt: '橘总盯着你口袋里的小零食：“喵？（分我一点？）”',
      options: [
        { label: '塞一根冻干小鱼干', desc: '默契+1 · 15 秒休息区倍率升至 2.8 倍', cost: 0, fx: { restBoostSec: 15, restBoostMult: 1.4 }, npcReply: '咔嘣脆！本猫罩着你摸鱼喵！', playerReply: '2.8 倍狂赚，回工位就暴富！' },
        { label: '拿逗猫棒陪玩 3 秒', desc: '大招能量 +35%', cost: 0, fx: { ult: 35 }, npcReply: '扑！本猫身手敏捷得很喵！', playerReply: '陪猫玩大招还充能，绝！' }
      ]
    },
    {
      prompt: '橘总一屁股坐上了你的键盘：“喵！（我帮你打字！）”',
      options: [
        { label: '让橘总踩出乱码发给老板', desc: '老板被迷惑，巡逻延迟 4 秒', cost: 0, fx: { delayBossSec: 4 }, npcReply: 'asdfghjkl！像不像高深代码喵？', playerReply: '老板还以为在跑深度学习！' },
        { label: '抱下橘总自己切屏', desc: '怀疑值清零 · 工资 +¥30', cost: 0, fx: { suspicion: -100, salary: 30 }, npcReply: '好吧好吧，让你表现喵~', playerReply: '清零怀疑值最稳妥！' }
      ]
    },
    {
      prompt: '阳光照在沙发地毯上，橘总缩成一颗大橘球：“喵…好困…”',
      options: [
        { label: '陪橘总眯一小会', desc: '恢复 1 颗心（满心则 +¥60）· 默契+1', cost: 0, fx: { healHeart: 1, fullHeartCash: 60 }, npcReply: '午睡充电完毕，继续冲喵！', playerReply: '还是橘总懂我，人类太难了！' },
        { label: '帮它顺毛', desc: '班味 -30%', cost: 0, fx: { banwei: -30 }, npcReply: '毛发顺滑，心情变好喵！', playerReply: '撸猫果然是最高效的去班味方式！' }
      ]
    },
    {
      prompt: '“喵！（老板走过来了，要不要本猫去蹭他裤腿绊住他？）”',
      options: [
        { label: '拜托了橘总！', desc: '老板原地停住 5 秒 · 默契+1', cost: 0, fx: { stunBossSec: 5 }, npcReply: '看我的！喵呜撒娇攻击，老板走不动道啦！', playerReply: '橘总立大功！老板被猫拿捏了！' },
        { label: '还是低调躲好', desc: '暂存袋安全入账一半到总工资', cost: 0, fx: { bankHalfPocket: true }, npcReply: '稳健！安全第一喵！', playerReply: '落袋一半最安心！' }
      ]
    }
  ],
  npc_train_steward: [
    {
      prompt: '“前方即将进入 8 公里长隧道，没信号，老板查不了岗！”',
      options: [
        { label: '来盒高铁盲盒盒饭（花 ¥18）', desc: '默契+1 · 立即恢复 1 颗心 + 班味 -15%', cost: 18, fx: { heal: 1, banwei: -15 }, npcReply: '祝您用餐愉快，隧道里放心摸~', playerReply: '在高铁上炫盒饭摸鱼，太惬意了！' },
        { label: '要杯热美式提神（免费）', desc: '大招能量 +35% · 预警延长 8 秒', cost: 0, fx: { ult: 35, warnExtendSec: 8 }, npcReply: '小心烫哦，前面车厢总监好像站起来了！', playerReply: '收到！乘务姐姐情报太及时了！' }
      ]
    },
    {
      prompt: '“小声点，前面商务座老周刚戴上降噪耳机闭眼了。”',
      options: [
        { label: '顺手帮发小零食（免费）', desc: '默契+1 · 立即入账 +¥32 福利', cost: 0, fx: { cash: 32 }, npcReply: '哈哈你真热心，这包坚果留给你补充体力！', playerReply: '带薪坐高铁还有零食拿，血赚！' },
        { label: '借推车挡住过道（免费）', desc: '获得 1 次免抓挡枪护盾', cost: 0, fx: { shield: 1 }, npcReply: '我慢慢推过去帮你挡住视线 10 秒~', playerReply: '餐车战术启动，老板根本过不来！' }
      ]
    },
    {
      prompt: '“出差报销单需要我帮你盖个乘务章证明准点吗？”',
      options: [
        { label: '太需要了！（免费）', desc: '默契+1 · 未来 12 秒全区收益 +25%', cost: 0, fx: { speedBoostSec: 12, speedBoostMult: 1.25 }, npcReply: '盖好啦！出差补贴稳稳到手！', playerReply: '工作效率直接拉满，摸鱼都更理直气壮！' },
        { label: '顺便问下几点到站（免费）', desc: '怀疑值清零 + 大招 +25%', cost: 0, fx: { suspicion: -100, ult: 25 }, npcReply: '还有两站就解放啦，沉住气！', playerReply: '胜利就在眼前，再摸最后两站！' }
      ]
    },
    {
      prompt: '“列车员刚巡检完，接下来 2 次老板回头是真是假我都听清了！”',
      options: [
        { label: '快剧透给我！（免费）', desc: '默契+1 · 看穿接下来 2 次真假回头', cost: 0, fx: { predict: 2 }, npcReply: '嘘，记好了，他这次大概率是假动作晃你！', playerReply: '高铁情报网名不虚传！' },
        { label: '请你喝瓶气泡水（花 ¥12）', desc: '挡枪冷却清零 + 补贴 +¥36', cost: 12, fx: { resetCover: true, cash: 36 }, npcReply: '谢谢！有情况我第一时间拍你椅背！', playerReply: '有乘务姐姐照应，这趟差出得值！' }
      ]
    }
  ],
  npc_canteen_auntie: [
    {
      prompt: '“小伙子最近加班瘦了，阿姨这勺大鸡腿稳稳给你颠满！”',
      options: [
        { label: '加份秘制卤蛋鸡腿（花 ¥15）', desc: '默契+1 · 恢复 1 颗心 + 班味清零', cost: 15, fx: { heal: 1, banwei: -100 }, npcReply: '多吃点才有力气应付陈主管嘛！', playerReply: '阿姨手一点都不抖，亲人啊！' },
        { label: '多盛一勺免费例汤（免费）', desc: '立即获得 +¥28 餐补 + 怀疑 -25%', cost: 0, fx: { cash: 28, suspicion: -25 }, npcReply: '慢点喝，陈主管还在窗口排队呢~', playerReply: '喝完热汤继续摸鱼！' }
      ]
    },
    {
      prompt: '“嘘！陈主管刚才也在打菜，他往左边窗口走了！”',
      options: [
        { label: '躲到打饭窗口盲区（免费）', desc: '默契+1 · 获得 1 层免抓护盾', cost: 0, fx: { shield: 1 }, npcReply: '往我餐台后面蹲一蹲，他看不见！', playerReply: '食堂盲区风水宝地！' },
        { label: '趁乱多抢个鸡腿（免费）', desc: '10 秒收益 +25% + 怀疑 +10%', cost: 0, fx: { speedBoostSec: 10, speedBoostMult: 1.25, suspicion: 10 }, npcReply: '手速真快，今天鸡腿全归你！', playerReply: '抢到现烤鸡腿，干饭魂燃烧！' }
      ]
    },
    {
      prompt: '“今天食堂发水果酸奶，你要草莓味还是原味？”',
      options: [
        { label: '草莓味！顺便聊两句（免费）', desc: '默契+1 · 大招能量 +35%', cost: 0, fx: { ult: 35 }, npcReply: '甜甜蜜蜜上班才不苦嘛！', playerReply: '喝完酸奶，大招直接蓄力！' },
        { label: '拿两杯分给同事（免费）', desc: '挡枪冷却清零 + 补贴 +¥24', cost: 0, fx: { resetCover: true, cash: 24 }, npcReply: '懂事！同事待会儿肯定帮你放风！', playerReply: '人情世故拿捏得死死的！' }
      ]
    },
    {
      prompt: '“后厨刚出锅一盘炸鸡柳，我偷偷给你留了半份！”',
      options: [
        { label: '太感动了炫光它！（免费）', desc: '默契+1 · 立即入账 +¥38', cost: 0, fx: { cash: 38 }, npcReply: '快吃快吃，别让考勤抓着！', playerReply: '带薪吃炸鸡柳，人生巅峰！' },
        { label: '请阿姨帮忙看门（花 ¥10）', desc: '看穿接下来 2 次老板真假回头', cost: 10, fx: { predict: 2 }, npcReply: '放心，他一端盘子我就给你递眼神！', playerReply: '食堂情报局上线！' }
      ]
    }
  ],
  npc_delivery_bro: [
    {
      prompt: '“兄弟！电梯里信号差，我帮你把开门键按住三秒！”',
      options: [
        { label: '谢谢哥！顺便拿奶茶（免费）', desc: '默契+1 · 班味 -25% + 入账 +¥26', cost: 0, fx: { banwei: -25, cash: 26 }, npcReply: '不客气！这单备注写了要快，先溜了！', playerReply: '外卖小哥永远的神！' },
        { label: '让他顺路去引走老板（花 ¥15）', desc: '获得 1 层挡枪护盾 + 怀疑清零', cost: 15, fx: { shield: 1, suspicion: -100 }, npcReply: '没问题，我去喊一嗓子“林总您的外卖到了”！', playerReply: '声东击西太绝了！' }
      ]
    },
    {
      prompt: '“我手里还有单加急冰美式，收件人写的是你们组？”',
      options: [
        { label: '帮签收领跑腿福利（免费）', desc: '默契+1 · 大招能量 +40%', cost: 0, fx: { ult: 40 }, npcReply: '谢啦兄弟，给你点个大大的赞！', playerReply: '互相帮忙，好运连连！' },
        { label: '蹭一口冰美式提神（免费）', desc: '10 秒收益 +20% + 预警延长 8 秒', cost: 0, fx: { speedBoostSec: 10, speedBoostMult: 1.2, warnExtendSec: 8 }, npcReply: '小心林总在 8 楼等电梯呢！', playerReply: '提前知道楼层，稳稳避开！' }
      ]
    },
    {
      prompt: '“这栋楼电梯太慢了，我教你一招卡楼层躲查岗！”',
      options: [
        { label: '快教我！（免费）', desc: '默契+1 · 看穿接下来 2 次真假回头', cost: 0, fx: { predict: 2 }, npcReply: '看指示灯闪两下就是假停，直接继续摸！', playerReply: '电梯学大师实锤！' },
        { label: '给个五星好评鼓励（免费）', desc: '挡枪冷却清零 + 班味 -15%', cost: 0, fx: { resetCover: true, banwei: -15 }, npcReply: '谢谢老铁，祝你今天准点下班！', playerReply: '五星好评换来满满好运！' }
      ]
    },
    {
      prompt: '“今天下单满减多了两张免单券，分你一张！”',
      options: [
        { label: '白嫖真香！（免费）', desc: '默契+1 · 立即入账 +¥35', cost: 0, fx: { cash: 35 }, npcReply: '哈哈拿去点下午茶，别跟老板客气！', playerReply: '今天省了一顿午饭钱！' },
        { label: '留着当挡箭牌（免费）', desc: '恢复 1 颗心（未满时）+ 怀疑 -30%', cost: 0, fx: { heal: 1, suspicion: -30 }, npcReply: '有需要随时喊我外卖支援！', playerReply: '外卖救援队随时待命！' }
      ]
    }
  ],
  npc_camp_coach: [
    {
      prompt: '“露营团建开始！老板待会儿讲话，记得使劲鼓掌别露馅！”',
      options: [
        { label: '跟着教练学鼓掌节奏（免费）', desc: '默契+1 · 12 秒收益 +25%', cost: 0, fx: { speedBoostSec: 12, speedBoostMult: 1.25 }, npcReply: '对对对！眼神要真诚，心里可以摸鱼！', playerReply: '学会了，这叫氛围组顶级演技！' },
        { label: '借口去搬矿泉水躲懒（免费）', desc: '怀疑值清零 + 班味 -20%', cost: 0, fx: { suspicion: -100, banwei: -20 }, npcReply: '快去草坪后面阴凉处歇会！', playerReply: '草坪吹风比工位舒服多了！' }
      ]
    },
    {
      prompt: '“下一个破冰游戏要分组了，我把你分到最划水那组！”',
      options: [
        { label: '教练太懂我了！（免费）', desc: '默契+1 · 获得 1 层免抓护盾', cost: 0, fx: { shield: 1 }, npcReply: '放心，你们组只需要在后面喊加油就行！', playerReply: '带薪露营就是这么快乐！' },
        { label: '顺便摸一串烧烤摊福利（花 ¥12）', desc: '恢复 1 颗心 + 入账 +¥32', cost: 12, fx: { heal: 1, cash: 32 }, npcReply: '烤翅刚刷完酱，趁热吃！', playerReply: '团建唯一真香环节：吃烧烤！' }
      ]
    },
    {
      prompt: '“嘘，看到老吴拿小喇叭走过来没有？我帮你吹哨岔开他！”',
      options: [
        { label: '吹哨掩护我！（免费）', desc: '默契+1 · 预警延长 10 秒', cost: 0, fx: { warnExtendSec: 10 }, npcReply: '哔——全员集合做深蹲！老吴注意力被我引走了！', playerReply: '教练这波掩护满分！' },
        { label: '趁机攒满大招能量（免费）', desc: '大招能量 +40%', cost: 0, fx: { ult: 40 }, npcReply: '加油，待会儿放个大招震慑全场！', playerReply: '团建摸鱼能量蓄满！' }
      ]
    },
    {
      prompt: '“户外抽奖箱还剩最后一个露营保温杯，猜猜归谁？”',
      options: [
        { label: '直接抱走！（免费）', desc: '默契+1 · 入账 +¥36', cost: 0, fx: { cash: 36 }, npcReply: '恭喜！露营摸鱼幸运星就是你！', playerReply: '白捡一个保温杯！' },
        { label: '打听老板等会往哪巡逻（免费）', desc: '看穿接下来 2 次真假回头', cost: 0, fx: { predict: 2 }, npcReply: '他等会儿要去帐篷区转一圈，先假晃！', playerReply: '草坪雷达启动！' }
      ]
    }
  ],
  npc_live_host: [
    {
      prompt: '“家人们注意！直播间镜头正在扫工位，快配合演个爆单气氛！”',
      options: [
        { label: '狂发弹幕帮忙刷人气（免费）', desc: '默契+1 · 入账 +¥34 + 怀疑 -20%', cost: 0, fx: { cash: 34, suspicion: -20 }, npcReply: '哇感谢榜一打工人刷的好评，给你发福利！', playerReply: '顺手拿个直播间福袋！' },
        { label: '躲到补光灯死角里（免费）', desc: '获得 1 层免抓护盾', cost: 0, fx: { shield: 1 }, npcReply: '站灯架后面，摄像头完全拍不到你！', playerReply: '灯光死角简直完美！' }
      ]
    },
    {
      prompt: '“3、2、1 上链接！老板刚去盯后台 GMV 数据了！”',
      options: [
        { label: '趁机全速冲刺一波（免费）', desc: '默契+1 · 10 秒收益 +25%', cost: 0, fx: { speedBoostSec: 10, speedBoostMult: 1.25 }, npcReply: '趁这波流量一起起飞！', playerReply: '直播间带薪冲浪太爽了！' },
        { label: '喝口主播润喉茶歇会（免费）', desc: '班味 -30% + 大招 +30%', cost: 0, fx: { banwei: -30, ult: 30 }, npcReply: '罗汉果茶超解乏，快喝一口！', playerReply: '瞬间去班味！' }
      ]
    },
    {
      prompt: '“我手里有张测试用的超级优惠券，要帮你顺手折现成积分吗？”',
      options: [
        { label: '马上安排！（免费）', desc: '默契+1 · 立即入账 +¥38', cost: 0, fx: { cash: 38 }, npcReply: '叮！部门福利已到账，记得给直播点个赞~', playerReply: '带货直播间福利真多！' },
        { label: '帮我看下陈主管啥时候进镜（免费）', desc: '看穿接下来 2 次真假回头', cost: 0, fx: { predict: 2 }, npcReply: '我有前置广角镜，他一抬脚我就提醒你！', playerReply: '广角镜反侦察启动！' }
      ]
    },
    {
      prompt: '“下播前还有个神秘盲盒，要不要拆开看看？”',
      options: [
        { label: '拼手气拆盲盒！（花 ¥12）', desc: '恢复 1 颗心 + 预警延长 8 秒', cost: 12, fx: { heal: 1, warnExtendSec: 8 }, npcReply: '哇拆出隐藏款急救包！', playerReply: '欧皇附体！' },
        { label: '留着下次掩护用（免费）', desc: '挡枪冷却清零 + 怀疑清零', cost: 0, fx: { resetCover: true, suspicion: -100 }, npcReply: '下次陈主管查岗我直接拉他出镜！', playerReply: '这招真狠，我喜欢！' }
      ]
    }
  ],
  npc_print_tech: [
    {
      prompt: '“别慌，我刚刚给林总电脑推了个 20 分钟的系统大更新！”',
      options: [
        { label: '老铁真牛！趁机狂摸（免费）', desc: '默契+1 · 12 秒收益 +25%', cost: 0, fx: { speedBoostSec: 12, speedBoostMult: 1.25 }, npcReply: '正在配置 Windows 更新 1%，他一时半会盯不过来！', playerReply: 'IT 部门才是公司隐藏大Boss！' },
        { label: '顺便帮我清理浏览器记录（免费）', desc: '怀疑值直接清零 + 班味 -15%', cost: 0, fx: { suspicion: -100, banwei: -15 }, npcReply: '全盘无痕清理完成，稳得一批！', playerReply: '安全感直接拉满！' }
      ]
    },
    {
      prompt: '“复印机卡纸了，我故意修慢点帮你把门挡住！”',
      options: [
        { label: '配合演技蹲着找螺丝（免费）', desc: '默契+1 · 获得 1 层免抓护盾', cost: 0, fx: { shield: 1 }, npcReply: '拿着这把扳手装样子，老板绝不怀疑你！', playerReply: '跨部门联防联控！' },
        { label: '顺手把冗余耗材报废领补贴（免费）', desc: '入账 +¥32 + 大招 +25%', cost: 0, fx: { cash: 32, ult: 25 }, npcReply: '这笔办公经费我给你签字通过！', playerReply: 'IT 小哥太够意思了！' }
      ]
    },
    {
      prompt: '“我在路由器后台看到林总手机连上会议室 Wi-Fi 了。”',
      options: [
        { label: '快给我开个预警脚本！（免费）', desc: '默契+1 · 看穿接下来 2 次真假回头', cost: 0, fx: { predict: 2 }, npcReply: '已接入局域网探测，假动作一眼看穿！', playerReply: '科技改变摸鱼生活！' },
        { label: '借我个机械键盘爽敲两下（免费）', desc: '大招能量 +40%', cost: 0, fx: { ult: 40 }, npcReply: '青轴声音超响，装忙效果一流！', playerReply: '哒哒哒一响，老板最放心！' }
      ]
    },
    {
      prompt: '“机房里备了冰阔落和备用心率药水，随便挑！”',
      options: [
        { label: '喝冰阔落去班味（免费）', desc: '默契+1 · 班味 -35% + 入账 +¥22', cost: 0, fx: { banwei: -35, cash: 22 }, npcReply: '快乐水下肚，烦恼全没有！', playerReply: '机房空调+冰阔落=天堂！' },
        { label: '拿急救包保命（花 ¥15）', desc: '恢复 1 颗心 + 挡枪冷却清零', cost: 15, fx: { heal: 1, resetCover: true }, npcReply: '备好稳妥，万一被抓还能救回来！', playerReply: '有备无患，继续冲！' }
      ]
    }
  ],
  npc_wfh_dog: [
    {
      prompt: '“汪汪！（旺财叼着拖鞋蹭你腿，似乎在提醒你放松一下~）”',
      options: [
        { label: '狂揉旺财狗头 5 秒（免费）', desc: '默契+1 · 班味直接清零 + 怀疑 -30%', cost: 0, fx: { banwei: -100, suspicion: -30 }, npcReply: '呜~汪！（旺财开心打滚，帮你挡住摄像头！）', playerReply: '居家办公有小狗陪伴，幸福感爆棚！' },
        { label: '喂一根磨牙肉干（花 ¥12）', desc: '获得 1 层挡枪护盾（旺财咬断网线）', cost: 12, fx: { shield: 1 }, npcReply: '汪！汪！（旺财守在书房门口当保安！）', playerReply: '旺财：这个家有我守着，放心摸！' }
      ]
    },
    {
      prompt: '“汪！（旺财冲着屏幕叫了两声，好像听见老周要发视频连线了！）”',
      options: [
        { label: '奖励旺财小饼干（免费）', desc: '默契+1 · 预警延长 10 秒', cost: 0, fx: { warnExtendSec: 10 }, npcReply: '汪呜~（旺财提前蹲守提醒你切屏！）', playerReply: '不愧是神犬，警觉性比雷达还高！' },
        { label: '让旺财入镜卖萌混过去（免费）', desc: '看穿接下来 2 次查岗真假', cost: 0, fx: { predict: 2 }, npcReply: '汪！（老周看到旺财都忍不住笑场了！）', playerReply: '萌宠战术无敌！' }
      ]
    },
    {
      prompt: '“旺财从沙发底下叼出一个亮晶晶的私房福利！”',
      options: [
        { label: '笑纳旺财的孝敬（免费）', desc: '默契+1 · 立即入账 +¥38', cost: 0, fx: { cash: 38 }, npcReply: '汪汪！（今天加罐头，剩下的归你！）', playerReply: '旺财连私房钱都掏出来了！' },
        { label: '和旺财一起睡个回笼觉（免费）', desc: '大招能量 +40%', cost: 0, fx: { ult: 40 }, npcReply: '呼噜呼噜…（一人一狗满血复活！）', playerReply: '居家回笼觉充能 100%！' }
      ]
    },
    {
      prompt: '“旺财把居家睡衣抱过来，示意你穿舒服点继续摸！”',
      options: [
        { label: '开启居家懒人模式（免费）', desc: '默契+1 · 12 秒收益 +25%', cost: 0, fx: { speedBoostSec: 12, speedBoostMult: 1.25 }, npcReply: '汪！（家里我最大，老板管不着！）', playerReply: '穿着睡衣赚工资，神仙日子！' },
        { label: '给旺财顺顺毛保平安（花 ¥10）', desc: '恢复 1 颗心 + 挡枪冷却清零', cost: 10, fx: { heal: 1, resetCover: true }, npcReply: '汪！（旺财给你一个大大的狗爪印祝福！）', playerReply: '摸完旺财又满血了！' }
      ]
    }
  ],
  npc_gala_mc: [
    {
      prompt: '“尾牙狂欢夜！下一轮抽特等奖，我悄悄把你名字多塞两张！”',
      options: [
        { label: '太够意思了！（免费）', desc: '默契+1 · 立即入账 +¥45 年终抽奖金', cost: 0, fx: { cash: 45 }, npcReply: '嘘！中了请我喝奶茶就行！', playerReply: '年终尾牙直接起飞！' },
        { label: '给我发张免罚金牌（花 ¥18）', desc: '获得 1 层免抓护盾 + 班味清零', cost: 18, fx: { shield: 1, banwei: -100 }, npcReply: '今晚过年，谁也别想扣你工资！', playerReply: '有免罚金牌在手，稳如泰山！' }
      ]
    },
    {
      prompt: '“林总等会儿要上台敬酒，台下这片黑灯正好方便摸鱼！”',
      options: [
        { label: '借舞台灯光掩护全速摸（免费）', desc: '默契+1 · 12 秒收益 +25%', cost: 0, fx: { speedBoostSec: 12, speedBoostMult: 1.25 }, npcReply: '音乐起！灯光暗下来，开始狂飙！', playerReply: '台上一片欢呼，台下疯狂进账！' },
        { label: '请司仪帮我看住主桌（免费）', desc: '看穿接下来 2 次真假回头', cost: 0, fx: { predict: 2 }, npcReply: '我在台上居高临下看得一清二楚，包在我身上！', playerReply: '高空鹰眼司仪上线！' }
      ]
    },
    {
      prompt: '“年会游戏缺个气氛组，上台领个纪念奖吧！”',
      options: [
        { label: '领个阳光普照大礼包（免费）', desc: '默契+1 · 大招能量 +45%', cost: 0, fx: { ult: 45 }, npcReply: '谢谢捧场，后台能量直接给你加满！', playerReply: '纪念奖也能蓄满大招！' },
        { label: '把奖品分给同事换人脉（免费）', desc: '挡枪冷却清零 + 怀疑清零', cost: 0, fx: { resetCover: true, suspicion: -100 }, npcReply: '全桌都成了你的掩护队友！', playerReply: '尾牙社交牛人！' }
      ]
    },
    {
      prompt: '“最后一道大菜佛跳墙上桌啦，吃完更有劲迎战 18:00！”',
      options: [
        { label: '狠狠炫两大勺（免费）', desc: '默契+1 · 恢复 1 颗心 + 入账 +¥28', cost: 0, fx: { heal: 1, cash: 28 }, npcReply: '吃饱喝足，今晚奖金翻倍冲！', playerReply: '年会佛跳墙真香！' },
        { label: '偷偷打包一份带回家（免费）', desc: '预警延长 10 秒 + 班味 -25%', cost: 0, fx: { warnExtendSec: 10, banwei: -25 }, npcReply: '打包盒我都给你准备好了！', playerReply: '吃不完兜着走，绝不浪费！' }
      ]
    }
  ]
};

// 点击同事互动对话（保留旧表兜底）
const NPC_CHAT_POOL = {
  buddy: [
    {
      prompt: '“听说老板刚在群里发火，你要不要避避风头？”',
      options: [
        { label: '请喝奶茶套近乎', desc: '花 ¥20，掩护冷却清零 + 班味 -15%', cost: 20, effect: 'milkTeaCover', npcReply: '谢啦！有事我立刻帮你挡着！', playerReply: '好兄弟，回头请你吃大餐！' },
        { label: '互相帮忙放风', desc: '免费，获得 10 秒预警延长', cost: 0, effect: 'warnExtend10s', npcReply: '没问题，走廊一有动静我咳嗽！', playerReply: '稳！互相照应！' }
      ]
    },
    {
      prompt: '“哥，我这页报表公式报错了，顺便给你看一眼走廊！”',
      options: [
        { label: '顺手帮改公式', desc: '免费，怀疑值 -18 + 班味 -10%', cost: 0, effect: 'coffeeBanwei', npcReply: '太强了！老板过来我帮你顶住！', playerReply: '小意思，VLOOKUP 我最熟~' },
        { label: '借位挡视线', desc: '花 ¥20，直接获 1 次临时挡枪护盾', cost: 20, effect: 'internShield', npcReply: '收到！我假装跟你核对需求！', playerReply: '这波配合满分！' }
      ]
    },
    {
      prompt: '“老板刚才往这边瞟了一眼，咱们演一下正在热烈讨论！”',
      options: [
        { label: '指着屏幕疯狂点头', desc: '免费，获得 10 秒预警延长', cost: 0, effect: 'warnExtend10s', npcReply: '对对对，这个颗粒度很关键！', playerReply: '已进入影帝状态！' },
        { label: '请喝冰美式续命', desc: '花 ¥20，掩护冷却清零 + 班味 -15%', cost: 20, effect: 'milkTeaCover', npcReply: '冰美式到位，战斗力拉满！', playerReply: '干杯，继续摸鱼！' }
      ]
    }
  ],
  gossip: [
    {
      prompt: '“刚路过老板办公室，猜我听见啥惊天大瓜了？”',
      options: [
        { label: '塞块饼干套情报', desc: '免费，看穿接下来 2 次真假回头', cost: 0, effect: 'snackIntel2', npcReply: '悄悄告诉你，老板接下来两步我看透了！', playerReply: '不愧是情报局局长！' },
        { label: '顺手蹭顿下午茶', desc: '免费，直接得 ¥45 福利 + 班味 -10%', cost: 0, effect: 'teaBonus45', npcReply: '来，这块曲奇和奶茶分你一半！', playerReply: '蹭吃蹭喝最快乐！' }
      ]
    },
    {
      prompt: '“行政刚补了满柜子小零食，老板还不知道呢！”',
      options: [
        { label: '赶紧顺一包回来', desc: '免费，直接得 ¥45 福利 + 班味 -10%', cost: 0, effect: 'hrBonus', npcReply: '快揣兜里，别被老板撞见~', playerReply: '血赚一波下午茶！' },
        { label: '打听老板行程', desc: '免费，看穿接下来 2 次真假回头', cost: 0, effect: 'snackIntel2', npcReply: '我刚看他往哪边走，全都标给你！', playerReply: '有情报就是稳！' }
      ]
    },
    {
      prompt: '“听说今天下班前老板要突击查周报，快听我剧透！”',
      options: [
        { label: '竖起耳朵听细节', desc: '免费，看穿接下来 2 次真假回头', cost: 0, effect: 'snackIntel2', npcReply: '真假动作我都摸清规律啦！', playerReply: '稳了，提前预判！' },
        { label: '喝口热茶压压惊', desc: '免费，怀疑值 -18 + 班味 -10%', cost: 0, effect: 'coffeeBanwei', npcReply: '喝口茶歇会儿，别慌~', playerReply: '班味瞬间消散一半！' }
      ]
    }
  ],
  cat: [
    {
      prompt: '橘猫摇着尾巴蹭过来：“喵呜~（今天想怎么撸我？）”',
      options: [
        { label: '狂撸猫肚皮', desc: '免费，班味清零 + 暂存袋额外 +¥30', cost: 0, effect: 'petCatClear', npcReply: '呼噜呼噜~（舒服得翻肚皮）', playerReply: '班味清零，精神百倍！' },
        { label: '塞根小鱼干', desc: '免费，休息区暂存倍率升至 2.5 倍 (12秒)', cost: 0, effect: 'catBoost25x', npcReply: '喵！（叼走小鱼干帮你望风）', playerReply: '猫猫保佑，疯狂搜刮！' }
      ]
    },
    {
      prompt: '橘猫趴在零食角旁边眨眼：“喵~老板好像快逛过来了？”',
      options: [
        { label: '挠挠猫下巴', desc: '免费，班味清零 + 暂存袋额外 +¥30', cost: 0, effect: 'petCatClear', npcReply: '喵~摸完这把赶紧撤回工位！', playerReply: '收到！猫猫预警最灵！' },
        { label: '喂它小鱼干', desc: '免费，休息区暂存倍率升至 2.5 倍 (12秒)', cost: 0, effect: 'catBoost25x', npcReply: '咪呜~给你开 2.5 倍摸鱼光环！', playerReply: '冲冲冲，赚够回工位！' }
      ]
    },
    {
      prompt: '橘猫把爪子搭在你手背上：“喵~带薪撸猫时间到！”',
      options: [
        { label: '狠狠吸一口橘猫', desc: '免费，班味清零 + 暂存袋额外 +¥30', cost: 0, effect: 'petCatClear', npcReply: '喵呜！（被吸得一脸懵）', playerReply: '幸福感拉满！' },
        { label: '约定一起摸鱼', desc: '免费，获得 10 秒预警延长', cost: 0, effect: 'warnExtend10s', npcReply: '喵~我耳朵灵着呢，帮你听脚步！', playerReply: '猫猫雷达启动！' }
      ]
    }
  ]
};

// ==================== 保留给旧模块兼容的扩展表 ====================
const DAILY_RULES = [
  { id: 'bonus15', title: '摸鱼补贴日', desc: '全区摸鱼收益 +15%', salaryMult: 1.15 },
  { id: 'gossipUp', title: '茶水间爆料日', desc: '茶水间八卦充能 +30%', gossipMult: 1.3 },
  { id: 'calmRest', title: '空调舒适日', desc: '休息区警觉涨速 -20%', restAlertMult: 0.8 },
  { id: 'fastBoss', title: '高危冲刺日', desc: '老板巡逻 +10%，全区收益 +25%', bossMult: 1.1, salaryMult: 1.25 }
];

const ROGUE_CARDS = [
  { id: 'laowuGaze', ico: '👀', tag: '工位流', name: '老吴的凝视', desc: '工位摸鱼收益 +35%，鱼干产出加快' },
  { id: 'restVip', ico: '🛋️', tag: '口袋流', name: '休息区VIP卡', desc: '休息区暂存收益 +65%，警觉上涨 +15%' },
  { id: 'coffeeBond', ico: '☕', tag: '同事流', name: '冰美式交情', desc: '同事互助涨速 +50%，掩护冷却更快' },
  { id: 'gossipRadar', ico: '📡', tag: '情报流', name: '八卦雷达', desc: '茶水间八卦充能 +40%，老板预警 +0.6s' },
  { id: 'dualScreen', ico: '🖥️', tag: '稳健流', name: '双屏摸鱼', desc: '松手装忙时仍保留 25% 被动收益' },
  { id: 'extraCough', ico: '🗣️', tag: '同事流', name: '默契暗号', desc: '同事掩护触发时额外多挡 1 次抓包' },
  { id: 'thickFace', ico: '🧱', tag: '生存流', name: '厚脸皮护盾', desc: '怀疑值上涨速度降低 25%' },
  { id: 'paidSprint', ico: '⚡', tag: '游击流', name: '带薪疾跑', desc: '切区瞬间降低 6 点怀疑值，逃离更顺滑' },
  { id: 'fishMagnet', ico: '🧲', tag: '暴击流', name: '鱼干暴击', desc: '工位吐鱼干有 18% 概率触发双倍奖金' },
  { id: 'metronome', ico: '🎵', tag: '狂热流', name: '摸鱼节拍器', desc: '连摸狂热持续时间 +50%' },
  { id: 'privacyFilm', ico: '📱', tag: '隐匿流', name: '防窥钢化膜', desc: '老板预警阶段怀疑增长减少 35%' },
  { id: 'laowuAura', ico: '🐟', tag: '进化流', name: '老吴护体', desc: '抽屉咸鱼每进化 1 级，全区收益 +8%' }
];

const GOSSIP_CARDS = [
  { id: 'pptWig', ico: '💇', name: '老板假发是PPT做的', desc: '老板预警时间额外 +0.7s' },
  { id: 'topDirt', ico: '📸', name: '卷王的摸鱼截图', desc: '获得时立刻清空 25 点怀疑值' },
  { id: 'teaMaster', ico: '🍵', name: '茶水间情报网', desc: '每次聊八卦额外掉 ¥30 吃瓜奖' },
  { id: 'acRemote', ico: '❄️', name: '空调遥控器在我这', desc: '老板巡逻速度降低 15%' },
  { id: 'pieGuokui', ico: '🫓', name: '画饼转化锅盔', desc: '老板画饼反送 +¥45 精神补贴' },
  { id: 'sofaCoupon', ico: '🎟️', name: '午休沙发通行证', desc: '休息区警觉涨速减半' },
  { id: 'officeBuddy', ico: '🤝', name: '工位好搭子', desc: '同事互助值自动缓慢 +1/秒' },
  { id: 'hrAlt', ico: '🕶️', name: '神秘护身符', desc: '被抓时 30% 概率触发“假装没看见”' }
];

// 兼容字段（ENABLE_V4_LEGACY = false 时局内不触发弹窗）
const DIALOGUES = {
  30: {
    speaker: '工位互助 · 同事小陈',
    text: '“需要我帮你看住过道方向吗？”',
    choices: [
      { label: '“好嘞，互相打掩护！”', hint: '互助 +20，同事区收益 +30%', effect: 'c30A' },
      { label: '“帮我望风！”', hint: '怀疑 -12，互助 +8', effect: 'c30B' }
    ]
  },
  65: {
    speaker: '工位互助 · 同事小陈',
    text: '“18:00 到了要不要一起打卡下班？”',
    choices: [
      { label: '“工牌已经准备好冲门了！”', hint: '互助 +25，同事区收益翻倍', effect: 'c65A' },
      { label: '“我先存完这份表格”', hint: '工作进度 +8%，班味 +12%', effect: 'c65B' }
    ]
  }
};

const TASKS = [
  { id: 'visit4', label: '四个区域各打卡 1 次', target: 4, reward: 100 },
  { id: 'fav50', label: '同事互助达到 50', target: 50, reward: 120 },
  { id: 'extract180', label: '休息区安全存回 ¥180', target: 180, reward: 150 },
  { id: 'gossip2', label: '茶水间刷出 2 条情报', target: 2, reward: 120 },
  { id: 'evo1', label: '工位喂鱼进化 1 次', target: 1, reward: 100 },
  { id: 'dodge3', label: '在老板盯人下成功装忙 3 次', target: 3, reward: 130 }
];

const FISH_EVOS = [
  { lv: 1, name: '咸鱼仔', cost: 0, color: '#7dd3fc' },
  { lv: 2, name: '倔强胖头鱼', cost: 8, color: '#38bdf8' },
  { lv: 3, name: '老吴预备役', cost: 15, color: '#f59e0b' },
  { lv: 4, name: '老吴本吴', cost: 24, color: '#fde047' }
];

// 【摸鱼装备库】4 项免费金币永久升级（Lv.0 -> Lv.5）
const GEAR_UPGRADES = [
  { id: 'privacyFilm', ico: '📱', name: '防窥手机膜', desc: '基础摸鱼工资速度 +12%/级', maxLv: 5, costs: [300, 600, 1200, 2000, 3200] },
  { id: 'rearMirror', ico: '🪞', name: '工位后视镜', desc: '老板回头预警时间 +0.08秒/级', maxLv: 5, costs: [300, 600, 1200, 2000, 3200] },
  { id: 'silentKey', ico: '⌨️', name: '静音机械键盘', desc: '班味涨速 -10%/级，装忙降怀疑加快', maxLv: 5, costs: [300, 600, 1200, 2000, 3200] },
  { id: 'milkTeaFund', ico: '🧋', name: '同事奶茶基金', desc: '掩护冷却 -12%/级，休息区倍率 +0.15/级', maxLv: 5, costs: [300, 600, 1200, 2000, 3200] }
];

// 【摸鱼装备库】3 项单局消耗道具（纯免费游戏金币购买，开局自动带入消耗 1 个）
const CONSUMABLES = [
  { id: 'decoyDoll', ico: '🪆', name: '替身草人', desc: '本局抵挡 1 次老板抓包', price: 300 },
  { id: 'icedAmericano', ico: '🧊', name: '加冰美式', desc: '开局自带 15 秒双倍摸鱼工资', price: 250 },
  { id: 'fakeoutRadar', ico: '📡', name: '假动作雷达', desc: '本局所有区域直接看穿老板真假回头', price: 350 }
];

// 局外摸鱼点永久升级（纯免费局内赚取）
const UPGRADES = [
  { id: 'fishBag', ico: '🎒', name: '加厚鱼干袋', desc: '全区基础收益 +10%/级', maxLv: 5, baseCost: 35, stepCost: 35 },
  { id: 'thickSkin', ico: '🛡️', name: '工位厚脸皮', desc: '怀疑涨速 -8%/级', maxLv: 5, baseCost: 40, stepCost: 35 },
  { id: 'espresso', ico: '☕', name: '美式社交力', desc: '互助与八卦速度 +15%/级', maxLv: 5, baseCost: 40, stepCost: 35 },
  { id: 'sofaPad', ico: '🛋️', name: '静音软坐垫', desc: '休息区警觉涨速 -10%/级', maxLv: 5, baseCost: 35, stepCost: 35 }
];

const NPC_LEADERBOARD = [
  { name: '老吴本吴', tag: '带薪摸鱼王', score: 1520 },
  { name: '卷王陀螺', tag: 'PPT幸存者', score: 1210 },
  { name: '卡皮巴拉', tag: '茶水间情报员', score: 1020 },
  { name: '哈基米', tag: '工位预警猫', score: 890 },
  { name: '行政大姐', tag: '职场隐身人', score: 740 },
  { name: '同事小陈', tag: '工位好搭子', score: 610 },
  { name: '实习生小王', tag: '带薪萌新', score: 430 }
];

const QUICK_NAMES = ['工位战神', '摸鱼仙人', '带薪王者', 'Excel影帝', '键盘侠客', '奶茶大师', '准点飞人', '咸鱼战神', '吃瓜局长', '下班先锋'];

const DANMAKU_POOL = [
  '老吴——', '那个那个那个…老板来了！', '退退退！', '班味浓得呛眼睛',
  '淡淡的死感拉满', '棘背龙形态启动！', '快切回工位存钱！', '哈基米大军出击！',
  '世界是个草台班子', '对齐一下颗粒度', '已老实，求放过', '18:00 冲刺下班！'
];

module.exports = {
  GAME_META, ENABLE_V4_LEGACY, FEATURE_FLAGS, ASSET_PATHS, AD_CONFIG, IAP_CONFIG,
  CONFIG, ZONES, LEVELS, BOSS_PROFILES, NPC_PROFILES, SCENE_LAYOUT,
  RANDOM_EVENTS, LIGHT_ROGUE_CARDS, OPENING_BUFFS,
  GEAR_UPGRADES, CONSUMABLES,
  SKINS, TITLES, DAILY_TASKS_CONFIG, CHECKIN_REWARDS, DAILY_CHALLENGES, SLACK_CODEX,
  CATCH_QUOTES, CATCH_QUOTES_BY_SCENE,
  ULT_SKILLS, ENDLESS_SCENES,
  BOSS_SPEECH, PLAYER_SPEECH, NPC_CHAT_POOL, NPC_CHAT_POOL_BY_ID,
  DAILY_RULES, ROGUE_CARDS, GOSSIP_CARDS, DIALOGUES, TASKS,
  FISH_EVOS, UPGRADES, NPC_LEADERBOARD, QUICK_NAMES, DANMAKU_POOL
};
