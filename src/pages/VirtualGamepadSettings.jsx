import React from 'react';
import {StyleSheet, View, ScrollView, Alert} from 'react-native';
import {
  Button,
  IconButton,
  RadioButton,
  Text,
  Divider,
  Portal,
  Modal,
  Card,
  HelperText,
  TextInput,
} from 'react-native-paper';
import {useTranslation} from 'react-i18next';
import {
  getSettings as getUserSettings,
  saveSettings as saveUserSettings,
} from '../store/settingStore';
import {getSettings, copyProfile, deleteSetting} from '../store/gamepadStore';
const {validateName} = require('../utils/controllerProfiles');

function VirtualGamepadSettingsScreen({navigation, route}) {
  const {t} = useTranslation();
  const [value, setValue] = React.useState('');
  const [mode, setMode] = React.useState('new');
  const [name, setName] = React.useState('');
  const [userSettings, setUserSettings] = React.useState({});
  const [settings, setSettings] = React.useState([]);
  const [showAddModal, setShowAddModal] = React.useState(false);

  React.useEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <IconButton
          icon="plus"
          size={28}
          onPress={() => {
            setMode('new');
            setName('');
            setShowAddModal(true);
          }}
        />
      ),
    });

    const refreshProfiles = () => {
      const profiles = Object.keys(getSettings());
      const saved = getUserSettings();

      setSettings(profiles);
      setUserSettings(saved);
      setValue(previous =>
        profiles.includes(previous)
          ? previous
          : profiles.includes(saved.custom_virtual_gamepad)
            ? saved.custom_virtual_gamepad
            : ''
      );
    };

    refreshProfiles();
    return navigation.addListener('focus', refreshProfiles);
  }, [navigation]);

  const handleSave = () => {
    const saved = {...getUserSettings(), custom_virtual_gamepad: value};
    setUserSettings(saved);
    saveUserSettings(saved);
    navigation.goBack();
  };

  const handleEdit = () => {
    navigation.navigate('CustomGamepad', {name: value});
  };

  const onChangeText = text => setName(text);

  const errorText = validateName(getSettings(), name, mode === 'rename' ? value : undefined);
  const isError = !!errorText;
  const manage = kind => {
    setMode(kind);
    setName(kind === 'rename' ? value : value + ' Copy');
    setShowAddModal(true);
  };
  const remove = () => Alert.alert('Delete profile?', value, [
    {text: 'Cancel', style: 'cancel'},
    {text: 'Delete', style: 'destructive', onPress: () => {
      deleteSetting(value);
      const saved = getUserSettings();
      if (saved.custom_virtual_gamepad === value) saveUserSettings({...saved, custom_virtual_gamepad: ''});
      setSettings(Object.keys(getSettings()));
      setValue('');
    }},
  ]);
  const confirm = () => {
    const target = name.trim();
    const error = validateName(getSettings(), target, mode === 'rename' ? value : undefined);
    if (error) { Alert.alert(error); return; }
    if (mode === 'new') {
      setShowAddModal(false);
      navigation.navigate('CustomGamepad', {name: target, createNew: true});
      return;
    }
    try {
      copyProfile(value, target, mode === 'rename');
      const saved = getUserSettings();
      if (mode === 'rename' && saved.custom_virtual_gamepad === value) {
        saveUserSettings({...saved, custom_virtual_gamepad: target});
      }
      setSettings(Object.keys(getSettings()));
      setValue(target);
      setShowAddModal(false);
    } catch (error) { Alert.alert('Profile error', String(error.message)); }
  };

  return (
    <View style={styles.container}>
      <Portal>
        <Modal
          visible={showAddModal}
          onDismiss={() => setShowAddModal(false)}
          contentContainerStyle={styles.modal}>
          <Card>
            <Card.Content>
              <TextInput label={mode === 'new' ? 'New profile' : mode === 'rename' ? 'Rename profile' : 'Duplicate profile'} value={name} onChangeText={onChangeText} />
              <HelperText type="error" visible={isError}>
                {errorText}
              </HelperText>

              <Button
                mode="contained"
                style={{marginTop: 20}}
                disabled={isError}
                onPress={confirm}>
                {t('Confirm')}
              </Button>
            </Card.Content>
          </Card>
        </Modal>
      </Portal>

      <ScrollView style={styles.scrollView}>
        <View style={styles.tips}>
          <Text>{t('Customize buttons of virtual gamepad')}</Text>
        </View>
        <Divider />
        {value !== '' && (
          <View style={{flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center'}}>
            <Button onPress={() => manage('rename')}>Rename</Button>
            <Button onPress={() => manage('copy')}>Duplicate</Button>
            <Button onPress={remove}>Delete</Button>
          </View>
        )}

        <RadioButton.Group onValueChange={val => setValue(val)} value={value}>
          <RadioButton.Item label={t('Default')} value={''} />
          {settings.map(s => {
            return <RadioButton.Item key={s} label={s} value={s} />;
          })}
        </RadioButton.Group>
      </ScrollView>

      <View style={styles.buttonWrap}>
        <Button mode="contained" style={styles.button} onPress={handleSave}>
          {t('Select')}
        </Button>
        {value !== '' && (
          <Button mode="outlined" style={styles.button} onPress={handleEdit}>
            {t('Edit')}
          </Button>
        )}
        <Button
          mode="outlined"
          style={styles.button}
          onPress={() => navigation.goBack()}>
          {t('Back')}
        </Button>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  tips: {
    padding: 10,
  },
  scrollView: {
    marginBottom: 120,
  },
  sliderTitle: {
    padding: 10,
  },
  slider: {
    width: '100%',
    height: 40,
  },
  buttonWrap: {
    position: 'absolute',
    left: 0,
    width: '100%',
    bottom: 20,
    paddingLeft: 10,
    paddingRight: 10,
  },
  button: {
    marginTop: 10,
  },
});

export default VirtualGamepadSettingsScreen;
