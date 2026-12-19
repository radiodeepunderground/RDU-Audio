<?php
declare(strict_types=1);

namespace Plugin\DeepDiastema;

use Normalizer;

use RuntimeException;

final class Bank
{
    private const FILE = Reader::DIR.'/bank.json';
    private const PREVIOUS = Reader::DIR.'/bank.previous.json';
    private const LIMIT = 1_048_576;
    private const COUNTS = [1=>6, 11, 14, 24, 29, 34, 35];

    private static function title(mixed $value): string
    {
        if (!is_string($value) || preg_match('/\p{C}/u', $value)) {
            throw new BadFrame();
        }
        $title = Normalizer::normalize(preg_replace('/^\s+|\s+$/u', '', $value));
        if ($title === false || $title === '' || mb_strlen($title)>50) {
            throw new BadFrame();
        }
        return $title;
    }

    private static function factory(): array
    {
        return json_decode(file_get_contents(__DIR__.'/factory.json'), true, flags: JSON_THROW_ON_ERROR);
    }

    public static function check(array $items): void
    {
        if (!array_is_list($items) || count($items)>500) {
            throw new BadFrame();
        }
        $names = [];
        foreach (array_keys(self::factory()) as $name) {
            $names[mb_convert_case($name, MB_CASE_FOLD)] = true;
        }
        foreach ($items as $item) {
            if (!is_array($item) || count($item)!==3 || !is_bool($item['archived'] ?? null)) {
                throw new BadFrame();
            }
            $name = self::title($item['name'] ?? null);
            if ($name !== $item['name']) {
                throw new BadFrame();
            }
            $key = mb_convert_case($name, MB_CASE_FOLD);
            if (isset($names[$key])) {
                throw new DuplicateName();
            }
            $names[$key] = true;
            Reader::presetValues($item['values'] ?? null);
        }
    }

    // Match the V1 portable JSON contract. Older versions inherit neutral values.
    public static function portable(mixed $json): array
    {
        $v = $json->schema_version ?? null;
        if (!is_int($v) || !isset(self::COUNTS[$v]) || !is_object($json->params ?? null)) {
            throw new BadFrame();
        }
        self::title($json->preset_name ?? null);
        $fields = (array)$json->params;
        $ports = json_decode(file_get_contents(__DIR__.'/ports.json'), true, flags: JSON_THROW_ON_ERROR);
        $frame = self::factory()['Neutral'];
        foreach (array_slice($ports,0,self::COUNTS[$v]) as $i=>[$key,,$hi]) {
            if ($i===5) {
                continue;
            }
            $x = $fields[$key] ?? null;
            $frame[$i] = $hi==1 && is_bool($x) ? (int)$x : $x;
            unset($fields[$key]);
        }
        if ($fields) {
            throw new BadFrame();
        }
        return Reader::presetValues($frame);
    }

    public static function write(string $file, string $data): void
    {
        if (is_link($file) || (file_exists($file) && !is_file($file)) || strlen($data)>self::LIMIT) {
            throw new RuntimeException();
        }
        $tmp = Reader::DIR.'/.bank-'.bin2hex(random_bytes(12));
        $stream = fopen($tmp,'xb');
        if (!$stream) {
            throw new RuntimeException();
        }
        try {
            if (!chmod($tmp,0600) || fwrite($stream,$data)!==strlen($data) ||
                !fflush($stream) || !fsync($stream) || !rename($tmp,$file)) {
                throw new RuntimeException();
            }
        } finally {
            fclose($stream);
            if (is_file($tmp)) {
                unlink($tmp);
            }
        }
        if (file_get_contents($file)!==$data) {
            throw new RuntimeException();
        }
    }

    public static function handle(?string $body): array
    {
        if (!Reader::ready() || realpath(Reader::DIR)!==Reader::DIR ||
            (fileperms(Reader::DIR)&0077)!==0 || !is_writable(Reader::DIR)) {
            throw new RuntimeException();
        }
        $guard = fopen(__FILE__,'rb');
        try {
            if (!flock($guard,LOCK_EX|LOCK_NB)) {
                throw new Busy();
            }
            $exists = file_exists(self::FILE);
            if (is_link(self::FILE) || ($exists && (!is_file(self::FILE) || filesize(self::FILE)>self::LIMIT))) {
                throw new RuntimeException();
            }
            $raw = $exists ? file_get_contents(self::FILE) : '[]';
            try {
                if (!str_starts_with(ltrim($raw),'[')) {
                    throw new RuntimeException();
                }
                $rows = json_decode($raw,true,6,JSON_THROW_ON_ERROR);
                self::check($rows);
            } catch (\Throwable $e) {
                // A corrupt bank must never be treated as an empty one.
                throw new RuntimeException('Invalid bank',0,$e);
            }
            if ($body !== null) {
                $op = strlen($body)<=32768 ? json_decode($body,false,10) : null;
                if (!is_object($op) || !is_string($op->action ?? null)) {
                    throw new BadFrame();
                }
                $keys = match ($op->action) {
                    'save' => ['session','revision'],
                    'import' => ['preset'],
                    'rename' => ['newName'],
                    'archive','restore' => [],
                    default => throw new BadFrame(),
                };
                if (array_diff(array_keys((array)$op), ['action','name','version',...$keys])) {
                    throw new BadFrame();
                }
                if (($op->version ?? '')!==hash('sha256',$raw)) {
                    throw new BankConflict();
                }
                $name = self::title($op->name ?? null);
                if ($op->action==='save' || $op->action==='import') {
                    $values = $op->action==='save'
                        ? Reader::confirmed(json_encode(['session'=>$op->session ?? null,
                            'revision'=>$op->revision ?? null],JSON_THROW_ON_ERROR),false)['values']
                        : self::portable($op->preset ?? null);
                    $rows[] = ['name'=>$name,'values'=>$values,'archived'=>false];
                } else {
                    $i = array_search($name,array_column($rows,'name'),true);
                    if ($i===false) {
                        throw new BankConflict();
                    }
                    if ($op->action==='rename') {
                        $rows[$i]['name'] = self::title($op->newName ?? null);
                    } else {
                        $rows[$i]['archived'] = $op->action==='archive';
                    }
                }
                self::check($rows);
                $next = json_encode($rows, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
                if ($exists) {
                    self::write(self::PREVIOUS,$raw);
                }
                self::write(self::FILE,$next);
                $raw = $next;
            }
            return ['version'=>hash('sha256',$raw),'items'=>$rows];
        } finally {
            fclose($guard);
        }
    }
}

final class DuplicateName extends RuntimeException {}
final class BankConflict extends RuntimeException {}
