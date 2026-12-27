import React from 'react';
import Orientation from 'react-native-orientation-locker';
import {
  Alert,
  AppState,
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
  Button,
  Text,
  Divider,
} from 'react-native-paper';
import {useTranslation} from 'react-i18next';
import Draggable from 'react-native-draggable';
import Slider from '@react-native-community/slider';
import GamepadButton from '../components/CustomGamepad/Button';
import CustomVirtualGamepad from '../components/CustomVirtualGamepad';
import {ComboButtonFace} from '../components/ComboButton';
import ComboEditorModal from '../components/ComboEditorModal';
import MacroEditorModal from '../components/MacroEditorModal';
import {MacroButtonFace} from '../components/MacroButton';
import {GestureHandlerRootView} from 'react-native-gesture-handler';
import {getSettings, saveSettings, deleteSetting} from '../store/gamepadStore';
import {
  getSettings as getUserSettings,
  saveSettings as saveUserSettings,
} from '../store/settingStore';

const {
  getControlOpacity,
  getStickScale,
  getStickRadius,
  getControlSize,
  constrainControl,
} = require('../utils/controllerLayout');

const {
  createHistory,
  commitHistory,
  undoHistory,
  redoHistory,
} = require('../utils/controllerHistory');

const {createPreviewInput, updatePreviewInput} = require('../utils/controllerPreview');
const {
  createComboDraft,
  saveCombo,
  deleteCombo,
  createPreviewOwnership,
} = require('../utils/comboLayout');
const {createMacroDraft, saveMacro, deleteMacro} = require('../utils/macroLayout');
const {presets, makePreset} = require('../utils/controllerPresets');
const {getSensitivity, getDeadzone} = require('../utils/joystickMovement');
const PreviewController = React.memo(CustomVirtualGamepad);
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
  const [previewMode, setPreviewMode] = React.useState(false);
  const previewModeRef = React.useRef(false);
  const [previewInput, setPreviewInput] = React.useState(createPreviewInput);
  const [previewRunningMacros, setPreviewRunningMacros] = React.useState([]);
  const previewOwnership = React.useRef(null);

  if (!previewOwnership.current) {
    previewOwnership.current = createPreviewOwnership({
      onMacroHeld: held => {
        if (previewModeRef.current) setPreviewInput(p => ({...p, held}));
      },
      onMacroState: names => {
        if (previewModeRef.current) setPreviewRunningMacros(names);
      },
    });
  }
  const [previewOpacity, setPreviewOpacity] = React.useState(0.6);
  const [hudBottom, setHudBottom] = React.useState(false);
  const enterPreview = () => {
    clearSelection();
    previewOwnership.current.reset();
    setPreviewInput(createPreviewInput());
    setPreviewRunningMacros([]);
    setPreviewOpacity(getUserSettings().virtual_gamepad_opacity ?? 0.6);
    setHudBottom(false);
    previewModeRef.current = true;
    setPreviewMode(true);
  };
  const leavePreview = () => {
    previewModeRef.current = false;
    previewOwnership.current.reset();
    setPreviewInput(createPreviewInput());
    setPreviewRunningMacros([]);
    setPreviewMode(false);
  };
  const previewPress = React.useCallback(name => {
    if (!previewModeRef.current) return;

    const held = previewOwnership.current.press(name);
    setPreviewInput(p => ({...p, held}));
  }, []);

  const previewRelease = React.useCallback(name => {
    if (!previewModeRef.current) return;

    const held = previewOwnership.current.release(name);
    setPreviewInput(p => ({...p, held}));
  }, []);

  const previewComboPress = React.useCallback(control => {
    if (!previewModeRef.current) return;

    const held = previewOwnership.current.pressCombo(control);
    setPreviewInput(p => ({...p, held}));
  }, []);

  const previewComboRelease = React.useCallback(name => {
    if (!previewModeRef.current) return;

    const held = previewOwnership.current.releaseCombo(name);
    setPreviewInput(p => ({...p, held}));
  }, []);

  const previewMacroTrigger = React.useCallback(control => {
    if (!previewModeRef.current || AppState.currentState !== 'active') return false;
    return previewOwnership.current.triggerMacro(control);
  }, []);

  React.useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      if (state !== 'active' && previewModeRef.current) {
        previewOwnership.current.reset();
        setPreviewInput(createPreviewInput());
        setPreviewRunningMacros([]);
      }
    });
    return () => {
      subscription.remove();
      previewModeRef.current = false;
      previewOwnership.current.reset();
    };
  }, []);

  const previewStick = React.useCallback((id, data) => {
    if (previewModeRef.current) setPreviewInput(p => updatePreviewInput(p, 'stick', id, data));
  }, []);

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
  const [showPresets, setShowPresets] = React.useState(false);
  const [showAddControls, setShowAddControls] = React.useState(false);
  const [comboDraft, setComboDraft] = React.useState(null);
  const [editingCombo, setEditingCombo] = React.useState(null);
  const [macroDraft, setMacroDraft] = React.useState(null);
  const [editingMacro, setEditingMacro] = React.useState(null);
  const [reloader, setReloader] = React.useState(Date.now());

  const handleUndo = () => {
    setCurrentButton('');
    setHistory(undoHistory);
    setReloader(previous => previous + 1);
  };

  const handleRedo = () => {
    setCurrentButton('');
    setHistory(redoHistory);
    setReloader(previous => previous + 1);
  };

  const [currentButton, setCurrentButton] = React.useState('');
  const [currentScale, setCurrentScale] = React.useState(1);
  const [currentOpacity, setCurrentOpacity] = React.useState(1);
  const [currentSensitivity, setCurrentSensitivity] = React.useState(1);
  const [currentDeadzone, setCurrentDeadzone] = React.useState(0);
  const commitTuning = (key, value) => setButtons(previous => previous.map(b =>
    b.name === currentButton ? {...b, [key]: value} : b));
  const editingStick =
    currentButton === 'LeftStick' ||
    currentButton === 'RightStick';

  const handleChangeOpacity = opacity => {
    setCurrentOpacity(opacity);
    setButtons(previous => previous.map(b =>
      b.name === currentButton ? {...b, opacity} : b
    ));
  };
  const selectedControl = buttons.find(
    b => b.name === currentButton && b.show
  );

  const selectControl = button => {
    setCurrentButton(button.name);
    setCurrentScale(
      button.name === 'LeftStick' || button.name === 'RightStick'
        ? getStickScale(button)
        : button.scale || 1
    );
    setCurrentOpacity(getControlOpacity(button));
    setCurrentSensitivity(getSensitivity(button));
    setCurrentDeadzone(getDeadzone(button));
  };

  const clearSelection = () => {
    setCurrentButton('');
  };

  const openComboEditor = (control = null) => {
    setShowAddControls(false);
    setEditingCombo(control ? control.name : null);

    setComboDraft(control
      ? {...control, inputs: [...(control.inputs || [])]}
      : createComboDraft(buttons, getBounds()));
  };

  const closeComboEditor = () => {
    setComboDraft(null);
    setEditingCombo(null);
  };

  const commitCombo = () => {
    if (!comboDraft) return;

    try {
      const next = saveCombo(
        buttons,
        comboDraft,
        getBounds(),
        editingCombo,
      );

      setButtons(next);

      selectControl(
        next.find(b => b.name === comboDraft.name),
      );

      setReloader(previous => previous + 1);
      closeComboEditor();
    } catch (error) {
      Alert.alert(
        'Unable to save combination',
        error.message,
      );
    }
  };

  const duplicateCombo = control => {
    try {
      const draft = createComboDraft(
        buttons,
        getBounds(),
        control,
      );

      const next = saveCombo(buttons, draft, getBounds());

      setButtons(next);
      selectControl(next.find(b => b.name === draft.name));
      setReloader(previous => previous + 1);
    } catch (error) {
      Alert.alert(
        'Unable to duplicate combination',
        error.message,
      );
    }
  };

  const removeCombo = control => {
    Alert.alert(
      'Delete combination?',
      control.label || control.name,
      [
        {text: 'Cancel', style: 'cancel'},
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            setButtons(previous =>
              deleteCombo(previous, control.name),
            );

            clearSelection();
            setReloader(previous => previous + 1);
          },
        },
      ],
    );
  };

  const openMacroEditor = (control = null) => {
    setShowAddControls(false);
    setEditingMacro(control ? control.name : null);

    setMacroDraft(control
      ? {...control, steps: control.steps.map(step => ({...step, inputs: [...step.inputs]}))}
      : createMacroDraft(buttons, getBounds()));
  };

  const closeMacroEditor = () => {
    setMacroDraft(null);
    setEditingMacro(null);
  };

  const commitMacro = () => {
    if (!macroDraft) return;

    try {
      const next = saveMacro(
        buttons,
        macroDraft,
        getBounds(),
        editingMacro,
      );

      setButtons(next);

      selectControl(
        next.find(b => b.name === macroDraft.name),
      );

      setReloader(previous => previous + 1);
      closeMacroEditor();
    } catch (error) {
      Alert.alert(
        'Unable to save macro',
        error.message,
      );
    }
  };

  const duplicateMacro = control => {
    try {
      const draft = createMacroDraft(
        buttons,
        getBounds(),
        control,
      );

      const next = saveMacro(buttons, draft, getBounds());

      setButtons(next);
      selectControl(next.find(b => b.name === draft.name));
      setReloader(previous => previous + 1);
    } catch (error) {
      Alert.alert(
        'Unable to duplicate macro',
        error.message,
      );
    }
  };

  const removeMacro = control => {
    Alert.alert(
      'Delete macro?',
      control.label || control.name,
      [
        {text: 'Cancel', style: 'cancel'},
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            setButtons(previous =>
              deleteMacro(previous, control.name),
            );

            clearSelection();
            setReloader(previous => previous + 1);
          },
        },
      ],
    );
  };

  const previewControl = button => {
    if (button.name !== currentButton) return button;

    return constrainControl({
      ...button,
      scale: currentScale,
      opacity: currentOpacity,
    }, getBounds());
  };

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

      setShowWarnShowModal(false);
    }, 500);

    const unsubscribe = navigation.addListener('beforeRemove', e => {
      if (allowExit.current) {
        return;
      }
      e.preventDefault();
      if (previewModeRef.current) { leavePreview(); return; }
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
    if (!value) setCurrentButton('');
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
    if (!title || !buttons.length) return;
    if (route.params?.createNew && Object.prototype.hasOwnProperty.call(getSettings(), title)) {
      Alert.alert('Profile already exists', 'Choose another name to avoid overwriting it.');
      return;
    }
    saveSettings(title, buttons.map(b => constrainControl(b, getBounds())));
    exitEditor();
  };

  const applyPreset = id => {
    clearSelection();
    setButtons(makePreset(id, getBounds()));
    setReloader(previous => previous + 1);
    setShowPresets(false);
  };

  const handleReset = () => {
    clearSelection();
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

  if (previewMode) {
    return (
      <SafeAreaView style={styles.container}>
        <GestureHandlerRootView style={{flex: 1, backgroundColor: '#14191f'}}>
          <PreviewController title={title} layoutOverride={buttons}
            opacity={previewOpacity} onPressIn={previewPress}
            onPressOut={previewRelease} onStickMove={previewStick}
            onComboPress={previewComboPress}
            onComboRelease={previewComboRelease}
            onMacroTrigger={previewMacroTrigger}
            runningMacros={previewRunningMacros} />
          <View style={[styles.editorToolbar, hudBottom ? {top: undefined, bottom: 8} : {}]}>
            <View>
              <Text style={styles.panelLabel}>Held: {previewInput.held.join(' + ') || 'None'}</Text>
              <Text style={styles.panelLabel}>L: {previewInput.left.x.toFixed(2)}, {previewInput.left.y.toFixed(2)} | R: {previewInput.right.x.toFixed(2)}, {previewInput.right.y.toFixed(2)}</Text>
            </View>
            <Button compact onPress={() => setHudBottom(v => !v)}>Move panel</Button>
            <Button compact mode="contained" onPress={leavePreview}>Back to editor</Button>
          </View>
        </GestureHandlerRootView>
      </SafeAreaView>
    );
  }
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

      {macroDraft && (
        <MacroEditorModal
          key={macroDraft.name}
          draft={macroDraft}
          editing={editingMacro !== null}
          onChange={setMacroDraft}
          onCancel={closeMacroEditor}
          onSave={commitMacro}
        />
      )}

      <ComboEditorModal
        draft={comboDraft}
        editing={editingCombo !== null}
        onChange={setComboDraft}
        onCancel={closeComboEditor}
        onSave={commitCombo}
      />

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
                  title="Presets"
                  onPress={() => {setActionShowModal(false); setShowPresets(true);}}
                />
                <List.Item
                  title={t('Reset')}
                  background={background}
                  onPress={() => handleReset()}
                />
                {buttons.filter(b => !b.show).map(button => (
                  <List.Item
                    key={button.name}
                    title={`Restore ${button.label || button.name}`}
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
                    onPress={() => Alert.alert('Delete profile?', title, [
                      {text: 'Cancel', style: 'cancel'},
                      {text: 'Delete', style: 'destructive', onPress: handleDelete},
                    ])}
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
        <Modal visible={showPresets} onDismiss={() => setShowPresets(false)}
          contentContainerStyle={[styles.modal, {marginLeft:'20%', marginRight:'20%'}]}>
          <Card>
            <Card.Title title="Controller presets" />
            <Card.Content>
              <Text>Replaces the current draft. Undo restores your previous layout.</Text>
              <ScrollView style={{maxHeight:160}}>
                {presets.map(p => <List.Item key={p.id} title={p.title}
                  description={p.description} onPress={() => applyPreset(p.id)} />)}
              </ScrollView>
              <Button onPress={() => setShowPresets(false)}>Cancel</Button>
            </Card.Content>
          </Card>
        </Modal>
      </Portal>

      <Portal>
        <Modal
          visible={showAddControls}
          onDismiss={() => setShowAddControls(false)}
          contentContainerStyle={styles.modal}>
          <Card>
            <Card.Title title="Add Control" />
            <Card.Content>
              <ScrollView style={{maxHeight: 180}}>
                <List.Item
                  title="New combination button"
                  description="Multiple inputs on one control"
                  left={props => <List.Icon {...props} icon="plus" />}
                  onPress={() => openComboEditor()}
                />
                <List.Item
                  title="New macro button"
                  description="Timed sequence of controller inputs"
                  left={props => <List.Icon {...props} icon="plus" />}
                  onPress={() => openMacroEditor()}
                />
                {buttons.filter(b => !b.show).length === 0 && (
                  <Text>All controls are already displayed.</Text>
                )}
                {buttons.filter(b => !b.show).map(button => (
                  <List.Item
                    key={button.name}
                    title={button.label || button.name}
                    left={props => <List.Icon {...props} icon="plus" />}
                    onPress={() => {
                      setButtons(previous => previous.map(b =>
                        b.name === button.name
                          ? constrainControl({...b, show: true}, getBounds())
                          : b
                      ));
                      selectControl(button);
                      setReloader(previous => previous + 1);
                      setShowAddControls(false);
                    }}
                  />
                ))}
              </ScrollView>
              <Button onPress={() => setShowAddControls(false)}>
                Close
              </Button>
            </Card.Content>
          </Card>
        </Modal>
      </Portal>

      <>
        {buttons.map(savedButton => {
          const button = previewControl(savedButton);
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
                  selectControl(button);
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
                  selectControl(button);
                }}
                onDragRelease={event => {
                  handleDrag(
                    button.name,
                    event.nativeEvent.pageX - event.nativeEvent.locationX,
                    event.nativeEvent.pageY - event.nativeEvent.locationY,
                  );
                  setReloader(Date.now());
                }}>
                {button.kind === 'macro' ? (
                  <View style={{opacity: getControlOpacity(button)}}>
                    <MacroButtonFace control={button} running={false} />
                  </View>
                ) : button.kind === 'combo' ? (
                  <View style={{opacity: getControlOpacity(button)}}>
                    <ComboButtonFace control={button} />
                  </View>
                ) : (
                  <GamepadButton
                    style={{opacity: getControlOpacity(button)}}
                    name={button.name}
                    width={button.width}
                    height={button.height}
                    scale={button.scale}
                  />
                )}
              </Draggable>
            );
          }
        })}
      </>
            <View style={styles.editorToolbar}>
        <Button
          compact
          icon="plus"
          onPress={() => setShowAddControls(true)}>
          Control
        </Button>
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
        <Button compact icon="play" disabled={!buttons.length} onPress={enterPreview}>Preview</Button>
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
      {selectedControl && (() => {
        const preview = previewControl(selectedControl);
        const size = getControlSize(preview);

        return (
          <>
            <View
              pointerEvents="none"
              style={[
                styles.selectionOutline,
                {
                  left: preview.x,
                  top: preview.y,
                  width: size.width,
                  height: size.height,
                },
              ]}
            />
            <View style={styles.controlPanel}>
              <Text style={styles.panelTitle}>
                {selectedControl.label || currentButton}
              </Text>

              <View style={styles.sliderGroup}>
                <Text style={styles.panelLabel}>
                  Size {Math.round(currentScale * 100)}%
                </Text>
                <Slider
                  style={styles.panelSlider}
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
                  minimumTrackTintColor="#4ade80"
                  maximumTrackTintColor="#64748b"
                />
              </View>

              <View style={styles.sliderGroup}>
                <Text style={styles.panelLabel}>
                  Opacity {Math.round(currentOpacity * 100)}%
                </Text>
                <Slider
                  style={styles.panelSlider}
                  value={currentOpacity}
                  minimumValue={0.1}
                  maximumValue={1}
                  step={0.05}
                  onValueChange={setCurrentOpacity}
                  onSlidingComplete={handleChangeOpacity}
                  minimumTrackTintColor="#4ade80"
                  maximumTrackTintColor="#64748b"
                />
              </View>

              {editingStick && <>
                <View style={styles.sliderGroup}>
                  <Text style={styles.panelLabel}>Sensitivity {Math.round(currentSensitivity * 100)}%</Text>
                  <Slider style={styles.panelSlider} value={currentSensitivity}
                    minimumValue={0.25} maximumValue={2} step={0.05}
                    onValueChange={setCurrentSensitivity}
                    onSlidingComplete={v => {setCurrentSensitivity(v); commitTuning('sensitivity', v);}}
                    minimumTrackTintColor="#4ade80" maximumTrackTintColor="#64748b" />
                </View>
                <View style={styles.sliderGroup}>
                  <Text style={styles.panelLabel}>Deadzone {Math.round(currentDeadzone * 100)}%</Text>
                  <Slider style={styles.panelSlider} value={currentDeadzone}
                    minimumValue={0} maximumValue={0.3} step={0.01}
                    onValueChange={setCurrentDeadzone}
                    onSlidingComplete={v => {setCurrentDeadzone(v); commitTuning('deadzone', v);}}
                    minimumTrackTintColor="#4ade80" maximumTrackTintColor="#64748b" />
                </View>
                <Button compact onPress={() => {
                  setCurrentSensitivity(1); setCurrentDeadzone(0);
                  setButtons(previous => previous.map(b => b.name === currentButton ? {...b, sensitivity: 1, deadzone: 0} : b));
                }}>Reset tuning</Button>
              </>}
              {selectedControl.kind === 'macro' && (
                <>
                  <Button compact onPress={() => openMacroEditor(selectedControl)}>
                    Edit macro
                  </Button>
                  <Button compact onPress={() => duplicateMacro(selectedControl)}>
                    Duplicate
                  </Button>
                  <Button compact textColor="#fca5a5"
                    onPress={() => removeMacro(selectedControl)}>
                    Delete
                  </Button>
                </>
              )}

              {selectedControl.kind === 'combo' && (
                <>
                  <Button compact onPress={() => openComboEditor(selectedControl)}>
                    Edit combo
                  </Button>
                  <Button compact onPress={() => duplicateCombo(selectedControl)}>
                    Duplicate
                  </Button>
                  <Button compact textColor="#fca5a5" onPress={() => removeCombo(selectedControl)}>
                    Delete
                  </Button>
                </>
              )}

              <Button
                compact
                textColor="#fca5a5"
                onPress={() => handleChangeShow(false)}>
                Hide
              </Button>
              <Button
                compact
                mode="contained"
                onPress={clearSelection}>
                Done
              </Button>
            </View>
          </>
        );
      })()}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  selectionOutline: {
    position: 'absolute',
    borderWidth: 2,
    borderColor: '#4ade80',
    borderStyle: 'dashed',
    borderRadius: 6,
    zIndex: 100,
  },
  controlPanel: {
    position: 'absolute',
    bottom: 8,
    alignSelf: 'center',
    maxWidth: '96%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 6,
    gap: 6,
    borderRadius: 12,
    backgroundColor: '#20252b',
    zIndex: 9999,
    elevation: 20,
  },
  panelTitle: {
    color: '#4ade80',
    fontWeight: 'bold',
    marginHorizontal: 6,
  },
  panelLabel: {
    color: '#ffffff',
    fontSize: 12,
    textAlign: 'center',
  },
  sliderGroup: {
    width: 125,
  },
  panelSlider: {
    width: '100%',
    height: 30,
  },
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
