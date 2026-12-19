#include "console.hpp"
#include <cassert>
#include <cstdio>
#include <limits>
#include <vector>
#include <chrono>
using namespace beta;
using Audio=std::vector<float>;

// Use the combined module (including alignment buffers), not just individual stages.
static Audio render(Selection slot,rdu::Frame frame,int sr,int block,int pattern,bool inPlace=false) {
    auto h=std::make_unique<Console>();
    assert(h->prepare(sr));
    h->signature=frame;
    h->current=h->pending=slot;
    h->mix={};
    h->mix[slot.bypass?0:int(slot.path)]=1.;
    std::array<float,4096> l{},r{},a{},b{};
    unsigned seed=42;
    auto noise=[&]{seed=1664525u*seed+1013904223u;return (double(seed)/2147483648.-1);};
    int total=pattern==3?sr/5:2*sr;
    Audio result(total*2);
    for(int pos=0;pos<total;pos+=block){
        int n=std::min(block,total-pos);
        for(int i=0;i<n;++i) {
            int j=pos+i;
            double level=pattern==4?.075:pattern==1?.02:pattern==2?.18:(j<sr/3?.005:j<sr?.4:1.55);
            l[i]=float(level*(noise()+.55*std::sin(.009*j)));
            r[i]=j<sr/2?l[i]:j<sr?-l[i]:float(level*(noise()-.7*l[i]));
            if(!pattern && j>=sr){l[i]=std::clamp(l[i],-.95f,.95f);r[i]=std::clamp(r[i],-.95f,.95f);}
            if(pattern==3){
                l[i]=r[i]=j==0?.5f:j==1?NAN:j==2?INFINITY:0;
            }
        }
        float* x=inPlace?l.data():a.data(); float* y=inPlace?r.data():b.data();
        h->run(l.data(),r.data(),x,y,n);
        for(int i=0;i<n;++i){
            assert(std::isfinite(x[i])&&std::isfinite(y[i]));
            result[2*(pos+i)]=x[i];result[2*(pos+i)+1]=y[i];
        }
    }
    return result;
}
// Each stage alone on a constant plateau. The low band carries the full
// input after settling, so its effective gain can be predicted independently.
static void checkReduction(){
    for(int sr:{44100,48000,96000,192000}){
        auto h=std::make_unique<Console>();
        assert(h->prepare(sr));
        auto k=factory;
        for(int i=12;i<17;++i)k[i]=0;
        k[4]=k[6]=k[8]=1000;
        k[7]=1000;
        h->mix={0,1,0};
        std::array<float,257> x{},a{},b{};
        for(int stage=0;stage<4;++stage){
            h->reset();
            auto knobs=k;
            if(stage<3)knobs[14+stage]=10;
            h->current=h->pending={Path::Sillon,knobs};
            x.fill(stage==3?1.f:.6f);
            for(int t=0;t<sr*2;t+=int(x.size()))
                h->run(x.data(),x.data(),a.data(),b.data(),x.size());
            const double expected[]={1.-.48,1.-.72*.65,
                1.+.27-1.12*(1.-.43/(.6*2.2)),std::pow(10.,-2.35/20.)};
            const double signalGain=a.back()/x.back();
            assert(std::abs(signalGain-expected[stage])<.001);
            for(int i=0;i<4;++i){
                const double gr=h->attenuation[i].load();
                assert(std::abs(gr-(i==stage?1.-signalGain:0.))<.001);
            }
            if(sr==44100)std::printf("Sillon GR %d: %.3f dB\n",stage,-20*std::log10(signalGain));
        }
        // A smaller sustained overload must release the earlier, deeper cut.
        x.fill(.81f);
        for(int t=0;t<sr;t+=int(x.size()))
            h->run(x.data(),x.data(),a.data(),b.data(),x.size());
        assert(std::abs(a.back()-std::pow(10.,-2.35/20.))<.001);
        assert(std::abs(1.-h->attenuation[3].load()-a.back()/x.back())<.001);
        h->current.bypass=true;
        h->run(x.data(),x.data(),a.data(),b.data(),x.size());
        for(auto& gr:h->attenuation)assert(gr.load()==0);
    }
}
int main(){
    checkReduction();
    auto model=std::make_unique<Console>();
    assert(!model->prepare(0)&&!model->prepare(192001));
    for(int sr:{44100,48000,88200,96000,192000}){
        auto dry=render({},model->signature,sr,257,3);
        assert(dry.at(2*sillon::delaySamples(sr))==.5f);
        auto bypass=model->signature;bypass[5]=1;
        for(int n:{1,7,64,127,512,1024,4096}){
            assert(render({Path::Sillon,factory,true},model->signature,sr,n,3,true)==dry);
            assert(render({Path::Deep},bypass,sr,n,3,true)==dry);
        }
        for(auto path:{Path::Sillon,Path::Deep}){
            auto a=render({path},model->signature,sr,257,3);
            auto b=render({path},model->signature,sr,4096,3,true);
            assert(a==b);
            for(size_t j=0;j<a.size();j+=2)assert(a[j]==a[j+1]);
        }
        printf("%d Hz, dry/bypass exact, finite stereo, mono and block parity OK\n",sr);
    }
    int passed=0;
    for(auto path:{Path::Sillon,Path::Deep}){
        for(int i=0;i<(path==Path::Sillon?18:35);++i){
            float delta=0;
            for(int pattern=0;pattern<=4 && delta<1e-7f;++pattern){
                if(pattern==3)continue; // impulse is reserved for latency checks
                Selection base{path},next{path};
                auto a=model->signature;
                if(path==Path::Deep){
                    if(i==25||i==26)a[24]=1;
                    if(i>=30&&i<=33)a[29]=1;
                    if(i>=18&&i<=20)a[11]=95;
                    if(i==4)a[0]=150;
                }
                auto x=render(base,a,44100,257,pattern);
                for(bool high:{false,true}){
                    auto b=a;
                    if(path==Path::Deep)b[i]=high?rdu::ports[i].high:rdu::ports[i].low;
                    else if(i==17)next.bypass=true;
                    else next.knobs[i]=int(10*(high?(i==11?-2:sillon::specs[i].high):sillon::specs[i].low));
                    auto y=render(next,b,44100,257,pattern,true);
                    for(size_t j=0;j<x.size();j++)delta=std::max(delta,std::abs(x[j]-y[j]));
                    if(delta>=1e-7f)break;
                }
            }
            printf("%s %d %s max_delta=%.9g\n",names[int(path)],i,path==Path::Deep?rdu::ports[i].key:"",delta);
            if(delta>=1e-7f)++passed;
        }
    }
    printf("Affected output: %d/53 controls\n",passed);
    return passed==53?0:1;
}
