import type { ISwapToken } from '@onekeyhq/shared/types/swap/types';

import { pickStockFundingSourceToken } from './ServiceSwap.utils';

function token(
  networkId: string,
  symbol: string,
  fiatValue: string,
  balanceParsed = '1',
): ISwapToken {
  return {
    networkId,
    symbol,
    fiatValue,
    balanceParsed,
    contractAddress: `${networkId}-${symbol}`,
    decimals: 6,
  } as ISwapToken;
}

const target = { networkId: 'evm--56', symbol: 'USDT' };

describe('pickStockFundingSourceToken', () => {
  it('picks the largest stable coin holding on another network', () => {
    const result = pickStockFundingSourceToken({
      tokens: [
        token('evm--56', 'USDT', '900'),
        token('evm--1', 'USDT', '80'),
        token('evm--42161', 'USDC', '50'),
        token('evm--1', 'USDC', '500'),
      ],
      targetToken: target,
      minFiatValue: 5,
    });
    expect(result?.networkId).toBe('evm--1');
    expect(result?.symbol).toBe('USDC');
  });

  it('prefers the target symbol when amounts tie', () => {
    const result = pickStockFundingSourceToken({
      tokens: [
        token('evm--1', 'USDC', '100'),
        token('sol--101', 'USDT', '100'),
      ],
      targetToken: target,
      minFiatValue: 5,
    });
    expect(result?.networkId).toBe('sol--101');
    expect(result?.symbol).toBe('USDT');
  });

  it('ignores dust, zero balances, and unrelated tokens', () => {
    const result = pickStockFundingSourceToken({
      tokens: [
        token('evm--1', 'USDT', '3'),
        token('evm--10', 'USDT', '50', '0'),
        token('evm--1', 'ETH', '1000'),
      ],
      targetToken: target,
      minFiatValue: 5,
    });
    expect(result).toBeUndefined();
  });
});
