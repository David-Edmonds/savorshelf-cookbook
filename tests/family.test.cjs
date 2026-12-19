const {test}=require('node:test');
const assert=require('node:assert/strict');
const {validate}=require('../docs/cookbook/family.js');
const original={title:'Toast',author:'Demo',ingredients:'1 slice',steps:'Toast it',story:'',photo:'data:image/png;base64,YQ==',clip:'data:audio/webm;base64,YQ=='};
const file={format:'leggacy-1',books:[[original,{...original,ingredients:'2 slices'}]]};
test('preserve versions and media',()=>assert.deepEqual(validate(JSON.parse(JSON.stringify(file))),file.books));
test('reject invalid files and unsafe media',()=>{
for(const data of [{}, {...file,books:[[]]},...['https://example.org','data:text/html;base64,YQ=='].map(photo=>({...file,books:[[{...original,photo}]]}))])assert.throws(()=>validate(data));
});