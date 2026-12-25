import React, {useState, useRef, useEffect} from 'react';
import {AppState, View} from 'react-native';
import {Gesture, GestureDetector} from 'react-native-gesture-handler';
import {IReactNativeJoystickProps, IReactNativeJoystickEvent} from './types';
const {radialMovement} = require('../../utils/joystickMovement');

const neutral = (type: 'start' | 'stop'): IReactNativeJoystickEvent => ({
  type, force: 0, dist: {x: 0, y: 0}, position: {x: 0, y: 0},
  angle: {radian: 0, degree: 0},
});

export const ReactNativeJoystick = ({
  onStart, onMove, onStop, color = '#000000', radius = 150, sensitivity = 1, deadzone = 0, style, ...props
}: IReactNativeJoystickProps) => {
  const center = radius / 2;
  const [offset, setOffset] = useState({x: 0, y: 0});
  const active = useRef(false);
  const callbacks = useRef({onStart, onMove, onStop});
  callbacks.current = {onStart, onMove, onStop};
  const stop = (render = true) => {
    if (!active.current) return;
    active.current = false;
    if (render) setOffset({x: 0, y: 0});
    callbacks.current.onStop?.(neutral('stop'));
  };
  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      if (state !== 'active') stop();
    });
    return () => { subscription.remove(); stop(false); };
  }, []);
  const panGesture = Gesture.Pan().runOnJS(true).minDistance(0).maxPointers(1)
    .onStart(() => {
      if (AppState.currentState !== 'active') return;
      active.current = true;
      setOffset({x: 0, y: 0});
      callbacks.current.onStart?.(neutral('start'));
    })
    .onUpdate(event => {
      if (!active.current) return;
      const movement = radialMovement(event.translationX, event.translationY, radius, {sensitivity, deadzone});
      const position = {x: center + movement.x * radius, y: center + movement.y * radius};
      setOffset({x: movement.x, y: movement.y});
      const radian = (Math.atan2(movement.y, movement.x) + 2 * Math.PI) % (2 * Math.PI);
      callbacks.current.onMove?.({type: 'move', dist: {x: movement.x, y: movement.y},
        position, force: movement.force, angle: {radian, degree: radian * 180 / Math.PI}});
    })
    .onFinalize(() => stop());
  return (
    <GestureDetector gesture={panGesture}>
      <View {...props} style={[{width: radius * 2, height: radius * 2,
        borderRadius: radius, backgroundColor: `${color}55`}, style]}>
        <View pointerEvents="none" style={{position: 'absolute', width: radius,
          height: radius, borderRadius: center, backgroundColor: `${color}bb`,
          transform: [{translateX: center + offset.x * radius},
            {translateY: center + offset.y * radius}]}} />
      </View>
    </GestureDetector>
  );
};
