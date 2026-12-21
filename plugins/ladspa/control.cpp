#include "console.hpp"
#include <string_view>

namespace beta {
namespace {
std::string location() {return rdu::Startup::path()+".rack";}
std::string encode(Path path,const Knobs& k) {
    std::ostringstream s;
    s.imbue(std::locale::classic());
    s<<"RDU1 "<<int(path);
    for (auto v:k) s<<" "<<v;
    return s.str()+"\n";
}
bool save(Path path,const Knobs& k) {
    auto file=location(),tmp=file+".XXXXXX",data=encode(path,k);
    int fd=mkstemp(tmp.data());
    if(fd<0) return false;
    bool ok=write(fd,data.data(),data.size())==ssize_t(data.size()) && fsync(fd)==0;
    if(close(fd)) ok=false;
    if(ok && rename(tmp.c_str(),file.c_str())==0) return true;
    unlink(tmp.c_str());
    return false;
}
}
bool Console::recall() {
    int fd=open(location().c_str(),O_RDONLY|O_NOFOLLOW|O_NONBLOCK|O_CLOEXEC);
    if(fd<0) return errno==ENOENT;
    struct stat info{};
    char buf[256];
    const auto n=fstat(fd,&info)==0 && S_ISREG(info.st_mode) && info.st_uid==geteuid() &&
        !(info.st_mode&0077) ? read(fd,buf,sizeof buf) : -1;
    close(fd);
    if(n<=0 || n>=int(sizeof buf) || n!=info.st_size) return false;
    const std::string raw(buf,n);
    std::istringstream in(raw);
    in.imbue(std::locale::classic());
    int index;
    std::string tag;
    Knobs knobs;
    if(!(in>>tag>>index) || index<0 || index>2 || !parseKnobs(in,knobs) ||
       encode(Path(index),knobs)!=raw) return false;
    saved=knobs;
    current=pending={Path(index),knobs,false};
    mix={};mix[index]=1;
    return true;
}

// The same single worker serializes routing, Sillon and Deep. A reply is
// generated only after a block consumes the request. No stale command retries.
std::string Console::command(const std::string& line) {
    using namespace std::chrono_literals;
    if(line.empty() || line.size()>=2048 || line.find('\0')!=std::string::npos) return "invalid";
    auto seq=requested.load();
    const auto beat=blocks.load();
    if(acknowledged.load()!=seq || !beat || deepEngine.sent.load()!=deepEngine.done.load()) return "offline";
    // Read the exact next Deep frame without enabling edits on an inactive path.
    if(line=="preview" && pending.path!=Path::Deep) return deepEngine.command("get");
    const auto& deep=deepEngine.sent.load()?deepEngine.pending:deepEngine.initial;
    if(line=="get" || line=="meters" || line.starts_with("set ") || line.starts_with("pin ")) {
        if(pending.path!=Path::Deep) return "stale";
        return deepEngine.command(line);
    }
    bool write=false;
    if(line!="slot") {
        std::istringstream stream(line);
        stream.imbue(std::locale::classic());
        std::string verb,extra;
        unsigned long long id;
        unsigned expected;
        if(!(stream>>verb>>id>>expected) || id!=routeSession || expected!=seq ||
           seq>=UINT_MAX-2) return "stale";
        auto next=pending;
        if(verb=="select") {
            unsigned deepRevision;
            std::string which;
            if(!(stream>>deepRevision>>which) || deepRevision!=deepEngine.sent.load() ||
                next.bypass || deep[5]!=0) return "stale";
            if(which=="sillon") {
                if(!parseKnobs(stream,next.knobs))return "invalid";
                next.path=Path::Sillon;
            } else if(which=="deep") next.path=Path::Deep;
            else if(which=="empty") next.path=Path::Dry;
            else return "invalid";
            if(next.path==pending.path) return "stale";
            write=true;
        } else if(next.path!=Path::Sillon) return "stale";
        else if(verb=="toggle") next.bypass=!next.bypass;
        else if(verb=="tune") {
            if(!parseKnobs(stream,next.knobs))return "invalid";
        } else if(verb=="remember" && !next.bypass) write=true;
        else return "invalid";
        if(stream>>extra) return "invalid";
        if(write) {
            // Only publish after the atomic startup-file replacement succeeds.
            // Refuse to persist a new route if audio is already stalled.
            for(int i=0;i<100 && blocks.load()==beat && !deepEngine.stop.load();++i)
                std::this_thread::sleep_for(5ms);
            if(blocks.load()==beat || deepEngine.stop.load())return "offline";
            const auto& k=next.path==Path::Sillon?next.knobs:saved;
            if(!save(next.path,k))return "write_failed";
            saved=k;
            if(next.path==Path::Deep) ++deepEngine.session;
        }
        pending=next;
        seq+=verb=="toggle"?1:2;
        requested.store(seq,std::memory_order_release);
    }
    for(int i=0;i<150 && !deepEngine.stop.load();++i) {
        if(blocks.load()!=beat && acknowledged.load()==seq) {
            std::ostringstream out;
            out.imbue(std::locale::classic());
            out<<names[int(pending.path)]<<" "<<routeSession<<" "<<seq<<" "<<deepEngine.sent.load()
               <<" "<<blocks.load()<<" "<<(pending.bypass || deep[5]!=0);
            for(auto v:pending.knobs)out<<" "<<v;
            for(auto v:saved)out<<" "<<v;
            for(auto& m:meters)out<<" "<<m.load(std::memory_order_relaxed);
            if(pending.path==Path::Sillon) {
                // Convert only on the control worker, never in the audio callback.
                for(auto& a:attenuation) {
                    const double gain=1.-a.load(std::memory_order_relaxed);
                    out<<" "<<std::max(0.,-20.*std::log10(std::max(1e-6,gain)));
                }
            }
            return out.str();
        }
        std::this_thread::sleep_for(5ms);
    }
    return "timeout";
}
}
