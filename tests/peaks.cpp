// SPDX-License-Identifier: GPL-3.0-only
#include "dynamics.hpp"
#include "peak.hpp"
#include <cassert>
#include <cstdint>
#include <cstdio>
#include <cstdlib>

int main(int argc, char** argv) {
    assert(argc == 3);
    const int rate = std::atoi(argv[1]);
    const int ahead = std::atoi(argv[2]);
    // Negative arguments exercise Sillon's permanent output protection.
    sillon::ServerRack rack;
    auto controls=sillon::defaults;
    for(int i=sillon::ToneOn;i<=sillon::SixOn;++i) controls[i]=0;
    controls[sillon::Ceiling]=(ahead+6.)/6.;
    deep::Dynamics d;
    d.prepare(rate);
    // Keep silent handles so resamplers see both ends of each transient.
    for (std::uint32_t seed : {1u, 17u, 42u, 358u, 19u}) {
        d.reset();
        if (ahead<0) assert(rack.prepare(rate));
        float left[257], right[257];
        for (int start = 0; start < rate + 2048; start += 257) {
            for (int i = 0; i < 257; ++i) {
                const int t = start + i;
                seed = 1664525u * seed + 1013904223u;
                left[i] = t >= 256 && t < rate + 256 ? float(seed / 2147483648. - 1.) : 0;
                right[i] = -.5f * left[i];
            }
            if (ahead<0) {
                for (int i=0;i<257;++i) {
                    const auto y=rack.tick({left[i],right[i]},controls);
                    left[i]=float(y.l);
                    right[i]=float(y.r);
                }
            } else {
                d.process(left, right, 257, 0, true, -2.7, false, ahead);
            }
            for (int i = 0; i < 257; ++i)
                assert(std::isfinite(left[i]) && right[i] == -.5f * left[i]);
            if (std::fwrite(left, sizeof(float), 257, stdout) != 257)
                return 1;
        }
    }
}
