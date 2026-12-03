export async function copyReference(text: string, clipboard?: Pick<Clipboard, 'writeText'>): Promise<string> {
  if (!clipboard) return 'Cópia automática indisponível. Selecione o texto e copie manualmente.';
  try {
    await clipboard.writeText(text);
    return 'Referência copiada.';
  } catch {
    return 'Não foi possível copiar automaticamente. Selecione o texto e copie manualmente.';
  }
}

export function localAccessDate(now = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}
