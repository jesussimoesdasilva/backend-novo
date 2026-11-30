(function () {
  function norm(t) {
    return String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  }

  function ativarBuscaNosSelects() {
    document.querySelectorAll("select").forEach(function (sel) {
      if (sel.dataset.buscaAtiva || sel.options.length <= 8) return;
      if (sel.id && sel.id.toLowerCase().includes("mes")) return;

      sel.dataset.buscaAtiva = "1";
      const inp = document.createElement("input");
      inp.type = "search";
      inp.placeholder = "🔍 Pesquisar na lista abaixo (" + (sel.options.length - 1) + " itens)...";
      inp.style.cssText = "width:100%;padding:8px 12px;margin-bottom:6px;border-radius:8px;border:1px solid #d4a017;background:#0f172a;color:#f8fafc;font-size:13px;outline:none;";

      let cacheOpcoes = [];
      function atualizarCache() {
        cacheOpcoes = Array.from(sel.options).map(function (o) {
          return { value: o.value, text: o.text, disabled: o.disabled };
        });
      }
      atualizarCache();

      const obs = new MutationObserver(function () {
        if (!inp.value) atualizarCache();
      });
      obs.observe(sel, { childList: true });

      inp.addEventListener("input", function () {
        const q = norm(inp.value);
        const valorAtual = sel.value;
        sel.innerHTML = "";
        cacheOpcoes.forEach(function (op, idx) {
          if (idx === 0 && !op.value) {
            const opt = new Option(op.text, op.value);
            opt.disabled = op.disabled;
            sel.add(opt);
          } else if (!q || norm(op.text).includes(q)) {
            sel.add(new Option(op.text, op.value));
          }
        });
        if (q && sel.options.length > 1) {
          sel.selectedIndex = sel.options[0].value ? 0 : 1;
          sel.dispatchEvent(new Event("change"));
        } else if (!q) {
          sel.value = valorAtual;
        }
      });

      sel.parentNode.insertBefore(inp, sel);
    });
  }

  setInterval(ativarBuscaNosSelects, 1200);
  document.addEventListener("DOMContentLoaded", ativarBuscaNosSelects);
})();
