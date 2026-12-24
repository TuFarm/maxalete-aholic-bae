/* Hiểu nhau bao nhiêu?: mỗi người ra câu đố về chính mình, người kia đoán, mỗi câu đoán một lần.
   Đáp án đúng và lời nhắn chỉ được server gửi về sau khi đã đoán. */

const QUIZ_ROWS = 4;

// Câu gợi ý để ra đề cho nhanh. Chỉ điền sẵn câu hỏi và các lựa chọn; đáp án đúng do người ra đề tự chấm.
function quizStarters() {
  const you = Me.you;
  const You = cap(you);
  return [
    [`${You} thích được tặng gì nhất?`, ['Hoa', 'Đồ ăn', 'Thư tay', 'Một buổi đi chơi']],
    [`Lúc buồn ${you} cần gì nhất?`, ['Được ôm', 'Có người nghe kể', 'Đi ăn món ngon', 'Ở một mình một lúc']],
    [`Ra quán nước ${you} hay gọi gì?`, ['Trà sữa', 'Cà phê', 'Trà trái cây', 'Sinh tố']],
    [`${You} sợ con gì nhất?`, ['Gián', 'Rắn', 'Nhện', 'Chuột']],
    [`Đi chơi xa ${you} chọn đi đâu?`, ['Ra biển', 'Lên núi', 'Vào thành phố lớn', 'Về quê']],
    [`Cuối tuần rảnh ${you} muốn làm gì nhất?`, ['Ngủ nướng', 'Xem phim', 'Đi dạo', 'Đi ăn']],
    [`${You} giận thì bao lâu mới hết?`, ['Năm phút', 'Một tiếng', 'Một ngày', 'Được dỗ là hết ngay']],
  ];
}

const Quiz = {
  data: null, // { waiting: câu chờ mình đoán, guessed: câu mình đã đoán, mine: câu mình ra }
  tab: 'play',
  current: null, // câu vừa đoán xong, giữ lại trên màn hình để xem đáp án
  busy: false,
  els: null,

  visible() { return onScreen(this.els?.root); },

  // Gọi mỗi lần trang đồng bộ với server, để nhãn "câu chờ đoán" ngoài thẻ trò chơi luôn đúng
  async sync() {
    try { this.receive(await Api.quiz()); } catch { /* mạng chập chờn, lần sau thử lại */ }
  },

  receive(data) {
    this.data = data;
    const n = data.waiting.length;
    Games.setBadge('quiz', n ? `${n} câu chờ ${Me.you} đoán` : '');
    const newest = n ? data.waiting.at(-1).id : 0;
    if (newest <= Store.get('quizSeen', 0)) return;
    Store.set('quizSeen', newest);
    if (!this.visible()) this.notice = toast(`💭 ${Me.peerName} vừa ra câu đố mới, tới giờ nghỉ vào Góc giải trí đoán nha!`, 7000);
  },

  open() {
    this.notice?.remove(); // đã vào xem rồi thì thôi báo, khỏi che đáp án trên điện thoại
    Popup.show({
      emoji: '💭',
      title: 'Hiểu nhau bao nhiêu?',
      html: '<div class="quiz" id="quizGame"></div>',
      actions: [{ label: 'Thôi nghỉ 💕' }],
      onShow: (box) => this.mount(box.querySelector('#quizGame')),
    });
  },

  mount(root) {
    const tabs = el('div', 'phase-tabs quiz-tabs');
    tabs.setAttribute('role', 'tablist');
    const panels = {};
    [['play', `Đoán về ${Me.peerName}`], ['mine', `Câu của ${Me.you}`]].forEach(([name, label]) => {
      const b = el('button', 'phase-tab', label);
      b.type = 'button';
      b.dataset.quiz = name;
      b.setAttribute('role', 'tab');
      b.addEventListener('click', () => this.showTab(name));
      tabs.appendChild(b);
      panels[name] = el('div', 'quiz-panel');
      panels[name].setAttribute('role', 'tabpanel');
      panels[name].setAttribute('aria-label', label);
    });
    root.append(tabs, panels.play, panels.mine);
    this.els = { root, tabs, ...panels };
    this.current = null;
    this.busy = false;
    this.buildMine();
    this.showTab('play');
    this.refresh();
  },

  // Lấy câu mới nhất cho popup đang mở; không vẽ lại chỗ đang trả lời hay đang gõ dở
  async refresh() {
    this.loading = !this.data;
    if (this.loading) this.renderPlay();
    await this.sync();
    this.loading = false;
    if (!this.visible() || this.busy) return;
    this.renderMine();
    if (!this.current) this.renderPlay();
  },

  showTab(name) {
    this.tab = name;
    this.els.tabs.querySelectorAll('.phase-tab').forEach((t) => {
      const on = t.dataset.quiz === name;
      t.classList.toggle('active', on);
      t.setAttribute('aria-selected', String(on));
    });
    this.els.play.hidden = name !== 'play';
    this.els.mine.hidden = name !== 'mine';
    if (name === 'play') this.renderPlay(); else this.renderMine();
  },

  // ---------- Đoán về người kia ----------

  renderPlay() {
    const { play } = this.els;
    if (!this.data) {
      const again = el('button', 'btn ghost', 'Thử lại');
      again.type = 'button';
      again.addEventListener('click', () => this.refresh());
      play.replaceChildren(el('p', 'quiz-empty', this.loading ? 'Đang lấy câu hỏi…' : 'Chưa kết nối được server nên chưa có câu hỏi 📶'));
      if (!this.loading) play.appendChild(again);
      return;
    }
    const q = this.current || this.data.waiting[0];
    play.replaceChildren(...(q ? this.questionView(q) : this.data.guessed.length ? this.scoreView() : this.emptyView()));
  },

  questionView(q) {
    const done = q.guess != null;
    const left = this.data.waiting.length;
    const options = el('div', 'quiz-options');
    q.options.forEach((text, i) => {
      const b = el('button', 'quiz-option', text);
      b.type = 'button';
      if (!done) b.addEventListener('click', () => this.guess(q, i, options));
      else {
        b.disabled = true;
        if (i === q.answer) { b.classList.add('is-right'); b.appendChild(el('span', 'sr-only', ' (đáp án đúng)')); }
        else if (i === q.guess) { b.classList.add('is-wrong'); b.appendChild(el('span', 'sr-only', ` (${Me.you} đã chọn)`)); }
      }
      options.appendChild(b);
    });
    const view = [
      el('p', 'quiz-count', done ? (left ? `Còn ${left} câu nữa` : 'Hết câu rồi') : `Còn ${left} câu, mỗi câu đoán một lần thôi nha`),
      el('p', `quiz-question from-${Me.peer}`, q.question),
      options,
    ];
    if (!done) return view;

    const verdict = el('p', 'quiz-verdict', q.guess === q.answer
      ? `Đúng rồi, ${Me.you} hiểu ${Me.peerName} ghê 💗`
      : `Sai mất rồi 🥺 Đáp án là “${q.options[q.answer]}” nha`);
    verdict.setAttribute('role', 'status');
    view.push(verdict);
    if (q.note) view.push(el('p', 'love-note quiz-note', q.note));
    const next = el('button', 'btn primary quiz-next', left ? 'Câu tiếp theo' : 'Xem kết quả');
    next.type = 'button';
    next.addEventListener('click', () => {
      this.current = null;
      this.renderPlay();
      this.els.root.closest('.modal-box').scrollTop = 0;
      this.els.play.querySelector('button, summary')?.focus({ preventScroll: true });
    });
    view.push(next);
    return view;
  },

  async guess(q, pick, options) {
    if (this.busy) return;
    this.busy = true;
    options.classList.add('is-busy');
    options.children[pick].classList.add('is-picked');
    try {
      this.receive(await Api.quizGuess(q.id, pick));
      this.current = this.data.guessed.find((r) => r.id === q.id);
      Sound.play(this.current.guess === this.current.answer ? 'done' : 'soft');
    } catch (err) {
      toast(err.message);
      // Câu vừa bị xoá, hoặc đã đoán ở máy khác: lấy lại danh sách
      if (err.status === 404 || err.status === 409) await this.sync();
    }
    this.busy = false;
    if (!this.visible()) return;
    this.renderPlay();
    this.els.play.querySelector('.quiz-next')?.focus(); // màn hình thấp thì popup tự cuộn tới nút này
  },

  scoreView() {
    const { guessed } = this.data;
    const total = guessed.length;
    const right = guessed.filter((r) => r.guess === r.answer).length;
    const remark = right === total ? `Chưa sai câu nào luôn. Đợi ${Me.peerName} ra câu khó hơn nha!`
      : right * 2 >= total ? `Hiểu kha khá rồi đó, câu nào sai thì hỏi thêm ${Me.they} nha.`
        : `Sai hơi nhiều nha, hôm nào đi chơi hỏi ${Me.they} cho kỹ 🧋`;
    const review = el('details', 'fold');
    const list = el('ul', 'quiz-list');
    [...guessed].reverse().forEach((r) => {
      const li = el('li', 'quiz-item');
      const ok = r.guess === r.answer;
      li.append(el('p', 'quiz-item-q', r.question), el('p', 'quiz-item-a', `Đáp án: ${r.options[r.answer]}`),
        el('small', '', ok ? `${cap(Me.you)} đoán đúng 💗` : `${cap(Me.you)} đoán là “${r.options[r.guess]}”`));
      list.appendChild(li);
    });
    review.append(el('summary', '', `Xem lại ${total} câu đã đoán`), list);
    return [el('p', 'quiz-score', `${cap(Me.you)} đoán đúng ${right}/${total} câu về ${Me.peerName}`), el('p', 'quiz-remark', remark), review];
  },

  emptyView() {
    const go = el('button', 'btn primary', 'Ra đề trước ✏️');
    go.type = 'button';
    go.addEventListener('click', () => this.showTab('mine'));
    return [el('p', 'quiz-empty', `${Me.peerName} chưa ra câu nào. ${cap(Me.you)} ra đề trước rồi rủ ${Me.they} vào đoán nha!`), go];
  },

  // ---------- Câu mình ra ----------

  buildMine() {
    const { you, they } = Me;
    // Khuôn form chỉ có chữ cố định và xưng hô anh/em, không chèn nội dung người dùng nhập
    this.els.mine.innerHTML = `
      <p class="hint quiz-hint">Đố ${they} vài câu về ${you}. ${cap(they)} chỉ thấy đáp án sau khi đoán xong.</p>
      <details class="fold">
        <summary>Ra câu mới ✏️</summary>
        <form class="quiz-form" autocomplete="off" novalidate>
          <label>Bí ý thì lấy một câu có sẵn
            <select name="starter"></select>
          </label>
          <label>Câu hỏi về ${you}
            <input name="question" maxlength="120" placeholder="${cap(you)} thích ăn món gì nhất?">
          </label>
          <fieldset>
            <legend>Các đáp án, nhớ chấm vào câu đúng</legend>
            ${Array.from({ length: QUIZ_ROWS }, (_, i) => `
            <div class="quiz-row">
              <input type="radio" name="answer" aria-label="Đáp án ${i + 1} là câu đúng">
              <input name="option" maxlength="60" aria-label="Đáp án ${i + 1}" placeholder="${i < 2 ? `Đáp án ${i + 1}` : 'Bỏ trống cũng được'}">
            </div>`).join('')}
          </fieldset>
          <label>Lời nhắn hiện ra sau khi ${they} đoán (tuỳ chọn)
            <input name="note" maxlength="200">
          </label>
          <p class="quiz-error" role="alert"></p>
          <button class="btn primary" type="submit">Thêm câu này</button>
        </form>
      </details>
      <p class="quiz-tally" hidden></p>
      <ul class="quiz-list"></ul>`;
    const q = (s) => this.els.mine.querySelector(s);
    Object.assign(this.els, {
      compose: q('details'), form: q('form'), starter: q('select'),
      error: q('.quiz-error'), submit: q('[type="submit"]'), tally: q('.quiz-tally'), list: q('.quiz-list'),
    });
    const { form, starter } = this.els;
    starter.append(new Option('Chọn câu gợi ý…', ''), ...quizStarters().map(([question]) => new Option(question, question)));
    starter.addEventListener('change', () => this.useStarter(starter.value));
    form.addEventListener('input', () => { this.els.error.textContent = ''; });
    form.addEventListener('submit', (e) => { e.preventDefault(); this.add(); });
  },

  useStarter(question) {
    const options = new Map(quizStarters()).get(question);
    if (!options) return;
    const f = this.els.form.elements;
    f.question.value = question;
    [...f.option].forEach((input, i) => { input.value = options[i] || ''; });
    [...f.answer].forEach((radio) => { radio.checked = false; });
    this.els.error.textContent = '';
  },

  async add() {
    const { form, error, submit } = this.els;
    const f = form.elements;
    const question = f.question.value.trim();
    const rows = [...f.option].map((input, i) => ({ text: input.value.trim(), right: f.answer[i].checked })).filter((r) => r.text);
    const answer = rows.findIndex((r) => r.right);
    error.textContent = !question ? 'Câu hỏi còn trống nè'
      : rows.length < 2 ? 'Cần ít nhất hai đáp án nha'
        : answer < 0 ? 'Chấm vào đáp án đúng nữa là xong' : '';
    if (error.textContent) return;
    submit.disabled = true;
    try {
      this.receive(await Api.quizAdd({ question, options: rows.map((r) => r.text), answer, note: f.note.value }));
      form.reset();
      this.renderMine();
      Sound.play('pop');
      toast(`Đã thêm câu đố, vài phút nữa ${Me.peerName} sẽ thấy 💭`);
    } catch (err) {
      error.textContent = err.message;
    }
    submit.disabled = false;
  },

  // Chỉ vẽ lại danh sách và câu gợi ý, không đụng tới form đang gõ dở
  renderMine() {
    if (!this.data) return;
    const { mine } = this.data;
    const { compose, starter, tally, list } = this.els;
    if (!mine.length) compose.open = true;
    const asked = new Set(mine.map((r) => r.question));
    [...starter.options].forEach((o) => { o.disabled = asked.has(o.value); });

    const done = mine.filter((r) => r.guess !== null);
    tally.hidden = !done.length;
    tally.textContent = `${Me.peerName} đoán đúng ${done.filter((r) => r.guess === r.answer).length}/${done.length} câu`;
    list.replaceChildren(...[...mine].reverse().map((r) => this.mineRow(r)));
  },

  mineRow(r) {
    const li = el('li', 'quiz-item');
    const status = r.guess === null ? `${Me.peerName} chưa đoán`
      : r.guess === r.answer ? `${Me.peerName} đoán đúng 💗` : `${Me.peerName} đoán là “${r.options[r.guess]}”`;
    const del = el('button', 'btn ghost tiny-del', '🗑');
    del.type = 'button';
    del.title = 'Xoá câu này';
    del.setAttribute('aria-label', `Xoá câu: ${r.question}`);
    del.addEventListener('click', async () => {
      if (!del.dataset.confirm) { del.dataset.confirm = '1'; del.textContent = 'Xoá thật?'; return; }
      try {
        this.receive(await Api.quizDelete(r.id));
        this.renderMine();
      } catch (err) { toast(err.message); }
    });
    li.append(el('p', 'quiz-item-q', r.question), el('p', 'quiz-item-a', `Đáp án: ${r.options[r.answer]}`), el('small', '', status), del);
    return li;
  },
};
