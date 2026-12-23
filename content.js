// Roda nas páginas da Yupoo: ícones de salvar + botão do carrinho. O painel do carrinho fica em cart.html (iframe isolado).
(() => {
  if (window.__ycLoaded) return;
  window.__ycLoaded = true;

  const KEY = "yc_cart";
  let state = { albums: {}, lines: [] };

  const loadState = async () => {
    try {
      const r = await chrome.storage.local.get(KEY);
      state = r[KEY] || { albums: {}, lines: [] };
    } catch (e) {}
  };
  const saveState = () => { try { chrome.storage.local.set({ [KEY]: state }); } catch (e) {} };

  const uid = () => Math.random().toString(36).slice(2, 10);
  const cleanTitle = (t) => String(t || "").replace(/\*+/g, "").replace(/\s*\|\s*álbum.*$/i, "").trim();
  const supplierName = () => location.hostname.split(".")[0];
  const albumIdFromHref = (href) => { const m = String(href).match(/\/albums\/(\d+)/); return m ? m[1] : null; };
  const normCover = (src) => String(src || "").replace(/\/(small|square|medium|big|large|origin)\.(jpg|jpeg|png|webp)/i, "/medium.$2");
  const newLine = (albumId) => ({ lid: uid(), albumId, qty: 1, size: "", custom: false, name: "", number: "" });
  const isSaved = (id) => !!state.albums[id];

  function toggleAlbum(info) {
    if (isSaved(info.id)) {
      delete state.albums[info.id];
      state.lines = state.lines.filter((l) => l.albumId !== info.id);
    } else {
      state.albums[info.id] = { id: info.id, url: info.url, title: info.title, cover: info.cover, supplier: info.supplier };
      state.lines.push(newLine(info.id));
    }
    saveState();
    repaintButtons();
    updateBadge();
  }

  // ---------- botões de salvar ----------
  const ICON_OFF = '<svg viewBox="0 0 24 24" width="62%" height="62%" fill="none" stroke="#fff" stroke-width="2" stroke-linejoin="round"><path d="M6 3h12v18l-6-4-6 4z"/></svg>';
  const ICON_ON = '<svg viewBox="0 0 24 24" width="62%" height="62%" fill="#fff" stroke="#fff" stroke-width="2" stroke-linejoin="round"><path d="M6 3h12v18l-6-4-6 4z"/></svg>';

  function makeSaveBtn(getInfo) {
    const b = document.createElement("button");
    b.type = "button";
    b.setAttribute("data-yc-btn", "1");
    b.style.cssText = "position:absolute;top:4px;right:4px;z-index:50;width:20px;height:20px;min-width:0;box-sizing:border-box;border:0;border-radius:3px;cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0;margin:0;opacity:.9;box-shadow:0 0 2px rgba(0,0,0,.5);";
    b.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      const info = getInfo();
      if (info) toggleAlbum(info);
    });
    b.addEventListener("mouseenter", () => (b.style.opacity = "1"));
    b.addEventListener("mouseleave", () => (b.style.opacity = ".9"));
    return b;
  }

  function paintBtn(b, id) {
    const on = isSaved(id);
    b.innerHTML = on ? ICON_ON : ICON_OFF;
    b.style.background = on ? "#e11d48" : "rgba(0,0,0,.65)";
    b.title = on ? "Remover do carrinho" : "Salvar no carrinho";
  }

  function ensureRelative(el) {
    if (getComputedStyle(el).position === "static") el.style.position = "relative";
  }

  function injectButtons() {
    // miniaturas (lista de álbuns): botão com 20% da largura da foto
    document.querySelectorAll("a.album__main").forEach((a) => {
      if (a.dataset.ycDone) return;
      const id = albumIdFromHref(a.getAttribute("href"));
      if (!id) return;
      a.dataset.ycDone = "1";
      const wrap = a.querySelector(".album__imgwrap") || a;
      ensureRelative(wrap);
      const btn = makeSaveBtn(() => {
        const img = a.querySelector("img");
        return {
          id,
          url: location.origin + "/albums/" + id + "?uid=1",
          title: cleanTitle(a.getAttribute("title") || img?.alt),
          cover: normCover(img?.getAttribute("src") || img?.src),
          supplier: supplierName(),
        };
      });
      btn.dataset.ycId = id;
      wrap.appendChild(btn);
      paintBtn(btn, id);
      const fit = () => {
        const w = wrap.getBoundingClientRect().width;
        const sz = Math.max(16, Math.round(w * 0.2));
        btn.style.width = btn.style.height = sz + "px";
        btn.style.top = btn.style.right = Math.max(3, Math.round(sz * 0.2)) + "px";
      };
      fit();
      if (window.ResizeObserver) new ResizeObserver(fit).observe(wrap);
    });

    // álbum aberto: botão grande no canto superior direito do cabeçalho
    const m = location.pathname.match(/\/albums\/(\d+)/);
    if (m) {
      const id = m[1];
      const box = document.querySelector(".showalbumheader__main") || document.querySelector(".showalbumheader");
      if (box && !box.querySelector("[data-yc-btn]")) {
        ensureRelative(box);
        const btn = makeSaveBtn(() => {
          const og = document.querySelector('meta[property="og:image"]')?.content;
          const img = document.querySelector(".showalbumheader__gallerycover img");
          return {
            id,
            url: location.origin + "/albums/" + id + "?uid=1",
            title: cleanTitle(document.querySelector('meta[property="og:title"]')?.content || document.title),
            cover: normCover(img?.src || og),
            supplier: supplierName(),
          };
        });
        btn.style.width = btn.style.height = "44px";
        btn.style.top = "8px";
        btn.style.right = "8px";
        btn.style.borderRadius = "6px";
        btn.dataset.ycId = id;
        box.appendChild(btn);
        paintBtn(btn, id);
      }
    }
  }

  function repaintButtons() {
    document.querySelectorAll("[data-yc-btn]").forEach((b) => paintBtn(b, b.dataset.ycId));
  }

  // ---------- botão do carrinho + painel (iframe) ----------
  const MARGIN = 36; // distância da borda direita
  const TOP = 76; // distância do topo
  const host = document.createElement("div");
  host.id = "yc-host";
  host.style.cssText = `all:initial;position:fixed;top:${TOP}px;right:${MARGIN}px;z-index:2147483647;display:flex;flex-direction:column;align-items:flex-end;`;
  const shadow = host.attachShadow({ mode: "open" });
  shadow.innerHTML = `
    <style>
      .fab{width:48px;height:48px;border-radius:50%;border:0;background:#111;color:#fff;cursor:pointer;position:relative;box-shadow:0 2px 8px rgba(0,0,0,.4);display:flex;align-items:center;justify-content:center;padding:0}
      .fab:hover{background:#333}
      .badge{position:absolute;top:-4px;right:-4px;min-width:20px;height:20px;border-radius:10px;background:#e11d48;color:#fff;font:700 12px system-ui,Arial,sans-serif;display:flex;align-items:center;justify-content:center;padding:0 5px;box-sizing:border-box}
      iframe{display:none;width:430px;max-width:calc(100vw - ${MARGIN * 2}px);height:calc(100vh - ${TOP + MARGIN + 60}px);max-height:680px;margin-top:10px;border:0;border-radius:12px;background:#fff;box-shadow:0 8px 30px rgba(0,0,0,.35)}
      iframe.open{display:block}
    </style>
    <button class="fab" id="fab" title="Carrinho">
      <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.7 13.4a2 2 0 0 0 2 1.6h9.7a2 2 0 0 0 2-1.6L23 6H6"/></svg>
      <span class="badge" id="badge">0</span>
    </button>
    <iframe id="frame"></iframe>`;
  const $ = (id) => shadow.getElementById(id);

  function updateBadge() {
    const n = state.lines.length;
    $("badge").textContent = String(n);
    $("badge").style.display = n ? "flex" : "none";
  }

  function togglePanel(force) {
    const frame = $("frame");
    const open = typeof force === "boolean" ? force : !frame.classList.contains("open");
    if (open && !frame.src) frame.src = chrome.runtime.getURL("cart.html");
    frame.classList.toggle("open", open);
  }
  $("fab").addEventListener("click", () => togglePanel());
  window.addEventListener("message", (e) => {
    if (e.data && e.data.yc === "close" && e.origin === new URL(chrome.runtime.getURL("/")).origin) togglePanel(false);
  });

  // ---------- init ----------
  async function init() {
    await loadState();
    document.documentElement.appendChild(host);
    injectButtons();
    repaintButtons();
    updateBadge();

    let t = null;
    new MutationObserver(() => {
      clearTimeout(t);
      t = setTimeout(injectButtons, 150);
    }).observe(document.body, { childList: true, subtree: true });

    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== "local" || !changes[KEY]) return;
      state = changes[KEY].newValue || { albums: {}, lines: [] };
      repaintButtons();
      updateBadge();
    });
  }
  if (document.body) init();
  else document.addEventListener("DOMContentLoaded", init, { once: true });
})();
