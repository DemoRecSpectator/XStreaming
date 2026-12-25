import React from 'react';
import Orientation from 'react-native-orientation-locker';
import {
  SafeAreaView,
  StyleSheet,
  NativeModules,
  Dimensions,
  ScrollView,
  View,
} from 'react-native';
import {
  Portal,
  Modal,
  Card,
  List,
  RadioButton,
  Button,
  Text,
  Divider,
} from 'react-native-paper';
import {useTranslation} from 'react-i18next';
import Draggable from 'react-native-draggable';
import Slider from '@react-native-community/slider';
import GamepadButton from '../components/CustomGamepad/Button';
import {getSettings, saveSettings, deleteSetting} from '../store/gamepadStore';
import {
  getSettings as getUserSettings,
  saveSettings as saveUserSettings,
} from '../store/settingStore';

const {
  getControlOpacity,
  getStickScale,
  getStickRadius,
  constrainControl,
} = require('../utils/controllerLayout');

const {
  createHistory,
  commitHistory,
  undoHistory,
  redoHistory,
} = require('../utils/controllerHistory');

const {FullScreenManager} = NativeModules;

function CustomGamepadScreen({navigation, route}) {
  const {t} = useTranslation();
  const allowExit = React.useRef(false);

  const exitEditor = () => {
    allowExit.current = true;
    navigation.goBack();
  };
  const [settings, setSettings] = React.useState({});
  const [title, setTitle] = React.useState('');
  const [defaultButtons, setDefaultButtons] = React.useState([]);
  const [history, setHistory] = React.useState(
    () => createHistory()
  );
  const buttons = history.present;

  const setButtons = update => {
    setHistory(previous => commitHistory(previous, update));
  };

  const initializeButtons = initial => {
    setHistory(createHistory(initial));
  };
  const [snapEnabled, setSnapEnabled] = React.useState(false);
  const [canvasSize, setCanvasSize] = React.useState(null);

  const getBounds = () =>
    canvasSize || Dimensions.get('window');
  const [showActionModal, setActionShowModal] = React.useState(false);
  const [showWarnModal, setShowWarnShowModal] = React.useState(false);
  const [showModal, setShowModal] = React.useState(false);
  const [reloader, setReloader] = React.useState(Date.now());

  const handleUndo = () => {
    setHistory(undoHistory);
    setReloader(previous => previous + 1);
  };

  const handleRedo = () => {
    setHistory(redoHistory);
    setReloader(previous => previous + 1);
  };

  const [currentButton, setCurrentButton] = React.useState('');
  const [currentScale, setCurrentScale] = React.useState(1);
  const [currentOpacity, setCurrentOpacity] = React.useState(1);
  const editingStick =
    currentButton === 'LeftStick' ||
    currentButton === 'RightStick';

  const handleChangeOpacity = opacity => {
    setCurrentOpacity(opacity);
    setButtons(previous => previous.map(b =>
      b.name === currentButton ? {...b, opacity} : b
    ));
  };
  const [currentShow, setCurrentShow] = React.useState(true);

  React.useEffect(() => {
    const _settings = getSettings();
    let _title = '';
    setSettings(_settings);

    if (route.params?.name) {
      _title = route.params?.name;
      setTitle(route.params?.name);
    }

    // console.log('_settings:', _settings);
    FullScreenManager.immersiveModeOn();
    Orientation.lockToLandscape();
    const initTimer = setTimeout(() => {
      const {width, height} = Dimensions.get('window');

      const nexusLeft = width * 0.5 - 20;
      const viewLeft = width * 0.5 - 100;
      const menuLeft = width * 0.5 + 60;

      const _buttons = [
        {
          name: 'LeftTrigger',
          x: 20,
          y: 40,
          scale: 1,
          show: true,
        },
        {
          name: 'RightTrigger',
          x: width - 20,
          y: 40,
          scale: 1,
          show: true,
        },
        {
          name: 'LeftShoulder',
          x: 20,
          y: 100,
          scale: 1,
          show: true,
        },
        {
          name: 'RightShoulder',
          x: width - 20,
          y: 100,
          scale: 1,
          show: true,
        },
        {
          name: 'A',
          x: width - 70,
          y: height - 50,
          scale: 1,
          show: true,
        },
        {
          name: 'B',
          x: width - 30,
          y: height - 90,
          scale: 1,
          show: true,
        },
        {
          name: 'X',
          x: width - 110,
          y: height - 90,
          scale: 1,
          show: true,
        },
        {
          name: 'Y',
          x: width - 70,
          y: height - 130,
          scale: 1,
          show: true,
        },
        {
          name: 'LeftThumb',
          x: 130,
          y: height - 50,
          scale: 1,
          show: true,
        },
        {
          name: 'RightThumb',
          x: width - 210,
          y: height - 30,
          scale: 1,
          show: true,
        },
        {
          name: 'View',
          x: viewLeft,
          y: height - 30,
          scale: 1,
          show: true,
        },
        {
          name: 'Nexus',
          x: nexusLeft,
          y: height - 30,
          scale: 1,
          show: true,
        },
        {
          name: 'Menu',
          x: menuLeft,
          y: height - 30,
          scale: 1,
          show: true,
        },
        {
          name: 'Dpad',
          x: 20,
          y: height - 170,
          width: 100,
          height: 100,
          scale: 1,
          show: true,
        },
        {
          name: 'LeftStick',
          x: 175,
          y: height - 185,
          show: true,
        },
        {
          name: 'RightStick',
          x: width - 255,
          y: height - 155,
          show: true,
        },
      ];
      if (_settings[_title]) {
        const exitButtons = _settings[_title];
        initializeButtons(exitButtons.map(b => constrainControl(b, {width, height})));
      } else {
        initializeButtons(_buttons.map(b => constrainControl(b, {width, height})));
      }
      setDefaultButtons(_buttons.map(b => constrainControl(b, {width, height})));

      setShowWarnShowModal(true);
    }, 500);

    const unsubscribe = navigation.addListener('beforeRemove', e => {
      if (allowExit.current) {
        return;
      }
      e.preventDefault();
      setActionShowModal(true);
    });

    return () => {
      clearTimeout(initTimer);
      unsubscribe();
      Orientation.unlockAllOrientations();
      FullScreenManager.immersiveModeOff();
    };
  }, [navigation, route.params?.name]);

  // Button drag
  const handleDrag = (name, x, y) => {
    setButtons(previous => previous.map(b =>
      b.name === name
        ? constrainControl({...b, x, y}, getBounds(), snapEnabled)
        : b
    ));
  };

  // Button size change
  const handleChangeSize = scale => {
    setButtons(previous => previous.map(b =>
      b.name === currentButton ? constrainControl({...b, scale}, getBounds()) : b
    ));
  };

  // Button show change
  const handleChangeShow = value => {
    console.log('handleChangeShow:', value);
    setCurrentShow(value);
    setButtons(previous => previous.map(b =>
      b.name === currentButton ? {...b, show: value} : b
    ));
  };

  const background = {
    borderless: false,
    color: 'rgba(255, 255, 255, 0.2)',
    foreground: true,
  };

  const handleSave = () => {
    // console.log('buttons:', buttons);
    saveSettings(title, buttons.map(b => constrainControl(b, getBounds())));
    exitEditor();
  };

  const handleReset = () => {
    setButtons(defaultButtons.map(b => ({...b})));
    setReloader(Date.now());
    setActionShowModal(false);
  };

  const handleDelete = () => {
    const userSettings = getUserSettings();
    if (userSettings.custom_virtual_gamepad === title) {
      userSettings.custom_virtual_gamepad = '';
      saveUserSettings(userSettings);
    }
    deleteSetting(title);
    exitEditor();
  };

  const renderWarningModal = () => {
    return (
      <Portal>
        <Modal
          visible={showWarnModal}
          onDismiss={() => setShowWarnShowModal(false)}
          contentContainerStyle={styles.modal}>
          <Card>
            <Card.Content>
              <Text>
                TIPS1:{' '}
                {t(
                  'The position of custom virtual buttons may have discrepancies with actual rendering. Please refer to the actual effect for accuracy',
                )}
              </Text>
              <Text>
                TIPS2: {t('Click on an element to set its size and display')}
              </Text>
              <Text>TIPS3: {t('Drag elements to adjust their position')}</Text>
            </Card.Content>
          </Card>
        </Modal>
      </Portal>
    );
  };

  return (
        <SafeAreaView
      style={styles.container}
      onLayout={event => {
        const {width, height} = event.nativeEvent.layout;
        setCanvasSize({width, height});
      }}>
      {snapEnabled && canvasSize && (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          {Array.from(
            {length: Math.floor(canvasSize.width / 10)},
            (_, i) => (
              <View
                key={`v-${i}`}
                style={{
                  position: 'absolute',
                  left: i * 10,
                  top: 0,
                  bottom: 0,
                  width: StyleSheet.hairlineWidth,
                  backgroundColor: 'rgba(150,150,150,0.25)',
                }}
              />
            ),
          )}
          {Array.from(
            {length: Math.floor(canvasSize.height / 10)},
            (_, i) => (
              <View
                key={`h-${i}`}
                style={{
                  position: 'absolute',
                  top: i * 10,
                  left: 0,
                  right: 0,
                  height: StyleSheet.hairlineWidth,
                  backgroundColor: 'rgba(150,150,150,0.25)',
                }}
              />
            ),
          )}
        </View>
      )}
      {renderWarningModal()}

      <Portal>
        <Modal
          visible={showActionModal}
          onDismiss={() => setActionShowModal(false)}
          contentContainerStyle={styles.modal}>
          <Card>
            <Card.Content>
              <ScrollView style={{maxHeight: 220}}>
              <List.Section>
                <List.Item
                  title={t('Save')}
                  background={background}
                  onPress={() => handleSave()}
                />
                <List.Item
                  title={t('Reset')}
                  background={background}
                  onPress={() => handleReset()}
                />
                {buttons.filter(b => !b.show).map(button => (
                  <List.Item
                    key={button.name}
                    title={`Restore ${button.name}`}
                    left={props => <List.Icon {...props} icon="eye" />}
                    onPress={() => {
                      setButtons(previous => previous.map(b =>
                        b.name === button.name
                          ? {...b, show: true}
                          : b
                      ));
                      setReloader(Date.now());
                      setActionShowModal(false);
                    }}
                  />
                ))}
                {settings[title] && (
                  <List.Item
                    title={t('Delete')}
                    background={background}
                    onPress={() => handleDelete()}
                  />
                )}
                <List.Item
                  title={t('Exit')}
                  background={background}
                  onPress={exitEditor}
                />
              </List.Section>
              </ScrollView>
            </Card.Content>
          </Card>
        </Modal>
      </Portal>

      <Portal>
        <Modal
          visible={showModal}
          onDismiss={() => {
            setShowModal(false);
          }}
          contentContainerStyle={styles.modal}>
          <Card>
            <Card.Content>
              {(
                  <>
                    <View style={styles.title}>
                      <Text>{t('Size')}</Text>
                      <Divider style={styles.divider} />
                    </View>
                    <Slider
                      value={currentScale}
                      minimumValue={editingStick ? 0.5 : 1}
                      maximumValue={editingStick ? 1.8 : 4}
                      step={0.1}
                      onValueChange={setCurrentScale}
                      onSlidingComplete={val => {
                        setCurrentScale(val);
                        handleChangeSize(val);
                        setReloader(previous => previous + 1);
                      }}
                      lowerLimit={editingStick ? 0.5 : 1}
                      minimumTrackTintColor="#107C10"
                      maximumTrackTintColor="grey"
                    />
                  </>
                )}

              <View style={styles.title}>
                <Text>
                  Opacity: {Math.round(currentOpacity * 100)}%
                </Text>
                <Divider style={styles.divider} />
              </View>
              <Slider
                value={currentOpacity}
                minimumValue={0.1}
                maximumValue={1}
                step={0.05}
                onValueChange={setCurrentOpacity}
                onSlidingComplete={handleChangeOpacity}
                minimumTrackTintColor="#107C10"
                maximumTrackTintColor="grey"
              />

              <View style={styles.title}>
                <Text>{t('Show')}</Text>
                <Divider style={styles.divider} />
              </View>
              <RadioButton.Group
                onValueChange={val => handleChangeShow(val)}
                value={currentShow}>
                <RadioButton.Item label={'Display'} value={true} />
                <RadioButton.Item label={'Hide'} value={false} />
              </RadioButton.Group>
            </Card.Content>
          </Card>
        </Modal>
      </Portal>

      <>
        {buttons.map(button => {
          if (button.name === 'LeftStick' || button.name === 'RightStick') {
            if (!button.show) {
              return null;
            }
            return (
              <Draggable
                x={button.x}
                y={button.y}
                key={button.name + reloader}
                renderSize={getStickRadius(button) * 2}
                renderColor={`rgba(255,255,255,${getControlOpacity(button)})`}
                isCircle
                onShortPressRelease={() => {
                  setCurrentButton(button.name);
                  setCurrentScale(getStickScale(button));
                  setCurrentOpacity(getControlOpacity(button));
                  setCurrentShow(button.show !== false);
                  setShowModal(true);
                }}
                onDragRelease={event => {
                  handleDrag(
                    button.name,
                    event.nativeEvent.pageX - event.nativeEvent.locationX,
                    event.nativeEvent.pageY - event.nativeEvent.locationY,
                  );
                  setReloader(Date.now());
                }}
              />
            );
          } else {
            if (!button.show) {
              return null;
            }
            return (
              <Draggable
                x={button.x}
                y={button.y}
                key={button.name + reloader}
                onShortPressRelease={() => {
                  setCurrentButton(button.name);
                  setCurrentScale(button.scale || 1);
                  setCurrentOpacity(getControlOpacity(button));
                  setCurrentShow(button.show !== false);
                  setShowModal(true);
                }}
                onDragRelease={event => {
                  handleDrag(
                    button.name,
                    event.nativeEvent.pageX - event.nativeEvent.locationX,
                    event.nativeEvent.pageY - event.nativeEvent.locationY,
                  );
                  setReloader(Date.now());
                }}>
                <GamepadButton
                  style={{opacity: getControlOpacity(button)}}
                  name={button.name}
                  width={button.width}
                  height={button.height}
                  scale={button.scale}
                />
              </Draggable>
            );
          }
        })}
      </>
            <View style={styles.editorToolbar}>
        <Button
          compact
          icon="undo"
          disabled={!history.past.length}
          onPress={handleUndo}>
          Undo
        </Button>
        <Button
          compact
          icon="redo"
          disabled={!history.future.length}
          onPress={handleRedo}>
          Redo
        </Button>
        <Button
          compact
          mode={snapEnabled ? 'contained' : 'outlined'}
          onPress={() => setSnapEnabled(previous => !previous)}>
          Grid {snapEnabled ? 'On' : 'Off'}
        </Button>
        <Button compact mode="outlined" onPress={exitEditor}>
          Cancel
        </Button>
        <Button compact onPress={() => setActionShowModal(true)}>
          Options
        </Button>
        <Button
          compact
          mode="contained"
          disabled={!title || buttons.length === 0}
          onPress={handleSave}>
          Save & Exit
        </Button>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  editorToolbar: {
    position: 'absolute',
    top: 8,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#20252b',
    borderRadius: 12,
    padding: 6,
    gap: 4,
    flexWrap: 'wrap',
    justifyContent: 'center',
    maxWidth: '96%',
    zIndex: 9999,
    elevation: 20,
  },
  container: {
    flex: 1,
  },
  modal: {
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    marginLeft: '35%',
    marginRight: '35%',
  },
  title: {
    paddingTop: 10,
    paddingBottom: 10,
  },
  divider: {
    marginTop: 10,
  },
});

export default CustomGamepadScreen;
