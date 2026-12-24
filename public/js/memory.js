/* Lật thẻ cặp đôi: lật hai thẻ giống nhau là được một cặp.
   Riêng 🐰 (em) và 🐻 (anh) mỗi bạn chỉ có một thẻ, hai bạn là một cặp với nhau. */

const MEMORY_LEVELS = [
  { pairs: 6, cols: 4 },
  { pairs: 8, cols: 4 },
  { pairs: 10, cols: 5 },
];
// Hình lấy từ các góc trên trang (tên để trình đọc màn hình đọc)
const MEMORY_FACES = [
  ['💌', 'lá thư'], ['🧋', 'trà sữa'], ['🌷', 'hoa tulip'], ['🍅', 'cà chua'], ['📚', 'chồng sách'], ['🎧', 'tai nghe'],
  ['🌙', 'mặt trăng'], ['💧', 'giọt nước'], ['🍀', 'cỏ bốn lá'], ['🔔', 'cái chuông'], ['🎬', 'xem phim'], ['🧺', 'cái giỏ'],
];
const MEMORY_COUPLE = [['🐰', 'thỏ'], ['🐻', 'gấu']];
const MEMORY_PEEK_MS = 900; // cho nhìn hai thẻ lật sai bao lâu trước khi úp lại

function shuffled(list) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const MemoryGame = {
  level: Store.get('memoryLevel', 0),
  first: null, // thẻ đang mở, chờ lật thẻ thứ hai
  wrong: [], // hai thẻ vừa lật sai, sắp úp lại
  turns: 0,
  left: 0,
  timer: null,

  open() {
    Popup.show({
      emoji: '🃏',
      title: 'Lật thẻ cặp đôi',
      html: '<div class="mem-game" id="memGame"></div>',
      actions: [
        { label: 'Chơi lại 🔁', keepOpen: true, onClick: () => this.start() },
        { label: 'Thôi nghỉ 💕', primary: true },
      ],
      onShow: (box) => this.mount(box.querySelector('#memGame')),
    });
  },

  mount(root) {
    const levels = el('div', 'phase-tabs mem-levels');
    levels.setAttribute('role', 'group');
    levels.setAttribute('aria-label', 'Số cặp thẻ');
    MEMORY_LEVELS.forEach(({ pairs }, i) => {
      const b = el('button', 'phase-tab', `${pairs} cặp`);
      b.type = 'button';
      b.addEventListener('click', () => {
        this.level = i;
        Store.set('memoryLevel', i);
        this.start();
      });
      levels.appendChild(b);
    });
    const hud = el('div', 'mem-hud');
    const stage = el('div', 'mem-stage');
    this.els = {
      levels, turns: el('span'), best: el('span'),
      board: el('div', 'mem-board'), done: el('div', 'mem-done'), status: el('p', 'mem-status'),
    };
    this.els.done.setAttribute('role', 'status');
    this.els.status.setAttribute('aria-live', 'polite');
    hud.append(this.els.turns, this.els.best);
    stage.append(this.els.board, this.els.done);
    root.append(levels, hud, stage, this.els.status);
    this.start();
  },

  deal(pairs) {
    const twins = shuffled(MEMORY_FACES).slice(0, pairs - 1)
      .flatMap(([emoji, name], pair) => [{ pair, emoji, name }, { pair, emoji, name }]);
    const couple = MEMORY_COUPLE.map(([emoji, name]) => ({ pair: 'couple', emoji, name }));
    return shuffled([...twins, ...couple]);
  },

  start() {
    const { pairs, cols } = MEMORY_LEVELS[this.level];
    const { levels, board, done, status } = this.els;
    clearTimeout(this.timer);
    Object.assign(this, { first: null, wrong: [], turns: 0, left: pairs });
    [...levels.children].forEach((b, i) => {
      b.classList.toggle('active', i === this.level);
      b.setAttribute('aria-pressed', String(i === this.level));
    });
    board.style.setProperty('--cols', cols);
    board.inert = false;
    board.replaceChildren(...this.deal(pairs).map((card, i) => this.cardButton(card, i + 1)));
    done.hidden = true;
    status.textContent = 'Tìm hai thẻ giống nhau. Riêng 🐰 phải đi tìm 🐻 nha!';
    this.renderHud();
  },

  cardButton(card, at) {
    const b = el('button', 'mem-card');
    b.type = 'button';
    const inner = el('span', 'mem-inner');
    inner.append(el('span', 'mem-face mem-back', '💗'), el('span', 'mem-face mem-front', card.emoji));
    b.appendChild(inner);
    b.addEventListener('click', () => this.flip(card));
    Object.assign(card, { node: b, at });
    this.face(card, false);
    return b;
  },

  // Lật mở / úp một thẻ, kèm nhãn cho trình đọc màn hình
  face(card, open, matched = false) {
    card.open = open;
    card.node.classList.toggle('is-open', open);
    card.node.classList.toggle('is-matched', matched);
    card.node.setAttribute('aria-label', `Thẻ ${card.at}: ${open ? card.name : 'đang úp'}${matched ? ', đã ghép xong' : ''}`);
  },

  flip(card) {
    if (card.open) return;
    this.closeWrong(); // bấm tiếp khi hai thẻ sai chưa kịp úp thì úp luôn, khỏi phải chờ
    this.face(card, true);
    const other = this.first;
    if (!other) { this.first = card; return; }
    this.first = null;
    this.turns++;
    this.renderHud();
    if (other.pair === card.pair) { this.match(other, card); return; }
    this.wrong = [other, card];
    this.timer = setTimeout(() => this.closeWrong(), MEMORY_PEEK_MS);
  },

  closeWrong() {
    clearTimeout(this.timer);
    this.wrong.forEach((c) => this.face(c, false));
    this.wrong = [];
  },

  match(a, b) {
    this.face(a, true, true);
    this.face(b, true, true);
    this.left--;
    if (a.pair === 'couple') this.els.status.textContent = personalize('{her} tìm được {his} rồi 💕');
    if (this.left) Sound.play('pop'); else this.finish();
  },

  finish() {
    const { pairs } = MEMORY_LEVELS[this.level];
    const best = Store.get('memoryBest', {});
    const record = !best[pairs] || this.turns < best[pairs];
    if (record) Store.set('memoryBest', { ...best, [pairs]: this.turns });
    Sound.play(record ? 'done' : 'break');
    // Đợi thẻ cuối lật xong rồi mới hiện kết quả
    this.timer = setTimeout(() => {
      const { board, done } = this.els;
      const sweet = sweetLine();
      done.replaceChildren(el('p', 'mem-done-title', 'Ghép xong hết rồi! 🎉'),
        el('p', 'mem-done-line', record ? `🏆 Kỷ lục mới: ${this.turns} lượt lật!` : `Xong sau ${this.turns} lượt lật`));
      if (sweet) done.appendChild(el('p', 'love-note', sweet));
      done.hidden = false;
      board.inert = true;
      this.renderHud();
      if (onScreen(done)) document.querySelector('#modalActions .btn').focus({ preventScroll: true });
    }, 650);
  },

  renderHud() {
    const best = Store.get('memoryBest', {})[MEMORY_LEVELS[this.level].pairs];
    this.els.turns.textContent = `Lượt lật: ${this.turns}`;
    this.els.best.textContent = best ? `Kỷ lục: ${best} lượt` : 'Chưa có kỷ lục';
  },
};
