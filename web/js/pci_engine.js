/**
 * DHARTI - Client-Side PCI Mathematical Engine
 * Exact algorithmic mirror of src/native/pci_engine.cpp
 */

class PCIEngine {
  static computePCI(parcels, corridorLengthKm) {
    // Exact sweep-line overlap evaluation mirroring src/native/pci_engine.cpp v2:
    // A chainage span is ConstructionReady iff activeReady > 0 && activeBlocked === 0.
    if (!corridorLengthKm || corridorLengthKm <= 0 || !Array.isArray(parcels) || parcels.length === 0) {
      return { pci: 0.0, maxContinuousFrontageKm: 0.0, totalReadyKm: 0.0, mergedSegments: [] };
    }

    const events = [];
    for (const p of parcels) {
      const s = Math.max(0.0, Number(p.chainage_start_km || 0));
      const e = Math.min(Number(corridorLengthKm), Number(p.chainage_end_km || 0));
      if (e <= s + 1e-9) continue;
      if (p.state === "ConstructionReady") {
        events.push({ pos: s, r: 1, b: 0 });
        events.push({ pos: e, r: -1, b: 0 });
      } else {
        events.push({ pos: s, r: 0, b: 1 });
        events.push({ pos: e, r: 0, b: -1 });
      }
    }
    if (events.length === 0) {
      return { pci: 0.0, maxContinuousFrontageKm: 0.0, totalReadyKm: 0.0, mergedSegments: [] };
    }
    events.sort((a, b) => a.pos - b.pos);

    const merged = [];
    let curStart = null;
    let activeReady = 0;
    let activeBlocked = 0;
    let totalReady = 0.0;
    let maxRun = 0.0;
    let curRun = 0.0;

    let i = 0;
    while (i < events.length) {
      const x0 = events[i].pos;
      while (i < events.length && Math.abs(events[i].pos - x0) <= 1e-9) {
        activeReady += events[i].r;
        activeBlocked += events[i].b;
        i++;
      }
      if (i >= events.length) break;
      const x1 = events[i].pos;
      const span = x1 - x0;
      if (span <= 1e-9) continue;
      if (activeBlocked > 0) {
        if (curStart !== null) {
          merged.push({ start: +curStart.toFixed(3), end: +x0.toFixed(3), length: +(x0 - curStart).toFixed(3) });
          curStart = null;
        }
        curRun = 0.0;
      } else if (activeReady > 0) {
        if (curStart === null) curStart = x0;
        totalReady += span;
        curRun += span;
        if (curRun > maxRun) maxRun = curRun;
      } else {
        if (curStart !== null) {
          merged.push({ start: +curStart.toFixed(3), end: +x0.toFixed(3), length: +(x0 - curStart).toFixed(3) });
          curStart = null;
        }
        curRun = 0.0;
      }
    }
    if (curStart !== null) {
      const lastX = events[events.length - 1].pos;
      if (lastX > curStart + 1e-9) {
        merged.push({ start: +curStart.toFixed(3), end: +lastX.toFixed(3), length: +(lastX - curStart).toFixed(3) });
      }
    }

    const pci = Math.min(100.0, (maxRun / corridorLengthKm) * 100.0);
    return {
      pci: parseFloat(pci.toFixed(2)),
      maxContinuousFrontageKm: parseFloat(maxRun.toFixed(2)),
      totalReadyKm: parseFloat(totalReady.toFixed(2)),
      mergedSegments: merged
    };
  }

  static simulateBottleneckUnlocks(parcels, corridorLengthKm) {
    const baseline = this.computePCI(parcels, corridorLengthKm);
    const blocked = parcels.filter(p => p.state !== "ConstructionReady");

    const rankings = [];
    for (const cand of blocked) {
      // Simulate candidate as ConstructionReady
      const simParcels = parcels.map(p => {
        if (p.parcel_id === cand.parcel_id) {
          return { ...p, state: "ConstructionReady" };
        }
        return p;
      });

      const simResult = this.computePCI(simParcels, corridorLengthKm);
      const frontageGain = simResult.maxContinuousFrontageKm - baseline.maxContinuousFrontageKm;
      const pciGain = simResult.pci - baseline.pci;

      rankings.push({
        parcel_id: cand.parcel_id,
        survey_number: cand.survey_number,
        chainage_start_km: cand.chainage_start_km,
        chainage_end_km: cand.chainage_end_km,
        owner_name: cand.owner_name,
        current_state: cand.state,
        simulated_pci: simResult.pci,
        simulated_max_km: simResult.maxContinuousFrontageKm,
        frontage_gain_km: parseFloat(frontageGain.toFixed(2)),
        pci_gain_pct: parseFloat(pciGain.toFixed(2)),
        dispute_summary: cand.dispute_details || cand.stay_details || "Awaiting statutory notice"
      });
    }

    // Rank descending by frontage gain, then by simulated PCI
    rankings.sort((a, b) => {
      if (Math.abs(b.frontage_gain_km - a.frontage_gain_km) > 1e-4) {
        return b.frontage_gain_km - a.frontage_gain_km;
      }
      return b.simulated_pci - a.simulated_pci;
    });

    return {
      baseline: baseline,
      rankings: rankings
    };
  }

  static async computePCINative(parcels, corridorLengthKm) {
    try {
      const resp = await fetch((window.DHARTI_API_URL || "") + "/api/pci/calculate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ corridor_length_km: corridorLengthKm, parcels })
      });
      if (resp.ok) {
        const data = await resp.json();
        return {
          pci: data.pci_percent,
          maxContinuousFrontageKm: data.max_continuous_frontage_km,
          totalReadyKm: data.total_ready_km,
          mergedSegments: data.merged_segments || [],
          cxxNative: data.cxx_native,
          cxxLatencyUs: data.cxx_latency_microseconds,
          unlockPriorities: data.unlock_priorities || []
        };
      }
    } catch (e) {}
    return this.computePCI(parcels, corridorLengthKm);
  }
}

window.PCIEngine = PCIEngine;
