import '../ui-icons.css';

// Use vector artwork instead of Unicode pictographs, which iOS may render as emoji.
const paths = {
  '✳':'M12 3v18M3 12h18M5.6 5.6l12.8 12.8M5.6 18.4 18.4 5.6',
  '✦':'m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5Z',
  '↗':'M5 19 19 5M5 5h14v14','↘':'M5 5 19 19M5 19h14V5',
  '↖':'M19 19 5 5M5 19V5h14','↙':'M19 5 5 19M5 5v14h14',
  '→':'M3 12h18m-7-7 7 7-7 7','←':'M21 12H3m7-7-7 7 7 7',
  '↓':'M12 3v18m-7-7 7 7 7-7','↑':'M12 21V3m-7 7 7-7 7 7',
  '◇':'m12 3 9 9-9 9-9-9Z','◈':'m12 3 9 9-9 9-9-9Zm0 5 4 4-4 4-4-4Z',
  '□':'M4 4h16v16H4Z','✓':'m5 12 4 4L19 6','✔':'m5 12 4 4L19 6',
  '♡':'M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z',
  '♥':'M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z',
  '✿':'M12 9c-6-10-12 0-3 3-10 6 0 12 3 3 6 10 12 0 3-3 10-6 0-12-3-3Z',
  '♧':'M12 21v-8c-9 9-12-5-4-5-4-9 12-9 8 0 8 0 5 14-4 5',
  '◒':'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0Zm0 0h18',
  '★':'m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9Z'
};
const symbolPattern = /[✳✦↗↘↖↙→←↓↑◇◈□✓✔♡♥✿♧◒★][\uFE0E\uFE0F]?/gu;
const excluded = 'script,style,textarea,input,select,option,svg,code,pre,[contenteditable="true"]';
function replaceSymbols(root) {
  if (root.nodeType === 1 && root.closest(excluded)) return;
  const nodes = [];
  if (root.nodeType === 3) nodes.push(root);
  else {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) nodes.push(walker.currentNode);
  }
  for (const node of nodes) {
    if (!node.parentElement || node.parentElement.closest(excluded)) continue;
    const text = node.textContent;
    const matches = [...text.matchAll(symbolPattern)];
    if (!matches.length) continue;
    const fragment = document.createDocumentFragment();
    let offset = 0;
    for (const match of matches) {
      fragment.append(document.createTextNode(text.slice(offset, match.index)));
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('class', 'ui-vector-icon');
      svg.setAttribute('aria-hidden', 'true');
      svg.setAttribute('focusable', 'false');
      const path = document.createElementNS(svg.namespaceURI, 'path');
      path.setAttribute('d', paths[match[0][0]]);
      svg.append(path);
      fragment.append(svg);
      offset = match.index + match[0].length;
    }
    fragment.append(document.createTextNode(text.slice(offset)));
    node.replaceWith(fragment);
  }
}
replaceSymbols(document.body);
new MutationObserver(records => {
  for (const record of records) {
    if (record.type === 'characterData') replaceSymbols(record.target);
    else record.addedNodes.forEach(replaceSymbols);
  }
}).observe(document.body, { childList: true, subtree: true, characterData: true });
