/* ============================================================================
 * Moltskin 数据采集工作台 — 多平台 Site CLI 采集接口市场、调试抽屉与执行模块
 * ============================================================================ */
(function initMoltskinScraperCliMarket() {
  "use strict";

  const ctx = window.__moltskinScraper;
  const {
    SCLI_QUICK_EXAMPLES,
    SCLI_HISTORY_KEY,
    SCLI_PLAT_ORDER,
    SCLI_CAT_ICON,
    SCLI_LOGIN_TEXT,
    SCLI_ITEM_METRICS,
    SCLI_META_LABELS,
    scliPrefs,
    scli,
  } = ctx;

  /* ---------- 市场：筛选与卡片 ---------- */
  function scliMatches(ep, f = scliPrefs.filters, q = scli.search) {
    if (f.plat !== "all" && ep.platform !== f.plat) return false;
    if (f.cat !== "all" && ep.category !== f.cat) return false;
    if (f.route !== "all" && ep.route !== f.route) return false;
    if (f.login === "none" && ep.login !== "none") return false;
    if (f.login === "login" && ep.login === "none") return false;
    if (q) {
      const hay = [ep.platform, ep.siteLabel, ep.key, ep.title, ep.label, ep.description, ep.category_label, ep.endpoint, ...(ep.fields || [])].join(" ").toLowerCase();
      return q.toLowerCase().split(/\s+/).filter(Boolean).every((t) => hay.includes(t));
    }
    return true;
  }

  function scliPill({ attr, value, active, label, count, iconHtml }) {
    return `<button type="button" class="smk-pill${active ? " active" : ""}" ${attr}="${esc(value)}" role="tab" aria-selected="${active}">
      ${iconHtml || ""}<span>${esc(label)}</span>${typeof count === "number" ? `<em>${count}</em>` : ""}
    </button>`;
  }

  function renderScliStats() {
    const el = $("scliStats");
    if (!el) return;
    const apiCnt = scli.endpoints.filter((e) => e.route === "api").length;
    const free = scli.endpoints.filter((e) => e.login === "none").length;
    const plats = new Set(scli.endpoints.map((e) => e.platform)).size;
    el.innerHTML = [
      `${plats} 平台`,
      `${apiCnt} 公共直连`,
      `${free} 免登录`,
    ].map((t) => `<span>${esc(t)}</span>`).join(`<i aria-hidden="true">·</i>`);
  }

  function renderScliFilters() {
    const f = scliPrefs.filters;
    const base = (key) => scli.endpoints.filter((e) => scliMatches(e, { ...f, [key]: "all" }));
    const platPool = base("plat");
    const catPool = base("cat");
    const sites = (scli.directory?.sites || []).toSorted((a, b) => SCLI_PLAT_ORDER.indexOf(a.platform) - SCLI_PLAT_ORDER.indexOf(b.platform));

    const platRow = $("scliPlatformGrid");
    if (platRow) {
      platRow.innerHTML = scliPill({ attr: "data-scli-plat", value: "all", active: f.plat === "all", label: "全部", count: platPool.length,
        iconHtml: `<svg class="i" aria-hidden="true"><use href="#i-layers"/></svg>` })
        + sites.map((s) => scliPill({
          attr: "data-scli-plat", value: s.platform, active: f.plat === s.platform, label: s.label.replace(/\s*\(.*\)$/, ""),
          count: platPool.filter((e) => e.platform === s.platform).length, iconHtml: ctx.renderScliPlatIcon(s.platform, "xs"),
        })).join("");
    }
    const catRow = $("scliCategoryRow");
    if (catRow) {
      catRow.innerHTML = scliPill({ attr: "data-scli-cat", value: "all", active: f.cat === "all", label: "全部", count: catPool.length,
        iconHtml: `<svg class="i" aria-hidden="true"><use href="#i-grid2"/></svg>` })
        + (scli.directory?.categories || []).map((c) => {
          const n = catPool.filter((e) => e.category === c.key).length;
          return scliPill({ attr: "data-scli-cat", value: c.key, active: f.cat === c.key, label: c.label, count: n,
            iconHtml: `<svg class="i" aria-hidden="true"><use href="#i-${SCLI_CAT_ICON[c.key] || "tag"}"/></svg>` });
        }).join("");
    }
    document.querySelectorAll("#page-scraper-cli [data-scli-toggle]").forEach((g) => {
      const cur = f[g.dataset.scliToggle];
      g.querySelectorAll("button[data-v]").forEach((b) => b.classList.toggle("active", b.dataset.v === cur));
    });
    const dirty = f.plat !== "all" || f.cat !== "all" || f.route !== "all" || f.login !== "all" || scli.search;
    if ($("scliResetFilters")) $("scliResetFilters").hidden = !dirty;
  }

  function scliCardHtml(ep) {
    const key = ctx.scliKey(ep.platform, ep.key);
    const run = scli.runs.get(key);
    const lastMs = scliPrefs.lastMsByKey[key];
    const latency = typeof lastMs === "number"
      ? `<span class="smk-lat" title="本机上次实测耗时">${lastMs} ms</span>`
      : (ep.benchmark_ms ? `<span class="smk-lat" title="真机实测参考耗时">${ep.benchmark_ms} ms</span>` : "");
    const st = run?.status === "running" ? `<span class="smk-state busy">运行中</span>`
      : run?.status === "ok" ? `<span class="smk-state ok">已有结果</span>`
      : run?.status === "error" ? `<span class="smk-state err">失败</span>`
      : `<span class="smk-card-cta">调试 <span aria-hidden="true">→</span></span>`;
    const epAction = ep.action || ep.cmd || String(ep.endpoint || "").split("/").filter(Boolean).pop() || "";
    return `<button type="button" class="smk-card" draggable="true" data-scli-open="${esc(key)}" data-ep-platform="${esc(ep.platform)}" data-ep-action="${esc(epAction)}" data-ep-endpoint="${esc(ep.endpoint)}" data-ep-title="${esc(ep.title)}" title="点击调试，或拖入右侧 AI 对话直接调用">
      <div class="smk-card-top">
        ${ctx.renderScliPlatIcon(ep.platform, "sm")}
        <span class="smk-card-plat">${esc(ep.siteLabel.replace(/\s*\(.*\)$/, ""))}</span>
        <span class="smk-route ${ep.route}">${ep.route === "api" ? "公共直连" : "指纹窗口"}</span>
      </div>
      <div class="smk-card-head">
        <div class="smk-card-title">${esc(ep.title)}</div>
        <code class="smk-card-path">${esc(ep.endpoint)}</code>
      </div>
      <div class="smk-card-desc">${esc(ep.description)}</div>
      <div class="smk-card-foot">
        <div class="smk-card-meta">
          <span class="smk-login ${ep.login}">${esc(SCLI_LOGIN_TEXT[ep.login] || "")}</span>
          ${latency}
        </div>
        ${st}
      </div>
    </button>`;
  }

  function renderScliGrid() {
    const grid = $("scliEndpointGrid");
    if (!grid) return;
    const list = scli.endpoints.filter((e) => scliMatches(e));
    if ($("scliResultCount")) $("scliResultCount").textContent = `共 ${list.length} 个接口${list.length !== scli.endpoints.length ? ` / ${scli.endpoints.length}` : ""}`;
    grid.innerHTML = list.length
      ? list.map(scliCardHtml).join("")
      : `<div class="smk-empty">
          <strong>没有匹配的接口</strong>
          <span>换个关键词，或者<button type="button" class="smk-link" data-scli-reset="1">清除全部筛选</button></span>
        </div>`;
    if (!grid.dataset.dragBound) {
      grid.dataset.dragBound = "1";
      grid.addEventListener("dragstart", (e) => {
        const card = e.target.closest(".smk-card[data-ep-platform]");
        if (!card || !e.dataTransfer) return;
        const payload = JSON.stringify({
          type: "endpoint",
          platform: card.dataset.epPlatform || "",
          action: card.dataset.epAction || "",
          endpoint: card.dataset.epEndpoint || "",
          title: card.dataset.epTitle || "",
        });
        e.dataTransfer.effectAllowed = "copy";
        e.dataTransfer.setData("application/x-moltskin-agent-drop", payload);
        e.dataTransfer.setData("text/plain", payload);
      });
    }
  }

  function renderScliHistory() {
    const row = $("scliHistoryRow");
    if (!row) return;
    const items = scli.history.filter((h) => Boolean(ctx.scliEndpoint(h.p, h.a))).slice(0, 8);
    row.hidden = !items.length;
    if (!items.length) { row.replaceChildren(); return; }
    row.innerHTML = `<span class="smk-recent-label">最近调用</span>` + items.map((h) => {
      const idx = scli.history.indexOf(h);
      const ep = ctx.scliEndpoint(h.p, h.a);
      return `<button type="button" class="smk-recent-chip" data-scli-hist="${idx}" title="${esc(ep?.title || h.a)}${h.q ? ` · ${esc(h.q)}` : ""}">
        ${ctx.renderScliPlatIcon(h.p, "xs")}<span>${esc(ep?.title || h.a)}${h.q ? ` · ${esc(h.q)}` : ""}</span>${typeof h.count === "number" ? `<em>${h.count}</em>` : ""}
      </button>`;
    }).join("") + `<button type="button" class="smk-link" id="scliHistoryClearBtn">清空</button>`;
  }

  function renderScliMarket() {
    const validPlats = new Set((scli.directory?.sites || []).map((s) => s.platform));
    if (scliPrefs.filters.plat !== "all" && validPlats.size && !validPlats.has(scliPrefs.filters.plat)) {
      scliPrefs.filters.plat = "all";
      ctx.scliSavePrefs();
    }
    renderScliStats();
    renderScliFilters();
    renderScliHistory();
    renderScliGrid();
    if ($("navScraperCliSites")) $("navScraperCliSites").textContent = String(scli.endpoints.length || 185);
  }

  /* ---------- 调试抽屉 ---------- */
  function scliOpenDrawer(platform, action, { query } = {}) {
    const ep = ctx.scliEndpoint(platform, action);
    if (!ep) return;
    const qi = $("scliQueryInput");
    if (qi && $("scliDrawer")?.open) scliPrefs.queryByKey[ctx.scliKey()] = qi.value;
    scli.platform = platform;
    scli.action = action;
    if (qi) qi.value = ep.accepts_query ? (query !== undefined ? query : (scliPrefs.queryByKey[ctx.scliKey()] || "")) : "";
    renderScliDrawer();
    const dlg = $("scliDrawer");
    if (dlg && !dlg.open) dlg.showModal();
    if (qi && ep.accepts_query) setTimeout(() => qi.focus(), 30);
  }

  function renderScliDrawer() {
    const ep = ctx.scliEndpoint();
    if (!ep) return;
    if ($("scliDrawerIco")) $("scliDrawerIco").innerHTML = ctx.renderScliPlatIcon(ep.platform, "lg");
    if ($("scliDrawerPlat")) $("scliDrawerPlat").textContent = `${ep.siteLabel} · ${ep.category_label}`;
    if ($("scliDrawerTitle")) $("scliDrawerTitle").textContent = ep.title;
    if ($("scliDrawerEndpoint")) $("scliDrawerEndpoint").textContent = ep.endpoint;
    if ($("scliDrawerDesc")) $("scliDrawerDesc").textContent = ep.description;
    if ($("scliDrawerBadges")) {
      $("scliDrawerBadges").innerHTML = [
        `<span class="smk-route ${ep.route}">${ep.route === "api" ? "公共直连" : "指纹窗口"}</span>`,
        `<span class="smk-login ${ep.login}">${esc(SCLI_LOGIN_TEXT[ep.login])}</span>`,
        ep.benchmark_ms ? `<span class="smk-lat">实测 ${ep.benchmark_ms} ms</span>` : "",
      ].join("");
    }
    if ($("scliDrawerFields")) {
      $("scliDrawerFields").innerHTML = (ep.fields || []).length
        ? `<span class="smk-fields-label">返回字段</span>` + ep.fields.map((f) => `<code>${esc(f)}</code>`).join("")
        : "";
    }
    const qi = $("scliQueryInput");
    if (qi) {
      qi.disabled = !ep.accepts_query;
      qi.placeholder = ep.accepts_query ? (ep.placeholder || "输入参数…") : "该接口无需参数，直接点击「运行」";
      qi.setAttribute("aria-invalid", "false");
    }
    if ($("scliQueryLabel")) $("scliQueryLabel").textContent = ep.accepts_query ? "query 参数" : "query 参数（无需填写）";
    if ($("scliQueryReq")) {
      $("scliQueryReq").hidden = !ep.accepts_query;
      $("scliQueryReq").textContent = ep.requires_query ? "必填" : "可选";
      $("scliQueryReq").classList.toggle("opt", !ep.requires_query);
    }
    const exRow = $("scliExamplesRow");
    if (exRow) {
      const exs = (SCLI_QUICK_EXAMPLES[ep.platform] || []).filter((x) => x.action === ep.key && x.query);
      exRow.innerHTML = exs.length
        ? `<span class="scli-row-label">示例</span>` + exs.map((x) => `<button type="button" class="scli-ex-chip" data-scli-exq="${esc(x.query)}">${esc(x.query)}</button>`).join("")
        : "";
      exRow.hidden = !exs.length;
    }
    const profSel = $("scliProfileSelect");
    if (profSel) {
      const profs = scli.directory?.eligible_profiles || [];
      const opt = (p) => `<option value="${esc(p.name)}">${esc(p.name)}${p.proxy_id ? " · 已绑代理" : ""}</option>`;
      const running = profs.filter((p) => p.is_running);
      const idle = profs.filter((p) => !p.is_running);
      const collectName = scli.directory?.collect_window || "";
      profSel.innerHTML = `<option value="">${collectName ? `采集窗口（${esc(collectName)}）` : "未指定（运行时选择）"}</option>`
        + (running.length ? `<optgroup label="运行中 · 秒级复用">${running.map(opt).join("")}</optgroup>` : "")
        + (idle.length ? `<optgroup label="待命窗口">${idle.map(opt).join("")}</optgroup>` : "");
      const want = scliPrefs.profileByPlat[ep.platform] || "";
      profSel.value = [...profSel.options].some((o) => o.value === want) ? want : "";
      profSel.disabled = ep.route === "api" && !want;
      profSel.title = ep.route === "api" ? "该接口默认走公共接口直连；若默认窗口绑定了代理会自动改走窗口以防 IP 泄露" : "";
    }
    if ($("scliLimitSelect")) $("scliLimitSelect").value = String(scliPrefs.limit || 8);
    if ($("scliSwapOutCheck")) $("scliSwapOutCheck").checked = Boolean(scliPrefs.swap);
    if ($("scliCmdFmtSelect")) $("scliCmdFmtSelect").value = scliPrefs.fmt || "table";
    scliSetTab(scli.tab);
    updateScliRunButton();
    renderScliResult();
  }

  function scliCurrentParams() {
    const ep = ctx.scliEndpoint();
    return {
      platform: scli.platform,
      action: scli.action,
      query: ep?.accepts_query ? ($("scliQueryInput")?.value || "").trim() : "",
      profile: $("scliProfileSelect")?.value || (ep?.route !== "api" ? (scli.directory?.collect_window || "") : ""),
      limit: Number($("scliLimitSelect")?.value || 8),
      swap_out_after: Boolean($("scliSwapOutCheck")?.checked),
    };
  }

  function scliBuildCode(kind) {
    const ep = ctx.scliEndpoint();
    const p = scliCurrentParams();
    const q = p.query || (ep?.requires_query ? "<关键词/链接>" : "");
    if (kind === "cli") {
      const quote = (s) => (/[\s@/"'&|;<>()$]/.test(s) ? `"${s.replace(/(["\\$`])/g, "\\$1")}"` : s);
      const parts = ["moltskin-browser", "site", p.platform, p.action];
      if (q) parts.push(quote(q));
      if (p.profile) parts.push("--profile", quote(p.profile));
      if (p.limit !== 8) parts.push("--limit", String(p.limit));
      const fmt = $("scliCmdFmtSelect")?.value || "table";
      if (fmt !== "json") parts.push("--format", fmt);
      return parts.join(" ");
    }
    const body = { platform: p.platform, action: p.action };
    if (q) body.query = q;
    if (p.profile) body.profile = p.profile;
    body.limit = p.limit;
    if (p.swap_out_after) body.swap_out_after = true;
    const url = `${location.origin}${scli.directory?.run_endpoint || "/api/v1/scraper-ops/site-cli/run"}`;
    if (kind === "curl") {
      const json = JSON.stringify(body).replace(/'/g, "'\\''");
      return `curl -s -X POST ${url} \\\n  -H "Authorization: Bearer $MOLTSKIN_TOKEN" \\\n  -H "Content-Type: application/json" \\\n  -d '${json}'`;
    }
    const pyVal = (v) => (typeof v === "boolean" ? (v ? "True" : "False") : JSON.stringify(v));
    const pyBody = Object.entries(body).map(([k, v]) => `        "${k}": ${pyVal(v)},`).join("\n");
    return `import os\nimport httpx\n\nresp = httpx.post(\n    "${url}",\n    headers={"Authorization": f"Bearer {os.environ['MOLTSKIN_TOKEN']}"},\n    json={\n${pyBody}\n    },\n    timeout=60,\n)\ndata = resp.json()["data"]\nprint(data.get("count"), data.get("items", [])[:3])`;
  }

  function scliSetTab(tab) {
    scli.tab = tab;
    scliPrefs.tab = tab;
    document.querySelectorAll("#scliDrawer [data-scli-tab]").forEach((b) => b.classList.toggle("active", b.dataset.scliTab === tab));
    const isResult = tab === "result";
    if ($("scliTabResult")) $("scliTabResult").hidden = !isResult;
    if ($("scliTabCode")) $("scliTabCode").hidden = isResult;
    if (!isResult) updateScliCode();
  }

  function updateScliCode() {
    if (scli.tab === "result") return;
    if ($("scliCmdPreview")) $("scliCmdPreview").textContent = scliBuildCode(scli.tab);
    if ($("scliCmdFmtSelect")) $("scliCmdFmtSelect").hidden = scli.tab !== "cli";
    if ($("scliCodeHint")) {
      $("scliCodeHint").textContent = scli.tab === "cli"
        ? "在终端运行（需本机 Moltskin 服务已启动）"
        : "本机 HTTP 接口 · 将 $MOLTSKIN_TOKEN 替换为面板访问 Token";
    }
  }

  function updateScliRunButton() {
    const ep = ctx.scliEndpoint();
    const runBtn = $("scliRunBtn");
    const runLbl = $("scliRunBtnLabel");
    const qi = $("scliQueryInput");
    const run = ctx.scliCurrentRun();
    const q = (qi?.value || "").trim();
    if ($("scliClearQueryBtn")) $("scliClearQueryBtn").hidden = !q || Boolean(qi?.disabled);
    if (!runBtn || !runLbl) return;
    if (run?.status === "running") {
      runBtn.disabled = true;
      runLbl.textContent = `运行中 ${((Date.now() - run.startedAt) / 1000).toFixed(1)}s`;
      return;
    }
    const missing = Boolean(ep?.requires_query) && !q;
    runBtn.disabled = missing;
    runBtn.title = missing ? "请先填写 query 参数" : "回车也可运行";
    runLbl.textContent = run?.status === "ok" ? "重新运行" : "运行";
  }

  function scliSyncTicker() {
    const anyRunning = [...scli.runs.values()].some((r) => r.status === "running");
    if (anyRunning && !scli.ticker) {
      scli.ticker = setInterval(() => {
        if ($("scliDrawer")?.open) updateScliRunButton();
        const run = ctx.scliCurrentRun();
        const el = $("scliRunningElapsed");
        if (run?.status === "running" && el) el.textContent = ((Date.now() - run.startedAt) / 1000).toFixed(1);
      }, 100);
    } else if (!anyRunning && scli.ticker) {
      clearInterval(scli.ticker);
      scli.ticker = null;
    }
  }

  /* ---------- 结果渲染 ---------- */
  function scliEmptyHtml(iconName, title, sub, extra = "") {
    return `<div class="panel-empty-clean" style="padding:36px 20px">
      <span class="empty-badge"><svg class="i"><use href="#i-${iconName}"/></svg></span>
      <strong>${title}</strong><span>${sub}</span>${extra}
    </div>`;
  }

  function renderScliResult() {
    const toolbar = $("scliResultToolbar");
    const body = $("scliResultBody");
    if (!body) return;
    const ep = ctx.scliEndpoint();
    const run = ctx.scliCurrentRun();
    const res = ctx.scliCurrentResult();
    if (toolbar) toolbar.hidden = !res;
    if ($("scliSaveRecordsBtn")) $("scliSaveRecordsBtn").disabled = !res || Boolean(run?.saved);

    if (!run) {
      body.innerHTML = scliEmptyHtml("play", "还没有运行",
        ep?.requires_query ? "填写 query 参数后按回车或点击「运行」，响应会显示在这里" : "该接口无需参数，直接点击「运行」");
      return;
    }
    if (run.status === "running") {
      body.innerHTML = `<div class="scli-loading">
        <div class="scli-spinner" aria-hidden="true"></div>
        <strong>正在调用 ${esc(ep?.endpoint || "")}${run.query ? ` · ${esc(run.query)}` : ""}</strong>
        <span>已用时 <b id="scliRunningElapsed">0.0</b>s · ${ep?.route === "api" ? "优先走公共接口直连" : "复用隔离指纹窗口提取页面数据"}</span>
        <span class="muted" style="font-size:11.5px">可以关闭抽屉继续浏览其他接口，完成后会提示</span>
      </div>`;
      return;
    }
    if (run.status === "error") {
      body.innerHTML = scliEmptyHtml("x", "调用失败", esc(run.error || "未知错误"),
        `<div style="display:flex;gap:8px;margin-top:12px"><button type="button" class="btn small primary" data-scli-retry="1">重试</button><button type="button" class="btn small" data-scli-goto-windows="1">检查指纹窗口</button></div>`);
      return;
    }

    toolbar?.querySelectorAll("[data-scli-view]").forEach((b) => b.classList.toggle("active", b.dataset.scliView === scli.viewMode));
    const items = Array.isArray(res.items) ? res.items : [];
    if ($("scliCopyLinksBtn")) $("scliCopyLinksBtn").hidden = !items.some((it) => it && it.url);
    const badges = $("scliTelemetryBadges");
    if (badges) {
      badges.innerHTML = [
        res.mode === "fast_api"
          ? `<span class="ops-badge ok">API 直连</span>`
          : res.mode === "window_fetch"
            ? `<span class="ops-badge ok" title="隔离世界白名单 fetch 直连（走窗口代理与 Cookie，零页面渲染）">⚡ 窗口直连 · ${esc(res.profile || "isolated")}</span>`
            : res.mode === "network_intercept"
              ? `<span class="ops-badge ok" title="CDP Network 旁路截获原始 JSON（零逆向、零 DOM 解析）">⚡ 旁路 JSON · ${esc(res.profile || "isolated")}</span>`
              : `<span class="ops-badge ok" title="隔离指纹窗口 DOM 提取">窗口 · ${esc(res.profile || "isolated")}</span>`,
        `<span class="ops-badge">${Number(res.elapsed_ms || 0)} ms</span>`,
        typeof res.count === "number" ? `<span class="ops-badge">${res.count} 条</span>` : "",
        res.hibernated_after ? `<span class="ops-badge warn">已休眠</span>` : "",
        res.login_required ? `<span class="ops-badge danger">需登录验证</span>` : "",
        run.saved ? `<span class="ops-badge ok">已存入</span>` : "",
      ].filter(Boolean).join("");
    }
    if (scli.viewMode === "md") { body.innerHTML = `<pre class="scli-code-view">${esc(res.markdown_preview || "")}</pre>`; return; }
    if (scli.viewMode === "json") {
      const clone = { ...res };
      delete clone.markdown_preview;
      body.innerHTML = `<pre class="scli-code-view">${esc(JSON.stringify(clone, null, 2))}</pre>`;
      return;
    }

    const sections = [];
    if (res.login_required) {
      sections.push(`<div class="scli-warn-bar">该平台触发了登录墙或验证。请到「管理指纹窗口」打开 <b>${esc(res.profile || "")}</b> 手动登录一次，之后即可免登录复用。</div>`);
    }
    const pm = res.profile_meta;
    if (pm && typeof pm === "object" && Object.values(pm).some(Boolean)) {
      const cards = Object.entries(pm).filter(([, v]) => v).map(([k, v]) => `<div class="scli-stat-box${["bio", "description"].includes(k) ? " wide" : ""}">
        <div class="k">${esc(SCLI_META_LABELS[k] || k)}</div><div class="v">${esc(String(v).slice(0, 240))}</div></div>`);
      if (cards.length) sections.push(`<div class="scli-meta-banner">${cards.join("")}</div>`);
    }
    const detailObj = res.product || res.video || res.note;
    if (detailObj && typeof detailObj === "object") {
      const cards = Object.entries(detailObj)
        .filter(([, v]) => v !== null && v !== undefined && v !== "" && !(Array.isArray(v) && !v.length))
        .map(([k, v]) => {
          const val = Array.isArray(v) ? v.join(" · ") : (typeof v === "object" ? JSON.stringify(v) : String(v));
          return `<div class="scli-stat-box${val.length > 60 ? " wide" : ""}"><div class="k">${esc(k)}</div><div class="v" style="font-size:12.5px;font-weight:500">${esc(val.slice(0, 320))}</div></div>`;
        });
      if (cards.length) sections.push(`<div class="scli-meta-banner">${cards.join("")}</div>`);
    }
    if (res.transcript_text) {
      sections.push(`<div style="padding:12px 16px;border-bottom:1px solid var(--border-soft)">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;gap:8px">
          <strong style="font-size:12.5px">字幕 · ${Number(res.segment_count || 0)} 段 · ${esc(res.language || "auto")}</strong>
          <button type="button" class="btn small" data-scli-copy-transcript="1">复制全部字幕</button>
        </div>
        <pre class="scli-code-view" style="border-radius:8px;border:1px solid var(--border-soft);max-height:260px">${esc(res.transcript_text)}</pre>
      </div>`);
    }
    if (items.length) {
      const rows = items.map((it, i) => {
        const title = String(it.title || it.text || it.name || it.repo || `条目 #${i + 1}`).slice(0, 200);
        const url = it.url || "";
        const safeUrl = safeHttpUrl(url);
        const author = String(it.author || it.channel || it.owner || it.company || "").slice(0, 60);
        const metrics = SCLI_ITEM_METRICS.filter(([k]) => it[k] !== undefined && it[k] !== null && it[k] !== "")
          .map(([k, l]) => `<span class="scli-metric"><i>${l}</i>${esc(String(it[k]))}</span>`).join("");
        const desc = it.description || it.snippet;
        return `<tr>
          <td class="scli-td-idx">${i + 1}</td>
          <td>
            <div class="scli-item-title">${safeUrl ? `<a href="${esc(safeUrl)}" target="_blank" rel="noopener noreferrer">${esc(title)}</a>` : esc(title)}</div>
            ${author ? `<div class="muted scli-item-desc">${esc(author)}</div>` : ""}
            ${desc ? `<div class="muted scli-item-desc">${esc(String(desc).slice(0, 160))}</div>` : ""}
          </td>
          <td class="scli-td-metrics">${metrics || `<span class="muted">—</span>`}</td>
          <td class="scli-td-act">${url ? `<button type="button" class="icon-btn" data-scli-copy-url="${esc(url)}" title="复制链接" aria-label="复制链接">${icon("copy")}</button>` : ""}</td>
        </tr>`;
      }).join("");
      sections.push(`<table class="grid aiw-table scli-items-table" aria-label="接口响应结果">
        <thead><tr><th class="scli-td-idx">#</th><th>标题 / 作者</th><th class="scli-td-metrics">核心指标</th><th class="scli-td-act"></th></tr></thead>
        <tbody>${rows}</tbody></table>`);
    }
    if (!sections.length) {
      sections.push(scliEmptyHtml("search", "没有提取到数据", "换个参数，或先在对应指纹窗口登录 / 预热该平台后再试",
        `<div style="margin-top:12px"><button type="button" class="btn small" data-scli-retry="1">重试</button></div>`));
    }
    body.innerHTML = sections.join("");
  }

  /* ---------- 执行 ---------- */
  async function runScliActionNow() {
    const ep = ctx.scliEndpoint();
    if (!ep) return;
    const key = ctx.scliKey();
    if (scli.runs.get(key)?.status === "running") return;
    const params = scliCurrentParams();
    if (ep.requires_query && !params.query) {
      $("scliQueryInput")?.setAttribute("aria-invalid", "true");
      $("scliQueryInput")?.focus();
      return;
    }
    if (ep.route !== "api" && !params.profile) {
      toast("这个接口需要在浏览器窗口里运行：请先在左侧「采集窗口」里指定窗口，或在下方「执行窗口」里选择一个", true);
      return;
    }
    scliPrefs.queryByKey[key] = params.query;
    ctx.scliSavePrefs();
    scli.runs.set(key, { status: "running", startedAt: Date.now(), query: params.query });
    scliSyncTicker();
    renderScliResult();
    updateScliRunButton();
    renderScliGrid();
    if (scli.tab !== "result") scliSetTab("result");

    try {
      const result = await api("/scraper-ops/site-cli/run", { method: "POST", body: JSON.stringify(params) });
      scli.runs.set(key, { status: "ok", result, query: params.query });
      if (typeof result?.elapsed_ms === "number") scliPrefs.lastMsByKey[key] = result.elapsed_ms;
      ctx.scliSavePrefs();
      scli.history = [{ p: ep.platform, a: ep.key, q: params.query, count: typeof result?.count === "number" ? result.count : undefined, ts: Date.now() },
        ...scli.history.filter((h) => !(h.p === ep.platform && h.a === ep.key && h.q === params.query))].slice(0, 12);
      try { localStorage.setItem(SCLI_HISTORY_KEY, JSON.stringify(scli.history)); } catch (_) { /* quota */ }
      toast(`${ep.title} 完成：${typeof result?.count === "number" ? `${result.count} 条 · ` : ""}${result?.elapsed_ms || 0} ms`);
    } catch (err) {
      scli.runs.set(key, { status: "error", error: err.message || "调用失败", query: params.query });
      if (key !== ctx.scliKey() || !$("scliDrawer")?.open) toast(`${ep.title} 失败：${err.message || ""}`, true);
    } finally {
      scliSyncTicker();
      renderScliHistory();
      renderScliGrid();
      if (key === ctx.scliKey()) { renderScliResult(); updateScliRunButton(); }
    }
  }

  async function scliSaveCurrent() {
    const run = ctx.scliCurrentRun();
    if (!run || run.status !== "ok" || run.saved) return;
    if ($("scliSaveRecordsBtn")) $("scliSaveRecordsBtn").disabled = true;
    try {
      const saved = await api("/scraper-ops/site-cli/save-records", { method: "POST", body: JSON.stringify(run.result) });
      run.saved = true;
      toast(`已存入「${saved.job_name}」${saved.saved_count} 条，可在结果库导出 CSV / Markdown`);
      scliRefreshRecCount(true);
      renderScliResult();
    } catch (err) {
      if ($("scliSaveRecordsBtn")) $("scliSaveRecordsBtn").disabled = false;
      toast(err.message || "存入结果库失败", true);
    }
  }

  async function scliRefreshRecCount(reloadHub = false) {
    try {
      if (reloadHub && typeof window.loadScraperHub === "function") await window.loadScraperHub();
      const dash = await api("/scraper-ops/dashboard");
      const total = Number(dash?.summary?.total_records || 0);
      const el = $("scliRecCount");
      if (el) { el.textContent = String(total); el.hidden = total <= 0; }
    } catch (_) { /* ignore */ }
  }

  function scliDownloadCurrent() {
    const res = ctx.scliCurrentResult();
    if (!res) return;
    const asMd = scli.viewMode === "md";
    const clone = { ...res };
    delete clone.markdown_preview;
    const blob = asMd
      ? new Blob([res.markdown_preview || ""], { type: "text/markdown;charset=utf-8" })
      : new Blob([JSON.stringify(clone, null, 2)], { type: "application/json;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `moltskin-${res.platform}-${res.action}-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "")}.${asMd ? "md" : "json"}`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  function scliSetFilter(key, value) {
    scliPrefs.filters[key] = value;
    ctx.scliSavePrefs();
    renderScliFilters();
    renderScliGrid();
  }

  window.loadScraperCliHub = async function loadScraperCliHub() {
    try {
      scli.directory = await api("/scraper-ops/site-cli/directory");
      scli.endpoints = [];
      const sites = (scli.directory.sites || []).toSorted((a, b) => SCLI_PLAT_ORDER.indexOf(a.platform) - SCLI_PLAT_ORDER.indexOf(b.platform));
      for (const s of sites) {
        for (const m of s.actions_meta || []) scli.endpoints.push({ ...m, platform: s.platform, siteLabel: s.label });
      }
      const f = scliPrefs.filters;
      if (f.plat !== "all" && !sites.some((s) => s.platform === f.plat)) f.plat = "all";
      scli.history = scli.history.filter((h) => Boolean(ctx.scliEndpoint(h.p, h.a)));
      renderScliMarket();
      if ($("scliDrawer")?.open) renderScliDrawer();
      scliRefreshRecCount();
    } catch (err) {
      toast(err.message || "加载采集接口目录失败", true);
    }
  };

  Object.assign(ctx, {
    scliMatches,
    scliPill,
    renderScliStats,
    renderScliFilters,
    scliCardHtml,
    renderScliGrid,
    renderScliHistory,
    renderScliMarket,
    scliOpenDrawer,
    renderScliDrawer,
    scliCurrentParams,
    scliBuildCode,
    scliSetTab,
    updateScliCode,
    updateScliRunButton,
    scliSyncTicker,
    scliEmptyHtml,
    renderScliResult,
    runScliActionNow,
    scliSaveCurrent,
    scliRefreshRecCount,
    scliDownloadCurrent,
    scliSetFilter,
  });
})();
