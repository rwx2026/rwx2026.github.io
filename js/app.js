/* ==========================================================
 * 人到中年 · 博客应用逻辑
 * 功能：哈希路由 / 文章列表 / 文章详情(Markdown) / 标签分类 / 关于页
 * ========================================================== */

(function () {
  "use strict";

  /* ---------- 配置 ---------- */
  const BLOG_NAME = "人到中年";
  const AUTHOR = "任我行";
  const SITE_TITLE = "人到中年 · 不惑之年的碎碎念";

  /* ---------- 工具函数 ---------- */
  const $ = (sel, el = document) => el.querySelector(sel);
  const $$ = (sel, el = document) => Array.from(el.querySelectorAll(sel));

  const escapeHtml = (str) =>
    String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");

  const formatDate = (dateStr) => {
    const d = new Date(dateStr + "T00:00:00");
    const months = ["一月", "二月", "三月", "四月", "五月", "六月",
      "七月", "八月", "九月", "十月", "十一月", "十二月"];
    return `${d.getFullYear()} 年 ${months[d.getMonth()]} ${String(d.getDate()).padStart(2, "0")} 日`;
  };

  /* 按日期降序排序 */
  const sortedPosts = [...POSTS].sort((a, b) =>
    new Date(b.date) - new Date(a.date)
  );

  /* 统计标签 */
  const tagStats = (() => {
    const map = new Map();
    POSTS.forEach((p) =>
      p.tags.forEach((t) => map.set(t, (map.get(t) || 0) + 1))
    );
    return Array.from(map.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
  })();

  /* 标签配色轮换 */
  const tagColor = (i) => {
    const palette = ["", " sage", " plum"];
    return palette[i % palette.length];
  };

  /* 上一篇 / 下一篇 */
  const getNeighbors = (slug) => {
    const idx = sortedPosts.findIndex((p) => p.slug === slug);
    return {
      prev: idx > 0 ? sortedPosts[idx - 1] : null,
      next: idx < sortedPosts.length - 1 ? sortedPosts[idx + 1] : null,
    };
  };

  /* ---------- Markdown 渲染 ---------- */
  let markedReady = false;

  function ensureMarked() {
    if (typeof marked !== "undefined") {
      marked.setOptions({
        gfm: true,
        breaks: true,
        langPrefix: "lang-",
      });
      markedReady = true;
    }
  }

  function renderMarkdown(text) {
    ensureMarked();
    if (markedReady) {
      return marked.parse(text);
    }
    // 降级：极简渲染（无 CDN 时）
    return escapeHtml(text)
      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
      .replace(/\*(.+?)\*/g, "<em>$1</em>")
      .replace(/^## (.+)$/gm, "<h2>$1</h2>")
      .replace(/^### (.+)$/gm, "<h3>$1</h3>")
      .replace(/^- (.+)$/gm, "<li>$1</li>")
      .replace(/^> (.+)$/gm, "<blockquote>$1</blockquote>")
      .replace(/\n{2,}/g, "</p><p>")
      .replace(/^\s*<li>/gm, "<ul><li>")
      .replace(/\s*$/gm, "</ul>");
  }

  /* ---------- 页面渲染函数 ---------- */

  /* 文章卡片 */
  function postCard(post, tagIdx) {
    const tagsHtml = post.tags
      .map((t) => `<span class="tag" data-tag="${escapeHtml(t)}">${escapeHtml(t)}</span>`)
      .join("");
    return `
      <li class="article-card" style="--tag-accent:${tagIdx % 2 ? "var(--sage)" : "var(--accent)"}">
        <a href="#/post/${post.slug}" class="card-main" style="display:block;color:inherit">
          <div class="card-top">
            <span class="card-date">${formatDate(post.date)}</span>
            <span class="card-dot"></span>
            <span class="card-readtime">阅读约 ${post.readTime} 分钟</span>
          </div>
          <h2 class="card-title">${escapeHtml(post.title)}</h2>
          <p class="card-excerpt">${escapeHtml(post.excerpt)}</p>
        </a>
        <div class="card-tags">${tagsHtml}</div>
      </li>`;
  }

  /* 首页 */
  function renderHome() {
    const list = sortedPosts.map((p, i) => postCard(p, i)).join("");
    return `
      <section class="hero page">
        <span class="hero-eyebrow">Est. 2026 · 不惑之年</span>
        <h1 class="hero-title">把日子过成<em>一首散文诗</em></h1>
        <p class="hero-desc">这里记录一个中年人的日常：职场浮沉、家庭烟火、身体警报，以及那些深夜里的自我和解。不贩卖焦虑，只如实记录。</p>
        <div class="hero-dots"><i></i><i></i><i></i><i></i><i></i></div>
      </section>
      <div class="container page">
        <div class="section-head">
          <h2 class="section-title">最近的文章</h2>
          <span class="section-count">共 ${POSTS.length} 篇 · 慢慢写，慢慢读</span>
        </div>
        <ul class="article-list">
          ${list}
        </ul>
      </div>`;
  }

  /* 文章详情 */
  function renderPost(slug) {
    const post = POSTS.find((p) => p.slug === slug);
    if (!post) return renderNotFound();

    const bodyHtml = renderMarkdown(post.content);
    const { prev, next } = getNeighbors(slug);
    const tagsHtml = post.tags
      .map((t, i) => `<span class="tag${tagColor(i)}" data-tag="${escapeHtml(t)}">${escapeHtml(t)}</span>`)
      .join("");

    const navHtml = `
      <nav class="post-nav">
        ${next ? `
          <a href="#/post/${next.slug}">
            <span class="nav-hint">← 上一篇</span>
            <span class="nav-title">${escapeHtml(next.title)}</span>
          </a>` : `<span></span>`}
        ${prev ? `
          <a href="#/post/${prev.slug}" class="next">
            <span class="nav-hint">下一篇 →</span>
            <span class="nav-title">${escapeHtml(prev.title)}</span>
          </a>` : `<span></span>`}
      </nav>`;

    return `
      <article class="page">
        <header class="post-header">
          <div class="container">
            <h1 class="post-title">${escapeHtml(post.title)}</h1>
            <div class="post-meta">
              <span>${AUTHOR}</span>
              <span class="meta-sep">·</span>
              <span>${formatDate(post.date)}</span>
              <span class="meta-sep">·</span>
              <span>阅读约 ${post.readTime} 分钟</span>
            </div>
            <div class="post-meta" style="margin-top:14px">${tagsHtml}</div>
          </div>
        </header>
        <div class="post-body-wrap">
          <div class="post-body markdown-body">${bodyHtml}</div>
        </div>
        <footer class="post-footer">
          <div class="post-tags-footer">
            <span class="label">标签：</span>
            ${post.tags.map((t) => `<span class="tag" data-tag="${escapeHtml(t)}">${escapeHtml(t)}</span>`).join("")}
          </div>
          ${navHtml}
        </footer>
      </article>`;
  }

  /* 标签页 */
  function renderTags(filterTag) {
    let posts = sortedPosts;
    if (filterTag) {
      posts = posts.filter((p) => p.tags.includes(filterTag));
    }

    const pills = tagStats
      .map(
        (t, i) => `
        <button class="tag-pill${t.name === filterTag ? " active" : ""}" data-tag-filter="${escapeHtml(t.name)}">
          ${escapeHtml(t.name)} <span class="count">${t.count}</span>
        </button>`
      )
      .join("");

    const filterBar = filterTag ? `
      <div class="tag-filter-bar">
        <span>当前筛选：</span>
        <span class="filter-tag">${escapeHtml(filterTag)}
          <button class="clear-filter" data-clear-filter title="清除筛选">✕</button>
        </span>
        <span>共 ${posts.length} 篇</span>
      </div>` : "";

    const list = posts.length
      ? `<ul class="article-list">${posts.map((p, i) => postCard(p, i)).join("")}</ul>`
      : `<div class="empty-state">
          <div class="empty-icon">🍂</div>
          <p>这个标签下还没有文章，换个标签看看吧。</p>
        </div>`;

    return `
      <section class="tags-hero page">
        <h1>按标签归档</h1>
        <p>把散落的日子，按心情分门别类</p>
      </section>
      <div class="container page">
        <div class="tag-cloud">${pills}</div>
        <div class="section-head" style="border-bottom:none;margin-bottom:20px">
          ${filterBar}
        </div>
        ${list}
      </div>`;
  }

  /* 关于页 */
  function renderAbout() {
    return `
      <section class="about-hero page">
        <div class="avatar">🍵</div>
        <h1>任我行</h1>
        <p class="about-role">中年观察者 · 业余写作者</p>
      </section>
      <div class="about-body page">
        <h2>关于这个博客</h2>
        <p>你好，我是<span class="highlight">任我行</span>，一个正在努力学会与生活和解的普通中年人。</p>
        <p>这个博客没有宏大的叙事，只有真实的日常：<strong>职场的进退、家庭的烟火、身体的预警、深夜的独处</strong>，以及那些说不清道不明、却真实存在的情绪。</p>
        <p>取名"人到中年"，是因为我们这代人，正站在人生最复杂的十字路口——上有老下有小，前有职场后有生活。焦虑是常态，但记录让我们平静。</p>

        <h2>写些什么</h2>
        <div class="about-cards">
          <div class="about-card">
            <div class="card-emoji">💼</div>
            <h3>职场感悟</h3>
            <p>四十岁以后，如何在职场找到自己的位置，学会拒绝，守住底线。</p>
          </div>
          <div class="about-card">
            <div class="card-emoji">👨‍👩‍👧</div>
            <h3>家庭烟火</h3>
            <p>父母、伴侣、孩子，那些让人又爱又烦，却离不开的羁绊。</p>
          </div>
          <div class="about-card">
            <div class="card-emoji">🏃</div>
            <h3>健康管理</h3>
            <p>体检报告上的箭头、深夜的失眠，身体是中年最诚实的伙伴。</p>
          </div>
          <div class="about-card">
            <div class="card-emoji">📖</div>
            <h3>自我成长</h3>
            <p>写作、读书、发呆，那些看似"无用"之事，恰好是生活的解药。</p>
          </div>
        </div>

        <div class="about-quote">
          <p>「四十不惑，不是什么都明白了，<br>而是终于明白：有些事不必明白。」</p>
          <cite>—— 任我行 · 写在某个深夜</cite>
        </div>

        <h2>关于我</h2>
        <p>朝九晚六的上班族，偶尔加班。喜欢茶，喜欢散步，喜欢深夜写作。不太会用新潮的社交媒体，但愿意用文字，认真记录生活的每一个褶皱。</p>
        <p>如果你也正处于这个年纪，或者即将进入这个年纪，欢迎常来坐坐。文章未必有用，但<strong>被看见的孤独，就不那么孤独了</strong>。</p>

        <h2>联系我</h2>
        <ul class="about-contact">
          <li><a href="mailto:daixiw@163.com">✉️ 邮箱：daixiw@163.com</a></li>
          <li><a href="#/" data-route-link>🏠 博客首页</a></li>
          <li><a href="#/tags">🏷️ 浏览标签</a></li>
        </ul>
      </div>`;
  }

  /* 404 */
  function renderNotFound() {
    return `
      <div class="notfound page">
        <div class="nf-code">404</div>
        <h2>这篇文章走丢了</h2>
        <p>可能是被时间冲散了，也可能是我们没写好。</p>
        <a href="#/" class="btn">回到首页</a>
      </div>`;
  }

  /* ---------- 路由 ---------- */
  const app = $("#app");
  let currentRoute = "";

  function route() {
    const hash = location.hash || "#/";
    let path = hash.replace(/^#\/?/, ""); // 去掉 #/
    const isRoot = path === "";

    // 解析 /post/slug
    if (!isRoot && path.startsWith("post/")) {
      const slug = decodeURIComponent(path.slice(5));
      setActiveNav("home");
      if (currentRoute !== hash) {
        currentRoute = hash;
        app.innerHTML = renderPost(slug);
      }
      scrollTop();
      return;
    }

    // 解析 /tags?tag=xxx
    if (!isRoot && path.startsWith("tags")) {
      let filter = null;
      if (path.includes("tag=")) {
        filter = decodeURIComponent(path.split("tag=")[1].split("&")[0]);
      }
      setActiveNav("tags");
      if (currentRoute !== hash) {
        currentRoute = hash;
        app.innerHTML = renderTags(filter);
      }
      scrollTop();
      return;
    }

    // 关于页
    if (!isRoot && path.startsWith("about")) {
      setActiveNav("about");
      if (currentRoute !== hash) {
        currentRoute = hash;
        app.innerHTML = renderAbout();
      }
      scrollTop();
      return;
    }

    // 首页
    setActiveNav("home");
    if (currentRoute !== hash) {
      currentRoute = hash;
      app.innerHTML = renderHome();
    }
    scrollTop();
  }

  function scrollTop() {
    window.scrollTo({ top: 0, behavior: "instant" in window ? "instant" : "auto" });
  }

  function setActiveNav(route) {
    $$(".nav-link").forEach((link) => {
      link.classList.toggle("active", link.dataset.route === route);
    });
  }

  /* ---------- 事件委托 ---------- */
  function delegateClick(e) {
    const appEl = $("#app");

    /* 标签点击 → 筛选 */
    const tagEl = e.target.closest("[data-tag]");
    if (tagEl && appEl.contains(tagEl)) {
      e.preventDefault();
      const tag = tagEl.dataset.tag;
      location.hash = `#/tags?tag=${encodeURIComponent(tag)}`;
      return;
    }

    /* 标签页筛选按钮 */
    const filterBtn = e.target.closest("[data-tag-filter]");
    if (filterBtn) {
      e.preventDefault();
      const tag = filterBtn.dataset.tagFilter;
      location.hash = `#/tags?tag=${encodeURIComponent(tag)}`;
      return;
    }

    /* 清除筛选 */
    const clearBtn = e.target.closest("[data-clear-filter]");
    if (clearBtn) {
      e.preventDefault();
      location.hash = "#/tags";
      return;
    }
  }

  /* ---------- 头部导航：移动端菜单 ---------- */
  function initNav() {
    const toggle = $("#navToggle");
    const nav = $("#siteNav");

    toggle.addEventListener("click", () => {
      const open = nav.classList.toggle("open");
      toggle.classList.toggle("open", open);
      toggle.setAttribute("aria-expanded", String(open));
    });

    // 点击链接后收起
    nav.addEventListener("click", (e) => {
      if (e.target.closest("a")) {
        nav.classList.remove("open");
        toggle.classList.remove("open");
        toggle.setAttribute("aria-expanded", "false");
      }
    });
  }

  /* ---------- 返回顶部 & 阅读进度 ---------- */
  function initScroller() {
    const btn = document.createElement("button");
    btn.className = "back-top";
    btn.innerHTML = "↑";
    btn.setAttribute("aria-label", "返回顶部");
    btn.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));
    document.body.appendChild(btn);

    const progress = document.createElement("div");
    progress.className = "read-progress";
    document.body.appendChild(progress);

    window.addEventListener(
      "scroll",
      () => {
        const y = window.scrollY;
        btn.classList.toggle("show", y > 400);

        // 阅读进度：仅文章页
        const isPost = (location.hash || "").startsWith("#/post/");
        const h = document.documentElement.scrollHeight - window.innerHeight;
        const pct = h > 0 ? (y / h) * 100 : 0;
        progress.style.width = (isPost ? pct : 0) + "%";
      },
      { passive: true }
    );
  }

  /* ---------- 初始化 ---------- */
  function init() {
    ensureMarked();
    initNav();
    initScroller();
    window.addEventListener("hashchange", route);
    document.addEventListener("click", delegateClick);
    route();
  }

  // 等 marked 加载完成后再初始化（若已加载则直接初始化）
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
