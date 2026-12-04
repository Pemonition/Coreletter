const topics: Record<string, { key: string; label: string }> = {
  esportes: { key: 'esportes', label: 'Esportes' },
  ia: { key: 'ia', label: 'Inteligência artificial' },
  tecnologia: { key: 'tecnologia', label: 'Tecnologia' },
  ciencia: { key: 'ciencia', label: 'Ciência' },
  espaco: { key: 'espaco', label: 'Espaço' },
  economia: { key: 'economia', label: 'Economia' },
  'brasil-e-mundo': { key: 'brasil-e-mundo', label: 'Brasil e mundo' },
  curiosidades: { key: 'curiosidades', label: 'Curiosidades' },
};

export function newsVisual(topic?: string | null) {
  let key = (topic ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/\s+/g, '-');
  if (key === 'inteligencia-artificial') key = 'ia';
  return Object.prototype.hasOwnProperty.call(topics, key)
    ? topics[key]
    : { key: 'geral', label: 'Notícias' };
}
