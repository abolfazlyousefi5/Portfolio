(function () {
  "use strict";

  var LANG = (document.documentElement.lang || "fa").slice(0, 2).toLowerCase();
  var IS_EN = LANG === "en";
  var STR = {
    viewProject: IS_EN ? "View project" : "لینک پروژه"
  };

  function pick(obj, faKey, enKey) {
    if (IS_EN) {
      var en = obj[enKey];
      if (en && String(en).trim()) return en;
      return obj[faKey];
    }
    return obj[faKey];
  }

  var CACHE_KEY = "site-data-v2";
  var CACHE_TTL = 30 * 1000;   // ۳۰ ثانیه

  function readCache() {
    try {
      var raw = localStorage.getItem(CACHE_KEY);
      var o = raw ? JSON.parse(raw) : null;
      return o && o.data ? o : null;
    } catch (e) { return null; }
  }
  function writeCache(data) {
    try { localStorage.setItem(CACHE_KEY, JSON.stringify({ t: Date.now(), data: data })); } catch (e) {}
  }

  function loadData() {
    var ctrl = ("AbortController" in window) ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 10000);
    return fetch("data.json?t=" + Date.now(), {
      cache: "no-store",
      headers: { "Accept": "application/json" },
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (r) {
      clearTimeout(timer);
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    }).catch(function (e) { clearTimeout(timer); throw e; });
  }

  /* ---------- تنظیمات سایت ---------- */
  function applySite(s) {
    if (!s) return;

    var isHomePage = !!document.querySelector("#home");
    var title = pick(s, "site_title", "site_title_en");
    if (isHomePage && title) {
      document.title = title;
      var ogTitle = document.querySelector('meta[property="og:title"]');
      var twitterTitle = document.querySelector('meta[name="twitter:title"]');
      if (ogTitle) ogTitle.setAttribute("content", title);
      if (twitterTitle) twitterTitle.setAttribute("content", title);
    }

    var description = pick(s, "meta_description", "meta_description_en");
    var md = document.querySelector('meta[name="description"]');
    if (isHomePage && md && description) md.setAttribute("content", description);
    if (isHomePage && description) {
      var ogDescription = document.querySelector('meta[property="og:description"]');
      var twitterDescription = document.querySelector('meta[name="twitter:description"]');
      if (ogDescription) ogDescription.setAttribute("content", description);
      if (twitterDescription) twitterDescription.setAttribute("content", description);
    }

    var textNodes = document.querySelectorAll("[data-site-text]");
    textNodes.forEach(function (el) {
      var key = el.getAttribute("data-site-text");
      var val = s[key];
      if (val !== undefined && val !== null && String(val).trim()) el.textContent = val;
    });

    document.querySelectorAll("[data-site-stat]").forEach(function (el) {
      var key = el.getAttribute("data-site-stat") === "projects" ? "stat_projects" : "stat_months";
      var value = s[key];
      if (value === undefined || value === null || String(value).trim() === "") return;
      var rendered = String(value);
      if (IS_EN) rendered = rendered.replace(/[۰-۹]/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹".indexOf(d); });
      var child = el.querySelector("span");
      if (child) {
        for (var n = el.firstChild; n; n = n.nextSibling) {
          if (n.nodeType === 3) { n.nodeValue = rendered; return; }
        }
        el.insertBefore(document.createTextNode(rendered), child);
      } else {
        el.textContent = rendered + "+";
      }
    });

    var siteName = pick(s, "full_name", "full_name_en");
    if (siteName) {
      var nameEl = document.querySelector("header .site-name") ||
                   document.querySelector("header > div > div");
      if (nameEl) nameEl.textContent = siteName;
    }

    var typing = document.querySelector(".typing-effect");
    var typingSrc = pick(s, "typing_texts", "typing_texts_en");
    if (typing && typingSrc) {
      var lines = String(typingSrc).split("\n").map(function (x) { return x.trim(); }).filter(Boolean);
      if (lines.length) {
        var incoming = JSON.stringify(lines);
        if (typing.getAttribute("data-texts") !== incoming) {
          typing.setAttribute("data-texts", incoming);
          if (window.__typingRestart) window.__typingRestart(lines);
        }
      }
    }

    var techSrc = pick(s, "tech_line", "tech_line_en");
    var tech = techSrc ? String(techSrc).split("\n").map(function (x) { return x.trim(); }).filter(Boolean) : [];
    var techWrap = document.querySelector("[data-site-tech]");
    if (techWrap && tech.length) {
      var want = tech.join("|");
      if (techWrap.getAttribute("data-sig") !== want) {
        techWrap.setAttribute("data-sig", want);
        techWrap.textContent = "";
        tech.forEach(function (t, i) {
          var chip = document.createElement("span");
          chip.className = "hr-chip" + (i === 0 ? " hr-chip-featured" : "");
          chip.textContent = t;
          techWrap.appendChild(chip);
        });
      }
    }
    var legacyTechWrap = document.querySelector("#home .flex.space-x-6");
    if (legacyTechWrap && tech.length) {
      var legacySig = tech.join("|");
      if (legacyTechWrap.getAttribute("data-sig") !== legacySig) {
        legacyTechWrap.setAttribute("data-sig", legacySig);
        legacyTechWrap.textContent = "";
        tech.forEach(function (t) {
          var span = document.createElement("span");
          span.textContent = t;
          legacyTechWrap.appendChild(span);
        });
      }
    }

    var about = document.querySelector("#about p");
    var ab = pick(s, "about_text", "about_text_en");
    if (about && ab && about.textContent.trim() !== String(ab).trim()) about.textContent = ab;

    document.querySelectorAll('a[href^="mailto:"]').forEach(function (a) {
      if (s.email) { a.setAttribute("href", "mailto:" + s.email); a.textContent = s.email; }
    });

    var map = { instagram: "instagram.com", telegram: "t.me", linkedin: "linkedin.com", github: "github.com" };
    Object.keys(map).forEach(function (k) {
      if (!s[k]) return;
      document.querySelectorAll('a[href*="' + map[k] + '"]').forEach(function (a) {
        if (a.closest("#projects")) return;
        if (a.getAttribute("href") !== s[k]) a.setAttribute("href", s[k]);
      });
    });
  }

  /* ---------- متن‌های فرم تماس (از data.json) ---------- */
  function applyContactTexts(s) {
    if (!s) return;
    var okFa = s.contact_ok_fa, okEn = s.contact_ok_en;
    var fbFa = s.contact_fallback_fa, fbEn = s.contact_fallback_en;

    if (okFa || okEn) {
      document.documentElement.setAttribute("data-contact-ok", IS_EN ? (okEn || okFa) : (okFa || okEn));
    }
    if (fbFa || fbEn) {
      document.documentElement.setAttribute("data-contact-fallback", IS_EN ? (fbEn || fbFa) : (fbFa || fbEn));
    }
    // اگر پنجره‌ی فرم باز است، فوری هم به آن اطلاع بده
    if (window.__contactTextsChanged) window.__contactTextsChanged();
  }

  /* ---------- پروژه‌ها ---------- */
  var ICON_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" class="w-6 h-6" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 18l6-6-6-6"/><path d="M8 6l-6 6 6 6"/></svg>';
  var PROJECT_ICON_SVGS = {
    captcha: '<svg viewBox="0 0 24 24" class="w-6 h-6" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9h.01M12 9h.01M17 9h.01M9 13h.01M14 13h.01M7 17h.01M12 17h.01M17 17h.01"/></svg>',
    image: '<svg viewBox="0 0 24 24" class="w-6 h-6" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg>',
    audio: '<svg viewBox="0 0 24 24" class="w-6 h-6" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10v4M7 7v10M12 4v16M17 7v10M21 10v4"/></svg>',
    shield: '<svg viewBox="0 0 24 24" class="w-6 h-6" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 20 6v5c0 5-3.5 8-8 10-4.5-2-8-5-8-10V6l8-3Z"/><path d="m8.5 12 2.2 2.2 4.8-4.8"/></svg>'
  };

  function cardTitle(p) { return pick(p, "title", "title_en") || ""; }
  function cardDesc(p)  { return pick(p, "description", "description_en") || ""; }

  function cleanProjectSvg(source) {
    if (!source || String(source).length > 12000 || !window.DOMParser || !window.XMLSerializer) return "";
    var doc = new DOMParser().parseFromString(String(source), "image/svg+xml");
    if (doc.querySelector("parsererror")) return "";
    var root = doc.documentElement;
    if (!root || root.localName !== "svg" || root.namespaceURI !== "http://www.w3.org/2000/svg") return "";
    var allowedTags = { svg:1, g:1, path:1, circle:1, rect:1, line:1, polyline:1, polygon:1, ellipse:1 };
    var allowedAttrs = { viewBox:1, width:1, height:1, class:1, fill:1, stroke:1, "stroke-width":1, "stroke-linecap":1, "stroke-linejoin":1, d:1, x:1, y:1, x1:1, y1:1, x2:1, y2:1, cx:1, cy:1, r:1, rx:1, ry:1, points:1 };
    function safeValue(name, value) {
      if (name === "class") return /^[A-Za-z0-9_:#.\-\s]+$/.test(value) && value.length < 180;
      if (name === "fill" || name === "stroke") return /^(none|currentColor|#[0-9a-fA-F]{3,8}|white|black)$/.test(value);
      if (name === "stroke-linecap") return /^(butt|round|square)$/.test(value);
      if (name === "stroke-linejoin") return /^(miter|round|bevel)$/.test(value);
      if (name === "d" || name === "points") return /^[MmLlHhVvCcSsQqTtAaZz0-9eE+.,\-\s]*$/.test(value) && value.length < 5000;
      if (name === "viewBox") return /^\s*[0-9.]+[ ,]+[0-9.]+[ ,]+[0-9.]+[ ,]+[0-9.]+\s*$/.test(value);
      if (name === "stroke-width") return /^(?:[0-9]+(?:\.[0-9]+)?|\.[0-9]+)$/.test(value);
      return /^(?:[0-9]+(?:\.[0-9]+)?|\.[0-9]+)(?:px)?$/.test(value);
    }
    function copy(node) {
      if (!allowedTags[node.localName] || node.namespaceURI !== "http://www.w3.org/2000/svg") return null;
      var out = document.createElementNS("http://www.w3.org/2000/svg", node.localName);
      Array.prototype.forEach.call(node.attributes, function (attr) {
        var name = attr.name, value = attr.value;
        if (allowedAttrs[name] && safeValue(name, value)) out.setAttribute(name, value);
      });
      Array.prototype.forEach.call(node.children, function (child) { var safe = copy(child); if (safe) out.appendChild(safe); });
      return out;
    }
    var clean = copy(root);
    if (!clean || !clean.getAttribute("viewBox")) return "";
    clean.setAttribute("aria-hidden", "true");
    return new XMLSerializer().serializeToString(clean);
  }

  function applyProjectIcon(card, p) {
    var box = card.querySelector("[data-project-icon]") || card.querySelector(".w-12.h-12");
    if (!box) return;
    if (!box.hasAttribute("data-default-icon")) box.setAttribute("data-default-icon", box.innerHTML);
    box.setAttribute("data-project-icon", "");
    var icon = String((p && p.icon) || "").trim();
    var customSvg = cleanProjectSvg(p && p.icon_svg);
    if (customSvg) {
      var parsed = new DOMParser().parseFromString(customSvg, "image/svg+xml").documentElement;
      parsed.style.color = "#fff";
      box.replaceChildren(document.importNode(parsed, true));
      box.style.fontSize = "";
      box.style.lineHeight = "";
    } else if (icon && PROJECT_ICON_SVGS[icon]) {
      box.innerHTML = PROJECT_ICON_SVGS[icon];
      box.style.fontSize = "";
      box.style.lineHeight = "";
    } else {
      box.innerHTML = box.getAttribute("data-default-icon") || ICON_SVG;
      box.style.fontSize = "";
      box.style.lineHeight = "";
    }
  }

  function buildCard(p) {
    var d = document.createElement("div");
    d.className = "bg-[#23262F] rounded-lg p-6 text-right flex flex-col";
    d.innerHTML =
      '<div data-project-icon class="w-12 h-12 rounded-xl bg-[#FF6A3D] flex items-center justify-center mb-4">' + ICON_SVG + "</div>" +
      '<h3 class="text-lg font-bold mb-2"></h3>' +
      '<p class="text-[#7B7F86] text-sm leading-relaxed flex-1 mb-4"></p>' +
      '<div class="flex flex-wrap" style="gap:8px"></div>' +
      '<div class="card-link"></div>';
    d.querySelector("h3").textContent = cardTitle(p);
    d.querySelector("p").textContent = cardDesc(p);
    applyProjectIcon(d, p);
    return d;
  }

  function fillCard(card, p) {
    applyProjectIcon(card, p);
    var h3 = card.querySelector("h3");
    if (h3) h3.textContent = cardTitle(p);
    var par = card.querySelector("p");
    if (par) par.textContent = cardDesc(p);

    var tagBox = null, kids = card.children;
    for (var k = 0; k < kids.length; k++) {
      var el = kids[k];
      if (el.tagName !== "DIV") continue;
      if (el.hasAttribute("data-project-icon")) continue;
      if (!el.querySelector("span")) continue;
      if (el.querySelector("h3, p, a, svg")) continue;
      if (el.children.length && el.children[0].tagName !== "SPAN") continue;
      tagBox = el; break;
    }
    if (tagBox) {
      tagBox.className = "flex flex-wrap";
      tagBox.style.gap = "8px";
      var tags = pick(p, "tags", "tags_en") || p.tags || [];
      var sig = JSON.stringify(tags);
      if (tagBox.dataset.sig !== sig) {
        tagBox.dataset.sig = sig;
        tagBox.innerHTML = "";
        tags.forEach(function (t) {
          var sp = document.createElement("span");
          sp.className = "bg-[#FF6A3D] text-white px-2 py-1 rounded text-xs";
          sp.textContent = t;
          tagBox.appendChild(sp);
        });
      }
    }

    var a = card.querySelector('a[href]');
    if (p.url) {
      if (!a) {
        a = document.createElement("a");
        a.className = "text-sm text-[#FF6A3D] hover:opacity-80";
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        a.textContent = STR.viewProject;
        card.appendChild(a);
      }
      if (a.getAttribute("href") !== p.url) a.setAttribute("href", p.url);
      a.className = "text-sm text-[#FF6A3D] hover:opacity-80";
      a.style.color = "#FF6A3D";
      a.style.textDecoration = "none";
    } else if (a) {
      a.remove();
    }
  }

  var lastSig = null;
  function applyProjects(list) {
    if (!list) return;
    var grid = document.querySelector("#projects .grid");
    if (!grid) return;

    var sig = JSON.stringify(list.map(function (p) {
      return [cardTitle(p), cardDesc(p), p.url, p.icon || "", p.icon_svg || "", (p.tags || []).join("|")];
    }));
    if (sig === lastSig) return;
    lastSig = sig;

    var n = list.length;
    while (grid.children.length > n) grid.removeChild(grid.lastElementChild);
    while (grid.children.length < n) grid.appendChild(buildCard(list[grid.children.length]));
    for (var j = 0; j < n; j++) fillCard(grid.children[j], list[j]);
  }

  /* ---------- مهارت‌ها ---------- */
  function applySkills(list) {
    if (!Array.isArray(list) || !list.length) return;
    var wrap = document.querySelector(".skills-wrapper");
    if (!wrap) return;
    var sig = JSON.stringify(list.map(function (sk) { return [sk.name, sk.name_en, sk.level]; }));
    if (wrap.getAttribute("data-skills-sig") === sig) return;
    wrap.setAttribute("data-skills-sig", sig);
    wrap.textContent = "";
    list.forEach(function (sk, index) {
      var name = pick(sk, "name", "name_en") || sk.name || "";
      var level = Math.max(0, Math.min(100, Number(sk.level) || 0));
      if (!name) return;
      var row = document.createElement("div");
      var top = document.createElement("div");
      top.className = "flex items-center justify-between mb-1 text-sm";
      var nm = document.createElement("span"); nm.className = "text-[#E5E7EB]"; nm.textContent = name;
      var pct = document.createElement("span"); pct.className = "text-[#FF6A3D] font-semibold"; pct.textContent = level + "%";
      top.appendChild(nm); top.appendChild(pct);
      var track = document.createElement("div"); track.className = "w-full bg-[#23262F] rounded-full h-2";
      var fill = document.createElement("div"); fill.className = "bg-[#FF6A3D] h-2 rounded-full skill-bar-fill"; fill.style.width = level + "%";
      track.appendChild(fill); row.appendChild(top); row.appendChild(track); wrap.appendChild(row);
    });
  }

  /* ---------- اجرا ---------- */
  function boot() {
    var cached = readCache();
    if (cached && Date.now() - cached.t < CACHE_TTL) {
      applySite(cached.data.settings);
      applyContactTexts(cached.data.settings);
      applyProjects(cached.data.projects);
      applySkills(cached.data.skills);
    }
    loadData().then(function (d) {
      if (!d) return;
      applySite(d.settings);
      applyContactTexts(d.settings);
      applyProjects(d.projects);
      applySkills(d.skills);
      writeCache(d);
    }).catch(function () { /* آفلاین — HTML ثابت می‌ماند */ });
  }

  var lastBoot = 0;
  function maybeReboot() {
    var now = Date.now();
    if (now - lastBoot < 20000) return;
    lastBoot = now;
    boot();
  }
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "visible") maybeReboot();
  });
  window.addEventListener("focus", maybeReboot);

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () { setTimeout(boot, 250); });
  } else {
    setTimeout(boot, 250);
  }
})();
