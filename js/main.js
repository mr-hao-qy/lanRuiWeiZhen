/* 移动端导航 */
const toggle = document.querySelector(".nav-toggle");
const navLinks = document.querySelector(".nav-links");
if (toggle && navLinks) {
  toggle.addEventListener("click", () => {
    const open = navLinks.style.display === "flex";
    navLinks.style.display = open ? "none" : "flex";
    navLinks.style.flexDirection = "column";
    navLinks.style.gap = "12px";
    toggle.setAttribute("aria-expanded", String(!open));
  });
  window.addEventListener("resize", () => {
    if (window.innerWidth >= 768) {
      navLinks.style.display = "flex";
      navLinks.style.flexDirection = "row";
    } else if (!toggle.matches('[aria-expanded="true"]')) {
      navLinks.style.display = "none";
    }
  });
}

/* 顶部导航：首屏透明，滚动变白 */
const header = document.querySelector(".site-header");
function onScroll() {
  if (!header) return;
  const threshold = 10;
  if (window.scrollY > threshold) header.classList.add("scrolled");
  else header.classList.remove("scrolled");
}
onScroll();
window.addEventListener("scroll", onScroll);

/* 轻量轮播 + 手势与键盘支持 */
function initCarousel(root) {
  const track = root.querySelector(".carousel-track");
  const items = Array.from(root.querySelectorAll(".carousel-item"));
  const prev = root.querySelector(".prev");
  const next = root.querySelector(".next");
  const dotsWrap = root.querySelector(".carousel-dots");
  let index = 0,
    timer = null;

  root.setAttribute("tabindex", "0"); // 键盘可聚焦

  function goto(i) {
    index = (i + items.length) % items.length;
    track.style.transform = `translateX(-${index * 100}%)`;
    dotsWrap
      .querySelectorAll("button")
      .forEach((b, bi) => b.classList.toggle("active", bi === index));
    items.forEach((el, bi) => el.classList.toggle("active", bi === index));
  }

  items.forEach((_, i) => {
    const dot = document.createElement("button");
    dot.addEventListener("click", () => goto(i));
    dotsWrap.appendChild(dot);
  });

  goto(0);

  function autoplay() {
    clearInterval(timer);
    timer = setInterval(() => goto(index + 1), 4500);
  }
  if (prev) prev.addEventListener("click", () => goto(index - 1));
  if (next) next.addEventListener("click", () => goto(index + 1));
  if (root.dataset.autoplay === "true") {
    autoplay();
  }

  root.addEventListener("mouseenter", () => clearInterval(timer));
  root.addEventListener("mouseleave", autoplay);

  // 触摸滑动
  let startX = null,
    moved = false;
  root.addEventListener(
    "touchstart",
    (e) => {
      startX = e.touches[0].clientX;
      moved = false;
      clearInterval(timer);
    },
    { passive: true }
  );
  root.addEventListener(
    "touchmove",
    (e) => {
      if (startX !== null) {
        moved = true;
      }
    },
    { passive: true }
  );
  root.addEventListener("touchend", (e) => {
    if (startX === null) return;
    const endX = e.changedTouches[0].clientX;
    const delta = endX - startX;
    if (Math.abs(delta) > 40) {
      // 阈值
      if (delta > 0) goto(index - 1);
      else goto(index + 1);
    }
    startX = null;
    if (root.dataset.autoplay === "true") autoplay();
  });

  // 键盘左右
  root.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      goto(index - 1);
    }
    if (e.key === "ArrowRight") {
      e.preventDefault();
      goto(index + 1);
    }
  });
}

document.querySelectorAll(".carousel").forEach(initCarousel);

/* 平滑滚动 */
document.querySelectorAll('a[href^="#"]').forEach((a) => {
  a.addEventListener("click", (e) => {
    const id = a.getAttribute("href");
    if (id.length > 1) {
      const el = document.querySelector(id);
      if (el) {
        e.preventDefault();
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }
  });
});

/* Reveal 进场动画 */
const io =
  "IntersectionObserver" in window
    ? new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add("visible");
              io.unobserve(entry.target);
            }
          });
        },
        { rootMargin: "0px 0px -10% 0px" }
      )
    : null;

document.querySelectorAll(".reveal").forEach((el) => {
  if (io) io.observe(el);
  else el.classList.add("visible");
});

/* 点击查看更多（首页） */
const linkText = document.querySelector("#link-text");
if (linkText) {
  linkText.addEventListener("click", function () {
    window.location.href = "../details.html";
  });
}

/* 3D 文字球：自动旋转 + 拖拽交互（PC/移动端） */
(function () {
  const root = document.getElementById("feature-sphere");
  if (!root) return;

  const WORDS = [
    "无尴尬期 正常洗脸化妆",
    "有效护肤 肌肤更干净",
    "使用简单 早晚三步",
    "性价比高 大众消费",
    "不挑肤质 人人可用"
  ];

  // 创建元素
  const items = WORDS.map((t) => {
    const el = document.createElement("div");
    el.className = "sphere-item";
    const span = document.createElement("span");
    span.textContent = t;
    el.appendChild(span);
    root.appendChild(el);
    return el;
  });

  // 斐波那契球面分布
  const N = items.length;
  let pts = [];
  function genPoints() {
    pts = [];
    for (let i = 0; i < N; i++) {
      const y = 1 - (i / (N - 1)) * 2; // [-1,1]
      const radius = Math.sqrt(1 - y * y);
      const phi = i * Math.PI * (3 - Math.sqrt(5)); // 黄金角
      const x = Math.cos(phi) * radius;
      const z = Math.sin(phi) * radius;
      pts.push({ x, y, z });
    }
  }
  genPoints();

  let w = root.clientWidth;
  let h = root.clientHeight;
  let r = Math.min(w, h) * 0.44; // 半径
  let aX = 0; // 当前旋转角
  let aY = 0;
  let vx = 0.0012; // 基础自转速度
  let vy = 0.0009;
  const damping = 0.96; // 阻尼
  const dragFactor = 0.0022;

  // 旋转矩阵应用
  function rotate(p, ax, ay) {
    // 绕X
    const cosX = Math.cos(ax),
      sinX = Math.sin(ax);
    let y = p.y * cosX - p.z * sinX;
    let z = p.y * sinX + p.z * cosX;
    // 绕Y
    const cosY = Math.cos(ay),
      sinY = Math.sin(ay);
    let x = p.x * cosY + z * sinY;
    z = -p.x * sinY + z * cosY;
    return { x, y, z };
  }

  function render() {
    aX += vx;
    aY += vy;
    vx *= damping;
    vy *= damping;

    for (let i = 0; i < N; i++) {
      const p = rotate(pts[i], aX, aY);
      // 透视与缩放（z ∈ [-1,1]）
      const scale = 0.6 + 0.4 * ((p.z + 1) / 2); // 0.6 ~ 1.0
      const x2d = p.x * r;
      const y2d = p.y * r;

      const el = items[i];
      el.style.transform = `translate3d(${w / 2 + x2d}px, ${h / 2 + y2d}px, 0) scale(${scale})`;
      el.style.opacity = String(0.55 + 0.45 * ((p.z + 1) / 2)); // 背面更淡
      el.style.zIndex = String(Math.round((p.z + 1) * 1000));
    }
    requestAnimationFrame(render);
  }

  // 交互：鼠标/触摸拖拽
  let dragging = false;
  let lastX = 0,
    lastY = 0;

  function onDown(x, y) {
    dragging = true;
    lastX = x;
    lastY = y;
  }
  function onMove(x, y) {
    if (!dragging) return;
    const dx = x - lastX;
    const dy = y - lastY;
    lastX = x;
    lastY = y;
    vy += dx * dragFactor / Math.max(1, r); // 水平拖动 -> 绕Y
    vx += dy * dragFactor / Math.max(1, r); // 垂直拖动 -> 绕X
  }
  function onUp() {
    dragging = false;
  }

  root.addEventListener("mousedown", (e) => onDown(e.clientX, e.clientY));
  window.addEventListener("mousemove", (e) => onMove(e.clientX, e.clientY));
  window.addEventListener("mouseup", onUp);

  root.addEventListener(
    "touchstart",
    (e) => onDown(e.touches[0].clientX, e.touches[0].clientY),
    { passive: true }
  );
  window.addEventListener(
    "touchmove",
    (e) => onMove(e.touches[0].clientX, e.touches[0].clientY),
    { passive: true }
  );
  window.addEventListener("touchend", onUp);

  // 自适应
  function onResize() {
    w = root.clientWidth;
    h = root.clientHeight;
    r = Math.min(w, h) * 0.44;
  }
  window.addEventListener("resize", onResize);
  onResize();

  requestAnimationFrame(render);
})();
