import React from 'react';
import {Keyboard, ScrollView, View, useWindowDimensions} from 'react-native';
import {Button, Card, Chip, Modal, Portal, Text, TextInput} from 'react-native-paper';
import {MacroButtonFace} from './MacroButton';

const {BUTTONS} = require('../utils/inputManager');
const {COMBO_COLORS} = require('../utils/comboLayout');
const {LIMITS, normaliseMacro} = require('../utils/macroEngine');

const {
  addMacroStep,
  removeMacroStep,
  moveMacroStep,
  updateMacroStep,
  macroDuration,
} = require('../utils/macroLayout');

const labels: Record<string, string> = {
  LeftShoulder: 'LB',
  RightShoulder: 'RB',
  LeftTrigger: 'LT',
  RightTrigger: 'RT',
  LeftThumb: 'LS',
  RightThumb: 'RS',
  DPadUp: 'Up',
  DPadDown: 'Down',
  DPadLeft: 'Left',
  DPadRight: 'Right',
  Nexus: 'Xbox',
};

const colorNames = ['Blue', 'Red', 'Green', 'Purple', 'Orange', 'Grey'];

type Props = {
  draft: any;
  editing: boolean;
  onChange: (draft: any) => void;
  onCancel: () => void;
  onSave: () => void;
};

export default function MacroEditorModal({
  draft, editing, onChange, onCancel, onSave,
}: Props) {
  const {height} = useWindowDimensions();
  const [selected, setSelected] = React.useState(0);
  const steps = draft.steps;
  const index = Math.min(selected, steps.length - 1);
  const step = steps[index];
  const duration = macroDuration(steps);
  const valid = !!normaliseMacro(draft);

  const setSteps = (next: any[]) => onChange({...draft, steps: next});

  const update = (patch: any) =>
    setSteps(updateMacroStep(steps,index,patch));

  const toggle = (name: string) => update({
    inputs: step.inputs.includes(name)
      ? step.inputs.filter((n: string) => n !== name)
      : [...step.inputs, name],
  });

  const time = (key: 'holdMs' | 'delayMs', value: string) => {
    if (/^\d{0,4}$/.test(value)) {
      update({[key]: value === '' ? null : Number(value)});
    }
  };

  const move = (direction: number) => {
    const next = moveMacroStep(steps,index,direction);
    if (next !== steps) {
      setSteps(next);
      setSelected(index + direction);
    }
  };

  const close = () => {
    Keyboard.dismiss();
    onCancel();
  };

  return (
    <Portal>
      <Modal visible onDismiss={close}
        contentContainerStyle={{marginHorizontal: '8%'}}>
        <Card>
          <Card.Content>
            <View style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}>
              <Text variant="titleMedium">
                {editing ? 'Edit macro' : 'New macro'}
              </Text>
              <Text>
                {duration === null
                  ? 'Invalid timing'
                  : (duration / 1000).toFixed(2) + 's / 30s'}
              </Text>
            </View>

            <ScrollView
              style={{maxHeight: Math.max(100, height - 140)}}
              keyboardShouldPersistTaps="handled">
              <View style={{
                flexDirection: 'row',
                alignItems: 'flex-start',
                gap: 12,
              }}>
                <View style={{flex: 1, gap: 6}}>
                  <TextInput dense
                    label="Button label"
                    maxLength={20}
                    value={draft.label}
                    onChangeText={label => onChange({...draft, label})}
                  />

                  <View style={{
                    flexDirection: 'row',
                    flexWrap: 'wrap',
                    gap: 4,
                  }}>
                    {COMBO_COLORS.map((color: string, i: number) => (
                      <Chip key={color}
                        selected={draft.color === color}
                        onPress={() => onChange({...draft, color})}
                        style={{backgroundColor: color}}
                        textStyle={{color: '#fff'}}>
                        {colorNames[i]}
                      </Chip>
                    ))}
                  </View>

                  <View style={{alignItems: 'center', padding: 4}}>
                    <MacroButtonFace
                      control={{...draft, scale: 1}}
                      running={false}
                    />
                  </View>

                  <Text>
                    Sequence ({steps.length}/{LIMITS.maxSteps})
                  </Text>

                  <View style={{
                    flexDirection: 'row',
                    flexWrap: 'wrap',
                    gap: 4,
                  }}>
                    {steps.map((_: any, i: number) => (
                      <Chip key={i}
                        selected={index === i}
                        onPress={() => setSelected(i)}>
                        {i + 1}
                      </Chip>
                    ))}
                  </View>

                  <View style={{flexDirection: 'row', flexWrap: 'wrap'}}>
                    <Button compact
                      disabled={steps.length >= LIMITS.maxSteps}
                      onPress={() => {
                        setSteps(addMacroStep(steps));
                        setSelected(steps.length);
                      }}>
                      Add step
                    </Button>

                    <Button compact
                      disabled={steps.length <= 1}
                      onPress={() => {
                        setSteps(removeMacroStep(steps,index));
                        setSelected(Math.max(0, index - 1));
                      }}>
                      Delete step
                    </Button>

                    <Button compact disabled={index === 0}
                      onPress={() => move(-1)}>
                      Earlier
                    </Button>

                    <Button compact disabled={index === steps.length - 1}
                      onPress={() => move(1)}>
                      Later
                    </Button>
                  </View>
                </View>

                <View style={{flex: 1.5, gap: 6}}>
                  <Text variant="titleSmall">
                    Step {index + 1}: hold together
                  </Text>

                  <View style={{
                    flexDirection: 'row',
                    flexWrap: 'wrap',
                    gap: 4,
                  }}>
                    {BUTTONS.map((name: string) => (
                      <Chip key={name}
                        selected={step.inputs.includes(name)}
                        onPress={() => toggle(name)}>
                        {labels[name] || name}
                      </Chip>
                    ))}
                  </View>

                  <View style={{flexDirection: 'row', gap: 6}}>
                    <TextInput dense
                      style={{flex: 1}}
                      label="Hold (ms)"
                      keyboardType="number-pad"
                      value={String(step.holdMs ?? '')}
                      onChangeText={v => time('holdMs', v)}
                    />

                    <TextInput dense
                      style={{flex: 1}}
                      label="Gap (ms)"
                      keyboardType="number-pad"
                      value={String(step.delayMs ?? '')}
                      onChangeText={v => time('delayMs', v)}
                    />
                  </View>

                  <Text>50-5000 ms each. Final gap is ignored.</Text>

                  <Button compact onPress={() => Keyboard.dismiss()}>
                    Done entering timing
                  </Button>
                </View>
              </View>
            </ScrollView>

            {!valid && (
              <Text>
                Every step needs input and valid timing.
                Maximum 30 seconds.
              </Text>
            )}

            <View style={{
              flexDirection: 'row',
              justifyContent: 'flex-end',
              gap: 6,
            }}>
              <Button compact onPress={close}>
                Cancel
              </Button>

              <Button compact mode="contained" disabled={!valid}
                onPress={() => {
                  Keyboard.dismiss();
                  onSave();
                }}>
                Save macro
              </Button>
            </View>
          </Card.Content>
        </Card>
      </Modal>
    </Portal>
  );
}
