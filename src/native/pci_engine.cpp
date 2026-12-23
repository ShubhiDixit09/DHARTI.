#include "pci_engine.h"
#include <vector>
#include <algorithm>
#include <unordered_set>
#include <cmath>

namespace {

struct SweepEvent {
    double pos;
    int ready_delta;
    int blocked_delta;
};

struct SweepMetrics {
    double total_ready;
    double total_blocked_overlap;
    double max_continuous_ready;
};

// Exact sweep-line interval evaluation.
// A chainage sub-segment [x0, x1] is ConstructionReady if and only if:
//   active_ready_count > 0 AND active_blocked_count == 0.
// This prevents a blocked overlapping parcel (opposite carriageway, sub-division,
// utility corridor, or contested pocket) from being falsely counted as ready.
SweepMetrics compute_sweep_line(
    double total_length,
    const ChainageInterval* intervals,
    int count,
    int override_ready_parcel_id
) {
    if (count <= 0 || total_length <= 0.0) {
        return {0.0, 0.0, 0.0};
    }

    std::vector<SweepEvent> events;
    events.reserve(static_cast<size_t>(count) * 2);

    for (int i = 0; i < count; ++i) {
        double s = std::max(0.0, intervals[i].start_chainage);
        double e = std::min(total_length, intervals[i].end_chainage);
        if (e <= s + 1e-9) {
            continue;
        }
        bool ready = (intervals[i].is_ready != 0) ||
                     (override_ready_parcel_id >= 0 && intervals[i].parcel_id == override_ready_parcel_id);
        if (ready) {
            events.push_back({s, 1, 0});
            events.push_back({e, -1, 0});
        } else {
            events.push_back({s, 0, 1});
            events.push_back({e, 0, -1});
        }
    }

    if (events.empty()) {
        return {0.0, 0.0, 0.0};
    }

    std::sort(events.begin(), events.end(), [](const SweepEvent& a, const SweepEvent& b) {
        if (std::abs(a.pos - b.pos) > 1e-9) {
            return a.pos < b.pos;
        }
        // Apply deltas at the same coordinate before evaluating the next span
        return a.pos < b.pos;
    });

    double total_ready = 0.0;
    double total_blocked_overlap = 0.0;
    double max_run = 0.0;
    double current_run = 0.0;

    int active_ready = 0;
    int active_blocked = 0;

    size_t idx = 0;
    while (idx < events.size()) {
        double x0 = events[idx].pos;
        while (idx < events.size() && std::abs(events[idx].pos - x0) <= 1e-9) {
            active_ready += events[idx].ready_delta;
            active_blocked += events[idx].blocked_delta;
            ++idx;
        }

        if (idx >= events.size()) {
            break;
        }

        double x1 = events[idx].pos;
        double span = x1 - x0;
        if (span <= 1e-9) {
            continue;
        }

        if (active_blocked > 0) {
            total_blocked_overlap += span;
            if (current_run > max_run) {
                max_run = current_run;
            }
            current_run = 0.0;
        } else if (active_ready > 0) {
            total_ready += span;
            current_run += span;
            if (current_run > max_run) {
                max_run = current_run;
            }
        } else {
            // Uncovered gap in corridor breaks physical continuity
            if (current_run > max_run) {
                max_run = current_run;
            }
            current_run = 0.0;
        }
    }

    if (current_run > max_run) {
        max_run = current_run;
    }

    return {total_ready, total_blocked_overlap, max_run};
}

} // anonymous namespace

extern "C" {

DHARTI_API int compute_pci_native(
    double total_length,
    const ChainageInterval* intervals,
    int count,
    PCIResult* out_result
) {
    if (!out_result || total_length <= 0.0 || (count > 0 && !intervals)) {
        return -1;
    }

    SweepMetrics m = compute_sweep_line(total_length, intervals, count, -1);

    out_result->total_length = total_length;
    out_result->total_ready_length = m.total_ready;
    out_result->total_blocked_length = std::max(0.0, total_length - m.total_ready);
    out_result->max_continuous_ready_length = m.max_continuous_ready;
    out_result->pci = (total_length > 0.0) ? (m.max_continuous_ready / total_length) : 0.0;

    return 0;
}

DHARTI_API int simulate_unlock_native(
    double total_length,
    const ChainageInterval* intervals,
    int count,
    UnlockCandidate* out_candidates,
    int max_candidates,
    int* actual_candidate_count
) {
    if (!out_candidates || !actual_candidate_count || total_length <= 0.0 || (count > 0 && !intervals)) {
        return -1;
    }

    PCIResult base_result;
    if (compute_pci_native(total_length, intervals, count, &base_result) != 0) {
        return -1;
    }

    double baseline_max_run = base_result.max_continuous_ready_length;

    std::unordered_set<int> blocked_parcels;
    for (int i = 0; i < count; ++i) {
        if (intervals[i].is_ready == 0) {
            blocked_parcels.insert(intervals[i].parcel_id);
        }
    }

    std::vector<UnlockCandidate> candidates;
    candidates.reserve(blocked_parcels.size());

    for (int pid : blocked_parcels) {
        SweepMetrics sim = compute_sweep_line(total_length, intervals, count, pid);
        double gain = sim.max_continuous_ready - baseline_max_run;
        candidates.push_back({pid, baseline_max_run, sim.max_continuous_ready, gain});
    }

    std::sort(candidates.begin(), candidates.end(), [](const UnlockCandidate& a, const UnlockCandidate& b) {
        if (std::abs(a.unlock_gain - b.unlock_gain) > 1e-9) {
            return a.unlock_gain > b.unlock_gain;
        }
        return a.parcel_id < b.parcel_id;
    });

    int return_count = std::min(static_cast<int>(candidates.size()), max_candidates);
    for (int i = 0; i < return_count; ++i) {
        out_candidates[i] = candidates[i];
    }
    *actual_candidate_count = return_count;

    return 0;
}

} // extern "C"
