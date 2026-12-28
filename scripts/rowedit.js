// Edit and Delete on a table of rows, used by the list view and the watchlist
(function () {
    const status = document.getElementById('status');

    function show(msg) {
        status.textContent = msg;
        status.className = 'error';
    }

    function send(table, method, body) {
        return fetch('/row', {
            method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(Object.assign({ database: table.dataset.db, table: table.dataset.table }, body))
        }).then((r) => r.json()).then((d) => {
            if (d.messageType === 'success') return location.reload();
            show(d.message);
        });
    }

    function setEditing(tr, on) {
        tr.classList.toggle('editing', on);
        tr.querySelector('.edit').hidden = on;
        tr.querySelector('.delete').hidden = on;
        tr.querySelector('.save').hidden = !on;
        tr.querySelector('.cancel').hidden = !on;
    }

    function startEdit(tr) {
        tr.querySelectorAll('td[data-col]').forEach((td) => {
            if (td.dataset.readonly === 'true') return;
            const choices = td.dataset.options ? td.dataset.options.split(',') : null;
            const input = document.createElement(choices ? 'select' : 'input');
            if (choices) input.append(...choices.map((c) => new Option(c, c)));
            else input.type = 'text';
            input.value = td.dataset.null === 'true' ? '' : td.dataset.value;
            input.setAttribute('aria-label', td.dataset.label || td.dataset.col);
            td.textContent = '';
            td.appendChild(input);
        });
        setEditing(tr, true);
    }

    document.addEventListener('click', (e) => {
        const btn = e.target.closest('table[data-table] button');
        if (!btn) return;
        const table = btn.closest('table');
        const tr = btn.closest('tr');
        const key = JSON.parse(tr.dataset.key);

        if (btn.classList.contains('edit')) return startEdit(tr);
        if (btn.classList.contains('cancel')) return location.reload();

        if (btn.classList.contains('save')) {
            const values = {};
            tr.querySelectorAll('td[data-col] input, td[data-col] select').forEach((i) => { values[i.parentNode.dataset.col] = i.value; });
            send(table, 'PUT', { key, values }).catch(() => show('Error saving the row'));
        }

        if (btn.classList.contains('delete')) {
            const name = tr.dataset.name ? `“${tr.dataset.name}”` : 'this row';
            if (!confirm(`Delete ${name} permanently?`)) return;
            send(table, 'DELETE', { key }).catch(() => show('Error deleting the row'));
        }
    });
})();
