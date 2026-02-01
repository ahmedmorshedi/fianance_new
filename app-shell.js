export function renderAppShell({ active, title, subtitle, showProfileCard = false }) {
  const nav = [
    { id: "home", label: "الرئيسية", href: "./index.html" },
    { id: "product", label: "تسعير المنتج", href: "./page1-product-pricing.html" },
    { id: "checkout", label: "السلة/الدفع", href: "./page2-checkout.html" },
    { id: "refunds", label: "الاسترجاعات", href: "./page3-refunds.html" },
    { id: "logs", label: "سجل النظام", href: "./page4-logs.html" },
  ];

  const header = document.createElement("header");
  header.className = "sticky top-0 z-50 backdrop-blur-md bg-sky-200/60 border-b border-slate-200/60 shadow-[0_6px_20px_rgba(15,23,42,0.05)]";
  header.innerHTML = `
    <div class="container mx-auto max-w-7xl px-6 py-2 flex items-center justify-between gap-3 flex-wrap md:flex-nowrap">
      <div class="flex items-center gap-2 min-w-0">
        <div class="h-8 w-8 rounded-lg bg-white/90 border border-border/80 shadow-sm flex items-center justify-center">
          <img class="h-6 w-6 object-contain" src="./assets/logo-ahmed.svg" alt="Ahmed Mourshedy logo"/>
        </div>
        <div class="flex flex-col gap-0.5 leading-tight min-w-0">
          <div class="font-bold tracking-wide flex items-center gap-2">
            <span class="text-[14px]">Ahmed Mourshedy</span>
            <span class="text-[11px] px-2 py-0.5 border border-border rounded-full text-muted bg-white/75">المتاجر الإلكترونية</span>
          </div>
          <div class="text-[12px] text-muted leading-snug hidden lg:block">حلول مالية للمتاجر الإلكترونية بشكل عام</div>
        </div>
      </div>

      <nav class="flex gap-1.5 flex-wrap items-center" aria-label="Main navigation">
        ${nav.map(n => `
          <a href="${n.href}" 
             ${n.action ? `data-action="${n.action}"` : ""}
             class="text-[12px] px-2.5 py-1.5 border rounded-[11px] transition-all no-underline ${n.id === active
      ? "border-accent/35 shadow-[0_8px_16px_rgba(79,70,229,0.14)] bg-white text-accent font-bold"
      : "border-border bg-white/70 shadow-[0_6px_12px_rgba(15,23,42,0.06)] text-muted hover:bg-white"
    }">
            ${escapeHtml(n.label)}
          </a>
        `).join("")}
      </nav>
    </div>
  `;

  document.body.prepend(header);

  // Bind actions
  document.querySelectorAll('a[data-action="downloadLogs"]').forEach(el => {
    el.addEventListener("click", (e) => {
      e.preventDefault();
      import("./utils.js").then(mod => mod.Logger.exportLogs());
    });
  });

  // optional page header block inside .container if exists
  // We look for .container (was .wrap) which is the main wrapper now.
  const wrap = document.querySelector(".container");
  if (wrap && (title || subtitle)) {
    const top = document.createElement("div");
    top.className = "mt-2 mb-2 flex items-start justify-between gap-3 flex-wrap w-full";
    top.innerHTML = `
      <div>
        <h1 class="text-base font-bold m-0">${escapeHtml(title || "")}</h1>
        <div class="mt-1 text-[11px] text-muted leading-relaxed max-w-[900px]">${escapeHtml(subtitle || "")}</div>
      </div>
      ${showProfileCard ? `
        <div class="flex items-center gap-3 bg-white/80 border border-border rounded-2xl px-3 py-2 shadow-sm">
        <div class="relative">
          <img src="./photopersonal.png" alt="Ahmed Mourshedy" loading="lazy"
            class="h-14 w-14 rounded-full object-cover border border-white shadow" />
          <span class="absolute -bottom-1 -left-1 h-4 w-4 bg-emerald-400 border-2 border-white rounded-full"></span>
        </div>
        <div class="min-w-0">
          <div class="text-sm font-bold leading-tight">Ahmed Mourshedy</div>
          <div class="text-[11px] text-muted">مصمم النظام</div>
        </div>
      </div>
      ` : ""}
    `;
    wrap.prepend(top);
  }
}

function escapeHtml(s) {
  return String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
