export function reportRange(month?:string) {
  const current = new Intl.DateTimeFormat('en-CA',{
    timeZone:'Asia/Bangkok',year:'numeric',month:'2-digit'
  }).format(new Date());
  const invalid = month!==undefined && !/^[1-9][0-9]{3}-(0[1-9]|1[0-2])$/.test(month);
  const selected = month && !invalid ? month : current;
  const [year,number]=selected.split('-').map(Number);
  const lastDay=new Date(Date.UTC(year,number,0)).getUTCDate();
  return {month:selected,from:selected+'-01',to:selected+'-'+lastDay,period:'day' as const,invalid};
}
