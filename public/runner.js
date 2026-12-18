importScripts("./python/pyodide.js");
const send = self.postMessage.bind(self);
const ready = loadPyodide({
  indexURL: new URL("./python/", self.location.href).href,
});
self.onmessage = async ({ data }) => {
  try {
    const py = await ready;
    send({ ready: true });
    for (const [name, body] of Object.entries(data.files || {}))
      if (/^[a-zA-Z_]\w*\.py$/.test(name)) py.FS.writeFile(name, body);
    py.globals.set("payload", JSON.stringify(data));
    const value = py.runPython(String.raw`
import ast,sys,io,contextlib,json,traceback,re
job=json.loads(payload)
code=job['code']
frames=[]
issues=[]
class Output(io.StringIO):
    def write(self,s):
        if self.tell()+len(s)>50000: raise RuntimeError('Quá 50.000 ký tự đầu ra')
        return super().write(s)
def trace(frame,event,arg):
    if frame.f_code.co_filename!='main.py' or len(frames)>=250 or event not in ('call','line','return','exception'):return None
    values={}
    for k,v in list(frame.f_locals.items())[:40]:
        if k.startswith('__'):continue
        if callable(v):continue
        values[k]=type(v).__name__+' · '+repr(v)[:90]+' · #'+str(id(v))[-5:]
    stack=[]
    f=frame
    while f and f.f_code.co_filename=='main.py':
        stack.insert(0,f.f_code.co_name)
        f=f.f_back
    frames.append(dict(line=frame.f_lineno,event=event,stack=stack,values=values,result=repr(arg)[:90] if event=='return' else ''))
    return trace
def run(t=None):
    buf=Output()
    env={'__name__':'__main__'}
    old=sys.stdin
    sys.stdin=io.StringIO(t['stdin'] if t else job['stdin'])
    result={'ok':True}
    try:
        with contextlib.redirect_stdout(buf),contextlib.redirect_stderr(buf):
            if job.get('trace'):sys.settrace(trace)
            exec(compile(code,'main.py','exec'),env)
            sys.settrace(None)
            if t:
                task=job['task']
                expected=t['expected']
                value=buf.getvalue().rstrip('\n')
                if task.get('fn'):
                    fn=env.get(task['fn'])
                    if not callable(fn):raise AssertionError('Thiếu hàm '+task['fn'])
                    if task.get('helper'):
                        helper=task['helper']
                        if not callable(env.get(helper)) or helper not in fn.__code__.co_names:
                            raise AssertionError('Cần gọi '+helper+' bên trong '+task['fn'])
                    value=fn(*t['args'])
                result.update(actual=repr(value)[:240],ok=type(value)==type(expected) and value==expected)
                if 'stdout' in t and buf.getvalue().rstrip('\n')!=t['stdout']:result.update(ok=False,error='Output cần là '+repr(t['stdout']))
                if task.get('pure') and buf.getvalue():result.update(ok=False,error='Hàm chỉ trả kết quả. Hãy bỏ print và mã chạy thử.')
    except BaseException as exc:
        sys.settrace(None)
        result.update(ok=False,error=''.join(traceback.format_exception(type(exc),exc,exc.__traceback__)[-4:])[-1600:])
    finally:
        sys.settrace(None)
        sys.stdin=old
    result['out']=buf.getvalue()[:50000]
    return result
try:
    tree=ast.parse(code)
    for node in ast.walk(tree):
        if isinstance(node,ast.FunctionDef) and not re.fullmatch('[a-z_][a-z_0-9]*',node.name):issues.append(f'Dòng {node.lineno} · Nên dùng snake_case cho tên hàm.')
    for i,line in enumerate(code.splitlines(),1):
        if len(line)>79:issues.append(f'Dòng {i} · Dài hơn 79 ký tự.')
        if line!=line.rstrip():issues.append(f'Dòng {i} · Thừa khoảng trắng cuối dòng.')
except SyntaxError:pass
tests=job.get('task',{}).get('tests',[])
rows=[run(t) for t in tests] if tests else [run()]
json.dumps(dict(rows=rows,frames=frames,issues=issues[:10]))
`);
    send(JSON.parse(value));
  } catch (e) {
    send({ failure: String(e) });
  }
};
