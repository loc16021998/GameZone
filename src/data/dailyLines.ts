/**
 * Daily Troll Challenge lines, in 3 contexts. Placeholders: {streak} (days), {fails} (today's daily losses).
 *   welcome  when the daily card opens, by the DAY of the streak the player is on (1 / 2–3 / 4–7 / 8+)
 *   tease    on the daily fail card (a lost / stuck attempt today)
 *   victory  on the daily win card
 * A line whose placeholder has no value is never picked (systems/DailyChallengeLines.ts): "Chuỗi {streak} ngày vẫn còn
 * nguyên" needs a live streak, "sau {fails} lần 'báo'" needs at least one loss.
 */
import type { Lang } from '../i18n';

export const WELCOME_TIERS = ['d1', 'd2_3', 'd4_7', 'd8'] as const;
export type WelcomeTier = (typeof WELCOME_TIERS)[number];

export interface DailyLineBank {
  welcome: Record<WelcomeTier, readonly string[]>;
  tease: readonly string[];
  victory: readonly string[];
}

export const DAILY_LINES: Record<Lang, DailyLineBank> = {
  vi: {
    welcome: {
      d1: [
        'Chào mừng tới Thử Thách Hôm Nay! Mở màn nhẹ nhàng bằng một cú lừa xem có giữ được bình tĩnh không.',
        "Thử thách ngày mới đã lên sóng—hôm nay bạn định 'báo' mấy lần đây?",
      ],
      d2_3: [
        "Chuỗi {streak} ngày liên tiếp! Hóa ra hôm qua chưa đủ 'cay' để bạn chừa.",
        'Quay lại đúng nhịp ngày thứ {streak}—màn hôm nay đang chờ xem ngón tay bạn có run không.',
      ],
      d4_7: [
        'Chuỗi {streak} ngày! Bị trêu mỗi ngày mà vẫn quay lại đều đặn thì đúng là đam mê thật sự.',
        "Ngày thứ {streak} của chuỗi 'báo' đều đặn—hôm nay nhớ nhìn kỹ trước khi bấm nhé!",
      ],
      d8: [
        'Chuỗi {streak} ngày liên tiếp! Bạn đã biến thử thách hằng ngày thành sân khấu riêng của mình.',
        'Ngày thứ {streak}! Giữ chuỗi lâu thế này rồi mà vẫn bị lừa thì... cũng hơi nể.',
      ],
    },
    tease: [
      "Thử thách hôm nay mới mở đã vội 'báo' {fails} lần—định làm kỷ lục mở màn à?",
      'Kèo ngày hôm nay không hề gian lận, chỉ là hơi thích đánh đố mấy pha bấm vội thôi!',
      "Thua {fails} lần ở thử thách ngày rồi, có muốn gửi kèo rủ bạn bè 'báo' chung cho đỡ cô đơn không?",
      'Chuỗi {streak} ngày vẫn còn nguyên, nhưng độ ngơ ngác ở lượt này thì đang lên đỉnh!',
      'Bình tĩnh lại đi, cái nút hôm nay chỉ hơi... có chính kiến riêng một chút thôi.',
    ],
    victory: [
      'Qua thử thách hôm nay rồi! Giữ vững chuỗi {streak} ngày—nhớ gửi kèo khoe với hội bạn ngay!',
      'Xuất sắc giữ bình tĩnh qua kèo ngày thứ {streak}! Hôm nay bạn thắng, mai liệu có còn may mắn?',
      "Chốt hạ thử thách ngày thành công sau {fails} lần 'báo'! Đúng kiểu càng thua càng tỉnh.",
      'Chuỗi {streak} ngày bùng nổ! Mang chiến thắng hôm nay đi trêu đứa bạn hay chê mình chơi gà thôi.',
    ],
  },
  en: {
    welcome: {
      d1: [
        "Welcome to Today's Challenge! A gentle opening trick to see if you can keep calm.",
        "A brand-new daily challenge is live—how many times will you flop today?",
      ],
      d2_3: [
        "{streak} days in a row! Turns out yesterday wasn't spicy enough to scare you off.",
        'Right on time for day {streak}—today\'s level wants to see if your finger shakes.',
      ],
      d4_7: [
        '{streak}-day streak! Teased every day and still coming back: that is true passion.',
        'Day {streak} of your faithful flop streak—look closely before you tap today!',
      ],
      d8: [
        '{streak} days in a row! You turned the daily challenge into your own stage.',
        'Day {streak}! A streak this long and still getting fooled... honestly impressive.',
      ],
    },
    tease: [
      "Today's challenge just opened and you've already flopped {fails} times—going for an opening record?",
      "Today's level isn't cheating, it just loves to quiz hasty taps!",
      'Lost {fails} times at the daily already—send a dare so your friends can flop with you?',
      'Your {streak}-day streak is still intact, but your confusion this round is at an all-time high!',
      'Calm down, today\'s button just has... a mind of its own.',
    ],
    victory: [
      "Today's challenge cleared! {streak}-day streak secured—go brag to your friends right now!",
      'Kept your cool through day {streak}! You win today, but will your luck hold tomorrow?',
      'Daily challenge cleared after {fails} flops! The more you lose, the sharper you get.',
      '{streak}-day streak on fire! Take today\'s win and tease the friend who calls you a noob.',
    ],
  },
};
