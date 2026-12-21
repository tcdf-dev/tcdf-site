/*
 * TCDF site settings — the only file an admin may need to edit.
 *
 * METRICS_CSV / UPDATES_CSV: the "Publish to web" CSV links of the two Sheet tabs
 *   (File → Share → Publish to web → choose the tab → Comma-separated values → Publish).
 *   Until they are set, the site shows the local sample files in /data, marked "Sample data".
 * FORM_URL: the Google Form's share link (Send → link icon).
 * FORM_EMBED_URL: the Form's embed link (Send → <> icon → copy the src="..." value).
 */
window.TCDF_CONFIG = {
  METRICS_CSV: "",
  UPDATES_CSV: "",
  FORM_URL: "https://docs.google.com/forms/d/e/1FAIpQLSeImGSDAcx1TsQpf-mwZ2Ft-pTnSNEG8tqwxilyBKpPr3i_Og/viewform",
  FORM_EMBED_URL: "https://docs.google.com/forms/d/e/1FAIpQLSeImGSDAcx1TsQpf-mwZ2Ft-pTnSNEG8tqwxilyBKpPr3i_Og/viewform?embedded=true",

  SAMPLE_METRICS_CSV: "data/sample-tracker-metrics.csv",
  SAMPLE_UPDATES_CSV: "data/sample-forum-updates.csv"
};
