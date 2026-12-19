#include "console.hpp"
#include <cassert>
#include <cstdlib>
#include <cstdio>
#include <new>
#include <chrono>
#include <cstdint>
static thread_local bool audio=false;
void* operator new(std::size_t n){
    if(audio)std::abort();
    if(auto p=std::malloc(n?n:1))return p;
    throw std::bad_alloc{};
}
void operator delete(void* p) noexcept {std::free(p);}
void operator delete(void* p,std::size_t) noexcept {std::free(p);}
int main(){
    using namespace beta;
    using clock=std::chrono::steady_clock;
    for(int sr:{44100,48000,96000,192000}){
        auto h=std::make_unique<Console>();assert(h->prepare(sr));
        std::array<float,1024> l{},r{};
        unsigned seed=42,seq=0;
        auto sample=[&](){seed=1664525u*seed+1013904223u;return (double(seed)/2147483648.-1);};
        auto start=clock::now();
        double maximum=0;
        int n=0,steps=0;
        while(n<sr*30){
            if(steps%41==0){
                h->pending.path=Path((seq/2)%3);
                h->pending.knobs[10]=int(sample()*45);
                h->pending.bypass=h->pending.path==Path::Sillon && seq%10==0;
                h->requested.store(seq+=2);
            }
            int frames=std::min(sr*30-n,steps%2?127:1024);
            for(int i=0;i<frames;++i){l[i]=sample()*.95;r[i]=sample()*.95;}
            audio=true;
            h->run(l.data(),r.data(),l.data(),r.data(),frames);
            audio=false;
            assert(h->acknowledged.load()==seq);
            for(int i=0;i<frames;++i){
                assert(std::isfinite(l[i]) && std::isfinite(r[i]));
                maximum=std::max({maximum,std::abs(double(l[i])),std::abs(double(r[i]))});
            }
            n+=frames;++steps;
        }
        auto elapsed=std::chrono::duration<double>(clock::now()-start).count();
        std::printf("Combined %d Hz: %d switches, %.2fx real time, max sample %.5f\n",sr,seq/2,30/elapsed,maximum);
        assert(maximum<=1.);
    }
}
