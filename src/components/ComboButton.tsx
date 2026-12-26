import React from 'react';
import {View, Text} from 'react-native';
import TouchControl from './TouchControl';

const {getControlSize} = require('../utils/controllerLayout');

type Props = {
  control: any;
  style?: any;
  onPressIn?: () => void;
  onPressOut?: () => void;
};

export const ComboButtonFace = ({
  control,
}: {
  control: any;
}) => {
  const size = getControlSize(control).width;
  const scale = size / 40;

  const color =
    typeof control.color === 'string' &&
    /^#[0-9a-fA-F]{6}$/.test(control.color)
      ? control.color
      : '#2563EB';

  const label = typeof control.label === 'string'
    ? control.label.trim().slice(0, 20) || 'Combo'
    : 'Combo';

  return (
    <View
      pointerEvents="none"
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: color,
        borderColor: '#FFFFFF',
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
        padding: 2,
      }}>
      <Text
        numberOfLines={2}
        style={{
          color: '#FFFFFF',
          fontWeight: '700',
          fontSize: Math.max(9, 10 * scale),
          textAlign: 'center',
        }}>
        {label}
      </Text>
    </View>
  );
};

const ComboButton: React.FC<Props> = ({
  control,
  style,
  onPressIn,
  onPressOut,
}) => (
  <TouchControl
    style={style}
    accessibilityLabel={control.label || 'Combination button'}
    onPressIn={onPressIn}
    onPressOut={onPressOut}>
    <ComboButtonFace control={control} />
  </TouchControl>
);

export default ComboButton;
