import { useIntl } from 'react-intl';

import { SizableText, YStack } from '@onekeyhq/components';
import { useMarketTradeActions } from '@onekeyhq/kit/src/views/Market/components/tradeHook';
import { ETranslations } from '@onekeyhq/shared/src/locale';

interface ISwitchToTradePromptProps {
  onTradePress: () => void;
  // Replaces the default empty-Swap navigation, e.g. to preset the target token.
  onSwitchToTrade?: () => void;
  // Overrides the default "switch to Trade" copy.
  text?: ISwitchToTradePromptText;
}

export interface ISwitchToTradePromptText {
  description: string;
  action: string;
}

export function SwitchToTradePrompt(props: ISwitchToTradePromptProps) {
  const { onTradePress, onSwitchToTrade, text } = props;
  const intl = useIntl();
  const { onSwap } = useMarketTradeActions(null);

  const handleTradePress = () => {
    onTradePress?.();
    if (onSwitchToTrade) {
      onSwitchToTrade();
      return;
    }
    void onSwap();
  };

  return (
    <YStack
      onPress={handleTradePress}
      borderBottomLeftRadius="$3"
      borderBottomRightRadius="$3"
      backgroundColor="$bgSubdued"
      px="$5"
      py="$2"
      alignItems="center"
      justifyContent="center"
    >
      <SizableText size="$bodyMd" color="$textSubdued" textAlign="center">
        {text
          ? `${text.description} `
          : intl.formatMessage({ id: ETranslations.dexmarket_switch_to_trade })}
        <SizableText fontWeight="bold" cursor="pointer">
          {text
            ? text.action
            : intl.formatMessage({ id: ETranslations.global_trade })}
        </SizableText>
      </SizableText>
    </YStack>
  );
}
