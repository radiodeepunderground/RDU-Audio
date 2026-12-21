"""Offline assistant checks. No Docker socket, station or network required."""
from contextlib import ExitStack, redirect_stdout
import io
import re
import os
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'tools'))
import install


actual_docker = install.docker
actual_validate = install.validate


class Assistant(unittest.TestCase):
    def setUp(self):
        stack = ExitStack()
        self.addCleanup(stack.close)
        self.parent = Path(stack.enter_context(tempfile.TemporaryDirectory())).resolve()
        self.output = stack.enter_context(redirect_stdout(io.StringIO()))
        self.addCleanup(os.umask, os.umask(0o077))
        stack.enter_context(patch.dict(os.environ, {'DOCKER_HOST': '', 'LC_ALL': 'en', 'RDU_LANG': ''}))
        stack.enter_context(patch.object(sys, 'platform', 'linux'))
        stack.enter_context(patch.object(sys, 'version_info', (3, 11)))
        stack.enter_context(patch.object(sys.stdin, 'isatty', return_value=True))
        stack.enter_context(patch.object(install.shutil, 'which', return_value='stub'))
        self.image = 'ghcr.io/azuracast/azuracast:0.24.1'
        self.rows = 'studio\t'+self.image+'\nrdu-audio-123456789abc\t'+self.image
        self.info = dict(Name='/studio', Id='a'*64, Image='local', Mounts=[],
                         Config={'Labels': {'com.docker.compose.project.working_dir':str(self.parent)}},
                         State={'Running':True}, HostConfig=dict(Privileged=False,
                         RestartPolicy={'Name':'no'}, NetworkMode='none'))
        self.spec = dict(slug='test', owner=1, mount='test.mp3', on=False, native=False, settings=False, hash='dry')
        self.root = self.parent/('.rdu-audio-'+'a'*12)
        for key in ('docker','inspect','plan','station','build','prepare','stop','backup','validate','wait_ready'):
            setattr(self, key, stack.enter_context(patch.object(install, key)))
        self.inspect.return_value = self.info
        self.plan.return_value = ({},{},[])
        self.target = 'b'*64
        self.station.side_effect = lambda cid,mode='inspect',*args: (
            dict(self.spec,hash=self.target,on=True) if mode in ('plan','attach') else self.spec)
        self.prepare.return_value = 'candidate'
        self.docker.side_effect = lambda cmd,*a,**kw: {'context':'unix://local','ps':self.rows,
                                                       'exec':'','start':''}[cmd]

    def invoke(self, *args, answers=()):
        with patch.object(sys, 'argv', ['install.py','--guided',*args]), patch('builtins.input', side_effect=answers):
            install.main()

    def test_native_preflight(self):
        self.spec['native'] = True
        with self.assertRaisesRegex(RuntimeError, install.message('Cancelled', 'Annulé')):
            self.invoke('install', answers=['studio.invalid',''])
        self.assertIn(install.message('will stay OFF', 'restera OFF'), self.output.getvalue())
        self.stop.assert_not_called()
        self.build.assert_not_called()

    def test_guard_validation(self):
        state = dict(original=self.spec, installed='new', folder=str(self.parent))
        with patch.object(install, 'verify_kit') as kit:
            self.station.side_effect = None
            for native in (True, False):
                self.station.return_value = dict(self.spec, native=native, on=True, hash='new')
                self.docker.reset_mock()
                actual_validate('mock', state, True)
                commands = str(self.docker.call_args_list)
                self.assertIn('liquidsoap', commands)
                self.assertEqual('control.sock' in commands, not native)
            self.assertEqual(kit.call_count, 2)
            self.assertIn('RDU Audio OFF', self.output.getvalue())
            self.station.return_value = dict(self.spec, native=True, on=True, hash='drift')
            with self.assertRaisesRegex(RuntimeError, 'AutoDJ'):
                actual_validate('mock', state, True)
            self.station.return_value = dict(self.spec, native=None, on=True, hash='new')
            with self.assertRaisesRegex(RuntimeError, 'AutoDJ'):
                actual_validate('mock', state, True)

    def test_native_install_recheck_and_rollback(self):
        self.spec['native'] = True
        self.test_install_recheck_and_rollback()

    def test_previous_version(self):
        self.invoke('install',answers=['studio.invalid','studio'])
        path = self.root/'state.json'
        old = install.json.loads(path.read_text())
        del old['original']['native']
        path.write_text(install.json.dumps(old))
        self.stop.reset_mock()
        with self.assertRaisesRegex(RuntimeError, 'Lite'):
            self.invoke('rollback')
        self.stop.assert_not_called()

    def test_check_default(self):
        self.invoke()
        self.inspect.assert_called_once_with('studio')
        self.validate.assert_called_once()
        self.assertFalse(self.root.exists())
        self.stop.assert_not_called()

    def test_multiple_containers(self):
        self.rows += '\nother\t'+self.image
        with self.assertRaisesRegex(RuntimeError, install.message('Invalid selection', 'Sélection invalide')):
            self.invoke('check', answers=[''])
        self.inspect.assert_not_called()
        self.info['Name'] = '/other'
        self.invoke('check',answers=['2'])
        self.inspect.assert_called_once_with('other')

    def test_no_candidate(self):
        self.rows = 'other\tunrelated:1'
        with self.assertRaisesRegex(RuntimeError, install.message('No original', 'Aucun conteneur')):
            self.invoke()
        self.inspect.assert_not_called()

    def test_refuse_public_ports(self):
        self.info['HostConfig'].update(NetworkMode='bridge',PortBindings={'80/tcp':[{'HostIp':'0.0.0.0'}]})
        with self.assertRaisesRegex(RuntimeError, install.message('loopback', 'boucle locale')):
            self.invoke('install')
        self.station.assert_not_called()

    def test_invalid_host(self):
        for host in ('http://studio.invalid','https://studio.invalid/path','lab:65536','a..b','user@lab'):
            with self.assertRaises(RuntimeError):
                self.invoke('install', answers=[host])
        self.build.assert_not_called()
        self.assertFalse(self.root.exists())

    def test_cancellation(self):
        for answer in ('','yes','other'):
            with self.assertRaisesRegex(RuntimeError, install.message('Cancelled', 'Annulé')):
                self.invoke('install', answers=['studio.invalid',answer])
        self.build.assert_not_called()
        self.stop.assert_not_called()
        self.assertFalse(self.root.exists())

    def test_refuse_automatic_confirmation(self):
        with self.assertRaisesRegex(RuntimeError, install.message('Interactive', 'Confirmation interactive')):
            self.invoke('install','studio','--yes')
        self.docker.assert_not_called()

    def test_install_recheck_and_rollback(self):
        self.invoke('install',answers=['https://STUDIO.invalid:8443/','studio'])
        self.assertIn('RDU Audio OFF' if self.spec['native'] else install.message('Active', 'Actif'), self.output.getvalue())
        self.build.assert_called_once()
        self.assertEqual(self.build.call_args.args[-1],'studio.invalid:8443')
        self.stop.assert_called_once_with(self.info['Id'])
        self.backup.assert_called_once()
        state = self.root/'state.json'
        saved = install.json.loads(state.read_text())
        self.assertEqual(saved['phase'],'active')
        self.info['State']['Running'] = False
        candidate = dict(self.info, Name='/rdu-audio-123456789abc', State={'Running':True},
                         Mounts=[dict(Destination=t,Source=saved['folder']+'/kit/'+s,RW=False)
                                 for t,s in [(install.PLUGIN,'plugin'),(install.SO,'rdubeta.so')]])
        self.inspect.side_effect = lambda cid: candidate if cid=='candidate' else self.info
        self.invoke('install')
        self.stop.assert_called_once()
        with self.assertRaisesRegex(RuntimeError, install.message('Cancelled', 'Annulé')):
            self.invoke('rollback', answers=[''])
        self.stop.assert_called_once()
        self.station.side_effect = [dict(self.spec,on=True,hash=self.target), {}, self.spec]
        self.invoke('rollback', answers=['studio'])
        self.stop.assert_called_with('candidate')
        self.assertEqual(install.json.loads(state.read_text())['phase'],'restored')
        self.assertIn(install.message('Rollback complete', 'Retour terminé'), self.output.getvalue())
        self.docker.assert_called_with('start',self.info['Id'])


    def test_interrupted_attach(self):
        statefile = self.root/'state.json'
        current = self.spec
        candidate = dict(self.info, Name='/rdu-audio-123456789abc', State={'Running':False})
        self.inspect.side_effect = lambda cid: candidate if cid=='candidate' else self.info
        def docker(cmd,*args,**kwargs):
            if cmd=='start':
                (candidate if args[0]=='candidate' else self.info)['State']['Running']=True
                return ''
            return {'context':'unix://local','ps':self.rows,'exec':''}[cmd]
        self.docker.side_effect=docker
        def stop(cid):
            (candidate if cid=='candidate' else self.info)['State']['Running']=False
        self.stop.side_effect=stop
        def station(cid,mode='inspect',*args):
            nonlocal current
            if mode=='plan': return {'hash':self.target}
            if mode=='attach':
                journal=install.json.loads(statefile.read_text())
                self.assertEqual((journal['phase'],journal['installed']),('attaching',self.target))
                self.assertEqual(args[-1],self.target)
                current=dict(self.spec,on=True,hash=self.target)
                raise RuntimeError('lost reply')
            if mode=='detach':
                self.assertEqual(args[0],self.target)
                current=self.spec
            return current
        self.station.side_effect=station
        with self.assertRaisesRegex(RuntimeError,'lost reply'):
            self.invoke('install',answers=['studio.invalid','studio'])
        self.assertEqual(install.json.loads(statefile.read_text())['phase'],'restored')
        self.assertTrue(self.info['State']['Running'])
        self.assertFalse(candidate['State']['Running'])
        self.assertFalse(current['on'])

    def test_recover_stopped_candidate_without_autodj(self):
        self.info['State']['Running']=False
        candidate=dict(self.info,State={'Running':True})
        self.inspect.side_effect=[self.info,self.info,candidate,self.info]
        self.wait_ready.side_effect=RuntimeError('backend unavailable')
        self.station.side_effect=[dict(self.spec,on=True,hash=self.target),{},self.spec]
        state=dict(base='base',candidate='copy',original=self.spec,installed=self.target,
                   phase='attaching',folder=str(self.parent))
        with patch.object(install,'verify_kit'):
            install.restore(self.parent/'state.json',state)
        self.wait_ready.assert_not_called()
        self.assertEqual([x.args for x in self.docker.call_args_list],[('start','copy'),('start','base')])
        self.assertEqual(self.station.call_args_list[1].args[1],'detach')
        self.stop.assert_called_once_with('copy')
        self.validate.assert_called_once_with('base',state,False)
        self.assertEqual(state['phase'],'restored')

    def test_recovery_refuses_drift(self):
        candidate=dict(self.info,State={'Running':True})
        self.info['State']['Running']=False
        self.inspect.side_effect=lambda cid: candidate if cid=='copy' else self.info
        state=dict(base='base',candidate='copy',original=self.spec,installed=self.target,phase='active')
        for change in (dict(hash='other'),dict(owner=99),dict(native=True)):
            self.station.side_effect=[{**self.spec,'on':True,'hash':self.target,**change}]
            with self.assertRaises(RuntimeError):
                install.restore(self.parent/'state.json',state)
        self.docker.assert_not_called()
        self.stop.assert_not_called()


class AssistantFrench(Assistant):
    # Exercise the same installation, refusal and rollback branches in both languages.
    def setUp(self):
        super().setUp()
        os.environ['LC_ALL'] = 'fr_CA.UTF-8'

    def test_explicit_language(self):
        self.invoke('--lang', 'en')
        self.assertIn('Private test only', self.output.getvalue())
        self.invoke('check', '--lang=fr')
        self.assertIn('Test privé uniquement', self.output.getvalue())

    def test_station_messages(self):
        reasons = re.findall(r"need\(.*?,\s*'([^']+)'\);", (install.ROOT/'tools/station.php').read_text(), re.S)
        self.assertEqual(set(reasons), set(install.STATION_ERRORS))
        # Use the actual diagnostic parser with simulated subprocess output.
        docker = actual_docker
        with patch.object(install.sp, 'run') as command:
            command.return_value.returncode = 1
            for key, translation in install.STATION_ERRORS.items():
                command.return_value.stderr = ('RDU: '+key+'\n').encode()
                for code, expected in [('fr', translation), ('en', key)]:
                    with self.subTest(key=key, lang=code), patch.object(sys, 'argv', ['install.py','--lang',code]):
                        with self.assertRaises(RuntimeError) as raised:
                            docker('exec')
                        self.assertEqual(str(raised.exception), expected)
            command.return_value.stderr = b'RDU: unexpected private data\n'
            with self.assertRaisesRegex(RuntimeError,'Échec de Docker exec'):
                docker('exec')


if __name__ == '__main__':
    unittest.main()
