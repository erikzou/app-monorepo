import { useEffect, useRef } from 'react';

import backgroundApiProxy from '@onekeyhq/kit/src/background/instance/backgroundApiProxy';
import {
  useSwapActions,
  useSwapSelectFromTokenAtom,
  useSwapSelectToTokenAtom,
} from '@onekeyhq/kit/src/states/jotai/contexts/swap';
import { ESwapDirectionType } from '@onekeyhq/shared/types/swap/types';

import { useSwapAddressInfo } from './useSwapAccount';

// Smaller holdings rarely cover cross-chain fees, so they are not prefilled.
const FUNDING_SOURCE_MIN_FIAT_VALUE = 5;

// Fills an empty From with the user's largest same-asset holding on another
// network once the modal is open, so opening Swap never waits on the lookup.
export function useSwapFundingSourcePrefill({
  enabled,
  initLoading,
}: {
  enabled: boolean;
  initLoading: boolean;
}) {
  const [fromToken] = useSwapSelectFromTokenAtom();
  const [toToken] = useSwapSelectToTokenAtom();
  const { selectFromToken } = useSwapActions().current;
  const { accountInfo } = useSwapAddressInfo(ESwapDirectionType.FROM);
  const indexedAccountId = accountInfo?.indexedAccount?.id;
  const otherWalletTypeAccountId = indexedAccountId
    ? undefined
    : (accountInfo?.account?.id ?? accountInfo?.dbAccount?.id);

  const startedRef = useRef(false);
  const fromTokenRef = useRef(fromToken);
  fromTokenRef.current = fromToken;
  const mountedRef = useRef(true);
  useEffect(
    () => () => {
      mountedRef.current = false;
    },
    [],
  );

  useEffect(() => {
    if (
      !enabled ||
      startedRef.current ||
      initLoading ||
      !toToken ||
      fromToken ||
      (!indexedAccountId && !otherWalletTypeAccountId)
    ) {
      return;
    }
    startedRef.current = true;
    void backgroundApiProxy.serviceSwap
      .findStockFundingSourceToken({
        indexedAccountId,
        otherWalletTypeAccountId,
        targetToken: toToken,
        minFiatValue: FUNDING_SOURCE_MIN_FIAT_VALUE,
      })
      .then((token) => {
        // Keep any token the user picked while the lookup was running.
        if (!token || !mountedRef.current || fromTokenRef.current) {
          return;
        }
        void selectFromToken(token);
      })
      .catch(() => undefined);
  }, [
    enabled,
    fromToken,
    indexedAccountId,
    initLoading,
    otherWalletTypeAccountId,
    selectFromToken,
    toToken,
  ]);
}
