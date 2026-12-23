#ifndef DHARTI_SERVICES_NYAYABOT_ENGINE_HPP
#define DHARTI_SERVICES_NYAYABOT_ENGINE_HPP

#include <string>

namespace dharti {
namespace services {

enum class LegalTemplateType {
    SEC15_OBJECTION = 1,       // RFCTLARR 2013 Section 15 (60 days)
    SEC64_ENHANCEMENT = 2,     // RFCTLARR 2013 Section 64 (42 days / 6 weeks to LARRA)
    ART226_WRIT_STAY = 3,      // Constitution Art 226/300A writ
    SEC76_APPORTIONMENT = 4,   // RFCTLARR 2013 Section 76/77(2) civil reference
    NH_SEC3C_OBJECTION = 5,    // NH Act 1956 Section 3C (21 days)
    NH_SEC3G5_ARBITRATION = 6, // NH Act 1956 Section 3G(5) arbitration
    NH_SEC3H_DEPOSIT_DISPUTE = 7 // NH Act 1956 Section 3H(3)/(4) deposit/apportionment
};

struct LegalComplianceInput {
    int template_type{1}; // 1 to 7
    int days_since_notification{0};
    int days_since_award{0};
    double circle_rate{0.0};
    double claimed_market_rate{0.0};
    double awarded_solatium_percent{100.0};
    double awarded_interest_percent{12.0};
    bool is_multi_crop_irrigated{false};
    bool compensation_fully_deposited{true};
};

struct LegalComplianceResult {
    bool limitation_compliant{true};
    int limitation_days_remaining{0};
    bool solatium_compliant{true};
    double solatium_deficit_percent{0.0};
    bool interest_compliant{true};
    double interest_deficit_percent{0.0};
    bool sec10_multi_crop_bar_active{false};
    bool sec38_possession_embargo_active{false};
    double statutory_compliance_score{100.0};
    std::string primary_statutory_citation;
    std::string primary_grounds_summary;
    std::string audit_digest;
};

class NyayaBotEngine {
public:
    static LegalComplianceResult audit_legal_compliance(const LegalComplianceInput& input);
};

} // namespace services
} // namespace dharti

#endif // DHARTI_SERVICES_NYAYABOT_ENGINE_HPP
