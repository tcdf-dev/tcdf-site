/* TCDF site: renders every section from data/content.json (published from the TCDF Google Sheet). */
(function () {
  "use strict";

  /* ---------- helpers ---------- */
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function safeURL(u) {
    u = String(u || "").trim();
    if (/^#[\w-]+$/.test(u)) return u;
    if (/^mailto:[^\s"<>]+$/i.test(u)) return u;
    try { var x = new URL(u); return (x.protocol === "https:" || x.protocol === "http:") ? x.href : null; }
    catch (e) { return null; }
  }
  // Minimal, safe markup for Sheet text: **bold**, *italic*, [label](link), line breaks.
  function md(s) {
    var h = esc(s);
    h = h.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, function (m, label, url) {
      var u = safeURL(url.replace(/&amp;/g, "&"));
      if (!u) return label;
      var ext = /^https?:/.test(u);
      return '<a href="' + esc(u) + '"' + (ext ? ' target="_blank" rel="noopener nofollow"' : "") + ">" + label + "</a>";
    });
    h = h.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/(^|[^*])\*([^*\s][^*]*)\*/g, "$1<em>$2</em>");
    return h.replace(/\n/g, "<br>");
  }
  function key(h) { return String(h).trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, ""); }
  // 2-D array (header first) → array of objects keyed by normalised header.
  function rows(table) {
    if (!table || !table.length) return [];
    var keys = table[0].map(key);
    return table.slice(1).filter(function (r) { return r.some(function (v) { return String(v).trim() !== ""; }); })
      .map(function (r) { var o = {}; keys.forEach(function (k, i) { o[k] = String(r[i] == null ? "" : r[i]).trim(); }); return o; });
  }
  function toNumber(v) { var n = parseFloat(String(v).replace(/[^\d.\-]/g, "")); return isFinite(n) ? n : null; }
  var MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
  function parseDate(s) {
    s = String(s || "").trim(); var m;
    if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return new Date(+m[1], m[2] - 1, +m[3]);
    if ((m = s.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})/))) return new Date(+m[3], m[2] - 1, +m[1]);
    if ((m = s.match(/^(\d{1,2})\s+([A-Za-z]{3})[a-z]*,?\s+(\d{4})/)) && MONTHS[m[2].toLowerCase()] != null) return new Date(+m[3], MONTHS[m[2].toLowerCase()], +m[1]);
    if ((m = s.match(/^([A-Za-z]{3})[a-z]*\s+(\d{1,2}),?\s+(\d{4})/)) && MONTHS[m[1].toLowerCase()] != null) return new Date(+m[3], MONTHS[m[1].toLowerCase()], +m[2]);
    return null;
  }
  function fmtDate(d, raw) { return d ? d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : esc(raw || "—"); }

  /* ---------- data ---------- */
  var C = {}, S = {};

  function table(name) {
    var t = rows(C[name]);
    if (!t.length) return null;
    var cols = C[name][0];
    var wrap = el("div", "table-scroll");
    wrap.tabIndex = 0; wrap.setAttribute("role", "region"); wrap.setAttribute("aria-label", name.replace(/_/g, " "));
    var tb = el("table", "t-" + key(name));
    var head = "<thead><tr>" + cols.filter(function (c) { return key(c) !== "link"; }).map(function (c) { return '<th scope="col">' + esc(c) + "</th>"; }).join("") + "</tr></thead>";
    var body = t.map(function (r) {
      var keys = cols.map(key), link = safeURL(r.link || "");
      return "<tr>" + keys.filter(function (k) { return k !== "link"; }).map(function (k, i) {
        var v = r[k] || "";
        if (i === 0 && link) v = '<a href="' + esc(link) + '" target="_blank" rel="noopener">' + esc(v) + '</a><br><span class="mono small">' + esc(link.replace(/^https?:\/\//, "").replace(/\/$/, "")) + "</span>";
        else if (/cin|llpin|helpline/.test(k)) v = '<span class="mono">' + (esc(v) || "—") + "</span>";
        else v = md(v);
        return (i === 0 ? '<th scope="row">' : "<td>") + v + (i === 0 ? "</th>" : "</td>");
      }).join("") + "</tr>";
    }).join("");
    tb.innerHTML = head + "<tbody>" + body + "</tbody>";
    wrap.appendChild(tb);
    return wrap;
  }

  function metrics(labelMembers, labelAmount) {
    var m = rows(C.Tracker_Metrics)[0] || {};
    var members = toNumber(m.total_members), amount = toNumber(m.total_claimed_amount);
    var frag = document.createDocumentFragment();
    var box = el("div", "metrics");
    box.innerHTML =
      '<div class="metric"><p class="metric-label">' + esc(labelMembers) + '</p><p class="metric-value">' +
      (members == null ? "—" : Math.round(members).toLocaleString("en-IN")) + "</p></div>" +
      '<div class="metric"><p class="metric-label">' + esc(labelAmount) + '</p><p class="metric-value">' +
      (amount == null ? "—" : new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(amount)) + "</p></div>";
    frag.appendChild(box);
    frag.appendChild(el("p", "updated", esc(S.last_updated_label || "Last updated:") + " " + fmtDate(parseDate(m.last_updated_date), m.last_updated_date)));
    return frag;
  }

  function updatesFeed(emptyText) {
    var wrap = el("div");
    var filters = el("div", "filters"); filters.setAttribute("role", "group"); filters.setAttribute("aria-label", "Filter updates by category");
    var feed = el("ol", "feed");
    var items = rows(C.Forum_Updates).filter(function (r) { return r.title; }).map(function (r, i) {
      return { d: parseDate(r.date), raw: r.date, cat: r.category || "Forum Notice", title: r.title, summary: r.summary, link: safeURL(r.reference_link), i: i };
    }).sort(function (a, b) {
      if (a.d && b.d) return b.d - a.d || a.i - b.i;
      if (a.d) return -1; if (b.d) return 1; return a.i - b.i;
    });
    function render(cat) {
      feed.innerHTML = "";
      var shown = items.filter(function (it) { return !cat || it.cat === cat; });
      if (!shown.length) { feed.appendChild(el("li", "feed-empty", esc(emptyText || "No updates yet."))); return; }
      shown.forEach(function (it) {
        var li = el("li");
        li.innerHTML = '<article class="feed-item"><div class="feed-meta"><time' + (it.d ? ' datetime="' + it.d.toISOString().slice(0, 10) + '"' : "") + ">" +
          fmtDate(it.d, it.raw) + '</time><span class="tag" data-cat="' + esc(it.cat.toLowerCase()) + '">' + esc(it.cat) + "</span></div><h3>" +
          esc(it.title) + "</h3>" + (it.summary ? "<p>" + md(it.summary) + "</p>" : "") +
          (it.link ? '<a class="ref" href="' + esc(it.link) + '" target="_blank" rel="noopener nofollow">View reference →</a>' : "") + "</article>";
        feed.appendChild(li);
      });
    }
    var cats = [];
    items.forEach(function (it) { if (cats.indexOf(it.cat) === -1) cats.push(it.cat); });
    if (cats.length > 1) {
      [""].concat(cats).forEach(function (c) {
        var b = el("button", null, esc(c || "All")); b.type = "button"; b.setAttribute("aria-pressed", c ? "false" : "true");
        b.addEventListener("click", function () {
          Array.prototype.forEach.call(filters.children, function (x) { x.setAttribute("aria-pressed", "false"); });
          b.setAttribute("aria-pressed", "true"); render(c);
        });
        filters.appendChild(b);
      });
      wrap.appendChild(filters);
    }
    wrap.appendChild(feed);
    render("");
    return wrap;
  }

  // Turns a Type | Heading | Text block list into DOM.
  function blocks(list) {
    var root = el("div"), target = root, cols = null, acc = null, group = null, groupType = null;
    function container() { return acc || target; }
    function closeGroup() { group = null; groupType = null; }
    function add(node) { closeGroup(); container().appendChild(node); }
    function grouped(type, cls, tag) {
      if (groupType !== type) { var g = el(tag || "div", cls); container().appendChild(g); group = g; groupType = type; }
      return group;
    }
    list.forEach(function (b) {
      var t = key(b.type), h = b.heading || "", x = b.text || "";
      switch (t) {
        case "heading": add(el("h3", null, md(h || x))); break;
        case "paragraph": add(el("p", null, md(x))); break;
        case "bullet": grouped("bullet", "ticks", "ul").appendChild(el("li", null, md(x || h))); break;
        case "callout": add(el("div", "callout", (h ? "<h3>" + md(h) + "</h3>" : "") + "<p>" + md(x) + "</p>")); break;
        case "fact": add(el("p", "fact", md(x))); break;
        case "notice": add(el("p", "form-notice", md(x))); break;
        case "source": add(el("p", "source", md(x))); break;
        case "disclaimer": grouped("disclaimer", "disclaimers").appendChild(el("p", null, (h ? "<strong>" + md(h) + "</strong> " : "") + md(x))); break;
        case "card": case "card_muted":
          grouped("card", "cards").appendChild(el("article", "card" + (t === "card_muted" ? " card-muted" : ""), (h ? "<h3>" + md(h) + "</h3>" : "") + "<p>" + md(x) + "</p>"));
          break;
        case "table": var tbl = table(x.trim()); if (tbl) add(tbl); break;
        case "metrics": add(metrics(h || "Total enrolled members", x || "Total claimed amount (INR)")); break;
        case "updates_feed": add(updatesFeed(x)); break;
        case "button": {
          var u = safeURL(x); if (u) add(el("p", null, '<a class="btn btn-primary" href="' + esc(u) + '"' + (/^https?:/.test(u) ? ' target="_blank" rel="noopener"' : "") + ">" + esc(h) + "</a>"));
          break;
        }
        case "form_button": {
          var fu = safeURL(S.form_url);
          add(el("p", null, fu ? '<a class="btn btn-primary" href="' + esc(fu) + '" target="_blank" rel="noopener">' + esc(h || "Open the form") + "</a>"
                              : '<span class="btn btn-primary" aria-disabled="true">' + esc(h || "Form") + " — coming soon</span>"));
          break;
        }
        case "form_embed": {
          var fe = safeURL(S.form_embed_url), frame = el("div", "form-frame");
          if (fe) { var ifr = document.createElement("iframe"); ifr.src = fe; ifr.title = "Verification form"; ifr.loading = "lazy"; frame.appendChild(ifr); }
          else frame.appendChild(el("p", "form-placeholder", esc(x)));
          add(frame); break;
        }
        case "accordion": case "accordion_open": {
          closeGroup();
          var d = el("details", "accordion"); if (t === "accordion_open") d.open = true;
          d.appendChild(el("summary", null, md(h)));
          var body = el("div", "accordion-body"); d.appendChild(body);
          target.appendChild(d); acc = body; break;
        }
        case "end_accordion": closeGroup(); acc = null; break;
        case "column_break": {
          closeGroup(); acc = null;
          if (!cols) { cols = el("div", "grid-2"); var first = el("div"); while (root.firstChild && root.firstChild !== cols) first.appendChild(root.firstChild); cols.appendChild(first); root.appendChild(cols); }
          target = el("div"); cols.appendChild(target); break;
        }
        case "end_columns": closeGroup(); acc = null; cols = null; target = root; break;
        default: if (x || h) add(el("p", null, md(x || h)));
      }
    });
    return root;
  }

  function setText(id, html) { var e = $(id); if (e) e.innerHTML = html; }

  function render() {
    S = {};
    rows(C.Site).forEach(function (r) { if (r.key) S[r.key] = r.value; });

    if (S.site_title) document.title = S.site_title;
    if (S.meta_description) { var md_ = document.querySelector('meta[name="description"]'); if (md_) md_.content = S.meta_description; }
    setText("top-notice", (S.top_notice_title ? "<strong>" + esc(S.top_notice_title) + "</strong> — " : "") + md(S.top_notice_text || ""));
    setText("brand-short", esc(S.brand_short || "TCDF"));
    setText("brand-name", esc(S.brand_name || ""));
    setText("hero-eyebrow", esc(S.hero_eyebrow || ""));
    setText("hero-title", esc(S.hero_title || ""));
    setText("hero-text", md(S.hero_text || ""));
    var acts = $("hero-actions"); acts.innerHTML = "";
    [1, 2].forEach(function (n) {
      var lab = S["hero_button_" + n + "_label"], u = safeURL(S["hero_button_" + n + "_link"]);
      if (lab && u) acts.appendChild(el("a", "btn " + (n === 1 ? "btn-primary" : "btn-ghost"), esc(lab))).href = u;
    });
    setText("footer-notice", md(S.footer_notice || ""));
    setText("footer-text-1", md(S.footer_text_1 || ""));
    setText("footer-text-2", md(S.footer_text_2 || ""));
    setText("copyright", "© " + new Date().getFullYear() + " " + esc(S.footer_copyright || "") +
      (S.contact_email ? ' · <a href="mailto:' + esc(S.contact_email) + '">' + esc(S.contact_email) + "</a>" : ""));

    var nav = $("site-nav"), host = $("sections");
    nav.innerHTML = ""; host.innerHTML = "";
    var n = 0;
    rows(C.Sections).forEach(function (s) {
      if (!s.id || /^(false|no|0)$/i.test(s.show || "true")) return;
      n++;
      var a = el("a", s.id === S.nav_cta_section ? "nav-cta" : null, esc(s.nav_label || s.heading));
      a.href = "#" + s.id; nav.appendChild(a);
      var sec = el("section", "section" + (n % 2 === 0 ? " alt" : "")); sec.id = s.id;
      var w = el("div", "wrap");
      w.appendChild(el("p", "section-num", (n < 10 ? "0" : "") + n));
      var h2 = el("h2", null, md(s.heading || s.nav_label)); h2.id = "h-" + s.id; w.appendChild(h2);
      sec.setAttribute("aria-labelledby", h2.id);
      if (s.intro) w.appendChild(el("p", "section-intro", md(s.intro)));
      w.appendChild(blocks(rows(C[s.id])));
      sec.appendChild(w); host.appendChild(sec);
    });

    if (location.hash) { var t = document.getElementById(location.hash.slice(1)); if (t) t.scrollIntoView(); }
    wireNav();
  }

  function wireNav() {
    var toggle = document.querySelector(".nav-toggle"), nav = $("site-nav");
    toggle.onclick = function () { var o = nav.classList.toggle("open"); toggle.setAttribute("aria-expanded", String(o)); };
    nav.onclick = function (e) { if (e.target.tagName === "A") { nav.classList.remove("open"); toggle.setAttribute("aria-expanded", "false"); } };
    if (!("IntersectionObserver" in window)) return;
    var links = {};
    Array.prototype.forEach.call(nav.querySelectorAll("a"), function (a) { links[a.getAttribute("href").slice(1)] = a; });
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting && links[e.target.id]) {
          Object.keys(links).forEach(function (k) { links[k].removeAttribute("aria-current"); });
          links[e.target.id].setAttribute("aria-current", "true");
        }
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    Object.keys(links).forEach(function (id) { var s = $(id); if (s) io.observe(s); });
  }

  fetch("data/content.json?v=" + Date.now(), { cache: "no-store" })
    .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
    .then(function (data) { C = data; render(); })
    .catch(function (err) {
      $("sections").innerHTML = '<div class="wrap section"><p>The website content could not be loaded. Please try again shortly.</p></div>';
      console.warn("TCDF content:", err);
    });
})();
