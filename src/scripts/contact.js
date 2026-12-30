// Contact copies the address and says so. Its plain link to the footer is the fallback.
import { EMAIL } from '../email.mjs';

const message = document.querySelector('.copied');
let clearing;

for (const link of document.querySelectorAll('[data-contact]')) {
  link.addEventListener('click', async (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    clearTimeout(clearing);
    message.textContent = '';
    try {
      await navigator.clipboard.writeText(EMAIL);
    } catch {
      location.assign(link.hash);
      return;
    }
    message.textContent = `Copied ${EMAIL}`;
    clearing = setTimeout(() => (message.textContent = ''), 8000);
  });
}
