export type TelegramMessage = { text: string; photoUrl?: string; buttonUrl?: string };
export type SendTelegram = (chatId: string | number, msg: TelegramMessage) => Promise<void>;

/**
 * Gửi tin Telegram thật. `sendPhoto` (text làm caption) khi có ảnh, ngược lại `sendMessage`.
 * Thông báo lỗi không chứa token.
 */
export async function sendTelegram(
  chatId: string | number,
  msg: TelegramMessage,
  token: string | undefined = process.env.TELEGRAM_BOT_TOKEN,
): Promise<void> {
  if (!token) throw new Error('TELEGRAM_BOT_TOKEN is not set');
  const method = msg.photoUrl ? 'sendPhoto' : 'sendMessage';
  const body: Record<string, unknown> = msg.photoUrl
    ? { chat_id: chatId, photo: msg.photoUrl, caption: msg.text }
    : { chat_id: chatId, text: msg.text };
  if (msg.buttonUrl) body.reply_markup = { inline_keyboard: [[{ text: 'Mua ngay', url: msg.buttonUrl }]] };
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Telegram ${method} failed with status ${res.status}`);
}
