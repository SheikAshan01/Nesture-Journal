export function validEditorialInput(status: string | undefined, language: string | undefined, date?: string) {
  return (
    (status === undefined ||
      ['DRAFT', 'PENDING_APPROVAL', 'PUBLISHED', 'SCHEDULED', 'ARCHIVED'].includes(status)) &&
    (language === undefined || ['ta', 'hi', 'en'].includes(language)) &&
    (status !== 'SCHEDULED' || (typeof date === 'string' && Date.parse(date) > Date.now()))
  );
}

export function publicationTime(day:unknown, previous:Date|null=null, now=new Date()){
  if(day===undefined || day===null || day==='')return previous || now;
  if(typeof day!=='string' || !/^\d{4}-\d{2}-\d{2}$/.test(day))return null;
  const parsed=new Date(day+'T00:00:00.000Z');
  if(!Number.isFinite(+parsed) || parsed>now || parsed.toISOString().slice(0,10)!==day)return null;
  return day===now.toISOString().slice(0,10) ? now : parsed;
}
