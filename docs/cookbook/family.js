'use strict';
const $=id=>document.getElementById(id);
const limits={title:100,author:80,ingredients:8000,steps:16000,story:3000};
const maxBytes=25000000;
function validate(data){
  if(data?.format!=='leggacy-1'||!Array.isArray(data.books)||!data.books.length||data.books.length>500) throw Error('Choose a Leggacy family file.');
  return data.books.map(book=>{
    if(!Array.isArray(book)||!book.length||book.length>100)throw Error('Invalid version history.');
    return book.map(v=>{
      const clean={};
      for(const [key,max] of Object.entries(limits)){
        if(typeof v[key]!=='string'||v[key].length>max||(!v[key].trim()&&key!=='story'))throw Error('Check the '+key+' field.');
        clean[key]=v[key].trim();
      }
      for(const [key,type] of [['photo',/^data:image\/(jpeg|png|webp);base64,/],['clip',/^data:audio\/(webm|mp4|mpeg|ogg|wav);base64,/]]){
        if(v[key]&&(typeof v[key]!=='string'||v[key].length>6700000||!type.test(v[key])||/[^A-Za-z0-9+/=]/.test(v[key].split(';base64,').slice(1).join(','))))throw Error('Unsupported '+key+' attachment.');
        clean[key]=v[key]||'';
      }
      return clean;
    });
  });
}
if(typeof module!=='undefined')module.exports={validate};
else start();
function start(){
  let db,books=[],editing=null,recording,voice,stream,interval;
  const say=t=>$('status').textContent=t;
  const error=t=>$('error').textContent=t;
  const req=indexedDB.open('leggacy-family',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('books',{keyPath:'id',autoIncrement:true});
  req.onerror=()=>say('Storage unavailable. Try a regular browser window.');
  req.onsuccess=()=>{db=req.result;refresh()};
  function refresh(){
    const read=db.transaction('books').objectStore('books').getAll();
    read.onsuccess=()=>{books=read.result.reverse();render()};
    read.onerror=()=>say('Unable to read this book.');
  }
  function write(fn){
    return new Promise((resolve,reject)=>{
      const tx=db.transaction('books','readwrite');
      tx.oncomplete=()=>{refresh();resolve()};
      tx.onabort=()=>reject(Error('Could not save. Check available space and retry.'));
      fn(tx.objectStore('books'));
    });
  }
  function node(parent,tag,text){
    const el=document.createElement(tag);el.textContent=text;parent.append(el);return el;
  }
  function row(parent){const div=node(parent,'div','');div.className='row';return div}
  function action(parent,text,fn){const b=node(parent,'button',text);b.onclick=fn;return b}
  function render(){
    const area=$('cards'),query=$('search').value.trim().toLowerCase();
    area.replaceChildren();
    for(const book of books){
      if(!book.versions.some(v=>Object.keys(limits).some(k=>v[k].toLowerCase().includes(query))))continue;
      const card=node(area,'article','');
      function show(i){
        card.replaceChildren();
        const v=book.versions[i];
        node(card,'h2',v.title);
        node(card,'p','From '+v.author);
        if(book.versions.length>1){
          const tabs=row(card);
          book.versions.forEach((x,j)=>action(tabs,j?'Version '+(j+1):'Original',()=>show(j)).setAttribute('aria-pressed',j===i));
        }
        if(v.story)node(card,'aside',v.story);
        if(v.clip){const a=node(card,'audio','');a.controls=true;a.preload='none';a.src=v.clip;a.setAttribute('aria-label','Voice memory from '+v.author)}
        if(v.photo){const img=node(card,'img','');img.loading='lazy';img.alt='Recipe card for '+v.title;img.src=v.photo}
        node(card,'h3','Ingredients');node(card,'p',v.ingredients);
        node(card,'h3','Directions');node(card,'p',v.steps);
        const bar=row(card);
        action(bar,'Add my version',()=>open(book,v));
        action(bar,'Export recipe',()=>download([book]));
        action(bar,'Delete',async()=>{
          if(confirm('Delete all versions and attachments of this recipe from this browser?')){
            try{await write(s=>s.delete(book.id));say('Recipe removed.')}catch(e){say(e.message)}
          }
        });
      }
      show(book.versions.length-1);
    }
    if(!area.children.length)node(area,'p',books.length?'No matches. Try another name or ingredient.':'Start with one family favorite. Add a recipe or import a file from a relative.');
  }
  $('search').oninput=render;
  $('print').onclick=()=>{if(books.length){$('search').value='';render();window.print()}else say('Add a recipe before printing.')};
  function download(list){
    if(!list.length)return say('Add a recipe first.');
    const blob=new Blob([JSON.stringify({format:'leggacy-1',books:list.map(b=>b.versions)})],{type:'application/json'});
    if(blob.size>maxBytes)return say('Over 25 MB. Export each recipe separately.');
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='Leggacy-'+Date.now()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    say('File requested. Check Downloads before deleting anything.');
  }
  $('backup').onclick=()=>download(books);
  $('load').onclick=()=>$('file').click();
  $('file').onchange=async e=>{
    const file=e.target.files[0];e.target.value='';if(!file)return;
    try{
      if(file.size>maxBytes)throw Error('Maximum file size is 25 MB.');
      const list=validate(JSON.parse(await file.text()));
      if(!confirm('Add '+list.length+' recipe(s) as separate copies, including any attached media?'))return;
      $('search').value='';
      await write(s=>list.forEach(versions=>s.add({versions})));say('Imported '+list.length+' recipe(s).');
    }catch(e){say(e instanceof SyntaxError?'Invalid JSON file.':e.message)}
  };
  const editor=$('editor'),entry=$('entry');
  function open(book=null,v={}){
    editing=book;entry.reset();error('');voice=null;
    $('heading').textContent=book?'Add my version':'Add a recipe';
    for(const key in limits)entry.elements.namedItem(key).value=v[key]||'';
    $('listen').hidden=true;$('timer').textContent='';
    editor.showModal();
  }
  $('add').onclick=()=>open();
  $('cancel').onclick=()=>editor.close();
  function stop(){
    clearInterval(interval);
    if(recording?.state==='recording')recording.stop();
    stream?.getTracks().forEach(t=>t.stop());
  }
  editor.onclose=()=>{stop();recording=null;$('record').textContent='Record voice';$('save').disabled=false};
  if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder)$('record').hidden=true;
  $('record').onclick=async()=>{
    if(recording?.state==='recording'){stop();return}
    error('');$('record').disabled=true;
    try{
      const mic=await navigator.mediaDevices.getUserMedia({audio:true});
      if(!editor.open){mic.getTracks().forEach(t=>t.stop());return}
      stream=mic;
      const rec=recording=new MediaRecorder(stream),chunks=[];
      rec.ondataavailable=e=>chunks.push(e.data);
      rec.onstop=()=>{
        if(recording!==rec)return;
        voice=new Blob(chunks,{type:rec.mimeType.split(';')[0]});
        $('clip').value='';$('record').textContent='Record again';$('save').disabled=false;
        $('listen').src=URL.createObjectURL(voice);$('listen').hidden=false;
      };
      rec.start();$('save').disabled=true;$('record').textContent='Stop recording';
      let seconds=0;$('timer').textContent='Recording…';
      interval=setInterval(()=>{$('timer').textContent=++seconds+' / 90 s';if(seconds>=90)stop()},1000);
    }catch{stop();error('Microphone unavailable. Attach a saved audio file instead.')}
    finally{$('record').disabled=false}
  };
  $('clip').onchange=()=>{voice=null;$('listen').hidden=true};
  function read(file){
    if(!file)return '';
    if(file.size>5000000)throw Error('Choose an attachment under 5 MB.');
    return new Promise((resolve,reject)=>{
      const reader=new FileReader();
      reader.onload=()=>resolve(reader.result);
      reader.onerror=()=>reject(Error('Could not read file.'));
      reader.readAsDataURL(file);
    });
  }
  entry.onsubmit=async e=>{
    e.preventDefault();if($('save').disabled)return;
    $('save').disabled=true;
    try{
      const v=Object.fromEntries(new FormData(entry));
      v.photo=await read($('photo').files[0]);v.clip=await read(voice||$('clip').files[0]);
      const data={format:'leggacy-1',books:[(editing?.versions||[]).concat(v)]};
      if(new Blob([JSON.stringify(data)]).size>maxBytes)throw Error('Recipe history exceeds 25 MB. Save separately.');
      const [versions]=validate(data);
      $('search').value='';
      await write(s=>editing?s.put({id:editing.id,versions}):s.add({versions}));
      editor.close();say('Saved in this browser. Export a copy to keep it safe.');
    }catch(e){error(e.message)}finally{$('save').disabled=false}
  };
  $('invite').onclick=()=>{
    $('message').value='Will you add a favorite recipe to our family cookbook? Open '+new URL('family.html',location.href).href+' and choose Add recipe. Include a story if you like. Save, choose Export recipe, then send the JSON file back to me privately.';
    $('share').showModal();
  };
  $('copy').onclick=async()=>{try{await navigator.clipboard.writeText($('message').value);$('share').close();say('Invitation copied.')}catch{$('message').select()}};
  $('done').onclick=()=>$('share').close();
  try{
    const saved=JSON.parse(localStorage.getItem('our-table-v1'))?.recipes||[];
    if(saved.length){
      $('copyLabel').hidden=false;
      const picker=$('saved');picker.add(new Option('Choose a recipe…',''));
      saved.forEach((r,i)=>picker.add(new Option(r.title,i)));
      picker.onchange=()=>{
        const r=saved[picker.value];picker.value='';if(!r)return;
        open(null,{title:r.title,story:r.notes,steps:r.steps.join('\n'),ingredients:[r.servings+' '+(r.yieldUnit||'servings'),...r.ingredients.map(x=>[x.amount,x.unit,x.name].join(' '))].join('\n')});
      };
    }
  }catch{ /* Family storage remains independent of the older book. */ }
}
