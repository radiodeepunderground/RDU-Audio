<?php
declare(strict_types=1);

namespace Plugin\DeepDiastema;

final class Console
{
    private static function status(string $command='slot'): array
    {
        $raw=Transport::packet($command);
        if (in_array($raw,['timeout','offline','write_failed'],true)) throw new \RuntimeException($raw);
        if ($raw==='stale') throw new Conflict();
        if ($raw==='invalid') throw new BadFrame();
        $row=explode(' ',$raw);
        $withGr=count($row)===56 && $row[0]==='sillon';
        if ((!$withGr && count($row)!==52) || !in_array($row[0],['empty','sillon','deep'],true)) throw new Busy();
        [$path,$session,$revision,$deepRevision,$blocks,$bypass]=$row;
        if (!preg_match('/^[1-9][0-9]{0,19}$/D',$session) || !in_array($bypass,['0','1'],true)) throw new Conflict();
        foreach ([$revision,$deepRevision,$blocks] as $v) {
            if (!ctype_digit($v) || (int)$v>4294967295) throw new Conflict();
        }
        foreach (array_slice($row,6,34) as $v) {
            if (!preg_match('/^-?[0-9]{1,6}$/D',$v)) throw new Conflict();
        }
        $parse=static fn($start)=>Rack::values('sillon',array_map(static fn($v)=>(int)$v/10,array_slice($row,$start,17)));
        $levels=array_slice($row,40,12);
        foreach ($levels as $v) {
            if (!is_numeric($v) || !is_finite((float)$v) || (float)$v<0) throw new Conflict();
        }
        $values=$parse(6);
        $meter=['session'=>$session,'revision'=>(int)$revision,'frame'=>(int)$blocks,'values'=>$values,
            'readings'=>array_map('floatval',$levels),'bypass'=>(bool)$bypass];
        // A legacy engine has no GR fields. Let the panel show unavailable.
        if ($withGr) {
            $gr=array_slice($row,52,4);
            foreach ($gr as $v) {
                if (!is_numeric($v) || !is_finite((float)$v) || (float)$v<0 || (float)$v>120) {
                    throw new Conflict();
                }
            }
            $meter['gr']=array_map('floatval',$gr);
        }
        return ['selected'=>$path,'running'=>true,'values'=>$path==='sillon'?$values:null,
            'meter'=>$path==='sillon'?$meter:null,'startup'=>$parse(23),'bypass'=>(bool)$bypass,
            'session'=>$session,'revision'=>(int)$revision,'deepRevision'=>(int)$deepRevision];
    }

    private static function encode(mixed $values): string
    {
        return implode(' ',array_map(static fn($x)=>(int)round(10*$x),Rack::values('sillon',$values)));
    }

    public static function slot(?string $body,bool $levels=false): array
    {
        $s=self::status();
        if ($body===null) {
            if ($levels) return $s;
            return $s+['canPin'=>true,'available'=>['sillon'=>true,'deep'=>true],
                'specs'=>Rack::specs(),'banks'=>Rack::banks(),'programs'=>['sillon'=>Rack::programs('sillon')]];
        }
        $op=strlen($body)<=4096?json_decode($body,true,5):null;
        $verb=$op['action']??null;
        if (!is_array($op) || !is_string($verb)) throw new BadFrame();
        if (in_array($verb,['draft','save','import'],true)) return Rack::edit($op);
        $id=$op['target']??null;
        $ref=$s['session'].' '.$s['revision'];
        if (in_array($verb,['tune','toggle','remember'],true)) {
            if ($id!=='sillon' || $s['selected']!==$id || ($op['session']??null)!==$s['session']
                || ($op['revision']??null)!==$s['revision']) throw new Conflict();
            if (count($op)!==($verb==='tune'?5:4)) throw new BadFrame();
            $args=$verb==='tune'?' '.self::encode($op['values']??null):'';
            $next=self::status("$verb $ref$args");
            if ($next['session']!==$s['session'] || $next['revision']!==$s['revision']+($verb==='toggle'?1:2)
                || ($verb==='tune' && $next['values']!=$op['values'])) throw new Conflict();
            return $verb==='remember'?$next:$next['meter'];
        }
        if (!in_array($verb,['preview','apply'],true) || !in_array($id,['empty','sillon','deep'],true)
            || array_diff(array_keys($op),['action','source','target','draft','settings','version'])
            || ($id!=='sillon' && array_key_exists('settings',$op))) throw new BadFrame();
        if ($s['bypass'] || ($op['source']??null)!==$s['selected'] || $id===$s['selected']) throw new Conflict();
        $command="select $ref ".$s['deepRevision']." $id";
        if ($id==='sillon') {
            $bank=Rack::banks()['sillon'];
            if (($op['draft']??null)!==$bank['version']) throw new Conflict();
            $command.=' '.self::encode($op['settings']??$bank['draft']);
        }
        $version=hash('sha256',$command);
        if ($verb==='preview') return ['status'=>'ready','version'=>$version];
        if (($op['version']??null)!==$version) throw new Conflict();
        $after=self::status($command);
        if ($after['selected']!==$id || $after['session']!==$s['session']) throw new Conflict();
        return ['status'=>'applied'];
    }

    public static function api(string $action,?string $body,bool $levels=false): array
    {
        if (!Reader::ready()) throw new \RuntimeException('Station directory unavailable');
        $guard=fopen(__FILE__,'rb');
        if (!$guard) throw new Busy();
        try {
            $until=hrtime(true)+400_000_000;
            while (!flock($guard,($body===null?LOCK_SH:LOCK_EX)|LOCK_NB)) {
                if (hrtime(true)>=$until) throw new Busy();
                usleep(3000);
            }
            if ($action==='slot') return self::slot($body,$levels);
            if ($action==='bank') return Bank::handle($body);
            $s=self::status();
            if ($s['selected']!=='deep') {
                if ($action!=='snapshot') throw new Conflict();
                $file=Reader::DIR.'/startup-016';
                $values=json_decode(file_get_contents(__DIR__.'/factory.json'),true,flags:JSON_THROW_ON_ERROR)['RDU Signature Deep Punch'];
                if (is_file($file) && realpath($file)===$file && filesize($file)<2048) {
                    $fields=explode(' ',trim(file_get_contents($file)));
                    if (array_shift($fields)!=='RDU015' || array_filter($fields,static fn($v)=>!is_numeric($v))) throw new Conflict();
                    $values=Reader::presetValues(array_map('floatval',$fields));
                }
                return ['status'=>'disabled','stored'=>$values];
            }
            return match($action) {
                'snapshot'=>Reader::read(),
                'adjust'=>Reader::adjust($body),
                'pin'=>Reader::confirmed($body,true),
                default=>throw new BadFrame(),
            } ?? throw new Busy();
        } finally {fclose($guard);}
    }
}
