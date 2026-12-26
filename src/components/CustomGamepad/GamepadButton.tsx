import React from 'react';
import {SvgXml} from 'react-native-svg';
import icons from '../../common/virtualgp';
import TouchControl from '../TouchControl';

type Props = {
  name: string;
  width?: number;
  height?: number;
  scale?: number;
  style: any;
  onPressIn: (name: string) => void;
  onPressOut: (name: string) => void;
};

const GamepadButton: React.FC<Props> = ({
  name,
  width = 40,
  height = 40,
  scale = 1,
  style,
  onPressIn,
  onPressOut,
}) => (
  <TouchControl
    style={style}
    accessibilityLabel={name}
    onPressIn={() => onPressIn?.(name)}
    onPressOut={() => onPressOut?.(name)}>
    <SvgXml
      xml={icons[name]}
      width={width * scale}
      height={height * scale}
    />
  </TouchControl>
);

export default GamepadButton;
