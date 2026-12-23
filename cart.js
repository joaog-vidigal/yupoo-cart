// Painel do carrinho. Roda dentro de um iframe da extensão, isolado do site (por isso a digitação funciona).
(() => {
  const KEY = "yc_cart";
  const SIZES = ["P", "M", "G", "GG", "2XL", "3XL", "4XL"];

  let state = { albums: {}, lines: [] };
  const $ = (id) => document.getElementById(id);
  const uid = () => Math.random().toString(36).slice(2, 10);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const cleanTitle = (t) => String(t || "").replace(/\*+/g, "").trim();
  const shortTitle = (t) => cleanTitle(t).split(/\s+[–-]\s+/)[0].trim() || cleanTitle(t);
  const albumLink = (a) => String(a.url).split("?")[0] + "?uid=1";
  let collapsed = new Set();
  try { collapsed = new Set(JSON.parse(localStorage.getItem("yc_collapsed") || "[]")); } catch (e) {}
  const saveCollapsed = () => { try { localStorage.setItem("yc_collapsed", JSON.stringify([...collapsed])); } catch (e) {} };
  const findLine = (lid) => state.lines.find((l) => l.lid === lid);
  const newLine = (albumId) => ({ lid: uid(), albumId, qty: 1, size: "", custom: false, name: "", number: "" });

  const load = async () => {
    const r = await chrome.storage.local.get(KEY);
    state = r[KEY] || { albums: {}, lines: [] };
  };
  let saveTimer = null;
  const save = (now) => {
    clearTimeout(saveTimer);
    const go = () => chrome.storage.local.set({ [KEY]: state });
    if (now) go(); else saveTimer = setTimeout(go, 250);
  };

  // ---------- tela ----------
  function render() {
    syncReferers().catch(() => {}).then(draw);
  }
  function draw() {
    const lines = state.lines;
    const pieces = lines.reduce((s, l) => s + (l.qty || 0), 0);
    $("title").textContent = lines.length ? `Carrinho · ${lines.length} foto(s) · ${pieces} camiseta(s)` : "Carrinho";
    $("export").disabled = !lines.length;
    $("clear").disabled = !lines.length;
    if (!lines.length) {
      $("body").innerHTML = '<div class="empty">Seu carrinho está vazio.<br>Clique no ícone de salvar nas camisetas.</div>';
      return;
    }
    const bySup = {};
    lines.forEach((l) => {
      const a = state.albums[l.albumId];
      if (a) (bySup[a.supplier] = bySup[a.supplier] || []).push(l);
    });
    let html = "";
    Object.keys(bySup).forEach((sup) => {
      const closed = collapsed.has(sup);
      html += `<div class="sup" data-sup="${esc(sup)}"><span class="arrow">${closed ? "▸" : "▾"}</span> Fornecedor: ${esc(sup)} <span class="cnt">(${bySup[sup].length})</span></div>`;
      if (!closed) bySup[sup].forEach((l) => {
        const a = state.albums[l.albumId];
        html += `
        <div class="line" data-lid="${l.lid}">
          <a href="${esc(albumLink(a))}" target="_blank" rel="noopener"><img src="${esc(a.cover)}" alt=""></a>
          <div class="info">
            <div class="t">${esc(shortTitle(a.title))}</div>
            <div class="row">
              <span class="qty"><button data-act="dec">−</button><span>${l.qty}</span><button data-act="inc">+</button></span>
            </div>
            <div class="row"><span class="sizes">${SIZES.map((s) => `<button class="sz ${s === l.size ? "on" : ""}" data-act="size" data-v="${s}" >${s}</button>`).join("")}</span></div>
            <div class="row">
              <label><input type="checkbox" data-f="custom" ${l.custom ? "checked" : ""}> Personalizada</label>
              ${l.custom ? `<input type="text" class="nm" data-f="name" placeholder="Nome" value="${esc(l.name)}"><input type="text" class="nu" data-f="number" placeholder="Nº" value="${esc(l.number)}">` : ""}
            </div>
          </div>
          <div class="acts">
            <button class="ic" data-act="dup" title="Duplicar (mesmo modelo, em branco)">⧉</button>
            <button class="ic" data-act="del" title="Remover">🗑</button>
          </div>
        </div>`;
      });
    });
    $("body").innerHTML = html;
  }

  document.addEventListener("click", (e) => {
    const supEl = e.target.closest("[data-sup]");
    if (supEl) {
      const n = supEl.dataset.sup;
      if (collapsed.has(n)) collapsed.delete(n); else collapsed.add(n);
      saveCollapsed();
      draw();
      return;
    }
    const t = e.target.closest("[data-act]");
    if (!t) return;
    const lineEl = t.closest("[data-lid]");
    const l = lineEl && findLine(lineEl.dataset.lid);
    if (!l) return;
    const act = t.dataset.act;
    if (act === "inc") l.qty += 1;
    else if (act === "dec") l.qty = Math.max(1, l.qty - 1);
    else if (act === "size") l.size = l.size === t.dataset.v ? "" : t.dataset.v;
    else if (act === "dup") state.lines.splice(state.lines.indexOf(l) + 1, 0, newLine(l.albumId));
    else if (act === "del") {
      state.lines = state.lines.filter((x) => x !== l);
      if (!state.lines.some((x) => x.albumId === l.albumId)) delete state.albums[l.albumId];
    }
    save(true);
    render();
  });

  document.addEventListener("input", (e) => {
    const f = e.target.dataset && e.target.dataset.f;
    const lineEl = e.target.closest && e.target.closest("[data-lid]");
    if (!f || !lineEl) return;
    const l = findLine(lineEl.dataset.lid);
    if (!l) return;
    if (f === "custom") {
      l.custom = e.target.checked;
      if (!l.custom) { l.name = ""; l.number = ""; }
      save(true);
      render();
    } else {
      l[f] = e.target.value;
      save();
    }
  });

  $("close").addEventListener("click", () => parent.postMessage({ yc: "close" }, "*"));
  $("clear").addEventListener("click", () => {
    if (!confirm("Limpar todo o carrinho?")) return;
    state = { albums: {}, lines: [] };
    save(true);
    render();
  });
  $("export").addEventListener("click", exportCart);

  // ---------- exportação ----------
  const slug = (s) => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\w\s.\-]/g, "").replace(/\s+/g, " ").trim();

  // A Yupoo só entrega a foto se o Referer for a loja do fornecedor (o nome dele está no caminho da foto).
  let lastSups = "";
  let pending = Promise.resolve();
  function syncReferers() {
    pending = pending.then(doSyncReferers, doSyncReferers);
    return pending;
  }
  async function doSyncReferers() {
    const sups = [...new Set(Object.values(state.albums).map((a) => a.supplier))].sort();
    const key = sups.join(",");
    if (key === lastSups) return;
    lastSups = key;
    const old = (await chrome.declarativeNetRequest.getDynamicRules()).map((r) => r.id);
    await chrome.declarativeNetRequest.updateDynamicRules({
      removeRuleIds: old,
      addRules: sups.map((sup, i) => ({
        id: i + 1,
        priority: 1,
        action: { type: "modifyHeaders", requestHeaders: [{ header: "referer", operation: "set", value: "https://" + sup + ".x.yupoo.com/" }] },
        condition: { urlFilter: "||photo.yupoo.com/" + sup + "/", resourceTypes: ["xmlhttprequest", "image", "other"] },
      })),
    });
  }

  const imgCache = {};
  async function loadCover(url) {
    if (imgCache[url]) return imgCache[url];
    const res = await fetch(url, { credentials: "omit" });
    if (!res.ok) throw new Error("a Yupoo recusou a foto (HTTP " + res.status + ")");
    const blob = await res.blob();
    const bmp = await createImageBitmap(blob);
    imgCache[url] = bmp;
    return bmp;
  }

  function legendLines(l) {
    const first = "Size: " + l.size + "   Qty: " + l.qty;
    const bits = [];
    if (l.custom && l.name) bits.push("Name: " + l.name);
    if (l.custom && l.number) bits.push("Num: " + l.number);
    return [first, bits.join("   ·   ")];
  }

  function ellipsize(ctx, text, maxW) {
    if (ctx.measureText(text).width <= maxW) return text;
    while (text.length > 1 && ctx.measureText(text + "…").width > maxW) text = text.slice(0, -1);
    return text + "…";
  }

  async function renderPhoto(l, album) {
    const img = await loadCover(album.cover);
    const W = 900;
    const imgH = Math.round((img.height * W) / img.width);
    const [a, b] = legendLines(l);
    const bannerH = b ? 190 : 130;
    const c = document.createElement("canvas");
    c.width = W;
    c.height = imgH + bannerH;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, W, imgH);
    ctx.fillStyle = "#111";
    ctx.fillRect(0, imgH, W, bannerH);
    ctx.fillStyle = "#bbb";
    ctx.font = "24px Arial, sans-serif";
    ctx.fillText(ellipsize(ctx, shortTitle(album.title), W - 40), 20, imgH + 36);
    ctx.fillStyle = "#fff";
    ctx.font = "bold 46px Arial, sans-serif";
    ctx.fillText(a, 20, imgH + 92);
    if (b) {
      ctx.fillStyle = "#facc15";
      ctx.fillText(ellipsize(ctx, b, W - 40), 20, imgH + 156);
    }
    return c.toDataURL("image/jpeg", 0.92);
  }

  const download = (url, filename) => chrome.downloads.download({ url, filename, conflictAction: "uniquify", saveAs: false });

  let exporting = false;
  async function exportCart() {
    if (exporting || !state.lines.length) return;
    const msg = $("msg");
    const faltando = [];
    state.lines.forEach((l, i) => {
      if (!l.size || !(l.qty > 0)) faltando.push("#" + (i + 1) + " " + shortTitle(state.albums[l.albumId]?.title || ""));
    });
    if (faltando.length) {
      msg.textContent = "Escolha o tamanho de: " + faltando.join(" | ");
      return;
    }
    exporting = true;
    $("export").disabled = true;
    try {
      // data e hora locais, ex.: 2026-11-04_14-35-02 (permite gerar vários carrinhos no mesmo dia)
      const now = new Date();
      const p2 = (n) => String(n).padStart(2, "0");
      const date = `${now.getFullYear()}-${p2(now.getMonth() + 1)}-${p2(now.getDate())}_${p2(now.getHours())}-${p2(now.getMinutes())}-${p2(now.getSeconds())}`;
      await syncReferers();
      // tudo numa pasta só, agrupado por fornecedor (a ordem do carrinho dentro de cada um)
      const sups = [...new Set(state.lines.map((l) => state.albums[l.albumId]?.supplier).filter(Boolean))];
      const ordered = [];
      sups.forEach((sup) => state.lines.forEach((l) => { if (state.albums[l.albumId]?.supplier === sup) ordered.push(l); }));
      const folder = `order_${date}`;
      const resumo = [];
      const falhas = [];
      let pieces = 0;
      let ok = 0;
      let lastSup = null;
      for (let i = 0; i < ordered.length; i++) {
        const l = ordered[i];
        const album = state.albums[l.albumId];
        const sup = album.supplier;
        msg.textContent = `Gerando foto ${i + 1} de ${ordered.length}...`;
        try {
          const dataUrl = await renderPhoto(l, album);
          const nn = String(i + 1).padStart(2, "0");
          const parts = [nn, slug(sup), slug(shortTitle(album.title)), "Size " + l.size];
          if (l.custom && (l.name || l.number)) parts.push(slug(`${l.name} ${l.number}`));
          parts.push("Qty " + l.qty);
          await download(dataUrl, `${folder}/${parts.join(" - ")}.jpg`);
          if (sup !== lastSup) { resumo.push((lastSup ? "\n" : "") + `== ${sup} ==`); lastSup = sup; }
          pieces += l.qty;
          ok++;
          const [a, b] = legendLines(l);
          resumo.push(`${nn}. ${shortTitle(album.title)} | ${a.replace(/\s+/g, " ")}${b ? " | " + b.replace(/\s+/g, " ") : ""}`);
        } catch (e) {
          falhas.push(`#${i + 1} ${shortTitle(album.title)} (${sup}): ${e && e.message ? e.message : e}`);
        }
      }
      const txt = `Order - ${date}\n${ok} photo(s) · ${pieces} shirt(s)\n\n` + resumo.join("\n") + "\n";
      await download("data:text/plain;charset=utf-8," + encodeURIComponent(txt), `${folder}/resumo.txt`);
      msg.textContent = falhas.length
        ? `Pronto, mas ${falhas.length} foto(s) falharam: ` + falhas.join(" | ")
        : `Pronto! ${ok} foto(s) em Downloads/${folder}. Anexe no WhatsApp.`;
    } catch (err) {
      msg.textContent = "Erro ao exportar: " + (err && err.message ? err.message : err);
    } finally {
      exporting = false;
      $("export").disabled = !state.lines.length;
    }
  }

  // ---------- init ----------
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local" || !changes[KEY]) return;
    state = changes[KEY].newValue || { albums: {}, lines: [] };
    const a = document.activeElement;
    const typing = a && a.tagName === "INPUT" && a.type === "text";
    if (!typing) render();
  });
  load().then(render);
})();
