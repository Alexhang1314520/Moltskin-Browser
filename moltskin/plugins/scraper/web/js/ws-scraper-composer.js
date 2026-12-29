/* ============================================================================
 * Moltskin 数据采集工作台 — 采集编排器、任务弹窗与执行模块
 * ============================================================================ */
(function initMoltskinScraperComposer() {
  "use strict";

  const ctx = window.__moltskinScraper;
  const {
    SCRAPER_TPL_FIELDS,
    SCRAPER_SCENARIO_PRESETS,
    FIELD_LABELS_ZH,
    SCRAPER_BUILTIN_CHIPS,
    hub,
  } = ctx;

  function syncSjSourceModeUi(mode) {
    hub.sourceMode = ["urls", "search", "sublinks"].includes(mode) ? mode : "urls";
    document.querySelectorAll("#sjSourceModeTabs [data-sj-src]").forEach((b) => {
      b.classList.toggle("active", b.dataset.sjSrc === hub.sourceMode);
    });
    if ($("sjUrlsPane")) $("sjUrlsPane").hidden = hub.sourceMode === "search";
    if ($("sjSearchPane")) $("sjSearchPane").hidden = hub.sourceMode !== "search";
    if ($("sjUrlsLabel")) {
      $("sjUrlsLabel").textContent = hub.sourceMode === "sublinks"
        ? "目录页 / 列表页网址（将自动打开页面并点进里面的子链接抓取详情）"
        : "要抓取的网页链接（每行 1 个，支持 {1..5} 自动翻页）";
    }
    if ($("sjOptSublinks")) {
      if (hub.sourceMode === "sublinks" || hub.sourceMode === "search") $("sjOptSublinks").checked = true;
    }
  }

  function renderSjFieldChips() {
    const tpl = $("sjTemplate")?.value || "kol_contact";
    const isAi = tpl === "ai_prompt";
    if ($("sjAiPromptWrap")) $("sjAiPromptWrap").hidden = !isAi;
    if ($("sjFieldChipsWrap")) $("sjFieldChipsWrap").hidden = isAi;
    if ($("sjFields")) $("sjFields").value = hub.activeFields.join(", ");
    const listEl = $("sjFieldChipsList");
    if (!listEl || isAi) return;
    const baseCandidates = [...new Set([...(SCRAPER_TPL_FIELDS[tpl] || []), ...hub.activeFields])];
    listEl.innerHTML = baseCandidates.map((f) => {
      const on = hub.activeFields.includes(f);
      const lbl = FIELD_LABELS_ZH[f] || f;
      return `<button type="button" class="sj-field-chip${on ? " is-on" : ""}" data-sj-toggle-field="${esc(f)}">
        <span>${on ? "✓" : "+"}</span><span>${esc(lbl)}</span>
      </button>`;
    }).join("");
  }

  function syncSjTemplateUi(tpl) {
    hub.activeFields = [...(SCRAPER_TPL_FIELDS[tpl] || SCRAPER_TPL_FIELDS.custom_schema)];
    if ($("sjOptMarkdown")) $("sjOptMarkdown").checked = tpl === "article_markdown";
    renderSjFieldChips();
  }

  function openScraperJobModal(presetIdOrTpl = "kol_contact") {
    $("scraperJobForm")?.reset();
    const preset = SCRAPER_SCENARIO_PRESETS.find((p) => p.id === presetIdOrTpl || p.tpl === presetIdOrTpl);
    const tpl = preset ? preset.tpl : (SCRAPER_TPL_FIELDS[presetIdOrTpl] ? presetIdOrTpl : "kol_contact");
    const srcMode = preset?.srcMode || "urls";
    if ($("sjTemplate")) $("sjTemplate").value = tpl;
    syncSjSourceModeUi(srcMode);
    syncSjTemplateUi(tpl);
    if ($("sjName") && preset) $("sjName").placeholder = `留空自动命名，如：${preset.defaultName}`;
    if ($("sjUrls") && preset?.urlPlaceholder) $("sjUrls").placeholder = preset.urlPlaceholder;
    if ($("sjSubmitBtn")) $("sjSubmitBtn").textContent = "开始抓取";

    const eligibleIds = new Set((hub.dash?.eligible_profiles || []).map((x) => x.id));
    const sorted = [...(state.profiles || [])]
      .filter((p) => Boolean(p.store_guard_enabled) || !eligibleIds.size || eligibleIds.has(p.id))
      .sort((a, b) => profileSeq(a.id) - profileSeq(b.id));
    if ($("sjPoolGrid")) {
      $("sjPoolGrid").innerHTML = sorted.map((p) => {
        const guarded = Boolean(p.store_guard_enabled);
        return `<label class="pool-check-item${guarded ? " guarded" : ""}">
          <input type="checkbox" name="sjPoolPid" value="${esc(p.id)}" ${guarded ? "disabled" : ""}>
          <span>#${profileSeq(p.id)} ${esc(p.name)}${guarded ? " · 跨境店铺已排除" : ""}</span>
        </label>`;
      }).join("") || `<div class="muted" style="font-size:12px">暂无可用小号窗口</div>`;
    }
    openModal("scraperJobMask");
  }

  function renderLiveOpenWindowBar() {
    const bar = $("scraperLiveOpenBar");
    const btnWrap = $("slRunningWinButtons");
    if (!bar || !btnWrap || !hub.dash) return;
    const running = (hub.dash.eligible_profiles || []).filter((p) => Boolean(p.is_running) || p.status === "running");
    if (!running.length) {
      bar.hidden = true;
      return;
    }
    bar.hidden = false;
    btnWrap.innerHTML = running.map((p) => {
      const seq = profileSeq(p.id);
      return `<button class="btn small primary" type="button" data-sl-capture="${esc(p.id)}">抓取 #${seq} ${esc(p.name)}</button>`;
    }).join("");
  }

  function syncScraperUrlPlaceholder() {
    const winSel = $("scraperWindowSelect");
    const urlInp = $("scraperTargetUrl");
    if (!winSel || !urlInp) return;
    const selOpt = winSel.selectedOptions?.[0];
    const isRunning = selOpt?.dataset?.running === "1";
    urlInp.placeholder = isRunning
      ? "留空直接抓取该窗口当前页面，或粘贴新网址跳转抓取…"
      : "粘贴要抓取的网址（如 https://example.com），回车立即抓取…";
  }

  function renderScraperComposer() {
    // 1. Populate window picker (running windows first, then auto, then other eligible windows)
    const winSel = $("scraperWindowSelect");
    if (winSel && hub.dash) {
      const prevVal = winSel.value;
      const eligible = hub.dash.eligible_profiles || [];
      const running = eligible.filter((p) => Boolean(p.is_running) || p.status === "running");
      const stopped = eligible.filter((p) => !(Boolean(p.is_running) || p.status === "running"));
      const opts = [];
      if (running.length) {
        opts.push(`<optgroup label="已打开窗口（留空网址可直接抓当前页）">` + running.map((p) => {
          const seq = profileSeq(p.id);
          return `<option value="${esc(p.id)}" data-running="1">● #${seq} ${esc(p.name)}（已打开）</option>`;
        }).join("") + `</optgroup>`);
      }
      opts.push(`<option value="auto">自动选择采集窗口（免登录默认）</option>`);
      if (stopped.length) {
        opts.push(`<optgroup label="其他可用窗口">` + stopped.map((p) => {
          const seq = profileSeq(p.id);
          return `<option value="${esc(p.id)}">#${seq} ${esc(p.name)}</option>`;
        }).join("") + `</optgroup>`);
      }
      winSel.innerHTML = opts.join("");
      const allIds = new Set(["auto", ...eligible.map((p) => p.id)]);
      if (prevVal && allIds.has(prevVal)) {
        winSel.value = prevVal;
      } else if (running.length) {
        winSel.value = running[0].id;
      } else {
        winSel.value = "auto";
      }
      syncScraperUrlPlaceholder();
    }

    // 2. Render template chips (calm graphite active pill, no competing blue block)
    const wrap = $("scraperTemplateChips");
    if (wrap) {
      const customs = ctx.loadCustomScraperTemplates();
      const all = [...SCRAPER_BUILTIN_CHIPS, ...customs];
      if (!all.some((t) => t.id === hub.activeChipId)) hub.activeChipId = "tpl_ai";
      wrap.innerHTML = all.map((t) => {
        const active = t.id === hub.activeChipId;
        const isCustom = Boolean(t.custom);
        return `<button type="button" class="scr-tpl-pill${active ? " is-active" : ""}${isCustom ? " has-del" : ""}" data-scr-tpl-chip="${esc(t.id)}">
          <span>${esc(t.label)}</span>${isCustom ? `<span class="scr-tpl-del" data-scr-tpl-del="${esc(t.id)}" title="删除自定义模板" role="button" aria-label="删除模板">×</span>` : ""}
        </button>`;
      }).join("") + `<button type="button" class="scr-tpl-add" id="scraperAddTplChipBtn">+ 新建模板</button>`;
    }
  }

  function openNewScraperTplDrawer() {
    const drawer = $("scraperNewTplDrawer");
    if (!drawer) return;
    drawer.hidden = false;
    const curPrompt = ($("scraperTaskPrompt")?.value || "").trim();
    if ($("scraperNewTplPrompt") && curPrompt && !$("scraperNewTplPrompt").value.trim()) {
      $("scraperNewTplPrompt").value = curPrompt;
    }
    const activeTpl = ctx.allScraperTemplates().find((t) => t.id === hub.activeChipId);
    if ($("scraperNewTplBase") && activeTpl?.base) {
      $("scraperNewTplBase").value = activeTpl.base;
    }
    $("scraperNewTplName")?.focus();
  }

  function appendCustomSjField() {
    const inp = $("sjAddCustomFieldInput");
    const val = (inp?.value || "").trim();
    if (!val) return;
    if (!hub.activeFields.includes(val)) hub.activeFields.push(val);
    inp.value = "";
    renderSjFieldChips();
  }

  async function pushSelectedScraperRecords(ids) {
    if (!ids.length) {
      toast("请先勾选要转去跟进的记录", true);
      return;
    }
    try {
      const res = await api("/scraper-ops/records/push-to-social", {
        method: "POST",
        body: JSON.stringify({ record_ids: ids }),
      });
      toast(`已将 ${res.pushed_count} 条线索转去社媒跟进，并生成联系草稿`);
      window.loadScraperHub();
    } catch (err) { toast(err.message, true); }
  }

  async function runComposerScrape() {
    const winSel = $("scraperWindowSelect");
    const urlInp = $("scraperTargetUrl");
    const promptInp = $("scraperTaskPrompt");
    const btn = $("scraperRunNowBtn");
    const pid = winSel?.value || "auto";
    const isRunningWin = winSel?.selectedOptions?.[0]?.dataset?.running === "1";
    const rawUrl = (urlInp?.value || "").trim();
    const promptText = (promptInp?.value || "").trim();
    const activeTpl = ctx.allScraperTemplates().find((t) => t.id === hub.activeChipId) || SCRAPER_BUILTIN_CHIPS[0];
    const effectiveTpl = (promptText && activeTpl.id === "tpl_ai") ? "ai_prompt" : (activeTpl.base || "ai_prompt");

    if (!rawUrl && !isRunningWin) {
      toast("请粘贴要抓取的网址，或选择一个已打开的窗口直接抓当前页", true);
      urlInp?.focus();
      return;
    }

    if (btn) btn.disabled = true;
    try {
      // Case A: Already-open window selected & URL left blank → capture current live page immediately
      if (isRunningWin && !rawUrl) {
        ctx.updateScraperProcessMonitor("running", { title: "正在抓取已打开窗口的当前页面…", sub: "正在解析页面 DOM 与结构化字段", step: 2, pct: 45 });
        ctx.pushScrProcLog("已连接目标指纹窗口，正在读取当前页面内容…");
        const res = await api("/scraper-ops/capture-live", {
          method: "POST",
          body: JSON.stringify({
            profile_id: pid,
            template_key: effectiveTpl,
            ai_prompt: promptText,
            save_record: true,
          }),
        });
        if (res.blocked_by_verification) {
          ctx.pushScrProcLog(`⚠ ${res.warning || "遇到人机验证，已暂停"}`);
          ctx.updateScraperProcessMonitor("idle", { title: "遇到人机验证已暂停", sub: res.warning || "请先在窗口内完成验证", step: 2, pct: 45 });
          toast(res.warning || "当前页面正在显示人机验证，已自动停下", true);
        } else {
          const emails = res.emails || [];
          ctx.pushScrProcLog(`✓ 提取完成：${res.page_title || res.page_url}${emails.length ? `（邮箱：${emails[0]}）` : ""}`);
          ctx.pushScrProcLog("✓ 已自动归档至「采集结果与导出」数据集");
          ctx.updateScraperProcessMonitor("done", {
            title: `采集完成：${res.page_title || res.page_url}`,
            sub: `数据已写入数据集，前往「采集结果与导出」即可下载表格`,
            step: 4,
            pct: 100,
          });
          toast(`抓取成功${emails.length ? `（提取到邮箱：${emails[0]}）` : ""}`);
          await window.loadScraperHub();
        }
        return;
      }

      // Case B: Target URL provided → create & run scraping job using selected window (or auto pool)
      const targetUrl = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
      let hostLabel = targetUrl;
      try { hostLabel = new URL(targetUrl).hostname.replace(/^www\./, ""); } catch {}
      const jobName = activeTpl.custom
        ? `${activeTpl.label} · ${hostLabel}`
        : (promptText ? `${promptText.slice(0, 14)} · ${hostLabel}` : `${activeTpl.label} · ${hostLabel}`);

      ctx.updateScraperProcessMonitor("running", { title: `正在启动采集：${hostLabel}`, sub: "正在分配指纹窗口并加载页面…", step: 1, pct: 20 });
      ctx.pushScrProcLog(`创建采集任务「${jobName}」→ 目标：${targetUrl}`);

      const created = await api("/scraper-ops/jobs", {
        method: "POST",
        body: JSON.stringify({
          name: jobName,
          template_key: effectiveTpl,
          source_mode: "urls",
          target_urls: targetUrl,
          ai_prompt: promptText,
          schema_fields: SCRAPER_TPL_FIELDS[effectiveTpl] || SCRAPER_TPL_FIELDS.custom_schema,
          extract_contacts: effectiveTpl === "b2b_lead_directory" || effectiveTpl === "kol_contact",
          save_markdown: effectiveTpl === "article_markdown",
          save_screenshot: false,
          pool_profile_ids: pid === "auto" ? [] : [pid],
          rotate_every_n_urls: 5,
          scroll_rounds: 2,
          swap_out_after: !isRunningWin,
        }),
      });
      if (urlInp) urlInp.value = "";
      if (created?.id) {
        ctx.updateScraperProcessMonitor("running", { title: `正在加载并提取：${hostLabel}`, sub: "窗口已唤醒，正在执行页面解析与字段提取…", step: 2, pct: 55 });
        ctx.pushScrProcLog("已唤醒采集窗口，正在加载目标网页并提取结构化字段…");
        await api(`/scraper-ops/jobs/${created.id}/run`, {
          method: "POST",
          body: JSON.stringify({ async_run: true, reset_progress: true }),
        });
        toast(`已开始抓取 ${hostLabel}…`);
        setTimeout(() => { if (state.page === "scraper-hub") window.loadScraperHub(); }, 2000);
        setTimeout(() => { if (state.page === "scraper-hub") window.loadScraperHub(); }, 5000);
      }
      await window.loadScraperHub();
    } catch (err) {
      toast(err.message, true);
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  Object.assign(ctx, {
    syncSjSourceModeUi,
    renderSjFieldChips,
    syncSjTemplateUi,
    openScraperJobModal,
    renderLiveOpenWindowBar,
    syncScraperUrlPlaceholder,
    renderScraperComposer,
    openNewScraperTplDrawer,
    appendCustomSjField,
    pushSelectedScraperRecords,
    runComposerScrape,
  });
})();
