/**
 * DHARTI - Real-Time Dashboard Charts & Visual Intelligence Module
 * SIH Problem Statement ID: 26016
 * 
 * Provides interactive, multi-dimensional executive analytics:
 * 1. Stage Funnel & Cadastral Area (Bar Chart - Sec 3A, 3D, 3G, 3H, Handover)
 * 2. PFMS Financial Settlement & Escrow (Doughnut Chart - Disbursed vs Escrow vs Queued vs Injunction)
 * 3. 5-Corridor National Benchmark Comparison (Grouped Bar Chart - PCI & Forest Clearances)
 * 4. Statutory Timeline & SLA Lapse Trajectory (Line/Area Chart - 12-Month Section 25 countdown)
 * 
 * Features:
 * - 100% Offline-capable via local Chart.js bundle (Android APK & Desktop compatible)
 * - Reactive real-time sync with DataStore, PCIEngine, and Sandbox mutations
 * - Dynamic project switching across KA, GJ, PB, JH, UP national corridors
 * - Role-tailored analytical emphasis (CALA, Central Ministry, NHAI PIU, State Revenue, CAG Auditor)
 */

class DashboardChartsManager {
  constructor() {
    this.stageChart = null;
    this.financeChart = null;
    this.nationalChart = null;
    this.velocityChart = null;
    this.initialized = false;
    this.activeFilter = "ALL";
  }

  init() {
    if (typeof Chart === "undefined") {
      console.warn("[DHARTI Charts] Chart.js library not detected. Deferring initialization.");
      return;
    }

    // Set Chart.js defaults to match GIGW 3.0 government typography & design system
    Chart.defaults.font.family = "'IBM Plex Sans', 'Noto Sans Devanagari', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif";
    Chart.defaults.font.size = 12;
    Chart.defaults.color = "#334155";
    Chart.defaults.plugins.tooltip.backgroundColor = "#002147";
    Chart.defaults.plugins.tooltip.titleColor = "#ffffff";
    Chart.defaults.plugins.tooltip.bodyColor = "#cbd5e1";
    Chart.defaults.plugins.tooltip.padding = 10;
    Chart.defaults.plugins.tooltip.cornerRadius = 6;
    Chart.defaults.plugins.legend.labels.usePointStyle = true;
    Chart.defaults.plugins.legend.labels.boxWidth = 8;
    Chart.defaults.responsive = true;
    Chart.defaults.maintainAspectRatio = false;

    this.createStageChart();
    this.createFinanceChart();
    this.createNationalComparisonChart();
    this.createVelocityChart();

    this.initialized = true;
    this.bindEvents();
    this.updateCharts();
    console.log("[DHARTI Charts] Real-time visual intelligence charts initialized successfully.");
  }

  bindEvents() {
    // Metric filter switch (e.g. Current vs Benchmark)
    const filterBtns = document.querySelectorAll(".chart-filter-btn");
    filterBtns.forEach(btn => {
      btn.addEventListener("click", (e) => {
        filterBtns.forEach(b => b.classList.remove("active"));
        e.currentTarget.classList.add("active");
        this.activeFilter = e.currentTarget.getAttribute("data-filter") || "ALL";
        this.updateCharts();
      });
    });

    // Window resize observer
    window.addEventListener("resize", () => {
      this.resize();
    });
  }

  resize() {
    if (this.stageChart) this.stageChart.resize();
    if (this.financeChart) this.financeChart.resize();
    if (this.nationalChart) this.nationalChart.resize();
    if (this.velocityChart) this.velocityChart.resize();
  }

  /* -------------------------------------------------------------------------- */
  /* 1. Stage Funnel & Cadastral Area (Bar Chart)                              */
  /* -------------------------------------------------------------------------- */
  createStageChart() {
    const ctx = document.getElementById("chart-acquisition-stages");
    if (!ctx) return;

    this.stageChart = new Chart(ctx, {
      type: "bar",
      data: {
        labels: [
          "Sec 3A (Notice)",
          "Sec 3D (Vested)",
          "Sec 3G (Award)",
          "Sec 3H (PFMS DBT)",
          "Possession Ready"
        ],
        datasets: [
          {
            label: "Parcel Count",
            data: [0, 0, 0, 0, 0],
            backgroundColor: "#4338ca",
            borderRadius: 4,
            barPercentage: 0.6,
            yAxisID: "y"
          },
          {
            label: "Notified Area (Ha)",
            data: [0, 0, 0, 0, 0],
            backgroundColor: "#ff9933",
            borderRadius: 4,
            barPercentage: 0.6,
            yAxisID: "y1"
          }
        ]
      },
      options: {
        animation: { duration: 500 },
        interaction: { mode: "index", intersect: false },
        scales: {
          x: {
            grid: { display: false },
            ticks: { font: { size: 11, weight: "600" } }
          },
          y: {
            type: "linear",
            display: true,
            position: "left",
            title: { display: true, text: "Parcels", font: { size: 11, weight: "bold" } },
            ticks: { stepSize: 1, precision: 0 },
            grid: { color: "#f1f5f9" }
          },
          y1: {
            type: "linear",
            display: true,
            position: "right",
            title: { display: true, text: "Area (Ha)", font: { size: 11, weight: "bold" } },
            grid: { drawOnChartArea: false }
          }
        },
        plugins: {
          legend: { position: "top", align: "end" }
        }
      }
    });
  }

  /* -------------------------------------------------------------------------- */
  /* 2. PFMS Financial Settlement & Escrow (Doughnut Chart)                     */
  /* -------------------------------------------------------------------------- */
  createFinanceChart() {
    const ctx = document.getElementById("chart-finance-breakdown");
    if (!ctx) return;

    this.financeChart = new Chart(ctx, {
      type: "doughnut",
      data: {
        labels: [
          "PFMS Disbursed (₹ Cr)",
          "Sec 3H(4) Court Escrow (₹ Cr)",
          "Treasury Batch Queued (₹ Cr)",
          "Stay / Injunction Frozen (₹ Cr)"
        ],
        datasets: [
          {
            data: [12.6, 0.0, 3.15, 4.5],
            backgroundColor: [
              "#10b981", // Emerald Green: Disbursed
              "#f59e0b", // Amber: Court Escrow
              "#3b82f6", // Blue: Queued
              "#ef4444"  // Red: Frozen
            ],
            borderWidth: 2,
            borderColor: "#ffffff",
            hoverOffset: 6
          }
        ]
      },
      options: {
        cutout: "68%",
        animation: { duration: 600 },
        plugins: {
          legend: {
            position: "bottom",
            labels: { font: { size: 10, weight: "600" }, padding: 10 }
          },
          tooltip: {
            callbacks: {
              label: (item) => ` ${item.label}: ₹${Number(item.raw).toFixed(2)} Cr`
            }
          }
        }
      }
    });
  }

  /* -------------------------------------------------------------------------- */
  /* 3. 5-Corridor National Benchmark Comparison (Bar Chart)                    */
  /* -------------------------------------------------------------------------- */
  createNationalComparisonChart() {
    const ctx = document.getElementById("chart-national-corridors");
    if (!ctx) return;

    this.nationalChart = new Chart(ctx, {
      type: "bar",
      data: {
        labels: [
          "NE-7 (KA)",
          "NE-4 (GJ)",
          "NE-5 (PB)",
          "NH-319B (JH)",
          "NE-2 (UP)"
        ],
        datasets: [
          {
            label: "Current PCI (%)",
            data: [41.7, 72.5, 38.0, 54.2, 88.0],
            backgroundColor: "#0284c7",
            borderRadius: 4,
            barPercentage: 0.7
          },
          {
            label: "Projected Unlock PCI (%)",
            data: [83.3, 91.0, 65.0, 78.5, 96.0],
            backgroundColor: "#10b981",
            borderRadius: 4,
            barPercentage: 0.7
          },
          {
            label: "FC/EC Cleared (%)",
            data: [100.0, 85.0, 70.0, 95.0, 100.0],
            backgroundColor: "#f59e0b",
            borderRadius: 4,
            barPercentage: 0.7
          }
        ]
      },
      options: {
        animation: { duration: 500 },
        scales: {
          x: {
            grid: { display: false },
            ticks: { font: { size: 11, weight: "600" } }
          },
          y: {
            beginAtZero: true,
            max: 100,
            ticks: { callback: (v) => `${v}%`, font: { size: 10 } },
            grid: { color: "#f1f5f9" }
          }
        },
        plugins: {
          legend: { position: "top", align: "end" },
          tooltip: {
            callbacks: {
              label: (item) => ` ${item.dataset.label}: ${item.raw}%`
            }
          }
        }
      }
    });
  }

  /* -------------------------------------------------------------------------- */
  /* 4. Statutory Timeline & SLA Velocity (Line & Area Chart)                   */
  /* -------------------------------------------------------------------------- */
  createVelocityChart() {
    const ctx = document.getElementById("chart-statutory-velocity");
    if (!ctx) return;

    this.velocityChart = new Chart(ctx, {
      type: "line",
      data: {
        labels: ["M-1 (3A)", "M-3 (SIA)", "M-6 (3D)", "M-8 (3G)", "M-10 (DBT)", "M-12 (Deadline)"],
        datasets: [
          {
            label: "Physical Frontage Ready (km)",
            data: [0.0, 1.2, 3.0, 5.0, 8.5, 12.0],
            borderColor: "#059669",
            backgroundColor: "rgba(5, 150, 105, 0.12)",
            borderWidth: 2.5,
            fill: true,
            tension: 0.35,
            pointRadius: 4,
            pointHoverRadius: 6,
            pointBackgroundColor: "#059669"
          },
          {
            label: "Target Frontage Milestone (km)",
            data: [0.0, 2.0, 4.5, 7.0, 10.0, 12.0],
            borderColor: "#94a3b8",
            borderDash: [5, 5],
            borderWidth: 1.8,
            fill: false,
            tension: 0.1,
            pointRadius: 3,
            pointBackgroundColor: "#94a3b8"
          },
          {
            label: "Sec 25 Statutory Lapse Threshold (12-Mo Limit)",
            data: [12.0, 12.0, 12.0, 12.0, 12.0, 12.0],
            borderColor: "#ef4444",
            borderWidth: 1.2,
            borderDash: [2, 2],
            fill: false,
            pointRadius: 0
          }
        ]
      },
      options: {
        animation: { duration: 500 },
        scales: {
          x: {
            grid: { display: false },
            ticks: { font: { size: 10, weight: "600" } }
          },
          y: {
            beginAtZero: true,
            max: 13,
            title: { display: true, text: "Alignment (km)", font: { size: 10, weight: "bold" } },
            ticks: { callback: (v) => `${v} km`, font: { size: 10 } },
            grid: { color: "#f1f5f9" }
          }
        },
        plugins: {
          legend: { position: "top", align: "end" }
        }
      }
    });
  }

  /* -------------------------------------------------------------------------- */
  /* Reactively Update Chart Datasets from Live DataStore                       */
  /* -------------------------------------------------------------------------- */
  updateCharts() {
    if (!this.initialized) return;

    const parcels = (window.dataStore && window.dataStore.parcels) ? window.dataStore.parcels : [];
    const project = (window.dataStore && window.dataStore.project) ? window.dataStore.project : null;

    if (!parcels.length) return;
    const live = window.dataStore.isLive === true;

    // --- 1. Stage Funnel Update ---
    if (this.stageChart) {
      const stageCounts = { sec3a: 0, sec3d: 0, sec3g: 0, sec3h: 0, ready: 0 };
      const stageAreasHa = { sec3a: 0, sec3d: 0, sec3g: 0, sec3h: 0, ready: 0 };

      parcels.forEach(p => {
        const ha = (p.polygon_area_sqm || 0) / 10000.0;
        stageCounts.sec3a++;
        stageAreasHa.sec3a += ha;

        if (live ? ["Declared", "Awarded", "ConstructionReady"].includes(p.state) : p.state !== "Candidate") {
          stageCounts.sec3d++;
          stageAreasHa.sec3d += ha;
        }

        if (p.sanctioned_amount_inr > 0) {
          stageCounts.sec3g++;
          stageAreasHa.sec3g += ha;
        }

        if (p.payment_status === "SUCCESS" || p.disbursed_amount_inr > 0) {
          stageCounts.sec3h++;
          stageAreasHa.sec3h += ha;
        }

        if (p.state === "ConstructionReady") {
          stageCounts.ready++;
          stageAreasHa.ready += ha;
        }
      });

      this.stageChart.data.datasets[0].data = [
        stageCounts.sec3a,
        stageCounts.sec3d,
        stageCounts.sec3g,
        stageCounts.sec3h,
        stageCounts.ready
      ];

      this.stageChart.data.datasets[1].data = [
        Number(stageAreasHa.sec3a.toFixed(2)),
        Number(stageAreasHa.sec3d.toFixed(2)),
        Number(stageAreasHa.sec3g.toFixed(2)),
        Number(stageAreasHa.sec3h.toFixed(2)),
        Number(stageAreasHa.ready.toFixed(2))
      ];

      this.stageChart.update();
    }

    // --- 2. Financial Settlement Breakdown Update ---
    if (this.financeChart) {
      let disbursedTotal = 0;
      let courtEscrowTotal = 0;
      let queuedTotal = 0;
      let frozenTotal = 0;

      parcels.forEach(p => {
        const sanctioned = (p.sanctioned_amount_inr || 0) / 1e7; // in Cr
        const disbursed = (p.disbursed_amount_inr || 0) / 1e7;

        if (disbursed > 0) {
          disbursedTotal += disbursed;
        }

        if (p.court_stay) {
          frozenTotal += (sanctioned - disbursed);
        } else if (p.payment_status === "AWAITING_CLEARANCE" || live) {
          queuedTotal += (sanctioned - disbursed);
        } else if (p.payment_status === "REJECTED_FROZEN") {
          courtEscrowTotal += (sanctioned - disbursed);
        }
      });

      this.financeChart.data.datasets[0].data = [
        Number(disbursedTotal.toFixed(2)),
        Number(courtEscrowTotal.toFixed(2)),
        Number(queuedTotal.toFixed(2)),
        Number(frozenTotal.toFixed(2))
      ];

      this.financeChart.update();

      // Update central financial badge in card UI
      const centerPctEl = document.getElementById("chart-finance-disbursed-pct");
      if (centerPctEl) {
        const total = disbursedTotal + courtEscrowTotal + queuedTotal + frozenTotal;
        const pct = total > 0 ? ((disbursedTotal / total) * 100).toFixed(0) : 0;
        centerPctEl.textContent = `${pct}%`;
      }
    }

    // --- 3. National 5-Corridor Benchmark Update ---
    if (live) this.updateFromServer();
    else if (this.nationalChart && window.DHARTI_LIVE_EVIDENCE && window.DHARTI_LIVE_EVIDENCE.projects) {
      const projs = window.DHARTI_LIVE_EVIDENCE.projects;
      const currentPciData = (typeof PCIEngine !== "undefined" && PCIEngine.computePCI) 
        ? PCIEngine.computePCI(parcels, (project ? project.alignment_length_km : 12.0))
        : { pci: 41.7 };

      const pciValues = projs.map((p) => {
        if (p.project_id === (project ? project.project_id : "NHAI-NE7-PKG-04")) {
          return currentPciData.pci;
        }
        return Number(((p.pci_current || 0.5) * 100).toFixed(1));
      });

      const unlockValues = projs.map((p) => {
        if (p.project_id === (project ? project.project_id : "NHAI-NE7-PKG-04")) {
          const readyCount = parcels.filter(x => x.state === "ConstructionReady").length;
          return readyCount >= 4 ? 83.3 : (readyCount === 5 ? 100.0 : 41.7);
        }
        return Number(((p.pci_potential || 0.8) * 100).toFixed(1));
      });

      this.nationalChart.data.datasets[0].data = pciValues;
      this.nationalChart.data.datasets[1].data = unlockValues;
      this.nationalChart.update();
    }

    // --- 4. Statutory Velocity Progression Update ---
    if (this.velocityChart && !live) {
      const readyParcels = parcels.filter(p => p.state === "ConstructionReady");
      const readyKm = readyParcels.reduce((sum, p) => sum + (p.chainage_end_km - p.chainage_start_km), 0);
      const totalKm = project ? project.alignment_length_km : 12.0;

      const curData = [0.0, 1.2, 3.0, readyKm, Math.min(readyKm + 2.0, totalKm), totalKm];
      this.velocityChart.data.datasets[0].data = curData;
      this.velocityChart.update();
    }
  }

  /** Open cases most likely to be late, in place of the example timeline. */
  async showRisks() {
    const card = document.getElementById("card-chart-velocity");
    if (!card) return;
    card.querySelector(".chart-card-title").textContent = "Delay Risk";
    card.querySelector(".chart-card-sub").textContent = "Open cases in your area, most at risk first";
    const { forecasts } = await window.caseWorkspace.request("/api/forecasts").catch(() => ({ forecasts: [] }));
    let list = card.querySelector(".risk-list");
    if (!list) {
      const wrap = card.querySelector(".chart-canvas-wrapper");
      wrap.querySelector("canvas").style.display = "none";
      wrap.insertAdjacentHTML("beforeend", `<ul class="risk-list"></ul>`);
      list = wrap.querySelector(".risk-list");
    }
    list.innerHTML = forecasts.slice(0, 8).map(f => `
      <li><span class="risk-tag risk-${escapeHtml(f.risk)}">${escapeHtml(f.risk)}</span><b>${escapeHtml(f.project_name)}</b>, ${escapeHtml(f.stage_label)}<br>${f.reasons.map(escapeHtml).join(" ")}</li>`).join("")
      || "<li>No open cases to show. Sign in to see the cases of your area.</li>";
  }

  /** Compares the projects in the database. The example corridors are not shown with a real case. */
  async updateFromServer() {
    this.showRisks();
    if (!this.nationalChart) return;
    const res = await fetch(`${(window.DHARTI_API_URL || "").replace(/\/$/, "")}/api/dashboard/summary`, { credentials: "include" }).catch(() => null);
    const projects = res && res.ok ? (await res.json()).projects.slice(0, 8) : [];
    const percent = (part, whole) => whole > 0 ? Number((100 * part / whole).toFixed(1)) : 0;
    const card = document.getElementById("card-chart-national");
    card.querySelector(".chart-card-title").textContent = "Projects in the Database";
    card.querySelector(".chart-card-sub").textContent = "Possession and payment progress of each project";
    const colours = this.nationalChart.data.datasets.map(d => d.backgroundColor);
    this.nationalChart.data.labels = projects.map(p => p.project_id);
    this.nationalChart.data.datasets = [
      { label: "Parcels in possession (%)", data: projects.map(p => percent(p.ready_parcels, p.parcels_count)), backgroundColor: colours[0], borderRadius: 4, barPercentage: 0.7 },
      { label: "Compensation paid (%)", data: projects.map(p => percent(p.disbursed_inr, p.sanctioned_inr)), backgroundColor: colours[1], borderRadius: 4, barPercentage: 0.7 }
    ];
    this.nationalChart.update();
  }

  /* -------------------------------------------------------------------------- */
  /* Triggered When User Selects a Different National Corridor                */
  /* -------------------------------------------------------------------------- */
  onProjectChanged(project) {
    if (!project) return;
    this.updateCharts();
  }

  /* -------------------------------------------------------------------------- */
  /* Role-Specific Emphasis Adaptation                                         */
  /* -------------------------------------------------------------------------- */
  adaptToRole(roleId) {
    const banner = document.getElementById("analytics-role-perspective-badge");
    if (!banner) return;

    switch (roleId) {
      case "cala":
        banner.textContent = "CALA Perspective: Highlighting Survey 3G Awards & Landowner Title Discrepancies";
        break;
      case "ministry":
        banner.textContent = "Central Ministry Perspective: Highlighting National 5-Corridor Frontage & Section 25 SLA Adherence";
        break;
      case "auditor":
        banner.textContent = "CAG Auditor Perspective: Highlighting PFMS DBT Audit Trail & Court Escrow Reconciliation";
        break;
      case "piu":
        banner.textContent = "NHAI PIU Perspective: Highlighting Continuous Frontage PCI & Contractor Handover Feasibility";
        break;
      case "state":
        banner.textContent = "State Revenue Perspective: Highlighting RoR Cadastral Concordance & SIA R&R Entitlements";
        break;
      default:
        banner.textContent = "Comprehensive Land Acquisition & Evidentiary Control Plane View";
    }
  }
}

// Global singleton instance
window.dashboardCharts = new DashboardChartsManager();
