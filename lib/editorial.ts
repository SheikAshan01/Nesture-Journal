export function validEditorialInput(status: string | undefined, language: string | undefined, date?: string) {
  return (
    (status === undefined ||
      ['DRAFT', 'PENDING_APPROVAL', 'PUBLISHED', 'SCHEDULED', 'ARCHIVED'].includes(status)) &&
    (language === undefined || ['ta', 'hi', 'en'].includes(language)) &&
    (status !== 'SCHEDULED' || (typeof date === 'string' && Date.parse(date) > Date.now()))
  );
}
