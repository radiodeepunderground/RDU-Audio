'use strict';
const {spawn}=require('node:child_process');
const {createInterface}=require('node:readline');
const assert=require('node:assert/strict');

module.exports=function client(){
    const child=spawn('php',['-d','display_errors=stderr','tests/driver.php'],{stdio:['pipe','pipe','inherit']});
    const pending=[];
    createInterface({input:child.stdout}).on('line',line=>pending.shift().resolve(JSON.parse(line)));
    const closed=new Promise(resolve=>child.on('close',code=>{
        for(const item of pending)item.reject(Error('Driver exited '+code));
        resolve(code);
    }));
    function call(name,op=null){
        if(child.exitCode!==null)throw Error('Driver unavailable');
        return new Promise((resolve,reject)=>{
            pending.push({resolve,reject});
            child.stdin.write(JSON.stringify([name,op])+'\n');
        });
    }
    async function ok(name,op=null,expected=200){
        const [code,data]=await call(name,op);
        assert.equal(code,expected,JSON.stringify([name,op,data]).slice(0,400));
        return data;
    }
    return {call,ok,async close(){child.stdin.end();assert.equal(await closed,0)}};
};
