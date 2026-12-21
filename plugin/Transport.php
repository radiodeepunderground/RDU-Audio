<?php
declare(strict_types=1);

namespace Plugin\DeepDiastema;

use RuntimeException;


final class Transport
{
    public static function packet(string $command): string
    {
        if (!Reader::ready() || realpath(Reader::SOCKET)!==Reader::SOCKET ||
            filetype(Reader::SOCKET)!=='socket' || fileowner(Reader::SOCKET)!==posix_geteuid()) {
            throw new RuntimeException('Control socket unavailable');
        }
        $s = socket_create(AF_UNIX, SOCK_SEQPACKET, 0);
        if (!$s) {
            throw new RuntimeException();
        }
        try {
            if (!socket_set_nonblock($s) || !@socket_connect($s, Reader::SOCKET)
                || @socket_send($s, $command, strlen($command), 0) !== strlen($command)) {
                throw new RuntimeException();
            }
            $r = [$s];
            $w = $e = null;
            $wait = $command === 'meters' ? 150000 : (preg_match('/^(pin|select|remember) /',$command) ? 1800000 : 850000);
            if (@socket_select($r, $w, $e, intdiv($wait,1000000), $wait%1000000) !== 1) {
                throw new RuntimeException();
            }
            $size = @socket_recv($s, $reply, 8192, 0);
            if (!$size || $size >= 8192) {
                throw new RuntimeException();
            }
            return $reply;
        } finally {
            socket_close($s);
        }
    }

}
