import React, {useEffect, useRef} from 'react';
import {AppState, View} from 'react-native';

const {
  getTouchIds,
  createTouchHold,
} = require('../utils/touchHold');

type Props = {
  style?: any;
  children?: React.ReactNode;
  accessibilityLabel?: string;
  onPressIn?: () => void;
  onPressOut?: () => void;
};

const TouchControl: React.FC<Props> = ({
  style,
  children,
  accessibilityLabel,
  onPressIn,
  onPressOut,
}) => {
  const callbacks = useRef({onPressIn, onPressOut});
  callbacks.current = {onPressIn, onPressOut};

  const hold = useRef<any>(null);

  if (!hold.current) {
    hold.current = createTouchHold(
      () => callbacks.current.onPressIn?.(),
      () => callbacks.current.onPressOut?.(),
    );
  }

  useEffect(() => {
    const subscription = AppState.addEventListener(
      'change',
      state => {
        if (state !== 'active') {
          hold.current.cancel();
        }
      },
    );

    return () => {
      subscription.remove();
      hold.current.cancel();
    };
  }, []);

  return (
    <View
      collapsable={false}
      style={style}
      accessibilityLabel={accessibilityLabel}
      onTouchStart={event => {
        if (AppState.currentState === 'active') {
          hold.current.start(getTouchIds(event.nativeEvent));
        }
      }}
      onTouchEnd={event => {
        hold.current.end(getTouchIds(event.nativeEvent));
      }}
      onTouchCancel={() => hold.current.cancel()}>
      {children != null && (
        <View pointerEvents="none">
          {children}
        </View>
      )}
    </View>
  );
};

export default TouchControl;
