<?php
declare(strict_types=1);
// No framework, filesystem changes or station required.
namespace App\Radio\Enums {
    enum BackendAdapters { case Liquidsoap; }
}
namespace App\Entity {
    class Station {
        public int $id = 1;
        public string $short_name = 'test';
        public bool $needs_restart = false;
        public $backend_type = \App\Radio\Enums\BackendAdapters::Liquidsoap;
        public $backend_config;
        public function getRadioConfigDir(): string {return '/test';}
    }
}
namespace App\Event\Radio {
    class WriteLiquidsoapConfiguration {
        public function __construct(public $station, public string $graph='', public bool $editing=false) {}
        public function isForEditing(): bool {return $this->editing;}
        public function getStation() {return $this->station;}
        public function buildConfiguration(): string {return $this->graph;}
        public function appendBlock($text): void {$this->graph .= $text."\n";}
    }
}
namespace Plugin\DeepDiastema {
    use App\Event\Radio\WriteLiquidsoapConfiguration as Render;
    class Binding {const ROOT='/test', STATION='test';}
    require __DIR__.'/../plugin/AutoDJ.php';
    function check(bool $ok): void { if (!$ok) throw new \RuntimeException('Guard test failed'); }
    $s = new \App\Entity\Station();
    $b = $s->backend_config = new class {
        public bool $share_encoders=true, $native=false;
        public $custom_config=AutoDJ::MARKER;
        public function isAudioProcessingEnabled(): bool {return $this->native;}
    };
    foreach ([true,false,true,false] as $native) {
        $b->native=$native;
        $event=new Render($s);
        AutoDJ::render($event);
        check(trim($event->graph) === ($native ? AutoDJ::OFF : AutoDJ::LINE));
        check(AutoDJ::lockReason($s) === ($native ? AutoDJ::NATIVE : null));
        check($b->native === $native && $b->custom_config === AutoDJ::MARKER);
        $preview=new Render($s,'',true);
        AutoDJ::render($preview);
        check($preview->graph==='');
    }
    $b->native=true;
    $event=new Render($s, "radio = ladspa.master_me(\n    radio\n)\n");
    AutoDJ::render($event);
    check(str_contains($event->graph,AutoDJ::OFF) && !str_contains($event->graph,AutoDJ::LINE));
    $b->native=false;
    $s->needs_restart=true;
    check(str_contains(AutoDJ::lockReason($s),'pending'));
    $s->needs_restart=false;
    $b->share_encoders=false;
    $event=new Render($s);
    AutoDJ::render($event);
    check(trim($event->graph)===AutoDJ::OFF && AutoDJ::lockReason($s)!==null);
    $b->share_encoders=true;
    $event=new Render($s,'radio = ladspa.other(radio)');
    AutoDJ::render($event);
    check(!str_contains($event->graph,AutoDJ::LINE));
    $s->id=2;
    $event=new Render($s);
    AutoDJ::render($event);
    check($event->graph==='');
    $s->id=1;
    $b->custom_config=null;
    AutoDJ::render($event);
    check($event->graph==='' && AutoDJ::lockReason($s)!==null);
    echo "AutoDJ guard OK\n";
}
