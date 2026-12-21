#include "console.hpp"
#include <cassert>
#include <cstdlib>
#include <iostream>

int main(int argc,char** argv){
    assert(argc==2);
    setenv("RDU_DIASTEMA_TEST_DIR",argv[1],1);
    auto h=std::make_unique<beta::Console>();
    assert(h->prepare(48000) && h->recall());
    float l[128]{},r[128]{},a[128],b[128];
    h->run(l,r,a,b,128);
    auto select="select "+std::to_string(h->routeSession)+" 0 0 deep";
    assert(h->command(select)=="offline");
    assert(h->requested.load()==0);
    std::atomic<bool> stop=false;
    std::thread audio([&]{
        while(!stop){
            h->run(l,r,a,b,128);
            usleep(2500);
        }
    });
    const auto session=h->deepEngine.session;
    std::string missing=std::string(argv[1])+"/missing";
    setenv("RDU_DIASTEMA_TEST_DIR",missing.c_str(),1);
    assert(h->command(select)=="write_failed");
    assert(h->requested.load()==0 && h->deepEngine.session==session);
    assert(h->command("slot").starts_with("empty "));
    setenv("RDU_DIASTEMA_TEST_DIR",argv[1],1);
    assert(h->command(select).starts_with("deep "));
    setenv("RDU_DIASTEMA_TEST_DIR",missing.c_str(),1);
    assert(h->command("select "+std::to_string(h->routeSession)+" 2 0 empty")=="write_failed");
    assert(h->command("slot").starts_with("deep "));
    stop=true;
    audio.join();
    setenv("RDU_DIASTEMA_TEST_DIR",argv[1],1);
    auto other=std::make_unique<beta::Console>();
    assert(other->prepare(48000) && other->recall() && other->current.path==beta::Path::Deep);
    std::cout<<"PASS stalled audio, failed activation and removal, retry, restart\n";
}
