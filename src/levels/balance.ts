/**
 * ============================================================================================
 *  BALANCE TABLE: the ONE place to tune difficulty. No level logic needs to change.
 * ============================================================================================
 *
 *  timeLimit  seconds for the level
 *  tune       numeric knobs the level logic reads through `ctx.tune` (speeds, durations, radii...)
 *             → names must exist in the level's own `tune` defaults (LevelRegistry warns on typos)
 *  mercy      how each knob changes PER PITY LEVEL (0..3), as a fraction of its value:
 *             value × (1 + mercy × pity).  +0.1 = 10 % bigger per level, −0.1 = 10 % smaller.
 *             e.g. HIT_R: +0.1 → at pity 3 the mosquito hit radius is 30 % larger.
 *  pity       3 half-joking lines the kid says when he feels sorry for you (pity 1, 2, 3).
 *             They point at the RULE or the TRICK, never at the full solution.
 *
 *  Pity level comes from the current streak on that level (see systems/StreakTracker.ts):
 *    score = attempts in a row without winning + near misses in that streak
 *    pity 1 at score ≥ PITY_AT[0], 2 at ≥ PITY_AT[1], 3 at ≥ PITY_AT[2]
 */
import type { Lang } from '../i18n';

export const PITY_AT: readonly [number, number, number] = [3, 5, 8];
/** Master switch for the silent difficulty easing (pity lines still show when false). */
export const MERCY_ENABLED = true;

export interface LevelBalance {
  timeLimit?: number;
  tune?: Record<string, number>;
  mercy?: Record<string, number>;
  pity: Record<Lang, [string, string, string]>;
}

export const BALANCE: Record<string, LevelBalance> = {
  // ------------------------------------------------------------------------------------- 1
  '01-shy-button': {
    timeLimit: 15,
    tune: {
      CALM_NEEDED: 0.8, // s of stillness before the button gets curious
      MOVE_SPEED: 95, // finger speed (u/s) that counts as "moving". Real fingers jitter ~40–80
      APPROACH_MIN: 60, // u/s when it starts tiptoeing over
      APPROACH_MAX: 170,
      FLEE_POWER: 750,
    },
    mercy: { CALM_NEEDED: -0.15, MOVE_SPEED: 0.15, APPROACH_MIN: 0.15 },
    pity: {
      vi: ['Tớ nghĩ cái nút nó sợ cậu đấy. Cậu có... hơi hung dữ không?', 'Thử làm một bức tượng xem. Tượng thì đâu có làm ai sợ.', 'Tờ poster trên tường không phải để trang trí đâu...'],
      en: ['I think the button is scared of you. Are you being... a bit aggressive?', "Try being a statue. Statues don't scare anyone.", "That poster on the wall isn't just decoration..."],
    },
  },
  // ------------------------------------------------------------------------------------- 2
  '02-class-nap': {
    timeLimit: 22,
    tune: {
      SLEEP_NEEDED: 6.5, // s of napping to win
      FINAL_STRETCH: 0.8, // meter fraction where the rhythm changes
      AHEM: 0.75, // warning before a real turn (s)
      AHEM_FINAL: 0.6, // ...after the chalk snaps (was 0.5: too tight with ~0.25 s reaction)
      WATCH: 1.2,
      WATCH_FINAL: 1.5,
      FAKE_CHANCE: 0.4,
      DOUBLE_CHECK: 0.3, // chance of a second check in a row in the final stretch (was 0.4)
      TURN_GRACE: 0.12,
    },
    mercy: { AHEM: 0.1, AHEM_FINAL: 0.15, SLEEP_NEEDED: -0.06, DOUBLE_CHECK: -0.33 },
    pity: {
      vi: ['Thầy giáo nào cũng có một câu cửa miệng trước khi quay lại...', 'Hắt xì là phản xạ, không phải kiểm tra. Ngủ tiếp đi.', 'Khi viên phấn gãy, thầy bắt đầu nghiêm túc. Cậu cũng nên thế.'],
      en: ['Every teacher has a catchphrase before turning around...', 'A sneeze is a reflex, not an inspection. Keep sleeping.', 'When the chalk snaps, he gets serious. So should you.'],
    },
  },
  // ------------------------------------------------------------------------------------- 3
  '03-pho-delivery': {
    timeLimit: 18,
    tune: {
      INERTIA: 0.022, // how much acceleration tilts the tower
      DRAG: 0.0008, // lean from speed² (simulated: ≤80 u/s safe, ≥120 falls)
      FALL_ANGLE: 0.62, // radians
      CAT_SIT: 2.2, // s the cat blocks the way
      PUDDLE_WOBBLE: 0.2,
    },
    mercy: { INERTIA: -0.08, DRAG: -0.08, FALL_ANGLE: 0.05, CAT_SIT: -0.1 },
    pity: {
      vi: ['Ông chờ được mà. Phở thì không chờ được nếu nằm dưới sàn.', 'Con mèo không vội. Sao cậu phải vội?', 'Sàn ướt thì đi như ninja: chậm và đều.'],
      en: ["Grandpa can wait. Pho on the floor can't.", "The cat's in no hurry. Why are you?", 'Wet floor? Walk like a ninja: slow and steady.'],
    },
  },
  // ------------------------------------------------------------------------------------- 4
  '04-laundry': {
    timeLimit: 18,
    tune: {
      ROUNDS: 6,
      SWITCH_AT: 3, // round where the rule flips to WORD
      RULE_PAUSE: 1.1, // taps ignored while Mom announces the new rule (s)
      WIND_AT: 5, // last N seconds: shirts swing
      WIND_AMP: 16,
    },
    mercy: { RULE_PAUSE: 0.2, WIND_AMP: -0.25 },
    pity: {
      vi: ['Mẹ hỏi MÀU hay hỏi CHỮ? Đọc dòng nhỏ trước đã.', 'Chữ in trên áo là đồ nói dối chuyên nghiệp.', "Khi mẹ nói 'Khoan!', luật cũng khoan theo."],
      en: ['Did Mom ask for a COLOR or a WORD? Read the small line first.', 'The words on the shirts are professional liars.', "When Mom says 'Wait!', the rules change too."],
    },
  },
  // ------------------------------------------------------------------------------------- 5
  '05-mosquito': {
    timeLimit: 20,
    tune: {
      KILLS: 3,
      MAX_MISS: 3,
      HIT_R: 34, // tap radius around the landed mosquito (was 30: smaller than a fingertip)
      LAND: 1.1, // s it stays landed
      LAND_LATE: 0.7, // ...in the last LATE_AT seconds (was 0.55)
      FLY_MIN: 1.0, // s of wandering before it heads to a landing spot (was 1.2–2.0)
      FLY_MAX: 1.6,
      SPEED: 170,
      SPEED_LATE: 240,
      DIVE_SPEED: 260, // speed when heading to its landing spot: caps the time between landings
      LATE_AT: 6,
    },
    mercy: { HIT_R: 0.1, LAND: 0.1, LAND_LATE: 0.15, SPEED_LATE: -0.08 },
    pity: {
      vi: ['Đuổi muỗi lúc nó bay giống đuổi theo xe buýt đã chạy.', 'Tai cậu thông minh hơn mắt cậu trong màn này.', 'Cái gì to nhất trên tường thường... không phải con muỗi.'],
      en: ['Chasing a flying mosquito is like chasing a bus that already left.', 'Your ears are smarter than your eyes in this level.', 'The biggest thing on the wall is usually... not the mosquito.'],
    },
  },
  // ------------------------------------------------------------------------------------- 6
  '06-kite': {
    timeLimit: 20,
    tune: {
      NEED: 7, // s inside the band to win
      LIFT: 260,
      SINK: 170,
      DAMP: 2.2,
      BAND: 60, // half-height of the green band
      BAND_MIN: 40, // ...it narrows to this in the last FINAL_AT seconds (was 32)
      BAND_DRIFT: 45, // drift amplitude in the final seconds (was 60)
      FLIP_TIME: 7, // wind flips at this time... (was 8: earlier = more time to adapt)
      FLIP_INZONE: 3, // ...or after this many seconds in the band
      GUST_MIN: 80,
      GUST_MAX: 150,
      GRACE: 1.5, // the kite hovers until the first touch or this many seconds
      FINAL_AT: 5,
    },
    mercy: { BAND: 0.08, BAND_MIN: 0.12, GUST_MAX: -0.12, NEED: -0.06 },
    pity: {
      vi: ['Diều thích được nhấp nhẹ, không thích bị kéo lê.', 'Nhìn cái ống gió đi. Nó biết nhiều hơn cậu tưởng.', "Diều lộn ngược thì tay cậu cũng phải 'lộn ngược'."],
      en: ['Kites like gentle taps, not a death grip.', 'Watch the windsock. It knows more than you think.', 'Kite upside down? Your thumb goes upside down too.'],
    },
  },
  // ------------------------------------------------------------------------------------- 7
  '07-pet-cat': {
    timeLimit: 20,
    tune: {
      STROKE_PX: 900, // px of along-the-fur stroking to fill the meter
      PRE_ROLL: 0.6, // stretch warning before the belly-up (s)
      BELLY_TIME: 2.6,
      MAX_STRIKES: 3,
      AGAINST_PX: 70, // px against the fur that counts as a strike
      SLOW_SPEED: 380, // max stroke speed once the cat is sleepy (u/s)
      SLEEPY_AT: 5,
    },
    mercy: { STROKE_PX: -0.08, BELLY_TIME: -0.1, SLOW_SPEED: 0.15, AGAINST_PX: 0.15 },
    pity: {
      vi: ['Mèo có lông, lông có chiều. Như tóc cậu buổi sáng vậy.', 'Bụng mèo lấp lánh là quảng cáo lừa đảo.', 'Lúc mèo buồn ngủ, vuốt như đang hát ru.'],
      en: ['Fur has a direction. Like your hair in the morning.', 'A sparkly cat belly is false advertising.', "When the cat gets sleepy, stroke like you're singing a lullaby."],
    },
  },
  // ------------------------------------------------------------------------------------- 8
  '08-family-photo': {
    timeLimit: 22,
    tune: {
      NEED: 3,
      MAX_BAD: 3,
      BLINK: 0.32, // s eyes closed per blink
      DELAY: 0.38, // shutter lag on low battery (was 0.45)
      TIRED_FACTOR: 0.7, // blink periods × this in the last TIRED_AT seconds (was 0.55)
      TIRED_AT: 5,
      FLASH_WARN: 0.7, // neighbour visible this long before the flash
    },
    mercy: { DELAY: -0.15, BLINK: -0.1, TIRED_FACTOR: 0.1 },
    pity: {
      vi: ['Cả nhà chớp mắt theo nhịp riêng, như một ban nhạc tệ.', 'Hàng xóm ló mặt ra là có chuyện. Đừng chụp lúc đó.', 'Máy yếu pin thì cậu phải đoán trước tương lai một chút.'],
      en: ['Everyone blinks on their own beat, like a bad band.', "When the neighbour pops up, trouble follows. Don't shoot.", 'Low battery means you have to predict the future a little.'],
    },
  },
  // ------------------------------------------------------------------------------------- 9
  '09-phone-code': {
    timeLimit: 26,
    tune: {
      MAX_WRONG: 3,
      DIM_AT: 6, // last N seconds: the screen dims
      RULE_PAUSE: 1.2,
    },
    mercy: { MAX_WRONG: 0.34, DIM_AT: -0.2 },
    pity: {
      vi: ['Bàn phím này có vẻ... không ngồi yên được.', 'Đừng nhớ vị trí phím. Đọc con số mỗi lần bấm.', "Bố nói 'ngược' là ngược thật đấy, từ số cuối."],
      en: ['This keypad seems... unable to sit still.', "Don't memorize positions. Read the number every time.", "When Dad says 'backwards', he means last digit first."],
    },
  },
  // ------------------------------------------------------------------------------------ 10
  '10-final-sign': {
    timeLimit: 21,
    tune: {
      P1: 6, // "don't press" phase (s)
      P2_MAX: 8, // max time for the 5 taps
      TAPS: 5,
      HOLD: 3,
      DRIFT_X: 90, // button drift in phase 2
      DRIFT_Y: 60,
      FINAL_AT: 5,
    },
    mercy: { DRIFT_X: -0.2, DRIFT_Y: -0.2, P2_MAX: 0.15 },
    pity: {
      vi: ['Chữ càng to thì càng... đáng tin? Không hẳn.', 'Tớ cầm tấm biển cả buổi mà cậu chẳng nhìn tớ lấy một lần.', 'Lúc giữ nút, tai cậu nghe gì cũng được. Ngón tay thì không được nhúc nhích.'],
      en: ['The bigger the letters, the more... trustworthy? Not quite.', "I've been holding this sign all along and you never look at me.", "While holding, your ears can hear anything. Your finger can't move."],
    },
  },
  // ------------------------------------------------------------------------------------ 11
  '11-alarm-clock': {
    timeLimit: 20,
    tune: {
      WAKE_TIME: 13, // s until Dad wakes with the alarm ringing normally
      PRESS_PENALTY: 0.1, // instant wake added by each fake OFF press
      MUFFLE_NEEDED: 3,
      UNPLUG_DIST: 42,
    },
    mercy: { WAKE_TIME: 0.1, MUFFLE_NEEDED: -0.1, UNPLUG_DIST: -0.1 },
    pity: {
      vi: ['Cái nút TẮT có vẻ đang... nói dối cậu.', 'Đồng hồ này cần gì để chạy? Hỏi thật đấy.', 'Trong phòng có những thứ mềm hơn cái nút kia.'],
      en: ['That OFF button seems to be... lying to you.', 'What does this clock need to run? Honest question.', 'Some things in this room are softer than that button.'],
    },
  },
  // ------------------------------------------------------------------------------------ 13
  '13-pour-water': {
    timeLimit: 26,
    tune: {
      FLOW: 0.24, LAG: 0.6, BAND_LO: 0.7, BAND_HI: 0.78, SODA_LIQUID: 0.4, FOAM: 0.8,
      FOAM_SETTLE: 1.6, FOAM_KEEP: 0.25, SETTLE_OK: 0.6, FINAL_AT: 4, FINAL_FLOW: 1.3,
    },
    mercy: { LAG: -0.15, BAND_HI: 0.02, FOAM: -0.1, FINAL_FLOW: -0.05 },
    pity: {
      vi: ['Cái bình này không có phanh đâu.', 'Thả tay trước vạch một xíu. Nước trong vòi vẫn đang trên đường tới.', 'Bọt soda là kẻ nói dối: để nó xẹp rồi hãy tin.'],
      en: ["This pitcher doesn't have brakes.", 'Let go a little before the line. The water in the spout is still on its way.', 'Soda foam is a liar: let it settle before you trust it.'],
    },
  },
  // ------------------------------------------------------------------------------------ 14
  '14-sock-tug': {
    timeLimit: 22,
    tune: {
      TEAR_RATE: 0.35, FUN_UP: 0.6, FUN_DOWN: 0.5, BORED_TIME: 1.2, YAWN_TIME: 0.45,
      DROP_WINDOW: 0.9, FAKE_CHANCE: 0.4, FAKE_PENALTY: 0.25, SOCKS: 2, FINAL_AT: 5,
    },
    mercy: { DROP_WINDOW: 0.15, TEAR_RATE: -0.1, FAKE_CHANCE: -0.3, BORED_TIME: -0.1 },
    pity: {
      vi: ['Cậu càng kéo, nó càng vui. Cậu có muốn nó vui mãi không?', 'Chó chán thì sẽ ngáp. Ngáp thì phải... há miệng.', 'Ngáp mà vẫn hé một mắt là đang diễn đấy.'],
      en: ['The more you pull, the happier it gets. Do you want it happy forever?', 'Bored dogs yawn. And yawning means... opening the mouth.', 'A yawn with one eye open is a performance.'],
    },
  },
  // ------------------------------------------------------------------------------------ 15
  '15-honey-jar': {
    timeLimit: 20,
    tune: { TURNS: 1.25, TIGHT_TURNS: 0.6, SLIP_SPEED: 9, MIN_R: 22, MAX_R: 150, FINAL_AT: 5 },
    mercy: { TURNS: -0.1, TIGHT_TURNS: 0.15, SLIP_SPEED: 0.15 },
    pity: {
      vi: ['Vặn sai chiều thì nắp chỉ càng... thương nhau hơn.', 'Mũi tên nhỏ trên nắp mới là sếp. Cái nhãn to chỉ là fan cuồng.', 'Lọ lộn ngược thì đời cũng lộn ngược theo.'],
      en: ['Twist the wrong way and the lid just hugs tighter.', 'The tiny arrow on the lid is the boss. The big sticker is just a fan.', 'Jar upside down, life upside down.'],
    },
  },
  // ------------------------------------------------------------------------------------ 16
  '16-paper-toss': {
    timeLimit: 24,
    tune: { NEED: 3, BALLS: 6, WIND: 600, WIND_TURBO: 1.5, OSC_AFTER: 2, OSC_PERIOD: 4, BIN_W: 70, MIN_VY: 450, MAX_VY: 1000, FINAL_AT: 5 },
    mercy: { BIN_W: 0.12, WIND: -0.08, BALLS: 0.17 },
    pity: {
      vi: ['Quạt thổi giấy, không thổi sọt rác.', 'Dải ruy băng trên quạt biết gió đi đâu. Cậu thì chưa.', 'Ném lệch về phía cái quạt. Nghe thì sai, nhưng mà đúng.'],
      en: ['The fan blows the paper, not the bin.', 'The ribbons on the fan know where the wind goes. You don\'t yet.', 'Throw a bit toward the fan. Sounds wrong. Is right.'],
    },
  },
  // ------------------------------------------------------------------------------------ 17
  '17-count-sheep': {
    timeLimit: 26,
    tune: {
      GOAL: 10, SPAWN: 1.2, SPEED: 150, LAND_WINDOW: 0.7, EARLY: 0.15, FAKE_CHANCE: 0.3,
      PAIR_AFTER: 5, PAIR_CHANCE: 0.35, MAX_STRIKES: 3, FINAL_AT: 6, FINAL_SPEED: 1.3,
    },
    mercy: { LAND_WINDOW: 0.15, FAKE_CHANCE: -0.25, SPAWN: 0.08, MAX_STRIKES: 0.34 },
    pity: {
      vi: ['Chỉ con nào đáp xuống bên kia mới tính. Như thi đại học vậy.', 'Cừu đứng chần chừ trước rào là cừu nhát. Đừng đếm nó.', 'Hai con nhảy cùng lúc thì chạm hai lần, cục cưng ạ.'],
      en: ['Only the ones that land on the other side count. Like exams.', "A sheep that dithers at the fence is a chicken. Don't count it.", 'Two jumping together means tap twice, sweetie.'],
    },
  },
  // ------------------------------------------------------------------------------------ 12
  '12-dont-touch': {
    timeLimit: 12,
    pity: {
      vi: ['Mọi thứ hiện lên đều muốn cậu chạm. Đó là vấn đề của chúng.', 'Thanh thời gian trên cùng không bao giờ nói dối.', 'Thử đặt điện thoại xuống và ngắm trần nhà 12 giây xem.'],
      en: ["Everything that pops up wants your touch. That's their problem.", 'The time bar at the top never lies.', 'Try putting the phone down and admiring the ceiling for 12 seconds.'],
    },
  },
  // ================================================================== levels 18–27 (sample pack)
  '18-polite-door': {
    timeLimit: 10,
    tune: { PULL_NEED: 110, SWIPE_MIN: 26, PUSH_MAX: 5, SLOP: 24 },
    mercy: { PULL_NEED: -0.12, PUSH_MAX: 0.2, SLOP: 0.15 },
    pity: {
      vi: ['Cửa này sống theo kiểu của nó, không theo biển.', 'Tay nắm cửa nhìn giống tay nắm để… kéo nhỉ?', 'Vuốt XUỐNG một mạch, về phía cậu. Đừng buông.'],
      en: ['This door lives by its own rules, not the sign.', 'That handle looks like a handle for… pulling?', 'Swipe DOWN in one go, toward you. Don\'t let go.'],
    },
  },
  '19-skip-ad': {
    timeLimit: 12,
    tune: { NEAR: 46, HIT: 30, DODGES: 2, GROW: 0.22, GROW_MAX: 2 },
    mercy: { HIT: 0.15, GROW_MAX: 0.25 },
    pity: {
      vi: ['Dấu ✕ to nhất thường là dấu lừa nhất.', 'Dòng chữ nhỏ ở dưới cùng có giấu một thứ.', 'Dấu × thật chạy đúng hai lần. Lần ba nó đứng im chịu trận.'],
      en: ['The biggest ✕ is usually the biggest lie.', 'The tiny line at the bottom hides something.', 'The real × runs exactly twice. Third time it gives up.'],
    },
  },
  '20-boss-watch': {
    timeLimit: 15,
    tune: { SPEED: 52, CLOSED_MIN: 1.2, CLOSED_MAX: 2.1, TWITCH: 0.45, OPEN_MIN: 1.1, OPEN_MAX: 1.7, GRACE: 0.15, DOUBLE_AT: 0.72, DOUBLE_GAP: 0.3, SNEEZE_AT: 4, SNEEZE_WARN: 1 },
    mercy: { TWITCH: 0.15, GRACE: 0.25, SPEED: 0.06, SNEEZE_AT: 0.1 },
    pity: {
      vi: ['Lông mày giật là báo động đỏ.', 'Gần tới cửa, sếp nhắm mắt chưa chắc đã ngủ.', 'Đi từng đoạn ngắn thôi, đừng đứng im quá 4 giây.'],
      en: ['A twitching eyebrow is a red alert.', "Near the door, closed eyes don't mean sleeping.", "Walk in short bursts, and don't freeze for more than 4 s."],
    },
  },
  '21-bubble-tea': {
    timeLimit: 15,
    tune: { LENGTH: 20, SPEED: 1.75, INSTAB: 2.6, NOISE: 0.9, BOB: 0.5, IMPULSE: 0.62, DAMP: 1.5, MAX_TILT: 0.61, KICK_AT: 0.75, KICK: 0.95, SMOOTH_TH: 0.1, SMUG_LEFT: 2, DEAD: 16 },
    mercy: { INSTAB: -0.1, KICK: -0.12, MAX_TILT: 0.06 },
    pity: {
      vi: ['Chạm sớm, chạm nhẹ. Đừng đợi ly sắp đổ mới cứu.', 'Trân châu nổi loạn ở cuối đường, chuẩn bị tinh thần.', 'Cậu bé huýt sáo là tay cậu mạnh gấp đôi. Chạm nhẹ lại!'],
      en: ['Tap early, tap softly. Don\'t wait until it\'s about to fall.', 'The pearls riot at the end of the road. Brace yourself.', 'Whistling kid = your taps are twice as strong. Go softer!'],
    },
  },
  '22-elevator': {
    timeLimit: 10,
    tune: { FLICK_MIN: 1.2, FLICK_MAX: 1.8, DARK: 0.15 },
    mercy: { FLICK_MIN: 0.15, FLICK_MAX: 0.15 },
    pity: {
      vi: ['Mười tám, không phải tám mốt. Đọc từ trái sang phải.', 'Đèn chớp là có chuyện đổi chỗ.', 'Cái nút đang rung là cái nút muốn hại cậu.'],
      en: ['Eighteen, not eighty-one. Read left to right.', 'When the lights flicker, things swap places.', 'The shaking button wants to hurt you.'],
    },
  },
  '23-battery': {
    timeLimit: 12,
    tune: { PORT_R: 28, GRAB_R: 42, TAP_MOVE: 10, POPUP_AT1: 3.5, POPUP_AT2: 7.5, POPUP_SHOW: 2.6, TRIES: 2 },
    mercy: { PORT_R: 0.15, GRAB_R: 0.1 },
    pity: {
      vi: ['Cắm USB lần đầu mà vào được là chuyện viễn tưởng.', 'Chạm (đừng kéo) vào đầu sạc để lật mặt nó.', 'OK là nút tắt máy. Đừng bao giờ tin chữ OK.'],
      en: ['A USB plug going in on the first try is science fiction.', 'Tap (don\'t drag) the plug to flip it.', 'OK is the power-off button. Never trust an OK.'],
    },
  },
  '24-group-photo': {
    timeLimit: 15,
    tune: { SWIPE: 36, BLINK: 0.28, GAP_MIN: 0.9, GAP_MAX: 1.6, KID_DELAY: 0.1 },
    mercy: { SWIPE: -0.15, BLINK: -0.1, GAP_MIN: 0.15 },
    pity: {
      vi: ['Đèn flash là kẻ thù của đôi mắt.', 'Công tắc flash không thích bị chạm. Nó thích được VUỐT.', 'Tắt flash, chờ cả nhà mở mắt, rồi chụp.'],
      en: ['The flash is the enemy of open eyes.', 'The flash switch hates taps. It loves SWIPES.', 'Flash off, wait for open eyes, then shoot.'],
    },
  },
  '25-crush-text': {
    timeLimit: 14,
    tune: { BOB: 5, BUMP_AT1: 5.5, BUMP_AT2: 9.5, BUMP: 0.4, SLOP: 14 },
    mercy: { BOB: -0.25, SLOP: 0.2 },
    pity: {
      vi: ['Bộ gõ đổi chữ đúng lúc ngón tay cậu chạm nút Gửi.', 'Chạm Gửi rồi trượt ra ngoài là hủy được.', 'Chọn lại chữ đúng trên thanh gợi ý: chữ sẽ bị khóa.'],
      en: ['Autocorrect strikes the moment your finger lands on Send.', 'Press Send and slide off to cancel.', 'Pick the right word in the suggestion bar: it gets locked.'],
    },
  },
  '26-runaway-flag': {
    timeLimit: 15,
    tune: { STRIDE: 90, MAX_V: 260, FRICTION: 3.2, TAPPING_WINDOW: 0.5, REACT: 0.45, FLEE: 1.3, CURIOUS_AFTER: 0.8, WANDER: 42, STARE_DIST: 60, CATCH: 26 },
    mercy: { REACT: 0.12, CATCH: 0.12, WANDER: 0.1 },
    pity: {
      vi: ['Cậu đuổi thì nó chạy. Quy luật tình yêu đấy.', 'Đứng yên một chút, lá cờ sẽ tò mò quay lại.', 'Nó lại gần rồi thì chạm thật nhanh vài cái!'],
      en: ["Chase it and it runs. That's the law of love.", 'Stand still a bit: the flag will come back, curious.', 'Once it is close, tap fast a few times!'],
    },
  },
  '27-final-cup': {
    timeLimit: 15,
    tune: { HOLD: 3, CRISIS: 0.99, FALL: 1.25, FALL_SOLO: 1.9, GAP: 0.55, BAT_R: 48, SOLO_WAIT: 0.6, FINISH: 0.25 },
    mercy: { FALL: 0.12, FALL_SOLO: 0.1, BAT_R: 0.12 },
    pity: {
      vi: ['Màn cuối mà, đời nào dễ thế.', 'Một tay giữ nút, tay kia làm thủ môn.', 'Đừng trả lời bảng hỏi. Nhất là nút HỦY.'],
      en: ['Final level. As if it would be that easy.', 'One hand holds, the other plays goalkeeper.', "Don't answer the popup. Especially not CANCEL."],
    },
  },
  // ================================================================== levels 28–37 (pack, part 2: school & daily life)
  '28-raise-hand': {
    timeLimit: 12,
    tune: { RAISE_PX: 140, HIGH: 0.6, NEED: 2.4, WRITE_MIN: 1.4, WRITE_MAX: 2.2, WARN: 0.45, FACE_MIN: 1.2, FACE_MAX: 1.8, GRACE: 0.15, FIRST_WRITE: 0.85 },
    mercy: { WARN: 0.15, GRACE: 0.25, NEED: -0.1 },
    pity: {
      vi: ['Phấn ngừng kêu là cô sắp quay lại.', 'Cô nhìn lớp thì tay để ngang vai thôi.', 'Giơ hẳn tay lúc cô viết bảng, giữ một lúc là cô cho đi.'],
      en: ['When the chalk goes quiet, she is about to turn.', 'While she faces the class, keep your hand at shoulder height.', 'Raise it fully while she writes, hold it a moment, and she lets you go.'],
    },
  },
  '29-hide-draft': {
    timeLimit: 13,
    tune: { DRAG_PX: 150, TEAR_V: 1500, POP: 0.7, PASS_AT: 9.5, PASS_LEN: 1.6, GRAB: 40 },
    mercy: { TEAR_V: 0.15, POP: 0.2, GRAB: 0.15 },
    pity: {
      vi: ['Từ từ thôi, giấy nháp mỏng lắm.', 'Góc giấy lòi ra thì đặt tay lên đè nó lại.', 'Đè góc giấy cho tới khi giám thị đi khuất hẳn.'],
      en: ['Slowly: scrap paper is thin.', 'When the corner sticks out, rest your finger on it.', 'Keep it pressed until the supervisor is completely gone.'],
    },
  },
  '30-school-bell': {
    timeLimit: 12,
    tune: { MARK_AT: 10, WINDOW: 0.7, FAKE_AT: 9.55, FAKE_LEN: 0.14, BELL_R: 70 },
    mercy: { WINDOW: 0.2, FAKE_LEN: -0.25 },
    pity: {
      vi: ['Đồng hồ trường mình hơi say xỉn mấy giây cuối.', 'Kim chạm vạch rồi giật lại là kim lừa.', 'Đợi kim đứng hẳn trên vạch đỏ rồi mới bấm.'],
      en: ['Our school clock gets a bit tipsy at the end.', 'A hand that touches the mark and twitches back is lying.', 'Wait until the hand stays on the red mark, then press.'],
    },
  },
  '31-lunch-box': {
    timeLimit: 14,
    tune: { CRACK_MIN: 14, CRACK_MAX: 60, OPEN: 120, VENT_TIME: 0.4, VENT: 0.45, SAFE: 0.3, GRAB: 50 },
    mercy: { VENT_TIME: -0.15, VENT: 0.1, CRACK_MAX: 0.12 },
    pity: {
      vi: ['Hơi nóng cũng cần lối thoát như cậu vậy.', 'Hé nắp một chút rồi giữ yên cho hơi xì ra.', 'Hé hai lần, đồng hồ xanh rồi mới nhấc hẳn.'],
      en: ['Steam needs an exit, just like you.', 'Crack the lid a little and hold it so the steam escapes.', 'Crack it twice, wait for green, then lift it off.'],
    },
  },
  '32-sticky-rice-queue': {
    timeLimit: 15,
    tune: { SERVE: 2, AHEAD: 3, STOCK: 6, ASK_EVERY: 2.4, ASK_FIRST: 1.2, ASK_LEN: 1.7, HOLD: 0.5, YIELD_MAX: 3 },
    mercy: { HOLD: -0.15, ASK_LEN: 0.12 },
    pity: {
      vi: ['Lịch sự quá cũng nhịn đói đấy.', 'Nút "Giữ chỗ" phải nhấn GIỮ, không phải chạm.', 'Không trả lời là cho người ta chen rồi đó.'],
      en: ['Being too polite can cost you breakfast.', '"Keep my spot" must be HELD, not tapped.', 'Not answering means letting them cut in.'],
    },
  },
  '33-nail-clip': {
    timeLimit: 12,
    tune: { NAILS: 3, SWEEP: 1.2, WHITE: 0.3, SHRINK: 0.07, SQUEEZE: 0.45, FLIP_SPEED: 1.6 },
    mercy: { SWEEP: 0.12, WHITE: 0.12 },
    pity: {
      vi: ['Phần hồng là thịt, không phải móng.', 'Chạm rồi thả liền, giữ lâu là kềm quay ngược.', 'Móng sau ngắn hơn: chờ vạch lên sát mép trên rồi hãy cắt.'],
      en: ['The pink part is skin, not nail.', 'Tap and release right away: holding flips the clipper.', 'Each nail is shorter: wait for the line near the top edge.'],
    },
  },
  '34-fold-blanket': {
    timeLimit: 14,
    tune: { CORNER_R: 56, MIN_DIST: 60, HARD: 900 },
    mercy: { HARD: 0.2, CORNER_R: 0.1 },
    pity: {
      vi: ['Gấp chăn cũng cần sự dịu dàng.', 'Góc cuối cùng mà mạnh tay là bung hết.', 'Ba góc đầu thoải mái, góc cuối vuốt chậm thôi.'],
      en: ['Folding a blanket takes tenderness.', 'Slam the last corner and everything pops open.', 'The first three any way you like, the last one slowly.'],
    },
  },
  '35-qr-pay': {
    timeLimit: 13,
    tune: { HOLD: 3, STALL_AT: 0.9, STALL: 1.5, PANIC_TAPS: 2 },
    mercy: { STALL: -0.15, PANIC_TAPS: 0.34 },
    pity: {
      vi: ['Mạng yếu thì người phải mạnh.', 'Đang dò sóng là lúc để thở, không phải để bấm.', 'Nút "Thử lại" kia thực chất là nút hủy.'],
      en: ['When the signal is weak, you must be strong.', 'Searching for signal is a time to breathe, not to tap.', 'That "Retry" button is really a cancel button.'],
    },
  },
  '36-what-to-eat': {
    timeLimit: 14,
    tune: { CHANGE_MIN: 1.2, CHANGE_MAX: 1.9, LATE_AT: 9, LATE_MUL: 0.7, TYPING: 0.5, NEAR: 0.5 },
    mercy: { CHANGE_MIN: 0.12, CHANGE_MAX: 0.1 },
    pity: {
      vi: ['Nhóm này đổi ý nhanh hơn người yêu cũ.', 'Chỉ tin nhắn mới nhất mới có giá trị.', 'Chọn xong là chốt liền, đừng để ai kịp soạn tin.'],
      en: ['This group changes its mind faster than an ex.', 'Only the latest message counts.', 'Pick and book at once, before anyone types again.'],
    },
  },
  '37-snooze-alarm': {
    timeLimit: 12,
    tune: { SLIDE: 120, KNOB_R: 34, BLINK_EVERY: 2.6, BLINK_LEN: 0.6 },
    mercy: { SLIDE: -0.15, BLINK_LEN: -0.25 },
    pity: {
      vi: ['Nút to nhất màn hình không phải bạn của cậu.', 'Mũi tên mỗi sáng chỉ một kiểu, nhìn kỹ vào.', 'Vuốt từ cái nút tròn, một mạch tới cuối đường ray.'],
      en: ['The biggest button on screen is not your friend.', 'The arrow points a different way every morning. Look.', 'Slide from the round knob, all the way, in one go.'],
    },
  },
  // ================================================================== BOSS (pack level 21)
  '38-boss-gauntlet': {
    timeLimit: 20,
    tune: { BUDGET: 5, FLASH: 0.45, SWIPE: 90, WRONG_MIN: 40, JAM: 0.6, FLIP: 0.6, X_R: 30, AGREE_PENALTY: 3, AGREE_LOCK: 0.8, WALK: 2, OPEN_MIN: 1.3, OPEN_MAX: 1.7, DROOP: 0.35, SHUT_MIN: 0.9, SHUT_MAX: 1.2, GRACE: 0.15, SNEEZE: 2.5, RUN: 2.2, CANCEL: 0.8 },
    mercy: { BUDGET: 0.08, X_R: 0.15, GRACE: 0.3, SNEEZE: 0.1 },
    pity: {
      vi: ['Đây là bài kiểm tra, không phải bài kiểm tra sự kiên nhẫn của tớ đâu.', 'Pha 1 vuốt ngang, pha 2 chạm lúc còn là dấu X.', 'Pha 3 mắt mở mới đi, pha 4 chờ chữ NỘP BÀI quay lại hẳn.'],
      en: ['This is an exam, not a test of my patience.', 'Phase 1 swipe sideways, phase 2 tap while it is still an X.', 'Phase 3 walk only with eyes open, phase 4 wait for SUBMIT to come back.'],
    },
  },
  // ================================================================== BOSS 2 + GRAND FINALE (pack levels 22–23)
  '39-paradox-cup': {
    timeLimit: 22,
    tune: { LENGTH: 100, SPEED: 15, HOLD_MAX: 0.8, STRETCH: 24, STRETCH_MAX: 60, FAKE_AT: 0.62, ROPE_PX: 110, ROPE_YANK: 1600, TRAP_AT: 4, GRAB: 46 },
    mercy: { HOLD_MAX: 0.15, STRETCH: -0.2, ROPE_YANK: 0.15 },
    pity: {
      vi: ['Hành lang này ghét người sốt ruột.', 'Giữ ngắn, thả, giữ ngắn. Như nhịp tim lúc bình tĩnh.', 'Cái nút Thử lại ở cuối màn không phải của game đâu, đừng chạm.'],
      en: ['This corridor hates impatient people.', 'Short hold, release, short hold. Like a calm heartbeat.', 'That Retry button at the end isn\'t the game\'s. Don\'t touch it.'],
    },
  },
  '40-grand-finale': {
    timeLimit: 25,
    tune: { SWIPE: 140, FILL: 3, DRAIN: 0.25, CRASH_LOAD: 1.2, FACE_R: 52, NEAR_PROG: 0.75 },
    mercy: { SWIPE: -0.15, FILL: -0.1, FACE_R: 0.12 },
    pity: {
      vi: ['Ban Giám Khảo hỏi gì thì kệ họ.', 'Vuốt cái bảng hỏi đi chỗ khác chơi.', 'Màn hình lỗi là giả. Búng trán tớ một cái là tỉnh.'],
      en: ['Whatever the jury asks, let them be.', 'Swipe the questionnaire away.', 'The crash is fake. Flick my forehead and it wakes up.'],
    },
  },
  // ================================================================== extra pack "Đời Thường" (41–45, after the grand finale)
  '41-alarm-swap': {
    timeLimit: 15,
    tune: { SWAP_EVERY: 1.3, WARN: 0.35, FIRST_SWAP: 1.1, FOOLED_WINDOW: 0.9 },
    mercy: { SWAP_EVERY: 0.15, WARN: 0.25 },
    pity: {
      vi: ['Cái nút "Tắt" hôm nay hơi hiếu động.', 'Nút điện thoại chỉ tính lúc nhả tay đấy.', 'Đợi tụi nó đổi chỗ xong rồi chạm nhanh một phát.'],
      en: ['The "Off" button is a bit restless today.', 'Phone buttons only count when you lift your finger.', 'Let them finish swapping, then one quick tap.'],
    },
  },
  '42-queue-gap': {
    timeLimit: 20,
    tune: { STEPS: 6, ADVANCE: 1.5, SERVE: 1, LOOK: 0.7, LOOK_GRACE: 0.45, BACK: 0.8, CUT_GAP: 2, CUT_T: 1.6 },
    mercy: { LOOK: 0.2, CUT_T: 0.2 },
    pity: {
      vi: ['Xếp hàng là môn thể thao của sự kiên nhẫn.', 'Ông chú quay đầu là có chuyện đấy, đứng im.', 'Ông ấy nhích thì mình nhích, ông ấy quay thì mình đơ.'],
      en: ['Queuing is a sport of patience.', 'When the man turns around, something is up. Freeze.', 'He steps, you step. He turns, you freeze.'],
    },
  },
  '43-lift-wait': {
    timeLimit: 18,
    tune: { START: 8, FLOOR_T: 1.1, OPEN_T: 0.45, STAY: 1.4, ENTER_AT: 0.6, FAKE_T: 0.55, CALL_PENALTY: 1 },
    mercy: { STAY: 0.2, ENTER_AT: -0.12 },
    pity: {
      vi: ['Thang máy này thích "ting" cho vui.', 'Nhìn cửa chứ đừng nhìn số.', 'Cái nút gọi nhấp nháy là để thử lòng kiên nhẫn thôi.'],
      en: ['This lift likes to "ting" for fun.', 'Watch the doors, not the number.', 'The blinking call button is just a patience test.'],
    },
  },
  '44-quick-sign': {
    timeLimit: 15,
    tune: { TOL: 30, SMUDGE: 60, SHIFT_AT: 0.8, SHIFT_X: 34, SHIFT_Y: 46, SHIFT_T: 0.45, END_R: 26 },
    mercy: { TOL: 0.12, SMUDGE: 0.12, SHIFT_X: -0.2, SHIFT_Y: -0.2 },
    pity: {
      vi: ['Chữ ký đẹp là chữ ký không nhấc tay.', 'Cái ô ✗ cuối cùng hơi khó tính, nó hay xê dịch.', 'Chậm mà chắc, bám nét chấm tới tận ô mới.'],
      en: ['A good signature never lifts the pen.', 'That last ✗ box is fussy, it likes to move.', 'Slow and sure, follow the dots all the way to its new spot.'],
    },
  },
  '45-flash-checkout': {
    timeLimit: 14,
    tune: { OPEN_AT: 3, GREEN_T: 0.75, FAKE_T: 0.65, SPEEDUP: 0.6, RUSH: 0.25 },
    mercy: { GREEN_T: 0.15, FAKE_T: -0.1 },
    pity: {
      vi: ['Flash sale toàn hù dọa thôi.', 'Đỏ với vàng là tiếng hét của người bán, xanh mới là thật.', 'Đếm nhịp: xanh… giả… xanh! Chạm đúng lúc xanh.'],
      en: ['Flash sales are all scare tactics.', 'Red and yellow are the seller shouting. Green is real.', 'Count the beat: green… fake… green! Tap on green.'],
    },
  },
  // ================================================================== extra pack 2 (46–50) + MINI-BOSS (51)
  '46-wink-shuffle': {
    timeLimit: 20,
    tune: { SHOW: 1.4, SWAPS: 6, SWAP_T: 0.5, GAP: 0.18, PICK_T: 5, BAIT_AT: 0.6 },
    mercy: { SWAP_T: 0.15, GAP: 0.2, SWAPS: -0.1 },
    pity: {
      vi: ['Con mèo này nháy mắt là có âm mưu.', 'Dán mắt vào đúng một cái ly thôi.', 'Ly nào kêu "Meo~" to là ly mồi, mèo thật im re mà.'],
      en: ['When this cat winks, it is plotting.', 'Keep your eyes on ONE cup.', 'The cup that meows loudly is the bait. The real cat stays quiet.'],
    },
  },
  '47-steady-hold': {
    timeLimit: 18,
    tune: { FILL: 4.5, STEADY: 22, NOTE_AT_1: 0.25, NOTE_AT_2: 0.55, NOTE_AT_3: 0.85, NOTE_T: 1.3 },
    mercy: { STEADY: 0.2, FILL: -0.08 },
    pity: {
      vi: ['Ly nước không thích bị rung đâu.', 'Thông báo là giả, điện thoại đang lừa bạn đấy.', 'Mẹ gọi lúc gần đầy cũng là giả. Giữ yên!'],
      en: ['The glass hates being shaken.', 'The notifications are fake: the phone is trolling you.', 'Mom calling right before the end is fake too. Hold still!'],
    },
  },
  '48-offbeat-countdown': {
    timeLimit: 15,
    tune: { BEAT: 0.75, FAST: 0.6, SLOW: 1.45, WINDOW: 0.2, NEAR: 0.45, READY: 0.9, ROUNDS: 2 },
    mercy: { WINDOW: 0.15 },
    pity: {
      vi: ['Nhịp này lệch pha giống nhịp tim lúc thi.', 'Sau số 3 là nó đổi nhịp, đừng đếm thầm nữa.', 'Nhìn vòng tròn đầy, đừng nhìn con số.'],
      en: ['This rhythm is as off as your heartbeat in an exam.', 'After 3 the tempo changes: stop counting in your head.', 'Watch the ring fill, not the number.'],
    },
  },
  '49-lane-switch': {
    timeLimit: 14,
    tune: { STALL_AT_MIN: 2.6, STALL_AT_MAX: 3.6, WARN: 0.6, STALL: 9, WALK: 0.5, SERVE: 0.6 },
    mercy: { WARN: 0.25, WALK: -0.2 },
    pity: {
      vi: ['Hàng nào cũng có một người quên mã giảm giá.', 'Đèn vàng là quầy sắp đứng hình đấy.', 'Đổi sớm, đổi một lần, đổi sang hàng nhích đều.'],
      en: ['Every line has someone who forgot their coupon.', 'A yellow light means that lane is about to freeze.', 'Switch early, once, to the lane that keeps moving.'],
    },
  },
  '50-thinking-button': {
    timeLimit: 20,
    tune: { HITS: 3, MOVE: 0.8, THINK: 1.1, LEARN: 0.8, BAIT_SPEED: 70 },
    mercy: { THINK: 0.15, BAIT_SPEED: -0.15 },
    pity: {
      vi: ['Nút thật thì khiêm tốn, không tự khen mình.', 'Nó chỉ đứng yên lúc 🤔 thôi.', 'Canh sẵn chỗ nó dừng, 🤔 hiện là chạm.'],
      en: ['The real button is humble, it never brags.', 'It only stands still while 🤔.', 'Be ready where it stops: tap when the 🤔 shows.'],
    },
  },
  '51-gate-guard': {
    timeLimit: 30,
    tune: { B1: 9, B2: 9, B3: 12, FLASH: 1.1, GRACE: 0.15, LOCK: 0.2, ANSWERS: 3, WORD_T: 1.8, SIGN: 2.4, SHOUT_AT: 0.75, RUNS: 2, UP_T: 1, DOWN_T: 1.1, MOVE_T: 0.35, FAKE_T: 0.5 },
    mercy: { WORD_T: 0.15, UP_T: 0.15, SIGN: -0.1 },
    pity: {
      vi: ['Bác bảo vệ này từng gác cổng cung điện đấy.', 'Pha 1 đọc chữ, pha 2 đừng sợ, pha 3 đợi đèn xanh.', 'Lần chạy thứ hai, barie hay lên lưng chừng rồi sập. Đợi nó lên hẳn.'],
      en: ['This guard used to guard a palace.', 'Phase 1 read the word, phase 2 don\'t panic, phase 3 wait for green.', 'On the 2nd run the barrier fakes half-way and drops. Wait till it is fully up.'],
    },
  },
  // ================================================================== FINAL BOSS of 46–51: misdirection (52)
  '52-magic-show': {
    timeLimit: 28,
    tune: { B1: 7, B2: 8, B3: 9, FLASH: 1.1, LOCK: 0.25, REACT: 0.18, PICKS: 3, LABEL_T: 0.8, FILL: 2.4, FAKE_1: 0.45, FAKE_2: 0.8, FAKE_T: 0.8, RABBIT_T: 1.4, HITS: 3, BEAT: 1.1, WINDOW: 0.2, POPUP_T: 1.8 },
    mercy: { WINDOW: 0.15, LABEL_T: 0.15, RABBIT_T: 0.15, FILL: -0.08 },
    pity: {
      vi: ['Ông ảo thuật gia này lừa cả khán giả lẫn bạn.', 'Cái gì hô to là giả: ngôi sao ở góc, con thỏ, cái vòng mới là thật.', 'Cúp vàng hiện ra khi hộp chưa mở là cúp giả. Cứ nhìn cái vòng.'],
      en: ['This magician fools the audience and you too.', 'Whatever shouts is fake: the corner star, the rabbit, the ring are real.', 'A gold cup before the box opens is a fake. Just watch the ring.'],
    },
  },
  // ================================================================== content update v1.2 (53–56)
  '53-sneaky-cart': {
    timeLimit: 16,
    tune: { BALANCE: 50, BASE: 42, F0: 3, F1: 12, F2: 9, F3: 5, RETICK: 0.8 },
    mercy: { RETICK: 0.5 },
    pity: {
      vi: ['Shop này chăm khách kỹ quá, kỹ tới mức móc ví.', 'Nhìn dòng tổng, đừng nhìn nút xanh.', 'Bảo hiểm trà sữa sẽ quay lại đúng một lần. Gạt nó thêm lần nữa.'],
      en: ['This shop cares so much it reaches into your wallet.', 'Read the total, not the green button.', 'The insurance comes back exactly once. Untick it again.'],
    },
  },
  '54-light-change': {
    timeLimit: 18,
    tune: { ROUNDS: 2, RED_1: 2.6, RED_N: 2.2, GREEN_T: 1.2, FAKE_AT: 1.1, FAKE_T: 0.35, GRACE: 0.12, LOCK: 0.3, NEAR_EARLY: 0.45 },
    mercy: { GREEN_T: 0.2, FAKE_T: -0.2 },
    pity: {
      vi: ['Cột đèn này có tâm trạng thất thường.', 'Không có người đi bộ 🚶 thì chưa phải xanh.', 'Đếm cùng con số: 3… 2… 1… 0 rồi mới đi.'],
      en: ['This traffic light is moody.', 'No walking man 🚶, no green.', 'Count with it: 3… 2… 1… 0, then go.'],
    },
  },
  '55-otp-code': {
    timeLimit: 15,
    tune: { SPAM_AT: 3 },
    mercy: { SPAM_AT: 0.2 },
    pity: {
      vi: ['Tin rác luôn biết lúc nào bạn bận nhất.', 'Tin của NGÂN HÀNG nằm ngay dưới tin khuyến mãi.', 'Số cuối của mã thật khác mã rác. Gõ tay, đừng dán.'],
      en: ['Spam always knows when you are busiest.', 'The BANK text sits right under the promo.', 'The last digit differs. Type it, don\'t paste.'],
    },
  },
  '56-stoppage-shot': {
    timeLimit: 16,
    tune: { CHARGE: 1.2, BAND_LO: 0.62, BAND_HI: 0.78, NEAR: 0.05, RESET_T: 0.9 },
    mercy: { CHARGE: 0.12, RESET_T: -0.15 },
    pity: {
      vi: ['Khán đài này chưa từng ghi bàn nào.', 'Bỏ qua tiếng hét, nhìn thanh lực thôi.', 'Vừa chạm vùng xanh là thả, đừng đợi MAX.'],
      en: ['These stands have never scored a goal.', 'Tune out the shouting, watch the bar.', 'Let go the moment it hits green, never wait for MAX.'],
    },
  },
  // ================================================================== content update (57–60)
  '57-typing-dots': {
    timeLimit: 18,
    tune: { ROUNDS: 2, TYPE_MIN: 1.6, TYPE_MAX: 2.4, FAKE_AT: 1.0, FAKE_T: 0.8, AFTER_FAKE: 1.1, REPLY_T: 3.0, NEAR_T: 0.35 },
    mercy: { REPLY_T: 0.2, FAKE_T: -0.2 },
    pity: {
      vi: ['Crush soạn tin lâu vì đang cân nhắc từng chữ đấy.', 'Ba chấm tắt chưa chắc đã xong. Đợi bong bóng tin hiện ra.', 'Nút chuyển hồng mới gửi. Lúc xám thì cứ ngồi im.'],
      en: ['Your crush is choosing every word carefully.', "Dots stopping isn't done. Wait for the bubble.", 'Send only when the button turns pink. Grey means sit tight.'],
    },
  },
  '58-short-change': {
    timeLimit: 16,
    tune: { NOTE_T: 0.6, FAKE_T: 0.9, TAKE_T: 2.5, START_T: 0.8 },
    mercy: { TAKE_T: 0.2, NOTE_T: 0.1 },
    pity: {
      vi: ['Cô bán hàng cười tươi nhất lúc thối thiếu.', 'Nhìn máy tính tiền, đừng nhìn nụ cười.', '"Đủ rồi nha" lúc còn thiếu 5k. Đợi thêm một tờ.'],
      en: ['The cashier smiles brightest when she short-changes you.', 'Watch the till, not the smile.', '"That\'s all" comes 5k short. Wait for one more note.'],
    },
  },
  '59-puddle-dodge': {
    timeLimit: 18,
    tune: { ROWS: 10, ROW_T: 1.05, FALL_T: 1.6, HIDDEN_FROM: 5 },
    mercy: { ROW_T: 0.15, FALL_T: 0.15 },
    pity: {
      vi: ['Đôi giày này mới mua hôm qua đấy.', 'Lá khô cứ chạy qua, lá có gợn nước thì né.', 'Vòng gợn quanh đống lá là có vũng nước bên dưới.'],
      en: ['These shoes are brand new, by the way.', 'Run through dry leaves, avoid rippling ones.', 'Ripples around leaves mean a puddle underneath.'],
    },
  },
  '60-queue-number': {
    timeLimit: 20,
    tune: { CALL_T: 1.3, BEFORE: 5, B_AT: 2, GRACE: 0.15 },
    mercy: { CALL_T: 0.15, GRACE: 0.5 },
    pity: {
      vi: ['Ngân hàng nào cũng có hai quầy kêu y như nhau.', 'Vé màu xanh, quầy A cũng màu xanh.', 'Quầy cam gọi số bạn trước. Đợi màn hình xanh.'],
      en: ['Every bank has two desks that chime the same.', 'Blue ticket, blue desk A.', 'The orange desk calls your number first. Wait for blue.'],
    },
  },
  // ================================================================== content update (61–64)
  '61-zipper-snag': {
    timeLimit: 16,
    tune: { CALM_V: 170, SNAG_W: 34 },
    mercy: { CALM_V: 0.2 },
    pity: {
      vi: ['Cái khóa này đi học còn chậm hơn bạn.', 'Tới chỗ sợi chỉ thì kéo như rùa bò.', 'Nhìn thanh tốc độ: còn xanh là an toàn.'],
      en: ['This zipper is even later for school than you.', 'At the thread, pull like a snail.', 'Watch the speed bar: green is safe.'],
    },
  },
  '62-route-home': {
    timeLimit: 20,
    tune: { STEPS: 4, SHOW_T: 3.0, SIGN_AT: 2, WALK_T: 0.45 },
    mercy: { SHOW_T: 0.25 },
    pity: {
      vi: ['Mẹ nhắn đường còn kỹ hơn bản đồ.', 'Đọc to lời mẹ dặn trong đầu một lần.', 'Biển "Đường tắt" chưa bao giờ dẫn về nhà.'],
      en: ['Mom texts better directions than any map.', 'Say Mom\'s route out loud in your head once.', 'The "Shortcut" sign has never led anyone home.'],
    },
  },
  '63-noodle-timer': {
    timeLimit: 16,
    tune: { MIN_PER_S: 0.5, START_T: 0.6, FAKE_AT: 2.0, FAKE_T: 1.0, OPEN_FROM: 3.0, OPEN_TO: 3.667, MUSHY_AT: 4.0, NEAR_EARLY: 2.75 },
    mercy: { OPEN_TO: 0.05, MIN_PER_S: -0.1 },
    pity: {
      vi: ['Bụng réo còn to hơn ấm nước.', 'Ấm kêu là nước sôi, chưa phải mì chín.', 'Đợi số 3:00 xanh trên nắp rồi hẵng mở.'],
      en: ['Your stomach is louder than the kettle.', 'A whistling kettle means boiling water, not noodles.', 'Wait for the green 3:00 on the lid.'],
    },
  },
  '64-snack-swipe': {
    timeLimit: 20,
    tune: { CARDS: 6, DISGUISE_AT: 4, SWIPE_PX: 70, NEXT_T: 0.35 },
    mercy: { SWIPE_PX: -0.15 },
    pity: {
      vi: ['Mẹ đọc nhãn còn nhanh hơn bạn đọc tên.', 'Nhãn tròn xanh là được, đỏ là không.', 'Tên có chữ "rau" mà nhãn đỏ thì vẫn là kẹo.'],
      en: ['Mom reads labels faster than you read names.', 'Green sticker yes, red sticker no.', 'A veggie name with a red sticker is still candy.'],
    },
  },
  // ================================================================== content update (65–68)
  '65-bus-wave': {
    timeLimit: 16,
    tune: { SPEED: 140, GAP: 2.2, START_T: 0.8, ZONE: 100, NEAR: 60 },
    mercy: { SPEED: -0.1, ZONE: 0.15 },
    pity: {
      vi: ['Xe buýt chưa bao giờ đợi ai, kể cả bạn.', 'Số trên đầu xe, không phải màu sơn.', 'Xe 80 bóp còi trước. Xe 08 tới sau, vào vùng xanh rồi hẵng vẫy.'],
      en: ['Buses never wait for anyone, including you.', 'The number on the front, not the paint.', 'Bus 80 honks first. Bus 08 comes after: wave in the green.'],
    },
  },
  '66-dead-socket': {
    timeLimit: 16,
    tune: { SNAP: 30, NEAR: 62, GRAB: 70 },
    mercy: { SNAP: 0.2 },
    pity: {
      vi: ['Pin 1% vẫn còn kiên nhẫn hơn bạn.', 'Đèn nhỏ phía trên ổ cắm mới nói thật.', 'Nhãn "sạc nhanh" dán trên ổ đèn đỏ. Chọn ổ đèn xanh.'],
      en: ['Your 1% battery is more patient than you.', 'The little light above each socket tells the truth.', 'The "fast charge" sticker is on the red one. Pick green.'],
    },
  },
  '67-cafe-wifi': {
    timeLimit: 16,
    tune: { START_T: 1.0, SHUFFLE_T: 1.6, NEAR_T: 0.35 },
    mercy: { SHUFFLE_T: 0.2 },
    pity: {
      vi: ['Wi-Fi miễn phí là thứ đắt nhất quán này.', 'Tên mạng phải giống hệt tấm biển, có cả ổ khóa.', 'Danh sách vừa nhảy xong thì chạm ngay, đừng đợi tới lúc nó sắp nhảy.'],
      en: ['Free Wi-Fi is the most expensive thing here.', 'The exact name on the poster, with a lock.', 'Tap right after the list jumps, not just before.'],
    },
  },
  '68-upload-deadline': {
    timeLimit: 18,
    tune: { START_T: 0.5, FILL_T: 2.5, FAKE_AT: 3.4, STALL_T: 3.0, LATE_T: 4.0, NEAR_T: 0.4 },
    mercy: { LATE_T: 0.2, STALL_T: -0.15 },
    pity: {
      vi: ['Thầy chấm bài còn nhanh hơn mạng nhà bạn.', '99% vẫn chưa phải là xong.', 'Đợi thanh tải chuyển xanh có dấu ✓, sau đó vẫn còn 4 giây để nộp.'],
      en: ['The teacher grades faster than your Wi-Fi uploads.', '99% is not done.', 'Wait for the green ✓. You still get 4 seconds after it.'],
    },
  },
};

/** Apply mercy for a pity level: value × (1 + mercy × pity), never below 5 % of the base. */
export function applyMercy(tune: Record<string, number>, mercy: Record<string, number> | undefined, pity: number) {
  if (!mercy || !pity || !MERCY_ENABLED) return { ...tune };
  const out: Record<string, number> = { ...tune };
  for (const [k, m] of Object.entries(mercy)) {
    if (k in out) out[k] = out[k] * Math.max(0.05, 1 + m * pity);
  }
  return out;
}
