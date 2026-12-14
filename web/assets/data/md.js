/* 天机阁 · 轻量 Markdown -> HTML 渲染器（覆盖 toXxxText 输出的子集） */
(function (global) {
  'use strict';

  function esc(s) {
    return String(s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  // 内联样式：`**粗**` `*斜*` `` `代码` `` `[文](url)`
  function inline(s) {
    s = esc(s);
    // 行内代码
    s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
    // 链接
    s = s.replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
    // 粗体
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    // 斜体
    s = s.replace(/\*([^*]+)\*/g, '<em>$1</em>');
    return s;
  }

  function renderTable(rows) {
    if (rows.length < 2) return '';
    // 拆行成单元格
    const rowsCells = rows.map(function (row) {
      return row.replace(/^\s*\|/, '').replace(/\|\s*$/, '').split('|').map(function (c) { return c.trim(); });
    });
    const isSep = function (cells) { return cells.length > 0 && cells.every(function (c) { return /^:?-{2,}:?$/.test(c); }); };
    // 找分隔行
    let sepIdx = -1;
    for (let k = 0; k < rowsCells.length; k++) { if (isSep(rowsCells[k])) { sepIdx = k; break; } }
    let thead, tbody;
    if (sepIdx > 0) {
      thead = rowsCells.slice(0, sepIdx);
      tbody = rowsCells.slice(sepIdx + 1);
    } else {
      thead = [];
      tbody = rowsCells;
    }
    let html = '';
    if (thead.length) {
      html += '<table><thead><tr>' + thead[0].map(function (h) { return '<th>' + inline(h) + '</th>'; }).join('') + '</tr></thead><tbody>';
    } else {
      html += '<table><tbody>';
    }
    tbody.forEach(function (r) {
      html += '<tr>' + r.map(function (c) { return '<td>' + inline(c) + '</td>'; }).join('') + '</tr>';
    });
    html += '</tbody></table>';
    return html;
  }

  function mdToHtml(md) {
    if (md == null) return '';
    const lines = String(md).split(/\r?\n/);
    let out = '';
    let i = 0;

    // 连续行收集函数
    function collect(cond) {
      let buf = [];
      while (i < lines.length && cond(lines[i])) { buf.push(lines[i]); i++; }
      return buf;
    }
    // 处理一个“块”
    function flushList(type, items) {
      if (!items.length) return;
      const tag = type === 'ol' ? 'ol' : 'ul';
      out += '<' + tag + '>';
      items.forEach(function (it) {
        out += '<li>' + inline(it) + '</li>';
      });
      out += '</' + tag + '>';
    }

    const codeFence = /^\s*```/;
    let inCode = false, codeBuf = [];
    let listType = null, listItems = [];

    function closeList() {
      if (listItems.length) { flushList(listType, listItems); listItems = []; listType = null; }
    }

    while (i < lines.length) {
      const raw = lines[i];
      const line = raw.trim();

      // 代码块
      if (codeFence.test(raw)) {
        closeList();
        if (inCode) {
          out += '<pre><code>' + esc(codeBuf.join('\n')) + '</code></pre>';
          codeBuf = []; inCode = false;
        } else { inCode = true; }
        i++; continue;
      }
      if (inCode) { codeBuf.push(raw); i++; continue; }

      // 表格
      if (line.startsWith('|')) {
        closeList();
        const rows = collect(function (l) { return l.trim().startsWith('|'); });
        out += renderTable(rows);
        continue;
      }

      // 标题
      const hm = /^(#{1,6})\s+(.*)$/.exec(line);
      if (hm) {
        closeList();
        const lvl = hm[1].length;
        out += '<h' + lvl + '>' + inline(hm[2]) + '</h' + lvl + '>';
        i++; continue;
      }

      // 分隔线
      if (/^-{3,}$/.test(line) || /^\*{3,}$/.test(line)) {
        closeList();
        out += '<hr>';
        i++; continue;
      }

      // 引用
      if (line.startsWith('>')) {
        closeList();
        const q = collect(function (l) { return l.trim().startsWith('>'); });
        out += '<blockquote>' + q.map(function (l) {
          return '<p>' + inline(l.trim().replace(/^>\s?/, '')) + '</p>';
        }).join('') + '</blockquote>';
        continue;
      }

      // 列表（无序 / 有序）
      const ulum = /^[-*+]\s+(.+)$/.exec(line);
      const ollm = /^\d+[.)]\s+(.+)$/.exec(line);
      if (ulum || ollm) {
        const isOl = !!ollm;
        const content = ulum ? ulum[1] : ollm[1];
        if (listType !== (isOl ? 'ol' : 'ul')) closeList();
        listType = isOl ? 'ol' : 'ul';
        listItems.push(content);
        i++; continue;
      }
      closeList();

      // 空行
      if (line === '') { i++; continue; }

      // 普通段落
      const para = collect(function (l) { return l.trim() !== '' && !/^(#{1,6})\s/.test(l.trim()) && !l.trim().startsWith('|') && !/^[-*+]\s/.test(l.trim()) && !/^\d+[.)]\s/.test(l.trim()); });
      out += '<p>' + para.map(function (p) { return inline(p.trim()); }).join(' ') + '</p>';
    }
    if (inCode && codeBuf.length) out += '<pre><code>' + esc(codeBuf.join('\n')) + '</code></pre>';
    closeList();
    return out;
  }

  global.mdToHtml = mdToHtml;
})(window);