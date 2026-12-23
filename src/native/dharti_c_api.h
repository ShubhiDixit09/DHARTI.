#ifndef DHARTI_C_API_H
#define DHARTI_C_API_H

#include "pci_engine.h"

#ifdef __cplusplus
extern "C" {
#endif

#ifdef _WIN32
  #define DHARTI_EXPORT __declspec(dllexport)
#else
  #define DHARTI_EXPORT __attribute__((visibility("default")))
#endif

typedef struct {
    int parcel_id;
    double ror_area_sqm;
    double cadastral_area_sqm;
    const char* ror_owner;
    const char* field_claimant;
    int has_active_stay; // 1 = yes, 0 = no
} CParcelInput;

typedef struct {
    int parcel_id;
    int type_code;       // 0: TitleMismatch, 1: AreaDiscrepancy, 2: ActiveCourtStay
    int severity_code;   // 0: Critical, 1: Warning, 2: Advisory
    char case_id[64];
    char description[256];
    char blocking_gate[64];
    char assigned_owner[64];
    int sla_hours;
} CContradictionCase;

typedef struct {
    const char* household_id;
    const char* category;
    int family_member_count;
    int is_vulnerable;
    int has_award_mapping;
    int has_rnr_mapping;
    int is_reviewed_ineligible;
    const char* speaking_order_ref;
} CHouseholdInput;

typedef struct {
    int total_observed;
    int award_mapped;
    int rnr_mapped;
    int lawfully_excluded;
    int missing_unaccounted;
    int is_compliant;
} CSIAAuditSummary;

/**
 * Evaluates contradictions on a single parcel using C++ Contradiction Engine.
 */
DHARTI_EXPORT int evaluate_parcel_contradictions_native(
    const CParcelInput* parcel,
    double area_tolerance_percent,
    CContradictionCase* out_cases,
    int max_cases,
    int* actual_cases_count
);

/**
 * Audits SIA household universe using C++ SIA Inclusion Engine.
 */
DHARTI_EXPORT int audit_sia_inclusion_native(
    const CHouseholdInput* households,
    int count,
    CSIAAuditSummary* out_summary
);

typedef struct {
    double circle_rate_sqm;
    double area_sqm;
    double rural_factor;
    int mango_trees;
    double mango_rate;
    int teak_trees;
    double teak_rate;
    int borewells;
    double borewell_rate;
    double structure_value;
    int interest_months;
} CAwardInput;

typedef struct {
    double base_land_value;
    double multiplied_land_value;
    double total_assets_value;
    double sub_total_market_value;
    double solatium_amount;
    double additional_interest;
    double total_statutory_award;
    double total_crores;
} CAwardResult;

typedef struct {
    int parcel_id;
    double sanctioned_amount_inr;
    double disbursed_amount_inr;
    double polygon_area_sqm;
    int is_construction_ready;
    int has_court_stay;
    int has_title_dispute;
} CMISParcelInput;

typedef struct {
    double total_sanctioned_inr;
    double total_disbursed_inr;
    double pending_liability_inr;
    double total_polygon_area_sqm;
    double total_area_hectares;
    int total_parcels;
    int ready_parcels;
    int blocked_parcels;
    int court_stay_count;
    int title_dispute_count;
    double disbursement_velocity_percent;
    double handover_completion_percent;
} CMISAggregateResult;

/**
 * Calculates statutory compensation under RFCTLARR 2013 First Schedule.
 */
DHARTI_EXPORT int calculate_rfctlarr_award_native(
    const CAwardInput* input,
    CAwardResult* out_result
);

/**
 * Aggregates corridor parcels for executive MIS reporting.
 */
DHARTI_EXPORT int aggregate_corridor_mis_native(
    const CMISParcelInput* parcels,
    int parcel_count,
    CMISAggregateResult* out_result
);

typedef struct {
    int gate_to_advance;
    int approve;
    const char* docket_id;
    const char* officer_name;
    const char* remarks;
    int prior_gates_approved;
} CScrutinyInput;

typedef struct {
    int success;
    int error_code;
    int new_current_gate;
    char new_status_code[64];
    char updated_docket_sha256[65];
    char audit_event_hash[65];
} CScrutinyResult;

DHARTI_EXPORT int audit_proposal_scrutiny_native(
    const CScrutinyInput* input,
    CScrutinyResult* out_result
);

typedef struct {
    double allocated_cr;
    double sanctioned_cr;
    double unallocated_cr;
    double disbursed_cr;
    double pending_release_cr;
    double reached_landowners_cr;
    double stuck_litigation_cr;
} CFinancialFlowInput;

typedef struct {
    int conservation_of_capital_valid;
    double disbursement_velocity_percent;
    double direct_delivery_percent;
    double escrow_quarantine_percent;
    double simulated_stay_vacated_delivery_cr;
    double simulated_stay_vacated_percent;
    double unlocked_capital_gain_cr;
    char audit_hash[65];
    int audit_passed;
} CFinancialFlowResult;

DHARTI_EXPORT int audit_financial_flow_native(
    const CFinancialFlowInput* input,
    CFinancialFlowResult* out_result
);

typedef struct {
    int template_type;
    int days_since_notification;
    int days_since_award;
    double circle_rate;
    double claimed_market_rate;
    double awarded_solatium_percent;
    double awarded_interest_percent;
    int is_multi_crop_irrigated;
    int compensation_fully_deposited;
} CLegalComplianceInput;

typedef struct {
    int limitation_compliant;
    int limitation_days_remaining;
    int solatium_compliant;
    double solatium_deficit_percent;
    int interest_compliant;
    double interest_deficit_percent;
    int sec10_multi_crop_bar_active;
    int sec38_possession_embargo_active;
    double statutory_compliance_score;
    char primary_citation[128];
    char audit_digest[65];
} CLegalComplianceResult;

DHARTI_EXPORT int audit_legal_compliance_native(
    const CLegalComplianceInput* input,
    CLegalComplianceResult* out_result
);

typedef struct {
    const char* survey_no;
    const char* ulpin;
    double total_area_sqm;
    double acquired_area_sqm;
    double circle_rate_sqm;
    double sanctioned_amount_inr;
    double disbursed_amount_inr;
    int has_court_stay;
    int is_irrigated;
    double district_scale_of_finance_per_ha;
} CKisanInput;

typedef struct {
    double residual_area_sqm;
    double residual_area_ha;
    double acquired_area_ha;
    double severance_ratio;
    int severe_fragmentation;
    double statutory_severance_allowance_inr;
    double kcc_loan_limit_inr;
    int is_kcc_eligible;
    double compensation_pending_inr;
    int is_fully_settled;
    int grievance_urgency_score;
    char stage_text[128];
    char audit_digest[65];
} CKisanResult;

DHARTI_EXPORT int evaluate_kisan_holding_native(
    const CKisanInput* input,
    CKisanResult* out_result
);

typedef struct {
    double total_length_km;
    double max_continuous_frontage_km;
    int total_parcels;
    int active_court_stays;
    double total_sanctioned_inr;
    double total_disbursed_inr;
    int unmapped_vulnerable_households;
    int area_variance_parcels;
} CCorridorRiskInput;

typedef struct {
    double fragmentation_risk_score;
    double litigation_risk_score;
    double financial_lag_risk_score;
    double social_vulnerability_risk_score;
    double cadastral_variance_risk_score;
    double composite_risk_score;
    char risk_tier[32];
    char primary_risk_factor[128];
    char recommended_intervention[256];
    char audit_digest[65];
} CCorridorRiskResult;

DHARTI_EXPORT int evaluate_corridor_risk_native(
    const CCorridorRiskInput* input,
    CCorridorRiskResult* out_result
);

/**
 * Returns the compiled DHARTI native ABI version (2 = sweep-line PCI, SHA-256 chain,
 * Sec 30(3) land-only interest, strict gate bitmask, dual-act legal compliance).
 */
DHARTI_EXPORT int dharti_core_abi_version(void);

#ifdef __cplusplus
}
#endif

#endif // DHARTI_C_API_H
