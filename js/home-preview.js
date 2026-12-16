/* Homepage content previews: two newest posts, safely rendered from data.json. */
(function () {
  "use strict";
  var container = document.getElementById("home-blog-list");
  if (!container) return;

  var isEnglish = /^en(?:-|$)/i.test(document.documentElement.lang || "");
  var blogPrefix = isEnglish ? "en-blog/" : "blog/";
  var emptyMessage = isEnglish ? "No posts have been published yet." : "هنوز نوشته‌ای منتشر نشده است.";

  function dateLabel(value) {
    if (!value) return "";
    var date = new Date(String(value) + "T00:00:00");
    if (isNaN(date.getTime())) return "";
    try {
      return date.toLocaleDateString(isEnglish ? "en-US" : "fa-IR", {
        year: "numeric", month: "short", day: "numeric"
      });
    } catch (e) { return String(value); }
  }

  function localDateKey() {
    var now = new Date();
    return String(now.getFullYear()) + "-" + String(now.getMonth() + 1).padStart(2, "0") + "-" + String(now.getDate()).padStart(2, "0");
  }

  function showEmpty(message) {
    container.replaceChildren();
    var note = document.createElement("p");
    note.className = "home-preview-empty";
    note.textContent = message || emptyMessage;
    container.appendChild(note);
  }

  fetch("data.json?t=" + Date.now(), { cache: "no-store" })
    .then(function (response) {
      if (!response.ok) throw new Error("Could not load posts");
      return response.json();
    })
    .then(function (data) {
      var posts = Array.isArray(data.posts) ? data.posts.slice() : [];
      posts.sort(function (a, b) {
        return String(b.date || "").localeCompare(String(a.date || ""));
      });
      var today = localDateKey();
      posts = posts.filter(function (post) {
        if (!post || !/^[a-z0-9][a-z0-9-]{0,79}$/i.test(String(post.slug || ""))) return false;
        // Scheduled posts should not appear as recent until their publication date.
        return !post.date || String(post.date) <= today;
      }).slice(0, 2);

      if (!posts.length) { showEmpty(emptyMessage); return; }
      container.replaceChildren();
      posts.forEach(function (post) {
        var slug = String(post.slug);
        var title = isEnglish ? (post.title_en || post.title || "Post") : (post.title || post.title_en || "نوشته");
        var excerpt = isEnglish ? (post.excerpt_en || post.excerpt || "") : (post.excerpt || post.excerpt_en || "");
        var card = document.createElement("a");
        card.className = "home-preview-card";
        card.href = blogPrefix + encodeURIComponent(slug) + ".html";
        var date = document.createElement("span");
        date.className = "home-preview-date";
        date.textContent = dateLabel(post.date);
        var heading = document.createElement("h3");
        heading.textContent = title;
        var summary = document.createElement("p");
        summary.textContent = excerpt;
        card.appendChild(date);
        card.appendChild(heading);
        if (excerpt) card.appendChild(summary);
        container.appendChild(card);
      });
    })
    .catch(function () {
      showEmpty(isEnglish ? "Recent posts could not be loaded. Visit the blog page." : "بارگذاری نوشته‌ها ممکن نشد؛ صفحهٔ بلاگ را ببین.");
    });
})();
