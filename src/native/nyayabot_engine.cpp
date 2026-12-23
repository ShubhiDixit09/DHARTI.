#include "dharti/services/nyayabot_engine.hpp"
#include "dharti/utils/sha256.hpp"
#include <cmath>
#include <sstream>
#include <iomanip>
#include <algorithm>

namespace dharti {
namespace services {

LegalComplianceResult NyayaBotEngine::audit_legal_compliance(const LegalComplianceInput& in) {
    LegalComplianceResult res;
    double score = 100.0;

    // 1. Act-specific Statutory Limitation Period Checking
    // Explicitly distinguishes RFCTLARR Act 2013 from National Highways Act 1956.
    if (in.template_type == 1) { // RFCTLARR Section 15(1) Objection
        constexpr int LIMITATION_DAYS = 60;
        res.limitation_days_remaining = LIMITATION_DAYS - in.days_since_notification;
        res.limitation_compliant = (res.limitation_days_remaining >= 0);
        if (!res.limitation_compliant) score -= 35.0;
        res.primary_statutory_citation = "RFCTLARR Act, 2013: Section 15(1) & (2) [Drafting aid - review with DLSA/counsel]";
        res.primary_grounds_summary = "Statutory objection to Section 11 preliminary notification (60-day window).";
    } else if (in.template_type == 2) { // RFCTLARR Section 64 Reference
        constexpr int LIMITATION_DAYS = 42; // 6 weeks under Section 64(2)
        res.limitation_days_remaining = LIMITATION_DAYS - in.days_since_award;
        res.limitation_compliant = (res.limitation_days_remaining >= 0);
        if (!res.limitation_compliant) score -= 35.0;
        res.primary_statutory_citation = "RFCTLARR Act, 2013: Section 64 r/w Sections 26, 29 & 30 [Drafting aid - review with DLSA/counsel]";
        res.primary_grounds_summary = "Reference application to LARR Authority for market valuation enhancement (6-week window).";
    } else if (in.template_type == 3) { // Article 226 High Court Writ
        res.limitation_compliant = true;
        res.limitation_days_remaining = 999;
        res.primary_statutory_citation = "Constitution of India: Articles 226 & 300A [Drafting aid - review with advocate]";
        res.primary_grounds_summary = "Constitutional writ reference regarding dispossession prior to statutory deposit.";
    } else if (in.template_type == 5) { // NH Act 1956 Section 3C Objection (21 days!)
        constexpr int LIMITATION_DAYS = 21;
        res.limitation_days_remaining = LIMITATION_DAYS - in.days_since_notification;
        res.limitation_compliant = (res.limitation_days_remaining >= 0);
        if (!res.limitation_compliant) score -= 35.0;
        res.primary_statutory_citation = "National Highways Act, 1956: Section 3C(1) [Drafting aid - review with DLSA/counsel]";
        res.primary_grounds_summary = "Objection to Section 3A highway acquisition notification (strict 21-day window before CALA).";
    } else if (in.template_type == 6) { // NH Act 1956 Section 3G(5) Arbitration
        constexpr int LIMITATION_DAYS = 1095; // Limitation Act Art 137 (3 yrs) - verify case-specific rule
        res.limitation_days_remaining = LIMITATION_DAYS - in.days_since_award;
        res.limitation_compliant = (res.limitation_days_remaining >= 0);
        if (!res.limitation_compliant) score -= 35.0;
        res.primary_statutory_citation = "National Highways Act, 1956: Section 3G(5) r/w Arbitration & Conciliation Act, 1996";
        res.primary_grounds_summary = "Compensation enhancement claim before Central Government-appointed Arbitrator (not LARRA).";
    } else if (in.template_type == 7) { // NH Act 1956 Section 3H(3)/(4) Escrow/Apportionment
        res.limitation_compliant = true;
        res.limitation_days_remaining = 999;
        res.primary_statutory_citation = "National Highways Act, 1956: Section 3H(3) & (4) [Drafting aid - review with DLSA/counsel]";
        res.primary_grounds_summary = "Dispute over entitlement/apportionment of deposited compensation before Principal Civil Court.";
    } else { // RFCTLARR Section 76 Apportionment Reference
        res.limitation_compliant = true;
        res.limitation_days_remaining = 999;
        res.primary_statutory_citation = "RFCTLARR Act, 2013: Section 76 & Section 77(2) [Drafting aid - review with DLSA/counsel]";
        res.primary_grounds_summary = "Reference to Principal Civil Court on co-sharer title dispute and apportionment.";
    }

    // 2. Solatium Integrity Check (100% mandated by RFCTLARR First Schedule / extended to NH Act since 01.01.2015)
    if (in.awarded_solatium_percent < 99.99) {
        res.solatium_compliant = false;
        res.solatium_deficit_percent = 100.0 - in.awarded_solatium_percent;
        score -= 25.0;
    } else {
        res.solatium_compliant = true;
        res.solatium_deficit_percent = 0.0;
    }

    // 3. Statutory Additional Amount Check (12% p.a. on market value of land)
    if (in.awarded_interest_percent < 11.99) {
        res.interest_compliant = false;
        res.interest_deficit_percent = 12.0 - in.awarded_interest_percent;
        score -= 15.0;
    } else {
        res.interest_compliant = true;
        res.interest_deficit_percent = 0.0;
    }

    // 4. Section 10 Multi-Crop Bar (RFCTLARR Act only; exempted in certain NH Act projects)
    if (in.is_multi_crop_irrigated && in.template_type != 5 && in.template_type != 6 && in.template_type != 7) {
        res.sec10_multi_crop_bar_active = true;
    }

    // 5. Section 38 / NH Act 3H(1) Mandatory Compensation Deposit Check
    if (!in.compensation_fully_deposited) {
        res.sec38_possession_embargo_active = true;
    }

    res.statutory_compliance_score = std::max(0.0, score);

    std::stringstream ss;
    ss << in.template_type << "|"
       << in.days_since_notification << "|"
       << in.days_since_award << "|"
       << std::fixed << std::setprecision(2) << in.circle_rate << "|"
       << in.claimed_market_rate << "|"
       << (res.limitation_compliant ? "LIMITATION_OK" : "LIMITATION_BARRED") << "|"
       << (res.solatium_compliant ? "SOLATIUM_OK" : "SOLATIUM_DEFICIT") << "|"
       << std::fixed << std::setprecision(1) << res.statutory_compliance_score;

    res.audit_digest = utils::SHA256::hash_string(ss.str());
    return res;
}

} // namespace services
} // namespace dharti
