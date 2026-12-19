<?php
declare(strict_types=1);

namespace Plugin\DeepDiastema;



/** Sillon control contract and private preset bank. */
final class Rack
{
    private const LABEL = ['sillon'=>'rdusillon89'];
    // name, caption, min, max, initial, unit. Sillon output protection is fixed on.
    private const SPECS = [
        'sillon'=>[
            ['body_pct','Corps',0,100,26,'%'],['air_pct','Air',0,100,32,'%'],
            ['width_pct','Largeur',0,100,36,'%'],['anchor_pct','Ancrage',0,100,72,'%'],
            ['density_pct','Densité',0,100,44,'%'],['punch_pct','Impact',0,100,58,'%'],
            ['level_pct','Niveau',0,100,38,'%'],['recovery_ms','Retour',100,1200,520,'ms'],
            ['focus_pct','Intensité',0,100,32,'%'],['relief_pct','Relief',0,100,40,'%'],
            ['trim_db','Gain',-12,6,0,'dB'],['ceiling_dbtp','Plafond',-6,-2,-2,'dBTP'],
            ['tone_on','Contour',0,1,1,''],['space_on','Panorama',0,1,1,''],
            ['prism_on','Prisme',0,1,1,''],['ride_on','Régie',0,1,1,''],
            ['modulation_on','Modulation',0,1,1,'']
        ],
    ];

    public static function available(string $id): bool
    {
        return $id==='sillon' && Reader::ready();
    }

    public static function values(string $id, mixed $values): array
    {
        if (!isset(self::specs()[$id]) || !is_array($values) || !array_is_list($values) ||
            count($values)!==count(self::specs()[$id])) {
            throw new BadFrame();
        }
        foreach (self::specs()[$id] as $i=>[,,$low,$high]) {
            $v=$values[$i];
            if ((!is_float($v) && !is_int($v)) || !is_finite($v) || $v<$low || $v>$high ||
                ($high===1 && $v!=0 && $v!=1) || round($v,1)!=(float)$v) {
                throw new BadFrame();
            }
        }
        return $values;
    }

    private static function name(mixed $value): string
    {
        if (!is_string($value) || !mb_check_encoding($value,'UTF-8') || preg_match('/\p{C}/u',$value)) {
            throw new BadFrame();
        }
        $name=\Normalizer::normalize(preg_replace('/^\s+|\s+$/u','',$value));
        if ($name===false || $name==='' || mb_strlen($name)>48) {
            throw new BadFrame();
        }
        return $name;
    }

    private static function store(string $id, ?array $change=null): array
    {
        if (!isset(self::specs()[$id]) || realpath(Reader::DIR)!==Reader::DIR || (fileperms(Reader::DIR)&0077)!==0) {
            throw new BadFrame();
        }
        $file=Reader::DIR.'/rack-'.$id.'.json';
        if (is_link($file) || (file_exists($file) && (!is_file($file) || filesize($file)>131072))) {
            throw new Conflict();
        }
        $defaults=array_column(self::specs()[$id],4);
        $raw=is_file($file)?file_get_contents($file):json_encode(['draft'=>$defaults,'items'=>[]],JSON_THROW_ON_ERROR);
        $bank=json_decode($raw,true,6,JSON_THROW_ON_ERROR);
        self::values($id,$bank['draft']??null);
        if (count($bank)!==2 || !is_array($bank['items']??null) || !array_is_list($bank['items']) || count($bank['items'])>128) {
            throw new Conflict();
        }
        $names=[];
        foreach ($bank['items'] as $item) {
            $key=mb_convert_case(self::name($item['name']??null),MB_CASE_FOLD);
            if (count($item)!==(array_key_exists('metadata',$item)?3:2) || in_array($key,$names,true)) {
                throw new Conflict();
            }
            if (array_key_exists('metadata',$item)) Bank::metadata($item['metadata']);
            $names[]=$key;
            self::values($id,$item['values']??null);
        }
        if ($change!==null) {
            if (($change['version']??null)!==hash('sha256',$raw)) {
                throw new Conflict();
            }
            $import=$change['action']==='import';
            if ($import) {
                $values=Bank::rdu($change['preset']??null,$id);
            } else {
                $values=self::values($id,$change['values']??null);
                $bank['draft']=$values;
            }
            if ($import || $change['action']==='save') {
                $name=self::name($change['name']??null);
                $reserved=array_map(static fn($v)=>mb_convert_case($v,MB_CASE_FOLD),array_keys(self::programs($id)));
                if (in_array(mb_convert_case($name,MB_CASE_FOLD),array_merge($names,$reserved),true) || count($names)>=128) {
                    throw new DuplicateName();
                }
                $row=['name'=>$name,'values'=>$values];
                if ($import) {
                    $meta=$change['preset']['metadata'];
                    if ($meta['author']!=='' || $meta['description']!=='') $row['metadata']=$meta;
                }
                $bank['items'][]=$row;
            }
            $raw=json_encode($bank,JSON_THROW_ON_ERROR|JSON_UNESCAPED_UNICODE);
            if (strlen($raw)>131072) throw new BadFrame();
            Bank::write($file,$raw);
            if (!chmod($file,0600) || file_get_contents($file)!==$raw) {
                throw new \RuntimeException();
            }
        }
        return $bank+['version'=>hash('sha256',$raw),'specs'=>self::specs()[$id],'available'=>self::available($id)];
    }

    public static function banks(): array
    {
        return array_map(self::store(...),array_combine(array_keys(self::LABEL),array_keys(self::LABEL)));
    }

    public static function specs(): array
    {
        return self::SPECS;
    }

    public static function programs(string $id): array
    {
        $items=json_decode(file_get_contents(__DIR__.'/studies.json'),true,6,JSON_THROW_ON_ERROR);
        $programs=['Référence usine'=>array_column(self::specs()[$id],4)];
        foreach ($items[$id]??[] as $item) {
            $programs[self::name($item['name'])]=self::values($id,$item['values']);
        }
        return $programs;
    }

    public static function edit(array $op): array
    {
        $keys=['action','target','version',($op['action']??null)==='import'?'preset':'values'];
        if (in_array($op['action']??null,['save','import'],true)) {
            $keys[]='name';
        }
        if (!in_array($op['action']??null,['save','draft','import'],true) || !is_string($op['target']??null) ||
            array_diff(array_keys($op),$keys) || !self::available($op['target'])) {
            throw new BadFrame();
        }
        return self::store($op['target'],$op);
    }

}
