/* 碳循 · 主逻辑 */
(function () {
  "use strict";

  const STORE = {
    records: "carbonloop_records_v1",
    goal: "carbonloop_goal_v1",
    actions: "carbonloop_actions_v1"
  };

  const CAT_COLORS = {
    transport: "#2fa36b",
    diet: "#7bbd8f",
    home: "#d98e28",
    shopping: "#4b8f76",
    waste: "#9bb9a8"
  };

  let latestCalc = null;        // 最近一次核算结果（内存）
  let chatMode = "demo";        // demo | api

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  function load(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) { return fallback; }
  }
  function save(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* 隐私模式下忽略 */ }
  }
  function fmt(n, digits) {
    const d = digits === undefined ? 1 : digits;
    return Number(n || 0).toFixed(d);
  }

  /* ---------- 表单渲染 ---------- */
  function renderForm() {
    const panel = $("#formPanel");
    panel.innerHTML = "";
    Object.keys(CARBON_FACTORS).forEach((key) => {
      const cat = CARBON_FACTORS[key];
      const catEl = document.createElement("div");
      catEl.className = "cat";
      catEl.dataset.cat = key;

      const head = document.createElement("div");
      head.className = "cat-head";
      head.innerHTML =
        '<span class="cat-icon"><svg viewBox="0 0 24 24"><path d="' + cat.icon + '"/></svg></span>' +
        '<span class="cat-name">' + cat.name + '</span>' +
        '<span class="cat-sum" data-sum="' + key + '">0.0 kg</span>' +
        '<span class="cat-chevron">▾</span>';
      head.addEventListener("click", () => catEl.classList.toggle("collapsed"));
      catEl.appendChild(head);

      const body = document.createElement("div");
      body.className = "cat-body";
      cat.items.forEach((item) => {
        const row = document.createElement("div");
        row.className = "field";
        row.innerHTML =
          '<label for="in-' + item.id + '">' + item.label +
          '<span class="muted small"> · ' + item.factor + ' kg/' + item.unit.split("/")[0] + '</span></label>' +
          '<span class="input-wrap"><input type="number" min="0" step="any" id="in-' + item.id +
          '" data-id="' + item.id + '" data-cat="' + key + '" value="' + item.default + '">' +
          '<span class="unit">' + item.unit + '</span></span>';
        body.appendChild(row);
      });
      catEl.appendChild(body);
      panel.appendChild(catEl);
    });

    $$("#formPanel input").forEach((input) => {
      input.addEventListener("input", calculate);
    });
    $("#calcForm").addEventListener("submit", (e) => e.preventDefault());
  }

  /* ---------- 核算 ---------- */
  function calculate() {
    const breakdown = {};
    const detail = {};
    Object.keys(CARBON_FACTORS).forEach((k) => { breakdown[k] = 0; detail[k] = []; });

    $$("#formPanel input").forEach((input) => {
      const id = input.dataset.id;
      const catKey = input.dataset.cat;
      let cfg = null;
      let unit = "";
      CARBON_FACTORS[catKey].items.forEach((it) => {
        if (it.id === id) { cfg = it; unit = it.unit; }
      });
      if (!cfg) return;
      const value = Math.max(0, Number(input.value) || 0);
      const months = UNIT_TO_MONTH[unit] !== undefined ? UNIT_TO_MONTH[unit] : 1;
      const kg = value * cfg.factor * months;
      breakdown[catKey] += kg;
      detail[catKey].push({ id: id, label: cfg.label, value: value, unit: unit, kg: kg });
    });

    const total = Object.values(breakdown).reduce((a, b) => a + b, 0);
    latestCalc = { total: total, breakdown: breakdown, detail: detail, ts: new Date().toISOString() };

    // 分类小计
    Object.keys(breakdown).forEach((k) => {
      const el = document.querySelector('[data-sum="' + k + '"]');
      if (el) el.textContent = fmt(breakdown[k]) + " kg";
    });

    $("#totalValue").textContent = fmt(total);
    $("#donutCenter").textContent = fmt(total, 0);
    $("#heroTotal").textContent = fmt(total);
    $("#heroTrees").textContent = fmt(total / EQUIVALENCE.treePerYear, 1);
    $("#heroTransport").textContent = fmt(breakdown.transport, 0);
    $("#heroPower").textContent = fmt(breakdown.home, 0);

    const pct = Math.min(100, Math.max(0, total / (EQUIVALENCE.nationalMonthly * 2) * 100));
    $("#heroBar").style.width = pct + "%";

    const diff = total - EQUIVALENCE.nationalMonthly;
    $("#compareText").textContent = diff <= 0
      ? "你的月碳足迹比全国人均参考值（约 " + EQUIVALENCE.nationalMonthly + " kg）低 " + fmt(Math.abs(diff), 0) + " kg，继续保持。"
      : "你的月碳足迹比全国人均参考值（约 " + EQUIVALENCE.nationalMonthly + " kg）高 " + fmt(diff, 0) + " kg，建议关注下方构成。";

    renderDonut(breakdown, total);
    renderEquiv(total);
    renderContext();
  }

  function renderDonut(breakdown, total) {
    const group = $("#donutSegments");
    const legend = $("#donutLegend");
    group.innerHTML = "";
    legend.innerHTML = "";
    if (total <= 0) return;
    const C = 2 * Math.PI * 48;
    let acc = 0;
    Object.keys(breakdown).forEach((k) => {
      const v = breakdown[k];
      if (v <= 0) return;
      const len = (v / total) * C;
      const circle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      circle.setAttribute("cx", "60");
      circle.setAttribute("cy", "60");
      circle.setAttribute("r", "48");
      circle.setAttribute("fill", "none");
      circle.setAttribute("stroke", CAT_COLORS[k]);
      circle.setAttribute("stroke-width", "16");
      circle.setAttribute("stroke-dasharray", len + " " + (C - len));
      circle.setAttribute("stroke-dashoffset", -acc);
      circle.setAttribute("transform", "rotate(-90 60 60)");
      group.appendChild(circle);
      acc += len;

      const row = document.createElement("div");
      row.className = "legend-row";
      row.innerHTML = '<span class="swatch" style="background:' + CAT_COLORS[k] + '"></span>' +
        '<span>' + CARBON_FACTORS[k].name + '</span>' +
        '<span class="val">' + fmt(v / total * 100, 0) + '% · ' + fmt(v, 1) + ' kg</span>';
      legend.appendChild(row);
    });
  }

  function renderEquiv(total) {
    const trees = total / EQUIVALENCE.treePerYear;
    const carKm = total / EQUIVALENCE.carKm;
    const phones = total / EQUIVALENCE.phoneCharge;
    $("#equivGrid").innerHTML =
      '<div class="equiv"><b>' + fmt(trees, 1) + '</b>棵树一年的吸收量</div>' +
      '<div class="equiv"><b>' + fmt(carKm, 0) + '</b>公里私家车行驶</div>' +
      '<div class="equiv"><b>' + fmt(phones, 0) + '</b>次手机充满电</div>' +
      '<div class="equiv"><b>' + fmt(total / EQUIVALENCE.nationalMonthly * 100, 0) + '%</b>全国人均月均水平</div>';
  }

  function renderContext() {
    if (!latestCalc) return;
    const parts = Object.keys(latestCalc.breakdown)
      .map((k) => CARBON_FACTORS[k].name + " " + fmt(latestCalc.breakdown[k]) + " kg")
      .join("，");
    $("#contextBox").textContent =
      "用户画像：大学生 / 城市居住 / 默认出行结构\n" +
      "本月碳足迹：" + fmt(latestCalc.total) + " kg CO₂e\n" +
      "构成：" + parts + "\n" +
      "低于/高于全国人均参考：" + fmt(latestCalc.total - EQUIVALENCE.nationalMonthly, 1) + " kg";
  }

  /* ---------- 记录与看板 ---------- */
  function saveRecord() {
    if (!latestCalc || latestCalc.total <= 0) { alert("请先填写数据并完成核算。"); return; }
    const records = load(STORE.records, []);
    records.push({
      date: new Date().toLocaleDateString("zh-CN", { month: "2-digit", day: "2-digit" }),
      ts: latestCalc.ts,
      total: Number(latestCalc.total.toFixed(2)),
      breakdown: Object.fromEntries(Object.entries(latestCalc.breakdown).map(([k, v]) => [k, Number(v.toFixed(2))]))
    });
    save(STORE.records, records);
    renderDashboard();
    alert("已保存第 " + records.length + " 条记录。");
  }

  function renderDashboard() {
    const records = load(STORE.records, []);
    $("#historyCount").textContent = "（" + records.length + " 条记录）";
    const chart = $("#historyChart");
    const bars = $("#categoryBars");
    if (!records.length) {
      chart.innerHTML = '<div class="empty-state">还没有记录，先在上方核算并保存一次吧。</div>';
      bars.innerHTML = '<div class="empty-state">保存记录后显示。</div>';
      return;
    }
    const max = Math.max.apply(null, records.map((r) => r.total));
    chart.innerHTML = records.slice(-12).map((r) => {
      const h = Math.max(4, (r.total / max) * 180);
      return '<div class="hbar-col"><div class="hbar-val">' + fmt(r.total, 0) + '</div>' +
        '<div class="hbar" style="height:' + h + 'px"></div>' +
        '<div class="hbar-label">' + r.date + '</div></div>';
    }).join("");

    const last = records[records.length - 1];
    const sum = Object.values(last.breakdown).reduce((a, b) => a + b, 0) || 1;
    bars.innerHTML = Object.keys(last.breakdown).map((k) => {
      const v = last.breakdown[k];
      const pct = Math.max(0, v / sum * 100);
      return '<div class="cbar-row"><div class="cbar-top"><span>' + CARBON_FACTORS[k].name + '</span>' +
        '<span>' + fmt(v, 1) + ' kg · ' + fmt(pct, 0) + '%</span></div>' +
        '<div class="cbar-track"><div class="cbar-fill" style="width:' + pct + '%;background:' + CAT_COLORS[k] + '"></div></div></div>';
    }).join("");
  }

  /* ---------- AI 智囊 ---------- */
  function pushMsg(text, cls) {
    const div = document.createElement("div");
    div.className = "msg " + cls;
    div.textContent = text;
    $("#chatLog").appendChild(div);
    $("#chatLog").scrollTop = $("#chatLog").scrollHeight;
  }

  function largestCategory() {
    if (!latestCalc) return null;
    let key = null, max = -Infinity;
    Object.keys(latestCalc.breakdown).forEach((k) => {
      if (latestCalc.breakdown[k] > max) { max = latestCalc.breakdown[k]; key = k; }
    });
    return { key: key, value: max };
  }

  function demoAnswer(q) {
    const top = largestCategory();
    if (!top) {
      return "我还没有看到你的核算数据。请先在「碳足迹核算」里填几项并点「保存本次记录」，我就能基于真实结果给建议。";
    }
    const catName = CARBON_FACTORS[top.key].name;
    const share = latestCalc.total > 0 ? (top.value / latestCalc.total * 100).toFixed(0) : "0";
    if (/最大|主要|来源|占比/.test(q)) {
      return "你目前最大的排放来源是「" + catName + "」，约 " + fmt(top.value) + " kg CO₂e/月，占总量的 " + share + "%。" +
        "优先削减这一类，边际收益最高。";
    }
    if (/电|空调|节能/.test(q)) {
      const adv = DEMO_ADVICE.home;
      return "针对居家用电，给你 3 条低成本行动：\n" +
        adv.map((a, i) => (i + 1) + ". " + a.action + "（预计月减排 " + a.reduction + " kg，难度：" + a.difficulty + "）").join("\n");
    }
    const adv = DEMO_ADVICE[top.key] || [];
    const all = adv.concat(
      Object.keys(DEMO_ADVICE).filter((k) => k !== top.key).slice(0, 1).flatMap((k) => DEMO_ADVICE[k].slice(0, 1))
    );
    return "基于你的数据（月排放 " + fmt(latestCalc.total) + " kg CO₂e，最大来源为" + catName + "，占 " + share + "%），建议：\n" +
      all.slice(0, 3).map((a, i) => (i + 1) + ". " + a.action + "（预计月减排 " + a.reduction + " kg，难度：" + a.difficulty + "）").join("\n") +
      "\n\n说明：演示模式使用内置规则库生成建议，不调用大模型；切换到 API 模式可获得更自然的对话。";
  }

  async function apiAnswer(q) {
    const key = $("#apiKey").value.trim();
    if (!key) { pushMsg("请先填写 API Key，或切换回演示模式。", "msg-error"); return; }
    const endpoint = $("#apiEndpoint").value.trim();
    const model = $("#apiModel").value.trim() || "deepseek-chat";
    const context = latestCalc
      ? "用户本月碳足迹 " + fmt(latestCalc.total) + " kg CO2e，构成：" +
        Object.keys(latestCalc.breakdown).map((k) => CARBON_FACTORS[k].name + " " + fmt(latestCalc.breakdown[k]) + " kg").join("，")
      : "用户尚未提供核算数据，请引导其先完成核算，不要编造数据。";
    const systemPrompt =
      "你是碳减排顾问「碳循」，面向中国大学生。已知：" + context + "。\n" +
      "请回答用户问题，给出具体、可执行、贴近生活的建议，每条包含行动、预计月减排量(kg)、难度。\n" +
      "不要编造用户未提供的数据；不要输出超过300字。";
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": "Bearer " + key },
        body: JSON.stringify({
          model: model,
          messages: [{ role: "system", content: systemPrompt }, { role: "user", content: q }],
          temperature: 0.6
        })
      });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const data = await res.json();
      const text = data.choices && data.choices[0] && data.choices[0].message
        ? data.choices[0].message.content : "（模型未返回内容）";
      pushMsg(text, "msg-ai");
    } catch (err) {
      pushMsg("调用失败：" + err.message + "。请检查接口地址、模型名与 Key；也可切换回演示模式。", "msg-error");
    }
  }

  function sendChat(q) {
    q = (q || "").trim();
    if (!q) return;
    pushMsg(q, "msg-user");
    $("#chatInput").value = "";
    if (chatMode === "api") { apiAnswer(q); return; }
    pushMsg(demoAnswer(q), "msg-ai");
  }

  /* ---------- 目标与打卡 ---------- */
  function renderGoals() {
    const goal = load(STORE.goal, 30);
    const actions = load(STORE.actions, []);
    $("#goalInput").value = goal;
    $("#goalTarget").textContent = "目标 " + goal + " kg";
    const done = actions.reduce((a, b) => a + (Number(b.saved) || 0), 0);
    $("#goalDone").textContent = "已减排 " + fmt(done, 1) + " kg";
    $("#goalBar").style.width = Math.min(100, done / goal * 100) + "%";
    $("#actionList").innerHTML = actions.length
      ? actions.slice().reverse().map((a) => '<li><span>' + a.action + '</span><span class="kg">-' + fmt(a.saved, 1) + ' kg</span></li>').join("")
      : '<li class="muted">暂无打卡记录</li>';
  }

  /* ---------- 初始化 ---------- */
  function init() {
    renderForm();
    calculate();
    renderDashboard();
    renderGoals();

    $("#saveBtn").addEventListener("click", saveRecord);
    $("#askAiBtn").addEventListener("click", () => {
      $("#advisor").scrollIntoView({ behavior: "smooth" });
      if (latestCalc) pushMsg("我已读取你的核算结果：" + fmt(latestCalc.total) + " kg CO₂e/月。想问什么？", "msg-ai");
    });

    $$(".mode-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        $$(".mode-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        chatMode = btn.dataset.mode;
        $("#apiConfig").hidden = chatMode !== "api";
      });
    });

    $("#chatSend").addEventListener("click", () => sendChat($("#chatInput").value));
    $("#chatInput").addEventListener("keydown", (e) => { if (e.key === "Enter") sendChat($("#chatInput").value); });
    $$(".chip").forEach((chip) => chip.addEventListener("click", () => sendChat(chip.textContent)));

    $("#goalSet").addEventListener("click", () => {
      const v = Math.max(1, Number($("#goalInput").value) || 30);
      save(STORE.goal, v);
      renderGoals();
    });
    $("#actionAdd").addEventListener("click", () => {
      const action = $("#actionInput").value.trim();
      const saved = Number($("#actionSaved").value) || 0;
      if (!action || saved <= 0) { alert("请填写行动内容和减排量。"); return; }
      const actions = load(STORE.actions, []);
      actions.push({ action: action, saved: saved, ts: Date.now() });
      save(STORE.actions, actions);
      $("#actionInput").value = "";
      $("#actionSaved").value = "";
      renderGoals();
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
