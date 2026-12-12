# Mini Claude for Google Docs

A chat sidebar inside Google Docs. It can read your selection or the whole doc, and insert or replace text with its replies.

## Install (about 3 minutes)
1. Open your Google Doc → **Extensions → Apps Script**.
2. Replace the contents of `Code.gs` with this folder's `Code.gs`.
3. Add an HTML file named `Sidebar` (File `+` → HTML) and paste `Sidebar.html`.
4. Project Settings (gear) → tick **Show "appsscript.json" manifest file**, then paste `appsscript.json` over it.
5. Save, then reload the Google Doc. A **Claude** menu appears.
6. **Claude → Set API key** and paste a key from https://console.anthropic.com. (First run asks you to authorize.)
7. **Claude → Open assistant**.

## Notes
- Your key is stored in your user properties, visible only to you, not to people you share the doc with.
- Default model is `claude-haiku-5-5` (fast/cheap). Change `MODEL` in `Code.gs` to `claude-sonnet-5-5` for more power.
- Replies are plain text so they paste cleanly. Doc text is sent to Anthropic only when you pick a context option.
