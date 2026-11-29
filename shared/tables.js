/*
 * The list of tables, and the table picker on every home card.
 *
 *   PIN_TABLES      one entry per table, in the order the picker shows them:
 *                   id     the value stored in localStorage 'pinballTable' and in data-table
 *                   title  the link text
 *                   href   where the link goes (the page's own file name, or index.html?table=comet)
 *   findPinTable(id)       the entry for an id, or null
 *   renderPick(nav, id)    fills the empty <nav id="pick"> from the list, marks table `id` as current,
 *                          and makes a tap on a link remember that table
 *
 * To add a table: add one entry here. Plain script, no modules, loaded before the page's other scripts.
 */
var PIN_TABLES = [
  { id: 'comet', title: 'Comet Alley', href: 'index.html?table=comet' },
  { id: 'canyon', title: 'Fossil Canyon', href: 'canyon.html' },
  { id: 'bigtop', title: 'Big Top', href: 'bigtop.html' }
];

function findPinTable(id) {
  for (var i = 0; i < PIN_TABLES.length; i++) if (PIN_TABLES[i].id === id) return PIN_TABLES[i];
  return null;
}

function renderPick(nav, currentId) {
  if (!nav) return;
  while (nav.firstChild) nav.removeChild(nav.firstChild);
  var label = document.createElement('span');
  label.textContent = 'Table';
  nav.appendChild(label);
  PIN_TABLES.forEach(function (t) {
    var a = document.createElement('a');
    a.setAttribute('data-table', t.id);
    a.setAttribute('href', t.href);
    if (t.id === currentId) a.setAttribute('aria-current', 'true');
    a.textContent = t.title;
    nav.appendChild(a);
  });
  nav.addEventListener('click', function (e) {
    var a = e.target;
    while (a && a !== nav && a.tagName !== 'A') a = a.parentNode;
    if (!a || a === nav || !a.dataset || !a.dataset.table) return;
    try {
      localStorage.setItem('pinballTable', a.dataset.table);
    } catch (x) {}
  });
}
