#ifndef DHARTI_SERVICES_AWARD_CALCULATOR_HPP
#define DHARTI_SERVICES_AWARD_CALCULATOR_HPP

#include <string>

namespace dharti {
namespace services {

struct AwardInput {
    std::string survey_no;
    double circle_rate_sqm{0.0};
    double sale_deed_top50_avg_sqm{0.0}; // Optional Sec 26(1)(b): avg of top 50% registered sale deeds
    double area_sqm{0.0};
    double rural_factor{1.0}; // 1.0 to 2.0 based on state notification under First Schedule
    int mango_trees{0};
    double mango_rate{0.0};
    int teak_trees{0};
    double teak_rate{0.0};
    int borewells{0};
    double borewell_rate{0.0};
    double structure_value{0.0};
    int interest_months{0};          // months elapsed from Sec 11(1) prelim notice to award / possession
    double annual_interest_rate{0.12}; // 12% p.a. under Section 30(3)
    int delayed_payment_days{0};     // Optional Sec 80 delay beyond possession/award tender
};

struct AwardResult {
    double effective_market_rate_sqm{0.0}; // Sec 26: max(circle_rate, sale_deed_top50_avg)
    double base_land_value{0.0};
    double multiplied_land_value{0.0};
    double mango_trees_value{0.0};
    double teak_trees_value{0.0};
    double borewells_value{0.0};
    double total_assets_value{0.0};
    double sub_total_market_value{0.0};
    double solatium_amount{0.0};       // 100% under Section 30(1) on market value + assets
    double additional_interest{0.0};   // 12% p.a. under Section 30(3) on MARKET VALUE OF LAND (excl. assets)
    double sec80_delay_interest{0.0};  // 9% first year, 15% thereafter under Section 80
    double total_statutory_award{0.0};
    double total_crores{0.0};
};

class AwardCalculator {
public:
    // Computes reference award under RFCTLARR Act, 2013 First Schedule.
    // Note: State-specific multiplication factors, R&R Second Schedule entitlements,
    // and valuation rules must be confirmed with DoLR / CALA before legal use.
    static AwardResult calculate(const AwardInput& input);
};

} // namespace services
} // namespace dharti

#endif // DHARTI_SERVICES_AWARD_CALCULATOR_HPP
