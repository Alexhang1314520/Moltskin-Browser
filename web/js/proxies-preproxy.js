/* ---------------- 前置代理（代理 IP 页状态条 + 配置弹窗） ---------------- */
let _preproxyState = null;

function renderProxyPreproxyBar(info) {
  if (info) _preproxyState = info;
  const st = _preproxyState;
  const pill = $("proxyPagePreproxyPill");
  const summary = $("proxyPagePreproxySummary");
  const sub = $("proxyPagePreproxySub");
  const testBtn = $("proxyPageTestPreproxyBtn");
  if (!pill || !summary || !sub || !st) return;
  const modeLabel = st.relay_mode === "always" ? "始终中转" : (st.relay_mode === "off" ? "已关闭" : "智能中转");
  pill.classList.remove("is-off", "is-warn");
  if (st.relay_mode === "off") {
    pill.classList.add("is-off");
    summary.textContent = "前置代理已关闭（直连目标代理）";
    sub.textContent = "如需经 Clash / Surge / v2rayN 中转再连静态住宅 IP，点击右侧配置";
    if (testBtn) testBtn.disabled = true;
    return;
  }
  if (testBtn) testBtn.disabled = false;
  if (st.relay_source === "custom" && st.custom_relay_url) {
    summary.textContent = `${modeLabel} · 自定义前置 ${st.custom_relay_url}`;
    sub.textContent = "无需开 TUN 或系统代理，静态住宅 / 海外落地 IP 自动经此通道链式转发";
  } else if (st.relay_source === "system" && st.system_proxy_url) {
    summary.textContent = `${modeLabel} · 跟随系统代理 ${st.system_proxy_url}`;
    sub.textContent = "海外落地 IP 自动经本机系统代理转发，无需开 TUN 模式（也可切换为手动指定端口）";
  } else {
    pill.classList.add("is-warn");
    summary.textContent = `${modeLabel} · 未检测到系统代理`;
    sub.textContent = "若不想开系统代理或 TUN，点右侧「配置前置代理」一键扫描 Clash 7897 等本机端口";
  }
}

async function loadPreproxyStatus() {
  try {
    const info = await api("/network/preproxy");
    renderProxyPreproxyBar(info);
    return info;
  } catch (_) {
    return null;
  }
}

function _syncPreproxyModalFields() {
  const mode = $("preproxyMode")?.value || "auto";
  const source = $("preproxySource")?.value || "system";
  if ($("preproxySourceField")) $("preproxySourceField").hidden = mode === "off";
  if ($("preproxyCustomBox")) $("preproxyCustomBox").hidden = mode === "off" || source !== "custom";
  if ($("preproxyProbeBtn")) $("preproxyProbeBtn").disabled = mode === "off";
}

function _populatePreproxyPoolSelect() {
  const sel = $("preproxyPoolSelect");
  const row = $("preproxyPoolRow");
  if (!sel || !row) return;
  const list = state.proxies || [];
  row.hidden = !list.length;
  sel.innerHTML = `<option value="">— 从代理池快捷填入 —</option>` + list.map((p) => {
    const url = `${p.protocol}://${p.host}:${p.port}`;
    return `<option value="${esc(url)}">${esc(p.name || url)} (${esc(url)})</option>`;
  }).join("");
}

async function openPreproxyModal() {
  const info = (await loadPreproxyStatus()) || _preproxyState || {
    relay_mode: "auto",
    relay_source: "none",
    custom_relay_url: "",
    has_custom_relay_auth: false,
    system_proxy_url: null,
  };
  if ($("preproxyMode")) $("preproxyMode").value = info.relay_mode || "auto";
  const useCustom = Boolean(info.custom_relay_url);
  if ($("preproxySource")) $("preproxySource").value = useCustom ? "custom" : "system";
  if ($("preproxyUrlInput")) $("preproxyUrlInput").value = info.custom_relay_url || "";
  if ($("preproxySystemHint")) {
    $("preproxySystemHint").textContent = info.system_proxy_url
      ? `当前已检测到本机系统代理：${info.system_proxy_url}`
      : "当前未检测到系统代理；建议选「手动指定」并点「扫描本机端口」直连 Clash Verge 7897 等端口。";
  }
  if ($("preproxyAuthNote")) $("preproxyAuthNote").hidden = !info.has_custom_relay_auth;
  if ($("preproxyProbeResult")) $("preproxyProbeResult").hidden = true;
  if ($("preproxyDetectedList")) {
    $("preproxyDetectedList").hidden = true;
    $("preproxyDetectedList").replaceChildren();
  }
  _populatePreproxyPoolSelect();
  _syncPreproxyModalFields();
  openModal("preproxyMask", useCustom ? $("preproxyUrlInput") : $("preproxyMode"));
}

if ($("preproxyMode")) $("preproxyMode").addEventListener("change", _syncPreproxyModalFields);
if ($("preproxySource")) $("preproxySource").addEventListener("change", () => {
  _syncPreproxyModalFields();
  if ($("preproxySource").value === "custom" && $("preproxyUrlInput") && !$("preproxyUrlInput").value.trim()) {
    $("preproxyScanBtn")?.click();
  }
});
if ($("preproxyPoolSelect")) {
  $("preproxyPoolSelect").addEventListener("change", () => {
    const val = $("preproxyPoolSelect").value;
    if (val && $("preproxyUrlInput")) {
      $("preproxyUrlInput").value = val;
      $("preproxyPoolSelect").value = "";
    }
  });
}
if ($("proxyPageConfigPreproxyBtn")) $("proxyPageConfigPreproxyBtn").onclick = openPreproxyModal;

if ($("proxyPageTestPreproxyBtn")) {
  $("proxyPageTestPreproxyBtn").onclick = async () => {
    const btn = $("proxyPageTestPreproxyBtn");
    btn.disabled = true;
    try {
      const res = await api("/proxies/preproxy/probe", { method: "POST", body: JSON.stringify({}) });
      if (res?.status === "ok" || res?.status === "slow") {
        const geo = [countryNameZh(res.country), res.city].filter(Boolean).join(" · ");
        toast(`前置代理可用：${res.relay_url} → ${res.exit_ip}${geo ? " · " + geo : ""}${res.latency_ms != null ? " · " + res.latency_ms + "ms" : ""}`);
      } else {
        toast(res?.error || "前置代理不可用", true);
      }
    } catch (err) {
      toast(err.message || "前置代理检测失败", true);
    } finally {
      btn.disabled = (_preproxyState?.relay_mode === "off");
    }
  };
}

if ($("preproxyScanBtn")) {
  $("preproxyScanBtn").onclick = async () => {
    const btn = $("preproxyScanBtn");
    const box = $("preproxyDetectedList");
    btn.disabled = true;
    try {
      const res = await api("/network/preproxy/detect");
      const list = Array.isArray(res?.candidates) ? res.candidates : [];
      if (!box) return;
      if (!list.length) {
        box.hidden = true;
        box.replaceChildren();
        toast("未扫描到运行中的本机代理端口，请先启动 Clash / Surge / v2rayN 或手动输入地址", true);
        return;
      }
      box.hidden = false;
      box.innerHTML = list.map((c) => (
        `<button type="button" class="preproxy-chip" data-pick-preproxy="${esc(c.url)}"><code>${esc(c.url)}</code><span>${esc(c.label)}</span></button>`
      )).join("");
      if ($("preproxyUrlInput") && !$("preproxyUrlInput").value.trim()) {
        $("preproxyUrlInput").value = list[0].url;
      }
      toast(`扫描到 ${list.length} 个本机代理端口，点击标签可快速填入`);
    } catch (err) {
      toast(err.message || "扫描失败", true);
    } finally {
      btn.disabled = false;
    }
  };
}

if ($("preproxyDetectedList")) {
  $("preproxyDetectedList").addEventListener("click", (e) => {
    const chip = e.target.closest("[data-pick-preproxy]");
    if (!chip || !$("preproxyUrlInput")) return;
    $("preproxyUrlInput").value = chip.dataset.pickPreproxy || "";
    $("preproxyUrlInput").focus();
  });
}

if ($("preproxyProbeBtn")) {
  $("preproxyProbeBtn").onclick = async () => {
    const btn = $("preproxyProbeBtn");
    const out = $("preproxyProbeResult");
    const source = $("preproxySource")?.value || "system";
    const inputUrl = source === "custom" ? ($("preproxyUrlInput")?.value.trim() || "") : "";
    if (source === "custom" && !inputUrl) {
      toast("请先填写或扫描本机前置代理地址", true);
      return;
    }
    btn.disabled = true;
    try {
      const res = await api("/proxies/preproxy/probe", {
        method: "POST",
        body: JSON.stringify({ relay_url: inputUrl || null }),
      });
      if (out) {
        const ok = res && (res.status === "ok" || res.status === "slow");
        out.hidden = false;
        out.className = "proxy-check-pill " + (ok ? "ok" : "err");
        if (ok) {
          const geo = [countryNameZh(res.country), res.city].filter(Boolean).join(" · ");
          const ms = res.latency_ms != null ? ` · ${res.latency_ms}ms` : "";
          out.textContent = `✓ 前置通道可用：${res.relay_url} → 出口 ${res.exit_ip}${geo ? "（" + geo + "）" : ""}${ms}`;
        } else {
          out.textContent = `✗ ${res?.error || "无法通过该前置代理访问外网"}`;
        }
      }
    } catch (err) {
      if (out) {
        out.hidden = false;
        out.className = "proxy-check-pill err";
        out.textContent = `✗ ${err.message || "检测失败"}`;
      }
    } finally {
      btn.disabled = false;
    }
  };
}

if ($("savePreproxyBtn")) {
  $("savePreproxyBtn").onclick = async () => {
    const btn = $("savePreproxyBtn");
    const mode = $("preproxyMode")?.value || "auto";
    const source = $("preproxySource")?.value || "system";
    const relayUrl = (mode !== "off" && source === "custom") ? ($("preproxyUrlInput")?.value.trim() || "") : "";
    if (mode !== "off" && source === "custom" && !relayUrl) {
      toast("请填写前置代理地址（如 127.0.0.1:7897），或切换为自动跟随系统代理", true);
      return;
    }
    btn.disabled = true;
    try {
      const saved = await api("/settings", {
        method: "PUT",
        body: JSON.stringify({ proxy_relay_mode: mode, proxy_relay_url: relayUrl }),
      });
      if (saved) {
        if (typeof settingsCache !== "undefined") settingsCache = saved;
        if ($("sProxyRelayMode")) $("sProxyRelayMode").value = saved.proxy_relay_mode || "auto";
        if ($("sProxyRelayUrl")) $("sProxyRelayUrl").value = saved.proxy_relay_url || "";
        if (typeof syncProxyRelayStatusUi === "function") {
          syncProxyRelayStatusUi(saved.system_proxy_url || null, null, saved);
        } else {
          await loadPreproxyStatus();
        }
      }
      closeModal("preproxyMask");
      toast(mode === "off" ? "已关闭前置代理中转" : (relayUrl ? `已保存前置代理：${saved?.proxy_relay_url || relayUrl}` : "已切换为自动跟随系统代理"));
    } catch (err) {
      toast(err.message || "保存失败", true);
    } finally {
      btn.disabled = false;
    }
  };
}
