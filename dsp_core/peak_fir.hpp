// SPDX-License-Identifier: GPL-3.0-only
#pragma once
#include <algorithm>
#include <array>
#include <cmath>
#include <numbers>

namespace rdu::peak {
// Taps are contiguous groups of phases, in the order used by detect().
template<int taps, int phases>
inline void design(double (&filter)[taps][phases]) noexcept {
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
            sum += filter[j][k] = std::sin(x) / x * i0(9 * std::sqrt(1 - u * u));
        }
        for (auto& row : filter)
            row[k] /= sum;
    }
}

// A complete window of exact zeros has zero response in every phase.
// Keep writing the history and advancing the limiter during silence.
template<int taps>
struct Silence {
    int remaining = 0;
    bool push(double left, double right) noexcept {
        if (left != 0 || right != 0)
            remaining = taps;
        else if (remaining)
            --remaining;
        return remaining == 0;
    }
};

// Vectorise across channels only. Each phase still sums taps in ascending
// index order, with independent multiplies and adds (-ffp-contract=off).
template<int taps, int phases, class History>
inline double detect(const double (&fir)[taps][phases], History sample, double reserve) noexcept {
#if (defined(__GNUC__) || defined(__clang__)) && !defined(RDU_SCALAR_FIR)
    using Stereo = double __attribute__((vector_size(16)));
#else
    using Stereo = std::array<double, 2>;
#endif
    Stereo sums[phases]{};
    for (int j = 0; j < taps; ++j) {
        const auto x = sample(j);
#if defined(__GNUC__) && !defined(__clang__)
#pragma GCC unroll 8
#endif
        for (int k = 0; k < phases; ++k) {
#if (defined(__GNUC__) || defined(__clang__)) && !defined(RDU_SCALAR_FIR)
            sums[k] += Stereo{x.l, x.r} * fir[j][k];
#else
            sums[k][0] += x.l * fir[j][k];
            sums[k][1] += x.r * fir[j][k];
#endif
        }
    }
    double p = 0;
    for (const auto& y : sums)
        p = std::max({p, std::abs(y[0]), std::abs(y[1])});
    // Reserve headroom only on the part above both adjacent samples.
    auto peak = [](auto x) { return std::max(std::abs(x.l), std::abs(x.r)); };
    const double adjacent = std::max(peak(sample(taps / 2)), peak(sample(taps / 2 - 1)));
    return p + reserve * std::max(0., p - adjacent);
}
} // namespace rdu::peak
