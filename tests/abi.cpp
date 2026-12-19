#include <ladspa.h>
#include <dlfcn.h>
#include <cstdio>
#include <cmath>
#include <cassert>
#include <array>
#include <string_view>
int main(int argc,char** argv){
    assert(argc==2);
    void* lib=dlopen(argv[1],RTLD_NOW|RTLD_LOCAL);
    if(!lib){std::fprintf(stderr,"%s\n",dlerror());return 2;}
    auto get=reinterpret_cast<LADSPA_Descriptor_Function>(dlsym(lib,"ladspa_descriptor"));
    assert(get && !get(1));
    auto d=get(0);
    assert(d && d->PortCount==4 && !d->instantiate(d,0));
    assert(d->Maker && std::string_view(d->Maker)=="RESONANCE DYNAMICS UNIT");
    assert(d->UniqueID==0x524462 && std::string_view(d->Label)=="rdubeta");
    for(auto sr:{44100,48000,96000,192000}){
        auto h=d->instantiate(d,sr);assert(h);
        std::array<float,4096> l{},r{};
        l[0]=.25;r[0]=-.5;
        d->activate(h);
        for(int i=0;i<4;i++)d->connect_port(h,i,i%2?r.data():l.data());
        d->run(h,0);d->run(h,4096);
        for(int i=0;i<4096;i++){
            const bool peak=i==60+sr/100;
            assert(l[i]==(peak?.25f:0.f)&&r[i]==(peak?-.5f:0.f));
        }
        d->cleanup(h);
    }
    dlclose(lib);
    puts("PASS dynamic loading, in-place stereo and dry latency");
}
