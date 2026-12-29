/* ============================================================================
 * Moltskin 数据采集工作台 — 共享状态、常量与基础工具 (Zero-Build, Strict CSP-Safe)
 * ============================================================================ */
(function initMoltskinScraperState() {
  "use strict";

  const SCRAPER_TPL_FIELDS = {
    ai_prompt: ["title", "email", "phone", "price", "summary"],
    kol_contact: ["handle", "display_name", "platform", "followers", "email", "bio_summary"],
    b2b_lead_directory: ["company_name", "website", "email", "phone", "social_links", "summary"],
    ecommerce_product_reviews: ["product_title", "price", "rating", "review_count", "pain_points"],
    article_markdown: ["title", "published_date", "word_count", "summary", "markdown_body"],
    list_table_items: ["page_title", "item_count", "items_list", "sublinks", "prices"],
    social_pain_points: ["topic_title", "author_handle", "pain_points", "high_intent_quotes", "views_or_votes"],
    job_listing: ["role_or_title", "company_or_poster", "salary_or_budget", "location", "email", "summary"],
    custom_schema: ["title", "price", "email", "phone", "summary"],
  };

  const SCRAPER_SCENARIO_PRESETS = [
    {
      id: "kw_search",
      tpl: "b2b_lead_directory",
      srcMode: "search",
      chipLabel: "关键词搜客户/达人",
      icon: "search",
      color: "#2563eb",
      defaultName: "Google 关键词搜索获客",
    },
    {
      id: "ai_free",
      tpl: "ai_prompt",
      srcMode: "urls",
      chipLabel: "AI 自由提取网页",
      icon: "bolt",
      color: "#7c3aed",
      defaultName: "AI 自定义提取任务",
      urlPlaceholder: "https://example.com/pricing\nhttps://competitor.io/features",
    },
    {
      id: "kol",
      tpl: "kol_contact",
      srcMode: "urls",
      chipLabel: "TikTok / IG 找达人",
      icon: "tiktok",
      color: "#09090b",
      defaultName: "社媒达人合作邮箱采集",
      urlPlaceholder: "https://www.tiktok.com/@creator_one\nhttps://www.tiktok.com/@creator_two",
    },
    {
      id: "b2b",
      tpl: "b2b_lead_directory",
      srcMode: "sublinks",
      chipLabel: "官网 / 黄页找邮箱",
      icon: "web",
      color: "#0284c7",
      defaultName: "企业官网与目录深挖联系方式",
      urlPlaceholder: "https://directory-example.com/suppliers?page={1..3}",
    },
    {
      id: "amz",
      tpl: "ecommerce_product_reviews",
      srcMode: "urls",
      chipLabel: "Amazon 抓价格差评",
      icon: "amazon",
      color: "#232F3E",
      defaultName: "电商商品价格与差评采集",
      urlPlaceholder: "https://www.amazon.com/dp/B0CX92M8LP\nhttps://www.amazon.com/dp/B09V3KXJPB",
    },
    {
      id: "md",
      tpl: "article_markdown",
      srcMode: "urls",
      chipLabel: "文章正文转 Markdown",
      icon: "doc",
      color: "#0f766e",
      defaultName: "行业文章转存 Markdown",
      urlPlaceholder: "https://blog.example.com/post-1\nhttps://news.ycombinator.com/...",
    },
  ];

  const FIELD_LABELS_ZH = {
    handle: "达人账号",
    author_handle: "作者账号",
    display_name: "昵称",
    company_name: "公司/站点",
    platform: "平台",
    followers: "粉丝数",
    email: "邮箱",
    phone: "电话",
    website: "网址",
    social_links: "社媒主页",
    bio_summary: "主页简介",
    summary: "正文摘要",
    topic_title: "帖子标题",
    pain_points: "差评/痛点",
    high_intent_quotes: "求推荐原话",
    views_or_votes: "互动热度",
    product_title: "商品名称",
    price: "价格",
    prices: "价格列表",
    rating: "星级评分",
    review_count: "评论数",
    title: "文章标题",
    published_date: "发布日期",
    word_count: "正文字数",
    markdown_body: "Markdown 全文",
    page_title: "页面标题",
    item_count: "列表条数",
    items_list: "列表内容",
    sublinks: "子链接",
    role_or_title: "岗位/标题",
    company_or_poster: "公司/发布方",
    salary_or_budget: "薪资/预算",
    location: "地区",
    points: "热度",
    score: "评分",
    comments: "评论",
    author: "作者",
    rank: "排名",
    stars: "星标",
    forks: "Fork",
    language: "语言",
    views: "浏览",
    likes: "点赞",
  };

  const SCRAPER_CUSTOM_TPL_KEY = "moltskin_scraper_custom_templates_v1";
  const SCRAPER_BUILTIN_CHIPS = [
    { id: "tpl_ai", label: "自由描述", base: "ai_prompt", prompt: "" },
    { id: "tpl_kol", label: "达人账号 / 邮箱", base: "kol_contact", prompt: "提取页面中的达人账号、昵称、粉丝数、简介与联系邮箱" },
    { id: "tpl_b2b", label: "官网找邮箱", base: "b2b_lead_directory", prompt: "提取公司名称、官网链接、联系邮箱、电话与社媒主页" },
    { id: "tpl_md", label: "文章转 Markdown", base: "article_markdown", prompt: "提取文章标题、发布日期、摘要并保存完整 Markdown 正文" },
    { id: "tpl_amz", label: "商品价格 / 差评", base: "ecommerce_product_reviews", prompt: "提取商品标题、价格、评分、评论数与主要差评痛点" },
    { id: "tpl_list", label: "网页列表 / 表格", base: "list_table_items", prompt: "提取页面中的列表条目、表格数据、价格与子链接" },
    { id: "tpl_pain", label: "评论区舆情", base: "social_pain_points", prompt: "提取帖子标题、作者、评论区高频痛点与求推荐原话" },
  ];

  /* ---- 11 平台 Site CLI 采集接口市场常量 ---- */
  const SCLI_PLATFORM_STYLE = {
    youtube: {
      bg: "#ffffff", fg: "#FF0000", svg: "b-youtube", sizeCls: "wide-glyph",
      desc: "支持关键词搜索、热榜、频道作品与订阅数、双语字幕提取与热门评论",
    },
    tiktok: {
      bg: "#000000", fg: "#ffffff", svg: "b-tiktok-color",
      desc: "支持短视频搜索、趋势热榜、达人主页粉丝量与近期作品提取",
    },
    x: {
      bg: "#000000", fg: "#ffffff", svg: "b-x",
      desc: "支持实时推文搜索、全球趋势榜、大 V 主页推文与完整回复串",
    },
    instagram: {
      bg: "radial-gradient(circle at 30% 107%, #fdf497 0%, #fdf497 5%, #fd5949 45%, #d6249f 60%, #285AEB 90%)",
      fg: "#ffffff", svg: "b-instagram",
      desc: "支持达人主页粉丝/帖子数与简介、单帖详情及话题探索",
    },
    amazon: {
      bg: "#232F3E", fg: "#ffffff", svg: "b-amazon-color",
      desc: "支持选品关键词搜索（价格/星级/评论数）与 ASIN 商品详情抓取",
    },
    linkedin: {
      bg: "#ffffff", fg: "#0A66C2", svg: "b-linkedin", sizeCls: "full-bleed",
      desc: "支持 B2B 行业动态搜索、全球职位搜索与人物/企业主页提取",
    },
    reddit: {
      bg: "#ffffff", fg: "#FF4500", svg: "b-reddit", sizeCls: "wide-glyph",
      desc: "支持社区口碑痛点搜索与指定 Subreddit 热门讨论抓取",
    },
    github: {
      bg: "#181717", fg: "#ffffff", svg: "b-github",
      desc: "支持开源仓库 Star/Fork 详情、关键词搜索与 Trending 趋势榜",
    },
    threads: {
      bg: "#000000", fg: "#ffffff", svg: "b-threads",
      desc: "支持 Threads 用户主页与帖子、回复转发、关键词搜索与账号发现",
    },
    facebook: {
      bg: "#1877F2", fg: "#ffffff", svg: "b-facebook", sizeCls: "full-bleed",
      desc: "支持公共主页动态、视频与 Reels、帖子搜索、小组发现与 Marketplace 商品",
    },
    hn: {
      bg: "#FF6600", fg: "#ffffff", svg: "b-ycombinator", sizeCls: "full-bleed",
      desc: "支持 Hacker News 首页技术热榜与历史高赞讨论极速检索",
    },
  };

  const SCLI_QUICK_EXAMPLES = {
    youtube: [
      { action: "search", query: "AI agent", label: "搜视频：AI agent" },
      { action: "channel", query: "@JeffSu", label: "查频道作品：@JeffSu" },
      { action: "transcript", query: "FwOTs4UxQS4", label: "提字幕：FwOTs4UxQS4" },
    ],
    tiktok: [
      { action: "search", query: "desk setup", label: "搜视频：desk setup" },
      { action: "profile", query: "@tiktok", label: "查达人：@tiktok" },
      { action: "trending", query: "", label: "看 TikTok 热榜" },
    ],
    x: [
      { action: "search", query: "AI browser agent", label: "搜推文：AI browser agent" },
      { action: "profile", query: "@OpenAI", label: "查主页：@OpenAI" },
    ],
    instagram: [
      { action: "profile", query: "@instagram", label: "查主页：@instagram" },
      { action: "search", query: "minimalistdesk", label: "探话题：#minimalistdesk" },
    ],
    amazon: [
      { action: "search", query: "usb c hub", label: "搜商品：usb c hub" },
      { action: "product", query: "B09B8V1LZ3", label: "查 ASIN：B09B8V1LZ3" },
    ],
    linkedin: [
      { action: "jobs", query: "AI Engineer", label: "搜职位：AI Engineer" },
      { action: "search", query: "B2B SaaS growth", label: "搜动态：B2B SaaS" },
    ],
    reddit: [
      { action: "hot", query: "LocalLLaMA", label: "看热帖：r/LocalLLaMA" },
      { action: "search", query: "anti detect browser", label: "搜讨论：anti detect browser" },
    ],
    github: [
      { action: "repo", query: "yushui2022/Moltskin-Browser", label: "查本仓库：Moltskin-Browser" },
      { action: "trending", query: "", label: "看 GitHub Trending" },
    ],
    threads: [
      { action: "profile", query: "@zuck", label: "查主页：@zuck" },
      { action: "search", query: "AI agent", label: "搜帖子：AI agent" },
    ],
    facebook: [
      { action: "page", query: "nasa", label: "查主页：nasa" },
      { action: "search", query: "ai tools", label: "搜帖子：ai tools" },
    ],
    hn: [
      { action: "top", query: "", label: "看 HN 首页热榜" },
      { action: "search", query: "chromium", label: "搜技术帖：chromium" },
    ],
  };

  const SCLI_STORE_KEY = "moltskin.scli.state.v3";
  const SCLI_HISTORY_KEY = "moltskin.scli.history.v1";
  const SCLI_PLAT_ORDER = ["youtube", "tiktok", "x", "instagram", "amazon", "linkedin", "reddit", "threads", "facebook", "github", "hn"];
  const SCLI_CAT_ICON = { search: "search", trending: "bolt", user_info: "at", post: "window", comment: "send", transcript: "list", shop: "tag", jobs: "folder", hashtag: "at", discover: "globe", media: "window", live: "bolt", ads: "tag", utility: "list", relation: "at" };
  const SCLI_LOGIN_TEXT = { none: "免登录", recommended: "建议登录", required: "需登录" };
  const SCLI_ITEM_METRICS = [
    ["views", "播放"], ["play", "播放"], ["likes", "赞"], ["points", "热度"], ["stars", "Stars"],
    ["stars_today", "今日"], ["comments", "评论"], ["danmaku", "弹幕"], ["price", "价格"], ["rating", "评分"],
    ["reviews", "评价"], ["location", "地点"], ["published", "时间"], ["duration", "时长"],
  ];
  const SCLI_META_LABELS = {
    name: "账号名称", handle: "账号标识", subscribers: "订阅 / 粉丝", followers: "粉丝数", following: "关注数",
    likes: "获赞总数", videos: "作品数", posts: "帖子数", notes: "笔记数", bio: "主页简介", description: "简介",
  };

  function scliLoadJson(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key) || "") || fallback; } catch (_) { return fallback; }
  }

  const scliPrefs = Object.assign(
    {
      filters: { plat: "all", cat: "all", route: "all", login: "all" },
      queryByKey: {}, profileByPlat: {}, lastMsByKey: {}, limit: 8, swap: false, fmt: "table", view: "table", tab: "result",
    },
    scliLoadJson(SCLI_STORE_KEY, {}),
  );

  const hub = {
    dash: null,
    sourceMode: "urls", // 'urls' | 'search' | 'sublinks'
    activeFields: ["handle", "display_name", "platform", "followers", "email", "bio_summary"],
    expandedDatasetIds: new Set(),
    activeChipId: "tpl_ai",
    hubTab: "results", // "results" | "jobs"
  };

  const scli = {
    directory: null,
    endpoints: [],
    search: "",
    platform: "youtube",
    action: "search",
    viewMode: scliPrefs.view || "table",
    tab: scliPrefs.tab === "result" ? "result" : (scliPrefs.tab || "result"),
    history: scliLoadJson(SCLI_HISTORY_KEY, []),
    runs: new Map(),
    ticker: null,
  };

  function scliSavePrefs() {
    try { localStorage.setItem(SCLI_STORE_KEY, JSON.stringify(scliPrefs)); } catch (_) { /* quota */ }
  }

  function scraperJobStatusBadge(st) {
    const map = {
      ready: ["待开始", ""],
      running: ["采集中", "accent"],
      completed: ["已完成", "ok"],
      paused_cooldown: ["遇验证已暂停", "warn"],
      failed: ["执行异常", "danger"],
    };
    const [label, cls] = map[st] || [st || "待开始", ""];
    return `<span class="ops-badge ${cls}">${esc(label)}</span>`;
  }

  function renderPresetChipIcon(iconKey) {
    if (iconKey === "search") return `<svg class="ln" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>`;
    if (iconKey === "bolt") return `<svg class="ln" viewBox="0 0 24 24" aria-hidden="true"><path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/></svg>`;
    if (iconKey === "web") return `<svg class="ln" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>`;
    if (iconKey === "doc") return `<svg class="ln" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M8 13h8M8 17h5"/></svg>`;
    return brandIcon(iconKey);
  }

  function loadCustomScraperTemplates() {
    try {
      const raw = localStorage.getItem(SCRAPER_CUSTOM_TPL_KEY);
      const arr = JSON.parse(raw || "[]");
      return Array.isArray(arr) ? arr.filter((x) => x && x.id && x.label) : [];
    } catch { return []; }
  }

  function saveCustomScraperTemplates(list) {
    try { localStorage.setItem(SCRAPER_CUSTOM_TPL_KEY, JSON.stringify(list)); } catch {}
  }

  function allScraperTemplates() {
    return [...SCRAPER_BUILTIN_CHIPS, ...loadCustomScraperTemplates()];
  }

  function pushScrProcLog() {}
  function updateScraperProcessMonitor() {}
  function syncScraperProcessFromDashboard() {}

  const scliKey = (p = scli.platform, a = scli.action) => `${p}:${a}`;
  const scliCurrentRun = () => scli.runs.get(scliKey()) || null;
  const scliCurrentResult = () => {
    const r = scliCurrentRun();
    return r && r.status === "ok" ? r.result : null;
  };
  const scliEndpoint = (p = scli.platform, a = scli.action) =>
    scli.endpoints.find((e) => e.platform === p && e.key === a) || null;

  function renderScliPlatIcon(p, extraCls = "") {
    const st = SCLI_PLATFORM_STYLE[p] || { bg: "#475569", fg: "#ffffff", short: (p || "?").slice(0, 1).toUpperCase() };
    const cls = ["scli-plat-ico", st.sizeCls, extraCls].filter(Boolean).join(" ");
    const style = `background:${st.bg || "#475569"};color:${st.fg || "#fff"}`;
    return st.svg
      ? `<span class="${cls}" style="${style}"><svg aria-hidden="true"><use href="#${st.svg}"/></svg></span>`
      : `<span class="${cls}" style="${style}">${esc(st.short || "S")}</span>`;
  }

  function scliDetectFromInput(raw) {
    const v = String(raw || "").trim();
    if (!v) return null;
    if (/^B0[0-9A-Z]{8}$/.test(v)) return { platform: "amazon", action: "product" };
    let u;
    try { u = new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`); } catch (_) { return null; }
    if (!/\.[a-z]{2,}$/i.test(u.hostname)) return null;
    const h = u.hostname.replace(/^www\.|^m\./, "");
    const path = u.pathname;
    if (h === "youtu.be" || (h.endsWith("youtube.com") && (path.startsWith("/watch") || path.startsWith("/shorts/")))) return { platform: "youtube", action: "transcript" };
    if (h.endsWith("youtube.com") && /^\/(@|c\/|channel\/)/.test(path)) return { platform: "youtube", action: "channel" };
    if (h === "x.com" || h === "twitter.com") {
      if (/\/status\/\d+/.test(path)) return { platform: "x", action: "thread" };
      if (/^\/[A-Za-z0-9_]{1,15}\/?$/.test(path)) return { platform: "x", action: "profile" };
    }
    if (h.endsWith("tiktok.com")) {
      if (/\/video\/\d+/.test(path)) return { platform: "tiktok", action: "video" };
      if (path.startsWith("/@")) return { platform: "tiktok", action: "profile" };
    }
    if (h.endsWith("instagram.com")) {
      if (/^\/(p|reel)\//.test(path)) return { platform: "instagram", action: "post" };
      if (/^\/[A-Za-z0-9_.]+\/?$/.test(path)) return { platform: "instagram", action: "profile" };
    }
    if (/(^|\.)amazon\./.test(h) && /\/(dp|gp\/product)\//.test(path)) return { platform: "amazon", action: "product" };
    if (h.endsWith("linkedin.com") && /^\/(in|company)\//.test(path)) return { platform: "linkedin", action: "profile" };
    if (h.endsWith("reddit.com") && /^\/r\/[^/]+/.test(path)) return { platform: "reddit", action: "hot", query: path.split("/")[2] };
    if (h === "github.com" && /^\/[^/]+\/[^/]+/.test(path)) return { platform: "github", action: "repo", query: path.split("/").slice(1, 3).join("/") };
    if (h === "threads.com" || h === "threads.net") {
      if (/\/post\//.test(path)) return { platform: "threads", action: "post" };
      if (path.startsWith("/@")) return { platform: "threads", action: "profile" };
    }
    if (h === "facebook.com" || h === "fb.com" || h === "fb.watch") {
      if (/\/(posts|videos|reel|permalink)/.test(path)) return { platform: "facebook", action: "post" };
      if (/^\/[A-Za-z0-9.]+\/?$/.test(path)) return { platform: "facebook", action: "page" };
    }
    if (h === "news.ycombinator.com") return { platform: "hn", action: "top", query: "" };
    return null;
  }

  window.__moltskinScraper = {
    SCRAPER_TPL_FIELDS,
    SCRAPER_SCENARIO_PRESETS,
    FIELD_LABELS_ZH,
    SCRAPER_CUSTOM_TPL_KEY,
    SCRAPER_BUILTIN_CHIPS,
    SCLI_PLATFORM_STYLE,
    SCLI_QUICK_EXAMPLES,
    SCLI_STORE_KEY,
    SCLI_HISTORY_KEY,
    SCLI_PLAT_ORDER,
    SCLI_CAT_ICON,
    SCLI_LOGIN_TEXT,
    SCLI_ITEM_METRICS,
    SCLI_META_LABELS,
    scliPrefs,
    hub,
    scli,
    scliSavePrefs,
    scraperJobStatusBadge,
    renderPresetChipIcon,
    loadCustomScraperTemplates,
    saveCustomScraperTemplates,
    allScraperTemplates,
    pushScrProcLog,
    updateScraperProcessMonitor,
    syncScraperProcessFromDashboard,
    scliKey,
    scliCurrentRun,
    scliCurrentResult,
    scliEndpoint,
    renderScliPlatIcon,
    scliDetectFromInput,
  };
})();
