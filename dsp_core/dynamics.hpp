// SPDX-License-Identifier: GPL-3.0-only
#pragma once
#include "peak_fir.hpp"
#include <algorithm>
#include <cmath>
#include <numbers>
namespace deep {
// Linked stereo dynamics. Fixed delay even on dry paths for host compensation.
class Dynamics {
    struct Frame {
        double l = 0, r = 0;
    };
    static constexpr int size = 2048;
    int delay = 492;
    double sampleRate = 48000;
    struct Event {
        double value = 0;
        int advance = 0;
    };
    Event pending[size]{};
    Frame line[size]{}, low{}, body{};
    // Keep an independent, latency-matched copy of the input. The wet path
    // stays primed even in bypass so neither transition releases queued peaks.
    Frame dry[size]{};
    double wet = 1, fadeStep = 0, outputGain = 1;
    int head = 0, hold = 0;
    double env[3]{}, fir[3][32]{}, gain = 1, goal = 1, slope = 0, amount = 0;
    // The early detector preserves the full lookahead. A second, longer
    // interpolation catches peaks near Nyquist before the same delay expires.
    static constexpr int radius = 64;
    double fine[7][radius * 2]{};
    double bandGain[size]{}, compressor = 1;
    double envelope[size]{};
    double attack = 0, release = 0, smooth = 0, lo = 0, hi = 0;
    bool first = true;
    int transition = 0;
    double previousCeiling = 0;
    static double clean(double x) noexcept { return std::abs(x) < 1e-28 ? 0 : x; }
    static Frame split(Frame x, Frame& s, double k) noexcept {
        s.l = clean(s.l + k * (x.l - s.l));
        s.r = clean(s.r + k * (x.r - s.r));
        return s;
    }
    static double peak(Frame x) noexcept { return std::max(std::abs(x.l), std::abs(x.r)); }
    template<int phases, int taps>
    double detect(const double (&filter)[phases][taps], double reserve) const noexcept {
        Frame y[phases]{};
        for (int j = 0; j < taps; ++j) {
            const auto x = line[(head + size - j) % size];
            for (int k = 0; k < phases; ++k) {
                y[k].l += filter[k][j] * x.l;
                y[k].r += filter[k][j] * x.r;
            }
        }
        double p = 0;
        for (const auto& f : y)
            p = std::max(p, peak(f));
        // Allow for differences between reconstruction filters. At very short
        // lookahead the gain can also change inside the FIR window.
        // Reserve headroom only for the excess between sample instants.
        const int at = (head + size - taps / 2) % size;
        const double adjacent = std::max(peak(line[at]), peak(line[(at + 1) % size]));
        return p + reserve * std::max(0., p - adjacent);
    }
    void schedule(double detected, int centre, int advance) noexcept {
        auto& slot = pending[(head + delay - centre - advance) % size];
        slot.value = std::max(slot.value, detected);
        // Reach the target before the peak's neighbouring samples leave the delay.
        const int ramp = advance - 4 + 1;
        slot.advance = slot.advance ? std::min(slot.advance, ramp) : ramp;
    }

  public:
    double limiterGain() const noexcept { return 1. + wet * (gain - 1.); }
    // Strongest band after parallel mixing, aligned to the output sample.
    double compressorGain() const noexcept { return 1. + wet * (compressor - 1.); }
    int latency() const noexcept { return delay; }
    void reset() noexcept {
        for (auto& x : line)
            x = {};
        for (auto& x : dry)
            x = {};
        for (auto& x : env)
            x = 0;
        for (auto& event : pending)
            event = {};
        compressor = 1;
        for (auto& p : envelope)
            p = 0;
        for (auto& g : bandGain)
            g = 1;
        head = hold = 0;
        low = body = {};
        gain = goal = 1;
        slope = 0;
        amount = 0;
        first = true;
        transition = 0;
        previousCeiling = 0;
    }
    void prepare(double rate) noexcept {
        reset();
        sampleRate = std::clamp(rate, 8000., 192000.);
        fadeStep = 1. / std::round(sampleRate * .005);
        delay = 12 + int(std::round(sampleRate * .010));
        auto pole = [&](double hz) { return -std::expm1(-hz / rate); };
        lo = pole(2 * std::numbers::pi * 180);
        hi = pole(2 * std::numbers::pi * 4200);
        attack = pole(1 / .012);
        release = pole(1 / .18);
        smooth = pole(100);
        rdu::peak::design(fir);
        rdu::peak::design(fine);
    }
    void process(float* l, float* r, int n, double compression, bool limit, double ceilingDb,
                 bool bypass, double lookaheadMs = 3, double thresholdDb = -18, double ratio = 2,
                 double attackMs = 12, double releaseMs = 180, double lowMix = 0, double highMix = 0,
                 double outputDb = 0, const float* originalL = nullptr, const float* originalR = nullptr,
                 int upstreamDelay = 0) noexcept {
        if (n <= 0)
            return;
        const double trim = std::pow(10., outputDb / 20);
        const int dryDelay = delay + std::clamp(upstreamDelay, 0, size - 1 - delay);
        const double targetWet = bypass ? 0. : 1.;
        const double threshold = std::pow(10., thresholdDb / 20.);
        const double attackK = -std::expm1(-1000 / (sampleRate * attackMs));
        const double releaseK = -std::expm1(-1000 / (sampleRate * releaseMs));
        const int ahead = int(std::round(sampleRate * .001 * std::clamp(lookaheadMs, 0., 10.)));
        const double ceiling = std::pow(10., (ceilingDb - .15) / 20.);
        const int early = std::max(ahead, 8);
        const double reserve = .10 + .08 * std::max(0., 1. - early / double(radius));
        double target = compression;
        // Allow 0.3 dB for interpolation across an abrupt change of gain.
        if (!first && limit && ceiling < previousCeiling)
            transition = radius;
        previousCeiling = limit ? ceiling : 2.;
        if (first) {
            amount = target;
            wet = targetWet;
            outputGain = trim;
            first = false;
        }
        for (int i = 0; i < n; i++) {
            Frame x{l[i], r[i]};
            auto safe = [](double v) { return std::isfinite(v) ? std::clamp(v, -16., 16.) : 0.; };
            dry[head] = {safe(originalL ? originalL[i] : x.l), safe(originalR ? originalR[i] : x.r)};
            const Frame direct = dry[(head + size - dryDelay) % size];
            Frame a = split(x, low, lo), b = split(x, body, hi);
            Frame bands[] = {a, {b.l - a.l, b.r - a.r}, {x.l - b.l, x.r - b.r}};
            amount = clean(amount + smooth * (target - amount));
            bandGain[head] = 1;
            for (int j = 0; j < 3; j++) {
                double p = peak(bands[j]);
                env[j] = clean(env[j] + (p > env[j] ? attackK : releaseK) * (p - env[j]));
                // Band mix supplements the global parallel compression.
                double mix = amount + (1 - amount) * (j == 0 ? lowMix : j == 2 ? highMix : 0);
                if (env[j] > threshold && mix > 0) {
                    double delta = mix * (std::pow(threshold / env[j], 1 - 1 / ratio) - 1);
                    bandGain[head] = std::min(bandGain[head], 1 + delta);
                    x.l += bands[j].l * delta;
                    x.r += bands[j].r * delta;
                }
            }
            // Output trim follows compression but never bypasses peak protection.
            outputGain += smooth * (trim - outputGain);
            line[head] = {x.l * outputGain, x.r * outputGain};
            // Keep the delayed true-peak estimate valid across live enable
            // and ceiling changes, even when the detectors ran before the edit.
            const double high = detect(fine, reserve);
            envelope[(head + size - radius) % size] = high;
            schedule(peak(line[(head + size - 12) % size]), 12, early);
            schedule(detect(fir, reserve), 16, std::min(early, delay - 16));
            schedule(high, radius, std::min(early, delay - radius));
            auto event = pending[head];
            pending[head] = {};
            if (limit) {
                double required = event.value > ceiling ? ceiling / event.value : 1.;
                if (required < 1.) {
                    hold = std::max(hold, event.advance + 24);
                    goal = std::min(goal, required);
                    slope = std::max(slope, (gain - required) / event.advance);
                }
                if (gain > goal) {
                    gain = std::max(goal, gain - slope);
                    if (gain == goal)
                        slope = 0;
                } else if (hold > 0)
                    --hold;
                else {
                    gain += release * (1 - gain);
                    goal = gain;
                }
            } else {
                gain = goal = 1;
                slope = 0;
                hold = 0;
            }
            compressor = bandGain[(head + size - delay) % size];
            auto delayed = line[(head + size - delay) % size];
            // Also cover samples already in the delay when the limiter was
            // enabled or its ceiling lowered after detection.
            const int out = (head + size - delay) % size;
            double bound = std::max({peak(delayed), envelope[out], envelope[(out + size - 1) % size]});
            if (transition > 0) {
                bound *= 1.03514216668;
                --transition;
            }
            if (limit && bound * gain > ceiling) {
                gain = ceiling / bound;
                goal = std::min(goal, gain);
                hold = std::max(hold, 24);
            }
            head = (head + 1) % size;
            wet += std::clamp(targetWet - wet, -fadeStep, fadeStep);
            l[i] = float(wet * delayed.l * gain + (1 - wet) * direct.l);
            r[i] = float(wet * delayed.r * gain + (1 - wet) * direct.r);
        }
    }
};
} // namespace deep
