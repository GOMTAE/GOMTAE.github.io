(function () {
  const logoDir = "../images/MissionBench/model_logos/";
  const families = {
    Human: { color: "#52514e" },
    Gemini: { color: "#2a78d6", logo: "gemini.png" },
    Claude: { color: "#eb6834", logo: "claude.png" },
    GPT: { color: "#1baf7a", logo: "gpt.png" },
    Nova: { color: "#eda100", logo: "aws.png" },
    Qwen: { color: "#e87ba4", logo: "qwen.png" },
    InternVL: { color: "#6250d6", logo: "internvl.png" },
    Random: { color: "#8a8983" },
  };
  const metrics = {
    success_rate: { short: "SR", label: "Success Rate (%)", lowerIsBetter: false },
    mission_progress: { short: "MP", label: "Mission Progress", lowerIsBetter: false },
    oracle_sr: { short: "OSR", label: "Oracle Success Rate (%)", lowerIsBetter: false },
    cr: { short: "CR", label: "Collision Rate (%)", lowerIsBetter: true },
    eff: { short: "Eff", label: "Step Efficiency (%)", lowerIsBetter: false },
  };
  const ink = "#4a4a4a";
  const format = (value) => (value === null ? "-" : value.toFixed(1));

  function buildChart(canvas, rows, random) {
    let metric = "success_rate";
    const groups = [];
    rows.forEach((row, index) => {
      const last = groups[groups.length - 1];
      if (last && last.family === row.family) last.end = index;
      else groups.push({ family: row.family, start: index, end: index });
    });
    for (const group of groups) {
      const logo = families[group.family].logo;
      if (!logo) continue;
      group.image = new Image();
      group.image.onload = () => chart.draw();
      group.image.src = logoDir + logo;
    }

    const overlay = {
      id: "familyOverlay",
      afterDatasetsDraw(chart) {
        const { ctx, chartArea, scales } = chart;
        const bars = chart.getDatasetMeta(0).data;
        const edge = (index, side) => bars[index].x + (side * bars[index].width) / 2;
        ctx.save();

        ctx.strokeStyle = "rgba(127, 127, 127, 0.3)";
        ctx.lineWidth = 1;
        for (const group of groups.slice(1)) {
          const x = Math.round((edge(group.start, -1) + edge(group.start - 1, 1)) / 2) + 0.5;
          ctx.beginPath();
          ctx.moveTo(x, chartArea.top);
          ctx.lineTo(x, chartArea.bottom);
          ctx.stroke();
        }

        const baseline = random[metric];
        if (baseline > 0) {
          const y = Math.round(scales.y.getPixelForValue(baseline)) + 0.5;
          ctx.strokeStyle = families.Random.color;
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          ctx.moveTo(chartArea.left, y);
          ctx.lineTo(chartArea.right, y);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.font = "11px sans-serif";
          ctx.fillStyle = ink;
          ctx.textAlign = "right";
          ctx.textBaseline = "bottom";
          ctx.fillText(`Random ${format(baseline)}`, chartArea.right - 4, y - 2);
        }

        for (const group of groups) {
          const left = edge(group.start, -1);
          const right = edge(group.end, 1);
          let width;
          let height = 22;
          if (group.image) {
            if (!group.image.naturalWidth) continue;
            const scale = Math.min(
              Math.max(right - left - 6, 56) / group.image.naturalWidth,
              height / group.image.naturalHeight,
              72 / group.image.naturalWidth,
            );
            width = group.image.naturalWidth * scale;
            height = group.image.naturalHeight * scale;
          } else {
            ctx.font = "bold 12px sans-serif";
            width = ctx.measureText("HUMAN").width;
            height = 12;
          }
          const x = Math.min(
            width < right - left ? left : (left + right) / 2 - width / 2,
            chartArea.right - width - 2,
          );
          const covered = bars.filter(
            (bar) => bar.x + bar.width / 2 > x && bar.x - bar.width / 2 < x + width,
          );
          const y = Math.min(...covered.map((bar) => bar.y)) - height - 8;
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(x - 3, y - 2, width + 6, height + 4);
          if (group.image) ctx.drawImage(group.image, x, y, width, height);
          else {
            ctx.fillStyle = ink;
            ctx.textAlign = "left";
            ctx.textBaseline = "top";
            ctx.fillText("HUMAN", x, y);
          }
        }
        ctx.restore();
      },
    };

    const chart = new Chart(canvas, {
      type: "bar",
      plugins: [overlay],
      data: {
        labels: rows.map((row) => row.short),
        datasets: [
          {
            data: rows.map((row) => row[metric]),
            backgroundColor: rows.map((row) =>
              row.open ? families[row.family].color + "33" : families[row.family].color,
            ),
            borderColor: rows.map((row) => families[row.family].color),
            borderWidth: rows.map((row) => (row.open ? 1.5 : 0)),
            borderRadius: { topLeft: 3, topRight: 3 },
            minBarLength: 2,
            categoryPercentage: 1,
            barPercentage: 0.86,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        layout: { padding: { top: 40 } },
        plugins: {
          legend: { display: false },
          tooltip: {
            displayColors: false,
            callbacks: {
              title: (items) => rows[items[0].dataIndex].model,
              label: (item) => {
                const row = rows[item.dataIndex];
                return [
                  `${metrics[metric].label}: ${format(row[metric])}`,
                  ...(row.open ? ["Open weights"] : []),
                ];
              },
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: ink, font: { size: 11 }, autoSkip: false, maxRotation: 50, minRotation: 50 },
          },
          y: {
            beginAtZero: true,
            suggestedMax: random[metric],
            title: { display: true, text: metrics[metric].label, color: ink, font: { size: 12 } },
            grid: { color: "rgba(127, 127, 127, 0.18)" },
            border: { display: false },
            ticks: { color: ink, font: { size: 11 } },
          },
        },
      },
    });

    return (next) => {
      metric = next;
      chart.data.datasets[0].data = rows.map((row) => row[metric]);
      chart.options.scales.y.title.text = metrics[metric].label;
      chart.options.scales.y.suggestedMax = random[metric];
      chart.update();
    };
  }

  function buildTable(table, rows) {
    const models = rows.filter((row) => row.family !== "Human" && row.family !== "Random");
    const best = {};
    for (const [key, metric] of Object.entries(metrics)) {
      const values = models.map((row) => row[key]);
      best[key] = metric.lowerIsBetter ? Math.min(...values) : Math.max(...values);
    }
    const head = table.createTHead().insertRow();
    const body = table.createTBody();
    const sort = { key: null, descending: true };

    function render() {
      const ordered = [...rows];
      if (sort.key)
        ordered.sort((a, b) => {
          if (a[sort.key] === null) return 1;
          if (b[sort.key] === null) return -1;
          return sort.descending ? b[sort.key] - a[sort.key] : a[sort.key] - b[sort.key];
        });
      body.replaceChildren(
        ...ordered.map((row) => {
          const tr = document.createElement("tr");
          const name = tr.insertCell();
          const dot = document.createElement("span");
          dot.className = "family-dot";
          dot.style.background = families[row.family].color;
          name.append(dot, row.model);
          if (row.open) {
            const tag = document.createElement("span");
            tag.className = "tag is-light open-tag";
            tag.textContent = "open";
            name.append(tag);
          }
          for (const key of Object.keys(metrics)) {
            const cell = tr.insertCell();
            cell.textContent = format(row[key]);
            if (models.includes(row) && row[key] === best[key]) cell.className = "is-best";
          }
          return tr;
        }),
      );
      for (const th of head.cells)
        th.setAttribute(
          "aria-sort",
          th.dataset.key !== sort.key ? "none" : sort.descending ? "descending" : "ascending",
        );
    }

    const columns = [["", "Model"], ...Object.entries(metrics).map(([key, metric]) => [key, metric.short])];
    for (const [key, label] of columns) {
      const th = document.createElement("th");
      th.dataset.key = key;
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = key ? `${label} ${metrics[key].lowerIsBetter ? "↓" : "↑"}` : label;
      button.title = key ? `Sort by ${metrics[key].label}` : "Restore the paper's order";
      button.addEventListener("click", () => {
        if (!key) sort.key = null;
        else if (sort.key === key) sort.descending = !sort.descending;
        else Object.assign(sort, { key, descending: !metrics[key].lowerIsBetter });
        render();
      });
      th.append(button);
      head.append(th);
    }
    render();
  }

  async function init() {
    const rows = await (await fetch("missionbench/leaderboard_sr5.json")).json();
    const random = rows.find((row) => row.family === "Random");
    const setMetric = buildChart(
      document.getElementById("grouped_by_family"),
      rows.filter((row) => row !== random),
      random,
    );
    buildTable(document.getElementById("leaderboard-table"), rows);
    const buttons = document.querySelectorAll("[data-metric]");
    for (const button of buttons)
      button.addEventListener("click", () => {
        for (const other of buttons) {
          other.classList.toggle("is-dark", other === button);
          other.setAttribute("aria-pressed", String(other === button));
        }
        setMetric(button.dataset.metric);
      });
  }

  init();
})();
