import { Platform } from 'react-native';

export const GOOGLE_SHEETS_SCOPES = [
  'openid',
  'https://www.googleapis.com/auth/userinfo.profile',
  'https://www.googleapis.com/auth/userinfo.email',
  'https://www.googleapis.com/auth/spreadsheets',
];

export const GOOGLE_CLIENT_ID_PLACEHOLDER = 'missing-google-oauth-client-id';
export const DEFAULT_GOOGLE_SHEETS_RANGE = 'Sheet1!A:G';

export type GoogleClientIdConfig = {
  clientId: string;
  iosClientId?: string;
  androidClientId?: string;
  webClientId?: string;
};

export type GoogleSheetConfig = {
  spreadsheetId: string | null;
  range: string;
};

const clean = (value: string | undefined) => {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
};

export function getGoogleClientIdConfig(): GoogleClientIdConfig {
  const clientId = clean(process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID);
  const iosClientId = clean(process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID);
  const androidClientId = clean(process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID);
  const webClientId = clean(process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID);

  return {
    clientId: clientId ?? GOOGLE_CLIENT_ID_PLACEHOLDER,
    iosClientId,
    androidClientId,
    webClientId,
  };
}

export function getGoogleSheetConfig(): GoogleSheetConfig {
  return {
    spreadsheetId: clean(process.env.EXPO_PUBLIC_GOOGLE_SHEETS_SPREADSHEET_ID) ?? null,
    range: clean(process.env.EXPO_PUBLIC_GOOGLE_SHEETS_RANGE) ?? DEFAULT_GOOGLE_SHEETS_RANGE,
  };
}

export function hasGoogleClientIdForPlatform() {
  const sharedClientId = clean(process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID);
  const platformClientId = Platform.select({
    ios: clean(process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID),
    android: clean(process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID),
    web: clean(process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID),
    default: sharedClientId,
  });

  return Boolean(platformClientId ?? sharedClientId);
}

export function hasGoogleSheetConfig() {
  return Boolean(clean(process.env.EXPO_PUBLIC_GOOGLE_SHEETS_SPREADSHEET_ID));
}
