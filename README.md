# Obsidian Multi-Quote Clipper

Chrome/Edge (Manifest V3) extension for collecting multiple quotes into an Obsidian-ready markdown note.

## Features
- Select text and press Ctrl+C to capture it into the workspace.
- Highlights captured text on the page and lets you jump back to it.
- Side Panel workspace with editable note title, per-clip tags, and markdown preview.
- Markdown export with YAML frontmatter and annotations.
- Save to disk or open directly in Obsidian via URI.

## Install (Unpacked)
1. Open `chrome://extensions` (or `edge://extensions`).
2. Enable "Developer mode".
3. Click "Load unpacked" and select this folder.

## How To Use
1. Open a page (not `chrome://`, `edge://`, Web Store, or PDF).
2. Select text and press Ctrl+C to capture it.
3. Open the side panel from the extension icon to manage clips.
4. Add tags per clip if needed.
5. Export with "Save to Vault" or "Open in Obsidian".

## Markdown Output
- Frontmatter includes: `title`, `date`, and `tags` (default: `ai_shots`).
- Each clip is a bullet list.
- Each line break becomes a new bullet.
- Annotations are listed at the bottom under `## Annotations`.

## Obsidian Integration
The "Open in Obsidian" button uses:
`obsidian://new?vault=main&file=/NOTE_NAME.md&content=...`

Change vault/path in `sidepanel.js`:
- `OBSIDIAN_VAULT`
- `OBSIDIAN_PATH`

## Notes
- Some sites restrict content script injection; if you cannot capture text, try another page.
- The side panel can auto-open for `chatgpt.com` and `gemini.com` (configured in `background.js`).

## Files
- `manifest.json` - MV3 manifest and permissions
- `content.js` - selection capture and highlighting
- `sidepanel.html` - UI
- `sidepanel.js` - state, markdown, and actions
- `background.js` - side panel behavior
