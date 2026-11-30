import type { ISwapToken } from '@onekeyhq/shared/types/swap/types';

import {
  getStockFundingSourceTokenKey,
  pickStockFundingSourceToken,
} from './ServiceSwap.utils';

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
    contractAddress: `0x${networkId.length}${symbol}`.toLowerCase(),
    decimals: 6,
  } as ISwapToken;
}

function stableKeys(tokens: ISwapToken[]) {
  return new Set(tokens.map((item) => getStockFundingSourceTokenKey(item)));
}

const usdcTarget = { networkId: 'evm--56', symbol: 'USDC' };

describe('pickStockFundingSourceToken', () => {
  const ethDai = token('evm--1', 'DAI', '800');
  const ethUsdt = token('evm--1', 'USDT', '500');
  const arbUsdcE = token('evm--42161', 'USDC.e', '50');

  it('prefers the target family over larger holdings', () => {
    const tokens = [ethDai, ethUsdt, arbUsdcE];
    const result = pickStockFundingSourceToken({
      tokens,
      targetToken: usdcTarget,
      minFiatValue: 5,
      stableTokenKeys: stableKeys(tokens),
    });
    expect(result).toBe(arbUsdcE);
  });

  it('falls back to the other USDT/USDC family, then other stable coins', () => {
    const withUsdt = [ethDai, ethUsdt];
    expect(
      pickStockFundingSourceToken({
        tokens: withUsdt,
        targetToken: usdcTarget,
        minFiatValue: 5,
        stableTokenKeys: stableKeys(withUsdt),
      }),
    ).toBe(ethUsdt);

    expect(
      pickStockFundingSourceToken({
        tokens: [ethDai],
        targetToken: usdcTarget,
        minFiatValue: 5,
        stableTokenKeys: stableKeys([ethDai]),
      }),
    ).toBe(ethDai);
  });

  it('picks the largest holding within a tier', () => {
    const smaller = token('evm--1', 'USDC', '120');
    const larger = token('sol--101', 'USDC', '300');
    const tokens = [smaller, larger];
    expect(
      pickStockFundingSourceToken({
        tokens,
        targetToken: usdcTarget,
        minFiatValue: 5,
        stableTokenKeys: stableKeys(tokens),
      }),
    ).toBe(larger);
  });

  it('only accepts tokens on the backend stable list', () => {
    const fakeUsdt = token('evm--1', 'USDT', '999');
    expect(
      pickStockFundingSourceToken({
        tokens: [fakeUsdt, ethDai],
        targetToken: usdcTarget,
        minFiatValue: 5,
        stableTokenKeys: stableKeys([ethDai]),
      }),
    ).toBe(ethDai);
  });

  it('falls back to USDT/USDC symbols when the backend check failed', () => {
    expect(
      pickStockFundingSourceToken({
        tokens: [ethDai, ethUsdt, arbUsdcE],
        targetToken: usdcTarget,
        minFiatValue: 5,
      }),
    ).toBe(arbUsdcE);
    expect(
      pickStockFundingSourceToken({
        tokens: [ethDai],
        targetToken: usdcTarget,
        minFiatValue: 5,
      }),
    ).toBeUndefined();
  });

  it('ignores the target network, dust, and zero balances', () => {
    const tokens = [
      token('evm--56', 'USDC', '900'),
      token('evm--1', 'USDC', '3'),
      token('evm--10', 'USDC', '50', '0'),
    ];
    expect(
      pickStockFundingSourceToken({
        tokens,
        targetToken: usdcTarget,
        minFiatValue: 5,
        stableTokenKeys: stableKeys(tokens),
      }),
    ).toBeUndefined();
  });
});
