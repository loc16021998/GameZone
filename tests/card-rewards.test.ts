/**
 * Rewards earned on a loss show as chips INSIDE the excuse card, under its title: as toasts at the top of the
 * screen they covered the card's big "SUÝT!!!" title on short phones (seen on level 66, 320×568).
 */
// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { cardRewards } from '../src/ui/ReportCard';

const layer = (html: string) => {
  const d = document.createElement('div');
  d.innerHTML = html;
  return d;
};

describe('cardRewards', () => {
  it('with the excuse card open: chips right under its title, no toast', () => {
    const l = layer('<div class="overlay"><div class="card fail"><div class="kicker">LỜI BÀO CHỮA</div><h2>SUÝT!!!</h2><blockquote>x</blockquote></div></div>');
    expect(cardRewards(l, ['🎁 Mở khóa: 🎻 Bi kịch', '🏛️ Kỷ lục nhỏ mới: Suýt chạm đích'])).toBe(true);
    const h2 = l.querySelector('h2')!;
    const box = h2.nextElementSibling as HTMLElement;
    expect(box.className).toBe('card-rewards');
    expect([...box.children].map((c) => c.textContent)).toEqual(['🎁 Mở khóa: 🎻 Bi kịch', '🏛️ Kỷ lục nhỏ mới: Suýt chạm đích']);
    expect(l.querySelector('.toast')).toBeNull();
    // a second batch joins the same row
    cardRewards(l, ['🎁 Mở khóa: 🎺 Kèn']);
    expect(l.querySelectorAll('.card-rewards')).toHaveLength(1);
    expect(l.querySelectorAll('.card-reward')).toHaveLength(3);
  });
  it('no open excuse card (menu, hidden overlay, win screen): false, the caller shows toasts', () => {
    expect(cardRewards(layer('<div class="title"></div>'), ['a'])).toBe(false);
    expect(cardRewards(layer('<div class="overlay hidden"><div class="card fail"><h2>x</h2></div></div>'), ['a'])).toBe(false);
    expect(cardRewards(layer('<div class="overlay win-overlay"><div class="card report"><h2>x</h2></div></div>'), ['a'])).toBe(false);
  });
});

describe('TitleBanner over the excuse card', () => {
  it('goes inside the card under its title (and stays), the reward chips follow it; elsewhere it floats as before', async () => {
    const { TitleBanner } = await import('../src/ui/TitleBanner');
    const t = { icon: '🐣', kicker: '⬆️ LÊN HẠNG 1/8', line: 'Chúc mừng!', more: null };
    const l = layer('<div class="overlay"><div class="card fail"><div class="kicker">K</div><h2>SUÝT!!!</h2><blockquote>x</blockquote></div></div>');
    const b = new TitleBanner(l);
    b.show(t, 50);
    const h2 = l.querySelector('h2')!;
    expect((h2.nextElementSibling as HTMLElement).className).toBe('title-banner inline');
    cardRewards(l, ['🎁 Mở khóa: 🎻 Bi kịch']);
    expect((h2.nextElementSibling!.nextElementSibling as HTMLElement).className).toBe('card-rewards');
    await new Promise((r) => setTimeout(r, 80));
    expect(l.querySelector('.title-banner')).not.toBeNull(); // no timer inside the card
    b.hide();
    expect(l.querySelector('.title-banner')).toBeNull();
    const menu = layer('<div class="title"></div>');
    new TitleBanner(menu).show(t, 50);
    expect((menu.lastElementChild as HTMLElement).className).toBe('title-banner');
  });
});
