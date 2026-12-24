#!/usr/bin/env python3
"""把共用的頁首標示與 <head> 套進各頁。改 src/*.html 後執行 python3 gen.py（或 python3 gen.py a 只產生一頁）。
A、B、C 各自載入自己資料夾裡的 parse.js、art.js、tools.js；總覽頁用根目錄那份。"""
import re, sys, pathlib
R = pathlib.Path(__file__).parent
PAGES = {'index': ('index.html', ''), 'a': ('a/index.html', '../'), 'b': ('b/index.html', '../'), 'c': ('c/index.html', '../')}
for k, (out, up) in PAGES.items():
    if sys.argv[1:] and k not in sys.argv[1:]: continue
    s = (R / 'src' / f'{k}.html').read_text()
    nav = ''.join(f'<a href="{up}{h}"{" aria-current=page" if k == i else ""}>{t}</a>' for i, h, t in [('index', '' if up else './', '總覽'), ('a', 'a/', 'A 版'), ('b', 'b/', 'B 版'), ('c', 'c/', 'C 版')])
    bar = f'<div class="concept"><span>概念提案，非<span class="long">宇儷國際設計</span>官方網站</span><nav aria-label="切換版本">{nav}</nav></div>'
    head = f'<!DOCTYPE html>\n<html lang="zh-Hant-TW">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1">\n<meta name="robots" content="noindex,nofollow">\n<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n<link rel="stylesheet" href="{up}kit.css">\n'
    s = s.replace('<!--BAR-->', bar).replace('<!--TOOLS-->', ''.join(f'<script src="{f}"></script>\n' for f in ('parse.js', 'art.js', 'tools.js')))
    (R / out).write_text(head + s)
