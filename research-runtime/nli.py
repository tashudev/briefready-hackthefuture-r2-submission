"""Pinned public ONNX models executed locally, no external inference."""
from pathlib import Path
import sys,json,time,statistics
ROOT=Path(__file__).resolve().parent
sys.path.insert(0,str(ROOT/'runtime'))
import numpy as np
from tokenizers import Tokenizer
import onnxruntime as ort
MODELS={'minilm':'Multilingual MiniLMv2 int8','deberta':'mDeBERTa-v3-base int8'}
_sessions={}
def model_ready(key):return (ROOT/'models'/key/'checksums.sha256').exists()
def get(key):
 if key not in _sessions:
  path=ROOT/'models'/key
  config=json.loads((path/'config.json').read_text())
  tok=Tokenizer.from_file(str(path/'tokenizer.json'));tok.enable_truncation(max_length=256)
  opts=ort.SessionOptions();opts.intra_op_num_threads=2;opts.inter_op_num_threads=1
  ses=ort.InferenceSession(str(path/'model.onnx'),sess_options=opts,providers=['CPUExecutionProvider'])
  _sessions[key]=(tok,ses,{int(k):v.lower() for k,v in config['id2label'].items()})
 return _sessions[key]
def infer(key,premise,hypothesis):
 tok,ses,labels=get(key);start=time.perf_counter();e=tok.encode(premise,hypothesis)
 fields={'input_ids':e.ids,'attention_mask':e.attention_mask,'token_type_ids':e.type_ids}
 inputs={i.name:np.asarray([fields[i.name]],dtype=np.int64) for i in ses.get_inputs()}
 z=ses.run(None,inputs)[0][0];p=np.exp(z-z.max());p=p/p.sum();idx=int(np.argmax(p))
 return {'key':key,'model':MODELS[key],'prediction':labels[idx],'score':round(float(p[idx]),6),'scores':{labels[i]:round(float(v),6)for i,v in enumerate(p)},'latencyMs':round((time.perf_counter()-start)*1000,2),'authority':'advisory only'}
def compare(premise,hypothesis):
 results=[];errors=[]
 for k in MODELS:
  if not model_ready(k):errors.append({'model':k,'reason':'weights unavailable'});continue
  try:results.append(infer(k,premise,hypothesis))
  except Exception as e:errors.append({'model':k,'reason':type(e).__name__})
 return {'models':results,'unavailable':errors,'scopeMutated':False}
