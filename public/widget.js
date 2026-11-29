/* DogeGuide embed widget.
   Add to any page:  <script src="https://YOUR-DOGEGUIDE-HOST/widget.js" defer></script>
   Optional attributes: data-position="left" | "right" (default right), data-label="Ask DogeGuide" */
(function () {
  if (window.__dogeguide) return; window.__dogeguide = true;
  var script = document.currentScript || document.querySelector('script[src*="widget.js"]');
  var base = new URL(".", script.src).href;
  var side = (script.getAttribute("data-position") || "right") === "left" ? "left" : "right";
  var label = script.getAttribute("data-label") || "Ask DogeGuide";

  var style = document.createElement("style");
  style.textContent =
    ".dg-btn{position:fixed;bottom:20px;" + side + ":20px;z-index:2147483000;display:flex;align-items:center;gap:8px;height:56px;padding:0 20px 0 8px;border:0;border-radius:28px;background:#e1b303;color:#1a1400;font:700 17px/1 'Comic Neue','Comic Sans MS',system-ui,sans-serif;box-shadow:0 8px 24px rgba(40,28,0,.3);cursor:pointer}" +
    ".dg-btn:focus-visible{outline:3px solid #1b1408;outline-offset:3px}" +
    ".dg-btn svg{width:40px;height:40px}" +
    ".dg-frame{position:fixed;bottom:88px;" + side + ":20px;z-index:2147483000;width:min(420px,calc(100vw - 24px));height:min(640px,calc(100vh - 110px));border:0;border-radius:20px;box-shadow:0 18px 50px rgba(40,28,0,.35);background:#fff;display:none}" +
    ".dg-frame.open{display:block}" +
    "@media(max-width:520px){.dg-frame{" + side + ":12px;bottom:84px;height:calc(100vh - 100px)}}";
  document.head.appendChild(style);
  var font = document.createElement("link"); font.rel = "stylesheet";
  font.href = "https://fonts.googleapis.com/css2?family=Comic+Neue:wght@700&display=swap";
  document.head.appendChild(font);

  var btn = document.createElement("button");
  btn.className = "dg-btn"; btn.type = "button"; btn.setAttribute("aria-expanded", "false");
  btn.innerHTML = '<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" fill="#0b0b0c"/><circle cx="50" cy="50" r="38" fill="none" stroke="#e1b303" stroke-width="4"/><text x="50" y="68" text-anchor="middle" font-family="Comic Neue,Nunito,sans-serif" font-weight="700" font-size="52" fill="#e7c34a">Ð</text></svg><span></span>';
  btn.querySelector("span").textContent = label;

  var frame = null;
  btn.addEventListener("click", function () {
    if (!frame) {
      frame = document.createElement("iframe");
      frame.className = "dg-frame"; frame.title = "DogeGuide chat";
      frame.src = base + "?embed=1";
      document.body.appendChild(frame);
    }
    var open = !frame.classList.contains("open");
    frame.classList.toggle("open", open);
    btn.setAttribute("aria-expanded", String(open));
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && frame && frame.classList.contains("open")) { frame.classList.remove("open"); btn.setAttribute("aria-expanded", "false"); btn.focus(); }
  });
  document.body.appendChild(btn);
})();
