/* Preserve values while the traveller opens another document accordion. */
document.addEventListener('click', (event) => {
  const trigger = event.target.closest('button[data-a="open-doc"]');
  if (!trigger || typeof S === 'undefined' || !S.doc) return;
  const fields = [
    ['#cit', 'cit'],
    ['#valid', 'valid'],
    ['#second', 'second'],
    ['#res', 'res']
  ];
  fields.forEach(([selector, key]) => {
    const field = document.querySelector(selector);
    if (field) S.doc[key] = field.value;
  });
}, true);
