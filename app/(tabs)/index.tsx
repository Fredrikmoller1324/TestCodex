import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { ResponseType } from 'expo-auth-session';
import * as Google from 'expo-auth-session/providers/google';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  getGoogleClientIdConfig,
  getGoogleSheetConfig,
  GOOGLE_SHEETS_SCOPES,
  hasGoogleClientIdForPlatform,
  hasGoogleSheetConfig,
} from '@/constants/google-sheets';
import {
  appendCalculatorEntryToSheet,
  CalculatorEntry,
  CalculatorOperator,
  SheetsAppendResult,
} from '@/services/google-sheets';

WebBrowser.maybeCompleteAuthSession();

const OPERATIONS: {
  operator: CalculatorOperator;
  label: string;
  symbol: string;
}[] = [
  { operator: 'add', label: 'Add', symbol: '+' },
  { operator: 'subtract', label: 'Subtract', symbol: '-' },
  { operator: 'multiply', label: 'Multiply', symbol: 'x' },
  { operator: 'divide', label: 'Divide', symbol: '/' },
];

type SavedEntry = CalculatorEntry & {
  appendResult: SheetsAppendResult;
};

function parseNumber(value: string) {
  const normalized = value.trim().replace(',', '.');
  const parsed = Number(normalized);

  return Number.isFinite(parsed) ? parsed : null;
}

function calculate(left: number, right: number, operator: CalculatorOperator) {
  switch (operator) {
    case 'add':
      return left + right;
    case 'subtract':
      return left - right;
    case 'multiply':
      return left * right;
    case 'divide':
      return right === 0 ? null : left / right;
  }
}

function formatResult(value: number | null) {
  if (value === null) {
    return '--';
  }

  return Number.isInteger(value) ? String(value) : value.toFixed(4).replace(/0+$/, '').replace(/\.$/, '');
}

export default function CalculatorScreen() {
  const googleClientConfig = useMemo(() => getGoogleClientIdConfig(), []);
  const sheetConfig = useMemo(() => getGoogleSheetConfig(), []);
  const hasGoogleClientId = useMemo(() => hasGoogleClientIdForPlatform(), []);
  const hasSheetConfig = useMemo(() => hasGoogleSheetConfig(), []);
  const [request, response, promptAsync] = Google.useAuthRequest({
    ...googleClientConfig,
    responseType: Platform.OS === 'web' ? ResponseType.Token : ResponseType.Code,
    scopes: GOOGLE_SHEETS_SCOPES,
    selectAccount: true,
    shouldAutoExchangeCode: Platform.OS !== 'web',
    usePKCE: Platform.OS !== 'web',
  });

  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [leftInput, setLeftInput] = useState('12');
  const [rightInput, setRightInput] = useState('3');
  const [operator, setOperator] = useState<CalculatorOperator>('multiply');
  const [label, setLabel] = useState('');
  const [note, setNote] = useState('');
  const [statusMessage, setStatusMessage] = useState('Google Sheets is not connected.');
  const [isSaving, setIsSaving] = useState(false);
  const [savedEntries, setSavedEntries] = useState<SavedEntry[]>([]);

  const leftValue = parseNumber(leftInput);
  const rightValue = parseNumber(rightInput);
  const result = leftValue === null || rightValue === null ? null : calculate(leftValue, rightValue, operator);
  const canSave = Boolean(
    accessToken && hasSheetConfig && leftValue !== null && rightValue !== null && result !== null && !isSaving
  );

  useEffect(() => {
    if (!response) {
      return;
    }

    if (response.type === 'success') {
      const token = response.authentication?.accessToken ?? response.params.access_token;

      if (token) {
        setAccessToken(token);
        setStatusMessage(
          hasSheetConfig ? 'Google Sheets connected.' : 'Google connected. Add a spreadsheet ID in .env.'
        );
      } else {
        setStatusMessage('Google sign-in finished without a Sheets token.');
      }

      return;
    }

    if (response.type === 'error') {
      setStatusMessage(response.error?.message ?? 'Google sign-in failed.');
      return;
    }

    if (response.type === 'cancel' || response.type === 'dismiss') {
      setStatusMessage('Google sign-in was cancelled.');
    }
  }, [hasSheetConfig, response]);

  const connectGoogle = async () => {
    if (!hasGoogleClientId) {
      setStatusMessage('Add a Google OAuth client ID in .env and restart Expo.');
      return;
    }

    await promptAsync();
  };

  const appendToSheet = async () => {
    if (!accessToken) {
      setStatusMessage('Connect Google first.');
      return;
    }

    if (!hasSheetConfig) {
      setStatusMessage('Add the Google Sheets spreadsheet ID in .env and restart Expo.');
      return;
    }

    if (leftValue === null || rightValue === null || result === null) {
      setStatusMessage('Enter valid numbers. Division by zero cannot be saved.');
      return;
    }

    const entry: CalculatorEntry = {
      createdAt: new Date().toISOString(),
      label: label.trim() || 'Untitled calculation',
      leftValue,
      operator,
      rightValue,
      result,
      note: note.trim(),
    };

    setIsSaving(true);
    setStatusMessage('Appending row to Google Sheets...');

    try {
      const appendResult = await appendCalculatorEntryToSheet(accessToken, sheetConfig, entry);
      setSavedEntries((current) => [{ ...entry, appendResult }, ...current].slice(0, 5));
      setStatusMessage(`Added row to ${appendResult.updates?.updatedRange ?? sheetConfig.range}.`);
      setLabel('');
      setNote('');
    } catch (error) {
      setStatusMessage(error instanceof Error ? error.message : 'Could not append the row to Google Sheets.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        behavior={Platform.select({ ios: 'padding', default: undefined })}
        style={styles.keyboardView}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <View>
              <Text style={styles.eyebrow}>Google Sheets</Text>
              <Text style={styles.title}>Sheet Calculator</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              disabled={!request}
              onPress={connectGoogle}
              style={({ pressed }) => [
                styles.iconButton,
                accessToken ? styles.iconButtonConnected : undefined,
                pressed ? styles.pressed : undefined,
              ]}>
              <MaterialIcons
                color={accessToken ? '#ffffff' : '#1D4ED8'}
                name={accessToken ? 'cloud-done' : 'table-chart'}
                size={24}
              />
            </Pressable>
          </View>

          <View style={styles.statusRow}>
            <View style={[styles.statusDot, accessToken ? styles.statusDotConnected : undefined]} />
            <Text style={styles.statusText}>{statusMessage}</Text>
          </View>

          <View style={styles.formPanel}>
            <Text style={styles.inputLabel}>Label</Text>
            <TextInput
              onChangeText={setLabel}
              placeholder="April estimate"
              placeholderTextColor="#8A94A6"
              style={styles.textInput}
              value={label}
            />

            <View style={styles.numberGrid}>
              <View style={styles.numberField}>
                <Text style={styles.inputLabel}>First value</Text>
                <TextInput
                  keyboardType="decimal-pad"
                  onChangeText={setLeftInput}
                  placeholder="0"
                  placeholderTextColor="#8A94A6"
                  style={styles.numberInput}
                  value={leftInput}
                />
              </View>
              <View style={styles.numberField}>
                <Text style={styles.inputLabel}>Second value</Text>
                <TextInput
                  keyboardType="decimal-pad"
                  onChangeText={setRightInput}
                  placeholder="0"
                  placeholderTextColor="#8A94A6"
                  style={styles.numberInput}
                  value={rightInput}
                />
              </View>
            </View>

            <View style={styles.operationRow}>
              {OPERATIONS.map((operation) => {
                const isSelected = operation.operator === operator;

                return (
                  <Pressable
                    accessibilityLabel={operation.label}
                    accessibilityRole="button"
                    key={operation.operator}
                    onPress={() => setOperator(operation.operator)}
                    style={({ pressed }) => [
                      styles.operationButton,
                      isSelected ? styles.operationButtonSelected : undefined,
                      pressed ? styles.pressed : undefined,
                    ]}>
                    <Text
                      style={[
                        styles.operationSymbol,
                        isSelected ? styles.operationSymbolSelected : undefined,
                      ]}>
                      {operation.symbol}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.resultPanel}>
              <Text style={styles.resultLabel}>Result</Text>
              <Text adjustsFontSizeToFit numberOfLines={1} style={styles.resultValue}>
                {formatResult(result)}
              </Text>
            </View>

            <Text style={styles.inputLabel}>Note</Text>
            <TextInput
              multiline
              onChangeText={setNote}
              placeholder="Optional context"
              placeholderTextColor="#8A94A6"
              style={[styles.textInput, styles.noteInput]}
              value={note}
            />

            <Pressable
              accessibilityRole="button"
              disabled={!canSave}
              onPress={appendToSheet}
              style={({ pressed }) => [
                styles.saveButton,
                !canSave ? styles.saveButtonDisabled : undefined,
                pressed ? styles.pressed : undefined,
              ]}>
              {isSaving ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <>
                  <MaterialIcons color="#ffffff" name="post-add" size={21} />
                  <Text style={styles.saveButtonText}>Append to Sheet</Text>
                </>
              )}
            </Pressable>
          </View>

          <View style={styles.historySection}>
            <Text style={styles.sectionTitle}>Recent rows</Text>
            {savedEntries.length === 0 ? (
              <View style={styles.emptyState}>
                <MaterialIcons color="#64748B" name="history" size={24} />
                <Text style={styles.emptyText}>No sheet rows added this session.</Text>
              </View>
            ) : (
              savedEntries.map((entry) => (
                <View key={`${entry.createdAt}-${entry.label}`} style={styles.historyItem}>
                  <View style={styles.historyIcon}>
                    <MaterialIcons color="#0F766E" name="table-rows" size={20} />
                  </View>
                  <View style={styles.historyCopy}>
                    <Text numberOfLines={1} style={styles.historyTitle}>
                      {entry.label}
                    </Text>
                    <Text numberOfLines={1} style={styles.historyMeta}>
                      {entry.appendResult.updates?.updatedRange ?? sheetConfig.range} - {formatResult(entry.result)}
                    </Text>
                  </View>
                </View>
              ))
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  keyboardView: {
    flex: 1,
  },
  content: {
    gap: 18,
    padding: 20,
    paddingBottom: 36,
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  eyebrow: {
    color: '#0F766E',
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0,
    textTransform: 'uppercase',
  },
  title: {
    color: '#111827',
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: 0,
    lineHeight: 38,
  },
  iconButton: {
    alignItems: 'center',
    backgroundColor: '#E0ECFF',
    borderRadius: 8,
    height: 48,
    justifyContent: 'center',
    width: 48,
  },
  iconButtonConnected: {
    backgroundColor: '#0F766E',
  },
  statusRow: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: '#E2E8F0',
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  statusDot: {
    backgroundColor: '#F59E0B',
    borderRadius: 5,
    height: 10,
    width: 10,
  },
  statusDotConnected: {
    backgroundColor: '#0F766E',
  },
  statusText: {
    color: '#334155',
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
  },
  formPanel: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E2E8F0',
    borderRadius: 8,
    borderWidth: 1,
    gap: 12,
    padding: 16,
  },
  inputLabel: {
    color: '#475569',
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0,
  },
  textInput: {
    backgroundColor: '#F8FAFC',
    borderColor: '#CBD5E1',
    borderRadius: 8,
    borderWidth: 1,
    color: '#0F172A',
    fontSize: 16,
    minHeight: 48,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  numberGrid: {
    flexDirection: 'row',
    gap: 12,
  },
  numberField: {
    flex: 1,
    gap: 8,
    minWidth: 0,
  },
  numberInput: {
    backgroundColor: '#F8FAFC',
    borderColor: '#CBD5E1',
    borderRadius: 8,
    borderWidth: 1,
    color: '#0F172A',
    fontSize: 22,
    fontWeight: '700',
    height: 56,
    paddingHorizontal: 12,
  },
  operationRow: {
    flexDirection: 'row',
    gap: 10,
  },
  operationButton: {
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    borderColor: '#CBD5E1',
    borderRadius: 8,
    borderWidth: 1,
    flex: 1,
    height: 48,
    justifyContent: 'center',
  },
  operationButtonSelected: {
    backgroundColor: '#111827',
    borderColor: '#111827',
  },
  operationSymbol: {
    color: '#334155',
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: 0,
    lineHeight: 28,
  },
  operationSymbolSelected: {
    color: '#FFFFFF',
  },
  resultPanel: {
    backgroundColor: '#ECFDF5',
    borderColor: '#99F6E4',
    borderRadius: 8,
    borderWidth: 1,
    padding: 16,
  },
  resultLabel: {
    color: '#0F766E',
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0,
    textTransform: 'uppercase',
  },
  resultValue: {
    color: '#0F172A',
    fontSize: 40,
    fontWeight: '900',
    letterSpacing: 0,
    lineHeight: 46,
    marginTop: 4,
  },
  noteInput: {
    minHeight: 92,
    textAlignVertical: 'top',
  },
  saveButton: {
    alignItems: 'center',
    backgroundColor: '#1D4ED8',
    borderRadius: 8,
    flexDirection: 'row',
    gap: 8,
    height: 52,
    justifyContent: 'center',
    marginTop: 4,
  },
  saveButtonDisabled: {
    backgroundColor: '#94A3B8',
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 0,
  },
  historySection: {
    gap: 10,
  },
  sectionTitle: {
    color: '#111827',
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: 0,
  },
  emptyState: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: '#E2E8F0',
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 10,
    minHeight: 60,
    padding: 14,
  },
  emptyText: {
    color: '#64748B',
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
  },
  historyItem: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: '#E2E8F0',
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 12,
    minHeight: 66,
    padding: 12,
  },
  historyIcon: {
    alignItems: 'center',
    backgroundColor: '#CCFBF1',
    borderRadius: 8,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  historyCopy: {
    flex: 1,
    minWidth: 0,
  },
  historyTitle: {
    color: '#0F172A',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 0,
  },
  historyMeta: {
    color: '#64748B',
    fontSize: 13,
    lineHeight: 18,
    marginTop: 2,
  },
  pressed: {
    opacity: 0.72,
  },
});
