#pragma once
#include "rack.hpp"
#include "../dsp_core/peak_fir.hpp"

namespace sillon {
// Two reconstruction windows cover both common resamplers and peaks near
// Nyquist. Both detectors read the same mirrored history without allocation.
struct Peak8 {
    static constexpr int radius=64;
    double shortFir[3][32]{}, fine[7][2*radius]{};
    Pair history[4*radius]{};
    int pos=0;
    void prepare() noexcept {
        pos=0;
        for(auto& x:history)x={};
        rdu::peak::design(shortFir);
        rdu::peak::design(fine);
    }
    template<int phases,int taps>
    double detect(const double (&fir)[phases][taps]) const noexcept {
        Pair y[phases]{};
        for(int j=0;j<taps;++j){
            const auto x=history[pos+j];
            for(int k=0;k<phases;++k)y[k]=y[k]+x*fir[k][j];
        }
        double p=0;
        for(const auto& v:y)p=std::max(p,v.peak());
        const int centre=pos+taps/2;
        const double adjacent=std::max(history[centre].peak(),history[centre-1].peak());
        // Extra margin only on the part that exceeds both adjacent samples.
        return p+.10*std::max(0.,p-adjacent);
    }
    double tick(Pair x) noexcept {
        pos=(pos+2*radius-1)%(2*radius);
        history[pos]=history[pos+2*radius]=x;
        return std::max({history[pos+16].peak(),detect(shortFir),detect(fine)});
    }
};
inline int delaySamples(double rate) noexcept {return 60+int(std::round(.010*rate));}
struct ServerRack {
    Rack rack;
    Peak8 detector;
    struct Slot { Pair signal; bool dry=false; };
    Slot line[2048]{};
    int head=0,delay=0,window=0;
    double previousMin=1,currentMin=1;
    double gain=1,goal=1,slope=0,release=0;
    bool prepare(unsigned long sr) noexcept {
        if(sr<22050 || sr>192000 || !rack.prepare(sr))return false;
        detector.prepare();
        for(auto& slot:line)slot={};
        delay=delaySamples(sr);
        head=window=0;
        previousMin=currentMin=gain=goal=1;
        slope=0;
        release=rack.time(95);
        return true;
    }
    // Same five musical stages as the VST. The server replaces its sample
    // limiter with linked L/R gain and keeps the delay even in bypass.
    Pair tick(Pair x,const Values& settings) noexcept {
        auto v=settings;
        v[OutOn]=0;
        Pair y=rack.tick(x,v);
        const bool dry=settings[Bypass]>=.5 || settings[OutOn]<.5;
        if(!dry)y=y*std::exp2(plain(Trim,rack.p[Trim])/6.02059991328);
        line[head]={y,dry};
        const auto output=line[(head+2048-delay)&2047];
        head=(head+1)&2047;
        const double peak=detector.tick(y);
        // Reserve headroom for differences between reconstruction filters.
        const double cap=std::exp2((std::min(-2.,plain(Ceiling,settings[Ceiling]))-.35)/6.02059991328);
        // Two contiguous minima cover all queued peaks without a variable-time
        // search. A sustained over-threshold signal cannot hold an older, louder
        // peak indefinitely. A full window always spans the output delay.
        if(window==delay+32){
            previousMin=currentMin;
            currentMin=1;
            window=0;
        }
        ++window;
        const double required=peak>cap?cap/peak:1.;
        currentMin=std::min(currentMin,required);
        if(required<gain){
            // Reach the target before the longest detector's centre leaves the delay.
            const int advance=delay-Peak8::radius-16;
            goal=std::min(goal,required);
            slope=std::max(slope,(gain-required)/advance);
        }
        if(gain>goal){
            gain=std::max(goal,gain-slope);
            if(gain==goal)slope=0;
        }else{
            const double limit=std::min(previousMin,currentMin);
            gain=std::min(limit,gain+release*(1-gain));
            goal=gain;
        }
        if(output.dry)return output.signal;
        if(output.signal.peak()*gain>cap){
            gain=cap/output.signal.peak();
            goal=std::min(goal,gain);
            currentMin=std::min(currentMin,gain);
        }
        return output.signal*gain;
    }
};
}
