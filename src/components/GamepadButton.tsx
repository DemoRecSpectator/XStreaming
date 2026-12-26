import React from 'react';
import {SvgXml} from 'react-native-svg';
import icons from '../common/virtualgp';
import TouchControl from './TouchControl';

type Props = {
  name: string;
  style: any;
  onPressIn: (name: string) => void;
  onPressOut: (name: string) => void;
};

const GamepadButton: React.FC<Props> = ({
  name,
  onPressIn,
  onPressOut,
  style,
}) => (
  <TouchControl
    style={style}
    accessibilityLabel={name}
    onPressIn={() => onPressIn?.(name)}
    onPressOut={() => onPressOut?.(name)}>
    <SvgXml xml={icons[name]} width="40" height="40" />
  </TouchControl>
);

export default GamepadButton;
