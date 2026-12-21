<?php
declare(strict_types=1);

namespace Plugin\DeepDiastema;

use App\Entity\Station;
use App\Event\Radio\WriteLiquidsoapConfiguration;
use App\Radio\Enums\BackendAdapters;

final class AutoDJ
{
    // A comment alone can never activate a processor, even if the plugin is absent.
    public const MARKER = '# RDU Audio Lite - managed';
    public const LINE = 'radio = ladspa.rdubeta(radio)';
    public const OFF = '# RDU Audio Lite - OFF';
    public const NATIVE = 'native';

    public static function render(WriteLiquidsoapConfiguration $event): void
    {
        $s = $event->getStation();
        if ($s->id !== 1 || $s->short_name !== Binding::STATION ||
            $s->getRadioConfigDir() !== Binding::ROOT || $s->backend_type !== BackendAdapters::Liquidsoap ||
            $event->isForEditing() || $s->backend_config->custom_config !== self::MARKER) {
            return;
        }
        // Render after the pre-broadcast section and before shared encoders.
        // Never change the station entity, including when it is only being previewed.
        $graph = $event->buildConfiguration();
        if (str_contains($graph, self::OFF) || str_contains($graph, self::LINE)) {
            throw new \RuntimeException('Duplicate RDU stage');
        }
        $b = $s->backend_config;
        $enabled = $b->share_encoders && !$b->isAudioProcessingEnabled() && !str_contains($graph, 'ladspa.');
        $event->appendBlock($enabled ? self::LINE : self::OFF);
    }

    public static function lockReason(Station $s): ?string
    {
        $b = $s->backend_config;
        if ($s->needs_restart) {
            return 'pending';
        }
        if ($b->isAudioProcessingEnabled()) {
            return self::NATIVE;
        }
        if (!$b->share_encoders || $b->custom_config !== self::MARKER) {
            return 'configuration';
        }
        return null;
    }
}
