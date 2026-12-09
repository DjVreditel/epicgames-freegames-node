import urlJoin from 'url-join';

import axios from '../axios-base.ts';
import logger from '../common/logger.ts';
import { NotifierService } from './notifier-service.ts';

import type z from 'zod';

import type { telegramConfigSchema } from '../common/config/index.ts';
import type { ProductsLink } from '../interfaces/types.ts';
import type { NotificationReason } from '../notify.ts';

const escapeHtml = (text: string): string =>
  text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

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
  PRIVACY_POLICY_ACCEPTANCE: {
    title: '📜 <b>Нужно принять соглашение Epic Games</b>',
    button: '📜 Открыть',
  },
  TEST: { title: '✅ <b>Тестовое уведомление</b>', button: '🔗 Открыть' },
};

const ALBUM_IMAGE_PARAMS = '?resize=1&w=1280&h=720&quality=medium';

const productLine = (product: ProductsLink): string => {
  const name = `<a href="${escapeHtml(product.url)}">${escapeHtml(product.title)}</a>`;
  const until = product.freeUntil ? ` - до ${formatDate(product.freeUntil)}` : '';
  return `• ${name}${until}`;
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
    const footer = `<i>${escapeHtml(account)}</i>`;
    const products = reason === 'PURCHASE' ? (productLinks ?? []) : [];
    const albumImages = products
      .flatMap((product) => (product.imageUrl ? [product.imageUrl] : []))
      .slice(0, 10);
    const target = {
      chat_id: this.config.chatId,
      ...(this.config.topic ? { message_thread_id: this.config.topic } : {}),
    };

    if (products.length > 1 && albumImages.length > 1) {
      const caption = [
        title,
        products.map((product) => productLine(product)).join('\n'),
        `<a href="${escapeHtml(url)}">${button}</a>`,
        footer,
      ].join('\n\n');
      await this.post(L, 'sendMediaGroup', {
        ...target,
        media: albumImages.map((imageUrl, index) => ({
          type: 'photo',
          media: `${imageUrl}${ALBUM_IMAGE_PARAMS}`,
          ...(index === 0 ? { caption, parse_mode: 'HTML' } : {}),
        })),
      });
      return;
    }

    const previewImage = products.find((product) => product.imageUrl)?.imageUrl;
    await this.post(L, 'sendMessage', {
      ...target,
      text: [title, products.map((product) => productLine(product)).join('\n'), footer]
        .filter(Boolean)
        .join('\n\n'),
      parse_mode: 'HTML',
      link_preview_options: previewImage
        ? { url: previewImage, prefer_large_media: true, show_above_text: true }
        : { is_disabled: true },
      reply_markup: {
        inline_keyboard: [[{ text: button, url }]],
      },
    });
  }

  private async post(L: typeof logger, method: string, jsonPayload: object): Promise<void> {
    L.trace({ jsonPayload }, 'Sending json payload');

    try {
      await axios.post(
        urlJoin(this.config.apiUrl, `bot${this.config.token}`, method),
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
