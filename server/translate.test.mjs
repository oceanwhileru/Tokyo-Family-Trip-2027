import assert from 'node:assert/strict';
import {test} from 'node:test';
import {translationInput,tripTranslator} from './translate.mjs';

test('translation supports Japanese and Traditional Chinese only', () => {
  assert.deepEqual(translationInput({source:'zh-TW',target:'ja',text:' 謝謝！　'}),{source:'zh-TW',target:'ja',text:'謝謝！'});
  assert.equal(translationInput({source:'ja',target:'ja',text:'駅'}),null);
  assert.equal(translationInput({source:'ja',target:'zh-TW',text:'𠮷'.repeat(501)}),null);
});

test('translation records only character usage and stops at its monthly allowance',async()=>{
  let data={characters:199997};
  let endpoint;
  const db={
    collection(){return {doc(){return 'month';}};},
    runTransaction(callback){return callback({get:async()=>({data:()=>data}),set:(ref,value)=>{data=value;}});}
  };
  const service=tripTranslator({db,request:async (url,body)=>{
    endpoint={url,body};
    return {data:{translations:[{translatedText:'上野站'}]}};
  }});
  await service.check();
  assert.match(endpoint.url,/\/languages$/);
  assert.equal(await service.translate({source:'ja',target:'zh-TW',text:'上野駅'}),'上野站');
  assert.deepEqual(data,{characters:200000});
  assert.equal(endpoint.body.model,'nmt');
  assert.equal(await service.translate({source:'ja',target:'zh-TW',text:'東京'}),null);
});
