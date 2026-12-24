-- Góc giải trí: "Hiểu nhau bao nhiêu?" và "Vòng quay hẹn hò".
-- Chỉ THÊM bảng, không đụng bảng cũ.

-- Câu đố mỗi người tự ra về chính mình, người kia đoán đúng một lần.
--   options = mảng JSON 2–4 đáp án, answer / guess = vị trí trong mảng đó
--   note    = lời nhắn chỉ hiện sau khi đã đoán (tuỳ chọn)
-- Server không gửi answer và note cho người đoán trước khi đoán xong.
CREATE TABLE quiz_questions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  author TEXT NOT NULL CHECK (author IN ('anh', 'em')),
  question TEXT NOT NULL,
  options TEXT NOT NULL,
  answer INTEGER NOT NULL,
  note TEXT,
  guess INTEGER,
  guessed_at INTEGER,
  created_at INTEGER NOT NULL
);

-- Các chỗ trên vòng quay, dùng chung cho cả hai: ai cũng thêm, xoá được
CREATE TABLE date_ideas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  text TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
INSERT INTO date_ideas (text, created_at) VALUES
  ('🧋 Trà sữa', 0),
  ('🎬 Xem phim', 0),
  ('🌿 Dạo hồ', 0),
  ('🍲 Ăn lẩu', 0),
  ('📚 Đi nhà sách', 0),
  ('🍳 Nấu ăn', 0),
  ('☕ Cà phê', 0),
  ('🍡 Ăn vặt', 0);
