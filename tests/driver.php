<?php
declare(strict_types=1);
namespace Plugin\DeepDiastema;

// CLI-only test driver. This directory is never installed in AzuraCast.
if (PHP_SAPI!=='cli') exit(2);
chdir(dirname(__DIR__));
define('TEST_ROOT',trim(file_get_contents('build/test-root')));
class Binding {
    const ROOT=TEST_ROOT;
    const STREAM='/listen/test/test.mp3';
}
foreach (['Reader','Bank','Rack','Console','Page'] as $name) require "plugin/$name.php";
function startEngine(): void {
    global $engine,$pipes;
    $engine=proc_open(['build/host'],[['pipe','r'],['pipe','w'],STDERR],$pipes);
    if (!is_resource($engine)) throw new \RuntimeException();
    $mode=trim((string)fgets($pipes[1]));
    if ($mode!==(PHP_OS_FAMILY==='Linux'?'socket':'pipe')) throw new \RuntimeException('Host failed');
}
function stopEngine(): void {
    global $engine,$pipes;
    fclose($pipes[0]);fclose($pipes[1]);
    if(proc_close($engine)!==0) throw new \RuntimeException('Audio worker failed');
}
if(PHP_OS_FAMILY==='Linux') require 'plugin/Transport.php';
else {
    // Darwin lacks AF_UNIX SOCK_SEQPACKET. Keep the identical command parser and callback.
    final class Transport {
        static function packet(string $line): string {
            global $pipes;
            fwrite($pipes[0],$line."\n");
            $response=fgets($pipes[1]);
            if($response===false) throw new \RuntimeException('No response');
            return trim($response);
        }
    }
}
startEngine();
while (($line=fgets(STDIN))!==false) {
    [$name,$op]=json_decode($line,true,flags:JSON_THROW_ON_ERROR);
    try {
        if ($name==='restart') {
            stopEngine();startEngine();$result='online';
        } elseif ($name==='deep'||$name==='rack') {
            $result=Page::render($name,'fixture',true,'Beta');
        } else {
            $result=Console::api($name,$op===null?null:json_encode($op,JSON_THROW_ON_ERROR));
        }
        $reply=[200,$result];
    } catch (Conflict | BankConflict $e) {$reply=[409,['status'=>'stale']];}
      catch (BadFrame $e) {$reply=[422,['status'=>'invalid']];}
      catch (DuplicateName $e) {$reply=[409,['status'=>'duplicate']];}
    echo json_encode($reply,JSON_THROW_ON_ERROR),"\n";
}
stopEngine();
