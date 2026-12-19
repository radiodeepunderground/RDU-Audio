"""Offline assistant checks. No Docker socket, station or network required."""
from contextlib import ExitStack, redirect_stdout
import io
import os
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'tools'))
import install


class Assistant(unittest.TestCase):
    def setUp(self):
        stack = ExitStack()
        self.addCleanup(stack.close)
        self.parent = Path(stack.enter_context(tempfile.TemporaryDirectory())).resolve()
        self.output = stack.enter_context(redirect_stdout(io.StringIO()))
        self.addCleanup(os.umask, os.umask(0o077))
        stack.enter_context(patch.dict(os.environ, {'DOCKER_HOST': '', 'LC_ALL': 'en'}))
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
        self.spec = dict(slug='test', owner=1, mount='test.mp3', on=False, settings=False, hash='dry')
        self.root = self.parent/('.rdu-audio-'+'a'*12)
        for key in ('docker','inspect','plan','station','build','prepare','stop','backup','validate','wait_ready'):
            setattr(self, key, stack.enter_context(patch.object(install, key)))
        self.inspect.return_value = self.info
        self.plan.return_value = ({},{},[])
        self.station.return_value = self.spec
        self.prepare.return_value = 'candidate'
        self.docker.side_effect = lambda cmd,*a,**kw: {'context':'unix://local','ps':self.rows,
                                                       'exec':'','start':''}[cmd]

    def invoke(self, *args, answers=()):
        with patch.object(sys, 'argv', ['install.py','--guided',*args]), patch('builtins.input', side_effect=answers):
            install.main()

    def test_check_default(self):
        self.invoke()
        self.inspect.assert_called_once_with('studio')
        self.validate.assert_called_once()
        self.assertFalse(self.root.exists())
        self.stop.assert_not_called()

    def test_multiple_containers(self):
        self.rows += '\nother\t'+self.image
        with self.assertRaisesRegex(RuntimeError,'Invalid selection'):
            self.invoke('check', answers=[''])
        self.inspect.assert_not_called()
        self.info['Name'] = '/other'
        self.invoke('check',answers=['2'])
        self.inspect.assert_called_once_with('other')

    def test_no_candidate(self):
        self.rows = 'other\tunrelated:1'
        with self.assertRaisesRegex(RuntimeError, 'No original'):
            self.invoke()
        self.inspect.assert_not_called()

    def test_refuse_public_ports(self):
        self.info['HostConfig'].update(NetworkMode='bridge',PortBindings={'80/tcp':[{'HostIp':'0.0.0.0'}]})
        with self.assertRaisesRegex(RuntimeError, 'loopback'):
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
            with self.assertRaisesRegex(RuntimeError, 'Cancelled'):
                self.invoke('install', answers=['studio.invalid',answer])
        self.build.assert_not_called()
        self.stop.assert_not_called()
        self.assertFalse(self.root.exists())

    def test_refuse_automatic_confirmation(self):
        with self.assertRaisesRegex(RuntimeError,'Interactive'):
            self.invoke('install','studio','--yes')
        self.docker.assert_not_called()

    def test_install_recheck_and_rollback(self):
        self.invoke('install',answers=['https://STUDIO.invalid:8443/','studio'])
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
        with self.assertRaisesRegex(RuntimeError, 'Cancelled'):
            self.invoke('rollback', answers=[''])
        self.stop.assert_called_once()
        self.station.side_effect = [dict(self.spec,on=True), {}, self.spec]
        self.invoke('rollback', answers=['studio'])
        self.stop.assert_called_with('candidate')
        self.assertEqual(install.json.loads(state.read_text())['phase'],'restored')
        self.docker.assert_called_with('start',self.info['Id'])


if __name__ == '__main__':
    unittest.main()
