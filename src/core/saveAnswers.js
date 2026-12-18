// Dán URL Web App của Apps Script (kết thúc bằng /exec) vào đây
const SHEET_URL = '';

/** Gửi câu trả lời lên Google Sheet; chưa có URL thì bỏ qua */
export function saveAnswers(answers, person) {
  if (!SHEET_URL) return;
  fetch(SHEET_URL, {
    method: 'POST',
    mode: 'no-cors', // Apps Script không trả header CORS
    keepalive: true, // vẫn gửi nếu người dùng đóng tab ngay
    headers: { 'Content-Type': 'text/plain' },
    body: JSON.stringify({ ...answers, person: person.id ?? 'khách' }),
  }).catch((error) => console.warn('Không lưu được câu trả lời', error));
}