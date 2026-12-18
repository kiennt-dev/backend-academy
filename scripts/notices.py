from pathlib import Path
import json
seen=set()
with open("THIRD-PARTY.md","w",encoding='utf8') as f:
    f.write("""# Third-party software

Runtime packages and development tools are locked in package-lock.json. The Pyodide runtime files are copied unmodified from the pyodide npm package. Source and license information is available at https://github.com/pyodide/pyodide/tree/0.27.7 and https://www.mozilla.org/MPL/2.0/ . Python is distributed under the PSF license, see https://docs.python.org/3.12/license.html . Inter and JetBrains Mono are redistributed under the SIL Open Font License.

""")
    for name,v in json.load(open("package-lock.json"))["packages"].items():
        path=Path(name)
        if not name or not path.is_dir():continue
        f.write("## "+name.split("node_modules/")[-1]+" "+v.get("version","")+" · "+v.get("license","")+"\n\n")
        for text in path.glob("*"):
            if text.is_file() and text.name.lower() in ("license","license.md","license.txt","licence","ofl.txt","copying","notice"):
                body=text.read_text(errors='replace').strip()
                if body in seen:continue
                seen.add(body)
                f.write("~~~\n"+body+"\n~~~\n\n")
