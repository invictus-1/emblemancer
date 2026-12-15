// A short, untimed game in Play. Every crest is also available without playing.
import { set, THEMES, keepSettings, sound } from './settings.js';
import { CRESTS } from './presets.js';
import { h, crestPic } from './panels.js';

const field = document.getElementById('stars'), toggle = document.getElementById('hunt');
export function endHunt() {
  field.hidden = true;
  field.replaceChildren();
  toggle.textContent = 'Find stars';
  toggle.setAttribute('aria-pressed', 'false');
}

export function initStars(create) {
  toggle.onclick = () => {
    if (!field.hidden) return endHunt();
    const key = set.theme, theme = THEMES[key], prize = CRESTS[key];
    const count = h('span', { role: 'status' }, 'Light all 5 stars');
    const heart = h('div', { class: 'prize' });
    const wheel = h('div', { class: 'wheel' }, heart);
    const dots = [];
    let lit = 0;
    function light(i) {
      const b = dots[i];
      if (b.classList.contains('lit')) return;
      b.classList.add('lit');
      b.setAttribute('aria-pressed', 'true');
      b.tabIndex = -1;
      lit++;
      if (lit < 5) {
        count.textContent = lit + ' of 5 stars lit';
        sound('pick');
        if (document.activeElement === b) dots.find(q => !q.classList.contains('lit')).focus();
        return;
      }
      (set.stars ||= {})[key] = true;
      keepSettings(); sound('save');
      count.textContent = 'You found ' + prize.name + '!';
      const make = h('button', { class: 'main', onclick: () => { endHunt(); create(prize.f, prize.name); } }, 'Make this crest');
      heart.replaceChildren(crestPic(key, 184), make);
      wheel.classList.add('found');
      make.focus({ preventScroll: true });
    }
    for (let i = 0; i < 5; i++) {
      const angle = (i * 2 / 5 - .5) * Math.PI;
      const b = h('button', { class: 'spark', 'aria-label': 'Star ' + (i + 1), 'aria-pressed': 'false',
        style: `left:${50 + 46 * Math.cos(angle)}%;top:${50 + 46 * Math.sin(angle)}%`,
        onclick: () => light(i) }, h('i'));
      dots.push(b); wheel.append(b);
    }
    heart.append(h('div', { class: 'mystery', 'aria-hidden': 'true' }, '?'));
    field.style.setProperty('--star', theme[7]);
    field.replaceChildren(h('div', { class: 'sky-label' }, theme[0], count), wheel);
    field.hidden = false;
    toggle.textContent = 'End star hunt';
    toggle.setAttribute('aria-pressed', 'true');
    dots[0].focus({ preventScroll: true });
  };
}
