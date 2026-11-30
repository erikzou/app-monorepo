import BigNumber from 'bignumber.js';

import networkUtils from '@onekeyhq/shared/src/utils/networkUtils';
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

// USDT/USDC and their bridged variants, grouped by the dollar they represent.
// The backend stable coin list only says whether a token is stable, so the
// family used for ranking comes from the symbol.
const STOCK_FUNDING_SOURCE_FAMILIES: Record<string, 'USDT' | 'USDC'> = {
  'USDT': 'USDT',
  'USDT0': 'USDT',
  'USD₮0': 'USDT',
  'USDC': 'USDC',
  'USDC.E': 'USDC',
  'USDBC': 'USDC',
};

export function getStockFundingSourceFamily(symbol: string) {
  return STOCK_FUNDING_SOURCE_FAMILIES[symbol.toUpperCase()];
}

export function getStockFundingSourceTokenKey({
  networkId,
  contractAddress,
}: Pick<ISwapToken, 'networkId' | 'contractAddress'>) {
  const address = networkUtils.isEvmNetwork({ networkId })
    ? contractAddress.toLowerCase()
    : contractAddress;
  return `${networkId}:${address}`;
}

// Three tiers, largest fiat value within the first non-empty tier:
// 1. same family as the target (e.g. USDC.e for a USDC target),
// 2. the other USDT/USDC family, 3. any other stable coin.
// Without the backend stable list, only USDT/USDC families are eligible.
export function pickStockFundingSourceToken({
  tokens,
  targetToken,
  minFiatValue,
  stableTokenKeys,
}: {
  tokens: ISwapToken[];
  targetToken: Pick<ISwapToken, 'networkId' | 'symbol'>;
  minFiatValue: number;
  stableTokenKeys?: ReadonlySet<string>;
}): ISwapToken | undefined {
  const targetFamily = getStockFundingSourceFamily(targetToken.symbol);
  let best:
    | { token: ISwapToken; tier: number; fiatValue: BigNumber }
    | undefined;
  for (const token of tokens) {
    const family = getStockFundingSourceFamily(token.symbol);
    const fiatValue = new BigNumber(token.fiatValue ?? 0);
    const isStable = stableTokenKeys
      ? !token.isNative &&
        stableTokenKeys.has(getStockFundingSourceTokenKey(token))
      : Boolean(family);
    if (
      !isStable ||
      token.networkId === targetToken.networkId ||
      !new BigNumber(token.balanceParsed ?? 0).gt(0) ||
      !fiatValue.gte(minFiatValue)
    ) {
      // eslint-disable-next-line no-continue
      continue;
    }
    let tier = 2;
    if (family && family === targetFamily) {
      tier = 0;
    } else if (family) {
      tier = 1;
    }
    if (
      !best ||
      tier < best.tier ||
      (tier === best.tier && fiatValue.gt(best.fiatValue))
    ) {
      best = { token, tier, fiatValue };
    }
  }
  return best?.token;
}
