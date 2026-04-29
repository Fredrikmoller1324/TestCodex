import { GoogleSheetConfig } from '@/constants/google-sheets';

export type CalculatorOperator = 'add' | 'subtract' | 'multiply' | 'divide';

export type CalculatorEntry = {
  createdAt: string;
  label: string;
  leftValue: number;
  operator: CalculatorOperator;
  rightValue: number;
  result: number;
  note: string;
};

export type SheetsAppendResult = {
  spreadsheetId: string;
  tableRange?: string;
  updates?: {
    spreadsheetId?: string;
    updatedRange?: string;
    updatedRows?: number;
    updatedColumns?: number;
    updatedCells?: number;
  };
};

const SHEETS_API_BASE_URL = 'https://sheets.googleapis.com/v4/spreadsheets';

function buildAppendUrl(spreadsheetId: string, range: string) {
  const encodedSpreadsheetId = encodeURIComponent(spreadsheetId);
  const encodedRange = encodeURIComponent(range);
  const query = new URLSearchParams({
    valueInputOption: 'USER_ENTERED',
    insertDataOption: 'INSERT_ROWS',
    includeValuesInResponse: 'true',
  });

  return `${SHEETS_API_BASE_URL}/${encodedSpreadsheetId}/values/${encodedRange}:append?${query}`;
}

function toSheetRow(entry: CalculatorEntry) {
  return [
    entry.createdAt,
    entry.label,
    entry.leftValue,
    entry.operator,
    entry.rightValue,
    entry.result,
    entry.note,
  ];
}

export async function appendCalculatorEntryToSheet(
  accessToken: string,
  sheetConfig: GoogleSheetConfig,
  entry: CalculatorEntry
): Promise<SheetsAppendResult> {
  if (!sheetConfig.spreadsheetId) {
    throw new Error('Missing Google Sheets spreadsheet ID.');
  }

  const response = await fetch(buildAppendUrl(sheetConfig.spreadsheetId, sheetConfig.range), {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      majorDimension: 'ROWS',
      values: [toSheetRow(entry)],
    }),
  });

  const responseText = await response.text();

  if (!response.ok) {
    let message = 'Google Sheets rejected the row append.';

    try {
      const parsed = JSON.parse(responseText) as {
        error?: { message?: string; status?: string };
      };
      message = parsed.error?.message ?? parsed.error?.status ?? message;
    } catch {
      if (responseText) {
        message = responseText;
      }
    }

    throw new Error(message);
  }

  return JSON.parse(responseText) as SheetsAppendResult;
}
