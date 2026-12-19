// SPDX-License-Identifier: GPL-3.0-only
#pragma once
#include <cmath>
#include <numbers>

namespace rdu::peak {
template<int phases, int taps>
inline void design(double (&filter)[phases][taps]) noexcept {
    // Kaiser-windowed sinc. Compute I0 by its series only in prepare().
    auto i0 = [](double x) {
        double term = 1, sum = 1;
        for (int i = 1; i <= 20; ++i) {
            term *= x * x / (4 * i * i);
            sum += term;
        }
        return sum;
    };
    for (int k = 0; k < phases; ++k) {
        double sum = 0;
        for (int j = 0; j < taps; ++j) {
            const double t = j - taps / 2 + double(k + 1) / (phases + 1);
            const double x = std::numbers::pi * t;
            const double u = 2 * t / taps;
            sum += filter[k][j] = std::sin(x) / x * i0(9 * std::sqrt(1 - u * u));
        }
        for (auto& v : filter[k])
            v /= sum;
    }
}
} // namespace rdu::peak
