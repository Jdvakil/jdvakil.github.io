// Use the same author order, titles and submission status as the visible list.
export function bibtex(paper) {
  const read = selector => paper.querySelector(selector).textContent.trim();
  const venue = read('.venue');
  const authors = read('.authors').replace(/[*†]/g, '');
  const collaboration = authors.split(', including ')[0];
  const author = collaboration === authors ? authors.split(', ').join(' and ') : '{' + collaboration + '}';
  const fields = { title: '{' + read('h3') + '}', author };
  let type = 'inproceedings';
  if (paper.querySelector('.pending')) {
    type = 'unpublished';
    fields.note = 'Under review at ' + venue;
  } else {
    const [name, year] = venue.split(' ');
    if (name === 'arXiv') {
      type = 'misc';
      fields.howpublished = 'arXiv preprint';
    } else {
      fields.booktitle = name;
    }
    fields.year = year;
  }
  const project = paper.querySelector('.pub-links a');
  if (project) fields.url = project.href;
  const lines = Object.entries(fields).map(([key, value]) => '  ' + key + ' = {' + value + '}');
  return '@' + type + '{' + paper.dataset.cite + ',\n' + lines.join(',\n') + '\n}';
}

export function mountCitations(dialog) {
  const field = dialog.querySelector('textarea');
  const status = dialog.querySelector('[role="status"]');
  document.querySelectorAll('[data-bib]').forEach(button => {
    button.addEventListener('click', () => {
      field.value = bibtex(button.closest('.pub'));
      status.textContent = '';
      dialog.showModal();
      field.scrollTop = 0;
    });
  });

  dialog.querySelector('[data-copy]').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(field.value);
      status.textContent = 'Copied';
    } catch {
      field.focus();
      field.select();
      status.textContent = 'Selected. Use Copy on your device.';
    }
  });
}
