---
name: google-workspace
description: Access Google Docs and Sheets to read/write documents and data. Requires GOOGLE_API_KEY or service account credentials.
---

# Google Workspace Skill

This skill provides access to Google Docs and Google Sheets.

## Prerequisites

- `GOOGLE_SERVICE_ACCOUNT_JSON` environment variable containing the full JSON key of a service account with access to the target Docs/Sheets.
- OR valid OAuth token (more complex to handle in headless). Service Account is recommended for bot armies.

## Scripts

### Google Docs

- `read_doc.js <documentId>`: Reads the full text of a Google Doc.
- `write_doc.js <documentId> <text>`: Appends text to a Google Doc.

### Google Sheets

- `read_sheet.js <spreadsheetId> <range>`: Reads values from a range (e.g. "Sheet1!A1:C10").
- `write_sheet.js <spreadsheetId> <range> <value1,value2,...>`: Writes a row of values to the specified range/sheet.

## Usage Examples

```bash
# Read a thesis
node /root/clawd/skills/google-workspace/scripts/read_doc.js 1AbCdEfGhIjK
```
