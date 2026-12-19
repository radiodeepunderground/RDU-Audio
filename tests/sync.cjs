'use strict';
// A virtual clock exercises the same browser delay estimator without audio I/O.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const context={document:{addEventListener(){}}};
vm.runInNewContext(fs.readFileSync('plugin/monitor.js','utf8'),context);
const sync=context.meterTimeline();
function features(t,flat=false){
    // Separate irregular envelopes and spectral shapes, with no repeating beat.
    const n=flat?0:Math.floor(t/175);
    const v=k=>Math.sin(17*n+Math.sin(13*n+k)*5+k);
    const peaks=[.18+.13*v(1),.18+.13*v(2)];
    const fft=Array.from({length:96},(_,i)=>-55+19*v(3+Math.floor(i/6)));
    return {fft,peaks};
}
function run(kind,flat=false){
    sync.reset();
    let count=0,maxError=0;
    for(let now=0;now<57000;now+=20){
        const lag=now<26500?1560:4120;
        if(now%400===0){
            const f=features(now,flat);
            const packet={frame:now,gr:kind==='deep'?now/1000:[0,0,0,now/1000]};
            if(kind==='deep')packet.fft=f.fft;
            else packet.readings=Array(10).fill(0).concat(f.peaks);
            sync.report(kind,packet,'session-1',now);
        }
        const decoded=features(now-lag,flat);
        const reading=sync.read(kind,decoded,now);
        if(now<2500)assert.equal(reading.values,null);
        if(flat){assert.equal(reading.matched,false);continue}
        if(now>49000 || now>19000 && now<26000){
            assert.ok(reading.matched,kind+' at '+now);
            assert.ok(Math.abs(reading.delay-lag)<=120);
            const gr=reading.values.gr;
            const source=1000*(kind==='deep'?gr:gr[3]);
            maxError=Math.max(maxError,Math.abs(source-(now-lag)));
            count++;
        }
    }
    assert.ok(maxError<=320);
    assert.equal(sync.read(kind,features(0),61000),null);
    if(!flat)console.log(kind,count,'checks, worst timestamp error',maxError,'ms at 400 ms reporting');
}
for(const kind of ['deep','sillon']){run(kind);run(kind,true)}
console.log('PASS variable delay, real GR selection, steady input and stale data');
const f=features(1000);
sync.report('deep',{frame:1,fft:f.fft,gr:3},'old',0);
sync.report('deep',{frame:2,fft:f.fft,gr:5},'old',1200);
sync.report('deep',{frame:3,fft:f.fft,gr:7},'old',2400);
assert.equal(sync.read('deep',f,2800).values.gr,3);
sync.report('deep',{frame:4,fft:f.fft,gr:8},'new',2810);
assert.equal(sync.read('deep',f,2820).values,null);
assert.equal(sync.read('sillon',f,2840),null);
sync.reset();
assert.equal(sync.read('deep',f,2900),null);
console.log('PASS session change, route isolation and player stop');
// Many offsets fit a periodic envelope. Do not claim a unique measured delay.
for(const kind of ['deep','sillon']){
    sync.reset();
    for(let now=0;now<22000;now+=20){
        const scale=(now%800)<400?.12:.03;
        const signal={fft:Array(96).fill(20*Math.log10(scale)),peaks:[scale,scale]};
        if(now%400===0){
            const d={frame:now,gr:kind==='deep'?1:[1,1,1,1]};
            if(kind==='deep')d.fft=signal.fft;
            else d.readings=Array(12).fill(scale);
            sync.report(kind,d,'periodic',now);
        }
        assert.equal(sync.read(kind,signal,now).matched,false);
    }
}
console.log('PASS ambiguous periodic input stays estimated');

// A short, misleading match must not be enough to jump by several beats.
// Exercise the real read/report path, including the 400 ms reporting cadence.
function sillonTrial(source,decoded,until){
    sync.reset();
    const observations=[];
    for(let now=0;now<until;now+=20){
        if(now%400===0){
            const readings=Array(10).fill(0).concat(source(now));
            sync.report('sillon',{frame:now,readings,gr:[now/1000,0,0,0]},'s',now);
        }
        const m=sync.read('sillon',{peaks:decoded(now)},now);
        if(now%400===0)observations.push({now,...m});
    }
    return observations;
}
const levels=t=>features(t).peaks;
const falseStart=sillonTrial(levels,t=>levels(t-(t<7400?840:2880)),40000);
assert.ok(falseStart.every(m=>Math.abs(m.delay-2880)<=120),'accepted a short false match');
assert.ok(falseStart.at(-1).matched);
// A real low-latency player must still be able to acquire the same offset.
const fast=sillonTrial(levels,t=>levels(t-840),30000);
assert.ok(fast.at(-1).matched && Math.abs(fast.at(-1).delay-840)<=80);
const repeating=t=>t<22000?levels(t):[.18,.13].map(x=>x*(1+.7*Math.sin(t*Math.PI/250)));
const hold=sillonTrial(repeating,t=>repeating(t-3320),65000);
const locked=hold.find(m=>m.now===22000);
assert.ok(locked.matched && Math.abs(locked.delay-3320)<=80);
assert.ok(hold.filter(m=>m.now>=22000).every(m=>Math.abs(m.delay-3320)<=80));
assert.ok(hold.at(-1).held && !hold.at(-1).matched);
assert.equal(hold.at(-1).values.gr[0],Math.round((hold.at(-1).now-hold.at(-1).delay)/400)*.4);
sync.reset();
assert.equal(sync.read('sillon',{peaks:[1,1]},66000),null);
console.log('PASS false short match rejected, genuine low latency acquired, periodic hold and reset');
