import React from 'react';
import {View} from 'react-native';

import TouchControl from './TouchControl';
import {ComboButtonFace} from './ComboButton';

type Props = {
  control: any;
  running?: boolean;
  style?: any;
  onPressIn?: () => void;
};

export const MacroButtonFace = ({
  control,
  running = false,
}: {
  control: any;
  running?: boolean;
}) => (
  <View pointerEvents="none">
    <ComboButtonFace
      control={{
        ...control,
        label: control.label || 'Macro',
        color: running
          ? '#16A34A'
          : control.color || '#7C3AED',
      }}
    />

    {running && (
      <View
        style={{
          position: 'absolute',
          top: 1,
          right: 1,
          width: 10,
          height: 10,
          borderRadius: 5,
          backgroundColor: '#86EFAC',
          borderWidth: 1,
          borderColor: '#FFFFFF',
        }}
      />
    )}
  </View>
);

const MacroButton: React.FC<Props> = ({
  control,
  running = false,
  style,
  onPressIn,
}) => (
  <TouchControl
    style={style}
    accessibilityLabel={
      (running ? 'Cancel ' : 'Run ') +
      (control.label || 'macro')
    }
    onPressIn={onPressIn}>
    <MacroButtonFace
      control={control}
      running={running}
    />
  </TouchControl>
);

export default MacroButton;
