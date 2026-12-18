(() => {
  const markRequirements = () => {
    if (typeof S === 'undefined' || S.v !== 'documents') return;
    document.querySelectorAll('.document-card').forEach((card, index) => {
      card.classList.toggle('document-required', index < 2);
      card.classList.toggle('document-optional', index >= 2);
    });
  };
  new MutationObserver(markRequirements).observe(document.getElementById('app'), { childList: true, subtree: true });
  markRequirements();
})();
