#pragma once
#include <algorithm>
#include <array>
#include <cmath>

namespace sillon {
enum Control {
    Body, Air, Width, Anchor, Density, Punch, Level, Recovery, Focus, Relief,
    Trim, Ceiling, ToneOn, SpaceOn, FourOn, TwoOn, SixOn, OutOn, Bypass, Count
};
struct Spec { const char16_t* name; double low, high, initial; const char16_t* unit; };
constexpr Spec specs[] = {
    {u"Corps",0,100,26,u"%"}, {u"Air",0,100,32,u"%"},
    {u"Largeur",0,100,36,u"%"}, {u"Ancrage",0,100,72,u"%"},
    {u"Densité",0,100,44,u"%"}, {u"Impact",0,100,58,u"%"},
    {u"Niveau",0,100,38,u"%"}, {u"Retour",100,1200,520,u"ms"},
    {u"Intensité",0,100,32,u"%"}, {u"Relief",0,100,40,u"%"},
    {u"Gain",-12,6,0,u"dB"}, {u"Plafond",-6,0,-1.5,u"dBFS"},
    {u"Contour",0,1,1,nullptr}, {u"Panorama",0,1,1,nullptr},
    {u"Prisme",0,1,1,nullptr}, {u"Régie",0,1,1,nullptr},
    {u"Modulation",0,1,1,nullptr}, {u"Sortie",0,1,1,nullptr},
    {u"Bypass",0,1,0,nullptr}
};
static_assert(std::size(specs)==Count);
using Values=std::array<double,Count>;
constexpr Values defaults=[]{
    Values p{};
    for(int i=0;i<Count;i++) p[i]=(specs[i].initial-specs[i].low)/(specs[i].high-specs[i].low);
    return p;
}();
constexpr double plain(int i,double n){return specs[i].low+n*(specs[i].high-specs[i].low);}
struct Pair {
    double l=0,r=0;
    Pair operator+(Pair x)const noexcept{return {l+x.l,r+x.r};}
    Pair operator-(Pair x)const noexcept{return {l-x.l,r-x.r};}
    Pair operator*(double k)const noexcept{return {l*k,r*k};}
    double peak()const noexcept{return std::max(std::abs(l),std::abs(r));}
};
inline double follow(double old,double x,double speed) noexcept {
    const double y=old+(x-old)*speed;
    return std::abs(y)<1e-25 ? 0 : y;
}
struct Low {
    Pair z{};
    Pair operator()(Pair x,double k) noexcept {
        return z={follow(z.l,x.l,k),follow(z.r,x.r,k)};
    }
};
// Adjacent differences telescope to the undelayed input at unit gain.
template<size_t N> struct Split {
    std::array<Low,N-1> lp{};
    std::array<double,N-1> pole{};
    void prepare(double rate,std::array<double,N-1> hz) noexcept {
        for(size_t i=0;i<N-1;i++) pole[i]=-std::expm1(-6.28318530718*hz[i]/rate);
    }
    std::array<Pair,N> operator()(Pair x) noexcept {
        std::array<Pair,N> b{};
        Pair prev{};
        for(size_t i=0;i<N-1;i++){
            const Pair v=lp[i](x,pole[i]);
            b[i]=v-prev;
            prev=v;
        }
        b[N-1]=x-prev;
        return b;
    }
};
struct Rack {
    Values p=defaults;
    bool first=true;
    double rate=48000, smooth{}, fast{}, slow{}, rms{}, attack{}, release{}, sidePole{};
    double midPower{},sidePower{},guard=1;
    Split<3> tone;
    Low bass;
    Split<4> prism;
    Split<2> ride;
    Split<6> limit;
    std::array<double,4> energy{}, color{};
    std::array<double,2> power{}, gain{};
    std::array<double,6> peaks{};
    // Minimum effective coefficient per block, after each stage's wet mix.
    std::array<double,3> minimumGain{1,1,1};
    void track(int index,double delta) noexcept {
        minimumGain[index]=std::min(minimumGain[index],1.+p[FourOn+index]*delta);
    }
    double safety=1;
    std::array<Pair,6> meters{};
    double time(double ms)const noexcept{return -std::expm1(-1000/(ms*rate));}
    bool prepare(double sr) noexcept {
        if(!(sr>=1000 && sr<=1536000))return false;
        *this=Rack{};
        rate=sr;
        smooth=time(5); fast=time(1.6); slow=time(110); rms=time(32);
        attack=time(17); release=time(74);
        // Keep crossover ratios intact on low-rate analysis buses.
        double filterRate=std::max(22050.,rate);
        sidePole=-std::expm1(-6.28318530718*125/filterRate);
        tone.prepare(filterRate,{116,5100});
        prism.prepare(filterRate,{145,920,4200});
        ride.prepare(filterRate,{200});
        limit.prepare(filterRate,{145,360,850,2050,5300});
        return true;
    }
    Pair contour(Pair x) noexcept {
        auto b=tone(x);
        return x+b[0]*(.34*p[Body])+b[2]*(.36*p[Air]);
    }
    Pair panorama(Pair x) noexcept {
        double m=(x.l+x.r)*.5,s=(x.l-x.r)*.5;
        double low=bass({s,0},sidePole).l;
        midPower=follow(midPower,m*m,rms);
        sidePower=follow(sidePower,s*s,rms);
        // Stop adding width when the side channel already dominates.
        double room=std::clamp((midPower-sidePower)/(midPower+sidePower+1e-15),0.,1.);
        guard=follow(guard,room,room<guard?fast:slow);
        double delta=(s-low)*(.58*p[Width]*guard)-low*p[Anchor];
        return {x.l+delta,x.r-delta};
    }
    Pair four(Pair x) noexcept {
        constexpr double ref[]={.135,.088,.054,.03};
        auto b=prism(x);
        Pair y=x;
        for(int i=0;i<4;i++){
            double a=b[i].peak();
            energy[i]=follow(energy[i],a*a,rms);
            double e=std::sqrt(energy[i]);
            // Gated gain riding; do not bring quiet tails up indefinitely.
            double target=std::clamp((ref[i]-e)/(ref[i]+e),-.48,.55)
                         *std::clamp((e-.0015)/.009,0.,1.);
            color[i]=follow(color[i],target,target<color[i]?fast+(attack-fast)*p[Punch]:slow);
            const double delta=color[i]*p[Density];
            track(0,delta);
            y=y+b[i]*delta;
        }
        return y;
    }
    Pair two(Pair x) noexcept {
        auto b=ride(x);
        double target[2];
        for(int i=0;i<2;++i){
            const double a=b[i].peak();
            power[i]=follow(power[i],a*a,attack);
            const double e=std::sqrt(power[i]);
            target[i]=std::clamp((.16-e)/(.16+e)*1.5,-.65,1.15)*std::min(e*80.,1.);
        }
        Pair y=x;
        for(int i=0;i<2;++i){
            const double t=.72*target[i]+.28*target[1-i];
            const double relax=1000./(rate*plain(Recovery,p[Recovery]));
            gain[i]=follow(gain[i],t,t<gain[i]?attack:relax);
            const double delta=p[Level]*gain[i];
            track(1,delta);
            y=y+b[i]*delta;
        }
        return y;
    }
    Pair six(Pair x) noexcept {
        auto b=limit(x);
        constexpr double threshold[]={.43,.25,.19,.16,.13,.11};
        Pair y=x;
        for(int i=0;i<6;++i){
            double a=b[i].peak();
            peaks[i]=std::max(a,follow(peaks[i],a,release));
        }
        // Linked upper pair, to keep brilliance stable on transient material.
        const double upper=std::max(peaks[4]/threshold[4],peaks[5]/threshold[5]);
        for(int i=0;i<6;++i){
            double ratio=(i>=4?upper:peaks[i]/threshold[i])*(.9+1.3*p[Focus]);
            double reduction=1.-1./std::max(1.,ratio);
            const double delta=p[Focus]*(.27-reduction*1.12+(i>=4?.34*p[Relief]:0));
            track(2,delta);
            y=y+b[i]*delta;
        }
        return y;
    }
    Pair output(Pair x) noexcept {
        x=x*std::exp2(plain(Trim,p[Trim])/6.02059991328);
        double cap=std::exp2(plain(Ceiling,p[Ceiling])/6.02059991328);
        double a=x.peak();
        safety=std::min(cap/std::max(a,cap),follow(safety,1.,release));
        return x*safety;
    }
    Pair stage(int i,Pair dry,Pair wet) noexcept {
        double w=p[ToneOn+i];
        Pair y=w==0?dry:(w==1?wet:dry+(wet-dry)*w);
        meters[i]={std::max(meters[i].l,std::abs(y.l)),std::max(meters[i].r,std::abs(y.r))};
        return y;
    }
    // The server owns its final trim and peak protection. Keep the five
    // preceding stages and their smoothing identical in both hosts.
    template<bool standaloneOutput=true>
    Pair tick(Pair x,const Values& target) noexcept {
        for(int i=0;i<Count;++i){
            if constexpr(!standaloneOutput) {
                if(i==OutOn){p[i]=0;continue;}
            }
            double d=target[i]-p[i];
            p[i]=(first || std::abs(d)<1e-7)?target[i]:p[i]+d*smooth;
        }
        first=false;
        if(!std::isfinite(x.l))x.l=0;
        if(!std::isfinite(x.r))x.r=0;
        Pair dry=x;
        x=stage(0,x,contour(x));
        x=stage(1,x,panorama(x));
        x=stage(2,x,four(x));
        x=stage(3,x,two(x));
        x=stage(4,x,six(x));
        if constexpr(standaloneOutput) x=stage(5,x,output(x));
        else x=stage(5,x,x);
        if(target[Bypass]==1){p[Bypass]=1;return dry;}
        return p[Bypass]==0?x:x+(dry-x)*p[Bypass];
    }
};
}
