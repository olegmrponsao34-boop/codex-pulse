for (const button of document.querySelectorAll('[data-copy]')) {
  button.addEventListener('click', async () => {
    const input = document.getElementById(button.dataset.copy);
    if (!input) return;
    try {
      await navigator.clipboard.writeText(input.value);
      button.textContent = 'Скопировано';
    } catch {
      input.focus();
      input.select();
      document.execCommand('copy');
      button.textContent = 'Скопировано';
    }
    setTimeout(() => { button.textContent = 'Копировать'; }, 1800);
  });
}
