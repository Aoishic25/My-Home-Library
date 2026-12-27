// A long review shows its first few lines, with a button for the rest
document.querySelectorAll('.words').forEach(function (words) {
    words.classList.add('folded');
    if (words.scrollHeight <= words.clientHeight + 2) return words.classList.remove('folded');
    const more = document.createElement('button');
    more.type = 'button';
    more.className = 'more-words';
    more.textContent = 'Read more';
    more.setAttribute('aria-expanded', 'false');
    more.onclick = function () {
        const folded = words.classList.toggle('folded');
        more.textContent = folded ? 'Read more' : 'Show less';
        more.setAttribute('aria-expanded', String(!folded));
    };
    words.after(more);
});
