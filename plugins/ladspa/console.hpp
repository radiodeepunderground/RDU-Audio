#pragma once
#include "live.hpp"
#include "../../sillon/peak.hpp"
#include <memory>

namespace beta {
using Knobs = std::array<int,17>; // physical units in tenths
constexpr Knobs factory{260,320,360,720,440,580,380,5200,320,400,0,-20,10,10,10,10,10};
enum class Path { Dry, Sillon, Deep };
constexpr const char* names[] = {"empty","sillon","deep"};
struct Selection {
    Path path = Path::Dry;
    Knobs knobs = factory;
    bool bypass = false;
};
inline bool parseKnobs(std::istream& in, Knobs& k) {
    for (unsigned i=0;i<k.size();++i) {
        const auto& spec=sillon::specs[i];
        if (!(in>>k[i]) || k[i]<spec.low*10 || k[i]>spec.high*10 ||
            (i==sillon::Ceiling && k[i]>-20) || (i>=sillon::ToneOn && k[i]!=0 && k[i]!=10))
            return false;
    }
    return true;
}
inline sillon::Values settings(const Knobs& k) noexcept {
    auto values=sillon::defaults;
    for (unsigned i=0;i<k.size();++i) {
        const auto& spec=sillon::specs[i];
        values[i]=(k[i]*.1-spec.low)/(spec.high-spec.low);
    }
    return values;
}

// Both engines run on the original stereo pair. Align all three paths before
// switching, including dry, and never allocate or wait inside run().
struct Console {
    static_assert(std::atomic<float>::is_always_lock_free);
    sillon::ServerRack sillonRack;
    std::array<sillon::Pair,2048> delayLine{};
    int cursor=0, latency=0;
    double step=0;
    std::array<double,3> mix{1,0,0};
    std::array<std::atomic<float>,12> meters{};
    std::array<std::atomic<float>,4> attenuation{};
    std::atomic<unsigned> requested{}, acknowledged{}, blocks{};
    Selection pending{}, current{};
    Knobs saved=factory;
    unsigned applied=0;
    rdu::Frame signature{116,105,2,-6.1f,1,0,.4f,.3f,.7f,45,60,38,1,-2.7f,3,.7f,0,-18,1.5f,
                         32,160,0,0,48,0,6,-14,32,62,0,-1.5f,40,50,50,0};
    rdu::LiveProcessor deepEngine;
    const unsigned long long routeSession=deepEngine.session;

    bool prepare(unsigned long sr) {
        if (!sillonRack.prepare(sr) || !deepEngine.prepare(sr)) return false;
        latency=sillon::delaySamples(sr);
        if (latency!=deepEngine.dyn.latency()+deep::Restore::latency || latency>=2048) return false;
        step=1./(.010*sr);
        for (unsigned i=0;i<signature.size();++i) deepEngine.port[4+i]=&signature[i];
        return true;
    }
    void reset() noexcept {
        sillonRack.prepare(sillonRack.rack.rate);
        deepEngine.activate();
        delayLine.fill({});
        cursor=0;
    }
    void run(const float* l,const float* r,float* a,float* b,unsigned long n) noexcept {
        if (!n || n>INT_MAX || !a || !b) return;
        if (!l || !r) { std::fill_n(a,n,0.f); std::fill_n(b,n,0.f); return; }
        auto seq=requested.load(std::memory_order_acquire);
        if (seq!=applied) { current=pending; applied=seq; }
        auto knobs=settings(current.knobs);
        int target=current.bypass?0:static_cast<int>(current.path);
        float outL=0,outR=0;
        constexpr unsigned chunk=256;
        float left[chunk],right[chunk],dl[chunk],dr[chunk];
        auto& m=sillonRack.rack.meters;
        m={};
        auto& minimum=sillonRack.rack.minimumGain;
        minimum.fill(1.);
        double outputMinimum=1.;
        for (unsigned long pos=0;pos<n;pos+=chunk) {
            unsigned count=std::min<unsigned long>(chunk,n-pos);
            auto clean=[](float x){ return std::isfinite(x)?std::clamp(x,-16.f,16.f):0.f; };
            for (unsigned i=0;i<count;++i) {
                left[i]=clean(l[pos+i]);right[i]=clean(r[pos+i]);
            }
            deepEngine.port[0]=left;deepEngine.port[1]=right;
            deepEngine.port[2]=dl;deepEngine.port[3]=dr;
            deepEngine.run(count);
            for (unsigned i=0;i<count;++i) {
                sillon::Pair in{left[i],right[i]};
                auto dry=delayLine[cursor];
                delayLine[cursor]=in;
                if (++cursor==latency) cursor=0;
                auto wet=sillonRack.tick(in,knobs);
                outputMinimum=std::min(outputMinimum,sillonRack.gain);
                outL=std::max(outL,float(std::abs(wet.l)));
                outR=std::max(outR,float(std::abs(wet.r)));
                // Transfer a bounded weight even when another fade is still running.
                for (int j=0;j<3;++j) if (j!=target && mix[j]>0) {
                    const double part=std::min(step,mix[j]);
                    mix[j]-=part;mix[target]+=part;
                }
                if (mix[target]>.999999999) {mix={};mix[target]=1;}
                a[pos+i]=float(dry.l*mix[0]+wet.l*mix[1]+dl[i]*mix[2]);
                b[pos+i]=float(dry.r*mix[0]+wet.r*mix[1]+dr[i]*mix[2]);
            }
        }
        for (int i=0;i<5;++i) {meters[2*i].store(m[i].l);meters[2*i+1].store(m[i].r);}
        meters[10].store(outL);meters[11].store(outR);
        for(unsigned i=0;i<attenuation.size();++i){
            const double gain=i<minimum.size()?minimum[i]:outputMinimum;
            attenuation[i].store(target==int(Path::Sillon)?float(1.-gain):0.f,
                                 std::memory_order_relaxed);
        }
        blocks.fetch_add(1,std::memory_order_release);
        acknowledged.store(seq,std::memory_order_release);
    }
    bool recall();
    std::string command(const std::string& line);
    void start() { deepEngine.start([this](const std::string& line){return command(line);}); }
    ~Console() {
        deepEngine.stop=true;
        if (deepEngine.worker.joinable()) deepEngine.worker.join();
    }
};
}
