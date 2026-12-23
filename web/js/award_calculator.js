/**
 * DHARTI - RFCTLARR Section 23/3G Statutory Award & Solatium Calculator
 * SIH Problem Statement ID: 26016
 * 
 * Implements authoritative First Schedule compensation calculations:
 * 1. Base Market Value = Circle Rate (Guidance Value) * Area
 * 2. Multiplied Land Value = Base Value * Rural Multiplier Factor (1.0 to 2.0 based on distance)
 * 3. Section 29 Standing Assets (Fruit/Timber Trees, Borewells, Pakka/Semi-pucca Structures)
 * 4. Sub-Total Market Value = Multiplied Land Value + Assets Value
 * 5. Compulsory 100% Solatium per Section 30(1)
 * 6. 12% per annum Additional Interest per Section 30(3) from Section 11 notice to award date
 * 7. Total Statutory Sanctioned Award = Sub-Total + Solatium + Additional Interest
 */

class AwardCalculatorManager {
  constructor() {
    this.modal = null;
    this.currentParcel = {
      surveyNo: "118/2A",
      circleRateSqm: 2500,
      areaSqm: 17250,
      ruralFactor: 1.5,
      mangoTrees: 24,
      mangoRate: 8500,
      teakTrees: 10,
      teakRate: 18000,
      borewells: 2,
      borewellRate: 185000,
      structureValue: 450000,
      interestMonths: 14 // 14 months elapsed since Sec 11 Notification
    };
    this.initialized = false;
  }

  init() {
    this.modal = document.getElementById("award-calculator-modal");
    if (!this.modal) return;
    this.bindEvents();
    this.recalculate();
    this.initialized = true;
    console.log("[DHARTI] AwardCalculatorManager initialized.");
  }

  open(presetParcelId = null) {
    if (!this.modal) this.init();
    if (window.dataStore && window.dataStore.parcels && window.dataStore.parcels.length > 0) {
      let p = null;
      if (presetParcelId) {
        p = window.dataStore.parcels.find(x => x.parcel_id === Number(presetParcelId));
      }
      if (!p && window.app && window.app.selectedParcelId) {
        p = window.dataStore.parcels.find(x => x.parcel_id === Number(window.app.selectedParcelId));
      }
      if (!p) {
        p = window.dataStore.parcels[0];
      }
      if (p) {
        this.loadPresetFromParcel(p);
      }
    }
    if (this.modal) {
      this.modal.classList.remove("hidden");
      this.modal.style.display = "flex";
      this.recalculate();
    }
  }

  close() {
    if (this.modal) {
      this.modal.classList.add("hidden");
      this.modal.style.display = "none";
    }
  }

  loadPresetFromParcel(p) {
    this.currentParcel.surveyNo = p.survey_number || `Sy ${p.parcel_id}`;
    this.currentParcel.areaSqm = p.polygon_area_sqm || 15000;
    // Set circle rate estimation
    const sanctioned = p.sanctioned_amount_inr || 35000000;
    this.currentParcel.circleRateSqm = Math.max(1200, Math.round(sanctioned / (this.currentParcel.areaSqm * 2.8)));
    
    // Update input fields in modal if open
    const inpSurvey = document.getElementById("calc-input-survey");
    const inpArea = document.getElementById("calc-input-area");
    const inpRate = document.getElementById("calc-input-rate");
    if (inpSurvey) inpSurvey.value = this.currentParcel.surveyNo;
    if (inpArea) inpArea.value = this.currentParcel.areaSqm;
    if (inpRate) inpRate.value = this.currentParcel.circleRateSqm;
  }

  bindEvents() {
    // Close button & backdrop click
    const closeBtn = document.getElementById("btn-close-calc-modal");
    if (closeBtn) {
      closeBtn.addEventListener("click", () => this.close());
    }
    if (this.modal) {
      this.modal.addEventListener("click", (e) => {
        if (e.target === this.modal) this.close();
      });
    }

    // Input listeners for real-time recalculation
    const inputIds = [
      "calc-input-rate",
      "calc-input-area",
      "calc-factor-select",
      "calc-input-mango",
      "calc-input-teak",
      "calc-input-borewell",
      "calc-input-structure",
      "calc-input-months"
    ];

    inputIds.forEach(id => {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener("input", () => this.handleInputChange());
        el.addEventListener("change", () => this.handleInputChange());
      }
    });

    // Preset selector
    const presetSelect = document.getElementById("calc-preset-select");
    if (presetSelect) {
      presetSelect.addEventListener("change", (e) => {
        const val = e.target.value;
        if (val === "p101") {
          this.setInputs({ surveyNo: "116/1", area: 30050, rate: 2100, factor: 1.2, mango: 15, teak: 5, borewell: 1, struct: 250000, months: 12 });
        } else if (val === "p102") {
          this.setInputs({ surveyNo: "117/3B", area: 20020, rate: 2250, factor: 1.5, mango: 30, teak: 12, borewell: 2, struct: 380000, months: 14 });
        } else if (val === "p118") {
          this.setInputs({ surveyNo: "118/2A", area: 17250, rate: 2500, factor: 1.5, mango: 24, teak: 10, borewell: 2, struct: 450000, months: 14 });
        } else if (val === "p104") {
          this.setInputs({ surveyNo: "119/1", area: 35080, rate: 2400, factor: 1.5, mango: 40, teak: 20, borewell: 3, struct: 600000, months: 15 });
        } else if (val === "p105") {
          this.setInputs({ surveyNo: "120/4", area: 20040, rate: 2200, factor: 1.2, mango: 18, teak: 8, borewell: 1, struct: 300000, months: 13 });
        }
      });
    }

    // Export PDF / Print Dossier
    const btnPrint = document.getElementById("btn-print-award-dossier");
    if (btnPrint) {
      btnPrint.addEventListener("click", () => {
        window.print();
      });
    }

    // Push to PFMS DBT Batch button
    const btnPushPfms = document.getElementById("btn-push-calc-pfms");
    if (btnPushPfms) {
      btnPushPfms.addEventListener("click", () => {
        const totalAwardInr = this.calculate().totalAward;
        const totalCr = (totalAwardInr / 1e7).toFixed(2);
        if (window.app && window.app.showNotification) {
          window.app.showNotification(`Statutory Award of ₹${totalCr} Cr pushed to PFMS DBT Mandate Batch!`, "success");
        } else {
          alert(`Statutory Award of ₹${totalCr} Cr pushed to PFMS DBT Mandate Batch!`);
        }
        this.close();
      });
    }
  }

  setInputs(vals) {
    const setVal = (id, v) => {
      const el = document.getElementById(id);
      if (el) el.value = v;
    };
    if (vals.surveyNo) setVal("calc-input-survey", vals.surveyNo);
    if (vals.rate) setVal("calc-input-rate", vals.rate);
    if (vals.area) setVal("calc-input-area", vals.area);
    if (vals.factor) setVal("calc-factor-select", vals.factor);
    if (vals.mango !== undefined) setVal("calc-input-mango", vals.mango);
    if (vals.teak !== undefined) setVal("calc-input-teak", vals.teak);
    if (vals.borewell !== undefined) setVal("calc-input-borewell", vals.borewell);
    if (vals.struct !== undefined) setVal("calc-input-structure", vals.struct);
    if (vals.months !== undefined) setVal("calc-input-months", vals.months);
    this.handleInputChange();
  }

  handleInputChange() {
    const getVal = (id, def = 0) => {
      const el = document.getElementById(id);
      return el ? (parseFloat(el.value) || def) : def;
    };

    const surveyEl = document.getElementById("calc-input-survey");
    this.currentParcel.surveyNo = surveyEl ? surveyEl.value : "Sy 118/2A";
    this.currentParcel.circleRateSqm = getVal("calc-input-rate", 2500);
    this.currentParcel.areaSqm = getVal("calc-input-area", 17250);
    this.currentParcel.ruralFactor = getVal("calc-factor-select", 1.5);
    this.currentParcel.mangoTrees = getVal("calc-input-mango", 24);
    this.currentParcel.teakTrees = getVal("calc-input-teak", 10);
    this.currentParcel.borewells = getVal("calc-input-borewell", 2);
    this.currentParcel.structureValue = getVal("calc-input-structure", 450000);
    this.currentParcel.interestMonths = getVal("calc-input-months", 14);

    this.recalculate();
  }

  calculate() {
    const {
      circleRateSqm,
      areaSqm,
      ruralFactor,
      mangoTrees,
      mangoRate,
      teakTrees,
      teakRate,
      borewells,
      borewellRate,
      structureValue,
      interestMonths
    } = this.currentParcel;

    // 1. Base Market Value
    const baseLandValue = circleRateSqm * areaSqm;

    // 2. Multiplied Land Value per First Schedule
    const multipliedLandValue = baseLandValue * ruralFactor;

    // 3. Section 29 Standing Assets
    const mangoVal = mangoTrees * mangoRate;
    const teakVal = teakTrees * teakRate;
    const borewellVal = borewells * borewellRate;
    const totalAssetsValue = mangoVal + teakVal + borewellVal + structureValue;

    // 4. Market Sub-Total
    const subTotal = multipliedLandValue + totalAssetsValue;

    // 5. 100% Compulsory Solatium (Sec 30(1))
    const solatium = subTotal * 1.0;

    // 6. 12% per annum Additional Amount (Sec 30(3) applies strictly to market value of land, excl. assets)
    const annualInterestRate = 0.12;
    const interest = multipliedLandValue * annualInterestRate * (interestMonths / 12.0);

    // 7. Total Statutory Award
    const totalAward = subTotal + solatium + interest;

    return {
      baseLandValue,
      multipliedLandValue,
      totalAssetsValue,
      mangoVal,
      teakVal,
      borewellVal,
      subTotal,
      solatium,
      interest,
      totalAward
    };
  }

  recalculate() {
    const res = this.calculate();
    this.renderOutputs(res);

    // Asynchronously dispatch to Native C++ Backend Engine (/api/award/calculate)
    const payload = {
      circleRateSqm: this.currentParcel.circleRateSqm,
      areaSqm: this.currentParcel.areaSqm,
      ruralFactor: this.currentParcel.ruralFactor,
      mangoTrees: this.currentParcel.mangoTrees,
      mangoRate: this.currentParcel.mangoRate,
      teakTrees: this.currentParcel.teakTrees,
      teakRate: this.currentParcel.teakRate,
      borewells: this.currentParcel.borewells,
      borewellRate: this.currentParcel.borewellRate,
      structureValue: this.currentParcel.structureValue,
      interestMonths: this.currentParcel.interestMonths
    };

    fetch((window.DHARTI_API_URL || "") + "/api/award/calculate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    })
      .then(r => r.ok ? r.json() : null)
      .then(apiRes => {
        if (apiRes && typeof apiRes.totalAward === "number") {
          this.renderOutputs(apiRes, Boolean(apiRes.cxx_native), apiRes.latency_microseconds || 0, true);
        }
      })
      .catch(() => {});
  }

  renderOutputs(res, isCxxNative = false, latencyUs = 0, fromBackend = false) {
    const fmt = (num) => "₹ " + num.toLocaleString("en-IN", { maximumFractionDigits: 0 });
    const fmtCr = (num) => "₹ " + (num / 1e7).toFixed(2) + " Cr";

    const setTxt = (id, txt) => {
      const el = document.getElementById(id);
      if (el) el.textContent = txt;
    };

    setTxt("calc-out-base-land", fmt(res.baseLandValue));
    setTxt("calc-out-multiplied-land", fmt(res.multipliedLandValue));
    setTxt("calc-out-assets-total", fmt(res.totalAssetsValue));
    setTxt("calc-out-subtotal", fmt(res.subTotal));
    setTxt("calc-out-solatium", fmt(res.solatium));
    setTxt("calc-out-interest", fmt(res.interest));
    setTxt("calc-out-total-award", fmt(res.totalAward));
    setTxt("calc-out-total-cr", fmtCr(res.totalAward));

    // Update dynamic summary pill
    const factorPill = document.getElementById("calc-out-factor-pill");
    if (factorPill) {
      if (isCxxNative) {
        factorPill.textContent = `${this.currentParcel.ruralFactor}x Multiplier (C++17 Native: ${latencyUs} µs)`;
      } else if (fromBackend) {
        factorPill.textContent = `${this.currentParcel.ruralFactor}x Multiplier (Verified Backend v2)`;
      } else {
        factorPill.textContent = `${this.currentParcel.ruralFactor}x Multiplier (Local Calculation)`;
      }
    }
  }
}

// Global instance
window.awardCalculator = new AwardCalculatorManager();
