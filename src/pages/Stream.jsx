import React from 'react';
import NetInfo from '@react-native-community/netinfo';
import {
  View,
  Alert,
  NativeModules,
  Vibration,
  NativeEventEmitter,
  StyleSheet,
  ScrollView,
  Dimensions,
  ToastAndroid,
  Platform,
  AppState,
} from 'react-native';
import {
  Portal,
  Modal,
  Card,
  List,
  Button,
  IconButton,
  TextInput,
  Text,
} from 'react-native-paper';
import {WebView} from 'react-native-webview';
import Orientation from 'react-native-orientation-locker';
import RNRestart from 'react-native-restart';
import XcloudApi from '../xCloud';
import {useSelector} from 'react-redux';
import {getSettings, saveSettings} from '../store/settingStore';
import {useTranslation} from 'react-i18next';
import {debugFactory} from '../utils/debug';
import WebApi from '../web';
import VirtualGamepad from '../components/VirtualGamepad';
import CustomVirtualGamepad from '../components/CustomVirtualGamepad';
import PerfPanel from '../components/PerfPanel';
import Display from '../components/Display';
import {GAMEPAD_MAPING} from '../common';

const log = debugFactory('StreamScreen');

const CONNECTED = 'connected';
const {createBackgroundRecovery} = require('../utils/backgroundRecovery');
const {createGamepadBridge} = require('../utils/gamepadBridge');
const {createButtonPulse} = require('../utils/buttonPulse');
const {createInputManager} = require('../utils/inputManager');
const {createComboEngine} = require('../utils/comboButtons');
const {createMacroEngine} = require('../utils/macroEngine');

const {GamepadManager} = NativeModules;

const eventEmitter = new NativeEventEmitter(GamepadManager);

const getPressedButtons = combinedValue => {
  const pressedButtons = [];
  for (const [button, value] of Object.entries(GAMEPAD_MAPING)) {
    // eslint-disable-next-line no-bitwise
    if ((combinedValue & value) === value) {
      pressedButtons.push(button);
    }
  }
  return pressedButtons;
};

function StreamScreen({navigation, route}) {
  const {t} = useTranslation();
  const authentication = useSelector(state => state.authentication);
  const streamingTokens = useSelector(state => state.streamingTokens);
  const webToken = useSelector(state => state.webToken);

  const [xHomeApi, setXHomeApi] = React.useState(null);
  const [xCloudApi, setXCloudApi] = React.useState(null);
  const [settings, setSettings] = React.useState({});
  const [isExiting, setIsExiting] = React.useState(false);
  const [showModal, setShowModal] = React.useState(false);
  const [showTipsModal, setShowTipsModal] = React.useState(false);
  const [showWebview, setShowWebview] = React.useState(false);
  const [showDisplayModal, setShowDisplayModal] = React.useState(false);
  const [showMessageModal, setShowMessageModal] = React.useState(false);
  const [showVirtualGamepad, setShowVirtualGamepad] = React.useState(false);
  const [connectState, setConnectState] = React.useState('');
  const [performance, setPerformance] = React.useState({});
  const [showPerformance, setShowPerformance] = React.useState(false);
  const latestPerformance = React.useRef({});

  React.useEffect(() => {
    if (showPerformance && settings.gamepad_kernal === 'Native') {
      setPerformance(latestPerformance.current);
    }
  }, [showPerformance, settings.gamepad_kernal]);
  const [needPoweroff, setNeedPoweroff] = React.useState(false);
  const [modalMaxHeight, setModalMaxHeight] = React.useState(250);
  const [message, setMessage] = React.useState('');
  const [messageSending, setMessageSending] = React.useState(false);

  const controllerEventListener = React.useRef(undefined);
  const timer = React.useRef(undefined);
  const isRightstickMoving = React.useRef(false);
  const inputManager = React.useRef(null);

  if (!inputManager.current) {
    inputManager.current = createInputManager();
  }

  const gpState = inputManager.current.state;
  const comboEngine = React.useRef(null);
  const macroEngine = React.useRef(null);
  const [runningMacros, setRunningMacros] = React.useState([]);
  const macroNetworkAvailable = React.useRef(true);
  const macroTransportAvailable = React.useRef(true);

  const inputAvailable = () =>
    !closingRef.current &&
    AppState.currentState === 'active' &&
    macroNetworkAvailable.current &&
    macroTransportAvailable.current;

  if (!macroEngine.current) {
    macroEngine.current = createMacroEngine({
      manager: inputManager.current,
      onChange: setRunningMacros,
    });
  }

  if (!comboEngine.current) {
    comboEngine.current = createComboEngine({
      manager: inputManager.current,
    });
  }

  React.useEffect(() => {
    const _settings = getSettings();
    setSettings(_settings);

    const normaliseAxis = value => {
      if (_settings.dead_zone) {
        if (Math.abs(value) < _settings.dead_zone) {
          return 0;
        }

        value = value - Math.sign(value) * _settings.dead_zone;
        value /= 1.0 - _settings.dead_zone;

        // Joystick edge compensation
        const THRESHOLD = 0.8;
        const MAX_VALUE = 1;
        const compensation = _settings.edge_compensation / 100 || 0;
        if (Math.abs(value) > THRESHOLD) {
          if (value > 0) {
            value = Math.min(value + compensation, MAX_VALUE);
          } else {
            value = Math.max(value - compensation, -MAX_VALUE);
          }
        }
        return value;
      } else {
        return value;
      }
    };

    // Controller
    if (_settings.gamepad_kernal === 'Native') {
      log.info('Entry native mode');
      controllerEventListener.current = eventEmitter.addListener(
        'onController',
        params => {
          if (!inputAvailable()) return;
          const {
            buttonFlags,
            leftTrigger,
            rightTrigger,
            leftStickX,
            leftStickY,
            rightStickX,
            rightStickY,
          } = params;

          const physical = {};

          if (buttonFlags) {
            for (const name of getPressedButtons(buttonFlags)) {
              physical[name] = 1;
            }
          }

          inputManager.current.setPhysical({
            ...physical,
            LeftTrigger: leftTrigger,
            RightTrigger: rightTrigger,
            LeftThumbXAxis: normaliseAxis(leftStickX),
            LeftThumbYAxis: normaliseAxis(-leftStickY),
            RightThumbXAxis: normaliseAxis(rightStickX),
            RightThumbYAxis: normaliseAxis(-rightStickY),
          });
        },
      );


    }

    if (route.params?.sessionId) {
      log.info('Stream screen receive sessionId:', route.params?.sessionId);
    }
    if (route.params?.streamType) {
      log.info('Stream screen receive streamType:', route.params?.streamType);
    }
    if (streamingTokens.xHomeToken) {
      const _xHomeApi = new XcloudApi(
        streamingTokens.xHomeToken.getDefaultRegion().baseUri,
        streamingTokens.xHomeToken.data.gsToken,
        'home',
        authentication,
      );
      setXHomeApi(_xHomeApi);
    }
    if (streamingTokens.xCloudToken) {
      const _xCloudApi = new XcloudApi(
        streamingTokens.xCloudToken.getDefaultRegion().baseUri,
        streamingTokens.xCloudToken.data.gsToken,
        'cloud',
        authentication,
      );
      setXCloudApi(_xCloudApi);
    }

    setTimeout(() => {
      Orientation.lockToLandscape();

      setTimeout(() => {
        const {height: dHeight} = Dimensions.get('window');
        setModalMaxHeight(dHeight - 50);
        setShowWebview(true);
        setTimeout(() => {
          webviewRef.current && webviewRef.current.requestFocus();
        }, 100);
      }, 800);
    }, 500);

    return () => {
      Orientation.unlockAllOrientations();
      controllerEventListener.current &&
        controllerEventListener.current.remove();
      inputManager.current.setPhysical({});
    };
  }, [
    route.params?.sessionId,
    route.params?.streamType,
    streamingTokens,
    navigation,
    authentication,
  ]);

  const streamApi = route.params?.streamType === 'cloud' ? xCloudApi : xHomeApi;

  // const uri = 'file:///android_asset/stream/index.html';
  const uri = Platform.select({
    android: 'file:///android_asset/stream/index.html',
    ios: 'index.html', // iOS 会自动从 bundle 中查找
    // ios: 'http://172.25.176.27:5173/',
  });

  const webviewRef = React.useRef(null);
  const gamepadBridge = React.useRef(null);

  if (!gamepadBridge.current) {
    gamepadBridge.current = createGamepadBridge();
  }
  const recoveryRef = React.useRef(null);
  const closingRef = React.useRef(false);
  const buttonPulse = React.useRef(null);
  const menuNexusTimer = React.useRef(undefined);

  if (!buttonPulse.current) {
    buttonPulse.current = createButtonPulse({
      write: (name, value) => {
        inputManager.current.setButtons('touch:' + name, {
          [name]: value,
        });
      },
    });
  }

  const interruptInputs = () => {
    clearInputs();
    gamepadBridge.current.reset();
    postData2Webview('gamepad', gpState);
  };

  const clearInputs = () => {
    clearTimeout(menuNexusTimer.current);
    menuNexusTimer.current = undefined;
    buttonPulse.current.reset();
    macroEngine.current.reset();
    comboEngine.current.reset();
    inputManager.current.reset();
    isRightstickMoving.current = false;
  };

  React.useEffect(() => {
    if (isExiting || (
      settings.gamepad_kernal !== 'Native' && !showVirtualGamepad
    )) return;

    timer.current = setInterval(() => {
      if (!closingRef.current) {
        postData2Webview('gamepad', gpState);
      }
    }, 4);

    return () => {
      clearInterval(timer.current);
      timer.current = undefined;
    };
  }, [settings.gamepad_kernal, showVirtualGamepad, isExiting]);

  React.useEffect(() => {
    const subscription = AppState.addEventListener(
      'change',
      state => {
        if (state !== 'active') {
          clearInputs();
        }
      },
    );

    return () => {
      subscription.remove();
      clearInputs();
    };
  }, []);

  React.useEffect(() => {
    if (Platform.OS !== 'ios' || !streamApi || connectState !== CONNECTED || isExiting || closingRef.current) return;

    const recovery = createBackgroundRecovery({
      appState: AppState,
      send: () => streamApi.sendKeepalive(10000),
      subscribeNetwork: listener => NetInfo.addEventListener(state => {
        macroNetworkAvailable.current =
          state.isConnected !== false &&
          state.isInternetReachable !== false;

        if (!macroNetworkAvailable.current) {
          interruptInputs();
        }

        listener(state);
      }),
      inject: script => webviewRef.current?.injectJavaScript(script),
      neutral: () => {
        clearInputs();
        gamepadBridge.current.reset();
        webviewRef.current?.postMessage(JSON.stringify({type: 'gamepad', value: gpState}));
      },
      report: message => log.info('[background]', message),
    });

    recoveryRef.current = recovery;

    return () => {
      recovery.stop();
      if (recoveryRef.current === recovery) recoveryRef.current = null;
    };
  }, [streamApi, connectState, isExiting]);

  const handlePowerOff = async () => {
    const webApi = new WebApi(webToken);
    const powerOffRes = await webApi.powerOff(route.params?.sessionId);
    console.log('powerOff:', powerOffRes);
  };

  const handleSendMessage = async () => {
    const webApi = new WebApi(webToken);
    setMessageSending(true);
    let text = message.trim();
    if (message > 100) {
      text = text.substring(0, 100);
    }
    try {
      await webApi.sendText(route.params?.sessionId, text);
      setMessage('');
      ToastAndroid.show(t('Sended'), ToastAndroid.SHORT);
    } catch (e) {}
    setMessageSending(false);
  };

  const handleExit = () => {
    if (isExiting) {
      return;
    }
    closingRef.current = true;
    clearInputs();
    postData2Webview('gamepad', gpState);
    recoveryRef.current?.stop();
    setIsExiting(true);
    streamApi.stopStream().then(() => {
      if (needPoweroff) {
        handlePowerOff();
      }
      setTimeout(() => {
        setIsExiting(false);
        Orientation.unlockAllOrientations();
        navigation.navigate({
          name: 'Home',
          params: {needRefresh: true},
        });
      }, 500);
    });
  };

  const handleTimeoutExit = () => {
    closingRef.current = true;
    clearInputs();
    postData2Webview('gamepad', gpState);
    recoveryRef.current?.stop();
    streamApi.stopStream().then(() => {
      authentication._tokenStore &&
        authentication._tokenStore.clearTokenUpdateTime();
      setTimeout(() => {
        RNRestart.restart();
      }, 100);
    });
  };

  const handleCloseModal = () => {
    setShowModal(false);
    if (settings.gamepad_kernal === 'Web') {
      webviewRef.current && webviewRef.current.requestFocus();
    }
  };

  const postData2Webview = (type, value) => {
    if (Platform.OS === 'ios' && type === 'gamepad') {
      if (AppState.currentState !== 'active') {
        gamepadBridge.current.reset();
        return;
      }

      gamepadBridge.current.send(webviewRef.current, value);
      return;
    }
    webviewRef.current &&
      webviewRef.current.postMessage(JSON.stringify({type, value}));
  };

  const handleWebviewMessage = event => {
    const data = JSON.parse(event.nativeEvent.data);
    const {type, message} = data;
    console.log('handleWebviewMessage type:', type);
    console.log('handleWebviewMessage message:', message);
    if (type === 'other') {
      Alert.alert(message);
    }
    if (type === 'xcloudReady') {
      gamepadBridge.current.reset();
      const _settings = getSettings();
      log.info('Get localSettings:', _settings);

      streamApi
        .startSession(route.params?.sessionId, _settings.resolution)
        .then(configuration => {
          console.log('*****startSessionEnd:', configuration);
          postData2Webview('startSessionEnd', configuration);
        })
        .catch(e => {
          if (e !== '') {
            let msg = '';
            if (typeof e === 'string') {
              if (e.includes('WaitingForServerToRegister')) {
                msg =
                  '[StartSession] Fail:' + t('WaitingForServerToRegister') + e;
              }
            } else {
              if (e.message?.indexOf('400') > -1) {
                const error = t('noAllow');
                msg = '[StartSession] Fail:' + error;
              } else {
                msg = '[StartSession] Fail:' + e;
              }
            }
            Alert.alert(t('Warning'), msg, [
              {
                text: t('Confirm'),
                style: 'default',
                onPress: () => {
                  if (isExiting) {
                    return;
                  }
                  navigation.navigate('Home');
                },
              },
            ]);
          }
        });
    }
    if (type === 'connectionOfferError') {
      if (closingRef.current || isExiting) return;
      Alert.alert('Stream connection failed', 'WebRTC offer: ' + String(message).slice(0, 240), [
        {text: 'Close stream', onPress: handleExit},
      ], {cancelable: false});
      return;
    }
    if (type === 'xcloudOfferReady') {
      if (closingRef.current || isExiting || !streamApi) return;
      // log.info('receive client offer:', message);
      // sendSdp
      streamApi
        .sendSDPOffer(message)
        .then(sdpResponse => {
          log.info('sdpResponse.exchangeResponse:', sdpResponse);
          if (closingRef.current) return;
          const sdpDetails = JSON.parse(sdpResponse.exchangeResponse);
          postData2Webview('sendSDPOfferEnd', sdpDetails);
        })
        .catch(e => {
          if (closingRef.current) return;
          Alert.alert(t('Warning'), '[sendSDPOffer] fail:' + e, [
            {
              text: t('Confirm'),
              style: 'default',
              onPress: () => {
                handleExit();
              },
            },
          ]);
        });
    }
    if (type === 'sendICEReady') {
      log.info('sendICEReady');
      // SendICE
      streamApi
        .sendICECandidates(message)
        .then(candidates => {
          log.info('Client - ICE Candidates:', JSON.stringify(candidates));
          postData2Webview('sendIceEnd', candidates);
        })
        .catch(e => {
          Alert.alert(t('Warning'), '[sendICECandidates] fail:' + e, [
            {
              text: t('Confirm'),
              style: 'default',
              onPress: () => {
                handleExit();
              },
            },
          ]);
        });
    }
    if (type === 'backgroundRecovery') {
      log.info('[background media]', JSON.stringify(message));
      return;
    }
    if (type === 'sendKeepalive') {
      if (closingRef.current || isExiting || !streamApi) return;
      if (Platform.OS === 'ios' && recoveryRef.current) {
        recoveryRef.current.tick();
        return;
      }
      log.info('sendKeepalive');
      streamApi
        .sendKeepalive()
        .then(result => {
          log.info('StartStream keepalive:', JSON.stringify(result));
        })
        .catch(error => {
          log.error(
            'Failed to send keepalive. Error details:\n',
            JSON.stringify(error),
          );
        });
    }
    if (type === 'mobileTransportState') {
      if (closingRef.current || isExiting) return;

      log.info('[mobile transport]', message);

      if (message === 'disconnected' || message === 'failed') {
        macroTransportAvailable.current = false;
        interruptInputs();
      } else if (message === 'recovered') {
        macroTransportAvailable.current = true;
      }

      if (message === 'recovered') {
        recoveryRef.current?.tick();
        recoveryRef.current?.recover();
      }

      return;
    }

    if (type === 'streamingClosed') {
      if (closingRef.current || isExiting) return;
      closingRef.current = true;
      macroTransportAvailable.current = false;
      interruptInputs();
      Alert.alert(t('Warning'), 'Streaming is closed.', [
        {
          text: t('Confirm'),
          style: 'default',
          onPress: () => {
            handleExit();
          },
        },
      ]);
    }
    if (type === 'deviceVibration') {
      const {rumbleData} = message;
      if (rumbleData.strongMagnitude === 0 || rumbleData.weakMagnitude === 0) {
        Vibration.cancel();
      } else {
        Vibration.vibrate(rumbleData.duration / 10);
      }
    }
    if (type === 'nativeVibration') {
      const {rumbleData} = message;
      let weakMagnitude = rumbleData.weakMagnitude * 65535;
      let strongMagnitude = rumbleData.strongMagnitude * 65535;
      let leftTrigger = rumbleData.leftTrigger * 65535;
      let rightTrigger = rumbleData.rightTrigger * 65535;

      switch (settings.rumble_intensity) {
        case 1:
          weakMagnitude = weakMagnitude * 0.5;
          strongMagnitude = strongMagnitude * 0.4;
          break;
        case 2:
          weakMagnitude = weakMagnitude * 0.8;
          strongMagnitude = strongMagnitude * 0.9;
          break;
        case 4:
          weakMagnitude = weakMagnitude * 1.5;
          strongMagnitude = strongMagnitude * 2;
          break;
        case 5:
          weakMagnitude = weakMagnitude * 2;
          strongMagnitude = strongMagnitude * 2.5;
          break;
      }

      if (weakMagnitude > 65535) {
        weakMagnitude = 65535;
      }
      if (strongMagnitude > 65535) {
        strongMagnitude = 65535;
      }
      if (leftTrigger > 65535) {
        leftTrigger = 65535;
      }
      if (rightTrigger > 65535) {
        rightTrigger = 65535;
      }
      GamepadManager.rumble(
        rumbleData.duration,
        weakMagnitude,
        strongMagnitude,
        leftTrigger,
        rightTrigger,
      );
    }
    if (type === 'performance') {
      const oldPerf = latestPerformance.current;
      const perf = {...message};

      if (oldPerf) {
        if (
          (!perf.br || perf.br === '--') &&
          oldPerf.br &&
          oldPerf.br !== '--'
        ) {
          perf.br = oldPerf.br;
        }
        if (
          (!perf.decode || perf.decode === '--') &&
          oldPerf.decode &&
          oldPerf.decode !== '--'
        ) {
          perf.decode = oldPerf.decode;
        }
      }
      latestPerformance.current = perf;
      if (showPerformance && settings.gamepad_kernal === 'Native') {
        setPerformance(perf);
      }
    }
    if (type === 'connectionstate') {
      setConnectState(message);

      macroTransportAvailable.current = message === CONNECTED;

      if (!macroTransportAvailable.current) {
        interruptInputs();
      }
      if (message === CONNECTED) {
        ToastAndroid.show(t('Connected'), ToastAndroid.SHORT);
        setShowTipsModal(true);
      }
      // Alway show virtual gamepad
      if (message === CONNECTED && settings.show_virtual_gamead) {
        setShowVirtualGamepad(true);
      }

      // Alway show performance
      if (message === CONNECTED && settings.show_performance) {
        setShowPerformance(true);

        if (settings.gamepad_kernal === 'Web') {
          handleToggleWebviewPerformance();
        }
      }
    }
    if (type === 'exit') {
      handleExit();
    }
    if (type === 'timeoutExit') {
      /* Timeout, almost is connectionstate is failed,
         this situation we should refresh all tokens to make new connection.
       */
      handleTimeoutExit();
    }
  };

  const handleToggleWebviewPerformance = () => {
    if (showPerformance) {
      postData2Webview('showPerformance', {});
    } else {
      postData2Webview('hidePerformance', {});
    }
  };

  // Virtual gamepad press
  const handleButtonPressIn = name => {
    if (
      !inputAvailable() ||
      typeof name !== 'string' ||
      name.endsWith('Axis') ||
      !Object.prototype.hasOwnProperty.call(gpState, name)
    ) return;

    buttonPulse.current.press(name);
  };

  const handleButtonPressOut = name => {
    buttonPulse.current.release(name);
  };

  const handleComboPress = control => {
    if (!inputAvailable()) {
      return false;
    }

    return comboEngine.current.press(control);
  };

  const handleComboRelease = name => {
    comboEngine.current.release(name);
  };

  const handleMacroTrigger = control => {
    if (
      closingRef.current ||
      AppState.currentState !== 'active' ||
      connectState !== CONNECTED ||
      !macroNetworkAvailable.current ||
      !macroTransportAvailable.current
    ) return false;

    return macroEngine.current.trigger(control);
  };

  // Virtual gamepad move joystick
  const handleStickMove = (id, data) => {
    if (id !== 'left' && id !== 'right') return;
    if (!data || closingRef.current) return;

    const owner = 'stick:' + id;

    if (data.type === 'stop') {
      inputManager.current.releaseStick(owner, id);

      if (id === 'right') {
        isRightstickMoving.current = false;
      }

      return;
    }

    if (!inputAvailable()) return;

    const axis = value => {
      const n = Number(value);
      return Number.isFinite(n) ? Math.max(-1, Math.min(1, n)) : 0;
    };

    const leveledX = axis(data.dist?.x);
    const leveledY = axis(data.dist?.y);

    inputManager.current.setStick(
      owner,
      id,
      leveledX,
      leveledY,
    );

    if (id === 'right') {
      isRightstickMoving.current =
        Math.abs(leveledX) > 0 ||
        Math.abs(leveledY) > 0;
    }
  };

  const pulseMenuNexus = duration => {
    if (!inputAvailable()) return;

    clearTimeout(menuNexusTimer.current);

    inputManager.current.setButtons(
      'menu:nexus',
      {Nexus: 1},
    );

    postData2Webview('gamepad', gpState);

    const token = setTimeout(() => {
      if (menuNexusTimer.current !== token) return;

      menuNexusTimer.current = undefined;
      inputManager.current.releaseOwner('menu:nexus');
      postData2Webview('gamepad', gpState);
    }, duration);

    menuNexusTimer.current = token;
  };

  const requestVirtualGamepad = () => {
    if (showVirtualGamepad) {
      clearTimeout(menuNexusTimer.current);
      menuNexusTimer.current = undefined;
      buttonPulse.current.reset();
      macroEngine.current.reset();
      comboEngine.current.reset();
      inputManager.current.clearVirtual();
      isRightstickMoving.current = false;
      postData2Webview('gamepad', gpState);
    }

    setShowVirtualGamepad(!showVirtualGamepad);
  };

  const requestExit = () => {
    closingRef.current = true;
    clearInputs();
    postData2Webview('gamepad', gpState);
    recoveryRef.current?.stop();
    setShowPerformance(false);
    setShowVirtualGamepad(false);
    postData2Webview('disconnect', {});
    setShowModal(false);
  };

  const background = {
    borderless: false,
    color: 'rgba(255, 255, 255, 0.2)',
    foreground: true,
  };

  const handleDisplayOptionsChange = React.useCallback(
    options => {
      postData2Webview('refreshVideo', options);
      settings.display_options = options;
      // setSettings(settings);
      saveSettings(settings);
    },
    [settings],
  );

  const renderVirtualGamepad = () => {
    if (!showVirtualGamepad) {
      return null;
    }
    const useCustomVirtualGamepad = settings.custom_virtual_gamepad !== '';
    if (useCustomVirtualGamepad) {
      return (
        <CustomVirtualGamepad
          title={settings.custom_virtual_gamepad}
          onComboPress={handleComboPress}
          onComboRelease={handleComboRelease}
          onMacroTrigger={handleMacroTrigger}
          runningMacros={runningMacros}
          opacity={settings.virtual_gamepad_opacity}
          onPressIn={handleButtonPressIn}
          onPressOut={handleButtonPressOut}
          onStickMove={handleStickMove}
        />
      );
    } else {
      return (
        <VirtualGamepad
          opacity={settings.virtual_gamepad_opacity}
          onPressIn={handleButtonPressIn}
          onPressOut={handleButtonPressOut}
          onStickMove={handleStickMove}
        />
      );
    }
  };

  return (
    <>
      {showPerformance && settings.gamepad_kernal === 'Native' && (
        <PerfPanel performance={performance} />
      )}

      {renderVirtualGamepad()}

      <Portal>
        <Modal
          visible={showDisplayModal}
          onDismiss={() => {
            setShowDisplayModal(false);
          }}
          contentContainerStyle={styles.modal}>
          <Card>
            <Card.Content>
              <Display
                options={settings.display_options}
                onChange={handleDisplayOptionsChange}
              />
            </Card.Content>
          </Card>
        </Modal>
      </Portal>

      <Portal>
        <Modal
          visible={showTipsModal}
          onDismiss={() => setShowTipsModal(false)}
          contentContainerStyle={styles.modal}>
          <Card>
            <Card.Content>
              <Text style={{textAlign: 'center'}}>{t('stream_warn_text')}</Text>
              <Button
                style={{marginTop: 10}}
                onPress={() => setShowTipsModal(false)}>
                {t('Confirm')}
              </Button>
            </Card.Content>
          </Card>
        </Modal>
      </Portal>

      <Portal>
        <Modal
          visible={showMessageModal}
          onDismiss={() => {
            setShowMessageModal(false);
          }}
          contentContainerStyle={styles.modal}>
          <Card>
            <Card.Content>
              <TextInput
                label={t('Text')}
                value={message}
                onChangeText={text => setMessage(text)}
              />
              <Button
                mode="contained"
                loading={messageSending}
                style={{marginTop: 10}}
                onPress={handleSendMessage}>
                {t('Send')}
              </Button>
            </Card.Content>
          </Card>
        </Modal>
      </Portal>

      <Portal>
        <Modal
          visible={showModal}
          onDismiss={() => handleCloseModal()}
          contentContainerStyle={styles.modal}>
          <Card>
            <Card.Content>
              <ScrollView style={{maxHeight: modalMaxHeight}}>
                <List.Section>
                  {connectState === CONNECTED && (
                    <List.Item
                      title={t('Toggle Performance')}
                      background={background}
                      onPress={() => {
                        if (settings.gamepad_kernal === 'Web') {
                          setShowPerformance(!showPerformance);
                          setTimeout(() => {
                            handleToggleWebviewPerformance();
                            webviewRef.current &&
                              webviewRef.current.requestFocus();
                          }, 10);
                        } else {
                          setShowPerformance(!showPerformance);
                        }
                        handleCloseModal();
                      }}
                    />
                  )}

                  {connectState === CONNECTED &&
                    settings.gamepad_kernal === 'Native' && (
                      <List.Item
                        title={t('Toggle Virtual Gamepad')}
                        background={background}
                        onPress={() => {
                          requestVirtualGamepad();
                          handleCloseModal();
                        }}
                      />
                    )}

                  {connectState === CONNECTED && (
                    <List.Item
                      title={t('Press Nexus')}
                      background={background}
                      onPress={() => {
                        pulseMenuNexus(120);
                        handleCloseModal();
                      }}
                    />
                  )}
                  {connectState === CONNECTED &&
                    route.params?.streamType !== 'cloud' && (
                      <List.Item
                        title={t('Long press Nexus')}
                        background={background}
                        onPress={() => {
                          pulseMenuNexus(1000);
                          handleCloseModal();
                        }}
                      />
                    )}

                  {connectState === CONNECTED &&
                    route.params?.streamType !== 'cloud' && (
                      <List.Item
                        title={t('Send text')}
                        background={background}
                        onPress={() => {
                          setShowMessageModal(true);
                          handleCloseModal();
                        }}
                      />
                    )}

                  {connectState === CONNECTED &&
                    settings.power_on &&
                    route.params?.streamType !== 'cloud' && (
                      <List.Item
                        title={t('Disconnect and power off')}
                        background={background}
                        onPress={() => {
                          setNeedPoweroff(true);
                          requestExit();
                        }}
                      />
                    )}

                  <List.Item
                    title={t('Disconnect')}
                    background={background}
                    onPress={requestExit}
                  />
                  <List.Item
                    title={t('Cancel')}
                    background={background}
                    onPress={() => handleCloseModal()}
                  />
                </List.Section>
              </ScrollView>
            </Card.Content>
          </Card>
        </Modal>
      </Portal>

      <View style={styles.quickMenu}>
        <IconButton
          icon="menu"
          size={28}
          onPress={() => {
            setShowModal(true);
          }}
        />
      </View>

      <View style={{flex: 1}}>
        {showWebview && (
          <WebView
            ref={instance => {
              webviewRef.current = instance;
            }}
            source={{uri}}
            originWhitelist={['*']}
            javaScriptEnabled={true}
            cacheEnabled={false}
            setSupportMultipleWindows={false}
            mediaPlaybackRequiresUserAction={false}
            allowsFullscreenVideo={true}
            allowsInlineMediaPlayback={true}
            androidLayerType={'hardware'}
            injectedJavaScriptObject={{
              settings,
              streamType: route.params?.streamType,
            }}
            onMessage={event => {
              handleWebviewMessage(event);
            }}
            onError={syntheticEvent => {
              const {nativeEvent} = syntheticEvent;
              console.warn('WebView error: ', nativeEvent);
            }}
          />
        )}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    width: 300,
    padding: 5,
  },
  modal: {
    // backgroundColor: 'rgba(0, 0, 0, 0.5)',
    marginLeft: '32%',
    marginRight: '32%',
  },
  backdrop: {
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  title: {
    paddingBottom: 10,
  },
  content: {
    paddingTop: 10,
  },
  quickMenu: {
    position: 'absolute',
    right: 5,
    bottom: 5,
    zIndex: 10,
  },
});

export default StreamScreen;
