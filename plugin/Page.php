<?php
declare(strict_types=1);

namespace Plugin\DeepDiastema;

final class Page
{
    public static function render(string $action,string $token,bool $embedded,string $title): array
    {
        $read=static fn($file)=>file_get_contents(__DIR__.'/'.$file);
        $escape=static fn($value)=>htmlspecialchars($value,ENT_QUOTES|ENT_SUBSTITUTE,'UTF-8');
        $ancestor=$embedded?"'self'":"'none'";
        if ($action==='rack') {
            $script=implode("\n",array_map($read,['monitor.js','panels.js','rack.js']));
            $css=$read('rack.css');
            if ($embedded) $css.='body>header{display:none}@media(min-width:950px){.top{padding:7px 0}#library{padding:6px 12px;gap:8px}#library button{padding:6px 10px}.listen{margin-bottom:7px}#face:has(canvas){max-width:max(690px,calc((100dvh - 248px)*1.395))}}';
            $html=strtr($read('rack.html'),['%%SCRIPT%%'=>$script,'%%STYLE%%'=>$css,'%%CSRF%%'=>$escape($token),
                '%%STREAM%%'=>$escape(Binding::STREAM)]);
        } elseif ($action==='deep' && $embedded) {
            $html=strtr($read('view.html'),['%%STATION%%'=>$escape($title),'%%CSRF%%'=>$escape($token),
                '%%LIBRARY%%'=>$read('library.html'),'%%ACTIVATION%%'=>'',
                '%%TOOLS%%'=>'<button id="libraryBtn" data-fr="Mes préréglages" data-en="My presets"></button><button id="pin" disabled data-fr="Mémoriser au démarrage" data-en="Save for startup"></button>']);
            $html=str_replace('</style>','.az{display:none}body{min-height:0;background:#111315}main.shell{width:100%;margin:0;max-width:none}#deep{border:0;border-radius:0}</style>',$html);
            if (preg_match_all('~<script>(.*?)</script>~s',$html,$matches)!==1) throw new Conflict();
            $script=$matches[1][0];
        } else throw new BadFrame();
        $hash=base64_encode(hash('sha256',$script,true));
        $updates=$action==='rack'?' https://api.github.com/repos/radiodeepunderground/RDU-Audio/releases':'';
        $policy="default-src 'none'; script-src 'sha256-$hash'; style-src 'unsafe-inline'; connect-src 'self'$updates; media-src 'self'; frame-src 'self'; base-uri 'none'; frame-ancestors $ancestor; form-action 'none'";
        return [$html,$policy];
    }
}
