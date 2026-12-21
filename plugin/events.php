<?php
declare(strict_types=1);

// RDU Audio Beta. Installed outside AzuraCast core.
namespace Plugin\DeepDiastema;

use App\Auth;
use App\CallableEventDispatcherInterface;
use App\Controller\Frontend\DashboardAction;
use App\Enums\{GlobalPermissions, StationPermissions};
use App\Event\BuildRoutes;
use App\Http\{ServerRequest, Response};
use App\Middleware;
use App\Radio\Enums\BackendAdapters;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Slim\Routing\RouteCollectorProxy;

// A source checkout without a station binding must never break the host.
if (!is_file(__DIR__.'/Binding.php')) {
    return static function (CallableEventDispatcherInterface $events): void {};
}
foreach (['Binding','AutoDJ','Transport','Reader','Bank','Rack','Console','Page'] as $name) {
    require_once __DIR__.'/'.$name.'.php';
}

return static function (CallableEventDispatcherInterface $events): void {
    $events->addListener(\App\Event\Radio\WriteLiquidsoapConfiguration::class, AutoDJ::render(...), 9);
    $profile=['host'=>Binding::HOST,'owner'=>Binding::OWNER,'station'=>Binding::STATION];
    $allowed = static function (ServerRequest $r) use ($profile): bool {
        try {
            return $r->getUri()->getScheme() === 'https'
                && $r->getServerParam('HTTPS') === 'on'
                && $r->getServerParam('HTTP_HOST') === $profile['host']
                && $r->getHeaderLine('Host') === $profile['host']
                && !$r->getServerParam('IS_INTERNAL')
                && !$r->hasHeader('Authorization') && !$r->hasHeader('X-API-Key')
                && !isset($r->getQueryParams()['api_key']) && !isset($r->getCookieParams()['token'])
                && isset($r->getCookieParams()['app_session'])
                && !$r->getSession()->has(Auth::SESSION_MASQUERADE_USER_ID_KEY)
                && $r->getUser()->id === $profile['owner']
                && $r->getAcl()->isAllowed(GlobalPermissions::All)
                && $r->getAcl()->isAllowed(StationPermissions::View, 1);
        } catch (\Throwable) {
            return false;
        }
    };

    $events->addListener(BuildRoutes::class, static function (BuildRoutes $event) use ($profile, $allowed): void {
        $app = $event->getApp();
        // Keep the original route cache intact for instant rollback.
        $collector = $app->getRouteCollector();
        // All SPA entry points use DashboardAction. Group middleware supplies the authenticated view.
        // Keep the station view inside the plugin so a restored mount is self-contained.
        $menu = function (ServerRequest $r, RequestHandlerInterface $next) use ($allowed): ResponseInterface {
            try {
                if ($allowed($r) && !$r->getAuth()->isMasqueraded()) {
                    // Seed the owner's session before dashboard requests and the
                    // rack iframe can persist concurrent snapshots of it.
                    $r->getCsrf()->generate('rdu-beta');
                    $r->getView()->getSections()->append('bodyjs', file_get_contents(__DIR__.'/workspace.html'));
                }
            } catch (\Throwable) {
                error_log('RDU: dashboard menu unavailable');
            }
            return $next->handle($r);
        };
        foreach ($collector->getRoutes() as $route) {
            if ($route->getCallable() === DashboardAction::class) {
                $route->add($menu);
            }
        }
        if ($cache = $collector->getCacheFile()) {
            $collector->setCacheFile($cache.'.rdubeta1.php');
        }
        $app->group('/deep-diastema/station/{station_id:1}', function (RouteCollectorProxy $group) use ($profile, $allowed): void {
            $handle = function (ServerRequest $r, Response $response, array $params) use ($profile, $allowed): ResponseInterface {
                $res = $response->withHeader('Cache-Control', 'private, no-store')
                    ->withHeader('X-Content-Type-Options', 'nosniff')
                    ->withHeader('Referrer-Policy', 'no-referrer')
                    ->withHeader('Cross-Origin-Resource-Policy', 'same-origin');
                if (!$allowed($r) || $r->getQueryParams() || $r->getAuth()->isMasqueraded()) {
                    return $res->withStatus(403);
                }
                $station = $r->getStation();
                if ($station->getRadioConfigDir() !== Reader::ROOT || $station->id !== 1 || $station->short_name !== $profile['station'] || !$station->is_enabled
                    || $station->backend_type !== BackendAdapters::Liquidsoap) {
                    return $res->withStatus(404);
                }
                $action = $params['action'] ?? 'deep';
                $post = $r->getMethod() === 'POST';
                $page = in_array($action, ['rack','deep'], true);
                $dest = $r->getHeaderLine('Sec-Fetch-Dest');
                $same = $r->getHeaderLine('Sec-Fetch-Site') === 'same-origin';
                $embedded = $action === 'rack' && $dest === 'iframe';
                if ($embedded && (!$same || $r->getHeaderLine('Referer') !== 'https://'.$profile['host'].'/station/1?rdu=rack')) {
                    return $res->withStatus(403);
                }
                if (!$post && $r->getMethod() !== 'GET') {
                    return $res->withStatus(405);
                }
                if ($page && !$post) {
                    if (!$same && $r->getHeaderLine('Sec-Fetch-Site') !== 'none') {
                        return $res->withStatus(403);
                    }
                    if ($action === 'deep' && (!$same || $dest !== 'iframe')) {
                        return $res->withStatus(403);
                    }
                } elseif (!$same) {
                    return $res->withStatus(403);
                }
                if ($post) {
                    if ($r->getHeaderLine('Origin') !== 'https://'.$profile['host']
                        || $r->getHeaderLine('Content-Type') !== 'application/json'
                        || $r->hasHeader('Transfer-Encoding')) {
                        return $res->withStatus(403);
                    }
                    try {
                        $r->getCsrf()->verify($r->getHeaderLine('X-Deep-CSRF'), 'rdu-beta');
                    } catch (\App\Exception\Http\CsrfValidationException) {
                        return $res->withStatus(403);
                    }
                    $body = (string)$r->getBody();
                    if ($body === '' || strlen($body) > 32768) {
                        return $res->withStatus(413);
                    }
                } elseif (!$page && $r->getHeaderLine('X-Deep-View') !== '1') {
                    return $res->withStatus(403);
                }
                try {
                    if ($page) {
                        [$html,$policy]=Page::render($action,$r->getCsrf()->generate('rdu-beta'),
                            $embedded || $action==='deep',$station->name);
                        $res->getBody()->write($html);
                        return $res->withHeader('Content-Type','text/html; charset=utf-8')
                            ->withHeader('Content-Security-Policy',$policy)
                            ->withHeader('X-Frame-Options',$embedded || $action==='deep'?'SAMEORIGIN':'DENY');
                    }
                    $reason = AutoDJ::lockReason($station);
                    if ($reason !== null) {
                        return $res->withJson(['status'=>'autodj_locked', 'reason'=>$reason], 409);
                    }
                    return $res->withJson(Console::api($action,$post?$body:null,$r->getHeaderLine('X-RDU-Levels')==='1'));
                } catch (BadFrame | \JsonException) {
                    return $res->withJson(['status'=>'invalid'],422);
                } catch (BankConflict) {
                    return $res->withJson(['status'=>'bank_conflict'],409);
                } catch (DuplicateName) {
                    return $res->withJson(['status'=>'duplicate'],409);
                } catch (Conflict) {
                    return $res->withJson(['status'=>'stale'],409);
                } catch (Busy) {
                    return $res->withJson(['status'=>'busy'],429);
                } catch (\Throwable $e) {
                    error_log('RDU beta: '.get_class($e));
                    return $res->withJson(['status'=>'unconfirmed'],503);
                }
            };
            $group->get('', $handle)->setName('rdu:deep');
            $group->get('/{action:rack}', $handle)->setName('rdu:rack');
            $group->get('/{action:snapshot}', $handle)->setName('rdu:read');
            $group->map(['GET','POST'], '/{action:slot|bank}', $handle)->setName('rdu:data');
            $group->post('/{action:adjust|pin}', $handle)->setName('rdu:edit');
        })->add(new Middleware\Permissions(StationPermissions::View, true))
          ->add(Middleware\RequireStation::class)
          ->add(Middleware\GetStation::class)
          ->add(new Middleware\Permissions(GlobalPermissions::All))
          ->add(Middleware\RequireLogin::class)
          ->add(Middleware\Auth\StandardAuth::class)
          ->add(Middleware\InjectSession::class);
    }, -100);
};
