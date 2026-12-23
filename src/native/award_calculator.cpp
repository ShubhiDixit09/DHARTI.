#include "dharti/services/award_calculator.hpp"
#include <algorithm>

namespace dharti {
namespace services {

AwardResult AwardCalculator::calculate(const AwardInput& input) {
    AwardResult res;

    // 1. Section 26(1): Higher of circle/stamp-duty rate or average of top 50% sale deeds
    double effective_rate = std::max(input.circle_rate_sqm, input.sale_deed_top50_avg_sqm);
    res.effective_market_rate_sqm = effective_rate;
    res.base_land_value = effective_rate * std::max(0.0, input.area_sqm);

    // 2. First Schedule Multiplication Factor (1.0 to 2.0 per state notification)
    double factor = input.rural_factor;
    if (factor < 1.0) factor = 1.0;
    if (factor > 2.0) factor = 2.0;
    res.multiplied_land_value = res.base_land_value * factor;

    // 3. Section 29 Standing Assets (trees, borewells, structures)
    res.mango_trees_value = static_cast<double>(std::max(0, input.mango_trees)) * input.mango_rate;
    res.teak_trees_value = static_cast<double>(std::max(0, input.teak_trees)) * input.teak_rate;
    res.borewells_value = static_cast<double>(std::max(0, input.borewells)) * input.borewell_rate;
    res.total_assets_value = res.mango_trees_value + res.teak_trees_value + res.borewells_value + std::max(0.0, input.structure_value);

    // 4. Total Market Value (Land * Factor + Standing Assets)
    res.sub_total_market_value = res.multiplied_land_value + res.total_assets_value;

    // 5. Section 30(1): 100% Solatium on total compensation (land market value + assets)
    res.solatium_amount = res.sub_total_market_value * 1.0;

    // 6. Section 30(3): 12% p.a. Additional Amount on MARKET VALUE OF LAND (excluding Sec 29 assets)
    // This fixes the earlier bug that erroneously compounded 12% onto standing structures/trees.
    double rate = (input.annual_interest_rate > 0.0) ? input.annual_interest_rate : 0.12;
    res.additional_interest = res.multiplied_land_value * rate * (static_cast<double>(std::max(0, input.interest_months)) / 12.0);

    // 7. Section 80: Statutory interest for delayed payment (9% p.a. first 365 days, 15% p.a. thereafter)
    double principal_before_delay = res.sub_total_market_value + res.solatium_amount;
    if (input.delayed_payment_days > 0) {
        int yr1_days = std::min(input.delayed_payment_days, 365);
        int extra_days = std::max(0, input.delayed_payment_days - 365);
        res.sec80_delay_interest =
            principal_before_delay * (0.09 * yr1_days / 365.0 + 0.15 * extra_days / 365.0);
    }

    // 8. Total Statutory Reference Award (excludes Second Schedule R&R entitlements)
    res.total_statutory_award = res.sub_total_market_value + res.solatium_amount + res.additional_interest + res.sec80_delay_interest;
    res.total_crores = res.total_statutory_award / 10000000.0;

    return res;
}

} // namespace services
} // namespace dharti
