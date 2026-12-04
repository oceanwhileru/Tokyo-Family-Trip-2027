const languages = new Set(['ja','zh-TW']);
const endpoint = 'https://translation.googleapis.com/language/translate/v2';
const allowance = 200000;
const monthInPacific = new Intl.DateTimeFormat('en-CA',{
  timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit'
});

export function translationInput(data) {
  const {source,target,text} = data ?? {};
  if (!languages.has(source)||!languages.has(target)||source===target||typeof text!=='string') return null;
  const value=text.trim();
  return value&&[...value].length<=500?{source,target,text:value}:null;
}

export function tripTranslator({db,request,now=Date.now}) {
  return {
    async check() {
      await request(endpoint+'/languages');
    },
    async translate({source,target,text}) {
      const month=monthInPacific.formatToParts(now()).filter(part=>part.type!=='literal').map(part=>part.value).join('-');
      const usage=db.collection('tripTranslationUsage').doc(month);
      const characters=[...text].length;
      const reserved=await db.runTransaction(async transaction=>{
        const snapshot=await transaction.get(usage);
        const used=snapshot.data()?.characters??0;
        if(used+characters>allowance)return false;
        transaction.set(usage,{characters:used+characters});
        return true;
      });
      if(!reserved)return null;
      const response=await request(endpoint,{q:text,source,target,format:'text',model:'nmt'});
      const result=response?.data?.translations?.[0]?.translatedText;
      if(typeof result!=='string'||!result)throw new Error('Translation response unavailable');
      return result;
    }
  };
}
