<?php
// Only inside the single-use offline lab container, never in the plugin mount.
declare(strict_types=1);

use App\Entity\{Role, RolePermission, Station, StationMount, User};
use App\Entity\Repository\SettingsRepository;
use App\Enums\{GlobalPermissions,StationPermissions};
use App\Radio\Configuration;
use App\Radio\Enums\{BackendAdapters, FrontendAdapters, StreamFormats};
use Doctrine\ORM\EntityManagerInterface;

if (PHP_SAPI !== 'cli' || gethostname() !== 'beta-lab' ||
    !is_file('/.dockerenv') || glob('/sys/class/net/*') !== ['/sys/class/net/lo']) {
    throw new RuntimeException('Conteneur isolé requis');
}
require '/var/azuracast/www/vendor/autoload.php';
$c = App\AppFactory::createApp()->getContainer();
$em = $c->get(EntityManagerInterface::class);
$radio = $c->get(Configuration::class);
$repo = $em->getRepository(Station::class);
$settings = $c->get(SettingsRepository::class);

if (($argv[1] ?? '') === 'create') {
    if ($repo->count([]) || $em->getRepository(User::class)->count([]) ||
        $settings->readSettings()->isSetupComplete()) {
        throw new RuntimeException('Base neuve requise');
    }
    umask(0077);
    $passwords=['owner'=>bin2hex(random_bytes(24)), 'viewer'=>bin2hex(random_bytes(24))];
    $out=fopen('/tmp/beta-accounts','xb');
    if (!$out || !fwrite($out,json_encode($passwords,JSON_THROW_ON_ERROR))) throw new RuntimeException();
    fclose($out);
    $block='radio = ladspa.rdubeta(radio)';
    umask(0022);
    $s = new Station();
    $s->name = 'RDU · Audio Beta';
    $s->short_name = 'test';
    $s->frontend_type = FrontendAdapters::Icecast;
    $s->backend_type = BackendAdapters::Liquidsoap;
    $s->enable_public_page = false;
    $s->enable_public_api = false;
    $b = $s->backend_config;
    $b->audio_processing_method = 'none';
    $b->share_encoders = true;
    $b->custom_config_pre_fade = "radio = blank()";
    $b->custom_config = $block;
    $s->backend_config = $b;
    $radio->initializeConfiguration($s);
    if ($s->id !== 1 || $s->getRadioConfigDir() !== '/var/azuracast/stations/test/config') {
        throw new RuntimeException('Identité inattendue');
    }
    mkdir($s->getRadioConfigDir().'/.rdu-beta', 0700);
    foreach ([256,128] as $rate) {
        $mount = new StationMount($s);
        $mount->name = $rate===256?"/test.mp3":"/low.mp3";
        $mount->is_default = $rate === 256;
        $mount->enable_autodj = true;
        $mount->autodj_format = StreamFormats::Mp3;
        $mount->autodj_bitrate = $rate;
        $em->persist($mount);
    }
    foreach (['owner','viewer'] as $name) {
        $role = new Role();
        $role->name = $name;
        $em->persist($role);
        $em->persist($name==='owner' ? new RolePermission($role,null,GlobalPermissions::All)
            : new RolePermission($role,$s,StationPermissions::View));
        $user = new User();
        $user->email = $name.'@example.invalid';
        $user->name = $name;
        $user->setNewPassword($passwords[$name]);
        $user->roles->add($role);
        $em->persist($user);
    }
    $em->flush();
    $cfg = $settings->readSettings();
    $cfg->instance_name = 'Audio Beta';
    $cfg->enable_liquidsoap_editing=true;
    $cfg->updateSetupComplete();
    $settings->writeSettings($cfg);
    echo "station 1 · utilisateurs locaux créés\n";
    exit;
}
$s = $repo->find(1);
if (!$s || $s->short_name !== 'test' || $repo->count([]) !== 1 ||
    $s->getRadioConfigDir() !== '/var/azuracast/stations/test/config') {
    throw new RuntimeException('Station inconnue');
}
if (($argv[1] ?? '') === 'start' && !$s->has_started) {
    $s->has_started = true;
    $radio->writeConfiguration($s);
}
echo 'station=', $s->id, ' démarrée=', (int)$s->has_started, ' attente=', (int)$s->needs_restart,
    ' config=', hash('sha256',serialize([$s->backend_config,$s->frontend_config])), "\n";
