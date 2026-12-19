const {test}=require('node:test');
const assert=require('node:assert/strict');
const {validate}=require('../docs/cookbook/family.js');
const original={title:'Toast',author:'Demo',ingredients:'1 slice',steps:'Toast it',story:'',photo:'data:image/png;base64,YQ==',clip:'data:audio/webm;base64,YQ=='};
const file={format:'leggacy-1',books:[[original,{...original,ingredients:'2 slices'}]]};
test('preserve versions and media',()=>assert.deepEqual(validate(JSON.parse(JSON.stringify(file))),file.books));
test('reject invalid files and unsafe media',()=>{
for(const data of [{}, {...file,books:[[]]},...['https://example.org','data:text/html;base64,YQ=='].map(photo=>({...file,books:[[{...original,photo}]]}))])assert.throws(()=>validate(data));
});
test('single version export excludes prior media and contributor',()=>{
  const {exportVersion}=require('../docs/cookbook/family.js');
  const next={...original,author:'Other',photo:'',clip:''};
  const data={format:'leggacy-1',books:exportVersion(next).map(b=>b.versions)};
  assert.deepEqual(validate(data),[[next]]);
});
test('reject empty or nested attachment headers',()=>{
  for(const clip of ['data:audio/webm;base64,','data:audio/webm;base64,;base64,YQ==']){
    assert.throws(()=>validate({...file,books:[[{...original,clip}]]}));
  }
});
