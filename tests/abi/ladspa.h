#pragma once
using LADSPA_Handle=void*;
using LADSPA_PortDescriptor=int;
enum {LADSPA_PORT_INPUT=1,LADSPA_PORT_OUTPUT=2,LADSPA_PORT_CONTROL=4,LADSPA_PORT_AUDIO=8,
LADSPA_HINT_BOUNDED_BELOW=1,LADSPA_HINT_BOUNDED_ABOVE=2,LADSPA_HINT_TOGGLED=4,LADSPA_HINT_INTEGER=32,
LADSPA_HINT_DEFAULT_MIDDLE=192,LADSPA_HINT_DEFAULT_HIGH=256,LADSPA_HINT_DEFAULT_MAXIMUM=320,
LADSPA_HINT_DEFAULT_0=512,LADSPA_HINT_DEFAULT_1=576,LADSPA_HINT_DEFAULT_100=640};
struct LADSPA_PortRangeHint{int HintDescriptor;float LowerBound,UpperBound;};
struct LADSPA_Descriptor{
unsigned long UniqueID;const char* Label;int Properties;const char *Name,*Maker,*Copyright;
unsigned long PortCount;const int* PortDescriptors;const char* const* PortNames;const LADSPA_PortRangeHint* PortRangeHints;void* ImplementationData;
void*(*instantiate)(const LADSPA_Descriptor*,unsigned long);
void(*connect_port)(void*,unsigned long,float*);
void(*activate)(void*);void(*run)(void*,unsigned long);void(*run_adding)(void*,unsigned long);
void(*set_run_adding_gain)(void*,float);void(*deactivate)(void*);void(*cleanup)(void*);
};
using LADSPA_Descriptor_Function=const LADSPA_Descriptor*(*)(unsigned long);
