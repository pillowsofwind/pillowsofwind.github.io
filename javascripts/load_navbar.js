(function () {
  var ORIGIN = "https://rongwuxu.com";
  var LOGO = ORIGIN + "/images/logo-512.png";
  // Single place for the site copyright end year (auto-updates each Jan 1).
  var COPYRIGHT_YEAR_END = new Date().getFullYear();

  var PAGE = {
    "/": {
      description: "Rongwu Xu — PhD student at the University of Washington Allen School.",
    },
    "/index.html": {
      description: "Rongwu Xu — PhD student at the University of Washington Allen School.",
    },
    "/misc.html": {
      description: "Interests, music, and miscellany — Rongwu Xu.",
    },
    "/trip.html": {
      description: "Trip archive — outdoor adventures by Rongwu Xu.",
    },
    "/pickle-juice.html": {
      description: "Don't pour the dill pickle juice away — leftover brine and pickled eggs.",
    },
  };

  function pathKey() {
    var p = location.pathname || "/";
    if (p.indexOf("/trips/") === 0) return "/trip.html";
    if (p === "/" || p.endsWith("/")) return "/";
    var parts = p.split("/");
    return "/" + (parts[parts.length - 1] || "index.html");
  }

  function ensureMeta(attr, key, value) {
    if (!value) return;
    var sel = "meta[" + attr + '="' + key + '"]';
    var el = document.head.querySelector(sel);
    if (!el) {
      el = document.createElement("meta");
      el.setAttribute(attr, key);
      document.head.appendChild(el);
    }
    el.setAttribute("content", value);
  }

  function applyBrand() {
    var key = pathKey();
    var info = PAGE[key] || {};
    var title = document.title || "Rongwu Xu";
    var existingDescription = document.head.querySelector('meta[name="description"]');
    var canonical = document.head.querySelector('link[rel="canonical"]');
    var description =
      (existingDescription && existingDescription.getAttribute("content")) ||
      info.description ||
      title;
    var url =
      (canonical && canonical.href) ||
      ORIGIN + (key === "/" ? "/" : key);

    ensureMeta("name", "theme-color", "#1a3a42");
    ensureMeta("name", "description", description);
    ensureMeta("property", "og:type", "website");
    ensureMeta("property", "og:site_name", "Rongwu Xu");
    ensureMeta("property", "og:title", title);
    ensureMeta("property", "og:description", description);
    ensureMeta("property", "og:url", url);
    ensureMeta("property", "og:image", LOGO);
    ensureMeta("name", "twitter:card", "summary");
    ensureMeta("name", "twitter:title", title);
    ensureMeta("name", "twitter:image", LOGO);
  }

  function whenReady(fn) {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", fn);
    } else {
      fn();
    }
  }

  function applyNav() {
    if (window.SITE_NO_NAV) return;
    var key = pathKey();
    if (key === "/admin.html") return;

    var activeHref = key === "/" ? "/index.html" : key === "/pickle-juice.html" ? "/misc.html" : key;
    var current = key === "/pickle-juice.html" || key === "/trip.html" ? "location" : "page";
    var links = [
      ["/index.html", "Home"],
      ["/misc.html", "Misc"],
      ["/music.html", "Music"],
      ["/trip.html", "Trip"],
    ].map(function (link) {
      return '<a href="' + link[0] + '"' +
        (link[0] === activeHref ? ' aria-current="' + current + '"' : "") +
        ">" + link[1] + "</a>";
    }).join("");
    var navbar =
      '<nav class="navbar" aria-label="Site"><div class="nav-content">' + links + "</div></nav>";

    whenReady(function () {
      if (!document.body) return;
      if (document.querySelector("nav.navbar")) return;
      document.body.insertAdjacentHTML("afterbegin", navbar);
    });
  }

  function applyFooter() {
    if (window.SITE_NO_FOOTER) return;
    var key = pathKey();
    if (key === "/admin.html") return;

    var copy =
      '<p class="site-copyright">© Copyright 2022-' +
      COPYRIGHT_YEAR_END +
      " Rongwu Xu.</p>";

    whenReady(function () {
      if (!document.body) return;
      if (document.querySelector(".site-copyright")) return;

      var footer = document.querySelector("footer");
      if (footer) {
        footer.insertAdjacentHTML("beforeend", copy);
        return;
      }

      var host =
        document.querySelector("main.fun-wrapper") ||
        document.querySelector(".fun-wrapper") ||
        document.body;
      host.insertAdjacentHTML(
        "beforeend",
        '<footer class="site-footer">' + copy + "</footer>"
      );
    });
  }

  applyBrand();
  applyNav();
  applyFooter();
})();
