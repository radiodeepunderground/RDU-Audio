// SPDX-License-Identifier: GPL-3.0-only
#include "peak.hpp"
#include <cassert>
#include <cstdio>
#include <cstdint>

// Independent scalar accumulation, one phase and channel at a time.
template<int taps, int phases>
static double reference(const double (&fir)[taps][phases], const sillon::Pair* x) {
    double p=0;
    for(int k=0;k<phases;++k){
        double left=0,right=0;
        for(int j=0;j<taps;++j){
            left+=x[j].l*fir[j][k];
            right+=x[j].r*fir[j][k];
        }
        p=std::max({p,std::abs(left),std::abs(right)});
    }
    const double adjacent=std::max(x[taps/2].peak(),x[taps/2-1].peak());
    return p+.10*std::max(0.,p-adjacent);
}

int main(){
    sillon::Peak8 peak;
    peak.prepare();
    std::uint32_t seed=42;
    auto noise=[&]{seed=1664525u*seed+1013904223u;return seed/2147483648.-1.;};
    sillon::Pair history[128]{};
    for(int i=0;i<16384;++i){
        if(i==8191){
            peak.reset();
            for(auto& x:history)x={};
        }
        sillon::Pair in{};
        if(i%1024==0)in={0,-1};
        if(i%1024==256)in={1,0};
        if(i%1024>512)in={noise(),noise()};
        std::copy_backward(history,history+127,history+128);
        history[0]=in;
        double expected=std::max({history[16].peak(),reference(peak.shortFir,history),
                                  reference(peak.fine,history)});
        assert(peak.tick(in)==expected);
    }
    // A reactivation must clear all state but retain the designed filters.
    sillon::ServerRack used,fresh;
    assert(used.prepare(48000)&&fresh.prepare(48000));
    for(int i=0;i<4096;++i)used.tick({noise(),noise()},sillon::defaults);
    used.reset();
    for(int i=0;i<4096;++i){
        sillon::Pair x{noise(),noise()};
        auto a=used.tick(x,sillon::defaults),b=fresh.tick(x,sillon::defaults);
        assert(a.l==b.l && a.r==b.r && used.gain==fresh.gain);
    }
    puts("PASS scalar FIR parity, silence, impulses, wrap and server reset");
}
