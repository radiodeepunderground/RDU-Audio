#include "console.hpp"
#include <iostream>
#include <cassert>
int main(){
    auto h=std::make_unique<beta::Console>();
    assert(h->prepare(48000) && h->recall());
    float l[257]{},r[257]{},a[257]{},b[257]{};
    for(int i=0;i<257;++i){l[i]=float(.1*sin(i*.25)); r[i]=float(.15*cos(i*.12));}
    h->run(l,r,a,b,257);
    std::atomic<bool> stop=false;
    std::thread audio([&]{
        while(!stop){
            h->run(l,r,a,b,257);
            for(int i=0;i<257;++i)assert(std::isfinite(a[i]) && std::isfinite(b[i]));
            usleep(4800);
        }
    });
    std::string line;
#ifdef __linux__
    h->start();
    for(int i=0;i<100 && access(rdu::address().sun_path,F_OK);i++)usleep(10000);
    assert(!access(rdu::address().sun_path,F_OK));
    std::cout<<"socket"<<std::endl;
    std::getline(std::cin,line);
#else
    std::cout<<"pipe"<<std::endl;
    while(std::getline(std::cin,line)){
        h->deepEngine.telemetry.tick();
        std::cout<<h->command(line)<<std::endl;
    }
#endif
    stop=true;audio.join();
}
