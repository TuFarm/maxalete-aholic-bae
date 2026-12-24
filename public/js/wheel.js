/* Vòng quay hẹn hò: quay trúng chỗ nào thì rủ nhau đi chỗ đó bằng phiếu hẹn trong khung trò chuyện.
   Danh sách chỗ chơi dùng chung cho cả hai, lưu trên server. */

const WHEEL_MAX = 12;
const WHEEL_SPIN_MS = 4200;
const WHEEL_COLORS = ['#ffe3ec', '#fffbe6', '#efe9ff', '#e8f6ff'];
const WHEEL_LABEL_WIDTH = 98; // chỗ cho chữ, tính từ đầu cây kim vào tới trái tim ở giữa

// Chỉ dùng khi máy này chưa lấy được danh sách từ server lần nào
const DEFAULT_IDEAS = ['🧋 Trà sữa', '🎬 Xem phim', '🌿 Dạo hồ', '🍲 Ăn lẩu'].map((text) => ({ id: 0, text }));

function svgEl(tag, attrs, ...children) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  node.append(...children);
  return node;
}

const Wheel = {
  ideas: Store.get('ideas', DEFAULT_IDEAS), // các lát đang vẽ
  latest: null, // danh sách mới nhất từ server
  angle: 0,
  spinId: 0, // đổi mỗi lần quay / mở lại, để hẹn giờ của lần quay cũ không báo kết quả nhầm
  spinning: false,

  open() {
    Popup.show({
      emoji: '🎡',
      title: 'Vòng quay hẹn hò',
      html: '<div class="wheel-game" id="wheelGame"></div>',
      actions: [
        { label: 'Thôi nghỉ 💕' },
        { label: 'Quay 🎡', primary: true, keepOpen: true, onClick: () => this.spin() },
      ],
      onShow: (box) => this.mount(box),
    });
  },

  mount(box) {
    this.spinId++;
    const stage = el('div', 'wheel-stage');
    const disc = svgEl('svg', { viewBox: '-160 -160 320 320', class: 'wheel-disc', role: 'img' });
    const pointer = svgEl('svg', { viewBox: '0 0 36 32', class: 'wheel-pointer', 'aria-hidden': 'true' },
      svgEl('path', { d: 'M3 16 24.5 4.2A6 6 0 0 1 33.500 9.400v13.200a6 6 0 0 1-9 5.200Z' }));
    const hub = el('span', 'wheel-hub', '💗');
    hub.setAttribute('aria-hidden', 'true');
    stage.append(disc, hub, pointer);
    stage.addEventListener('click', () => this.spin());

    const note = el('div', 'love-note wheel-note');
    note.setAttribute('role', 'status');

    const edit = el('details', 'fold wheel-edit');
    const count = el('summary');
    const list = el('ul', 'idea-list');
    const form = el('form', 'plan-form');
    const input = el('input');
    Object.assign(input, { maxLength: 40, placeholder: 'Thêm chỗ muốn đi…', autocomplete: 'off' });
    input.setAttribute('aria-label', 'Thêm chỗ muốn đi');
    const add = el('button', 'btn primary', 'Thêm');
    add.type = 'submit';
    form.append(input, add);
    form.addEventListener('submit', (e) => { e.preventDefault(); this.add(); });
    edit.append(count, list, form);

    this.els = { stage, disc, note, edit, count, list, input, add, spin: box.querySelector('#modalActions .primary') };
    box.querySelector('#wheelGame').append(stage, note, edit);
    this.setSpinning(false);
    this.render();
    if (Api.online) this.edit(() => Api.ideas());
  },

  // Gọi server rồi nhận lại danh sách mới (lấy, thêm, xoá đều trả về cả danh sách)
  async edit(call) {
    try {
      ({ ideas: this.latest } = await call());
    } catch (err) {
      toast(err.message);
      return false;
    }
    Store.set('ideas', this.latest);
    // Đang quay thì chưa đổi các lát, không thì kim chỉ một đằng kết quả một nẻo; để lần quay sau
    if (!this.spinning) this.applyLatest();
    return true;
  },

  applyLatest() {
    if (!this.latest || JSON.stringify(this.latest) === JSON.stringify(this.ideas)) return;
    this.ideas = this.latest;
    if (onScreen(this.els.stage)) this.render();
  },

  async add() {
    const { input } = this.els;
    const text = input.value.trim();
    if (!text) return;
    if (await this.edit(() => Api.ideaAdd(text))) input.value = '';
    input.focus({ preventScroll: true });
  },

  // ---------- Vẽ ----------

  render() {
    this.draw();
    this.renderEdit();
    this.els.note.replaceChildren(el('p', '', this.ideas.length < 2
      ? 'Thêm ít nhất hai chỗ rồi mới quay được nha'
      : 'Cuối tuần này mình đi đâu đây?'));
    this.els.spin.className = 'btn primary';
    this.els.spin.textContent = 'Quay 🎡';
    this.els.spin.setAttribute('aria-disabled', String(this.ideas.length < 2));
  },

  // Góc 0 nằm bên phải, chỗ cây kim, nên chữ của lát trúng luôn nằm ngang dễ đọc
  draw() {
    const { disc } = this.els;
    const R = 150;
    const n = this.ideas.length;
    const slice = 360 / n;
    const at = (deg) => {
      const rad = deg * Math.PI / 180;
      return `${(R * Math.cos(rad)).toFixed(2)} ${(R * Math.sin(rad)).toFixed(2)}`;
    };
    disc.replaceChildren(svgEl('circle', { r: 156, class: 'wheel-rim' }), svgEl('circle', { r: R, fill: WHEEL_COLORS[0] }));
    this.ideas.forEach((idea, i) => {
      // Lát cuối trùng màu lát đầu thì đổi màu, để hai lát cạnh nhau luôn khác màu
      const color = WHEEL_COLORS[i === n - 1 && i % 4 === 0 ? 2 : i % 4];
      if (n > 1) {
        disc.appendChild(svgEl('path', {
          class: 'wheel-slice', fill: color,
          d: `M0 0 L${at(i * slice)} A${R} ${R} 0 ${slice > 180 ? 1 : 0} 1 ${at((i + 1) * slice)} Z`,
        }));
      }
      const label = svgEl('text', {
        x: R - 16, 'text-anchor': 'end', 'dominant-baseline': 'central', transform: `rotate(${(i + 0.5) * slice})`,
      });
      disc.appendChild(label);
      this.fitLabel(label, idea.text);
    });
    disc.setAttribute('aria-label', `Vòng quay có ${n} chỗ: ${this.ideas.map((i) => i.text).join(', ')}`);
    disc.style.transform = `rotate(${this.angle}deg)`;
  },

  // Tên dài thì thu chữ nhỏ lại, vẫn dài thì cắt bớt (kết quả và phiếu hẹn luôn ghi đủ tên)
  fitLabel(label, text) {
    const tooLong = () => label.getComputedTextLength() > WHEEL_LABEL_WIDTH;
    let size = 19;
    label.textContent = text;
    label.setAttribute('font-size', size);
    while (tooLong() && size > 15) label.setAttribute('font-size', --size);
    const chars = [...new Intl.Segmenter('vi').segment(text)].map((s) => s.segment);
    while (tooLong() && chars.length > 1) {
      chars.pop();
      label.textContent = `${chars.join('').trimEnd()}…`;
    }
  },

  renderEdit() {
    const { edit, count, list, input, add } = this.els;
    const full = this.ideas.length >= WHEEL_MAX;
    edit.hidden = !Api.online;
    count.textContent = `Sửa các chỗ trên vòng quay (${this.ideas.length}/${WHEEL_MAX})`;
    input.disabled = full;
    add.disabled = full;
    input.placeholder = full ? 'Đầy rồi, xoá bớt mới thêm được nha' : 'Thêm chỗ muốn đi…';
    list.replaceChildren(...this.ideas.map((idea) => {
      const li = el('li', 'idea');
      const del = el('button', 'idea-del', '✕');
      del.type = 'button';
      del.setAttribute('aria-label', `Xoá ${idea.text}`);
      del.addEventListener('click', () => this.edit(() => Api.ideaDelete(idea.id)));
      li.append(el('span', '', idea.text), del);
      return li;
    }));
  },

  // ---------- Quay ----------

  setSpinning(on) {
    this.spinning = on;
    this.els.stage.classList.toggle('is-spinning', on);
    this.els.edit.inert = on;
    this.els.spin.setAttribute('aria-disabled', String(on));
  },

  spin() {
    if (this.spinning) return;
    this.applyLatest();
    const n = this.ideas.length;
    if (n < 2) return;
    const slice = 360 / n;
    const i = Math.floor(Math.random() * n);
    // Chọn chỗ trúng trước rồi mới tính góc dừng; lệch ngẫu nhiên trong lát nhưng chừa hai mép cho khỏi lưng chừng
    const stopAt = (i + 0.5 + (Math.random() - 0.5) * 0.7) * slice;
    this.angle += 5 * 360 + (((-stopAt - this.angle) % 360) + 360) % 360;
    this.setSpinning(true);
    this.els.note.replaceChildren(el('p', '', 'Đang quay…'));
    this.els.disc.style.transition = `transform ${WHEEL_SPIN_MS}ms cubic-bezier(.12, .7, .1, 1)`;
    this.els.disc.style.transform = `rotate(${this.angle}deg)`;
    const id = ++this.spinId;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    setTimeout(() => {
      if (id !== this.spinId || !onScreen(this.els.stage)) return;
      this.setSpinning(false);
      this.showWinner(this.ideas[i]);
    }, still ? 0 : WHEEL_SPIN_MS);
  },

  showWinner({ text }) {
    const { note, spin } = this.els;
    const line = el('p');
    line.append('Trúng ', el('b', '', text), ' rồi nha!');
    note.replaceChildren(line);
    if (Api.online) {
      const invite = el('button', 'btn primary', `Rủ ${Me.peerName} đi 💌`);
      invite.type = 'button';
      invite.addEventListener('click', () => this.invite(text));
      note.appendChild(invite);
    }
    spin.className = 'btn ghost';
    spin.textContent = 'Quay lại 🔁';
    Sound.play('done');
  },

  // Đóng vòng quay (popup nằm trên ngăn kéo) rồi mở phiếu hẹn điền sẵn chỗ và giờ, còn sửa được trước khi gửi
  invite(place) {
    Popup.next();
    ChatDrawer.show();
    Chat.openDateForm(null, { place, at: this.nextSaturday() });
  },

  // 19:00 thứ Bảy gần nhất còn ở phía trước
  nextSaturday() {
    const d = new Date();
    d.setDate(d.getDate() + (6 - d.getDay()));
    d.setHours(19, 0, 0, 0);
    if (d.getTime() <= Date.now()) d.setDate(d.getDate() + 7);
    return d.getTime();
  },
};
