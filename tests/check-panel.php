<?php
declare(strict_types=1);
use Plugin\DeepDiastema\{Reader,Rack,BadFrame,Page};
foreach (['Reader','Rack','Page'] as $name) require __DIR__."/../plugin/$name.php";
$specs=Rack::specs();
if (array_keys($specs)!==['sillon'] || count($specs['sillon'])!==17) throw new LogicException();
$values=array_column($specs['sillon'],4);
foreach ($specs['sillon'] as $i=>[$key,,$min,$max]) {
    foreach ([$min,$max] as $v) Rack::values('sillon',array_replace($values,[$i=>$v]));
    foreach ([$min-1,$max+1,NAN,INF,$max===1?.5:$min+.01] as $bad) {
        try {
            Rack::values('sillon',array_replace($values,[$i=>$bad]));
            throw new LogicException($key);
        } catch (BadFrame) {}
    }
}
foreach (json_decode(file_get_contents(__DIR__.'/../plugin/factory.json'),true,flags:JSON_THROW_ON_ERROR) as $frame) {
    Reader::presetValues($frame);
}
echo "PASS Sillon bounds and non-finite controls, Deep factory frames\n";
