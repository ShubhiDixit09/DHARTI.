#include "dharti_c_api.h"
#include "dharti/services/contradiction_engine.hpp"
#include "dharti/services/sia_inclusion_engine.hpp"
#include "dharti/services/award_calculator.hpp"
#include "dharti/services/mis_engine.hpp"
#include "dharti/services/proposal_engine.hpp"
#include "dharti/services/financial_flow_engine.hpp"
#include "dharti/services/nyayabot_engine.hpp"
#include "dharti/services/kisan_engine.hpp"
#include "dharti/services/corridor_risk_engine.hpp"
#include <cstring>
#include <algorithm>
#include <chrono>
#include <ctime>
#include <iomanip>
#include <sstream>

namespace {
std::string current_utc_iso() {
    auto now = std::chrono::system_clock::now();
    std::time_t t = std::chrono::system_clock::to_time_t(now);
    struct tm tm_buf;
#if defined(_WIN32) || defined(_WIN64)
    gmtime_s(&tm_buf, &t);
#else
    gmtime_r(&t, &tm_buf);
#endif
    std::stringstream ss;
    ss << std::put_time(&tm_buf, "%Y-%m-%dT%H:%M:%SZ");
    return ss.str();
}
} // namespace

extern "C" {

DHARTI_EXPORT int evaluate_parcel_contradictions_native(
    const CParcelInput* parcel,
    double area_tolerance_percent,
    CContradictionCase* out_cases,
    int max_cases,
    int* actual_cases_count
) {
    if (!parcel || !out_cases || !actual_cases_count) {
        return -1;
    }

    dharti::models::ParcelVersion pv;
    pv.parcel_id = parcel->parcel_id;
    pv.ror_area_sqm = parcel->ror_area_sqm;
    pv.cadastral_area_sqm = parcel->cadastral_area_sqm;
    pv.ror_owner = parcel->ror_owner ? parcel->ror_owner : "";
    pv.field_claimant = parcel->field_claimant ? parcel->field_claimant : "";
    pv.has_active_stay = (parcel->has_active_stay != 0);

    dharti::services::ContradictionEngine engine(area_tolerance_percent);
    auto cases = engine.evaluate_parcel(pv);

    int copy_count = std::min(static_cast<int>(cases.size()), max_cases);
    for (int i = 0; i < copy_count; ++i) {
        out_cases[i].parcel_id = cases[i].parcel_id;
        out_cases[i].type_code = static_cast<int>(cases[i].type);
        out_cases[i].severity_code = static_cast<int>(cases[i].severity);
        out_cases[i].sla_hours = cases[i].sla_hours;

        std::strncpy(out_cases[i].case_id, cases[i].case_id.c_str(), sizeof(out_cases[i].case_id) - 1);
        out_cases[i].case_id[sizeof(out_cases[i].case_id) - 1] = '\0';

        std::strncpy(out_cases[i].description, cases[i].description.c_str(), sizeof(out_cases[i].description) - 1);
        out_cases[i].description[sizeof(out_cases[i].description) - 1] = '\0';

        std::strncpy(out_cases[i].blocking_gate, cases[i].blocking_gate.c_str(), sizeof(out_cases[i].blocking_gate) - 1);
        out_cases[i].blocking_gate[sizeof(out_cases[i].blocking_gate) - 1] = '\0';

        std::strncpy(out_cases[i].assigned_owner, cases[i].assigned_owner_role.c_str(), sizeof(out_cases[i].assigned_owner) - 1);
        out_cases[i].assigned_owner[sizeof(out_cases[i].assigned_owner) - 1] = '\0';
    }

    *actual_cases_count = copy_count;
    return 0;
}

DHARTI_EXPORT int audit_sia_inclusion_native(
    const CHouseholdInput* households,
    int count,
    CSIAAuditSummary* out_summary
) {
    if (!households || !out_summary) {
        return -1;
    }

    std::vector<dharti::models::Household> universe;
    universe.reserve(count);

    for (int i = 0; i < count; ++i) {
        dharti::models::Household h;
        h.household_id = households[i].household_id ? households[i].household_id : "";
        h.category = households[i].category ? households[i].category : "";
        h.family_member_count = households[i].family_member_count;
        h.is_vulnerable = (households[i].is_vulnerable != 0);
        h.has_award_mapping = (households[i].has_award_mapping != 0);
        h.has_rnr_mapping = (households[i].has_rnr_mapping != 0);
        h.is_reviewed_ineligible = (households[i].is_reviewed_ineligible != 0);
        h.speaking_order_ref = households[i].speaking_order_ref ? households[i].speaking_order_ref : "";
        universe.push_back(h);
    }

    dharti::services::SIAInclusionEngine engine;
    auto report = engine.audit_universe(universe);

    out_summary->total_observed = report.total_households_observed;
    out_summary->award_mapped = report.award_mapped_count;
    out_summary->rnr_mapped = report.rnr_mapped_count;
    out_summary->lawfully_excluded = report.lawfully_excluded_count;
    out_summary->missing_unaccounted = report.missing_unaccounted_count;
    out_summary->is_compliant = report.is_compliant ? 1 : 0;

    return 0;
}

DHARTI_EXPORT int calculate_rfctlarr_award_native(
    const CAwardInput* input,
    CAwardResult* out_result
) {
    if (!input || !out_result) {
        return -1;
    }

    dharti::services::AwardInput inp;
    inp.circle_rate_sqm = input->circle_rate_sqm;
    inp.area_sqm = input->area_sqm;
    inp.rural_factor = input->rural_factor;
    inp.mango_trees = input->mango_trees;
    inp.mango_rate = input->mango_rate;
    inp.teak_trees = input->teak_trees;
    inp.teak_rate = input->teak_rate;
    inp.borewells = input->borewells;
    inp.borewell_rate = input->borewell_rate;
    inp.structure_value = input->structure_value;
    inp.interest_months = input->interest_months;

    auto res = dharti::services::AwardCalculator::calculate(inp);

    out_result->base_land_value = res.base_land_value;
    out_result->multiplied_land_value = res.multiplied_land_value;
    out_result->total_assets_value = res.total_assets_value;
    out_result->sub_total_market_value = res.sub_total_market_value;
    out_result->solatium_amount = res.solatium_amount;
    out_result->additional_interest = res.additional_interest;
    out_result->total_statutory_award = res.total_statutory_award;
    out_result->total_crores = res.total_crores;

    return 0;
}

DHARTI_EXPORT int aggregate_corridor_mis_native(
    const CMISParcelInput* parcels,
    int parcel_count,
    CMISAggregateResult* out_result
) {
    if (!parcels || !out_result || parcel_count < 0) {
        return -1;
    }

    std::vector<dharti::services::MISParcelData> p_list;
    p_list.reserve(parcel_count);

    for (int i = 0; i < parcel_count; ++i) {
        dharti::services::MISParcelData d;
        d.parcel_id = parcels[i].parcel_id;
        d.sanctioned_amount_inr = parcels[i].sanctioned_amount_inr;
        d.disbursed_amount_inr = parcels[i].disbursed_amount_inr;
        d.polygon_area_sqm = parcels[i].polygon_area_sqm;
        d.is_construction_ready = (parcels[i].is_construction_ready != 0);
        d.has_court_stay = (parcels[i].has_court_stay != 0);
        d.has_title_dispute = (parcels[i].has_title_dispute != 0);
        p_list.push_back(d);
    }

    auto rep = dharti::services::MISEngine::aggregate(p_list);

    out_result->total_sanctioned_inr = rep.total_sanctioned_inr;
    out_result->total_disbursed_inr = rep.total_disbursed_inr;
    out_result->pending_liability_inr = rep.pending_liability_inr;
    out_result->total_polygon_area_sqm = rep.total_polygon_area_sqm;
    out_result->total_area_hectares = rep.total_area_hectares;
    out_result->total_parcels = rep.total_parcels;
    out_result->ready_parcels = rep.ready_parcels;
    out_result->blocked_parcels = rep.blocked_parcels;
    out_result->court_stay_count = rep.court_stay_count;
    out_result->title_dispute_count = rep.title_dispute_count;
    out_result->disbursement_velocity_percent = rep.disbursement_velocity_percent;
    out_result->handover_completion_percent = rep.handover_completion_percent;

    return 0;
}

DHARTI_EXPORT int audit_proposal_scrutiny_native(
    const CScrutinyInput* input,
    CScrutinyResult* out_result
) {
    if (!input || !out_result) {
        return -1;
    }

    dharti::services::ProposalRequisition prop;
    prop.docket_id = input->docket_id ? input->docket_id : "REQ-2026-LIVE-0001";
    prop.project_name = "National Linear Corridor Acquisition";
    prop.current_gate = input->gate_to_advance;

    for (int i = 1; i <= 5; ++i) {
        dharti::services::GateRecord g;
        g.gate_index = i;
        if (i < input->gate_to_advance) {
            // Strict bitmask verification: bit (i - 1) must be explicitly set for Gate i.
            // Removes earlier bug where integer comparison falsely approved skipped gates.
            if ((input->prior_gates_approved & (1 << (i - 1))) != 0) {
                g.status = dharti::services::GateStatus::APPROVED;
            } else {
                g.status = dharti::services::GateStatus::PENDING;
            }
        } else if (i == input->gate_to_advance) {
            g.status = dharti::services::GateStatus::IN_PROGRESS;
        } else {
            g.status = dharti::services::GateStatus::PENDING;
        }
        prop.gates.push_back(g);
    }
    prop.sha256_hash = dharti::services::ProposalEngine::compute_docket_sha256(prop);

    dharti::services::ScrutinyActionInput action;
    action.docket_id = prop.docket_id;
    action.gate_to_advance = input->gate_to_advance;
    action.officer_name = input->officer_name ? input->officer_name : "Competent Authority";
    action.remarks = input->remarks ? input->remarks : "Statutory Scrutiny Clear";
    action.approve = (input->approve != 0);

    auto res = dharti::services::ProposalEngine::advance_gate(prop, action, current_utc_iso());

    out_result->success = res.success ? 1 : 0;
    out_result->error_code = res.error_code;
    out_result->new_current_gate = res.new_current_gate;

    std::strncpy(out_result->new_status_code, res.new_status_code.c_str(), sizeof(out_result->new_status_code) - 1);
    out_result->new_status_code[sizeof(out_result->new_status_code) - 1] = '\0';

    std::strncpy(out_result->updated_docket_sha256, res.updated_docket_sha256.c_str(), sizeof(out_result->updated_docket_sha256) - 1);
    out_result->updated_docket_sha256[sizeof(out_result->updated_docket_sha256) - 1] = '\0';

    std::strncpy(out_result->audit_event_hash, res.audit_event_hash.c_str(), sizeof(out_result->audit_event_hash) - 1);
    out_result->audit_event_hash[sizeof(out_result->audit_event_hash) - 1] = '\0';

    return 0;
}

DHARTI_EXPORT int audit_financial_flow_native(
    const CFinancialFlowInput* input,
    CFinancialFlowResult* out_result
) {
    if (!input || !out_result) {
        return -1;
    }

    dharti::services::FinancialFlowMetrics m;
    m.allocated_cr = input->allocated_cr;
    m.sanctioned_cr = input->sanctioned_cr;
    m.unallocated_cr = input->unallocated_cr;
    m.disbursed_cr = input->disbursed_cr;
    m.pending_release_cr = input->pending_release_cr;
    m.reached_landowners_cr = input->reached_landowners_cr;
    m.stuck_litigation_cr = input->stuck_litigation_cr;

    auto rep = dharti::services::FinancialFlowEngine::audit_flow(m);

    out_result->conservation_of_capital_valid = rep.conservation_of_capital_valid ? 1 : 0;
    out_result->disbursement_velocity_percent = rep.disbursement_velocity_percent;
    out_result->direct_delivery_percent = rep.direct_delivery_percent;
    out_result->escrow_quarantine_percent = rep.escrow_quarantine_percent;
    out_result->simulated_stay_vacated_delivery_cr = rep.simulated_stay_vacated_delivery_cr;
    out_result->simulated_stay_vacated_percent = rep.simulated_stay_vacated_percent;
    out_result->unlocked_capital_gain_cr = rep.unlocked_capital_gain_cr;
    out_result->audit_passed = rep.audit_passed ? 1 : 0;

    std::strncpy(out_result->audit_hash, rep.audit_hash.c_str(), sizeof(out_result->audit_hash) - 1);
    out_result->audit_hash[sizeof(out_result->audit_hash) - 1] = '\0';

    return 0;
}

DHARTI_EXPORT int audit_legal_compliance_native(
    const CLegalComplianceInput* input,
    CLegalComplianceResult* out_result
) {
    if (!input || !out_result) {
        return -1;
    }

    dharti::services::LegalComplianceInput inp;
    inp.template_type = input->template_type;
    inp.days_since_notification = input->days_since_notification;
    inp.days_since_award = input->days_since_award;
    inp.circle_rate = input->circle_rate;
    inp.claimed_market_rate = input->claimed_market_rate;
    inp.awarded_solatium_percent = input->awarded_solatium_percent;
    inp.awarded_interest_percent = input->awarded_interest_percent;
    inp.is_multi_crop_irrigated = (input->is_multi_crop_irrigated != 0);
    inp.compensation_fully_deposited = (input->compensation_fully_deposited != 0);

    auto rep = dharti::services::NyayaBotEngine::audit_legal_compliance(inp);

    out_result->limitation_compliant = rep.limitation_compliant ? 1 : 0;
    out_result->limitation_days_remaining = rep.limitation_days_remaining;
    out_result->solatium_compliant = rep.solatium_compliant ? 1 : 0;
    out_result->solatium_deficit_percent = rep.solatium_deficit_percent;
    out_result->interest_compliant = rep.interest_compliant ? 1 : 0;
    out_result->interest_deficit_percent = rep.interest_deficit_percent;
    out_result->sec10_multi_crop_bar_active = rep.sec10_multi_crop_bar_active ? 1 : 0;
    out_result->sec38_possession_embargo_active = rep.sec38_possession_embargo_active ? 1 : 0;
    out_result->statutory_compliance_score = rep.statutory_compliance_score;

    std::strncpy(out_result->primary_citation, rep.primary_statutory_citation.c_str(), sizeof(out_result->primary_citation) - 1);
    out_result->primary_citation[sizeof(out_result->primary_citation) - 1] = '\0';

    std::strncpy(out_result->audit_digest, rep.audit_digest.c_str(), sizeof(out_result->audit_digest) - 1);
    out_result->audit_digest[sizeof(out_result->audit_digest) - 1] = '\0';

    return 0;
}

DHARTI_EXPORT int evaluate_kisan_holding_native(
    const CKisanInput* input,
    CKisanResult* out_result
) {
    if (!input || !out_result) {
        return -1;
    }

    dharti::services::KisanParcelInput inp;
    inp.survey_no = input->survey_no ? input->survey_no : "";
    inp.ulpin = input->ulpin ? input->ulpin : "";
    inp.total_area_sqm = input->total_area_sqm;
    inp.acquired_area_sqm = input->acquired_area_sqm;
    inp.circle_rate_sqm = input->circle_rate_sqm;
    inp.sanctioned_amount_inr = input->sanctioned_amount_inr;
    inp.disbursed_amount_inr = input->disbursed_amount_inr;
    inp.has_court_stay = (input->has_court_stay != 0);
    inp.is_irrigated = (input->is_irrigated != 0);
    inp.district_scale_of_finance_per_ha = input->district_scale_of_finance_per_ha > 0.0 ? input->district_scale_of_finance_per_ha : 125000.0;

    auto rep = dharti::services::KisanEngine::evaluate_farmer_holding(inp);

    out_result->residual_area_sqm = rep.residual_area_sqm;
    out_result->residual_area_ha = rep.residual_area_ha;
    out_result->acquired_area_ha = rep.acquired_area_ha;
    out_result->severance_ratio = rep.severance_ratio;
    out_result->severe_fragmentation = rep.severe_fragmentation ? 1 : 0;
    out_result->statutory_severance_allowance_inr = rep.statutory_severance_allowance_inr;
    out_result->kcc_loan_limit_inr = rep.kcc_loan_limit_inr;
    out_result->is_kcc_eligible = rep.is_kcc_eligible ? 1 : 0;
    out_result->compensation_pending_inr = rep.compensation_pending_inr;
    out_result->is_fully_settled = rep.is_fully_settled ? 1 : 0;
    out_result->grievance_urgency_score = rep.grievance_urgency_score;

    std::strncpy(out_result->stage_text, rep.plain_language_stage.c_str(), sizeof(out_result->stage_text) - 1);
    out_result->stage_text[sizeof(out_result->stage_text) - 1] = '\0';

    std::strncpy(out_result->audit_digest, rep.audit_digest.c_str(), sizeof(out_result->audit_digest) - 1);
    out_result->audit_digest[sizeof(out_result->audit_digest) - 1] = '\0';

    return 0;
}

DHARTI_EXPORT int evaluate_corridor_risk_native(
    const CCorridorRiskInput* input,
    CCorridorRiskResult* out_result
) {
    if (!input || !out_result) {
        return -1;
    }

    dharti::services::CorridorRiskInput inp;
    inp.total_length_km = input->total_length_km;
    inp.max_continuous_frontage_km = input->max_continuous_frontage_km;
    inp.total_parcels = input->total_parcels;
    inp.active_court_stays = input->active_court_stays;
    inp.total_sanctioned_inr = input->total_sanctioned_inr;
    inp.total_disbursed_inr = input->total_disbursed_inr;
    inp.unmapped_vulnerable_households = input->unmapped_vulnerable_households;
    inp.area_variance_parcels = input->area_variance_parcels;

    auto rep = dharti::services::CorridorRiskEngine::evaluate_corridor_risk(inp);

    out_result->fragmentation_risk_score = rep.fragmentation_risk_score;
    out_result->litigation_risk_score = rep.litigation_risk_score;
    out_result->financial_lag_risk_score = rep.financial_lag_risk_score;
    out_result->social_vulnerability_risk_score = rep.social_vulnerability_risk_score;
    out_result->cadastral_variance_risk_score = rep.cadastral_variance_risk_score;
    out_result->composite_risk_score = rep.composite_risk_score;

    std::strncpy(out_result->risk_tier, rep.risk_tier.c_str(), sizeof(out_result->risk_tier) - 1);
    out_result->risk_tier[sizeof(out_result->risk_tier) - 1] = '\0';

    std::strncpy(out_result->primary_risk_factor, rep.primary_risk_factor.c_str(), sizeof(out_result->primary_risk_factor) - 1);
    out_result->primary_risk_factor[sizeof(out_result->primary_risk_factor) - 1] = '\0';

    std::strncpy(out_result->recommended_intervention, rep.recommended_intervention.c_str(), sizeof(out_result->recommended_intervention) - 1);
    out_result->recommended_intervention[sizeof(out_result->recommended_intervention) - 1] = '\0';

    std::strncpy(out_result->audit_digest, rep.audit_digest.c_str(), sizeof(out_result->audit_digest) - 1);
    out_result->audit_digest[sizeof(out_result->audit_digest) - 1] = '\0';

    return 0;
}

DHARTI_EXPORT int dharti_core_abi_version(void) {
    return 2;
}

} // extern "C"
