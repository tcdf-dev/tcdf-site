/* TCDF site behaviour: mobile nav, Google Sheets (published CSV) metrics + updates feed, form embed. */
(function () {
  "use strict";
  var cfg = window.TCDF_CONFIG || {};

  /* ---------- helpers ---------- */
  function $(id) { return document.getElementById(id); }

  // RFC 4180 CSV parser (handles quotes, commas and newlines inside quotes).
  function parseCSV(text) {
    var rows = [], row = [], field = "", i = 0, q = false, c;
    text = text.replace(/^\uFEFF/, "");
    while (i < text.length) {
      c = text[i];
      if (q) {
        if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else q = false; }
        else field += c;
      } else if (c === '"') q = true;
      else if (c === ",") { row.push(field); field = ""; }
      else if (c === "\n" || c === "\r") {
        if (c === "\r" && text[i + 1] === "\n") i++;
        row.push(field); rows.push(row); row = []; field = "";
      } else field += c;
      i++;
    }
    if (field !== "" || row.length) { row.push(field); rows.push(row); }
    return rows.filter(function (r) { return r.some(function (v) { return v.trim() !== ""; }); });
  }

  // Rows → objects keyed by normalised header ("Total_Members" → "total_members").
  function toObjects(rows) {
    if (!rows.length) return [];
    var keys = rows[0].map(function (h) { return h.trim().toLowerCase().replace(/[\s-]+/g, "_"); });
    return rows.slice(1).map(function (r) {
      var o = {};
      keys.forEach(function (k, j) { o[k] = (r[j] || "").trim(); });
      return o;
    });
  }

  function fetchCSV(url) {
    var sep = url.indexOf("?") === -1 ? "?" : "&";
    var bust = /^https?:/.test(url) ? sep + "_=" + Date.now() : "";
    return fetch(url + bust, { cache: "no-store" }).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.text();
    }).then(function (t) {
      if (/^\s*</.test(t)) throw new Error("Not CSV (is the tab published as CSV?)");
      return toObjects(parseCSV(t));
    });
  }

  function source(liveKey, sampleKey) {
    return cfg[liveKey] ? { url: cfg[liveKey], sample: false } : { url: cfg[sampleKey], sample: true };
  }

  function toNumber(v) {
    var n = parseFloat(String(v).replace(/[^\d.\-]/g, ""));
    return isFinite(n) ? n : null;
  }

  var MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
  // Accepts YYYY-MM-DD, DD/MM/YYYY, DD-MM-YYYY, "5 Jan 2026", "Jan 5, 2026". Day-first for numeric dates (India).
  function parseDate(s) {
    s = String(s || "").trim();
    var m;
    if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return new Date(+m[1], m[2] - 1, +m[3]);
    if ((m = s.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})/))) return new Date(+m[3], m[2] - 1, +m[1]);
    if ((m = s.match(/^(\d{1,2})\s+([A-Za-z]{3})[a-z]*,?\s+(\d{4})/)) && MONTHS[m[2].toLowerCase()] !== undefined)
      return new Date(+m[3], MONTHS[m[2].toLowerCase()], +m[1]);
    if ((m = s.match(/^([A-Za-z]{3})[a-z]*\s+(\d{1,2}),?\s+(\d{4})/)) && MONTHS[m[1].toLowerCase()] !== undefined)
      return new Date(+m[3], MONTHS[m[1].toLowerCase()], +m[2]);
    return null;
  }
  function fmtDate(d, raw) {
    return d ? d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : (raw || "—");
  }

  function safeURL(u) {
    try { var x = new URL(u); return (x.protocol === "https:" || x.protocol === "http:") ? x.href : null; }
    catch (e) { return null; }
  }

  function el(tag, attrs, text) {
    var e = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    if (text != null) e.textContent = text;
    return e;
  }

  /* ---------- mobile nav ---------- */
  var toggle = document.querySelector(".nav-toggle"), nav = $("site-nav");
  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      var open = nav.classList.toggle("open");
      toggle.setAttribute("aria-expanded", String(open));
    });
    nav.addEventListener("click", function (e) {
      if (e.target.tagName === "A") { nav.classList.remove("open"); toggle.setAttribute("aria-expanded", "false"); }
    });
  }
  $("year").textContent = new Date().getFullYear();

  /* ---------- tracker metrics ---------- */
  (function () {
    var src = source("METRICS_CSV", "SAMPLE_METRICS_CSV");
    if (!src.url) return;
    fetchCSV(src.url).then(function (rows) {
      // Supports either a header row (Total_Members, Total_Claimed_Amount, Last_Updated_Date) with one value row,
      // or a two-column Field | Value layout.
      var rec = rows[0] || {};
      if (rec.field !== undefined) {
        var kv = {};
        rows.forEach(function (r) { kv[(r.field || "").toLowerCase().replace(/\s+/g, "_")] = r.value; });
        rec = kv;
      }
      var members = toNumber(rec.total_members);
      var amount = toNumber(rec.total_claimed_amount);
      $("m-members").textContent = members == null ? "—" : Math.round(members).toLocaleString("en-IN");
      $("m-amount").textContent = amount == null ? "—" :
        new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(amount);
      $("m-updated").textContent = fmtDate(parseDate(rec.last_updated_date), rec.last_updated_date);
      if (src.sample) { var f = $("m-flag"); f.textContent = "Sample data"; f.hidden = false; }
    }).catch(function (err) {
      $("m-updated").textContent = "unavailable";
      console.warn("TCDF metrics:", err);
    });
  })();

  /* ---------- updates feed ---------- */
  (function () {
    var src = source("UPDATES_CSV", "SAMPLE_UPDATES_CSV");
    var feed = $("u-feed"), filters = $("u-filters");
    if (!src.url) { feed.innerHTML = ""; feed.appendChild(el("li", { "class": "feed-empty" }, "No updates yet.")); return; }

    fetchCSV(src.url).then(function (rows) {
      var items = rows.filter(function (r) { return r.title; }).map(function (r, i) {
        return { d: parseDate(r.date), raw: r.date, cat: r.category || "Forum Notice", title: r.title,
                 summary: r.summary, link: safeURL(r.reference_link), i: i };
      });
      // Newest first; undated rows keep sheet order after dated ones.
      items.sort(function (a, b) {
        if (a.d && b.d) return b.d - a.d || a.i - b.i;
        if (a.d) return -1; if (b.d) return 1; return a.i - b.i;
      });

      function render(cat) {
        feed.innerHTML = "";
        var shown = items.filter(function (it) { return !cat || it.cat === cat; });
        if (!shown.length) { feed.appendChild(el("li", { "class": "feed-empty" }, "No updates yet.")); return; }
        shown.forEach(function (it) {
          var li = el("li"), box = el("article", { "class": "feed-item" }), meta = el("div", { "class": "feed-meta" });
          var t = el("time", it.d ? { datetime: it.d.toISOString().slice(0, 10) } : null, fmtDate(it.d, it.raw));
          meta.appendChild(t);
          meta.appendChild(el("span", { "class": "tag", "data-cat": it.cat.toLowerCase() }, it.cat));
          box.appendChild(meta);
          box.appendChild(el("h3", null, it.title));
          if (it.summary) box.appendChild(el("p", null, it.summary));
          if (it.link) {
            var a = el("a", { "class": "ref", href: it.link, target: "_blank", rel: "noopener nofollow" }, "View reference →");
            box.appendChild(a);
          }
          li.appendChild(box); feed.appendChild(li);
        });
      }

      var cats = [];
      items.forEach(function (it) { if (cats.indexOf(it.cat) === -1) cats.push(it.cat); });
      if (cats.length > 1) {
        [""].concat(cats).forEach(function (c) {
          var b = el("button", { type: "button", "aria-pressed": c === "" ? "true" : "false" }, c || "All");
          b.addEventListener("click", function () {
            Array.prototype.forEach.call(filters.children, function (x) { x.setAttribute("aria-pressed", "false"); });
            b.setAttribute("aria-pressed", "true");
            render(c);
          });
          filters.appendChild(b);
        });
      }
      if (src.sample) filters.appendChild(el("span", { "class": "data-flag" }, "Sample data"));
      render("");
    }).catch(function (err) {
      feed.innerHTML = "";
      feed.appendChild(el("li", { "class": "feed-empty" }, "Updates are temporarily unavailable."));
      console.warn("TCDF updates:", err);
    });
  })();

  /* ---------- verification form ---------- */
  (function () {
    var link = $("form-link"), frame = $("form-frame");
    var url = safeURL(cfg.FORM_URL || ""), embed = safeURL(cfg.FORM_EMBED_URL || "");
    if (url) link.href = url;
    else { link.setAttribute("aria-disabled", "true"); link.removeAttribute("href"); link.textContent = "Verification form — coming soon"; }
    if (embed) {
      frame.innerHTML = "";
      frame.appendChild(el("iframe", { src: embed, title: "Depositor verification form", loading: "lazy" }));
    }
  })();

  /* ---------- highlight current section in nav ---------- */
  if ("IntersectionObserver" in window && nav) {
    var links = {};
    Array.prototype.forEach.call(nav.querySelectorAll("a[href^='#']"), function (a) { links[a.getAttribute("href").slice(1)] = a; });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting && links[e.target.id]) {
          Object.keys(links).forEach(function (k) { links[k].removeAttribute("aria-current"); });
          links[e.target.id].setAttribute("aria-current", "true");
        }
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    Object.keys(links).forEach(function (id) { var s = $(id); if (s) io.observe(s); });
  }
})();
