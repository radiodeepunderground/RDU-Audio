<?php
declare(strict_types=1);

use Plugin\DeepDiastema\Reader;

require dirname(__DIR__).'/plugin/Reader.php';

function reject(callable $fn): void {
    try {
        $fn();
    } catch (RuntimeException | JsonException) {
        return;
    }
    throw new LogicException('La trame aurait dû être refusée.');
}

$values = [116,105,2,-6.1,1,0,0.4,0.3,0.7,45,60,38,1,-2.7,3,0.7,0,-18,1.5,
    32,160,0,0,48,0,6,-14,32,62,0,-1.5,40,50,50,0];
$reply = fn($frame,$state='saved') => 'ok 12345678901234567890 0 '.implode(' ', $frame).' '.$state;
foreach (['saved','different','fallback'] as $state) {
    $data = Reader::parseState($reply($values,$state));
    if ($data['session'] !== '12345678901234567890' || count($data['values']) !== 35 ||
        $data['startup'] !== $state || $data['values'] != $values) {
        throw new LogicException('Trame valide mal décodée.');
    }
}
foreach (['0 0','1 00','9 4294967296'] as $header) {
    reject(fn()=>Reader::parseState('ok '.$header.' '.implode(' ', $values).' saved'));
}
foreach (['timeout','offline','stale',$reply($values,'unknown'),$reply([...$values,0]),$reply(array_slice($values,1))] as $line) {
    reject(fn()=>Reader::parseState($line));
}
foreach ([[1,79],[1,100.5],[3,'NaN'],[3,'1e400'],[4,0.5],[5,1],[14,2.4],[34,101]] as [$index,$value]) {
    $bad = $values;
    $bad[$index] = $value;
    reject(fn()=>Reader::parseState($reply($bad)));
}
$packet = ['frame'=>256,'rate'=>44100,'seconds'=>0,'left'=>-120,'right'=>-120,'gr'=>0,
    'corr'=>null,'tp'=>null,'m'=>null,'s'=>null,'i'=>null,'sampleOver'=>false,'trueOver'=>false,
    'fft'=>array_fill(0,96,-120),'scope'=>str_repeat('0',1681)];
if (Reader::parseMeters('{}') !== null || Reader::parseMeters(json_encode($packet)) !== $packet) {
    throw new LogicException('Mesures mal décodées.');
}
foreach (['frame'=>0,'rate'=>0,'scope'=>'ff','fft'=>[0],'sampleOver'=>1,'corr'=>'bad','extra'=>0] as $key=>$value) {
    reject(fn()=>Reader::parseMeters(json_encode([$key=>$value]+$packet)));
}
$double = ['compGr'=>2.25]+$packet;
if (Reader::parseMeters(json_encode($double)) !== $double) {
    throw new LogicException('Compression non transmise.');
}
foreach ([null, '1', -1, 121] as $bad) {
    reject(fn()=>Reader::parseMeters(json_encode(['compGr'=>$bad]+$packet)));
}
echo "OK · états, mesures silencieuses, réductions séparées, trames invalides rejetées\n";
