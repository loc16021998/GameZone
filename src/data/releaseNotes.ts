/**
 * Release notes shown ONCE in game ("Có gì mới", a small toast at the top of the menu) to players who played an
 * earlier version. Newest first. Keep each line short (one phone line, ≤ 46 characters): it must never cover the menu.
 * The full changelog for humans is CHANGELOG.md at the repo root.
 */
import type { Lang } from '../i18n';

export interface ReleaseNote {
  version: string;
  date: string;
  /** a title + 2 short lines */
  text: Record<Lang, [string, string, string]>;
}

export const RELEASE_NOTES: readonly ReleaseNote[] = [
  {
    version: '1.6.1',
    date: '2026-12-08',
    text: {
      vi: [
        '🛠️ v1.6.1 · Gọn gàng hơn một chút',
        '🔘 Nút "Đóng" rõ ràng, không lẫn nút khác',
        '📖 Sổ bào chữa gọn hơn, bớt số bị lặp',
      ],
      en: [
        '🛠️ v1.6.1 · A little tidier',
        '🔘 A clearer "Close" button on the cards',
        '📖 A tidier excuse book, no doubled %',
      ],
    },
  },
  {
    version: '1.6.0',
    date: '2026-12-08',
    text: {
      vi: [
        '🆕 v1.6 · Đi đâu cũng bị lừa!',
        '🚌 Xe 08 · 🔌 Ổ cắm · 📶 Wi-Fi · 📤 Nộp bài',
        '🎮 68 màn · ✍️ Chữ rõ nét, dễ đọc hơn',
      ],
      en: [
        '🆕 v1.6 · Tricked everywhere you go!',
        '🚌 Bus 08 · 🔌 Socket · 📶 Wi-Fi · 📤 Deadline',
        '🎮 68 levels · ✍️ Crisper, easier text',
      ],
    },
  },
  {
    version: '1.5.0',
    date: '2026-12-07',
    text: {
      vi: [
        '🆕 v1.5 · Ở nhà cũng không yên!',
        '🎒 Khóa cặp · 🗺️ Về nhà · 🍜 Mì · 🍭 Ăn vặt',
        '🎮 Giờ đã có tổng cộng 64 màn',
      ],
      en: [
        '🆕 v1.5 · No peace even at home!',
        '🎒 Zipper · 🗺️ Way home · 🍜 Noodles · 🍭 Snacks',
        '🎮 64 levels in total now',
      ],
    },
  },
  {
    version: '1.4.0',
    date: '2026-12-07',
    text: {
      vi: [
        '🆕 v1.4 · 4 cách mới để mất bình tĩnh!',
        '💌 Soạn tin · 💵 Thối tiền · 🌧️ Vũng nước · 🎫 Số',
        '🎮 Giờ đã có tổng cộng 60 màn',
      ],
      en: [
        '🆕 v1.4 · 4 new ways to lose your cool!',
        '💌 Typing · 💵 Change · 🌧️ Puddles · 🎫 Queue',
        '🎮 60 levels in total now',
      ],
    },
  },
  {
    version: '1.3.0',
    date: '2026-12-07',
    text: {
      vi: [
        '🆕 v1.3 · Thử thách ngày biết nói chuyện!',
        '📅 Lời chào theo chuỗi ngày của bạn',
        '😤 Thua thì bị trêu, qua thì được khen',
      ],
      en: [
        '🆕 v1.3 · The daily challenge talks now!',
        '📅 A greeting for your streak day',
        '😤 Teased when you lose, cheered when you win',
      ],
    },
  },
  {
    version: '1.2.1',
    date: '2026-12-07',
    text: {
      vi: [
        '🆕 v1.2.1 · Gợi ý đã chịu xuất hiện!',
        '💡 Thua 3 lần là có gợi ý (boss: 2 lần)',
        '🔊 Hết chồng nhạc · nút to · link có ảnh',
      ],
      en: [
        '🆕 v1.2.1 · Hints finally show up!',
        '💡 A hint after 3 fails (bosses: 2)',
        '🔊 No doubled jingle · bigger buttons',
      ],
    },
  },
  {
    version: '1.2.0',
    date: '2026-12-03',
    text: {
      vi: [
        '🆕 v1.2 · 4 màn mới để thua tiếp!',
        '🧋 Ví rỗng · 🚦 Đèn đổi ý · 🔐 OTP · ⚽ Bù giờ',
        '🛠️ Hướng dẫn đọc kịp, nút to hơn cho ngón cái',
      ],
      en: [
        '🆕 v1.2 · 4 new ways to lose!',
        '🧋 Wallet · 🚦 Fickle light · 🔐 OTP · ⚽ Stoppage',
        '🛠️ Instructions you can read, bigger buttons',
      ],
    },
  },
  {
    version: '1.0.0',
    date: '2026-12-03',
    text: {
      vi: ['🎉 v1.0 · Chính thức ra mắt!', '52 màn, 5 boss, hàng trăm câu bào chữa', 'Thua có văn hóa, thua có danh hiệu'],
      en: ['🎉 v1.0 · Officially out!', '52 levels, 5 bosses, hundreds of excuses', 'Lose with style, lose with a title'],
    },
  },
];
