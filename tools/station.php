<?php
// CLI only, sent to the selected container over stdin. Never installed as a web route.
declare(strict_types=1);

use App\Entity\Station;
use App\Entity\User;
use App\Enums\GlobalPermissions;
use App\Event\Radio\WriteLiquidsoapConfiguration;
use App\Radio\Adapters;
use App\Radio\Enums\{BackendAdapters, FrontendAdapters, StreamFormats};
use Doctrine\DBAL\LockMode;
use Doctrine\ORM\EntityManagerInterface;
use Psr\EventDispatcher\EventDispatcherInterface;
use Symfony\Component\Filesystem\Filesystem;
use Symfony\Component\Process\Process;

const MARKER = '# RDU Audio Lite - managed';
const OFF = '# RDU Audio Lite - OFF';
const LINE = 'radio = ladspa.rdubeta(radio)';
function need(bool $ok, string $reason): void {
    if (!$ok) {
        file_put_contents("php://stderr", "RDU: ".$reason."\n");
        throw new RuntimeException($reason);
    }
}
function normalize(string $graph): string {
    return preg_replace('~\{(str_[a-z]{5})\|(.*?)\|\1\}~s', '{str|$2|str}', $graph);
}
function setSection(Station $s, ?string $value): void {
    $b = $s->backend_config;
    $b->setCustomConfigurationSection('custom_config', $value);
    $s->backend_config = $b;
    $s->needs_restart = false;
}
function render(Station $s, $container): string {
    $event = new WriteLiquidsoapConfiguration($s, false, false);
    $container->get(EventDispatcherInterface::class)->dispatch($event);
    return $event->buildConfiguration();
}
need(PHP_SAPI === 'cli' && is_file('/.dockerenv') && posix_geteuid() !== 0, 'Docker CLI only');
require '/var/azuracast/www/vendor/autoload.php';
$c = App\AppFactory::createApp()->getContainer();
$em = $c->get(EntityManagerInterface::class);
$s = $em->find(Station::class, 1);
$mode = getenv('RDU_MODE');
$recovering = in_array($mode, ['recover','detach'], true);
need($s && $em->getRepository(Station::class)->count([]) === 1 && $s->is_enabled &&
    ($s->has_started || $recovering) && !$s->is_streamer_live && !$s->needs_restart &&
    !$s->enable_public_page && !$s->enable_public_api &&
    $s->backend_type === BackendAdapters::Liquidsoap && $s->frontend_type === FrontendAdapters::Icecast,
    'Require one started private Icecast/Liquidsoap station #1, no pending changes or live DJ');
$b = $s->backend_config;
need($b->share_encoders, 'Require shared encoders');
$native = $b->isAudioProcessingEnabled();
// AzuraCast itself emits exactly one LADSPA call when master_me is selected.
$master = (int)($b->getAudioProcessingMethodEnum() === \App\Radio\Enums\AudioProcessingMethods::MasterMe);
$owners = [];
foreach ($em->getRepository(User::class)->findAll() as $user) {
    foreach ($user->roles as $role) {
        foreach ($role->permissions as $p) {
            if ($p->station === null && $p->action_name === GlobalPermissions::All->getValue()) {
                $owners[$user->id] = true;
            }
        }
    }
}
need(count($owners) === 1, 'Require exactly one super administrator');
$mounts = [];
foreach ($s->mounts as $m) {
    if ($m->is_default && $m->enable_autodj && $m->autodj_format === StreamFormats::Mp3) {
        $mounts[] = ltrim($m->name, '/');
    }
}
need(count($mounts) === 1, 'Require one default AutoDJ MP3 mount');
$backend = $c->get(Adapters::class)->requireBackendAdapter($s);
$file = $backend->getConfigurationPath($s);
$dir = dirname($file).'/.rdu-beta';
need(realpath($file) === $file && dirname($file) === '/var/azuracast/stations/'.$s->short_name.'/config'
    && !is_link($dir) && (!file_exists($dir) || (is_dir($dir) && fileowner($dir) === posix_geteuid()
        && (fileperms($dir) & 0777) === 0700)), 'Unsafe station paths or ownership');
$before = file_get_contents($file);
$old = $b->custom_config;
// The marker identifies an installation. The executable line identifies DSP.
$on = $old === MARKER;
$inserted = $on && !$native;
need(($on || $old === null || $old === '') && substr_count($before, 'radio = ladspa.master_me(') === $master &&
    substr_count($before,'ladspa.') === $master + (int)$inserted &&
    substr_count($before, LINE) === (int)$inserted &&
    substr_count($before, OFF) === (int)($on && $native), 'Occupied custom section or unexpected LADSPA graph');
$em->detach($s);
need(normalize(render($s, $c)) === normalize($before), 'Graph differs from native rendering');
$info = ['slug'=>$s->short_name, 'owner'=>array_key_first($owners), 'mount'=>$mounts[0],
    'on'=>$on, 'native'=>$native, 'null'=>$old===null, 'settings'=>is_dir($dir), 'hash'=>hash('sha256', normalize($before))];
if ($mode === 'inspect' || $mode === 'recover') {
    echo json_encode($info, JSON_THROW_ON_ERROR);
    exit;
}
need((in_array($mode, ['plan','attach'], true) && !$on) || ($mode === 'detach' && $on), 'State changed');
need(hash_equals($info['hash'], getenv('RDU_EXPECT')), 'Graph changed since preflight');
$value = $on ? (getenv('RDU_NULL') === '1' ? null : '') : MARKER;
setSection($s, $value);
$after = render($s, $c);
$nextDsp = !$on && !$native;
need(substr_count($after, LINE) === (int)$nextDsp && substr_count($after, 'radio = ladspa.master_me(') === $master &&
    substr_count($after, 'ladspa.') === $master + (int)$nextDsp &&
    substr_count($after, OFF) === (int)(!$on && $native) && str_contains($after, 'output.icecast(') &&
    (!$nextDsp || strpos($after, LINE) < strpos($after, 'output.icecast(')), 'Unexpected output graph');
// Render only. The installer durably journals this exact post-image before attach.
$target = hash('sha256', normalize($after));
if ($mode === 'plan') {
    echo json_encode(['hash'=>$target], JSON_THROW_ON_ERROR);
    exit;
}
if (!$on) {
    need(hash_equals($target, getenv('RDU_TARGET')), 'Graph changed since preflight');
}
if ($on) {
    need(hash_equals(getenv('RDU_ORIGINAL'), hash('sha256',normalize($after))), 'Original graph no longer matches');
} elseif (!is_dir($dir)) {
    need(mkdir($dir,0700), 'Cannot create private settings');
}
$check = new Process([$backend->getBinary(), '--check', '-']);
$check->setInput($after);
$check->setTimeout(45);
need($check->run() === 0, 'Liquidsoap rejected proposed graph');
$db = $em->getConnection();
$fs = new Filesystem();
$db->beginTransaction();
$written = false;
try {
    $station = $em->find(Station::class,1);
    $em->refresh($station, LockMode::PESSIMISTIC_WRITE);
    need($station->backend_config->isAudioProcessingEnabled() === $native &&
        !$station->needs_restart && !$station->is_streamer_live && $station->backend_config->custom_config === $old
        && file_get_contents($file) === $before && normalize(render($station,$c)) === normalize($before),
        'Concurrent change');
    setSection($station,$value);
    $em->persist($station);
    $em->flush();
    $em->refresh($station);
    need($station->backend_config->custom_config === $value && !$station->needs_restart &&
        file_get_contents($file) === $before, 'Persistence conflict');
    $fs->dumpFile($file,$after);
    $written = true;
    need(file_get_contents($file) === $after, 'Write failed');
    $db->commit();
} catch (Throwable $e) {
    if ($db->isTransactionActive()) {
        $db->rollBack();
        if ($written && file_get_contents($file) === $after) $fs->dumpFile($file,$before);
    }
    throw $e;
}
echo json_encode(['hash'=>hash('sha256',normalize($after))]);
