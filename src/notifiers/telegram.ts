import urlJoin from 'url-join';

import axios from '../axios-base.ts';
import logger from '../common/logger.ts';
import { NotifierService } from './notifier-service.ts';

import type z from 'zod';

import type { telegramConfigSchema } from '../common/config/index.ts';
import type { ProductsLink } from '../interfaces/types.ts';
import type { NotificationReason } from '../notify.ts';

const escapeHtml = (text: string): string =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

const formatDate = (iso: string): string =>
  new Date(iso).toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });

const REASON_TEXT: Record<NotificationReason, { title: string; button: string }> = {
  PURCHASE: { title: '🎮 <b>Бесплатно в Epic Games</b>', button: '🛒 Забрать' },
  LOGIN: { title: '🔑 <b>Нужен вход в Epic Games</b>', button: '🔑 Войти' },
  PRIVACY_POLICY_ACCEPTANCE: { title: '📜 <b>Нужно принять соглашение Epic Games</b>', button: '📜 Открыть' },
  TEST: { title: '✅ <b>Тестовое уведомление</b>', button: '🔗 Открыть' },
};

export class TelegramNotifier extends NotifierService {
  private config: z.infer<typeof telegramConfigSchema>;

  constructor(config: z.infer<typeof telegramConfigSchema>) {
    super();

    this.config = config;
  }

  /**
   * @ignore
   */
  async sendNotification(
    account: string,
    reason: NotificationReason,
    url: string,
    productLinks?: ProductsLink[],
  ): Promise<void> {
    const L = logger.child({ user: account, reason });
    L.trace('Sending telegram notification');

    const { title, button } = REASON_TEXT[reason];
    const products = (productLinks ?? []).map((product) => {
      const until = product.freeUntil ? ` - до ${formatDate(product.freeUntil)}` : '';
      return `• <a href="${escapeHtml(product.url)}">${escapeHtml(product.title)}</a>${until}`;
    });
    const hint =
      reason === 'PURCHASE'
        ? 'Кнопка открывает оформление в браузере, где выполнен вход в Epic.'
        : undefined;
    const text = [title, products.join('\n'), hint, `<i>${escapeHtml(account)}</i>`]
      .filter(Boolean)
      .join('\n\n');
    const previewImage = productLinks?.find((product) => product.imageUrl)?.imageUrl;

    const jsonPayload = {
      chat_id: this.config.chatId,
      text,
      parse_mode: 'HTML',
      link_preview_options: previewImage
        ? { url: previewImage, prefer_large_media: true, show_above_text: true }
        : { is_disabled: true },
      reply_markup: { inline_keyboard: [[{ text: button, url }]] },
      ...(this.config.topic ? { message_thread_id: this.config.topic } : {}),
    };

    L.trace({ jsonPayload }, 'Sending json payload');

    try {
      await axios.post(
        urlJoin(this.config.apiUrl, `bot${this.config.token}`, 'sendMessage'),
        jsonPayload,
        {
          responseType: 'json',
        },
      );
    } catch (error) {
      L.error(error);
      L.error({ chatId: this.config.chatId }, `Failed to send message`);
      throw error;
    }
  }
}
