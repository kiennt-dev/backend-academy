"""Check a trusted authoring archive. Python 3.10+. Do not run on untrusted inputs."""
import ast, json, zipfile, hashlib, sys, re, tempfile, subprocess, pathlib, contextlib,io
def execute(code,stdin,task=None,t=None):
    with tempfile.TemporaryDirectory() as temp:
        fn=pathlib.Path(temp,'example.py')
        if t and t.get("comment"):
            assert re.search(r"(?m)^\s*#\s*\S",code),"Missing required comment"
        if t and t.get("substitute"):
            before,after=t["substitute"]
            tree=ast.parse(code)
            for node in ast.walk(tree):
                if isinstance(node,ast.Constant) and type(node.value) in (int,float) and node.value==before:node.value=after
            code=ast.unparse(tree)
        fn.write_text(code,encoding='utf8')
        if task and task.get('fn') and isinstance(t['expected'],dict):
            helpers=pathlib.Path(__file__).resolve().parents[1].joinpath('public/runner.js').read_text().split('def verify_calls(')[1].split('def run(t=None):')[0]
            fn.write_text(code+'\ndef verify_calls('+helpers+'\nverify_calls('+task['fn']+','+repr(t['expected']['calls'])+')',encoding='utf8')
        elif task and task.get('fn'):
            fn.write_text(code+'\n__out='+task['fn']+'(*'+repr(t['args'])+')\n'+'assert __out == '+repr(t['expected'])+' and type(__out) is type('+repr(t['expected'])+')\n',encoding='utf8')
        result=subprocess.run([sys.executable,'-I','-X','utf8',str(fn)],cwd=temp,input=stdin,capture_output=True,encoding='utf8',timeout=6)
        return result.stdout.rstrip('\n'),result.stderr.strip().splitlines()[-1] if result.stderr else ''
def audit(path):
    with zipfile.ZipFile(path) as f:
        raw=f.read('academy.json')
        if 'manifest.json' in f.namelist():assert hashlib.sha256(raw).hexdigest()==json.loads(f.read('manifest.json'))['sha256']
        ls=json.loads(raw)['lessons']
    keys=set()
    def check(key):
        assert re.fullmatch('[a-zA-Z0-9][a-zA-Z0-9._-]{0,64}',key) and key not in keys,key
        keys.add(key)
    for l in ls:
        check(l['id'])
        if l.get('draft'):continue
        for key in 'title course chapter version minutes priority goals sections tasks quiz'.split():assert l[key],key
        for s in l['sections']:
            if 'example' in s:check(s['example'])
            assert s['title'] and s['body']
            for link in re.findall(r'\]\((.*?)\)',s['body']+' '+s.get('after','')):assert link.startswith('https://'), link
            if 'code' in s and 'expected' in s:
                out,err=execute(s['code'],s.get('stdin',''))
                expected=s['expected'].splitlines()
                if err:
                    assert err.split(':')[0]==expected[-1].split(':')[0] and out=='\n'.join(expected[:-1]),(out,err)
                else:assert out==s['expected'],(s['title'],out,s['expected'])
        for q in l['quiz']:
            check(q['id'])
            assert q['answers'] and (not q['options'] or set(q['answers']).issubset(q['options']))
        for task in l['tasks']+([l['final']['code']] if 'final' in l else []):
            check(task['id'])
            if task.get("sheet"):
                assert not task['tests']
                for entry in task["sheet"]:
                    assert entry["label"] and bool(entry.get("accept"))!=bool(entry.get("rubric"))
                continue
            assert task['tests']
            for t in task['tests']:
                out,err=execute(task['solution'],t.get('stdin',''),task,t)
                assert not err,(task['id'],err)
                if 'stdout' in t:assert out==t['stdout']
                if not task.get('fn'):assert out==t['expected']
                if task.get('pure'):assert not out
        if 'project' in l:
            p=l['project']
            out,err=execute(p['solution']+'\n'+p['tests'].replace('from main import',' # from main import'),'')
            assert not err,err
        print(l['id'],'OK',len(l['sections']),'sections,',len(l['quiz']),'questions,',sum(len(t['tests']) for t in l['tasks']),'cases')
if __name__=='__main__':audit(sys.argv[1])
