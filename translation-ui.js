'use strict';
window.TRIP_JAPANESE = (() => {
  const pairs = {'ja-zh':['ja','zh-TW'],'zh-ja':['zh-TW','ja']};
  const speechLanguage = language => language==='ja'?'ja-JP':'zh-TW';
  let recognition;

  function view(cloud) {
    const available=!!cloud?.signedIn;
    return '<article class="panel"><h2>日文即時翻譯</h2><p class="muted">'+
      (cloud?'輸入或說出一句話，即可在日文和繁體中文之間翻譯。站內翻譯需 Google 登入與網路。':
        '可在連網時開啟 Google 翻譯，或到正式網站登入使用站內翻譯。')+'</p>'+
      '<form id="translation-form" class="form-grid section">'+
      '<label>翻譯方向<select name="direction"><option value="ja-zh">日文 → 繁體中文</option><option value="zh-ja">繁體中文 → 日文</option></select></label>'+
      '<label class="wide">原文<textarea name="original" rows="4" maxlength="500" required lang="ja" placeholder="例：この電車は上野に行きますか？"></textarea></label>'+
      '<div class="tools-row wide"><button type="submit" class="btn primary" '+(available?'':'disabled')+'>翻譯</button>'+
      (cloud?'<button type="button" class="btn" id="translation-login" '+(available?'hidden':'')+'>使用 Google 登入</button>':'')+
      '<button type="button" class="btn" id="translation-dictate" hidden>說話翻譯</button>'+
      '<a class="btn" id="translation-google" target="_blank" rel="noopener noreferrer" href="https://translate.google.com/?sl=ja&amp;tl=zh-TW&amp;op=translate">開啟 Google 翻譯</a></div>'+
      '<p class="small wide" role="status" id="translation-status"></p>'+
      '<label class="wide">譯文<textarea name="translation" rows="4" lang="zh-TW" readonly></textarea></label>'+
      '<div class="tools-row wide"><button type="button" class="btn" id="translation-copy" disabled>複製譯文</button><button type="button" class="btn" id="translation-read" disabled>朗讀譯文</button></div>'+
      '</form></article>';
  }

  function mount(cloud,loginMessage='') {
    if(recognition){
      const previous=recognition;
      recognition=null;
      try{previous.abort();}catch{}
    }
    const form=document.getElementById('translation-form');
    if(!form)return;
    const field=form.elements;
    const original=field.original;
    const output=field.translation;
    const status=form.querySelector('#translation-status');
    const submit=form.querySelector('[type=submit]');
    const login=form.querySelector('#translation-login');
    const dictate=form.querySelector('#translation-dictate');
    const copy=form.querySelector('#translation-copy');
    const play=form.querySelector('#translation-read');
    const external=form.querySelector('#translation-google');
    const Voice=window.SpeechRecognition||window.webkitSpeechRecognition;
    let sequence=0;
    let expired=false;
    function reset(message=''){
      sequence++;
      const [source,target]=pairs[field.direction.value];
      original.lang=speechLanguage(source);
      output.lang=speechLanguage(target);
      original.placeholder=source==='ja'?'例：この電車は上野に行きますか？':'例：請問這班電車有到上野嗎？';
      external.href='https://translate.google.com/?'+new URLSearchParams({sl:source,tl:target,text:original.value,op:'translate'});
      output.value='';
      copy.disabled=true;
      play.disabled=true;
      submit.disabled=!cloud?.signedIn||expired;
      status.textContent=message;
    }
    async function translate() {
      const text=original.value.trim();
      if(!text){reset('請輸入要翻譯的文字。');return;}
      if(!cloud?.signedIn||expired){reset('請登入 Google，或使用 Google 翻譯。');return;}
      reset('翻譯中…');
      const request=sequence;
      const [source,target]=pairs[field.direction.value];
      submit.disabled=true;
      try{
        const result=await cloud.translate(source,target,text);
        if(request!==sequence||!form.isConnected)return;
        output.value=result.text;
        copy.disabled=false;
        play.disabled=!window.speechSynthesis||!window.SpeechSynthesisUtterance;
        status.textContent='已完成翻譯。';
      }catch(error){
        if(request!==sequence||!form.isConnected)return;
        if(error.status===401){
          expired=true;
          if(login)login.hidden=false;
        }
        status.textContent=expired?'登入已過期，請重新登入。':error.status===429?
          '站內翻譯額度已用完，可開啟 Google 翻譯。':'暫時無法翻譯，請重試或開啟 Google 翻譯。';
      }finally{
        if(request===sequence)submit.disabled=expired;
      }
    }
    form.addEventListener('submit',event=>{event.preventDefault();event.stopPropagation();translate();});
    original.addEventListener('input',()=>reset());
    field.direction.addEventListener('change',()=>{
      if(recognition)recognition.abort();
      reset();
    });
    login?.addEventListener('click',async()=>{
      login.disabled=true;
      try{await cloud.login('translate');}
      catch{status.textContent='無法開啟登入，請用 Safari 或 Chrome 重試。';login.disabled=false;}
    });
    copy.addEventListener('click',async()=>{
      try{await navigator.clipboard.writeText(output.value);status.textContent='已複製譯文。';}
      catch{output.select();status.textContent='已選取譯文，可使用裝置的複製功能。';}
    });
    play.addEventListener('click',()=>{
      const speech=new SpeechSynthesisUtterance(output.value);
      speech.lang=output.lang;
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(speech);
    });
    dictate.hidden=!Voice||!cloud?.signedIn;
    dictate.addEventListener('click',()=>{
      if(recognition)return;
      if(expired){status.textContent='請重新登入後再說話翻譯。';return;}
      const voice=new Voice();
      recognition=voice;
      voice.lang=original.lang;
      voice.onresult=event=>{
        if(recognition!==voice||!form.isConnected)return;
        original.value=event.results[0][0].transcript.slice(0,500);
        translate();
      };
      voice.onerror=()=>{
        if(recognition===voice)status.textContent='未取得語音。可檢查麥克風權限，或直接輸入文字。';
      };
      voice.onend=()=>{
        if(recognition!==voice)return;
        recognition=null;
        dictate.disabled=false;
        if(status.textContent==='正在聆聽…')status.textContent='未聽到語音，請再試一次。';
      };
      try{voice.start();dictate.disabled=true;status.textContent='正在聆聽…';}
      catch{recognition=null;status.textContent='無法開始錄音，可直接輸入文字。';}
    });
    reset(loginMessage||(!Voice&&cloud?.signedIn?'這個瀏覽器可用鍵盤輸入。手機也可使用鍵盤的聽寫功能。':''));
  }

  return {view,mount};
})();
