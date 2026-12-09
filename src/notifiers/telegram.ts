import os from 'node:os';

import { chromium } from 'patchright';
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

const COVER_IMAGE_PARAMS = '?resize=1&w=1280&h=720&quality=medium';

const renderCollage = async (imageUrls: string[]): Promise<Buffer> => {
  const browser = await chromium.launch({
    channel: os.arch() === 'arm64' ? 'chromium' : 'chrome',
    headless: true,
  });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const columns = imageUrls.length > 2 ? 2 : 1;
    const images = imageUrls
      .map(
        (imageUrl) =>
          `<img src="${escapeHtml(imageUrl + COVER_IMAGE_PARAMS)}" style="display:block;width:100%;aspect-ratio:16/9;object-fit:cover">`,
      )
      .join('');
    await page.setContent(
      `<body style="margin:0;background:#fff;display:grid;grid-template-columns:repeat(${String(columns)},1fr);gap:6px">${images}</body>`,
      { waitUntil: 'networkidle', timeout: 30_000 },
    );
    return await page.screenshot({ fullPage: true, type: 'jpeg', quality: 85 });
  } finally {
    await browser.close();
  }
};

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
    const coverImages = products
      .flatMap((product) => (product.imageUrl ? [product.imageUrl] : []))
      .slice(0, 10);
    const text = [title, products.map((product) => productLine(product)).join('\n'), footer]
      .filter(Boolean)
      .join('\n\n');
    const replyMarkup = { inline_keyboard: [[{ text: button, url }]] };
    const target = {
      chat_id: this.config.chatId,
      ...(this.config.topic ? { message_thread_id: this.config.topic } : {}),
    };

    if (coverImages.length > 1) {
      try {
        const collage = await renderCollage(coverImages);
        const form = new FormData();
        for (const [key, value] of Object.entries(target)) form.append(key, String(value));
        form.append(
          'photo',
          new Blob([new Uint8Array(collage)], { type: 'image/jpeg' }),
          'games.jpg',
        );
        form.append('caption', text);
        form.append('parse_mode', 'HTML');
        form.append('reply_markup', JSON.stringify(replyMarkup));
        await this.post(L, 'sendPhoto', form);
        return;
      } catch (error) {
        L.warn(error, 'Failed to send cover collage, falling back to a text message');
      }
    }

    if (coverImages.length === 1) {
      try {
        await this.post(L, 'sendPhoto', {
          ...target,
          photo: coverImages[0],
          caption: text,
          parse_mode: 'HTML',
          reply_markup: replyMarkup,
        });
        return;
      } catch (error) {
        L.warn(error, 'Failed to send cover photo, falling back to a text message');
      }
    }

    const previewImage = coverImages[0];
    await this.post(L, 'sendMessage', {
      ...target,
      text,
      parse_mode: 'HTML',
      link_preview_options: previewImage
        ? { url: previewImage, prefer_large_media: true, show_above_text: true }
        : { is_disabled: true },
      reply_markup: replyMarkup,
    });
  }

  private async post(
    L: typeof logger,
    method: string,
    jsonPayload: object | FormData,
  ): Promise<void> {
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
