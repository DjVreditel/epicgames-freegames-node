/* eslint-disable n/no-process-exit */
import { isAxiosError } from 'axios';
import PQueue from 'p-queue';

import { config } from './common/config/index.ts';
import { getAccountCountry } from './common/device-auths.ts';
import logger from './common/logger.ts';
import {
  markClaimed,
  readClaimable,
  readClaimed,
  recordRun,
  saveClaimable,
} from './common/panel-state.ts';
import { killBrowserProcesses, safeLaunchBrowser } from './common/playwright.ts';
import { createServer } from './common/server.ts';
import { DeviceLogin } from './device-login.ts';
import { EulaManager } from './eula-manager.ts';
import { sendNotification, testNotifiers } from './notify.ts';
import { generateProductUrls } from './product.ts';
import PuppetFreeGames from './puppet/free-games.ts';
import { generateCheckoutUrl } from './purchase.ts';
import { checkForUpdate, logVersionOnError } from './version.ts';

import type { AccountConfig } from './common/config/index.ts';
import type { OfferInfo } from './interfaces/types.ts';

interface AccountCheck {
  account: AccountConfig;
  startedAt: Date;
  offers: OfferInfo[];
  country?: string;
  failure?: string;
}

async function checkAccount(account: AccountConfig): Promise<AccountCheck> {
  const L = logger.child({ user: account.email });
  L.info(`Checking free games for ${account.email} `);
  const startedAt = new Date();
  let country: string | undefined;
  try {
    const deviceLogin = new DeviceLogin({
      user: account.email,
    });

    let deviceAuth = await deviceLogin.refreshDeviceAuth();
    L.trace({ tokenExpiresAt: deviceAuth?.expires_at }, 'Device auth refresh result');

    const browser = await safeLaunchBrowser(L, account.email);

    const freeGames = new PuppetFreeGames({
      email: account.email,
      browser,
    });

    // validate browser EG1 cookie
    let isCookieValid = await freeGames.checkCookie();

    if (!isCookieValid && deviceAuth) {
      L.info('Stored cookie is missing/expired. Refreshing with cached device auth');
      isCookieValid = await freeGames.setupCookies(deviceAuth);
    }

    if (!isCookieValid) {
      L.info('Stored cookie is missing/expired. Refreshing with new device auth');
      deviceAuth = await deviceLogin.newDeviceAuthLogin();
      isCookieValid = await freeGames.setupCookies(deviceAuth);
    }

    if (!isCookieValid) {
      const error = new Error('Could not generate authenticated browser session');
      await freeGames.handlePageError(error);
    }

    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
    const eulaManager = new EulaManager(account.email, deviceAuth!);
    await eulaManager.checkEulaStatus();

    if (deviceAuth) freeGames.country = (await getAccountCountry(deviceAuth)) ?? freeGames.country;
    country = freeGames.country;
    L.info({ country }, 'Account country');

    // Get purchasable offers
    const offers = await freeGames.getAllFreeGames();
    L.debug('Closing browser');
    await browser.close();
    L.trace('Browser finished closing');

    await markClaimed(account.email, freeGames.ownedOfferIds);
    return { account, startedAt, offers, country };
  } catch (error) {
    if (isAxiosError(error) && error.response) {
      if (error.response.data) L.error(error.response.data);
      else L.error(error.response);
    }
    L.error(error);
    logVersionOnError();
    const failure = error instanceof Error ? error.message : String(error);
    return { account, startedAt, offers: [], country, failure };
  }
}

async function findOfferOwner(): Promise<(offerId: string) => string | undefined> {
  const [claimed, claimable] = await Promise.all([readClaimed(), readClaimable()]);
  const emails = config.accounts
    .filter((account) => account.enabled)
    .map((account) => account.email);
  const primary = config.primaryAccount;
  const order =
    primary && emails.includes(primary)
      ? [primary, ...emails.filter((email) => email !== primary)]
      : emails;
  return (offerId) =>
    claimed[offerId] ?? order.find((email) => claimable[email]?.includes(offerId));
}

async function notifyAccount(check: AccountCheck, offers: OfferInfo[]): Promise<void> {
  const { account, startedAt, country } = check;
  const L = logger.child({ user: account.email });
  let { failure } = check;
  if (offers.length < check.offers.length) {
    L.info(
      {
        skipped: check.offers
          .filter((offer) => !offers.includes(offer))
          .map((offer) => offer.productName),
      },
      'Leaving games to another account',
    );
  }
  if (!failure) {
    try {
      if (offers.length > 0) {
        L.debug(`Sending checkout link for ${offers.length.toFixed(0)} offer(s)`);
        const checkoutUrl = generateCheckoutUrl(offers);
        L.info({ url: checkoutUrl }, 'Dispatching checkout notification');
        const productLinks = generateProductUrls(offers);
        L.info({ productLinks }, 'productLinks');
        await sendNotification(account.email, 'PURCHASE', checkoutUrl, productLinks);
      } else {
        L.info('No free games available');
      }
    } catch (error) {
      L.error(error);
      failure = error instanceof Error ? error.message : String(error);
    }
  }
  try {
    await recordRun({
      at: startedAt.toISOString(),
      email: account.email,
      ok: failure === undefined,
      claimable: offers.map((offer) => offer.productName),
      country,
      error: failure,
      durationMs: Date.now() - startedAt.getTime(),
    });
  } catch (error) {
    L.warn({ err: error }, 'Could not record the run for the panel');
  }
}

async function redeemAccounts(checks: AccountCheck[]): Promise<void> {
  await saveClaimable(
    Object.fromEntries(
      checks.map((check) => [check.account.email, check.offers.map((offer) => offer.offerId)]),
    ),
  );
  const ownerOf = config.skipClaimedElsewhere ? await findOfferOwner() : undefined;
  await Promise.all(
    checks.map(async (check) => {
      const offers = check.offers.filter((offer) => {
        const owner = ownerOf?.(offer.offerId);
        return !owner || owner === check.account.email;
      });
      await notifyAccount(check, offers);
    }),
  );
}

export async function main(): Promise<void> {
  if (process.env.NODE_ENV !== 'test') {
    await checkForUpdate();
    logger.debug('Starting web server');
    const server = await createServer();
    if (config.testNotifiers) {
      await testNotifiers();
    }
    const queue = new PQueue({
      concurrency: config.accountConcurrency,
      interval: config.intervalTime * 1000,
      intervalCap: 1,
    });
    const onlyAccount = process.env.ONLY_ACCOUNT;
    const accounts = config.accounts.filter((account) =>
      onlyAccount ? account.email === onlyAccount : account.enabled,
    );
    const checks = await Promise.all(
      accounts.map(async (account) => queue.add(async () => checkAccount(account))),
    );
    await redeemAccounts(checks);
    server.close();
    await killBrowserProcesses(logger);
    logger.info('Exiting successfully');
    // eslint-disable-next-line unicorn/no-process-exit
    process.exit(0); // For some reason, puppeteer will keep a zombie promise alive and stop Node from exiting
  }
}

try {
  await main();
} catch (error) {
  logger.error(error);
  logVersionOnError();
  await killBrowserProcesses(logger);
  throw error;
}
