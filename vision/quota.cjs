const pacific=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles'});
function reserve(storage,now=Date.now()){
  const day=pacific.format(now);
  const last=storage.get('budget')??{};
  const recent=(last.recent??[]).filter(t=>now-t<60000);
  const count=last.day===day?last.count:0;
  if(count>=450)return 'DAILY_LIMIT';
  if(recent.length>=12)return 'REQUEST_RATE_LIMIT';
  storage.put('budget',{day,count:count+1,recent:[...recent,now]});
  return null;
}
module.exports={reserve};
