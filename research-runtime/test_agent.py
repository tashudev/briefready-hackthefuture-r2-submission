import unittest,json
from engine import execute,plan,assess,cached
from scout import run
from unittest.mock import patch
class TestAgent(unittest.TestCase):
 def test_private_objective_never_transmitted(self):
  with patch('engine.run',return_value={'mode':'test response','observedAt':'now','queries':[],'rawBriefTransmitted':False})as fn:
   r=execute('Project confidential-client@example.com has ambiguous requirements and multilingual Hindi text.','live')
   self.assertEqual(fn.call_args.args[0],r['plan']['topics'])
   self.assertNotIn('confidential',str(fn.call_args));self.assertFalse(r['rawBriefTransmitted'])
 def test_invalid_topic_rejected(self):
  with self.assertRaises(ValueError):run(['https://example.org/private'])
 def test_no_supported_topic_abstains(self):self.assertEqual(plan('make it pretty')['status'],'clarification required')
 def test_actual_traceability_snapshot(self):
  r=execute('Improve requirements traceability and dependency detection for project scope changes.')
  self.assertGreater(len(r['sources']),10);self.assertEqual(len(r['trace']),6)
  self.assertTrue(any(s['name'].lower()=='awslabs/duvet' for s in r['sources']))
  self.assertTrue(any(s['name'].lower()=='openreqeu/dependency-detection' for s in r['sources']))
  self.assertTrue(any(s['name'].lower()=='openreqeu/dependency-detection' and s['id'] in r['selected'] and s['disposition']=='reference only' for s in r['sources']))
  self.assertFalse(r['scopeMutated']);self.assertEqual(r['state'],'approval required')
 def test_multilingual_snapshot(self):
  r=execute('Improve multilingual Hindi and Hinglish ambiguity detection')
  self.assertIn('multilingual',r['plan']['topics']);self.assertTrue(any(s['name'].lower().startswith('moritzlaurer/') and s['disposition']=='evaluation required' for s in r['sources']))
  self.assertTrue(any(q['status']=='unavailable' for q in r['queries']));self.assertEqual(r['models'][2]['correct'],10)
 def test_unknown_license_no_reuse(self):
  s={'name':'Traceability requirements', 'description':'source evidence','kind':'repository','license':'unknown','topic':'traceability','archived':False}
  self.assertEqual(assess(s)['disposition'],'reference only')
 def test_archived_rejected(self):
  s={'name':'Requirements dependency detection','description':'requirements dependency','kind':'repository','license':'MIT','topic':'dependencies','archived':True}
  self.assertEqual(assess(s)['disposition'],'rejected')
 def test_models_not_auto_selected_for_adoption(self):
  s={'name':'multilingual XNLI','description':'nli model','kind':'model','license':'MIT','topic':'multilingual','archived':False}
  self.assertEqual(assess(s)['disposition'],'evaluation required')
 def test_actual_no_auto_mutation(self):self.assertFalse(execute('Check requirements traces')['scopeMutated'])
if __name__=='__main__':unittest.main()
