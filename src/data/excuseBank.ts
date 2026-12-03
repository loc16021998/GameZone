/**
 * The SHARED excuse bank: 80 lines that fit any level, chosen by the CONTEXT of the loss
 * (see systems/ExcuseSelector.ts → lossContexts). They mix with each level's own lines
 * (data/excuses.ts) so every level keeps its flavour while sharing one big bank.
 *
 *   id     stable human id ("eb01" … "eb80")
 *   text   the Vietnamese line (the game's original language);  en: the English line
 *   tags   loss contexts the line fits (at least one)
 *   tier   "độ lầy" for the Excuse Book: 1 plausible · 2 blame someone · 3 absurd · 'close' near miss
 *
 * Every bank line is also an `Excuse` (tag 'bank', vi = text), so the ExcuseDex, the rating chips and the
 * share cards work with it unchanged. The tag 'bank' never matches a loss tag, so the old level-line
 * matching rules can't pick a bank line by accident.
 */
import { EXCUSES, type Excuse } from './excuses';

/**
 * The 5 broad contexts (every loss has ≥ 1) + 4 PRIORITY contexts that only apply to specific losses / levels
 * (their lines come first in the bank, see systems/ExcuseSelector.ts):
 *   near_miss         a near miss (the 90–99 % "so close" loss)
 *   multi_phase_boss  a loss in a multi-phase boss level (38 gauntlet, 39 paradox cup, 40 grand finale)
 *   bait_trap         fell for a fake / decoy / bait button (FOOLED_TAG)
 *   timing_rhythm     a loss in a timing / rhythm level (mechanic 'timing', or its timing tags)
 */
export type ExcuseContext =
  | 'reverse_input' | 'timeout_near_miss' | 'physics_fail' | 'caught_sneak' | 'confused_rule'
  | 'near_miss' | 'bait_trap' | 'multi_phase_boss' | 'timing_rhythm';
export const BROAD_CONTEXTS: readonly ExcuseContext[] = ['reverse_input', 'timeout_near_miss', 'physics_fail', 'caught_sneak', 'confused_rule'];
/** in priority order: when several apply, the first group with unused lines wins */
export const PRIORITY_CONTEXTS: readonly ExcuseContext[] = ['near_miss', 'multi_phase_boss', 'bait_trap', 'timing_rhythm'];
export const CONTEXTS: readonly ExcuseContext[] = [...BROAD_CONTEXTS, ...PRIORITY_CONTEXTS];

export interface BankExcuse extends Excuse {
  id: string;
  text: string;
  tags: ExcuseContext[];
}

const b = (id: string, tier: Excuse['tier'], tags: ExcuseContext[], text: string, en: string): BankExcuse => ({ id, tag: 'bank', tier, vi: text, text, en, tags });

export const EXCUSE_BANK: BankExcuse[] = [
  // ---------------------------------------------------------------- reverse_input: fake buttons, traps, doing it backwards
  b('eb01', 1, ['reverse_input'], 'Ngón tay con chạy trước cả não.', 'My finger ran ahead of my brain.'),
  b('eb02', 2, ['reverse_input'], 'Cái nút đó đẹp quá, ai mà nhịn được.', 'That button was too pretty to resist.'),
  b('eb03', 3, ['reverse_input'], 'Con bấm thử để kiểm tra xem nó có phải bẫy không. Đúng là bẫy.', 'I pressed it to check if it was a trap. It was.'),
  b('eb04', 1, ['reverse_input', 'confused_rule'], 'Con tưởng game này chơi theo kiểu bình thường.', 'I thought this game worked the normal way.'),
  b('eb05', 2, ['reverse_input'], 'Ai đặt nút bẫy ngay chỗ ngón cái con nghỉ vậy?', 'Who put a trap right where my thumb rests?'),
  b('eb06', 3, ['reverse_input'], 'Con bấm ngược để tạo bất ngờ cho game.', 'I did it backwards to surprise the game.'),
  b('eb07', 1, ['reverse_input'], 'Màn hình cảm ứng nhạy quá mức cho phép.', 'This touchscreen is way too sensitive.'),
  b('eb08', 2, ['reverse_input'], 'Nút thật với nút giả mặc đồ giống hệt nhau.', 'The real and the fake button wore the same outfit.'),
  b('eb09', 3, ['reverse_input', 'caught_sneak'], 'Con chạm nhầm vì đang bận nghĩ về bữa tối.', 'I tapped wrong because I was thinking about dinner.'),
  b('eb10', 'close', ['reverse_input', 'timeout_near_miss'], 'Chỉ lệch đúng một cái nút thôi mà!', 'I was only one button off!'),
  // ---------------------------------------------------------------- timeout_near_miss: out of time, so close
  b('eb11', 1, ['timeout_near_miss'], 'Đồng hồ trong game chạy nhanh hơn đồng hồ nhà con.', 'The game clock runs faster than the one at home.'),
  b('eb12', 'close', ['timeout_near_miss'], 'Thêm nửa giây nữa thôi là con thắng rồi!', 'Half a second more and I would have won!'),
  b('eb13', 'close', ['timeout_near_miss'], 'Chiến thắng vừa đi ngang qua và chào con.', 'Victory just walked past and waved at me.'),
  b('eb14', 2, ['timeout_near_miss'], 'Ai đó đã lén ăn mất mấy giây của con.', 'Someone secretly ate a few of my seconds.'),
  b('eb15', 3, ['timeout_near_miss'], 'Con cố tình để dành thời gian cho lần sau.', 'I was saving time for next round on purpose.'),
  b('eb16', 'close', ['timeout_near_miss', 'physics_fail'], 'Về mặt vật lý thì con đã tới đích rồi.', 'Physically speaking, I had already arrived.'),
  b('eb17', 1, ['timeout_near_miss'], 'Con đang suy nghĩ sâu sắc thì hết giờ.', 'I was thinking deeply when time ran out.'),
  b('eb18', 'close', ['timeout_near_miss'], 'Chín mươi chín phần trăm cũng là một loại thắng.', 'Ninety-nine percent is a kind of win too.'),
  b('eb19', 2, ['timeout_near_miss', 'confused_rule'], 'Không ai nói với con là có giới hạn thời gian.', 'Nobody told me there was a time limit.'),
  b('eb20', 'close', ['timeout_near_miss', 'caught_sneak'], 'Chỉ cần thêm một bước nhỏ xíu nữa thôi!', 'Just one teeny tiny step more!'),
  // ---------------------------------------------------------------- physics_fail: balance, spills, breaking things
  b('eb21', 1, ['physics_fail'], 'Trọng lực hôm nay mạnh hơn bình thường.', 'Gravity is stronger than usual today.'),
  b('eb22', 2, ['physics_fail'], 'Sàn nhà nghiêng, con thề.', 'The floor is tilted, I swear.'),
  b('eb23', 3, ['physics_fail'], 'Con đang thử nghiệm định luật Newton.', 'I was testing Newton\'s laws.'),
  b('eb24', 1, ['physics_fail'], 'Tay con hơi run vì hồi hộp.', 'My hands shook a little from the excitement.'),
  b('eb25', 2, ['physics_fail'], 'Đồ đạc trong game này nhẹ như bông.', 'Everything in this game weighs as much as cotton.'),
  b('eb26', 3, ['physics_fail'], 'Con làm đổ để căn phòng có điểm nhấn.', 'I spilled it to give the room some character.'),
  b('eb27', 1, ['physics_fail', 'timeout_near_miss'], 'Con giữ thăng bằng được tới giây cuối mà.', 'I kept my balance until the very last second.'),
  b('eb28', 2, ['physics_fail'], 'Gió ở đâu ra thổi đúng lúc đó vậy?', 'Where did that gust of wind come from?'),
  b('eb29', 3, ['physics_fail', 'confused_rule'], 'Vật lý trong game này do một con mèo viết.', 'The physics in this game was written by a cat.'),
  b('eb30', 'close', ['physics_fail'], 'Nó chỉ nghiêng thêm một độ thôi!', 'It only tilted one degree too far!'),
  // ---------------------------------------------------------------- caught_sneak: caught red-handed, too hasty, exposed
  b('eb31', 1, ['caught_sneak'], 'Con chỉ định đi lấy cái bút thôi ạ.', 'I was just going to grab my pen.'),
  b('eb32', 2, ['caught_sneak'], 'Người ta có mắt sau gáy thì con chịu.', 'Nobody can beat eyes in the back of the head.'),
  b('eb33', 3, ['caught_sneak'], 'Con đang tập làm tượng, chỉ là tượng biết cử động.', 'I was practising being a statue. A moving statue.'),
  b('eb34', 1, ['caught_sneak'], 'Con vội quá vì sợ muộn.', 'I rushed because I was afraid of being late.'),
  b('eb35', 2, ['caught_sneak'], 'Bạn bên cạnh làm ồn nên con bị phát hiện lây.', 'The kid next to me was noisy and I got caught too.'),
  b('eb36', 3, ['caught_sneak'], 'Con muốn bị bắt để được nổi tiếng.', 'I wanted to get caught so I would be famous.'),
  b('eb37', 1, ['caught_sneak', 'reverse_input'], 'Con không cố ý đâu, tay con tự cử động.', 'I didn\'t mean it, my hand moved on its own.'),
  b('eb38', 2, ['caught_sneak', 'physics_fail'], 'Cái sàn kêu cót két tố cáo con.', 'The creaky floor gave me away.'),
  b('eb39', 3, ['caught_sneak'], 'Thật ra con là điệp viên, bị lộ là kế hoạch.', 'I am a secret agent. Getting caught was the plan.'),
  b('eb40', 'close', ['caught_sneak'], 'Chỉ còn đúng một bước là thoát rồi!', 'One more step and I was out!'),
  // ---------------------------------------------------------------- confused_rule: lost the rules, sleepy, flaky signal
  b('eb41', 1, ['confused_rule'], 'Luật màn này đổi nhanh hơn con đọc.', 'The rules here change faster than I can read.'),
  b('eb42', 2, ['confused_rule'], 'Con chưa ngủ đủ tám tiếng.', 'I didn\'t get my eight hours of sleep.'),
  b('eb43', 3, ['confused_rule'], 'Con chơi theo luật của vũ trụ song song.', 'I was playing by parallel-universe rules.'),
  b('eb44', 1, ['confused_rule'], 'Mạng nhà con chập chờn đúng lúc đó.', 'My internet flickered right at that moment.'),
  b('eb45', 2, ['confused_rule'], 'Hướng dẫn viết khó hiểu quá.', 'The instructions were way too confusing.'),
  b('eb46', 3, ['confused_rule'], 'Con đọc luật bằng tiếng mơ ngủ.', 'I read the rules in sleep-talk.'),
  b('eb47', 1, ['confused_rule', 'reverse_input'], 'Con tưởng đây là màn đảo ngược.', 'I thought this was an upside-down level.'),
  b('eb48', 2, ['confused_rule', 'timeout_near_miss'], 'Mọi người đổi ý liên tục làm con rối.', 'Everyone kept changing their minds and confused me.'),
  b('eb49', 3, ['confused_rule'], 'Con cố tình lú để game bớt căng thẳng.', 'I got confused on purpose to lower the tension.'),
  b('eb50', 'close', ['confused_rule'], 'Con hiểu luật rồi, chỉ là hiểu chậm một nhịp.', 'I got the rules. Just one beat too late.'),
  // ---------------------------------------------------------------- near_miss (priority): lost at 90–99 %
  b('eb51', 'close', ['near_miss'], '99% rồi, đoạn còn lại chỉ là thủ tục hành chính thôi—tính ra tôi đã thắng trong lòng!', '99% done, the rest is just paperwork—in my heart, I already won!'),
  b('eb52', 'close', ['near_miss'], 'Vạch đích tự dưng lùi lại nửa bước, không phải tôi thiếu chính xác đâu.', 'The finish line stepped back half a step. My aim was fine.'),
  b('eb53', 'close', ['near_miss'], 'Sát nút thế này là do màn hình hơi ngắn, chứ thêm 2 milimet nữa là qua rồi.', 'This close? The screen is just short. Two more millimetres and I was through.'),
  b('eb54', 'close', ['near_miss'], "Thua ở giây cuối để kiểm tra độ bền của nút 'Thử lại ngay' thôi mà.", "I lost on the last second to stress-test the 'Retry now' button."),
  b('eb55', 'close', ['near_miss'], 'Pha này hơi vội nên nhường vạch đích một nhịp cho nó đỡ áp lực.', 'I rushed a bit, so I gave the finish line a beat to relax.'),
  b('eb56', 'close', ['near_miss'], 'Gần thắng quá nên ngón tay hơi rung vì... hồi hộp thay cho cái bẫy.', 'So close my finger shook... nervous on behalf of the trap.'),
  b('eb57', 'close', ['near_miss'], 'Đang tính đường đi đẹp thì đích đến đổi ý lúc nào không hay!', 'I was planning a beautiful route and the finish changed its mind!'),
  // ---------------------------------------------------------------- bait_trap (priority): fell for a decoy / bait / trap button
  b('eb58', 3, ['bait_trap'], 'Bấm nhầm nút mồi là để test xem bẫy có hoạt động đúng thiết kế không.', 'Pressing the bait was a test to see if the trap works as designed.'),
  b('eb59', 2, ['bait_trap'], 'Cái bẫy này ngụy trang kín quá, ai mà đoán được nó biết giả vờ hiền lành!', 'That trap is so well disguised—who knew it could act innocent!'),
  b('eb60', 2, ['bait_trap'], 'Tay tôi không bấm nhầm, chỉ là cái nút bẫy nhảy ra chặn đầu quá bất ngờ.', "I didn't mis-tap: the trap button jumped in front of me out of nowhere."),
  b('eb61', 3, ['bait_trap'], "Chạm thử cái bẫy xem độ 'đau' thế nào trước khi đi đường thật.", 'I touched the trap to see how much it hurts before taking the real path.'),
  b('eb62', 2, ['bait_trap'], 'Nút thật và nút bẫy trông y hệt nhau—lỗi tại khâu thiết kế đánh đố tâm lý!', "The real button and the trap look identical—blame the mind-game design!"),
  b('eb63', 1, ['bait_trap'], 'Phản xạ hơi nhanh quá nên chạm nhầm vào cú lừa đi ngang qua.', 'My reflexes were too fast, so I tapped a trick that was passing by.'),
  b('eb64', 2, ['bait_trap'], 'Tưởng nút mồi là cú lừa cấp 1, ai ngờ là cú lừa lồng trong cú lừa.', 'I thought the bait was a level-1 trick. It was a trick inside a trick.'),
  b('eb65', 1, ['bait_trap'], 'Thua vì bẫy một lần cho nhớ, lần sau sẽ... tiếp tục cảnh giác với mọi thứ trên màn hình.', 'Fell for the trap once to remember it. Next time I will... stay suspicious of everything on screen.'),
  // ---------------------------------------------------------------- multi_phase_boss (priority): the multi-phase boss levels
  b('eb66', 2, ['multi_phase_boss'], 'Qua 2 pha đầu dễ như ăn kẹo, pha 3 tự dưng boss đổi luật như đổi mood!', 'Phases 1 and 2 were a piece of cake, then in phase 3 the boss changed the rules like a mood swing!'),
  b('eb67', 2, ['multi_phase_boss'], 'Boss không thắng bằng sức mạnh, chỉ thắng bằng cách... diễn kịch đánh lạc hướng.', "The boss didn't win with strength, only with... a distracting stage play."),
  b('eb68', 2, ['multi_phase_boss'], 'Đang tính đòn kết liễu ở pha cuối thì boss lòi ra thêm một chiêu trêu ngươi.', 'I was lining up the finishing move in the last phase when the boss pulled one more cheeky trick.'),
  b('eb69', 1, ['multi_phase_boss'], 'Thua boss pha này là để dò trước pattern cho lần sau chứ chưa hề tung hết nội lực.', "Losing this phase was just scouting the pattern. I haven't used my full power yet."),
  b('eb70', 3, ['multi_phase_boss'], 'Cái boss này có tật xấu là đánh xong một pha lại giả vờ hết máu rồi đánh lén.', 'This boss has a bad habit: after each phase it fakes being out of HP, then sneak-attacks.'),
  b('eb71', 3, ['multi_phase_boss'], 'Pha trước còn mượt mà, sang pha sau tự dưng mọi nút bấm đều có ý kiến riêng.', 'The last phase was smooth, then suddenly every button had its own opinion.'),
  b('eb72', 'close', ['multi_phase_boss'], 'Boss gian lận giờ cao su—pha này lẽ ra phải kết thúc từ 3 giây trước rồi!', 'The boss is stretching time—this phase should have ended 3 seconds ago!'),
  // ---------------------------------------------------------------- timing_rhythm (priority): timing / rhythm levels
  b('eb73', 2, ['timing_rhythm'], 'Nhịp đếm của game lệch 0.1 giây so với nhịp đập của trái tim tôi!', "The game's beat is 0.1 s off from my heartbeat!"),
  b('eb74', 3, ['timing_rhythm'], 'Không phải bấm chậm hay bấm nhanh, chỉ là đồng hồ bấm giờ đang chạy sai múi giờ.', "I wasn't slow or fast, the stopwatch is just in the wrong time zone."),
  b('eb75', 2, ['timing_rhythm'], 'Đang bắt nhịp chuẩn thì nhạc nền đổi điệu—ai mà theo kịp được!', 'I had the beat, then the music changed tempo—who could keep up!'),
  b('eb76', 'close', ['timing_rhythm'], 'Canh chuẩn từng mili-giây rồi, chỉ thiếu mỗi việc cái nút chịu hợp tác đúng lúc.', 'Timed to the millisecond. The button just refused to cooperate on time.'),
  b('eb77', 3, ['timing_rhythm'], 'Màn tính giờ gì mà bắt vừa giữ nhịp vừa giữ bình tĩnh—quá tải cho một người chơi hệ cảm xúc.', 'Keep the rhythm AND keep calm at once? Overload for an emotional player like me.'),
  b('eb78', 1, ['timing_rhythm'], 'Hết giờ sớm hơn dự kiến là do thời gian trôi nhanh hơn bình thường khi đang tập trung.', 'Time ran out early because time flies faster when you focus.'),
  b('eb79', 2, ['timing_rhythm'], "Lệch nhịp nhẹ một cái là thành pha 'nhảy múa' ngoài kế hoạch ngay.", "One tiny off-beat and it turned into an unplanned 'dance move'."),
  b('eb80', 3, ['timing_rhythm'], 'Màn nhịp điệu này sinh ra để thử thách độ lì của ngón tay chứ không phải tai nghe nhạc.', 'This rhythm level tests how stubborn your finger is, not your ear for music.'),
];

/** Every excuse the player can hear: the levels' own lines + the shared bank (the Excuse Book counts both). */
export const ALL_EXCUSES: Excuse[] = [...EXCUSES, ...EXCUSE_BANK];

export const isBankExcuse = (e: Excuse): e is BankExcuse => e.tag === 'bank' && Array.isArray((e as BankExcuse).tags);
