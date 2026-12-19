<?php
declare(strict_types=1);

namespace Plugin\DeepDiastema;

use RuntimeException;


final class Reader
{
    // Single-station binding shared with the LADSPA module.
    public const ID = 1;
    public const ROOT = Binding::ROOT;
    public const DIR = self::ROOT.'/.rdu-beta';
    public const SOCKET = self::DIR.'/control.sock';

    public static function read(): ?array
    {
        return self::exchange(null);
    }

    public static function ready(): bool
    {
        return realpath(self::DIR)===self::DIR && is_dir(self::DIR) &&
            (fileperms(self::DIR)&0077)===0 && fileowner(self::DIR)===posix_geteuid();
    }

    public static function adjust(string $body): ?array
    {
        if (!self::ready()) {
            throw new RuntimeException();
        }
        return self::exchange(self::decodeRequest($body));
    }

    // Both operations use the engine's frame, never values supplied by the page.
    public static function confirmed(string $body, bool $pin): array
    {
        $input = json_decode($body, false, 3);
        if (!self::ready() || strlen($body)>256 || !is_object($input) || count((array)$input)!==2 ||
            !is_string($input->session ?? null) || !is_string($input->revision ?? null)) {
            throw new BadFrame();
        }
        return self::exchange((array)$input, $pin) ?? throw new RuntimeException();
    }

    public static function presetValues(mixed $values): array
    {
        if (!is_array($values) || !array_is_list($values) || count($values)!==35 ||
            !in_array($values[5], [0,0.0],true)) {
            throw new BadFrame();
        }
        foreach ($values as $v) {
            if (!is_int($v) && !is_float($v)) {
                throw new BadFrame();
            }
        }
        try {
            self::validate($values);
        } catch (RuntimeException) {
            throw new BadFrame();
        }
        return $values;
    }

    public static function decodeRequest(string $body): array
    {
        if (strlen($body) > 2048) {
            throw new BadFrame();
        }
        $input = json_decode($body, false, 4);
        if (!is_object($input) || count((array)$input) !== 3 ||
            !is_string($input->session ?? null) || !is_string($input->revision ?? null) ||
            !preg_match('/^[1-9][0-9]{0,19}$/D', $input->session) ||
            !preg_match('/^(0|[1-9][0-9]{0,9})$/D', $input->revision) ||
            (int)$input->revision >= 4294967295 ||
            !is_array($input->values ?? null) || count($input->values) !== 35) {
            throw new BadFrame();
        }
        foreach ($input->values as $v) {
            if ((!is_int($v) && !is_float($v)) || !is_finite($v)) {
                throw new BadFrame();
            }
        }
        try {
            self::validate($input->values);
        } catch (RuntimeException) {
            throw new BadFrame();
        }
        return (array)$input;
    }

    private static function exchange(?array $change, bool $pin = false): ?array
    {
        $guard = fopen(__FILE__, 'rb');
        if (!$guard) throw new Busy();
        try {
            // Bound any wait even when the audio worker stops responding.
            $deadline = hrtime(true) + 320_000_000;
            while (!flock($guard, LOCK_EX | LOCK_NB)) {
                if (hrtime(true) >= $deadline) {
                    throw new Busy();
                }
                usleep(4000);
            }
            if ($change !== null) {
                if (!isset($change['values'])) {
                    $before = self::parseState(Transport::packet('get'));
                    if ($before['session'] !== $change['session'] || $before['revision'] !== $change['revision']) {
                        throw new Conflict();
                    }
                    self::presetValues($before['values']);
                    if (!$pin || $before['startup'] === 'saved') {
                        return $before;
                    }
                    $reply = Transport::packet('pin '.$before['session'].' '.$before['revision']);
                    if ($reply === 'stale') {
                        throw new Conflict();
                    }
                    $ack = self::parseState($reply);
                    $before['startup'] = 'saved';
                    if ($ack !== $before || self::parseState(Transport::packet('get')) !== $ack) {
                        throw new RuntimeException();
                    }
                    return $ack;
                }

                $fields = array_map(static fn($v) => json_encode($v, JSON_THROW_ON_ERROR), $change['values']);
                $command = implode(' ', ['set', $change['session'], $change['revision'], ...$fields]);
                if (strlen($command) >= 2048) {
                    throw new BadFrame();
                }
                $reply = Transport::packet($command);
                if ($reply === 'stale') {
                    throw new Conflict();
                }
                if ($reply === 'invalid') {
                    throw new BadFrame();
                }
                $ack = self::parseState($reply);
                if ($ack['session'] !== $change['session'] ||
                    (int)$ack['revision'] !== (int)$change['revision'] + 1) {
                    throw new RuntimeException();
                }
                foreach ($ack['values'] as $i => $value) {
                    if (abs($value - $change['values'][$i]) > max(1e-6, abs($value)*1e-6)) {
                        throw new RuntimeException();
                    }
                }
                // A failed measurement must never invalidate a confirmed command.
                try {
                    $ack['meters'] = self::parseMeters(Transport::packet('meters'));
                } catch (\Throwable) {
                    $ack['meters'] = null;
                }
                return $ack;
            }
            $data = self::parseState(Transport::packet('get'));
            $data['meters'] = self::parseMeters(Transport::packet('meters'));
            return $data;
        } finally {
            fclose($guard);
        }
    }

    public static function parseState(string $reply): array
    {
        $parts = explode(' ', $reply);
        if (count($parts) !== 39 || $parts[0] !== 'ok' ||
            !preg_match('/^[1-9][0-9]{0,19}$/D', $parts[1]) ||
            !preg_match('/^(0|[1-9][0-9]{0,9})$/D', $parts[2]) || (int)$parts[2] > 4294967295 ||
            !in_array($parts[38], ['saved', 'different', 'fallback'], true)) {
            throw new RuntimeException();
        }
        $values = [];
        foreach (array_slice($parts, 3, 35) as $field) {
            if (!is_numeric($field)) {
                throw new RuntimeException();
            }
            $values[] = (float)$field;
        }
        self::validate($values);
        if ($values[5] !== 0.0 && $parts[38] === 'saved') {
            throw new RuntimeException();
        }
        return ['session'=>$parts[1], 'revision'=>$parts[2], 'values'=>$values, 'startup'=>$parts[38]];
    }

    private static function validate(array $values): void
    {
        $ports = json_decode(file_get_contents(__DIR__.'/ports.json'), true, flags: JSON_THROW_ON_ERROR);
        if (count($ports) !== 35) {
            throw new RuntimeException();
        }
        foreach ($ports as $i => [, $lo, $hi]) {
            $v = (float)$values[$i];
            if (!is_finite($v) || $v < $lo || $v > $hi ||
                ($hi == 1 && $v !== 0.0 && $v !== 1.0) ||
                ($i === 1 && $v !== 0.0 && ($v < 80 || round($v) !== $v)) ||
                ($i === 14 && round(2*$v) != 2*$v)) {
                throw new RuntimeException();
            }
        }
    }

    public static function parseMeters(string $reply): ?array
    {
        if ($reply === '{}') {
            return null;
        }
        $m = json_decode($reply, true, 6, JSON_THROW_ON_ERROR);
        $keys = ['frame','rate','sampleOver','trueOver','left','right','gr','corr','tp','i','m','s','seconds','fft','scope'];
        // Older engines only report the limiter. Never invent a compressor reading.
        if (is_array($m) && array_key_exists('compGr', $m)) {
            $keys[] = 'compGr';
            $gain = $m['compGr'];
            if ((!is_int($gain) && !is_float($gain)) || !is_finite($gain) || $gain < 0 || $gain > 120) {
                throw new RuntimeException();
            }
        }
        if (!is_array($m) || count($m) !== count($keys) || array_diff($keys, array_keys($m)) ||
            !is_int($m['frame']) || $m['frame'] < 1 || !is_numeric($m['rate']) ||
            $m['rate'] < 8000 || $m['rate'] > 192000 || !is_int($m['seconds']) || $m['seconds'] < 0 ||
            !is_bool($m['sampleOver']) || !is_bool($m['trueOver']) ||
            !is_string($m['scope']) || !preg_match('/^[a-f0-9]{1681}$/D', $m['scope']) ||
            !is_array($m['fft']) || !array_is_list($m['fft']) || count($m['fft']) !== 96) {
            throw new RuntimeException();
        }
        foreach (array_merge([$m['rate'],$m['left'],$m['right'],$m['gr']], $m['fft']) as $n) {
            if ((!is_float($n) && !is_int($n)) || !is_finite($n)) {
                throw new RuntimeException();
            }
        }
        foreach (['corr','tp','i','m','s'] as $k) {
            $n = $m[$k];
            if ($n !== null && ((!is_float($n) && !is_int($n)) || !is_finite($n))) {
                throw new RuntimeException();
            }
        }
        return $m;
    }
}

final class Busy extends RuntimeException {}
final class Conflict extends RuntimeException {}
final class BadFrame extends RuntimeException {}
