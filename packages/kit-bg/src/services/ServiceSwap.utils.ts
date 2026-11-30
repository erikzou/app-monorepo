import BigNumber from 'bignumber.js';

import { normalizeTokenContractAddress } from '@onekeyhq/shared/src/utils/tokenUtils';
import {
  EProtocolOfExchange,
  type IFetchBuildTxParams,
  type ISwapToken,
} from '@onekeyhq/shared/types/swap/types';

type ISwapRequestAccountContext = {
  accountAddress?: string;
  accountId?: string;
  accountNetworkId?: string;
  isAllNetworkFetchAccountTokens?: boolean;
  onlyAccountTokens?: boolean;
};

export function resolveSwapRequestAccountContext({
  isTravelMode,
  ...accountContext
}: ISwapRequestAccountContext & { isTravelMode: boolean }) {
  return isTravelMode
    ? ({} satisfies ISwapRequestAccountContext)
    : accountContext;
}

export function shouldAttachSwapReferralBuildTxParams(
  protocol: EProtocolOfExchange,
) {
  return protocol === EProtocolOfExchange.SWAP;
}

export function buildSwapReferralBuildTxParams(referralInfo?: {
  address: string;
  networkId: string;
  rebateAddress?: string;
}): Pick<
  IFetchBuildTxParams,
  'bindedAccountAddress' | 'bindedNetworkId' | 'rebateAddress'
> {
  if (!referralInfo) {
    return {};
  }
  return {
    bindedAccountAddress: referralInfo.address,
    bindedNetworkId: referralInfo.networkId,
    ...(referralInfo.rebateAddress
      ? { rebateAddress: referralInfo.rebateAddress }
      : {}),
  };
}

export function buildPerpDepositOrderStatusRequestParams(params: {
  networkId: string;
  txId: string;
  isArbUSDCToken: boolean;
  toPerpDepositTokenAddress?: string;
  receivingAddress: string;
  orderId?: string;
}) {
  return {
    networkId: params.networkId,
    txId: params.txId,
    isArbUSDCToken: params.isArbUSDCToken,
    toPerpDepositTokenAddress: params.toPerpDepositTokenAddress,
    receivedAddress: params.receivingAddress,
    ...(params.orderId ? { orderId: params.orderId } : {}),
  };
}

export function buildSwapRequestErrorToastPayload(error?: {
  message?: string;
  requestId?: string;
}) {
  return {
    diagnosticText: error?.requestId
      ? `RequestId: ${error.requestId}`
      : undefined,
    method: 'error' as const,
    requestId: error?.requestId,
    title: error?.message ?? 'Request failed',
  };
}

export function normalizeSwapTokenListCurrency({
  tokens,
  currency,
}: {
  tokens: ISwapToken[];
  currency: string;
}) {
  return tokens.map((token) => {
    if (!token.price && !token.fiatValue) {
      return token;
    }

    return {
      ...token,
      currency,
    };
  });
}

export function mergeSwapTokenLists(tokenLists: ISwapToken[][]) {
  const seen = new Set<string>();
  return tokenLists.flatMap((tokens) =>
    tokens.filter((token) => {
      const address = normalizeTokenContractAddress({
        networkId: token.networkId,
        contractAddress: token.contractAddress,
      });
      const key = `${token.networkId}:${address}`;
      if (seen.has(key)) {
        return false;
      }
      seen.add(key);
      return true;
    }),
  );
}

// Stable coins that can stand in for each other when topping up a stock pay
// token from another network.
const STOCK_FUNDING_SOURCE_SYMBOLS = ['USDT', 'USDC'];

// Largest holding wins because the stable coins are interchangeable for the
// purchase; the target's own symbol only breaks ties.
export function pickStockFundingSourceToken({
  tokens,
  targetToken,
  minFiatValue,
}: {
  tokens: ISwapToken[];
  targetToken: Pick<ISwapToken, 'networkId' | 'symbol'>;
  minFiatValue: number;
}): ISwapToken | undefined {
  const targetSymbol = targetToken.symbol.toUpperCase();
  const symbols = new Set([targetSymbol, ...STOCK_FUNDING_SOURCE_SYMBOLS]);
  let best: ISwapToken | undefined;
  for (const token of tokens) {
    const symbol = token.symbol.toUpperCase();
    const fiatValue = new BigNumber(token.fiatValue ?? 0);
    if (
      !symbols.has(symbol) ||
      token.networkId === targetToken.networkId ||
      !new BigNumber(token.balanceParsed ?? 0).gt(0) ||
      !fiatValue.gte(minFiatValue)
    ) {
      // eslint-disable-next-line no-continue
      continue;
    }
    const bestFiatValue = new BigNumber(best?.fiatValue ?? 0);
    if (
      !best ||
      fiatValue.gt(bestFiatValue) ||
      (fiatValue.eq(bestFiatValue) &&
        symbol === targetSymbol &&
        best.symbol.toUpperCase() !== targetSymbol)
    ) {
      best = token;
    }
  }
  return best;
}
