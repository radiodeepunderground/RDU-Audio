#include "console.hpp"
#include <ladspa.h>

namespace {
struct Instance {
    beta::Console engine;
    float* port[4]{};
};
const LADSPA_PortDescriptor flags[]={
    LADSPA_PORT_AUDIO|LADSPA_PORT_INPUT,LADSPA_PORT_AUDIO|LADSPA_PORT_INPUT,
    LADSPA_PORT_AUDIO|LADSPA_PORT_OUTPUT,LADSPA_PORT_AUDIO|LADSPA_PORT_OUTPUT
};
const char* names[]={"left_in","right_in","left_out","right_out"};
const LADSPA_PortRangeHint hints[4]{};
const LADSPA_Descriptor descriptor=[]{
    LADSPA_Descriptor d{};
    d.UniqueID=0x524462;
    d.Label="rdubeta";
    d.Name="RDU Audio Beta";
    d.Maker="RESONANCE DYNAMICS UNIT";
    d.Copyright="Radio Deep Underground";
    d.PortCount=4; d.PortNames=names; d.PortDescriptors=flags; d.PortRangeHints=hints;
    d.instantiate=[](const LADSPA_Descriptor*,unsigned long sr) noexcept -> LADSPA_Handle {
        try {
            auto instance=std::make_unique<Instance>();
            auto& engine=instance->engine;
            if(!engine.prepare(sr) || !engine.recall())return nullptr;
            engine.start();
            return instance.release();
        } catch(...) {return nullptr;}
    };
    d.connect_port=[](LADSPA_Handle h,unsigned long i,float* data) noexcept {
        if(i<4)static_cast<Instance*>(h)->port[i]=data;
    };
    d.activate=[](LADSPA_Handle h) noexcept {static_cast<Instance*>(h)->engine.reset();};
    d.run=[](LADSPA_Handle h,unsigned long n) noexcept {
        auto* p=static_cast<Instance*>(h);
        p->engine.run(p->port[0],p->port[1],p->port[2],p->port[3],n);
    };
    d.cleanup=[](LADSPA_Handle h) noexcept {delete static_cast<Instance*>(h);};
    return d;
}();
}
extern "C" __attribute__((visibility("default")))
const LADSPA_Descriptor* ladspa_descriptor(unsigned long n) {return n?nullptr:&descriptor;}
