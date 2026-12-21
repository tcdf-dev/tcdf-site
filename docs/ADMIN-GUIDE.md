# TCDF website — admin guide

All text on the website comes from the Google Sheet **TCDF Website Data** in the TCDF Google account. Nobody needs to touch code.

## Updating the website

1. Open **TCDF Website Data** while signed in as the TCDF account.
2. Edit any tab. The **Instructions** tab explains every tab and column.
3. Menu **TCDF Website → Publish to website**. The site updates in about 1–2 minutes.

Before publishing, the script checks the wording rules and refuses to publish if a banned word (scam, fraud, fraudster, cheat, ponzi, criminal) appears anywhere. **Check content (no publish)** runs the same check without publishing.

## Tabs

| Tab | What it controls |
|---|---|
| Site | Title, top notice, intro, hero buttons, footer, form links, contact email |
| Sections | Menu and section order, headings, intros, show/hide |
| Who_We_Are, Why_The_Forum, Corporate_Registry, Legal_Framework, Claims_Tracker, Updates, Contact | The body of each section, as rows of `Type | Heading | Text` |
| Entities, Licensing, Portals | Tables shown inside sections |
| Tracker_Metrics | Member count, claimed amount, last-updated date |
| Forum_Updates | The updates feed |

**Everything in every tab except Instructions is public.** Never put member data or internal notes in the Sheet.

## How publishing works

The Apps Script in the Sheet (source: `apps-script/Code.gs`) turns every tab into one file, `data/content.json`, and commits it to the GitHub repository `tcdf-dev/tcdf-site` as tcdf-dev. GitHub Pages then rebuilds the site. Every publish is a commit, so earlier versions can always be recovered from the repository history.

The script uses a fine-grained GitHub token limited to this one repository (Contents: read and write). It is stored in the script's private properties, never in a cell. To replace it: **TCDF Website → Set GitHub token**. Tokens expire; when publishing reports error 401, create a new token (GitHub → tcdf-dev → Settings → Developer settings → Fine-grained tokens) and set it again.

## Undo

**TCDF Website → Load current website into this Sheet** overwrites the tabs with what is live. To go back further, restore an older `data/content.json` from the GitHub history.

## Verification form

The Google Form **TCDF Depositor Verification** (TCDF account) collects name, WhatsApp number and the CoP PDF. Uploaded PDFs go to the private Drive folder "TCDF Depositor Verification (File responses)". Keep that folder's sharing set to Restricted.
