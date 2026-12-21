#include "dynamics.hpp"
#include <cstdio>
#include <cstdlib>
#include <cstdint>

// Output only synthetic float PCM for the independent FFmpeg reconstruction.
int main(int argc,char** argv){
    if(argc!=4)return 2;
    const int rate=std::atoi(argv[1]), ahead=std::atoi(argv[2]), mode=std::atoi(argv[3]);
    deep::Dynamics d;
    d.prepare(rate);
    float l[128],r[128];
    std::uint32_t seed=358;
    for(int pos=0;pos<rate+4096;pos+=128){
        for(int i=0;i<128;i++){
            seed=1664525u*seed+1013904223u;
            l[i]=mode?((i%4<2)?.65f:-.65f):
                 (pos>=256 && pos<rate+256?float(seed/2147483648.-1.):0.f);
            r[i]=-.5f*l[i];
        }
        bool before=pos<5120;
        d.process(l,r,128,0,mode!=1 || !before,mode?(before?0.:-6.):-2.7,false,ahead);
        for(int i=0;i<128;i++)if(!std::isfinite(l[i]) || r[i]!=-.5f*l[i])return 3;
        if(std::fwrite(l,sizeof(float),128,stdout)!=128)return 4;
    }
}
