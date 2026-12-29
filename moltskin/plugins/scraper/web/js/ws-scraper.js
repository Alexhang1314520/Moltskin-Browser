/* Moltskin Scraper Hub & 14-Platform CLI Acquisition Marketplace — Event Wiring & Page Hooks Entrypoint.
 * Loaded after ws-scraper-state / ws-scraper-composer / ws-scraper-results / ws-scraper-cli-market.
 */
(function () {
  "use strict";

  const ctx = window.__moltskinScraper;
  const { SCLI_HISTORY_KEY, scliPrefs, hub, scli } = ctx;

  /* ---------------- 5. 网页数据采集工作台事件绑定 ---------------- */
  $("scraperWindowSelect")?.addEventListener("change", ctx.syncScraperUrlPlaceholder);
  $("scraperRunNowBtn")?.addEventListener("click", ctx.runComposerScrape);
  $("scraperTargetUrl")?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      if (e.isComposing || e.keyCode === 229) return;
      e.preventDefault();
      ctx.runComposerScrape();
    }
  });
  $("scraperTaskPrompt")?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      if (e.isComposing || e.keyCode === 229) return;
      e.preventDefault();
      ctx.runComposerScrape();
    }
  });
  $("scraperOpenNewTplBtn")?.addEventListener("click", ctx.openNewScraperTplDrawer);
  $("scraperSaveTplCancelBtn")?.addEventListener("click", () => {
    if ($("scraperNewTplDrawer")) $("scraperNewTplDrawer").hidden = true;
  });
  $("scraperSaveTplConfirmBtn")?.addEventListener("click", () => {
    const name = ($("scraperNewTplName")?.value || "").trim();
    const prompt = ($("scraperNewTplPrompt")?.value || "").trim();
    const base = $("scraperNewTplBase")?.value || "ai_prompt";
    if (!name) {
      toast("请填写模板名称", true);
      $("scraperNewTplName")?.focus();
      return;
    }
    const list = ctx.loadCustomScraperTemplates();
    const id = `custom_${Date.now().toString(36)}`;
    list.push({ id, label: name, base, prompt, custom: true });
    ctx.saveCustomScraperTemplates(list);
    hub.activeChipId = id;
    if ($("scraperTaskPrompt") && prompt) $("scraperTaskPrompt").value = prompt;
    if ($("scraperNewTplName")) $("scraperNewTplName").value = "";
    if ($("scraperNewTplPrompt")) $("scraperNewTplPrompt").value = "";
    if ($("scraperNewTplDrawer")) $("scraperNewTplDrawer").hidden = true;
    ctx.renderScraperComposer();
    toast(`已保存模板「${name}」`);
  });

  $("scraperHubRecSearch")?.addEventListener("input", ctx.renderScraperHubResults);
  $("scraperHubRecJobFilter")?.addEventListener("change", ctx.renderScraperHubResults);
  $("scraperHubRecRefreshBtn")?.addEventListener("click", () => window.loadScraperHub());
  $("scraperHubCopyEmailsBtn")?.addEventListener("click", async () => {
    const emails = [...new Set(
      (hub.dash?.records || [])
        .flatMap((r) => String(r.data?.email || r.data?.["邮箱"] || "").split(","))
        .map((x) => x.trim())
        .filter(Boolean)
    )];
    if (!emails.length) return toast("当前结果中还没有提取到邮箱地址", true);
    await navigator.clipboard.writeText(emails.join("\n")).catch(() => {});
    toast(`已复制全部 ${emails.length} 个去重邮箱`);
  });
  $("scraperHubExportCsvBtn")?.addEventListener("click", () => {
    const jf = $("scraperHubRecJobFilter")?.value || "all";
    const qs = jf !== "all" ? `?job_id=${encodeURIComponent(jf)}` : "";
    downloadAuthedFile(`/api/v1/scraper-ops/records/export.csv${qs}`, `moltskin-scraper-${new Date().toISOString().slice(0, 10)}.csv`, "已导出 Excel (CSV) 文件");
  });
  $("scraperHubExportMdBtn")?.addEventListener("click", () => {
    const jf = $("scraperHubRecJobFilter")?.value || "all";
    const qs = jf !== "all" ? `?job_id=${encodeURIComponent(jf)}` : "";
    downloadAuthedFile(`/api/v1/scraper-ops/records/export.md${qs}`, `moltskin-scraper-${new Date().toISOString().slice(0, 10)}.md`, "已导出 Markdown 文档");
  });

  $("scraperJobSearch")?.addEventListener("input", ctx.renderScraperHub);
  $("scraperJobTplFilter")?.addEventListener("change", ctx.renderScraperHub);
  $("scraperJobStatusFilter")?.addEventListener("change", ctx.renderScraperHub);
  $("scraperRefreshBtn")?.addEventListener("click", () => window.loadScraperHub());
  $("scraperRecJobFilter")?.addEventListener("change", () => window.loadScraperHub());
  $("scraperRecSearch")?.addEventListener("input", ctx.renderScraperResultsPage);
  $("scraperSelectAllRecs")?.addEventListener("change", (e) => {
    const checked = e.target.checked;
    document.querySelectorAll("#scraperRecordsRows .scr-rec-cb").forEach((cb) => { cb.checked = checked; });
  });

  // Rich Modal Interactions
  $("sjSourceModeTabs")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-sj-src]");
    if (btn) ctx.syncSjSourceModeUi(btn.dataset.sjSrc);
  });
  $("sjTemplate")?.addEventListener("change", () => ctx.syncSjTemplateUi($("sjTemplate").value));
  $("sjInsertPageRangeBtn")?.addEventListener("click", () => {
    const ta = $("sjUrls");
    if (!ta) return;
    const cur = ta.value.trim();
    ta.value = cur ? `${cur}\nhttps://example.com/list?page={1..5}` : "https://example.com/list?page={1..5}";
    ta.focus();
  });
  $("scraperJobForm")?.addEventListener("click", (e) => {
    const aiEx = e.target.closest("[data-sj-ai-ex]");
    if (aiEx && $("sjAiPrompt")) {
      $("sjAiPrompt").value = aiEx.dataset.sjAiEx;
      $("sjAiPrompt").focus();
      return;
    }
    const chip = e.target.closest("[data-sj-toggle-field]");
    if (chip) {
      const f = chip.dataset.sjToggleField;
      if (hub.activeFields.includes(f)) {
        if (hub.activeFields.length > 1) hub.activeFields = hub.activeFields.filter((x) => x !== f);
      } else {
        hub.activeFields.push(f);
      }
      ctx.renderSjFieldChips();
    }
  });
  $("sjAddCustomFieldBtn")?.addEventListener("click", ctx.appendCustomSjField);
  $("sjAddCustomFieldInput")?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      if (e.isComposing || e.keyCode === 229) return;
      e.preventDefault();
      ctx.appendCustomSjField();
    }
  });

  $("scraperNewJobBtn")?.addEventListener("click", () => ctx.openScraperJobModal("kol_contact"));
  $("scraperQuickViewRecsBtn")?.addEventListener("click", () => go("scraper-results"));
  $("scraperGoCliBtn")?.addEventListener("click", () => go("scraper-cli"));
  $("sjAutoStart")?.addEventListener("change", () => {
    if ($("sjSubmitBtn")) $("sjSubmitBtn").textContent = $("sjAutoStart").checked ? "开始抓取" : "保存任务";
  });

  $("scraperJobForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const submitBtn = $("sjSubmitBtn");
    if (submitBtn) submitBtn.disabled = true;
    try {
      const poolIds = [...document.querySelectorAll('input[name="sjPoolPid"]:checked')].map((el) => el.value);
      const autoStart = Boolean($("sjAutoStart")?.checked);
      const searchMaxSub = Number($("sjMaxSublinks")?.value ?? 5);
      const followSub = hub.sourceMode === "search"
        ? (searchMaxSub > 0 || Boolean($("sjOptSublinks")?.checked))
        : (hub.sourceMode === "sublinks" || Boolean($("sjOptSublinks")?.checked));
      const created = await api("/scraper-ops/jobs", {
        method: "POST",
        body: JSON.stringify({
          name: $("sjName").value.trim(),
          template_key: $("sjTemplate").value,
          source_mode: hub.sourceMode,
          search_platform: $("sjSearchPlatform")?.value || "google",
          keywords: $("sjKeywords")?.value?.trim() || "",
          target_urls: $("sjUrls")?.value?.trim() || "",
          ai_prompt: $("sjAiPrompt")?.value?.trim() || "",
          schema_fields: hub.activeFields,
          follow_sublinks: followSub,
          max_sublinks: searchMaxSub > 0 ? searchMaxSub : 5,
          extract_contacts: Boolean($("sjOptContacts")?.checked),
          save_markdown: Boolean($("sjOptMarkdown")?.checked),
          save_screenshot: Boolean($("sjOptScreenshot")?.checked),
          pool_profile_ids: poolIds,
          rotate_every_n_urls: Number($("sjRotateN").value) || 5,
          scroll_rounds: Number($("sjScrollRounds")?.value ?? 2),
          swap_out_after: $("sjSwapAfter").value === "1",
          webhook_url: $("sjWebhook")?.value?.trim() || "",
        }),
      });
      closeModal("scraperJobMask");
      if (autoStart && created?.id) {
        toast("已开始网页采集任务（自动轮换小号，抓完休眠释放内存）…");
        await api(`/scraper-ops/jobs/${created.id}/run`, {
          method: "POST",
          body: JSON.stringify({ async_run: true, reset_progress: true }),
        });
        setTimeout(() => { if (state.page === "scraper-hub") window.loadScraperHub(); }, 1600);
      } else {
        toast("已保存采集任务");
      }
      window.loadScraperHub();
    } catch (err) {
      toast(err.message, true);
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });

  $("scraperPushSocialBtn")?.addEventListener("click", () => {
    const ids = [...document.querySelectorAll("#scraperRecordsRows .scr-rec-cb:checked")].map((el) => el.value);
    ctx.pushSelectedScraperRecords(ids);
  });

  $("srCopyEmailsBtn")?.addEventListener("click", async () => {
    const emails = [...new Set(
      (hub.dash?.records || [])
        .flatMap((r) => String(r.data?.email || r.data?.["邮箱"] || "").split(","))
        .map((x) => x.trim())
        .filter(Boolean)
    )];
    if (!emails.length) return toast("当前结果中还没有提取到邮箱地址", true);
    await navigator.clipboard.writeText(emails.join("\n")).catch(() => {});
    toast(`已复制全部 ${emails.length} 个去重邮箱到剪贴板`);
  });

  $("scraperExportCsvBtn")?.addEventListener("click", () => {
    const jf = $("scraperRecJobFilter")?.value || "all";
    const qs = jf !== "all" ? `?job_id=${encodeURIComponent(jf)}` : "";
    downloadAuthedFile(`/api/v1/scraper-ops/records/export.csv${qs}`, `moltskin-scraper-${new Date().toISOString().slice(0, 10)}.csv`, "已导出 Excel (CSV) 文件");
  });
  $("scraperExportJsonlBtn")?.addEventListener("click", () => {
    const jf = $("scraperRecJobFilter")?.value || "all";
    const qs = jf !== "all" ? `?job_id=${encodeURIComponent(jf)}` : "";
    downloadAuthedFile(`/api/v1/scraper-ops/records/export.jsonl${qs}`, `moltskin-scraper-${new Date().toISOString().slice(0, 10)}.jsonl`, "已导出 JSONL 文件");
  });
  $("scraperExportMdBtn")?.addEventListener("click", () => {
    const jf = $("scraperRecJobFilter")?.value || "all";
    const qs = jf !== "all" ? `?job_id=${encodeURIComponent(jf)}` : "";
    downloadAuthedFile(`/api/v1/scraper-ops/records/export.md${qs}`, `moltskin-scraper-${new Date().toISOString().slice(0, 10)}.md`, "已导出 Markdown 文档");
  });

  $("page-scraper-hub")?.addEventListener("click", async (e) => {
    const hubTab = e.target.closest("[data-scr-hub-tab]");
    if (hubTab) {
      switchScraperHubTab(hubTab.dataset.scrHubTab);
      return;
    }
    if (e.target.closest("#scraperAddTplChipBtn")) {
      ctx.openNewScraperTplDrawer();
      return;
    }
    const delTpl = e.target.closest("[data-scr-tpl-del]");
    if (delTpl) {
      const id = delTpl.dataset.scrTplDel;
      const list = ctx.loadCustomScraperTemplates().filter((t) => t.id !== id);
      ctx.saveCustomScraperTemplates(list);
      if (hub.activeChipId === id) hub.activeChipId = "tpl_ai";
      ctx.renderScraperComposer();
      toast("已删除自定义模板");
      return;
    }
    const tplChip = e.target.closest("[data-scr-tpl-chip]");
    if (tplChip) {
      const id = tplChip.dataset.scrTplChip;
      hub.activeChipId = id;
      const tpl = ctx.allScraperTemplates().find((t) => t.id === id);
      const promptInp = $("scraperTaskPrompt");
      if (promptInp && tpl) {
        if (tpl.id === "tpl_ai") {
          promptInp.focus();
        } else {
          promptInp.value = tpl.prompt || "";
        }
      }
      ctx.renderScraperComposer();
      return;
    }
    const shotBtn = e.target.closest("[data-scr-shot]");
    if (shotBtn) {
      const fname = shotBtn.dataset.scrShot;
      try {
        const res = await fetch(`/api/v1/scraper-ops/screenshots/${encodeURIComponent(fname)}`, {
          headers: { Authorization: "Bearer " + TOKEN },
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const blobUrl = URL.createObjectURL(await res.blob());
        window.open(blobUrl, "_blank", "noopener");
        setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
      } catch (err) {
        toast(`无法打开截图：${err.message}`, true);
      }
      return;
    }
    const copyEmailBtn = e.target.closest("[data-scr-copy-email]");
    if (copyEmailBtn) {
      await navigator.clipboard.writeText(copyEmailBtn.dataset.scrCopyEmail || "").catch(() => {});
      toast(`已复制邮箱：${copyEmailBtn.dataset.scrCopyEmail}`);
      return;
    }
    const delRec = e.target.closest("[data-scr-del-rec]");
    if (delRec) {
      try {
        await api(`/scraper-ops/records/${delRec.dataset.scrDelRec}`, { method: "DELETE" });
        toast("已删除该条采集结果");
        window.loadScraperHub();
      } catch (err) { toast(err.message, true); }
      return;
    }
    const copyEmBtn = e.target.closest("[data-sl-copy-em]");
    if (copyEmBtn) {
      await navigator.clipboard.writeText(copyEmBtn.dataset.slCopyEm || "").catch(() => {});
      toast(`已复制邮箱：${copyEmBtn.dataset.slCopyEm}`);
      return;
    }
    const presetBtn = e.target.closest("[data-scr-preset]");
    if (presetBtn) {
      ctx.openScraperJobModal(presetBtn.dataset.scrPreset);
      return;
    }
    if (e.target.closest("[data-scr-new-job]")) {
      ctx.openScraperJobModal("kol_contact");
      return;
    }
    const gotoBtn = e.target.closest("[data-scr-goto]");
    if (gotoBtn) {
      go(gotoBtn.dataset.scrGoto);
      return;
    }
    const runBtn = e.target.closest("[data-scr-run]");
    if (runBtn) {
      try {
        const jObj = (hub.dash?.jobs || []).find((x) => x.id === runBtn.dataset.scrRun);
        ctx.updateScraperProcessMonitor("running", {
          title: jObj?.name || "正在执行采集任务",
          sub: "正在唤醒指纹窗口并加载目标页面…",
          step: 1,
        });
        ctx.pushScrProcLog(`启动采集任务「${jObj?.name || runBtn.dataset.scrRun}」…`);
        toast("已开始采集…");
        await api(`/scraper-ops/jobs/${runBtn.dataset.scrRun}/run`, {
          method: "POST",
          body: JSON.stringify({ async_run: true, reset_progress: true }),
        });
        setTimeout(() => { if (state.page === "scraper-hub") window.loadScraperHub(); }, 1500);
        setTimeout(() => { if (state.page === "scraper-hub") window.loadScraperHub(); }, 4000);
      } catch (err) { toast(err.message, true); }
      return;
    }
    const viewBtn = e.target.closest("[data-scr-view-recs]");
    if (viewBtn) {
      hub.expandedDatasetIds.add(viewBtn.dataset.scrViewRecs);
      go("scraper-results");
      return;
    }
    const delJob = e.target.closest("[data-scr-del-job]");
    if (delJob) {
      try {
        await api(`/scraper-ops/jobs/${delJob.dataset.scrDelJob}`, { method: "DELETE" });
        toast("已删除采集任务");
        window.loadScraperHub();
      } catch (err) { toast(err.message, true); }
    }
  });

  $("scraperRecRefreshBtn")?.addEventListener("click", () => window.loadScraperHub());

  $("page-scraper-results")?.addEventListener("click", async (e) => {
    const toggleDs = e.target.closest("[data-ds-toggle]");
    if (toggleDs) {
      const jid = toggleDs.dataset.dsToggle;
      if (hub.expandedDatasetIds.has(jid)) hub.expandedDatasetIds.delete(jid);
      else hub.expandedDatasetIds.add(jid);
      ctx.renderScraperResultsPage();
      return;
    }
    const dlCsv = e.target.closest("[data-ds-dl-csv]");
    if (dlCsv) {
      const jid = dlCsv.dataset.dsDlCsv;
      const fname = `${dlCsv.dataset.dsName || "dataset"}-${new Date().toISOString().slice(0, 10)}.csv`;
      const qs = jid && jid !== "ungrouped" ? `?job_id=${encodeURIComponent(jid)}` : "";
      downloadAuthedFile(`/api/v1/scraper-ops/records/export.csv${qs}`, fname, "已下载 Excel (CSV) 表格");
      return;
    }
    const dlMd = e.target.closest("[data-ds-dl-md]");
    if (dlMd) {
      const jid = dlMd.dataset.dsDlMd;
      const fname = `${dlMd.dataset.dsName || "dataset"}-${new Date().toISOString().slice(0, 10)}.md`;
      const qs = jid && jid !== "ungrouped" ? `?job_id=${encodeURIComponent(jid)}` : "";
      downloadAuthedFile(`/api/v1/scraper-ops/records/export.md${qs}`, fname, "已下载 Markdown 文档");
      return;
    }
    const dlJsonl = e.target.closest("[data-ds-dl-jsonl]");
    if (dlJsonl) {
      const jid = dlJsonl.dataset.dsDlJsonl;
      const fname = `${dlJsonl.dataset.dsName || "dataset"}-${new Date().toISOString().slice(0, 10)}.jsonl`;
      const qs = jid && jid !== "ungrouped" ? `?job_id=${encodeURIComponent(jid)}` : "";
      downloadAuthedFile(`/api/v1/scraper-ops/records/export.jsonl${qs}`, fname, "已下载 JSONL 文件");
      return;
    }
    const dsEmails = e.target.closest("[data-ds-copy-emails]");
    if (dsEmails) {
      const jid = dsEmails.dataset.dsCopyEmails;
      const emails = [...new Set(
        (hub.dash?.records || [])
          .filter((r) => (r.job_id || "ungrouped") === jid)
          .flatMap((r) => String(r.data?.email || r.data?.["邮箱"] || "").split(","))
          .map((x) => x.trim())
          .filter(Boolean)
      )];
      if (!emails.length) return toast("该数据集中没有邮箱", true);
      await navigator.clipboard.writeText(emails.join("\n")).catch(() => {});
      toast(`已复制该数据集全部 ${emails.length} 个去重邮箱`);
      return;
    }
    const shotBtn = e.target.closest("[data-scr-shot]");
    if (shotBtn) {
      try {
        const res = await fetch(`/api/v1/scraper-ops/screenshots/${encodeURIComponent(shotBtn.dataset.scrShot)}`, {
          headers: { Authorization: "Bearer " + TOKEN },
        });
        if (!res.ok) throw new Error("截图读取失败");
        const blob = await res.blob();
        const img = $("scraperShotImg");
        if (img) {
          if (img.dataset.blobUrl) {
            try { URL.revokeObjectURL(img.dataset.blobUrl); } catch (_) {}
          }
          const nextBlobUrl = URL.createObjectURL(blob);
          img.dataset.blobUrl = nextBlobUrl;
          img.src = nextBlobUrl;
        }
        openModal("scraperShotMask");
      } catch (err) { toast(err.message, true); }
      return;
    }
    const copyBtn = e.target.closest("[data-scr-copy-email]");
    if (copyBtn) {
      await navigator.clipboard.writeText(copyBtn.dataset.scrCopyEmail || "").catch(() => {});
      toast(`已复制邮箱：${copyBtn.dataset.scrCopyEmail}`);
      return;
    }
    const pushOne = e.target.closest("[data-scr-push-one]");
    if (pushOne) {
      await ctx.pushSelectedScraperRecords([pushOne.dataset.scrPushOne]);
      return;
    }
    const delRec = e.target.closest("[data-scr-del-rec]");
    if (delRec) {
      try {
        await api(`/scraper-ops/records/${delRec.dataset.scrDelRec}`, { method: "DELETE" });
        window.loadScraperHub();
      } catch (err) { toast(err.message, true); }
    }
  });

  /* ---------------- 5.5 Site CLI 市场与调试抽屉事件绑定 ---------------- */
  $("scliSearchInput")?.addEventListener("input", (e) => {
    scli.search = e.target.value.trim();
    ctx.renderScliFilters();
    ctx.renderScliGrid();
  });
  $("scliSearchInput")?.addEventListener("paste", () => {
    setTimeout(() => {
      const inp = $("scliSearchInput");
      const det = ctx.scliDetectFromInput(inp?.value || "");
      if (!det || !ctx.scliEndpoint(det.platform, det.action)) return;
      const raw = inp.value.trim();
      inp.value = "";
      scli.search = "";
      ctx.renderScliFilters();
      ctx.renderScliGrid();
      ctx.scliOpenDrawer(det.platform, det.action, { query: det.query !== undefined ? det.query : raw });
      toast(`已识别链接 → ${ctx.scliEndpoint(det.platform, det.action)?.title}`);
    }, 0);
  });
  $("scliResetFilters")?.addEventListener("click", () => {
    scliPrefs.filters = { plat: "all", cat: "all", route: "all", login: "all" };
    scli.search = "";
    if ($("scliSearchInput")) $("scliSearchInput").value = "";
    ctx.scliSavePrefs();
    ctx.renderScliFilters();
    ctx.renderScliGrid();
  });
  $("scliGotoResultsBtn")?.addEventListener("click", () => go("scraper-results"));

  $("page-scraper-cli")?.addEventListener("click", (e) => {
    const plat = e.target.closest("[data-scli-plat]");
    if (plat) { ctx.scliSetFilter("plat", plat.dataset.scliPlat); return; }
    const cat = e.target.closest("[data-scli-cat]");
    if (cat) { ctx.scliSetFilter("cat", cat.dataset.scliCat); return; }
    const tog = e.target.closest("[data-scli-toggle] button[data-v]");
    if (tog) { ctx.scliSetFilter(tog.closest("[data-scli-toggle]").dataset.scliToggle, tog.dataset.v); return; }
    const card = e.target.closest("[data-scli-open]");
    if (card) { const [p, a] = card.dataset.scliOpen.split(":"); ctx.scliOpenDrawer(p, a); return; }
    const hist = e.target.closest("[data-scli-hist]");
    if (hist) { const h = scli.history[Number(hist.dataset.scliHist)]; if (h) ctx.scliOpenDrawer(h.p, h.a, { query: h.q || "" }); return; }
    if (e.target.closest("#scliHistoryClearBtn")) {
      scli.history = [];
      try { localStorage.removeItem(SCLI_HISTORY_KEY); } catch (_) { /* ignore */ }
      ctx.renderScliHistory();
      return;
    }
    if (e.target.closest("[data-scli-reset]")) $("scliResetFilters")?.click();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key !== "/" || state.page !== "scraper-cli" || $("scliDrawer")?.open) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || "")) return;
    e.preventDefault();
    $("scliSearchInput")?.focus();
  });

  // 抽屉
  const scliDrawer = $("scliDrawer");
  bindDialogLightDismissFallback(scliDrawer);
  scliDrawer?.addEventListener("click", (e) => {
    if (e.target.closest("#scliDrawerClose")) { scliDrawer.close(); return; }
    const tab = e.target.closest("[data-scli-tab]");
    if (tab) { ctx.scliSetTab(tab.dataset.scliTab); ctx.scliSavePrefs(); return; }
    const exq = e.target.closest("[data-scli-exq]");
    if (exq) {
      $("scliQueryInput").value = exq.dataset.scliExq;
      $("scliQueryInput").setAttribute("aria-invalid", "false");
      ctx.updateScliRunButton();
      ctx.updateScliCode();
      return;
    }
    const view = e.target.closest("[data-scli-view]");
    if (view) { scli.viewMode = view.dataset.scliView; scliPrefs.view = scli.viewMode; ctx.scliSavePrefs(); ctx.renderScliResult(); return; }
    if (e.target.closest("[data-scli-retry]")) { ctx.runScliActionNow(); return; }
    if (e.target.closest("[data-scli-goto-windows]")) { scliDrawer.close(); go("windows"); return; }
    const copyUrl = e.target.closest("[data-scli-copy-url]");
    if (copyUrl) { navigator.clipboard.writeText(copyUrl.dataset.scliCopyUrl || "").catch(() => {}); toast("已复制链接"); return; }
    if (e.target.closest("[data-scli-copy-transcript]")) {
      const t = ctx.scliCurrentResult()?.transcript_text;
      if (t) { navigator.clipboard.writeText(t).catch(() => {}); toast("已复制完整字幕"); }
    }
  });
  scliDrawer?.addEventListener("close", () => {
    if ($("scliQueryInput")) scliPrefs.queryByKey[ctx.scliKey()] = $("scliQueryInput").value;
    ctx.scliSavePrefs();
  });
  $("scliForm")?.addEventListener("submit", (e) => { e.preventDefault(); ctx.runScliActionNow(); });
  $("scliQueryInput")?.addEventListener("input", () => {
    $("scliQueryInput").setAttribute("aria-invalid", "false");
    ctx.updateScliRunButton();
    ctx.updateScliCode();
  });
  $("scliQueryInput")?.addEventListener("paste", () => {
    setTimeout(() => {
      const raw = $("scliQueryInput")?.value || "";
      const det = ctx.scliDetectFromInput(raw);
      if (!det || (det.platform === scli.platform && det.action === scli.action && det.query === undefined)) return;
      if (det.platform === scli.platform && det.query === undefined) return; // 同平台链接，保留用户当前选择的接口
      if (!ctx.scliEndpoint(det.platform, det.action)) return;
      ctx.scliOpenDrawer(det.platform, det.action, { query: det.query !== undefined ? det.query : raw.trim() });
      toast(`已识别链接 → ${ctx.scliEndpoint()?.title}`);
    }, 0);
  });
  $("scliClearQueryBtn")?.addEventListener("click", () => {
    $("scliQueryInput").value = "";
    $("scliQueryInput").focus();
    ctx.updateScliRunButton();
    ctx.updateScliCode();
  });
  $("scliProfileSelect")?.addEventListener("change", (e) => { scliPrefs.profileByPlat[scli.platform] = e.target.value; ctx.scliSavePrefs(); ctx.updateScliCode(); });
  $("scliLimitSelect")?.addEventListener("change", (e) => { scliPrefs.limit = Number(e.target.value) || 8; ctx.scliSavePrefs(); ctx.updateScliCode(); });
  $("scliSwapOutCheck")?.addEventListener("change", (e) => { scliPrefs.swap = e.target.checked; ctx.scliSavePrefs(); ctx.updateScliCode(); });
  $("scliCmdFmtSelect")?.addEventListener("change", (e) => { scliPrefs.fmt = e.target.value; ctx.scliSavePrefs(); ctx.updateScliCode(); });
  $("scliCopyCmdBtn")?.addEventListener("click", () => {
    navigator.clipboard.writeText(ctx.scliBuildCode(scli.tab === "result" ? "cli" : scli.tab)).catch(() => {});
    toast("已复制调用代码");
  });
  $("scliSaveRecordsBtn")?.addEventListener("click", ctx.scliSaveCurrent);
  $("scliDownloadBtn")?.addEventListener("click", ctx.scliDownloadCurrent);
  $("scliCopyLinksBtn")?.addEventListener("click", () => {
    const links = (ctx.scliCurrentResult()?.items || []).map((it) => it?.url).filter(Boolean);
    if (!links.length) return;
    navigator.clipboard.writeText(links.join("\n")).catch(() => {});
    toast(`已复制 ${links.length} 条链接`);
  });

  $("scraperShotMask")?.addEventListener("close", () => {
    const img = $("scraperShotImg");
    if (img?.dataset.blobUrl) {
      try { URL.revokeObjectURL(img.dataset.blobUrl); } catch (_) {}
      delete img.dataset.blobUrl;
      img.removeAttribute("src");
    }
  });

  if (typeof window.registerPageHooks === "function") {
    const hubHook = {
      open() { window.loadScraperHub?.(); },
      onRefresh() { window.loadScraperHub?.(); },
    };
    window.registerPageHooks("scraper-hub", hubHook);
    window.registerPageHooks("scraper-results", hubHook);
    window.registerPageHooks("scraper-cli", {
      open() { window.loadScraperCliHub?.(); },
      onRefresh() { window.loadScraperCliHub?.(); },
    });
    window.registerPageHooks("scraper-windows", {
      open() { window.loadScraperWindows?.(); },
      onRefresh() { window.loadScraperWindows?.(); },
    });
    const activePage = ["scraper-hub", "scraper-results", "scraper-cli", "scraper-windows"].find(
      (pg) => $(`page-${pg}`)?.classList.contains("active"),
    );
    if (activePage) {
      window.syncWorkspaceModeForPage?.(activePage);
      if (activePage === "scraper-cli") window.loadScraperCliHub?.();
      else if (activePage === "scraper-windows") window.loadScraperWindows?.();
      else window.loadScraperHub?.();
    }
  }
})();
