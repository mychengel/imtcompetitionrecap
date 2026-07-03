/* =========================================================
   Dashboard Prestasi Kompetisi Mahasiswa — app logic
   Data source: window.COMPETITION_DATA (assets/data.js)
   ========================================================= */
(function () {
  "use strict";

  /* ---------------- Fixed ordinal / display orders ---------------- */
  const STATUS_ORDER = ["Peserta", "Finalis", "Juara 2", "Juara 1"];
  const SCOPE_ORDER = ["External Regional", "External National", "External International"];
  const CATEGORY_ORDER = ["Akademik", "Non Akademik"];
  const PARTICIPANT_ORDER = ["Individual", "Team"];
  const BENTUK_ORDER = ["Luring", "Daring"];
  const REPRESENT_ORDER = ["Program Studi", "UKM", "Universitas", "Individu (Eksternal)"];

  const MONTH_LABELS_ID = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

  const STATUS_BADGE_CLASS = {
    "Juara 1": "badge-juara1",
    "Juara 2": "badge-juara2",
    Finalis: "badge-finalis",
    Peserta: "badge-peserta",
  };

  /* ---------------- Theme-aware token access ---------------- */
  function cssVar(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  }
  function seqSteps() {
    return [100, 200, 300, 400, 500, 600, 700, 800, 900].map((s) => cssVar(`--seq-${s}`));
  }
  function seriesSteps() {
    return [1, 2, 3, 4, 5, 6, 7, 8].map((s) => cssVar(`--series-${s}`));
  }
  function ordinalRamp(n) {
    // Pick n well-separated steps across the 9-step sequential ramp, biased away from the surface-blend extremes.
    const steps = seqSteps();
    const picks = { 2: [3, 7], 3: [2, 5, 8], 4: [2, 4, 6, 8], 5: [1, 3, 4, 6, 8] };
    const idx = picks[n] || picks[4];
    return idx.map((i) => steps[i]);
  }

  /* ---------------- Data prep: group rows into achievements ---------------- */
  const RAW_ROWS = window.COMPETITION_DATA || [];

  function buildAchievements(rows) {
    const map = new Map();
    rows.forEach((r) => {
      if (!map.has(r.proposalNo)) {
        map.set(r.proposalNo, {
          proposalNo: r.proposalNo,
          competitionName: r.competitionName,
          organizer: r.organizer,
          startDate: r.startDate,
          endDate: r.endDate,
          scope: r.scope,
          participant: r.participant,
          represent: r.represent,
          category: r.category,
          bentuk: r.bentuk,
          cabang: r.cabang,
          simkatmawa: r.simkatmawa,
          supervisor1: r.supervisor1,
          supervisor2: r.supervisor2,
          status: r.status,
          creditPoint: r.creditPoint,
          link: r.link,
          members: [],
        });
      }
      map.get(r.proposalNo).members.push({ nim: r.nim, nama: r.nama });
    });
    return Array.from(map.values()).sort((a, b) => (a.startDate < b.startDate ? 1 : -1));
  }

  const ACHIEVEMENTS = buildAchievements(RAW_ROWS);

  /* Fixed categorical color maps, derived once from the FULL dataset so a
     color always identifies the same entity regardless of active filters. */
  function buildColorMap(values) {
    const uniq = Array.from(new Set(values)).sort();
    const palette = seriesSteps();
    const map = {};
    uniq.forEach((v, i) => (map[v] = palette[i % palette.length]));
    return map;
  }
  let CABANG_COLORS = buildColorMap(ACHIEVEMENTS.map((a) => a.cabang));
  let SIMKATMAWA_COLORS = buildColorMap(ACHIEVEMENTS.map((a) => a.simkatmawa));
  let REPRESENT_COLORS = {};
  function refreshColorMaps() {
    CABANG_COLORS = buildColorMap(ACHIEVEMENTS.map((a) => a.cabang));
    SIMKATMAWA_COLORS = buildColorMap(ACHIEVEMENTS.map((a) => a.simkatmawa));
    const steps = seriesSteps();
    REPRESENT_ORDER.forEach((r, i) => (REPRESENT_COLORS[r] = steps[i % steps.length]));
  }
  refreshColorMaps();

  /* ---------------- Filter state ---------------- */
  const filters = {
    search: "",
    dateFrom: "",
    dateTo: "",
    scope: new Set(),
    status: new Set(),
    category: new Set(),
    participant: new Set(),
    bentuk: new Set(),
    represent: new Set(),
    cabang: new Set(),
    simkatmawa: new Set(),
    supervisor: new Set(),
  };

  const CHIP_FIELDS = [
    { key: "scope", el: "filterScope", order: SCOPE_ORDER },
    { key: "status", el: "filterStatus", order: STATUS_ORDER },
    { key: "category", el: "filterCategory", order: CATEGORY_ORDER },
    { key: "participant", el: "filterParticipant", order: PARTICIPANT_ORDER },
    { key: "bentuk", el: "filterBentuk", order: BENTUK_ORDER },
    { key: "represent", el: "filterRepresent", order: REPRESENT_ORDER },
    { key: "cabang", el: "filterCabang", order: null },
    { key: "simkatmawa", el: "filterSimkatmawa", order: null },
  ];

  function uniqueSorted(key) {
    return Array.from(new Set(ACHIEVEMENTS.map((a) => a[key]))).sort();
  }

  function buildFilterChips() {
    CHIP_FIELDS.forEach(({ key, el, order }) => {
      const values = order || uniqueSorted(key);
      const container = document.getElementById(el);
      container.innerHTML = "";
      values.forEach((val) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "chip";
        btn.dataset.field = key;
        btn.dataset.value = val;
        btn.textContent = val;
        btn.addEventListener("click", () => {
          if (filters[key].has(val)) filters[key].delete(val);
          else filters[key].add(val);
          btn.classList.toggle("is-active");
          onFiltersChanged();
        });
        container.appendChild(btn);
      });
    });

    const supEl = document.getElementById("filterSupervisor");
    const supervisors = Array.from(
      new Set(ACHIEVEMENTS.flatMap((a) => [a.supervisor1, a.supervisor2]))
    ).sort();
    supEl.innerHTML = "";
    supervisors.forEach((s) => {
      const opt = document.createElement("option");
      opt.value = s;
      opt.textContent = s;
      supEl.appendChild(opt);
    });
    supEl.addEventListener("change", () => {
      filters.supervisor = new Set(Array.from(supEl.selectedOptions).map((o) => o.value));
      onFiltersChanged();
    });
  }

  /* ---------------- Filtering ---------------- */
  function matchesFilters(a) {
    if (filters.dateFrom && a.startDate < filters.dateFrom) return false;
    if (filters.dateTo && a.startDate > filters.dateTo) return false;
    if (filters.scope.size && !filters.scope.has(a.scope)) return false;
    if (filters.status.size && !filters.status.has(a.status)) return false;
    if (filters.category.size && !filters.category.has(a.category)) return false;
    if (filters.participant.size && !filters.participant.has(a.participant)) return false;
    if (filters.bentuk.size && !filters.bentuk.has(a.bentuk)) return false;
    if (filters.represent.size && !filters.represent.has(a.represent)) return false;
    if (filters.cabang.size && !filters.cabang.has(a.cabang)) return false;
    if (filters.simkatmawa.size && !filters.simkatmawa.has(a.simkatmawa)) return false;
    if (filters.supervisor.size && !filters.supervisor.has(a.supervisor1) && !filters.supervisor.has(a.supervisor2))
      return false;
    if (filters.search) {
      const q = filters.search.toLowerCase();
      const hay = [
        a.proposalNo,
        a.competitionName,
        a.organizer,
        ...a.members.map((m) => m.nama),
        ...a.members.map((m) => m.nim),
      ]
        .join(" ")
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  }

  function getFiltered() {
    return ACHIEVEMENTS.filter(matchesFilters);
  }

  /* ---------------- KPI ---------------- */
  function animateCounter(el, to, suffix) {
    const from = Number(el.dataset.value) || 0;
    to = Math.round(to);
    if (from === to) {
      el.textContent = to + (suffix || "");
      return;
    }
    const duration = 700;
    const start = performance.now();
    function tick(now) {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      const val = Math.round(from + (to - from) * eased);
      el.textContent = val.toLocaleString("id-ID") + (suffix || "");
      if (p < 1) requestAnimationFrame(tick);
      else el.dataset.value = to;
    }
    requestAnimationFrame(tick);
  }

  function renderKPIs(list) {
    const total = list.length;
    const juara = list.filter((a) => a.status === "Juara 1" || a.status === "Juara 2").length;
    const successRate = total ? ((juara + list.filter((a) => a.status === "Finalis").length) / total) * 100 : 0;
    const uniqueStudents = new Set(list.flatMap((a) => a.members.map((m) => m.nim))).size;
    const totalCredit = list.reduce((s, a) => s + a.creditPoint, 0);
    const international = list.filter((a) => a.scope === "External International").length;

    animateCounter(document.querySelector('[data-kpi="totalPrestasi"] .kpi-value'), total);
    animateCounter(document.querySelector('[data-kpi="totalJuara"] .kpi-value'), juara);
    animateCounter(document.querySelector('[data-kpi="winRate"] .kpi-value'), successRate, "%");
    animateCounter(document.querySelector('[data-kpi="totalMahasiswa"] .kpi-value'), uniqueStudents);
    animateCounter(document.querySelector('[data-kpi="totalCreditPoint"] .kpi-value'), totalCredit);
    animateCounter(document.querySelector('[data-kpi="totalInternational"] .kpi-value'), international);
  }

  /* ---------------- Chart.js shared setup ---------------- */
  Chart.defaults.font.family = "system-ui, -apple-system, 'Segoe UI', sans-serif";
  Chart.defaults.font.size = 11.5;

  function baseTooltip() {
    return {
      enabled: true,
      backgroundColor: cssVar("--surface-2"),
      titleColor: cssVar("--text-primary"),
      bodyColor: cssVar("--text-secondary"),
      borderColor: cssVar("--border-hairline"),
      borderWidth: 1,
      padding: 10,
      cornerRadius: 8,
      titleFont: { weight: "700", size: 12 },
      bodyFont: { size: 11.5 },
      displayColors: true,
      boxPadding: 4,
    };
  }

  const charts = {};

  function countBy(list, key, order) {
    const counts = {};
    (order || uniqueSorted(key)).forEach((k) => (counts[k] = 0));
    list.forEach((a) => {
      counts[a[key]] = (counts[a[key]] || 0) + 1;
    });
    return counts;
  }

  function donutChart(id, legendId, labels, data, colors, opts) {
    const ctx = document.getElementById(id).getContext("2d");
    const total = data.reduce((s, v) => s + v, 0);
    if (charts[id]) {
      charts[id].data.labels = labels;
      charts[id].data.datasets[0].data = data;
      charts[id].data.datasets[0].backgroundColor = colors;
      charts[id].update();
    } else {
      charts[id] = new Chart(ctx, {
        type: "doughnut",
        data: {
          labels,
          datasets: [
            {
              data,
              backgroundColor: colors,
              borderColor: cssVar("--surface-1"),
              borderWidth: 2,
              hoverOffset: 6,
              borderRadius: 4,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: "68%",
          animation: { duration: 800, easing: "easeOutQuart" },
          plugins: {
            legend: { display: false },
            tooltip: Object.assign(baseTooltip(), {
              callbacks: {
                label: (c) => {
                  const v = c.parsed;
                  const pct = total ? ((v / total) * 100).toFixed(1) : 0;
                  return `${c.label}: ${v} (${pct}%)`;
                },
              },
            }),
          },
        },
      });
    }
    renderCustomLegend(legendId, labels, colors, data);
  }

  function renderCustomLegend(legendId, labels, colors, data) {
    const el = document.getElementById(legendId);
    if (!el) return;
    el.innerHTML = "";
    labels.forEach((l, i) => {
      const item = document.createElement("span");
      item.className = "chart-legend-item";
      item.innerHTML = `<span class="dot" style="background:${colors[i]}"></span>${l} <b>${data[i]}</b>`;
      el.appendChild(item);
    });
  }

  function barChart(id, labels, data, colors, horizontal, opts) {
    const ctx = document.getElementById(id).getContext("2d");
    const axisColor = cssVar("--text-muted");
    const gridColor = cssVar("--gridline");
    if (charts[id]) {
      charts[id].data.labels = labels;
      charts[id].data.datasets[0].data = data;
      charts[id].data.datasets[0].backgroundColor = colors;
      charts[id].update();
      return;
    }
    charts[id] = new Chart(ctx, {
      type: "bar",
      data: {
        labels,
        datasets: [
          {
            data,
            backgroundColor: colors,
            borderRadius: 5,
            borderSkipped: false,
            maxBarThickness: 26,
          },
        ],
      },
      options: {
        indexAxis: horizontal ? "y" : "x",
        responsive: true,
        maintainAspectRatio: false,
        animation: {
          duration: 800,
          easing: "easeOutQuart",
          delay: (c) => (c.type === "data" ? c.dataIndex * 70 : 0),
        },
        plugins: {
          legend: { display: false },
          tooltip: baseTooltip(),
        },
        scales: {
          x: {
            grid: { color: horizontal ? gridColor : "transparent", drawTicks: false },
            ticks: { color: axisColor, precision: 0 },
            border: { color: cssVar("--baseline") },
          },
          y: {
            grid: { color: horizontal ? "transparent" : gridColor, drawTicks: false },
            ticks: { color: axisColor },
            border: { color: cssVar("--baseline") },
          },
        },
        ...opts,
      },
    });
  }

  function stackedBarChart(id, labels, datasets) {
    const ctx = document.getElementById(id).getContext("2d");
    const axisColor = cssVar("--text-muted");
    const gridColor = cssVar("--gridline");
    if (charts[id]) {
      charts[id].data.labels = labels;
      charts[id].data.datasets = datasets;
      charts[id].update();
      return;
    }
    charts[id] = new Chart(ctx, {
      type: "bar",
      data: { labels, datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 800, easing: "easeOutQuart" },
        plugins: {
          legend: {
            display: true,
            position: "bottom",
            labels: { color: cssVar("--text-secondary"), boxWidth: 10, boxHeight: 10, padding: 12, usePointStyle: true, pointStyle: "rectRounded" },
          },
          tooltip: baseTooltip(),
        },
        scales: {
          x: { stacked: true, grid: { display: false }, ticks: { color: axisColor }, border: { color: cssVar("--baseline") } },
          y: { stacked: true, grid: { color: gridColor }, ticks: { color: axisColor, precision: 0 }, border: { color: cssVar("--baseline") } },
        },
      },
    });
  }

  let trendMode = "count";

  function renderTrendChart(list) {
    const byMonth = {};
    list.forEach((a) => {
      const d = a.startDate;
      if (!d) return;
      const key = d.slice(0, 7); // YYYY-MM
      byMonth[key] = (byMonth[key] || 0) + 1;
    });
    const keys = Object.keys(byMonth).sort();
    const labels = keys.map((k) => {
      const [y, m] = k.split("-");
      return `${MONTH_LABELS_ID[parseInt(m, 10) - 1]} ${y.slice(2)}`;
    });
    let data = keys.map((k) => byMonth[k]);
    if (trendMode === "cumulative") {
      let acc = 0;
      data = data.map((v) => (acc += v));
    }

    const ctx = document.getElementById("chartTrend").getContext("2d");
    const seq = seqSteps();
    const lineColor = seq[6];
    const gridColor = cssVar("--gridline");
    const axisColor = cssVar("--text-muted");

    const gradient = ctx.createLinearGradient(0, 0, 0, 260);
    gradient.addColorStop(0, hexToRgba(lineColor, 0.35));
    gradient.addColorStop(1, hexToRgba(lineColor, 0.02));

    if (charts.chartTrend) {
      charts.chartTrend.data.labels = labels;
      charts.chartTrend.data.datasets[0].data = data;
      charts.chartTrend.data.datasets[0].borderColor = lineColor;
      charts.chartTrend.data.datasets[0].backgroundColor = gradient;
      charts.chartTrend.data.datasets[0].pointBackgroundColor = lineColor;
      charts.chartTrend.data.datasets[0].label = trendMode === "cumulative" ? "Kumulatif" : "Jumlah";
      charts.chartTrend.update();
      return;
    }

    charts.chartTrend = new Chart(ctx, {
      type: "line",
      data: {
        labels,
        datasets: [
          {
            label: trendMode === "cumulative" ? "Kumulatif" : "Jumlah",
            data,
            borderColor: lineColor,
            backgroundColor: gradient,
            fill: true,
            tension: 0.35,
            pointRadius: 3.5,
            pointHoverRadius: 6,
            pointBackgroundColor: lineColor,
            pointBorderColor: cssVar("--surface-1"),
            pointBorderWidth: 2,
            borderWidth: 2.5,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 900, easing: "easeOutQuart" },
        interaction: { mode: "index", intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: Object.assign(baseTooltip(), {
            callbacks: { title: (items) => items[0].label, label: (c) => `${c.dataset.label}: ${c.parsed.y} prestasi` },
          }),
        },
        scales: {
          x: { grid: { display: false }, ticks: { color: axisColor }, border: { color: cssVar("--baseline") } },
          y: { beginAtZero: true, grid: { color: gridColor }, ticks: { color: axisColor, precision: 0 }, border: { display: false } },
        },
      },
    });
  }

  function hexToRgba(hex, alpha) {
    const h = hex.replace("#", "");
    const bigint = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
    const r = (bigint >> 16) & 255,
      g = (bigint >> 8) & 255,
      b = bigint & 255;
    return `rgba(${r},${g},${b},${alpha})`;
  }

  /* ---------------- Chart orchestration ---------------- */
  function renderAllCharts(list) {
    // Status (ordinal sequential ramp: Peserta -> Juara 1)
    const statusCounts = countBy(list, "status", STATUS_ORDER);
    donutChart(
      "chartStatus",
      "legendStatus",
      STATUS_ORDER,
      STATUS_ORDER.map((k) => statusCounts[k]),
      ordinalRamp(4)
    );

    // Scope (ordinal: regional -> national -> international)
    const scopeCounts = countBy(list, "scope", SCOPE_ORDER);
    const scopeLabels = SCOPE_ORDER.map((s) => s.replace("External ", ""));
    donutChart(
      "chartScope",
      "legendScope",
      scopeLabels,
      SCOPE_ORDER.map((k) => scopeCounts[k]),
      ordinalRamp(3)
    );

    // Category (2 series, categorical identity)
    const catCounts = countBy(list, "category", CATEGORY_ORDER);
    donutChart(
      "chartCategory",
      "legendCategory",
      CATEGORY_ORDER,
      CATEGORY_ORDER.map((k) => catCounts[k]),
      [seriesSteps()[0], seriesSteps()[7]]
    );

    // Participant (2 series)
    const partCounts = countBy(list, "participant", PARTICIPANT_ORDER);
    donutChart(
      "chartParticipant",
      "legendParticipant",
      ["Individu", "Tim"],
      PARTICIPANT_ORDER.map((k) => partCounts[k]),
      [seriesSteps()[1], seriesSteps()[4]]
    );

    // Bentuk (2 series)
    const bentukCounts = countBy(list, "bentuk", BENTUK_ORDER);
    donutChart(
      "chartBentuk",
      "legendBentuk",
      BENTUK_ORDER,
      BENTUK_ORDER.map((k) => bentukCounts[k]),
      [seriesSteps()[2], seriesSteps()[5]]
    );

    // Trend
    renderTrendChart(list);

    // Cabang (horizontal bar, fixed categorical colors, sorted by count desc)
    const cabangKeys = Object.keys(CABANG_COLORS);
    const cabangCounts = countBy(list, "cabang", cabangKeys);
    const cabangSorted = cabangKeys.slice().sort((a, b) => cabangCounts[b] - cabangCounts[a]);
    barChart(
      "chartCabang",
      cabangSorted,
      cabangSorted.map((k) => cabangCounts[k]),
      cabangSorted.map((k) => CABANG_COLORS[k]),
      true
    );

    // Simkatmawa (horizontal bar)
    const simKeys = Object.keys(SIMKATMAWA_COLORS);
    const simCounts = countBy(list, "simkatmawa", simKeys);
    const simSorted = simKeys.slice().sort((a, b) => simCounts[b] - simCounts[a]);
    barChart(
      "chartSimkatmawa",
      simSorted,
      simSorted.map((k) => simCounts[k]),
      simSorted.map((k) => SIMKATMAWA_COLORS[k]),
      true
    );

    // Status per Scope (stacked bar)
    const ramp = ordinalRamp(4);
    const statusScopeDatasets = STATUS_ORDER.map((status, i) => ({
      label: status,
      data: SCOPE_ORDER.map((scope) => list.filter((a) => a.scope === scope && a.status === status).length),
      backgroundColor: ramp[i],
      borderRadius: 4,
      borderSkipped: false,
      maxBarThickness: 40,
    }));
    stackedBarChart("chartStatusScope", scopeLabels, statusScopeDatasets);

    // Represent (bar, fixed categorical colors)
    const repCounts = countBy(list, "represent", REPRESENT_ORDER);
    barChart(
      "chartRepresent",
      REPRESENT_ORDER,
      REPRESENT_ORDER.map((k) => repCounts[k]),
      REPRESENT_ORDER.map((k) => REPRESENT_COLORS[k]),
      true
    );

    // Top supervisors (leaderboard, single-hue sequential magnitude)
    const supCounts = {};
    list.forEach((a) => {
      [a.supervisor1, a.supervisor2].forEach((s) => {
        supCounts[s] = (supCounts[s] || 0) + 1;
      });
    });
    // supervisor1 === supervisor2 in this dataset; dedupe by using a Set per achievement
    const supCountsDedup = {};
    list.forEach((a) => {
      const sups = new Set([a.supervisor1, a.supervisor2]);
      sups.forEach((s) => (supCountsDedup[s] = (supCountsDedup[s] || 0) + 1));
    });
    const topSup = Object.entries(supCountsDedup)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8);
    const seq = seqSteps();
    barChart(
      "chartSupervisor",
      topSup.map(([name]) => shortenName(name)),
      topSup.map(([, v]) => v),
      topSup.map(() => seq[6]),
      true
    );
  }

  function shortenName(name) {
    return name.length > 26 ? name.slice(0, 24) + "…" : name;
  }

  /* ---------------- Data table ---------------- */
  const tableState = { sortKey: "startDate", sortDir: "desc", page: 1, pageSize: 8 };

  function renderTable(list) {
    const sorted = list.slice().sort((a, b) => {
      let av = a[tableState.sortKey];
      let bv = b[tableState.sortKey];
      if (tableState.sortKey === "members") {
        av = a.members.map((m) => m.nama).join(", ");
        bv = b.members.map((m) => m.nama).join(", ");
      }
      if (typeof av === "number" && typeof bv === "number") return tableState.sortDir === "asc" ? av - bv : bv - av;
      av = String(av).toLowerCase();
      bv = String(bv).toLowerCase();
      if (av < bv) return tableState.sortDir === "asc" ? -1 : 1;
      if (av > bv) return tableState.sortDir === "asc" ? 1 : -1;
      return 0;
    });

    const totalPages = Math.max(1, Math.ceil(sorted.length / tableState.pageSize));
    tableState.page = Math.min(tableState.page, totalPages);
    const start = (tableState.page - 1) * tableState.pageSize;
    const pageItems = sorted.slice(start, start + tableState.pageSize);

    const tbody = document.getElementById("tableBody");
    tbody.innerHTML = "";
    pageItems.forEach((a, i) => {
      const tr = document.createElement("tr");
      tr.style.animation = `rise .35s ease both`;
      tr.style.animationDelay = `${i * 30}ms`;
      const membersHtml = a.members
        .map((m) => `<span>${escapeHtml(m.nama)}</span><small>${escapeHtml(m.nim)}</small>`)
        .join("");
      tr.innerHTML = `
        <td>${escapeHtml(a.proposalNo)}</td>
        <td>${escapeHtml(a.competitionName)}<br/><small style="color:var(--text-muted)">${escapeHtml(a.organizer)}</small></td>
        <td><div class="member-list">${membersHtml}</div></td>
        <td>${escapeHtml(a.scope.replace("External ", ""))}</td>
        <td>${escapeHtml(a.cabang)}</td>
        <td>${formatDate(a.startDate)}</td>
        <td><span class="badge ${STATUS_BADGE_CLASS[a.status] || ""}">${escapeHtml(a.status)}</span></td>
        <td>${a.creditPoint}</td>
        <td>${a.link ? `<a class="link-icon" href="${escapeAttr(a.link)}" target="_blank" rel="noopener noreferrer" title="Lihat sumber">↗</a>` : ""}</td>
      `;
      tbody.appendChild(tr);
    });

    document.getElementById("tableCount").textContent = `${sorted.length} prestasi ditemukan`;
    renderPagination(totalPages);

    document.querySelectorAll("#dataTable thead th[data-sort]").forEach((th) => {
      th.classList.toggle("is-sorted", th.dataset.sort === tableState.sortKey);
      th.classList.toggle("asc", th.dataset.sort === tableState.sortKey && tableState.sortDir === "asc");
    });
  }

  function renderPagination(totalPages) {
    const el = document.getElementById("tablePagination");
    el.innerHTML = "";
    const mkBtn = (label, page, disabled, active) => {
      const b = document.createElement("button");
      b.className = "page-btn" + (active ? " is-active" : "");
      b.textContent = label;
      b.disabled = disabled;
      b.addEventListener("click", () => {
        tableState.page = page;
        renderTable(getFiltered());
      });
      return b;
    };
    el.appendChild(mkBtn("‹", tableState.page - 1, tableState.page <= 1, false));
    const windowSize = 5;
    let startP = Math.max(1, tableState.page - Math.floor(windowSize / 2));
    let endP = Math.min(totalPages, startP + windowSize - 1);
    startP = Math.max(1, endP - windowSize + 1);
    for (let p = startP; p <= endP; p++) el.appendChild(mkBtn(String(p), p, false, p === tableState.page));
    el.appendChild(mkBtn("›", tableState.page + 1, tableState.page >= totalPages, false));
  }

  function formatDate(iso) {
    if (!iso) return "-";
    const [y, m, d] = iso.split("-");
    return `${d}/${m}/${y}`;
  }
  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  function escapeAttr(s) {
    return escapeHtml(s);
  }

  document.querySelectorAll("#dataTable thead th[data-sort]").forEach((th) => {
    th.addEventListener("click", () => {
      const key = th.dataset.sort;
      if (tableState.sortKey === key) tableState.sortDir = tableState.sortDir === "asc" ? "desc" : "asc";
      else {
        tableState.sortKey = key;
        tableState.sortDir = "asc";
      }
      renderTable(getFiltered());
    });
  });

  /* ---------------- Active filter chips summary ---------------- */
  function fieldLabel(key) {
    return (
      {
        scope: "Lingkup",
        status: "Status",
        category: "Kategori",
        participant: "Peserta",
        bentuk: "Bentuk",
        represent: "Mewakili",
        cabang: "Cabang",
        simkatmawa: "Simkatmawa",
        supervisor: "Dosen",
        search: "Cari",
        dateFrom: "Dari",
        dateTo: "Sampai",
      }[key] || key
    );
  }

  function renderActiveChips() {
    const el = document.getElementById("activeChips");
    el.innerHTML = "";
    let count = 0;
    CHIP_FIELDS.concat([{ key: "supervisor" }]).forEach(({ key }) => {
      filters[key].forEach((val) => {
        count++;
        el.appendChild(makeActiveChip(fieldLabel(key), val, () => removeFilterValue(key, val)));
      });
    });
    if (filters.search) {
      count++;
      el.appendChild(makeActiveChip(fieldLabel("search"), filters.search, () => {
        filters.search = "";
        document.getElementById("searchInput").value = "";
        onFiltersChanged();
      }));
    }
    if (filters.dateFrom) {
      count++;
      el.appendChild(makeActiveChip(fieldLabel("dateFrom"), formatDate(filters.dateFrom), () => {
        filters.dateFrom = "";
        document.getElementById("dateFrom").value = "";
        onFiltersChanged();
      }));
    }
    if (filters.dateTo) {
      count++;
      el.appendChild(makeActiveChip(fieldLabel("dateTo"), formatDate(filters.dateTo), () => {
        filters.dateTo = "";
        document.getElementById("dateTo").value = "";
        onFiltersChanged();
      }));
    }

    const countBadge = document.getElementById("activeFilterCount");
    countBadge.hidden = count === 0;
    countBadge.textContent = String(count);
    document.getElementById("filterSummary").textContent = count
      ? `${count} filter aktif`
      : "Tidak ada filter aktif — menampilkan seluruh data";
  }

  function makeActiveChip(label, value, onRemove) {
    const chip = document.createElement("span");
    chip.className = "active-chip";
    chip.innerHTML = `<span><b>${escapeHtml(label)}:</b> ${escapeHtml(value)}</span>`;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.setAttribute("aria-label", "Hapus filter");
    btn.textContent = "×";
    btn.addEventListener("click", onRemove);
    chip.appendChild(btn);
    return chip;
  }

  function removeFilterValue(key, val) {
    filters[key].delete(val);
    document.querySelectorAll(`.chip[data-field="${key}"][data-value="${cssEscape(val)}"]`).forEach((c) => c.classList.remove("is-active"));
    if (key === "supervisor") {
      Array.from(document.getElementById("filterSupervisor").options).forEach((o) => {
        if (o.value === val) o.selected = false;
      });
    }
    onFiltersChanged();
  }
  function cssEscape(v) {
    return String(v).replace(/["\\]/g, "\\$&");
  }

  /* ---------------- Master refresh ---------------- */
  function onFiltersChanged() {
    const list = getFiltered();
    document.getElementById("emptyState").hidden = list.length !== 0;
    renderKPIs(list);
    renderAllCharts(list);
    tableState.page = 1;
    renderTable(list);
    renderActiveChips();
  }

  /* ---------------- Wiring: search / date / reset / collapse ---------------- */
  let searchDebounce;
  document.getElementById("searchInput").addEventListener("input", (e) => {
    clearTimeout(searchDebounce);
    searchDebounce = setTimeout(() => {
      filters.search = e.target.value.trim();
      onFiltersChanged();
    }, 200);
  });
  document.getElementById("dateFrom").addEventListener("change", (e) => {
    filters.dateFrom = e.target.value;
    onFiltersChanged();
  });
  document.getElementById("dateTo").addEventListener("change", (e) => {
    filters.dateTo = e.target.value;
    onFiltersChanged();
  });
  document.getElementById("resetFiltersBtn").addEventListener("click", () => {
    filters.search = "";
    filters.dateFrom = "";
    filters.dateTo = "";
    CHIP_FIELDS.forEach(({ key }) => filters[key].clear());
    filters.supervisor.clear();
    document.getElementById("searchInput").value = "";
    document.getElementById("dateFrom").value = "";
    document.getElementById("dateTo").value = "";
    document.querySelectorAll(".chip.is-active").forEach((c) => c.classList.remove("is-active"));
    Array.from(document.getElementById("filterSupervisor").options).forEach((o) => (o.selected = false));
    onFiltersChanged();
    showToast("Filter direset");
  });
  document.getElementById("filterToggleBtn").addEventListener("click", () => {
    const bar = document.getElementById("filterBar");
    const collapsed = bar.classList.toggle("is-collapsed");
    document.getElementById("filterToggleBtn").setAttribute("aria-expanded", String(!collapsed));
  });

  document.getElementById("trendModeToggle").addEventListener("click", (e) => {
    const btn = e.target.closest(".segmented-btn");
    if (!btn) return;
    document.querySelectorAll("#trendModeToggle .segmented-btn").forEach((b) => b.classList.remove("is-active"));
    btn.classList.add("is-active");
    trendMode = btn.dataset.mode;
    renderTrendChart(getFiltered());
  });

  /* ---------------- CSV export ---------------- */
  document.getElementById("exportCsvBtn").addEventListener("click", () => {
    const list = getFiltered();
    const headers = [
      "Proposal No",
      "Nama Kompetisi",
      "Penyelenggara",
      "Mahasiswa",
      "Lingkup",
      "Kategori",
      "Cabang",
      "Simkatmawa",
      "Tanggal Mulai",
      "Tanggal Selesai",
      "Status",
      "Credit Point",
      "Dosen Pembimbing",
    ];
    const rows = list.map((a) => [
      a.proposalNo,
      a.competitionName,
      a.organizer,
      a.members.map((m) => `${m.nama} (${m.nim})`).join("; "),
      a.scope,
      a.category,
      a.cabang,
      a.simkatmawa,
      a.startDate,
      a.endDate,
      a.status,
      a.creditPoint,
      a.supervisor1,
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))
      .join("\r\n");
    const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `rekap-prestasi-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`${list.length} baris diekspor ke CSV`);
  });

  function showToast(msg) {
    const t = document.getElementById("toast");
    t.textContent = msg;
    t.classList.add("is-visible");
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => t.classList.remove("is-visible"), 2200);
  }

  /* ---------------- Theme toggle ---------------- */
  function applyTheme(theme) {
    document.body.setAttribute("data-theme", theme);
    localStorage.setItem("dashboard-theme", theme);
    refreshColorMaps();
    Object.keys(charts).forEach((id) => {
      charts[id].destroy();
      delete charts[id];
    });
    onFiltersChanged();
  }
  document.getElementById("themeToggle").addEventListener("click", () => {
    const current = document.body.getAttribute("data-theme");
    applyTheme(current === "dark" ? "light" : "dark");
  });

  /* ---------------- Init ---------------- */
  function init() {
    const savedTheme = localStorage.getItem("dashboard-theme");
    const prefersLight = window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches;
    document.body.setAttribute("data-theme", savedTheme || (prefersLight ? "light" : "dark"));

    document.getElementById("lastUpdated").textContent =
      "Diperbarui " + new Date().toLocaleDateString("id-ID", { day: "2-digit", month: "long", year: "numeric" });

    buildFilterChips();
    onFiltersChanged();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
