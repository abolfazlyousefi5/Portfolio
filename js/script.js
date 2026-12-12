var __typingTimer = null;      // تایمر حلقه‌ی فعلی — تا بتوانیم لغو کنیم
var __typingSignature = null;  // امضای متن‌ها — برای اینکه بی‌دلیل ری‌استارت نشود

function createTypingEffect(element, texts, speed) {
  speed = speed || 110;

  // ✅ هر بار که دوباره صدا زده شد، حلقه‌ی قبلی را بکش
  if (__typingTimer) { clearTimeout(__typingTimer); __typingTimer = null; }

  var textIndex = 0;
  var charIndex = 0;
  var isDeleting = false;

  function type() {
    var currentText = texts[textIndex] || "";
    var next;

    if (isDeleting) {
      charIndex--;
      next = currentText.substring(0, Math.max(charIndex, 0));
    } else {
      charIndex++;
      next = currentText.substring(0, charIndex);
    }

    // فقط اگر عوض شده، بنویس (جلوگیری از پرش)
    if (element.textContent !== next) element.textContent = next;

    var delay = isDeleting ? speed / 2 : speed;

    if (!isDeleting && charIndex >= currentText.length) {
      delay = 2200;                       // توقف روی جمله‌ی کامل
      isDeleting = true;
    } else if (isDeleting && charIndex <= 0) {
      isDeleting = false;
      charIndex = 0;
      textIndex = (textIndex + 1) % texts.length;
      delay = 450;
    }

    __typingTimer = setTimeout(type, delay);
  }

  element.textContent = "";
  __typingTimer = setTimeout(type, 250);
}

document.addEventListener("DOMContentLoaded", function () {
  // جمله‌ها از بک‌اند (پنل ادمین) در data-texts می‌آیند
  const typingElement = document.querySelector(".typing-effect");
  if (typingElement) {
    let texts = [];
    try {
      texts = JSON.parse(typingElement.dataset.texts || "[]");
    } catch (e) {
      texts = [];
    }
    if (texts.length) {
      __typingSignature = JSON.stringify(texts);
      createTypingEffect(typingElement, texts, 150);
    }

    // امکان راه‌اندازی دوباره وقتی site-sync.js جمله‌ها را عوض می‌کند
    window.__typingRestart = function (newTexts) {
      if (!newTexts || !newTexts.length) return;
      var sig = JSON.stringify(newTexts);
      // ✅ اگر متن‌ها همان قبلی هستند، هیچ کاری نکن (باگ اصلی همین بود)
      if (sig === __typingSignature) return;
      __typingSignature = sig;
      createTypingEffect(typingElement, newTexts, 150);
    };
  }

  // منوی همبرگری موبایل
  const mobileMenuButton = document.getElementById("mobile-menu-button");
  const mobileMenu = document.getElementById("mobile-menu");

  if (mobileMenuButton && mobileMenu) {
    function positionMobileMenu() {
      var header = mobileMenuButton.closest("header");
      if (!header) return;
      var headerBottom = header.getBoundingClientRect().bottom;
      mobileMenu.style.setProperty("--mobile-menu-top", Math.max(0, Math.round(headerBottom)) + "px");
    }

    mobileMenuButton.setAttribute("aria-controls", "mobile-menu");
    mobileMenuButton.setAttribute("aria-expanded", "false");

    mobileMenuButton.addEventListener("click", function () {
      var isOpen = mobileMenu.classList.toggle("open");
      mobileMenuButton.classList.toggle("active", isOpen);
      mobileMenuButton.setAttribute("aria-expanded", String(isOpen));
      if (isOpen) positionMobileMenu();
    });

    window.addEventListener("resize", function () {
      if (mobileMenu.classList.contains("open")) positionMobileMenu();
    }, { passive: true });

    mobileMenu.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", function () {
        mobileMenu.classList.remove("open");
        mobileMenuButton.classList.remove("active");
        mobileMenuButton.setAttribute("aria-expanded", "false");
      });
    });
  }

  // دکمه‌ی برگشت به بالا — نسخه‌ی درست برای موبایل و دسکتاپ
  const scrollBtn = document.getElementById("scrollToTop");
  if (scrollBtn) {
    const SHOW_AFTER = 320;
    let visible = false, ticking = false, animId = null;

    function syncBtn() {
      const show = window.scrollY > SHOW_AFTER;
      if (show !== visible) {
        visible = show;
        scrollBtn.classList.toggle("is-visible", show);
        scrollBtn.setAttribute("aria-hidden", show ? "false" : "true");
        scrollBtn.tabIndex = show ? 0 : -1;
      }
      ticking = false;
    }
    window.addEventListener("scroll", function () {
      if (!ticking) { ticking = true; requestAnimationFrame(syncBtn); }
    }, { passive: true });
    syncBtn();

    function goTop() {
      if (animId) cancelAnimationFrame(animId);
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const start = window.scrollY || 0;
      if (start <= 0) return;
      document.documentElement.classList.add("st-scrolling");
      if (reduce) {
        window.scrollTo(0, 0);
        document.documentElement.classList.remove("st-scrolling");
        return;
      }
      // سرعت برگشت به بالا — نرم و آرام (قبلاً خیلی تند بود)
      const duration = Math.min(1500, Math.max(620, start * 0.85));
      const t0 = performance.now();
      function step(now) {
        const t = (now - t0) / duration;
        const p = t >= 1 ? 1 : t;
        const e = 1 - Math.pow(1 - p, 3);
        window.scrollTo(0, Math.round(start * (1 - e)));
        if (p < 1) { animId = requestAnimationFrame(step); }
        else { animId = null; document.documentElement.classList.remove("st-scrolling"); }
      }
      animId = requestAnimationFrame(step);
    }

    let lastTouch = 0;
    scrollBtn.addEventListener("touchend", function (e) {
      lastTouch = Date.now(); e.preventDefault(); goTop();
    }, { passive: false });
    scrollBtn.addEventListener("click", function (e) {
      e.preventDefault();
      if (Date.now() - lastTouch < 700) return;
      goTop();
    });
    ["wheel", "touchstart"].forEach(function (ev) {
      window.addEventListener(ev, function () {
        if (animId) { cancelAnimationFrame(animId); animId = null;
          document.documentElement.classList.remove("st-scrolling"); }
      }, { passive: true });
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && visible) goTop();
    });
  }


  // شمارنده‌ی زنده‌ی طول پیام
  const messageField = document.querySelector('#contact-form textarea[name="message"]');
  const messageCount = document.getElementById("message-count");
  if (messageField && messageCount) {
    // رقم‌ها با زبان صفحه هم‌خوان باشند: صفحه‌ی انگلیسی → 0 1 2 ، صفحه‌ی فارسی → ۰ ۱ ۲
    const countLocale = (document.documentElement.lang || "fa").slice(0, 2).toLowerCase() === "en" ? "en-US" : "fa-IR";
    const updateMessageCount = () => { messageCount.textContent = messageField.value.length.toLocaleString(countLocale); };
    messageField.addEventListener("input", updateMessageCount);
    updateMessageCount();
  }

  // فرم تماس: ارسال بدون رفرش صفحه (اگر جاوااسکریپت خاموش باشد، فرم عادی کار می‌کند)
  const form = document.getElementById("contact-form");
  if (form) {
    const status = document.getElementById("contact-status");
    const submitBtn = form.querySelector("button[type=submit]");

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      form.querySelectorAll(".field-error").forEach((el) => (el.textContent = ""));
      status.className = "form-flash hidden";
      submitBtn.disabled = true;

      try {
        const res = await fetch(form.action, {
          method: "POST",
          body: new FormData(form),
          headers: { "X-Requested-With": "fetch" },
        });
        const data = await res.json();

        Object.entries(data.errors || {}).forEach(([field, msg]) => {
          const el = form.querySelector(`[data-error-for="${field}"]`);
          if (el) el.textContent = msg;
        });

        status.textContent = data.message;
        status.className = "form-flash " + (data.ok ? "form-flash-ok" : "form-flash-error");
        if (data.ok) form.reset();
      } catch (err) {
        status.textContent = "ارسال انجام نشد. اینترنت را بررسی کن و دوباره تلاش کن.";
        status.className = "form-flash form-flash-error";
      } finally {
        submitBtn.disabled = false;
      }
    });
  }
});
/* منوی همبرگری صفحه‌های داخلی را می‌سازد (صفحه‌ی اصلی منوی خودش را دارد).
   نسخه‌ی دوزبانه: روی صفحه‌ی انگلیسی، آدرس‌ها انگلیسی‌اند و لینک زبان
   به «جفتِ همین صفحه» می‌رود، نه به صفحه‌ی اصلی. */
(function () {
  "use strict";

  function isEnglishPage() {
    return (document.documentElement.lang || "fa").toLowerCase().indexOf("en") === 0;
  }

  /* پیشوند ../ برای صفحه‌هایی که داخل پوشه‌ی blog/ یا en-blog/ هستند */
  function upPrefix() {
    var path = location.pathname;
    return (path.indexOf("/blog/") > -1 || path.indexOf("/en-blog/") > -1) ? "../" : "";
  }

  /* جفتِ همین صفحه در زبان دیگر */
  function counterpartHref() {
    var path = location.pathname;
    var file = path.split("/").pop() || "index.html";

    if (path.indexOf("/en-blog/") > -1) return "../blog/" + file;
    if (path.indexOf("/blog/") > -1) return "../en-blog/" + file;

    var pairs = {
      "index.html": "en-index.html",
      "about.html": "en-about.html",
      "projects.html": "en-projects.html",
      "blog.html": "en-blog.html",
      "resume.html": "en-resume.html",
      "en-index.html": "index.html",
      "en-about.html": "about.html",
      "en-projects.html": "projects.html",
      "en-blog.html": "blog.html",
      "en-resume.html": "resume.html"
    };
    if (pairs[file]) return pairs[file];
    return isEnglishPage() ? "index.html" : "en-index.html";
  }

  function installMissingMenu() {
    var button = document.getElementById("mobile-menu-button");
    if (!button || document.getElementById("mobile-menu")) return;

    var isEnglish = isEnglishPage();
    var up = upPrefix();
    var labels = isEnglish
      ? ["Home", "About", "Projects", "Blog", "Resume", "Contact", "نسخه فارسی →"]
      : ["خانه", "درباره من", "پروژه‌ها", "بلاگ", "رزومه", "تماس", "English version →"];
    var hrefs = isEnglish
      ? [up + "en-index.html#home", up + "en-about.html", up + "en-projects.html", up + "en-blog.html", up + "en-resume.html", up + "en-index.html#contact", counterpartHref()]
      : [up + "index.html#home", up + "about.html", up + "projects.html", up + "blog.html", up + "resume.html", up + "index.html#contact", counterpartHref()];

    var menu = document.createElement("nav");
    menu.id = "mobile-menu";
    menu.className = "md:hidden bg-[#181C23] border-b border-[#23262F] px-8 py-4 space-y-3";
    menu.setAttribute("aria-label", isEnglish ? "Mobile navigation" : "منوی موبایل");

    labels.forEach(function (label, index) {
      var link = document.createElement("a");
      link.href = hrefs[index];
      link.textContent = label;
      link.className = index === labels.length - 1
        ? "block text-[#FF6A3D] hover:text-[#ff8a5c] transition-colors duration-200"
        : "block text-[#E5E7EB] hover:text-[#FF6A3D] transition-colors duration-200";
      if (index === labels.length - 1) {
        link.lang = isEnglish ? "fa" : "en";
        link.setAttribute("hreflang", isEnglish ? "fa" : "en");
      }
      menu.appendChild(link);
    });

    var header = button.closest("header");
    if (header) header.insertAdjacentElement("afterend", menu);
    else button.insertAdjacentElement("afterend", menu);

    button.setAttribute("aria-controls", "mobile-menu");
    button.setAttribute("aria-expanded", "false");

    function positionGeneratedMenu() {
      if (!header) return;
      var headerBottom = header.getBoundingClientRect().bottom;
      menu.style.setProperty("--mobile-menu-top", Math.max(0, Math.round(headerBottom)) + "px");
    }

    button.addEventListener("click", function () {
      var isOpen = menu.classList.toggle("open");
      button.classList.toggle("active", isOpen);
      button.setAttribute("aria-expanded", String(isOpen));
      if (isOpen) positionGeneratedMenu();
    });

    window.addEventListener("resize", function () {
      if (menu.classList.contains("open")) positionGeneratedMenu();
    }, { passive: true });

    menu.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", function () {
        menu.classList.remove("open");
        button.classList.remove("active");
        button.setAttribute("aria-expanded", "false");
      });
    });
  }

  /* بعد از هندلر DOMContentLoaded در بالای همین فایل اجرا می‌شود،
     تا منوی صفحه‌ی اصلی همان یک لیسنر اصلی خودش را نگه دارد. */
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", installMissingMenu, { once: true });
  } else {
    installMissingMenu();
  }
})();
/* On inner pages, send the desktop Contact link to the homepage contact section. */
(function () {
  "use strict";

  function fixInnerContactLinks() {
    if (document.getElementById("contact")) return;

    var isEnglish = (document.documentElement.lang || "fa").toLowerCase().indexOf("en") === 0;
    var destination = isEnglish ? "en-index.html#contact" : "index.html#contact";
    document.querySelectorAll('header nav a[href="#contact"]').forEach(function (link) {
      link.setAttribute("href", destination);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", fixInnerContactLinks, { once: true });
  } else {
    fixInnerContactLinks();
  }
})();

/* Fix the desktop language switch on individual bilingual blog posts. */
(function () {
  "use strict";
  function fixBlogLanguageSwitch() {
    var path = window.location.pathname || "";
    var isEnglishPost = path.indexOf("/en-blog/") !== -1;
    var isPersianPost = path.indexOf("/blog/") !== -1 && !isEnglishPost;
    if (!isEnglishPost && !isPersianPost) return;
    var file = path.split("/").pop();
    if (!file || !/\.html$/i.test(file)) return;
    var link = document.querySelector("a.lang-switch");
    if (!link) return;
    link.href = isEnglishPost ? "../blog/" + file : "../en-blog/" + file;
    link.setAttribute("hreflang", isEnglishPost ? "fa" : "en");
    link.setAttribute("lang", isEnglishPost ? "fa" : "en");
    link.title = isEnglishPost ? "View this post in Persian" : "Read this post in English";
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", fixBlogLanguageSwitch, { once: true });
  } else {
    fixBlogLanguageSwitch();
  }
})();

/* Soft one-time reveal for page content as it enters the viewport. */
(function () {
  "use strict";
  function initScrollReveal() {
    if (document.body.classList.contains("admin-panel")) return;
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    var selector = ["body > section[id]:not(#home)", "body > .skills-wrapper", "main > :not(nav)", "main .grid > *", "#projects .grid > *", "main details"].join(",");
    var observer = null;
    if ("IntersectionObserver" in window) {
      observer = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-revealed");
          observer.unobserve(entry.target);
        });
      }, { threshold: 0.08, rootMargin: "0px 0px -5% 0px" });
    }
    function prepare(el) {
      if (!el || el.nodeType !== 1 || el.hasAttribute("data-scroll-reveal")) return;
      el.setAttribute("data-scroll-reveal", "");
      var siblings = el.parentElement ? Array.prototype.slice.call(el.parentElement.children) : [];
      el.style.setProperty("--scroll-reveal-delay", Math.min(Math.max(0, siblings.indexOf(el)) * 75, 375) + "ms");
      if (observer) observer.observe(el); else el.classList.add("is-revealed");
    }
    function scan(root) {
      if (!root) return;
      if (root.nodeType === 1 && root.matches(selector)) prepare(root);
      if (root.querySelectorAll) root.querySelectorAll(selector).forEach(prepare);
    }
    if (!observer) return;
    document.documentElement.classList.add("has-scroll-reveal");
    scan(document);
    if (window.MutationObserver && document.body) {
      var mutations = new MutationObserver(function (records) {
        records.forEach(function (record) { record.addedNodes.forEach(function (node) { if (node.nodeType === 1) scan(node); }); });
      });
      mutations.observe(document.body, { childList: true, subtree: true });
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initScrollReveal, { once: true });
  else initScrollReveal();
})();


/* Paste this block at the end of js/script.js. */
(function () {
  "use strict";
  var ENDPOINT = "https://script.google.com/macros/s/AKfycbyF-uLbiP_WOsOZrR76fDuw4o-EZUxRl1pF0b4IMzlTxSFYI57wIqvLVhFLJFmUj-zq/exec";
  var CALLBACK = "blogCommentsReceive";
  var frameName = "blog-comment-submit-frame";
  var callbacks = {};
  var IS_EN = (document.documentElement.lang || "fa").slice(0, 2).toLowerCase() === "en";
  var T = IS_EN ? {
    title: "Comments & ratings", intro: "Only approved comments appear here.", average: "Average rating", count: "approved comments",
    empty: "No approved comments yet. Be the first to share your thoughts.", form: "Leave a comment", name: "Your name", rating: "Your rating",
    comment: "Your comment", submit: "Submit for review", privacy: "No email address is required. Your comment appears after moderation.",
    pending: "Thanks! Your comment has been submitted and will appear after approval.", invalid: "Please add your name, choose 1–5 stars, and write at least 10 characters.",
    cooldown: "Please wait a few seconds before submitting again.", error: "Could not submit right now. Please try again later.", loading: "Loading approved comments…", failed: "Comments could not be loaded."
  } : {
    title: "دیدگاه‌ها و امتیازها", intro: "فقط نظرهای تأییدشده اینجا نمایش داده می‌شوند.", average: "میانگین امتیاز", count: "نظر تأییدشده",
    empty: "هنوز نظری ثبت نشده؛ اولین نفری باش که دیدگاهش را می‌نویسد.", form: "ثبت دیدگاه", name: "نام نمایشی شما", rating: "امتیاز شما",
    comment: "نظر شما", submit: "ارسال برای بررسی", privacy: "ایمیل لازم نیست. نظر پس از بررسی و تأیید نمایش داده می‌شود.",
    pending: "ممنون از نظرت! پس از بررسی و تأیید مدیر نمایش داده می‌شود.", invalid: "نام را بنویس، از ۱ تا ۵ ستاره انتخاب کن و نظر را دست‌کم ۱۰ نویسه بنویس.",
    cooldown: "چند ثانیه صبر کن و دوباره تلاش کن.", error: "فعلاً ارسال انجام نشد؛ کمی بعد دوباره تلاش کن.", loading: "در حال دریافت نظرهای تأییدشده…", failed: "بارگذاری نظرها ممکن نشد."
  };
  if (ENDPOINT.indexOf("https://script.google.com/macros/s/") !== 0) return;
  if (document.body.classList.contains("admin-panel")) return;
  var match = (location.pathname || "").match(/\/(en-)?blog\/([a-z0-9][a-z0-9-]{0,79})\.html$/i);
  if (!match) return;
  var slug = match[2].toLowerCase();
  var lang = match[1] ? "en" : "fa";
  var body = document.getElementById("p-body");
  if (!body || document.getElementById("blog-comments")) return;

  var panel = document.createElement("section");
  panel.id = "blog-comments"; panel.className = "blog-comments"; panel.setAttribute("aria-labelledby", "bc-title");
  panel.innerHTML = '<h2 id="bc-title"></h2><p class="bc-intro"></p><div class="bc-summary" aria-live="polite"></div><div class="bc-list" aria-live="polite"></div><form class="bc-form" novalidate><div class="bc-form-title"></div><div class="bc-field"><label class="bc-name-label"></label><input name="name" type="text" minlength="2" maxlength="60" autocomplete="name" required></div><div class="bc-field"><label class="bc-rating-label"></label><div class="bc-rating" role="group"></div><input type="hidden" name="stars" value="0"></div><div class="bc-field"><label class="bc-comment-label"></label><textarea name="text" minlength="10" maxlength="1000" required></textarea></div><div class="bc-honeypot" aria-hidden="true"><label>Website <input name="website" tabindex="-1" autocomplete="off"></label></div><div class="bc-actions"><button class="bc-submit" type="submit"></button><span class="bc-status" role="status" aria-live="polite"></span></div><p class="bc-privacy"></p></form>';
  body.insertAdjacentElement("afterend", panel);
  panel.querySelector("#bc-title").textContent = T.title;
  panel.querySelector(".bc-intro").textContent = T.intro;
  panel.querySelector(".bc-form-title").textContent = T.form;
  panel.querySelector(".bc-name-label").textContent = T.name;
  panel.querySelector(".bc-rating-label").textContent = T.rating;
  panel.querySelector(".bc-comment-label").textContent = T.comment;
  panel.querySelector('[name="name"]').placeholder = IS_EN ? "e.g. Alex" : "مثلاً: علی";
  panel.querySelector('[name="text"]').placeholder = IS_EN ? "Write at least 10 characters…" : "نظر خودت را بنویس…";
  panel.querySelector(".bc-submit").textContent = T.submit;
  panel.querySelector(".bc-privacy").textContent = T.privacy;
  var list = panel.querySelector(".bc-list");
  var summary = panel.querySelector(".bc-summary");
  var status = panel.querySelector(".bc-status");
  var form = panel.querySelector("form");
  var ratingInput = form.querySelector('[name="stars"]');
  var ratingBox = panel.querySelector(".bc-rating");
  var selected = 0;
  for (var n = 1; n <= 5; n++) {
    var star = document.createElement("button"); star.type = "button"; star.className = "bc-star-btn";
    star.textContent = "★"; star.dataset.rating = String(n); star.setAttribute("aria-label", String(n) + (IS_EN ? " stars" : " ستاره"));
    ratingBox.appendChild(star);
  }
  function paintStars() {
    ratingBox.querySelectorAll(".bc-star-btn").forEach(function (b) {
      var on = Number(b.dataset.rating) <= selected; b.classList.toggle("is-selected", on); b.setAttribute("aria-pressed", String(on));
    });
    ratingInput.value = String(selected);
  }
  ratingBox.addEventListener("click", function (ev) {
    var b = ev.target.closest("[data-rating]"); if (!b) return; selected = Number(b.dataset.rating); paintStars();
  });
  function say(msg, kind) { status.textContent = msg; status.className = "bc-status" + (kind ? " " + kind : ""); }
  function render(items) {
    list.replaceChildren();
    if (!items.length) { var empty = document.createElement("div"); empty.className = "bc-empty"; empty.textContent = T.empty; list.appendChild(empty); summary.textContent = ""; return; }
    var sum = items.reduce(function (a, c) { return a + (Number(c.stars) || 0); }, 0);
    summary.textContent = T.average + ": " + (sum / items.length).toFixed(1) + " / 5 · " + items.length + " " + T.count;
    items.forEach(function (c) {
      var item = document.createElement("article"); item.className = "bc-item";
      var head = document.createElement("div"); head.className = "bc-item-head";
      var who = document.createElement("span"); who.className = "bc-author"; who.textContent = c.name || (IS_EN ? "Visitor" : "بازدیدکننده");
      var date = document.createElement("time"); date.className = "bc-date";
      if (c.createdAt) { date.dateTime = c.createdAt; var dt = new Date(c.createdAt); date.textContent = isNaN(dt.getTime()) ? "" : dt.toLocaleDateString(IS_EN ? "en-US" : "fa-IR", { year:"numeric", month:"short", day:"numeric" }); }
      var stars = document.createElement("span"); stars.className = "bc-stars"; var score = Math.max(0, Math.min(5, Number(c.stars) || 0)); stars.textContent = "★".repeat(score) + "☆".repeat(5-score); stars.setAttribute("aria-label", score + "/5");
      head.appendChild(who); head.appendChild(date); head.appendChild(stars);
      var text = document.createElement("p"); text.className = "bc-comment"; text.textContent = c.text || "";
      item.appendChild(head); item.appendChild(text); list.appendChild(item);
    });
  }
  function getClientId() {
    try { var id = localStorage.getItem("blog_comments_client_id"); if (id) return id; } catch (e) {}
    var bytes = new Uint8Array(16);
    if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(bytes); else for (var i=0;i<bytes.length;i++) bytes[i]=Math.floor(Math.random()*256);
    var id2 = Array.prototype.map.call(bytes, function (b) { return ("0" + b.toString(16)).slice(-2); }).join("");
    try { localStorage.setItem("blog_comments_client_id", id2); } catch (e) {}
    return id2;
  }
  function ensureFrame() {
    var frame = document.getElementById(frameName);
    if (!frame) { frame = document.createElement("iframe"); frame.id = frameName; frame.name = frameName; frame.title = "comment submission"; frame.style.cssText = "position:absolute;width:1px;height:1px;left:-9999px;border:0"; document.body.appendChild(frame); }
    return frame;
  }
  function isAppsScriptOrigin(origin) {
    try {
      var parsed = new URL(origin);
      var host = parsed.hostname.toLowerCase();
      return parsed.protocol === "https:" && (host === "script.google.com" || host === "script.googleusercontent.com" || host.endsWith(".googleusercontent.com"));
    } catch (e) { return false; }
  }
  window.addEventListener("message", function (ev) {
    // Apps Script HtmlService adds nested frames, so the sender is not necessarily our outer iframe.
    if (!isAppsScriptOrigin(ev.origin)) return;
    var msg = ev.data;
    if (!msg || msg.channel !== "blog-comments" || !msg.payload || !msg.payload.requestId) return;
    var cb = callbacks[msg.payload.requestId];
    if (!cb) return;
    delete callbacks[msg.payload.requestId];
    cb(msg.payload);
  });
  function post(payload, done) {
    var rid = "r" + Date.now().toString(36) + Math.random().toString(36).slice(2,8); payload.requestId = rid; callbacks[rid] = done;
    var f = document.createElement("form"); f.method = "post"; f.action = ENDPOINT; f.target = frameName; f.style.display = "none";
    Object.keys(payload).forEach(function (k) { var i = document.createElement("input"); i.type = "hidden"; i.name = k; i.value = String(payload[k]); f.appendChild(i); });
    ensureFrame(); document.body.appendChild(f); f.submit(); setTimeout(function () { f.remove(); }, 1500);
    setTimeout(function () { if (callbacks[rid]) { delete callbacks[rid]; done({ ok:false, error:"timeout" }); } }, 18000);
  }
  function loadApproved() {
    list.innerHTML = ""; var loading = document.createElement("div"); loading.className="bc-empty"; loading.textContent=T.loading; list.appendChild(loading);
    var old = document.getElementById("bc-public-jsonp"); if (old) old.remove();
    window[CALLBACK] = function (data) { render(data && data.ok && Array.isArray(data.items) ? data.items : []); };
    var s = document.createElement("script"); s.id="bc-public-jsonp"; s.async=true;
    s.src = ENDPOINT + "?action=list&slug=" + encodeURIComponent(slug) + "&lang=" + lang + "&t=" + Date.now();
    s.onerror = function () { list.replaceChildren(); var e=document.createElement("div");e.className="bc-load-error";e.textContent=T.failed;list.appendChild(e); };
    document.head.appendChild(s);
  }
  form.addEventListener("submit", function (ev) {
    ev.preventDefault(); say("");
    var name = form.elements.name.value.trim(), text = form.elements.text.value.trim(), stars = Number(ratingInput.value);
    if (name.length < 2 || name.length > 60 || text.length < 10 || text.length > 1000 || stars < 1 || stars > 5) { say(T.invalid,"error"); return; }
    var btn = form.querySelector(".bc-submit"); btn.disabled = true;
    post({ action:"submit", slug:slug, lang:lang, name:name, text:text, stars:stars, website:form.elements.website.value, clientId:getClientId() }, function (res) {
      btn.disabled = false;
      if (res.ok) { form.reset(); selected=0; paintStars(); say(T.pending,"ok"); }
      else if (res.error === "cooldown") say(T.cooldown,"error");
      else say(T.error,"error");
    });
  });
  loadApproved();
})();
