function ideas(recipes,save,exists){
 const p=$('ideas'),q=$('ideaQuery'),grid=$('ideaGrid')
 let meal=''
 function draw(){
 grid.replaceChildren()
 const hits=recipes.filter(v=>(!meal||v.meal===meal)&&(v.title+' '+v.ingredients).toLowerCase().includes(q.value.toLowerCase().trim()))
 $('ideaCount').textContent=hits.length+' '+(hits.length===1?'idea':'ideas')
 for(const v of hits){
 const b=document.createElement('button');b.className='idea'
 const small=document.createElement('small');small.textContent=v.meal+' · '+(+v.prep+Number(v.cook||0))+' min'
 const title=document.createElement('b');title.textContent=v.title;b.append(small,title);grid.append(b)
 b.onclick=()=>{
 const d=$('ideaDetail');$('ideaTitle').textContent=v.title;$('ideaMeta').textContent='AI recipe · '+v.yield+' servings · '+small.textContent
 $('ideaIngredients').textContent=v.ingredients;$('ideaSteps').textContent=v.steps.split('\n').map((s,i)=>(i+1)+'. '+s).join('\n\n')
 const add=$('saveIdea');add.textContent=exists(v)?'Already in cookbook':'Save to my cookbook';add.disabled=exists(v)
 add.onclick=async()=>{add.disabled=true;try{await save(v);d.close();p.close();window.scrollTo(0,0)}catch(e){add.disabled=false;$('ideaError').textContent=e.message}}
 $('ideaError').textContent='';d.showModal();d.scrollTop=0
 }
 }
 if(!hits.length)grid.textContent='No matches. Try another ingredient or meal.'
 }
 $('browseIdeas').onclick=()=>{q.value='';meal='';$('ideaMeal').value='';draw();p.showModal();p.scrollTop=0}
 $('ideaMeal').onchange=e=>{meal=e.target.value;draw()};q.oninput=draw
 $('dismissIdeas').onclick=()=>p.close();$('dismissIdea').onclick=()=>$('ideaDetail').close()
}
