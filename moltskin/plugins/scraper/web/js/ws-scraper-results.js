/* ============================================================================
 * Moltskin 数据采集工作台 — 结果格式化、数据集列表与任务看板渲染模块
 * ============================================================================ */
(function initMoltskinScraperResults() {
  "use strict";

  const ctx = window.__moltskinScraper;
  const { FIELD_LABELS_ZH, hub } = ctx;

  function formatScraperRecordCells(r) {
    const d = r.data || {};
    const emailVal = String(d.email || d["邮箱"] || "").split(",")[0].trim();
    const shotFile = String(d.screenshot_file || d._screenshot_file || "").trim();
    const hasMd = Boolean(d.markdown_body);
    const rawUrl = String(r.source_url || d.url || "").trim();
    let shortHost = rawUrl;
    try {
      const u = new URL(rawUrl);
      shortHost = u.hostname.replace(/^www\./, "") + (u.pathname && u.pathname !== "/" ? u.pathname.slice(0, 26) + (u.pathname.length > 26 ? "…" : "") : "");
    } catch {}

    const headlineKeys = ["title", "product_title", "topic_title", "company_name", "display_name", "role_or_title", "page_title", "handle"];
    let headline = "";
    let usedHeadlineKey = "";
    for (const k of headlineKeys) {
      const v = String(d[k] || "").trim();
      if (v && v !== "—") {
        headline = v;
        usedHeadlineKey = k;
        break;
      }
    }
    if (!headline) headline = shortHost || rawUrl || "未命名记录";

    const skipKeys = new Set([
      "markdown_body", "screenshot_file", "_screenshot_file",
      "url", "source_url", "action", usedHeadlineKey,
    ]);
    const chips = Object.entries(d)
      .filter(([k, v]) => !k.startsWith("_") && !skipKeys.has(k) && v !== null && v !== undefined && String(v).trim() !== "" && String(v).trim() !== "—")
      .slice(0, 5)
      .map(([k, v]) => {
        const lbl = FIELD_LABELS_ZH[k] || k;
        const val = String(v).trim().slice(0, 60);
        return `<span style="display:inline-flex;align-items:center;gap:4px;padding:2px 8px;border-radius:6px;background:var(--panel-2);border:1px solid var(--border);font-size:11.5px;line-height:1.5;max-width:260px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${esc(`${lbl}：${String(v)}`)}"><span style="color:var(--muted)">${esc(lbl)}</span><strong style="color:var(--text);font-weight:550;overflow:hidden;text-overflow:ellipsis">${esc(val)}</strong></span>`;
      });
    if (hasMd) {
      chips.unshift(`<span style="display:inline-flex;align-items:center;padding:2px 8px;border-radius:6px;background:rgba(37,99,235,0.08);color:#2563eb;font-size:11.5px;font-weight:550">Markdown 全文</span>`);
    }

    const followedTag = r.exported_to_social
      ? `<span style="display:inline-block;margin-left:6px;padding:1px 6px;border-radius:999px;background:rgba(16,185,129,0.12);color:#059669;font-size:10.5px;font-weight:550;vertical-align:middle">已跟进</span>`
      : "";
    const safeUrl = safeHttpUrl(rawUrl);
    const metaSub = [
      safeUrl ? `<a href="${esc(safeUrl)}" target="_blank" rel="noopener noreferrer" style="color:var(--muted);text-decoration:none" title="${esc(safeUrl)}">${esc(shortHost)} ↗</a>` : "",
      r.job_name ? esc(r.job_name) : "",
      r.profile_name ? esc(r.profile_name) : "",
    ].filter(Boolean).join(" · ");

    return {
      emailVal,
      shotFile,
      titleCell: `
        <div style="font-weight:580;font-size:13px;color:var(--text);line-height:1.4;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden" title="${esc(headline)}">
          ${safeUrl ? `<a href="${esc(safeUrl)}" target="_blank" rel="noopener noreferrer" style="color:inherit;text-decoration:none">${esc(headline)}</a>` : esc(headline)}${followedTag}
        </div>
        <div class="muted" style="font-size:11.5px;margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${metaSub}</div>`,
      fieldsCell: chips.length
        ? `<div style="display:flex;flex-wrap:wrap;gap:5px;align-items:center">${chips.join("")}</div>`
        : `<span class="muted" style="font-size:12px">—</span>`,
    };
  }

  function renderScraperResultsPage() {
    if (!hub.dash) return;
    const jobs = hub.dash.jobs || [];
    const jobMap = new Map(jobs.map((j) => [j.id, j]));
    const q = ($("scraperRecSearch")?.value || "").trim().toLowerCase();
    const allRecs = hub.dash.records || [];

    // Group records by job_id into clean dataset modules
    const groupsMap = new Map();
    for (const r of allRecs) {
      const jid = r.job_id || "ungrouped";
      if (!groupsMap.has(jid)) {
        const j = jobMap.get(jid);
        groupsMap.set(jid, {
          job_id: jid,
          name: j?.name || r.job_name || "未命名采集数据集",
          template_label: j?.template_label || "",
          updated_at: j?.updated_at || r.created_at || "",
          records: [],
        });
      }
      groupsMap.get(jid).records.push(r);
    }

    let groups = [...groupsMap.values()];
    if (q) {
      groups = groups
        .map((g) => {
          const nameHit = `${g.name} ${g.template_label}`.toLowerCase().includes(q);
          if (nameHit) return g;
          const matchedRecs = g.records.filter((r) =>
            `${r.source_url || ""} ${JSON.stringify(r.data || {})}`.toLowerCase().includes(q)
          );
          return matchedRecs.length ? { ...g, records: matchedRecs } : null;
        })
        .filter(Boolean);
    }

    const totalRecs = groups.reduce((acc, g) => acc + g.records.length, 0);
    if ($("scraperRecordsCount")) {
      $("scraperRecordsCount").textContent = `共 ${groups.length} 个数据集 · ${totalRecs} 条数据`;
    }

    const listEl = $("scraperDatasetList");
    if (!listEl) return;
    if (!groups.length) {
      listEl.innerHTML = `<div class="card" style="padding:40px 20px">
        <div class="panel-empty-clean">
          <span class="empty-badge"><svg class="i"><use href="#i-export"/></svg></span>
          <strong>${q ? "没有匹配的采集数据集" : "当前暂无采集结果"}</strong>
          <span>${q ? "可清空搜索关键词查看全部数据集" : "在「网页数据采集」中执行采集后，每一批结果都会打包为一个独立数据集，支持一键下载表格"}</span>
        </div>
      </div>`;
      return;
    }

    listEl.innerHTML = groups.map((g) => {
      const isExpanded = hub.expandedDatasetIds.has(g.job_id);
      const emails = [...new Set(
        g.records.flatMap((r) => String(r.data?.email || r.data?.["邮箱"] || "").split(",")).map((x) => x.trim()).filter(Boolean)
      )];
      const safeName = g.name.replace(/[\\/:*?"<>|]/g, "_").slice(0, 40);
      const previewRows = isExpanded ? g.records.slice(0, 30) : [];
      const moreCount = isExpanded && g.records.length > 30 ? g.records.length - 30 : 0;

      const previewHtml = isExpanded
        ? `<div style="border-top:1px solid var(--border)">
            <table class="grid aiw-table" aria-label="${esc(g.name)} 预览">
              <colgroup>
                <col style="width:48%">
                <col>
                <col style="width:92px">
              </colgroup>
              <tbody>
                ${previewRows.map((r) => {
                  const f = formatScraperRecordCells(r);
                  return `<tr>
                    <td style="vertical-align:top;padding:10px 14px">${f.titleCell}</td>
                    <td style="vertical-align:top;padding:10px 12px">${f.fieldsCell}</td>
                    <td style="text-align:right;white-space:nowrap;vertical-align:top;padding:10px 14px"><div class="action-cell" style="justify-content:flex-end;gap:4px">
                      ${f.shotFile ? `<button class="btn small" type="button" data-scr-shot="${esc(f.shotFile)}">截图</button>` : ""}
                      ${f.emailVal ? `<button class="btn small" type="button" data-scr-copy-email="${esc(f.emailVal)}" title="复制邮箱">邮箱</button>` : ""}
                      <button class="icon-btn danger" type="button" data-scr-del-rec="${esc(r.id)}" title="删除此条" aria-label="删除记录">${icon("trash")}</button>
                    </div></td>
                  </tr>`;
                }).join("")}
              </tbody>
            </table>
            ${moreCount > 0 ? `<div class="muted" style="padding:10px 16px;font-size:12px;text-align:center;border-top:1px solid var(--border)">界面仅预览前 30 条，其余 ${moreCount} 条请直接点击上方「下载 Excel」查看完整表格</div>` : ""}
          </div>`
        : "";

      return `<div class="card" style="padding:0;overflow:hidden">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:14px;padding:14px 18px;flex-wrap:wrap">
          <div style="min-width:200px;flex:1">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
              <strong style="font-size:14.5px;color:var(--text);font-weight:600">${esc(g.name)}</strong>
              <span style="padding:2px 8px;border-radius:999px;background:rgba(37,99,235,0.09);color:#2563eb;font-size:11.5px;font-weight:600">${g.records.length} 条数据</span>
              ${emails.length ? `<span style="padding:2px 8px;border-radius:999px;background:rgba(16,185,129,0.1);color:#059669;font-size:11.5px;font-weight:550">${emails.length} 个邮箱</span>` : ""}
            </div>
            <div class="muted" style="font-size:12px;margin-top:4px">
              ${[g.template_label, g.updated_at ? `更新于 ${String(g.updated_at).replace("T", " ").slice(0, 16)}` : ""].filter(Boolean).join(" · ")}
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
            <button class="btn small primary" type="button" data-ds-dl-csv="${esc(g.job_id)}" data-ds-name="${esc(safeName)}"><svg class="i" aria-hidden="true"><use href="#i-export"/></svg><span>下载 Excel</span></button>
            <button class="btn small" type="button" data-ds-dl-md="${esc(g.job_id)}" data-ds-name="${esc(safeName)}">Markdown</button>
            <button class="btn small" type="button" data-ds-dl-jsonl="${esc(g.job_id)}" data-ds-name="${esc(safeName)}">JSONL</button>
            ${emails.length ? `<button class="btn small" type="button" data-ds-copy-emails="${esc(g.job_id)}">复制邮箱</button>` : ""}
            <button class="btn small" type="button" data-ds-toggle="${esc(g.job_id)}">${isExpanded ? "收起预览 ▴" : "预览数据 ▾"}</button>
          </div>
        </div>
        ${previewHtml}
      </div>`;
    }).join("");
  }

  function renderScraperHubResults() {
    if (!hub.dash) return;
    const jobs = hub.dash.jobs || [];
    const jobSel = $("scraperHubRecJobFilter");
    const curJob = jobSel?.value || "all";
    if (jobSel) {
      jobSel.innerHTML = `<option value="all">全部任务结果</option>` +
        jobs.map((j) => `<option value="${esc(j.id)}"${j.id === curJob ? " selected" : ""}>${esc(j.name)} (${j.record_count || 0})</option>`).join("");
    }
    const q = ($("scraperHubRecSearch")?.value || "").trim().toLowerCase();
    let recs = hub.dash.records || [];
    if (curJob !== "all") {
      recs = recs.filter((r) => r.job_id === curJob);
    }
    if (q) {
      recs = recs.filter((r) => `${r.source_url || ""} ${r.job_name || ""} ${JSON.stringify(r.data || {})}`.toLowerCase().includes(q));
    }
    if ($("scraperHubRecCount")) $("scraperHubRecCount").textContent = `共 ${recs.length} 条结果`;
    const tbody = $("scraperHubResultsRows");
    if (!tbody) return;
    if (!recs.length) {
      const hasFilter = curJob !== "all" || Boolean(q);
      tbody.innerHTML = `<tr><td colspan="4">
        <div class="panel-empty-clean" style="padding:36px 20px">
          <span class="empty-badge"><svg class="i"><use href="#i-bolt"/></svg></span>
          <strong>${hasFilter ? "没有匹配的采集结果" : "还没有采集结果"}</strong>
          <span>${hasFilter ? "可切换任务筛选或清空搜索关键词" : "在上方选好抓取窗口、写下要抓的内容或选模板，点「立即抓取」后结果会直接显示在这里"}</span>
        </div>
      </td></tr>`;
      return;
    }
    tbody.innerHTML = recs.map((r) => {
      const f = formatScraperRecordCells(r);
      return `<tr>
        <td style="vertical-align:top;padding:12px 12px">${f.titleCell}</td>
        <td style="vertical-align:top;padding:12px 12px">${f.fieldsCell}</td>
        <td class="nowrap" style="vertical-align:top;padding-top:14px">${r.exported_to_social ? '<span class="ops-badge ok">已跟进</span>' : '<span class="ops-badge">已入库</span>'}</td>
        <td style="text-align:right;white-space:nowrap;vertical-align:top;padding-top:11px"><div class="action-cell" style="justify-content:flex-end;gap:4px">
          ${f.shotFile ? `<button class="btn small" type="button" data-scr-shot="${esc(f.shotFile)}">截图</button>` : ""}
          ${f.emailVal ? `<button class="btn small" type="button" data-scr-copy-email="${esc(f.emailVal)}" title="复制邮箱 ${esc(f.emailVal)}">复制邮箱</button>` : ""}
          <button class="icon-btn danger" type="button" data-scr-del-rec="${esc(r.id)}" title="删除此条记录" aria-label="删除记录">${icon("trash")}</button>
        </div></td>
      </tr>`;
    }).join("");
  }

  function renderScraperHub() {
    if (!hub.dash) return;
    const s = hub.dash.summary || {};
    setNavBadge("navScraperJobs", s.total_jobs || 0);
    setNavBadge("navScraperRecs", s.total_records || 0);
    if ($("scraperTabResultsCnt")) $("scraperTabResultsCnt").textContent = `(${s.total_records || (hub.dash.records || []).length})`;
    if ($("scraperTabJobsCnt")) $("scraperTabJobsCnt").textContent = `(${(hub.dash.jobs || []).length})`;

    // 1. Unified Composer (Window Picker + Templates + Custom Prompt)
    ctx.renderScraperComposer();
    // 2. Sync Live Process Monitor + Dedicated Results Page
    ctx.syncScraperProcessFromDashboard();
    renderScraperResultsPage();

    // 3. Jobs Table (under 采集任务 tab)
    const tplFilter = $("scraperJobTplFilter")?.value || "all";
    const statusFilter = $("scraperJobStatusFilter")?.value || "all";
    const q = ($("scraperJobSearch")?.value || "").trim().toLowerCase();
    const allJobs = hub.dash.jobs || [];
    let jobs = allJobs;
    if (tplFilter !== "all") {
      jobs = jobs.filter((j) => j.template_key === tplFilter);
    }
    if (statusFilter !== "all") {
      jobs = jobs.filter((j) => (j.status || "ready") === statusFilter);
    }
    if (q) {
      jobs = jobs.filter((j) => `${j.name || ""} ${j.template_label || ""}`.toLowerCase().includes(q));
    }
    if ($("scraperJobsCount")) $("scraperJobsCount").textContent = `共 ${jobs.length} 个任务`;

    const jobsBody = $("scraperJobsRows");
    if (!jobsBody) return;
    if (!jobs.length) {
      const hasFilter = tplFilter !== "all" || statusFilter !== "all" || Boolean(q);
      jobsBody.innerHTML = `<tr><td colspan="5">
        <div class="panel-empty-clean" style="padding:36px 20px">
          <span class="empty-badge"><svg class="i"><use href="#i-bolt"/></svg></span>
          <strong>${hasFilter ? "没有匹配的采集任务" : "暂无网页采集任务"}</strong>
          <span>${hasFilter ? "可调整上方筛选条件或清空搜索关键词" : "在上方选窗口、输入需求点「立即抓取」，或点右上角「批量新建」"}</span>
        </div>
      </td></tr>`;
      return;
    }

    jobsBody.innerHTML = jobs.map((j) => {
      const pct = j.progress_total ? Math.round((j.progress_done / j.progress_total) * 100) : 0;
      const poolCnt = (j.pool_profile_ids || []).length || s.eligible_pool_windows || 0;
      const opts = j.options || {};
      const featTags = [
        opts.source_mode === "search" ? "关键词搜索" : "",
        opts.follow_sublinks ? "深挖子页" : "",
        opts.save_markdown ? "转MD" : "",
        opts.save_screenshot ? "存截图" : "",
      ].filter(Boolean).join(" · ");
      const isRunning = j.status === "running";
      const isDone = j.status === "completed" || j.status === "done";
      const statusSub = j.cooldown_reason
        || (isRunning ? "正在抓取中…" : isDone ? "已完成 · 可再次运行" : "可随时开始采集");
      const runBtnHtml = isRunning
        ? `<button class="btn small" type="button" disabled>采集中…</button>`
        : isDone
          ? `<button class="btn small" type="button" data-scr-run="${esc(j.id)}">重跑</button>`
          : `<button class="btn small primary" type="button" data-scr-run="${esc(j.id)}">开始采集</button>`;
      const viewBtnHtml = `<button class="btn small${isDone ? " primary" : ""}" type="button" data-scr-view-recs="${esc(j.id)}">看结果</button>`;
      return `<tr>
        <td>
          <div style="font-weight:580;color:var(--text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis" title="${esc(j.name)}">${esc(j.name)}</div>
          <div class="muted" style="font-size:11.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(j.template_label)}${featTags ? ` · ${esc(featTags)}` : ""}</div>
        </td>
        <td class="muted" style="font-size:12px">
          <div>${poolCnt} 个窗口轮流抓 · 每 ${j.rotate_every_n_urls} 页换号</div>
          <div style="font-size:11px">${j.swap_out_after ? "抓完自动休眠省内存" : "保持窗口打开"}</div>
        </td>
        <td style="font-variant-numeric:tabular-nums">
          <strong>${j.progress_done} / ${j.progress_total}</strong>
          <div class="muted" style="font-size:11px">${pct}% · 已存 ${j.record_count || 0} 条</div>
        </td>
        <td>
          <div style="margin-bottom:2px">${ctx.scraperJobStatusBadge(j.status)}</div>
          <div class="muted" style="font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis" title="${esc(statusSub)}">${esc(statusSub)}</div>
        </td>
        <td style="text-align:right;white-space:nowrap"><div class="action-cell" style="justify-content:flex-end;gap:6px">
          ${runBtnHtml}
          ${viewBtnHtml}
          <button class="icon-btn danger" type="button" data-scr-del-job="${esc(j.id)}" title="删除任务" aria-label="删除任务">${icon("trash")}</button>
        </div></td>
      </tr>`;
    }).join("");

    // Auto-poll while any job is actively running on this page
    if (allJobs.some((j) => j.status === "running") && state.page === "scraper-hub") {
      clearTimeout(window.__scraperPollTimer);
      window.__scraperPollTimer = setTimeout(() => {
        if (state.page === "scraper-hub") window.loadScraperHub();
      }, 2500);
    }
  }

  window.loadScraperHub = async function loadScraperHub() {
    try {
      if (!state.profiles?.length && typeof refresh === "function") {
        await refresh({ silent: true }).catch(() => {});
      }
      const jf = $("scraperRecJobFilter")?.value || "all";
      const qs = jf && jf !== "all" ? `?job_id=${encodeURIComponent(jf)}` : "";
      hub.dash = await api(`/scraper-ops/dashboard${qs}`);
      renderScraperHub();
    } catch (err) {
      toast(err.message, true);
    }
  };

  Object.assign(ctx, {
    formatScraperRecordCells,
    renderScraperResultsPage,
    renderScraperHubResults,
    renderScraperHub,
  });
})();
