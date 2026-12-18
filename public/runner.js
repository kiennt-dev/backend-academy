importScripts("./python/pyodide.js");
const send = self.postMessage.bind(self);
const ready = loadPyodide({
  indexURL: new URL("./python/", self.location.href).href,
});
self.onmessage = async ({ data }) => {
  try {
    const py = await ready;
    send({ ready: true });
    if (data.catalogue) {
      const catalogue = py.runPython(String.raw`
import builtins,json
out=[]
for obj in (builtins,str,list,tuple,dict,set,int,float,bytes,range):
    for name in dir(obj):
        if name.startswith('_'): continue
        attr=getattr(obj,name)
        if not callable(attr) or (isinstance(attr,type) and issubclass(attr,BaseException)):continue
        out.append([(obj.__name__+'.' if obj!=builtins else '')+name,attr.__doc__ or '—'])
json.dumps(out)
`);
      send({ catalogue: JSON.parse(catalogue) });
      return;
    }
    for (const [name, body] of Object.entries(data.files || {}))
      if (/^[a-zA-Z_]\w*\.py$/.test(name)) py.FS.writeFile(name, body);
    if (data.project) py.FS.writeFile("main.py", data.code);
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
def verify_calls(fn,cases):
    import ast,copy
    def equal(x,y):
        if type(x)!=type(y) or x!=y:return False
        if isinstance(y,(tuple,list)):return all(equal(a,b) for a,b in zip(x,y))
        if isinstance(y,dict):return all(equal(x[k],v) for k,v in y.items())
        return True
    for spec in cases:
        flags=spec['rules'].split()
        args=ast.literal_eval('['+spec['inputs']+']')
        if 'alias' in flags:args[1]=args[0]
        before=copy.deepcopy(args)
        got=fn(*args)
        want=ast.literal_eval(spec['output'])
        assert equal(got,want),f'Nhận {got!r}, cần {want!r}. Kiểm tra cả kiểu dữ liệu.'
        if 'keep' in flags:assert equal(args,before),'Không được sửa đầu vào.'
        if 'new' in flags:assert got is not args[0],'Cần tạo đối tượng mới.'
        if 'same' in flags:assert got is args[0],'Cần trả đúng đối tượng ban đầu.'
        if 'second' in flags:assert got is args[1],'Cần giữ đối tượng thứ hai.'
        if 'shallow' in flags:assert all(a is b for a,b in zip(got,args[0])),'Cần giữ các dòng cũ.'
        if 'deep' in flags and got is not None:assert all(a is not b for a in args[0] for b in got),'Còn dùng chung dòng.'
        if 'rows' in flags:assert len(set(map(id,got)))==len(got),'Các dòng phải độc lập.'
        if 'snapshot' in flags and got is not None:
            ids=[id(v) for group in [args[0],*got] for v in [group,*group]]
            assert len(ids)==len(set(ids)),'Bản lưu, dữ liệu gốc và bản mới còn dùng chung đối tượng.'
        if 'popkey' in flags:
            before[0].pop(before[1],None)
            assert equal(args,before),'Phải xóa đúng khóa yêu cầu và giữ nguyên các khóa khác.'
    return got
def run(t=None):
    buf=Output()
    env={'__name__':'__main__'}
    old=sys.stdin
    sys.stdin=io.StringIO(t['stdin'] if t else job['stdin'])
    result={'ok':True}
    try:
        with contextlib.redirect_stdout(buf),contextlib.redirect_stderr(buf):
            if job.get('trace'):sys.settrace(trace)
            if job.get('project'):
                # Require test evidence. A script that merely prints "ok" is insufficient.
                suit=ast.parse(job['project'],'test_main.py')
                targets={n.lineno for n in ast.walk(suit) if isinstance(n,ast.Assert)}
                seen=set()
                def watch(f,event,arg):
                    if f.f_code.co_filename=='test_main.py' and event=='line' and f.f_lineno in targets:
                        seen.add(f.f_lineno)
                    return watch
                sys.settrace(watch)
                exec(compile(suit,'test_main.py','exec'),env)
                for name,fn in list(env.items()):
                    if name.startswith('test_') and callable(fn):fn()
                sys.settrace(None)
                if not seen:raise AssertionError('Chưa có assert nào chạy trong test_main.py.')
                result['actual']=f'{len(seen)} dòng assert đã chạy'
            elif job.get('predictions'):
                tree=ast.parse(job['task']['starter'])
                calls=[n for n in ast.walk(tree) if isinstance(n,ast.Call) and isinstance(n.func,ast.Name) and n.func.id==job['task']['fn']]
                if len(calls)!=1:raise ValueError('Bài dự đoán cần đúng một lời gọi hàm mẫu.')
                calls[0].args=[ast.Constant(v) for v in t['args']]
                exec(compile(ast.fix_missing_locations(tree),'main.py','exec'),env)
                want=buf.getvalue().rstrip('\n')
                got=job['predictions'][t['index']].rstrip('\n')
                result.update(actual=got,goal=want,ok=got==want)
                if got!=want:result.update(error='So sánh từng dòng print theo thứ tự thực thi. return không tự in kết quả.')
                return result
            else:
                source=code
                if t and t.get("comment") and not re.search(r"(?m)^\s*#\s*\S",code):
                    raise AssertionError("Thêm một dòng chú thích độc lập để giải thích phép tính.")
                if t and t.get("substitute"):
                    old_number,new_number=t["substitute"]
                    source=ast.parse(code)
                    for node in ast.walk(source):
                        if isinstance(node,ast.Constant) and type(node.value) in (int,float) and node.value==old_number:
                            node.value=new_number
                exec(compile(source,'main.py','exec'),env)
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
                    if isinstance(expected,dict):
                        value=verify_calls(fn,expected['calls'])
                        expected=value
                    else:value=fn(*t['args'])
                result.update(actual=repr(value)[:240],ok=type(value)==type(expected) and value==expected)
                if not result['ok']:
                    if value is None and expected is not None: result['error']='Hàm trả None. Kiểm tra nhánh thiếu return hoặc nhầm print với return.'
                    elif type(value)!=type(expected): result['error']=f'Sai kiểu dữ liệu. Cần {type(expected).__name__}, nhận {type(value).__name__}.'
                    elif isinstance(value,str):
                        pos=next((i for i,(a,b) in enumerate(zip(value,expected)) if a!=b),min(len(value),len(expected)))
                        result['error']=f'Khác từ ký tự {pos+1}. Kiểm tra khoảng trắng, chữ hoa và xuống dòng.'
                    elif type(value) in (int,float):result['error']=f'Kết quả lệch {value-expected:+}. Kiểm tra thứ tự phép tính và trường hợp biên.'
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
        if isinstance(node,(ast.FunctionDef,ast.AsyncFunctionDef,ast.If,ast.For,ast.While)) and len(node.body)>1:
            for first,second in zip(node.body,node.body[1:]):
                if isinstance(first,(ast.Return,ast.Raise,ast.Continue,ast.Break)):
                    issues.append(f'Dòng {second.lineno} · Không thể chạy sau {type(first).__name__.lower()}.')
        if isinstance(node,ast.FunctionDef):
            used={n.id for n in ast.walk(node) if isinstance(n,ast.Name) and isinstance(n.ctx,ast.Load)}
            for arg in [*node.args.posonlyargs,*node.args.args,*node.args.kwonlyargs]:
                if not arg.arg.startswith('_') and arg.arg not in ('self','cls') and arg.arg not in used:
                    issues.append(f'Dòng {arg.lineno} · Kiểm tra tham số chưa dùng {arg.arg}.')
            if any(isinstance(x,(ast.List,ast.Dict,ast.Set)) for x in node.args.defaults):
                issues.append(f'Dòng {node.lineno} · Giá trị mặc định có thể bị sửa và dùng lại giữa các lần gọi.')
        if isinstance(node,ast.Name) and isinstance(node.ctx,ast.Store):
            if node.id in ('list','dict','str','int','input','print','len','sum'):
                issues.append(f'Dòng {node.lineno} · Tên {node.id} che khuất hàm có sẵn.')
            elif not node.id.isupper() and node.id.lower()!=node.id:
                issues.append(f'Dòng {node.lineno} · Nên dùng snake_case cho biến {node.id}.')
    for i,line in enumerate(code.splitlines(),1):
        if len(line)>79:issues.append(f'Dòng {i} · Dài hơn 79 ký tự.')
        if line!=line.rstrip():issues.append(f'Dòng {i} · Thừa khoảng trắng cuối dòng.')
except SyntaxError:pass
tests=job.get('task',{}).get('tests',[])
rows=[run(dict(t,index=i)) for i,t in enumerate(tests)] if tests else [run()]
json.dumps(dict(rows=rows,frames=frames,issues=issues[:10]))
`);
    send(JSON.parse(value));
  } catch (e) {
    send({ failure: String(e) });
  }
};
