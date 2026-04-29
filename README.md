# MyTestApp

MyTestApp is an Expo React Native calculator that appends each saved calculation as a new row in a Google Sheet.

## Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create a local environment file:

   ```bash
   copy .env.example .env
   ```

3. Add your Google OAuth client ID and Google Sheet details to `.env`.

   ```bash
   EXPO_PUBLIC_GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
   EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID=
   EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID=
   EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=
   EXPO_PUBLIC_GOOGLE_SHEETS_SPREADSHEET_ID=your-spreadsheet-id
   EXPO_PUBLIC_GOOGLE_SHEETS_RANGE=Sheet1!A:G
   ```

   The spreadsheet ID is the long ID in a Google Sheet URL:

   ```text
   https://docs.google.com/spreadsheets/d/SPREADSHEET_ID/edit
   ```

4. In Google Cloud, enable the Google Sheets API for the same project and allow this OAuth scope:

   ```text
   https://www.googleapis.com/auth/spreadsheets
   ```

5. Add headers to row 1 of your sheet:

   ```text
   Created At | Label | First Value | Operator | Second Value | Result | Note
   ```

6. Start the app:

   ```bash
   npm run web
   ```

## Row Shape

Each save appends one row:

```text
Created At, Label, First Value, Operator, Second Value, Result, Note
```
