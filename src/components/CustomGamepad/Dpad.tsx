import React from 'react';
import {View, StyleSheet} from 'react-native';
import TouchControl from '../TouchControl';

type Props = {
  style: any;
  scale?: number;
  onPressIn: any;
  onPressOut: any;
};

const directions = [
  {name: 'DPadUp', x: 35, y: 0, w: 30, h: 35},
  {name: 'DPadDown', x: 35, y: 65, w: 30, h: 35},
  {name: 'DPadLeft', x: 0, y: 35, w: 35, h: 30},
  {name: 'DPadRight', x: 65, y: 35, w: 35, h: 30},
];

const Dpad: React.FC<Props> = ({
  style = {},
  scale = 1,
  onPressIn,
  onPressOut,
}) => {
  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.dpad,
        {width: 100 * scale, height: 100 * scale},
        style,
      ]}>
      {directions.map(direction => (
        <TouchControl
          key={direction.name}
          accessibilityLabel={direction.name}
          style={[
            styles.button,
            {
              left: direction.x * scale,
              top: direction.y * scale,
              width: direction.w * scale,
              height: direction.h * scale,
            },
          ]}
          onPressIn={() => onPressIn?.(direction.name)}
          onPressOut={() => onPressOut?.(direction.name)}
        />
      ))}
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: 35 * scale,
          top: 35 * scale,
          width: 30 * scale,
          height: 30 * scale,
          backgroundColor: 'rgba(255,255,255,0.15)',
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  dpad: {
    position: 'absolute',
  },
  button: {
    position: 'absolute',
    borderWidth: 2,
    borderColor: '#fff',
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
});

export default Dpad;
