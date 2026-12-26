import React, {useState, useRef, useEffect} from 'react';
import {AppState, View} from 'react-native';
import {
  IReactNativeJoystickProps,
  IReactNativeJoystickEvent,
} from './types';

const {radialMovement} = require('../../utils/joystickMovement');
const {getTouchPoints, createStickTouch} = require('../../utils/stickTouch');

const neutral = (
  type: 'start' | 'stop',
): IReactNativeJoystickEvent => ({
  type,
  force: 0,
  dist: {x: 0, y: 0},
  position: {x: 0, y: 0},
  angle: {radian: 0, degree: 0},
});

export const ReactNativeJoystick = ({
  onStart,
  onMove,
  onStop,
  color = '#000000',
  radius = 150,
  sensitivity = 1,
  deadzone = 0,
  style,
  ...props
}: IReactNativeJoystickProps) => {
  const center = radius / 2;
  const [offset, setOffset] = useState({x: 0, y: 0});

  const config = useRef({
    onStart,
    onMove,
    onStop,
    radius,
    sensitivity,
    deadzone,
  });

  config.current = {
    onStart,
    onMove,
    onStop,
    radius,
    sensitivity,
    deadzone,
  };

  const touch = useRef<any>(null);

  if (!touch.current) {
    touch.current = createStickTouch({
      onStart: () => {
        setOffset({x: 0, y: 0});
        config.current.onStart?.(neutral('start'));
      },

      onMove: (dx: number, dy: number) => {
        const options = config.current;

        const movement = radialMovement(
          dx,
          dy,
          options.radius,
          {
            sensitivity: options.sensitivity,
            deadzone: options.deadzone,
          },
        );

        setOffset({
          x: movement.x,
          y: movement.y,
        });

        const radian = (
          Math.atan2(movement.y, movement.x) +
          2 * Math.PI
        ) % (2 * Math.PI);

        options.onMove?.({
          type: 'move',
          dist: {
            x: movement.x,
            y: movement.y,
          },
          position: {
            x: options.radius / 2 +
              movement.x * options.radius,
            y: options.radius / 2 +
              movement.y * options.radius,
          },
          force: movement.force,
          angle: {
            radian,
            degree: radian * 180 / Math.PI,
          },
        });
      },

      onStop: (render: boolean) => {
        if (render) {
          setOffset({x: 0, y: 0});
        }

        config.current.onStop?.(neutral('stop'));
      },
    });
  }

  useEffect(() => {
    const subscription = AppState.addEventListener(
      'change',
      state => {
        if (state !== 'active') {
          touch.current.cancel();
        }
      },
    );

    return () => {
      subscription.remove();
      touch.current.cancel(false);
    };
  }, []);

  return (
    <View
      {...props}
      collapsable={false}
      style={[
        {
          width: radius * 2,
          height: radius * 2,
          borderRadius: radius,
          backgroundColor: `${color}55`,
        },
        style,
      ]}
      onTouchStart={event => {
        if (AppState.currentState === 'active') {
          touch.current.start(
            getTouchPoints(event.nativeEvent),
          );
        }
      }}
      onTouchMove={event => {
        if (AppState.currentState === 'active') {
          touch.current.move(
            getTouchPoints(event.nativeEvent),
          );
        }
      }}
      onTouchEnd={event => {
        touch.current.end(
          getTouchPoints(event.nativeEvent),
        );
      }}
      onTouchCancel={() => touch.current.cancel()}>
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          width: radius,
          height: radius,
          borderRadius: center,
          backgroundColor: `${color}bb`,
          transform: [
            {translateX: center + offset.x * radius},
            {translateY: center + offset.y * radius},
          ],
        }}
      />
    </View>
  );
};
