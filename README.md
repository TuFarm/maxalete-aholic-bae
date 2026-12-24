# 💗 Góc Học Của Bé

Web học tập dễ thương cho bạn gái. Có nhạc không lời, Pomodoro, nhắc uống nước và vận động, hộp thư nhận lời chúc, cùng góc giải trí.

**Stack (miễn phí 100%):** Cloudflare Workers (backend + phục vụ frontend) và Cloudflare D1 (database SQLite).
Toàn bộ chạy trên một nền tảng, deploy bằng một lệnh, server không bị "ngủ" như Render.
Gói free gồm 100.000 request/ngày. D1 cho 5 triệu lượt đọc và 100.000 lượt ghi mỗi ngày, cùng 5 GB lưu trữ. Một tab mở cả ngày chỉ dùng khoảng 2.000 request.

## Cấu trúc
```
public/              # Frontend (HTML/CSS/JS thuần)
  index.html         # Trang học, dùng chung cho cả hai (đăng nhập bằng mật khẩu nào thì là người đó)
  admin.html         # Trang quản trị của anh (/admin)
  login.html         # Trang đăng nhập dùng chung
  js/api.js          # gọi backend (cookie đăng nhập)
  js/mailbox.js      # hộp thư, 60 giây kiểm tra thư mới một lần
  js/chat.js         # trò chuyện + phiếu hẹn (ngăn kéo bên phải / tab Trò chuyện ở /admin)
  js/together.js     # học cùng nhau: người kia đang học tới đâu, kế hoạch tối nay, tim cổ vũ
  js/games.js        # góc giải trí: danh sách trò chơi, Hũ lời yêu, Hứng tim
  js/memory.js       # Lật thẻ cặp đôi
  js/quiz.js         # Hiểu nhau bao nhiêu? (mỗi người ra câu đố về mình, người kia đoán)
  js/wheel.js        # Vòng quay hẹn hò (quay trúng thì gửi phiếu hẹn luôn)
  js/admin.js        # gửi thư, xem đã đọc chưa, sửa cài đặt và nội dung
  ...
src/index.js         # Backend Worker: API /api/*
migrations/          # Schema database + dữ liệu mẫu
wrangler.toml        # Cấu hình Cloudflare
```

## Đăng nhập & bảo mật
- **Cả hai trang đều cần đăng nhập.** Chưa đăng nhập thì mọi trang, file JS và API đều bị chặn, chỉ còn trang `/login`.
  - `VIEWER_PASSWORD` (mật khẩu của em): vào trang học với tư cách **em**. Phiên đăng nhập giữ 30 ngày.
  - `ADMIN_PASSWORD` (mật khẩu của anh): vào trang học với tư cách **anh**, và vào được `/admin`. Phiên đăng nhập giữ 30 ngày.
- **Hai tài khoản song song.**
  - Mỗi người có đồng hồ, kế hoạch, lời nhắc và cài đặt riêng, và thấy được người kia đang học tới đâu.
  - Dữ liệu trong máy cũng tách theo người, nên hai người dùng chung một trình duyệt cũng không bị lẫn.
- **Mỗi thư có mã PIN riêng.** Mã được tạo sẵn ngẫu nhiên 4 số, anh có thể sửa và thêm gợi ý.
  - Server không gửi nội dung thư cho trình duyệt trước khi mở đúng mã.
  - Mở khoá 1 lần là xem lại được mãi, kể cả trên máy khác.
  - Bỏ trống mã thì thư không khoá.
- **Chống dò mật khẩu:** sai quá 8 lần trong 15 phút (mỗi IP) thì bị chặn tạm thời. Đăng nhập và mã thư tính riêng.
- Đổi một trong hai mật khẩu sẽ đăng xuất mọi thiết bị.
- Nội dung thư luôn hiển thị dạng chữ thường, không chạy HTML.
- Đừng đưa `.dev.vars` lên GitHub (đã có trong `.gitignore`).

## Chạy trên máy (không cần tài khoản Cloudflare)
```bash
npm install
cp .dev.vars.example .dev.vars   # rồi đặt 2 mật khẩu trong .dev.vars
npm run db:local                 # tạo / cập nhật database local
npm run dev                      # mở http://localhost:8787
```
- Trang của em: `http://localhost:8787` (thêm `?fast` để test nhanh: 1 phút = 1 giây)
- Trang của anh: `http://localhost:8787/admin`

## Đưa lên mạng lần đầu (bằng dòng lệnh)
1. Đăng nhập Cloudflare (tạo tài khoản miễn phí nếu chưa có):
   ```bash
   npx wrangler login
   ```
2. Tạo database:
   ```bash
   npx wrangler d1 create goc-hoc-db
   ```
   Copy `database_id` nó in ra và dán vào `wrangler.toml` (thay chuỗi `00000000-...`).
3. Đặt 2 mật khẩu (nhập khi được hỏi, không ghi vào code). Nên dùng mật khẩu dài, khó đoán:
   ```bash
   npx wrangler secret put ADMIN_PASSWORD
   npx wrangler secret put VIEWER_PASSWORD
   ```
   Nếu wrangler báo Worker chưa tồn tại thì làm bước 4 trước rồi quay lại đặt mật khẩu. Chưa đặt đủ 2 mật khẩu thì trang đăng nhập sẽ báo lỗi.
4. Deploy (lệnh này tự chạy migration database rồi mới deploy):
   ```bash
   npm run deploy
   ```
   Wrangler in ra link dạng `https://goc-cua-be.<tên-tài-khoản>.workers.dev` (hiện tại: `https://goc-cua-be.thuy-an.workers.dev`). Trang quản trị nằm ở `/admin`.

## Tự deploy khi push lên GitHub (giống Vercel/Netlify)
Cloudflare có **Workers Builds**: nối repo GitHub vào Worker, mỗi lần push lên nhánh `main` sẽ tự build và deploy.

1. Làm xong phần "Đưa lên mạng lần đầu" ở trên trước. Builds không đọc được `.dev.vars`, và nếu `database_id` vẫn là chuỗi giả thì lần build đầu sẽ lỗi. Secret đã đặt bằng `wrangler secret put` thì được giữ qua các lần deploy sau.
2. Tạo repo và push code (`.dev.vars`, `node_modules`, `.wrangler` đã nằm trong `.gitignore`):
   ```bash
   git init
   git add .
   git commit -m "Góc học của bé"
   git branch -M main
   git remote add origin https://github.com/<tài-khoản>/<repo>.git
   git push -u origin main
   ```
3. Vào Cloudflare Dashboard → **Workers & Pages** → chọn Worker `goc-cua-be` → **Settings** → **Builds** → **Connect**, rồi chọn repo GitHub.
4. Đặt **Deploy command** là `npm run deploy` để mỗi lần deploy đều tự áp dụng migration mới.
5. Từ giờ chỉ cần `git push`, Cloudflare tự lo phần còn lại.

Nhánh khác `main` (ví dụ khi mở PR) chỉ được build thành bản xem trước, không đụng tới trang thật. Bản này cố ý không nối với database và mật khẩu thật, nên chỉ hiện trang đăng nhập chứ chưa đăng nhập được.

Nếu build báo lỗi:
- Lỗi quyền ở bước migration: kiểm tra token của Builds có quyền sửa D1.
- Lỗi khác tên: tên Worker trên dashboard phải khớp với `name` trong `wrangler.toml`.
- Lỗi ``missing a `previews` block`` ở nhánh khác `main`: kiểm tra `wrangler.toml` còn mục `[previews]`.

## Thông báo trên điện thoại
Thông báo hệ thống (khi em đang ở tab khác) chỉ chạy trên trình duyệt máy tính.
Trên điện thoại, lời nhắc và thư mới hiện thành popup kèm chuông khi đang mở trang.

## Góc giải trí
- **Hiểu nhau bao nhiêu?:** mỗi người tự ra câu đố về mình (tối đa 50 câu), người kia đoán mỗi câu một lần. Server chỉ gửi đáp án và lời nhắn sau khi đã đoán, nên mở F12 cũng không xem trước được.
- **Vòng quay hẹn hò:** danh sách chỗ chơi dùng chung cho cả hai, tối đa 12 chỗ. Quay xong bấm "Rủ … đi" là mở phiếu hẹn điền sẵn chỗ và giờ (19:00 thứ Bảy tới), sửa lại được trước khi gửi.
- **Kỷ lục** của Lật thẻ và Hứng tim lưu trong máy, riêng từng người.

### Thêm trò chơi mới
Mở `public/js/games.js` và thêm một phần tử vào mảng `GAMES` có hàm `play()`. Chưa có `play()` thì thẻ hiện "Sắp ra mắt".

## Phát triển tiếp
Các chức năng chưa làm, cái nên làm trước để trên. Cái nào cần bảng mới thì thêm file migration kế tiếp (từ `0006_`), chỉ thêm bảng/cột, không sửa bảng cũ.

1. **Phiên học chung:** một người rủ, người kia nhận là hai đồng hồ chạy và nghỉ cùng lúc. Nghỉ cùng giờ thì mới nhắn tin, chơi với nhau được.
   - Đã có: trạng thái đồng hồ của cả hai trong bảng `presence`, gửi và nhận ở `js/together.js`.
   - Cần thêm: lời mời và giờ kết thúc phiên chung, lưu trên server.
   - Lưu ý: trang hỏi server 15 giây một lần (60 giây khi ẩn tab), nên hai máy phải canh theo giờ server chứ không đợi nhận tin mới bấm chạy. Số phút học và nghỉ mỗi người tự cài, nên phiên chung phải theo cài đặt của một người, ví dụ người rủ.
2. **Đếm ngược ngày thi, hạn nộp:** mỗi người ghi các ngày của mình, cả hai cùng thấy còn bao nhiêu ngày để cổ vũ hoặc dời hẹn.
   - Đã có: dải "Sắp tới" có đếm ngược của phiếu hẹn (`js/chat.js`) để làm theo, và `vnDay()` tính ngày theo giờ Việt Nam.
   - Cần thêm: bảng lưu của ai, tên, ngày; API thêm và xoá.
3. **Phiếu thưởng:** người này viết sẵn phần thưởng (ví dụ một ly trà sữa), người kia học đủ số phút mới mở được.
   - Đã có: số phút học hôm nay trong bảng `presence`, và cách giấu nội dung tới khi đủ điều kiện như thư có PIN và câu đố.
   - Cần thêm: bảng phiếu. Muốn cộng dồn nhiều ngày thì cần thêm bảng số liệu ở mục 4.
4. **Tổng kết tuần:** số phiên, số phút, số ly nước của cả hai trong tuần.
   - Đã có: `Stats` trong `js/utils.js` giữ số liệu từng ngày, nhưng chỉ nằm trong máy của mỗi người. Bảng `presence` chỉ giữ số của hôm nay.
   - Cần thêm: bảng số liệu theo ngày trên server. Số của các ngày cũ còn trong máy nên đẩy bù lên được một lần.
5. **Nhật ký hẹn hò:** buổi hẹn đã chốt và đã qua thì thành một trang nhật ký, mỗi người ghi thêm một dòng.
   - Đã có: phiếu hẹn `accepted` trong bảng `chats`, có sẵn chỗ, giờ và ghi chú.
   - Cần thêm: bảng lưu dòng của mỗi người cho từng phiếu, và chỗ xem lại.
6. **Mỗi tối một dòng:** mỗi người viết một câu về hôm nay, cả hai viết xong mới mở được của nhau.
   - Đã có: cách giấu nội dung như câu đố, và `vnDay()` để tính ngày.
   - Cần thêm: bảng lưu theo người và ngày, mỗi người một dòng mỗi ngày.
