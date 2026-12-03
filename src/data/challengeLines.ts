/**
 * Friend challenge lines: 4 context groups × variants, VI + EN. Rendered by systems/ChallengeLines.ts,
 * chosen by systems/FriendChallengeController.ts.
 *
 *   send_challenge          the dare a player sends              main: fails > 0      · zero: cleared first try
 *   receive_challenge_hook  the jab on the card the friend opens main: fails > 0      · zero: challenger was flawless
 *   beat_challenger         the friend did better (fewer fails)  main: diff > 0       · zero: both flawless
 *   both_failed_tie         same "Báo Thủ" club                  main: more fails     · zero: exact tie · out: out of tries
 *
 * Placeholders: {fails} challenger's fails · {target} max tries · {diff} fail difference (≥ 0)
 *               {mine} the friend's fails · {lvl} level title · {n} level number · {game} · {who} challenger's title
 * A template whose placeholders aren't all available is skipped (never shown with a raw "{…}").
 */
import type { Lang } from '../i18n';

export const CHALLENGE_GROUPS = ['send_challenge', 'receive_challenge_hook', 'beat_challenger', 'both_failed_tie'] as const;
export type ChallengeLineGroup = (typeof CHALLENGE_GROUPS)[number];
export type LineVariant = 'main' | 'zero' | 'out';
export type LineBankGroups = Record<ChallengeLineGroup, Partial<Record<LineVariant, readonly string[]>> & { main: readonly string[] }>;

export const CHALLENGE_LINES: Record<Lang, LineBankGroups> = {
  vi: {
    send_challenge: {
      main: [
        '⚔️ Mình thua "{lvl}" (màn {n}) {fails} lần trong {game}. Cậu qua được trong ≤ {target} lượt không?',
        '⚔️ "{lvl}" hạ mình {fails} lần. Cược là cậu không qua nổi trong {target} lượt đâu.',
        '⚔️ Màn {n} "{lvl}": mình "báo" {fails} lần rồi. Tới lượt cậu, {target} lượt thôi nhé.',
        '⚔️ Mình đã cống hiến {fails} lần thua cho "{lvl}". Cậu thử {target} lượt xem có khá hơn không?',
      ],
      zero: [
        '⚔️ Mình qua "{lvl}" (màn {n}) ngay lần đầu trong {game}. Cậu dám thử với đúng 1 lượt không?',
        '⚔️ "{lvl}"? Một phát ăn ngay. Cậu có đúng {target} lượt để chứng minh mình không ăn may.',
      ],
    },
    receive_challenge_hook: {
      main: [
        'Bạn ấy thua {fails} lần rồi đổ tại cái nút. Cậu thì sao?',
        'Thua ít hơn {fails} lần là cậu được quyền trêu cả tháng.',
        'Đây là cơ hội hợp pháp để cười vào mặt bạn bè.',
        '{fails} lần thua cơ đấy. Cậu có {target} lượt để làm bạn ấy xấu hổ.',
      ],
      zero: ['Bạn ấy qua ngay lần đầu và đang vênh mặt lắm.', 'Một lượt duy nhất. Không có chỗ cho run tay.'],
    },
    beat_challenger: {
      main: [
        'Bạn ấy thua {fails} lần, cậu ít hơn hẳn {diff} lần. Gửi ngay để bạn ấy tự ái.',
        'Chính thức giỏi hơn {who}: ít hơn đúng {diff} pha "báo".',
        'Ít hơn {diff} lần thua. Đủ để nói chuyện bằng nửa con mắt.',
        'Vượt mặt {who} tận {diff} lần thua. Bình tĩnh thế này cậu bé cũng phải nể.',
      ],
      zero: ['Cả hai cùng một phát ăn ngay. Hoà… nhưng cậu tới sau nên vẫn ngầu hơn.'],
    },
    both_failed_tie: {
      main: [
        'Cùng một hội "Báo Thủ" cả thôi! Cậu còn thua nhiều hơn {diff} lần.',
        'Thua hơn bạn ấy {diff} lần. Coi như góp quỹ chung cho hội.',
        'Định gỡ gạc ai ngờ "báo" thêm {diff} lần. Gửi lại kèo cho đỡ ngượng nào.',
      ],
      zero: ['Cùng một hội "Báo Thủ" cả thôi!', 'Hoà nhau {fails} lần thua. Đúng là tri kỷ.', 'Ngang cơ tuyệt đối: {fails} – {mine}. Hội Báo Thủ có thêm thành viên.'],
      out: ['Hết {target} lượt mà vẫn chưa qua. Cùng một hội "Báo Thủ" cả thôi!', '{target} lượt bay màu. Gỡ gạc tiếp hay gửi kèo cho người khác "báo" cùng?'],
    },
  },
  en: {
    send_challenge: {
      main: [
        '⚔️ I failed "{lvl}" (level {n}) {fails} times in {game}. Can you clear it in ≤ {target} tries?',
        '⚔️ "{lvl}" beat me {fails} times. Bet you can\'t clear it in {target} tries.',
        '⚔️ Level {n} "{lvl}": I flopped {fails} times. Your turn, {target} tries only.',
        '⚔️ I donated {fails} fails to "{lvl}". Try it in {target} tries and see if you do better?',
      ],
      zero: [
        '⚔️ I cleared "{lvl}" (level {n}) on my first try in {game}. Dare to do it in exactly 1 try?',
        '⚔️ "{lvl}"? First try. You get exactly {target} tries to prove it wasn\'t luck.',
      ],
    },
    receive_challenge_hook: {
      main: [
        'They failed {fails} times and blamed the button. And you?',
        'Fail fewer than {fails} times and you can tease them for a month.',
        'A perfectly legal chance to laugh at a friend.',
        '{fails} fails! You have {target} tries to embarrass them.',
      ],
      zero: ['They cleared it first try and will not shut up about it.', 'One single try. No room for shaky thumbs.'],
    },
    beat_challenger: {
      main: [
        'They failed {fails} times, you {diff} fewer. Send it now and watch them sulk.',
        'Officially better than {who}: {diff} fewer flops.',
        '{diff} fewer fails. Enough to look down on them for a week.',
        'Out-calmed {who} by {diff} fails. Even the kid is impressed.',
      ],
      zero: ['Both first try. A tie… but you came second, so you look cooler.'],
    },
    both_failed_tie: {
      main: [
        'Same "Báo Thủ" club after all! You even failed {diff} more times.',
        '{diff} more fails than them. Call it a donation to the club.',
        'Came for revenge, flopped {diff} more times. Send it back to save face.',
      ],
      zero: ['Same "Báo Thủ" club after all!', 'Tied at {fails} fails. Soulmates.', 'Dead even: {fails} – {mine}. The club has a new member.'],
      out: ['Out of {target} tries and still not cleared. Same "Báo Thủ" club after all!', '{target} tries gone. Keep going, or dare someone else to flop with you?'],
    },
  },
};
