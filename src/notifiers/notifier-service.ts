import type { ProductsLink } from '../interfaces/types.ts';
import type { NotificationReason } from '../notify.ts';

export abstract class NotifierService {
  abstract sendNotification(
    account: string,
    reason: NotificationReason,
    url: string,
    productLinks?: ProductsLink[],
  ): Promise<void>;
}
