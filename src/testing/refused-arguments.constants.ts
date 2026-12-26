import { SETUP_MESSAGES } from '#src/modules/setup/setup.messages.ts';
import { PUSH_MESSAGES } from '#src/modules/safe/push/push.messages.ts';
import { SIGN_MESSAGES } from '#src/modules/safe/sign/sign.messages.ts';
import { UPDATE_MESSAGES } from '#src/modules/update/update.messages.ts';
import { BTC_SEND_MESSAGES } from '#src/modules/btc/send/send.messages.ts';
import { FETCH_MESSAGES } from '#src/modules/safe/fetch/fetch.messages.ts';
import { ADDRESS_MESSAGES } from '#src/modules/address/address.messages.ts';
import { CONFIG_COMMAND_MESSAGES } from '#src/modules/config/config.messages.ts';
import { BTC_ADDRESS_MESSAGES } from '#src/modules/btc/address/address.messages.ts';
import { BTC_BALANCE_MESSAGES } from '#src/modules/btc/balance/balance.messages.ts';
import { COMPLETION_MESSAGES } from '#src/modules/completion/completion.messages.ts';

/**
 * Every command with arguments it refuses, and the message it refuses them with. The words are fixed: each is wrong for
 * its command. A command refuses them before it touches a card or the network, so this runs each one safely.
 */
export const REFUSED_ARGUMENTS: readonly (readonly [args: readonly string[], message: string])[] = [
  [['setup', 'extra'], SETUP_MESSAGES.usage],
  [
    ['config', 'api-key', 'extra'],
    CONFIG_COMMAND_MESSAGES.noArguments(CONFIG_COMMAND_MESSAGES.usage('config api-key')),
  ],
  [
    ['config', 'unblock-pin', 'extra'],
    CONFIG_COMMAND_MESSAGES.noArguments(CONFIG_COMMAND_MESSAGES.usage('config unblock-pin')),
  ],
  [['safe', 'sign', 'extra', 'extra'], SIGN_MESSAGES.oneTransaction(SIGN_MESSAGES.usage)],
  [['safe', 'fetch', 'extra'], FETCH_MESSAGES.noChainId(FETCH_MESSAGES.usage)],
  [['safe', 'push', 'extra'], PUSH_MESSAGES.twoArguments(PUSH_MESSAGES.usage)],
  [['completion', 'install', 'zsh', 'extra'], COMPLETION_MESSAGES.oneShell(COMPLETION_MESSAGES.usage)],
  [['update', 'extra'], UPDATE_MESSAGES.noArguments(UPDATE_MESSAGES.usage)],
  [['address', 'extra'], ADDRESS_MESSAGES.noArguments(ADDRESS_MESSAGES.usage)],
  [['btc', 'address', 'extra'], BTC_ADDRESS_MESSAGES.noArguments(BTC_ADDRESS_MESSAGES.usage)],
  [['btc', 'balance', 'extra'], BTC_BALANCE_MESSAGES.noArguments(BTC_BALANCE_MESSAGES.usage)],
  [['btc', 'send', 'extra'], BTC_SEND_MESSAGES.twoArguments(BTC_SEND_MESSAGES.usage)],
];
