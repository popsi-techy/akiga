"""Puts a changed player.html around an existing tour file, without capturing again."""
import re, sys
here = sys.path[0]
out = sys.argv[1]
old = open(out, encoding='utf-8').read()
data = re.search(r'const TOUR = (\{.*?\});\n  \(\(\) => \{', old, re.S).group(1)
title = re.search(r'<title>(.*?)</title>', old).group(1)
p = open(f'{here}/player.html', encoding='utf-8').read().replace('<title>Product tour</title>', f'<title>{title}</title>')
i = p.index('/*TOUR*/null')
p = p[:i] + data + p[i + len('/*TOUR*/null'):]
open(out, 'w', encoding='utf-8').write(p)
print('rebuilt', out)
