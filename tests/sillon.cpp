#include "rack.hpp"
#include <cassert>
#include <cstdio>
#include <cstring>
#include <random>
#include <limits>
using namespace sillon;
int main(int argc,char** argv){
    Values flat=defaults, dry=defaults;
    dry[Bypass]=1;
    for(int i=ToneOn;i<=OutOn;i++)flat[i]=0;
    Rack rack;
    if(argc>1){
        rack.prepare(48000);
        const auto& p=!strcmp(argv[1],"off")?flat:!strcmp(argv[1],"dry")?dry:defaults;
        float frame[2];
        while(fread(frame,sizeof frame,1,stdin)==1){
            auto y=rack.tick({frame[0],frame[1]},p);
            frame[0]=y.l;frame[1]=y.r;
            if(fwrite(frame,sizeof frame,1,stdout)!=1)return 1;
        }
        return ferror(stdin)?1:0;
    }
    assert(!rack.prepare(0) && !rack.prepare(NAN));
    static_assert(noexcept(rack.tick({},defaults)));
    const double cap=pow(10.,-1.5/20.);
    std::mt19937 gen(89);
    std::uniform_real_distribution<double> random(-2.,2.);
    for(double rate:{1234.568,12345.678,22050.,32000.,44100.,48000.,88200.,96000.,176400.,192000.,384000.,1234567.8}){
        assert(rack.prepare(rate));
        for(int i=0;i<512;i++)assert(rack.tick({},defaults).peak()==0);
        for(int i=0;i<20000;i++){
            double x=random(gen);
            auto mono=rack.tick({x,x},defaults);
            assert(mono.l==mono.r && mono.peak()<=cap+1e-12);
        }
        for(int i=0;i<20000;i++){
            auto y=rack.tick({random(gen),random(gen)},defaults);
            assert(y.peak()<=cap+1e-12 && std::isfinite(y.r));
        }
        for(int i=0;i<200;i++){
            Pair x{random(gen),random(gen)};
            auto y=rack.tick(x,dry);
            assert(x.l==y.l && x.r==y.r);
        }
        assert(std::isfinite(rack.tick({NAN,INFINITY},defaults).peak()));
    }
    puts("12 rates: silence, mono, stereo overload, sample ceiling, live bypass, invalid inputs OK");
    for(int i=ToneOn;i<=OutOn;i++){
        auto v=flat; v[i]=1;
        rack.prepare(48000);
        double diff=0;
        for(int j=0;j<48000;j++){
            Pair x{random(gen)*.6,random(gen)*.35};
            auto y=rack.tick(x,v);
            diff+=(y-x).peak();
            if(i==SpaceOn)assert(std::abs(x.l+x.r-y.l-y.r)<1e-12);
        }
        assert(diff>1);
        printf("Stage %d active, mean absolute peak change %.5f\n",i-ToneOn+1,diff/48000);
    }
    for(double hz:{40.,3000.}){
        auto v=flat;v[SpaceOn]=1;
        rack.prepare(48000);
        double input=0,output=0;
        for(int k=0;k<48000;k++){
            double m=.4*sin(k*.143),s=.08*sin(k*6.28318530718*hz/48000);
            auto y=rack.tick({m+s,m-s},v);
            if(k>10000){output+=pow((y.l-y.r)/2,2);input+=s*s;}
        }
        double db=10*log10(output/input);
        printf("Panorama: side at %.0f Hz %+.2f dB\n",hz,db);
        assert(hz==40?db< -4:db>1);
    }
    for(double amp:{.025,.85}){
        rack.prepare(48000);
        double in=0,out=0,maxPeak=0;
        for(int i=0;i<96000;i++){
            double x=amp*sin(i*6.28318530718*80/48000);
            double y=rack.tick({x,x},defaults).l;
            if(i>48000){in+=x*x;out+=y*y;maxPeak=std::max(maxPeak,std::abs(y));}
        }
        printf("80 Hz mono %.3f: gain %+.2f dB, sample peak %.2f dBFS\n",amp,10*log10(out/in),20*log10(maxPeak));
    }
}
