import React from 'react';
import {
  View,
  ScrollView,
  TouchableOpacity,
  useWindowDimensions,
} from 'react-native';

import {
  Portal,
  Modal,
  Card,
  Button,
  Text,
  TextInput,
} from 'react-native-paper';

import {ComboButtonFace} from './ComboButton';

const {BUTTONS} = require('../utils/inputManager');
const {COMBO_COLORS} = require('../utils/comboLayout');
const {normaliseCombo} = require('../utils/comboButtons');

const labels: Record<string, string> = {
  LeftTrigger: 'LT',
  RightTrigger: 'RT',
  LeftShoulder: 'LB',
  RightShoulder: 'RB',
  LeftThumb: 'L3',
  RightThumb: 'R3',
  DPadUp: 'Up',
  DPadDown: 'Down',
  DPadLeft: 'Left',
  DPadRight: 'Right',
  Nexus: 'Xbox',
};

type Props = {
  draft: any;
  editing: boolean;
  onChange: (draft: any) => void;
  onCancel: () => void;
  onSave: () => void;
};

const ComboEditorModal = ({
  draft,
  editing,
  onChange,
  onCancel,
  onSave,
}: Props) => {
  const {height} = useWindowDimensions();

  if (!draft) return null;

  const inputs: string[] = Array.isArray(draft.inputs)
    ? draft.inputs
    : [];

  const toggle = (name: string) => {
    onChange({
      ...draft,
      inputs: inputs.includes(name)
        ? inputs.filter(n => n !== name)
        : [...inputs, name],
    });
  };

  const valid = !!normaliseCombo(draft);

  return (
    <Portal>
      <Modal
        visible
        onDismiss={onCancel}
        contentContainerStyle={{
          marginHorizontal: '15%',
        }}>
        <Card>
          <Card.Title
            title={editing ? 'Edit combination' : 'New combination'}
          />

          <Card.Content>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              style={{
                maxHeight: Math.max(90, height - 145),
              }}>

              <TextInput
                label="Button name"
                mode="outlined"
                dense
                maxLength={20}
                value={draft.label || ''}
                onChangeText={label =>
                  onChange({...draft, label})
                }
              />

              <Text style={{marginTop: 12, marginBottom: 6}}>
                Assign at least two controller inputs
              </Text>

              <View style={{
                flexDirection: 'row',
                flexWrap: 'wrap',
                gap: 5,
              }}>
                {BUTTONS.map((name: string) => (
                  <Button
                    key={name}
                    compact
                    mode={inputs.includes(name) ? 'contained' : 'outlined'}
                    onPress={() => toggle(name)}>
                    {labels[name] || name}
                  </Button>
                ))}
              </View>

              <Text style={{marginTop: 12, marginBottom: 6}}>
                Button colour
              </Text>

              <View style={{
                flexDirection: 'row',
                flexWrap: 'wrap',
                gap: 8,
              }}>
                {COMBO_COLORS.map((color: string) => (
                  <TouchableOpacity
                    key={color}
                    accessibilityLabel={'Colour ' + color}
                    onPress={() => onChange({...draft, color})}
                    style={{
                      width: 32,
                      height: 32,
                      borderRadius: 16,
                      backgroundColor: color,
                      borderWidth: draft.color === color ? 3 : 1,
                      borderColor: '#FFFFFF',
                    }}
                  />
                ))}
              </View>

              <View style={{
                marginTop: 12,
                marginBottom: 8,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
              }}>
                <ComboButtonFace control={{...draft, scale: 1.25}} />

                <View style={{flex: 1}}>
                  <Text>{inputs.length} assigned inputs</Text>
                  <Text>
                    {inputs.map(name => labels[name] || name).join(' + ') || 'None selected'}
                  </Text>
                </View>
              </View>
            </ScrollView>
          </Card.Content>

          <Card.Actions>
            <Button onPress={onCancel}>Cancel</Button>

            <Button
              mode="contained"
              disabled={!valid}
              onPress={onSave}>
              {editing ? 'Save changes' : 'Add combination'}
            </Button>
          </Card.Actions>
        </Card>
      </Modal>
    </Portal>
  );
};

export default ComboEditorModal;
