import type { CitationStyle, ReferenceRecord } from '@/types/researchmate';

function authorList(reference: ReferenceRecord) {
  return reference.authors.length ? reference.authors.join(', ') : 'Unknown author';
}

function yearLabel(reference: ReferenceRecord) {
  return reference.year ? `${reference.year}` : 'n.d.';
}

export function formatReference(reference: ReferenceRecord, style: CitationStyle): string {
  const authors = authorList(reference);
  const year = yearLabel(reference);
  const title = reference.title.replace(/\.$/, '');
  const source = reference.source.replace(/\.$/, '');
  const volume = reference.volume ? `, ${reference.volume}` : '';
  const issue = reference.issue ? `(${reference.issue})` : '';
  const pages = reference.pages ? `, ${reference.pages}` : '';
  const doi = reference.doi ? ` https://doi.org/${reference.doi}` : '';

  switch (style) {
    case 'APA 7th':
      return `${authors} (${year}). ${title}. ${source}${volume}${issue}${pages}.${doi}`;
    case 'MLA':
      return `${authors}. ${title}. ${source}, ${year}${pages}.${doi}`;
    case 'Harvard': {
      const volumeIssue = reference.volume ? ` ${reference.volume}${issue}` : '';
      return `${authors} (${year}) '${title}', ${source}${volumeIssue}${pages}.${doi}`.trim();
    }
    case 'IEEE': {
      const volumeLabel = reference.volume ? `vol. ${reference.volume}` : '';
      const issueLabel = reference.issue ? `no. ${reference.issue}` : '';
      const details = [volumeLabel, issueLabel].filter(Boolean).join(', ');
      return `${authors}, ${title}, ${source}${details ? `, ${details}` : ''}${pages}, ${year}.${doi}`.trim();
    }
    case 'Chicago': {
      const volumeLabel = reference.volume ?? '';
      const issueLabel = reference.issue ? `, no. ${reference.issue}` : '';
      return `${authors}. ${title}. ${source}${volumeLabel ? ` ${volumeLabel}` : ''}${issueLabel} (${year})${pages}.${doi}`.trim();
    }
  }
}

export function formatBibliography(references: ReferenceRecord[], style: CitationStyle): string {
  return references
    .map((reference) => formatReference(reference, style))
    .sort((left, right) => left.localeCompare(right))
    .join('\n\n');
}

export function resetReferenceForm(): Omit<ReferenceRecord, 'id' | 'addedAt' | 'isSample'> {
  return {
    type: 'Journal article',
    title: '',
    authors: [],
    year: new Date().getFullYear(),
    source: '',
    volume: '',
    issue: '',
    pages: '',
    publisher: '',
    doi: '',
    url: '',
    accessed: '',
    notes: '',
  };
}
