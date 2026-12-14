import {loadDictionary} from './core/dictionary.js';
import {unscramble, exactAnagrams, findWords, wordleSearch} from './core/engine.js';
import {sanitizeLetters, sanitizePattern} from './core/filters.js';

const $=id=>document.getElementById(id);

const toggle=$('themeToggle');
const savedTheme=localStorage.getItem('lt-theme');
if(savedTheme==='dark'||savedTheme==='light')document.documentElement.dataset.theme=savedTheme;
function syncThemeButton(){if(toggle)toggle.textContent=document.documentElement.dataset.theme==='dark'?'Light mode':'Dark mode'}
syncThemeButton();
if(toggle)toggle.addEventListener('click',()=>{const next=document.documentElement.dataset.theme==='dark'?'light':'dark';document.documentElement.dataset.theme=next;localStorage.setItem('lt-theme',next);syncThemeButton();});

const state={wordsByLength:new Map(),ready:false,results:[],visible:100};
const resultList=$('results'),count=$('resultCount'),message=$('resultMessage'),showMore=$('showMoreButton'),copy=$('copyButton');
function clean(v,w=false){return(w?sanitizeLetters(v):sanitizePattern(v)).toLowerCase()}
function setResults(items,label){state.results=items;state.visible=100;if(message)message.textContent=items.length?label:'No matches found. Try broader filters.';render()}
function setError(label){state.results=[];state.visible=100;if(message)message.textContent=label;render()}
function render(){
  if(!resultList||!count||!showMore||!copy)return;
  resultList.textContent='';const f=document.createDocumentFragment();
  for(const item of state.results.slice(0,state.visible)){const li=document.createElement('li');li.className='word-result';li.innerHTML=`<strong>${item.word}</strong><span class="score">${item.meta||`${item.word.length} letters · ${item.score} pts`}</span>`;f.append(li)}
  resultList.append(f);count.textContent=state.results.length.toLocaleString();showMore.hidden=state.visible>=state.results.length;copy.disabled=!state.results.length
}
function ready(){if(state.ready)return true;if(message)message.textContent='The dictionary is still loading.';return false}
const bind=(id,fn)=>{const el=$(id);if(el)el.addEventListener('submit',fn)};

const finderForm=$('finderForm');
if(finderForm){
  const actionRow=document.createElement('div');actionRow.className='finder-actions';actionRow.style.cssText='display:grid;grid-template-columns:minmax(0,1fr) auto auto;gap:12px;align-items:end';
  actionRow.innerHTML=`<label style="display:grid;gap:.45rem;font-weight:800;font-size:.9rem">Sort results<select id="finderSort" style="width:100%;border:1px solid var(--line);background:var(--input);color:var(--text);border-radius:14px;padding:1rem;min-height:54px"><option value="alpha">A–Z</option><option value="score">Highest tile score</option><option value="length">Longest first</option><option value="short">Shortest first</option></select></label><button class="secondary-button" id="finderShare" type="button" style="min-height:54px">Copy search link</button><button class="secondary-button" id="finderClear" type="button" style="min-height:54px">Clear filters</button>`;
  const submit=finderForm.querySelector('button[type="submit"]');submit?.insertAdjacentElement('beforebegin',actionRow);
  const ids=['finderPattern','finderStarts','finderContains','finderEnds','finderRequired','finderExcluded'];
  const params=new URLSearchParams(location.search);
  const restore={finderLength:'length',finderPattern:'pattern',finderStarts:'starts',finderContains:'contains',finderEnds:'ends',finderRequired:'required',finderExcluded:'excluded',finderSort:'sort'};
  for(const [id,key] of Object.entries(restore)){const el=$(id);const value=params.get(key);if(el&&value!==null)el.value=value;}
  function currentFinderUrl(){const url=new URL(location.href);url.search='';const values={length:$('finderLength')?.value||'',pattern:$('finderPattern')?.value||'',starts:$('finderStarts')?.value||'',contains:$('finderContains')?.value||'',ends:$('finderEnds')?.value||'',required:$('finderRequired')?.value||'',excluded:$('finderExcluded')?.value||'',sort:$('finderSort')?.value||'alpha'};for(const [key,value] of Object.entries(values)){if(value&&!(key==='sort'&&value==='alpha'))url.searchParams.set(key,value);}return url.toString();}
  $('finderShare')?.addEventListener('click',async()=>{const url=currentFinderUrl();try{await navigator.clipboard.writeText(url);$('finderShare').textContent='Link copied';setTimeout(()=>$('finderShare').textContent='Copy search link',1200)}catch{history.replaceState(null,'',url);if(message)message.textContent='Clipboard unavailable. The generated search URL is now in the browser address bar.'}});
  $('finderClear')?.addEventListener('click',()=>{ids.forEach(id=>{if($(id))$(id).value='';});if($('finderLength'))$('finderLength').value='5';if($('finderSort'))$('finderSort').value='alpha';history.replaceState(null,'',location.pathname);state.results=[];state.visible=100;render();if(message)message.textContent='Filters cleared. Enter your clues and run a search.';$('finderPattern')?.focus();});
  const responsive=document.createElement('style');responsive.textContent='@media(max-width:720px){.finder-actions{grid-template-columns:1fr!important}}';document.head.appendChild(responsive);
}

const unscramblerForm=$('unscramblerForm');
let pendingUnscramble=false;
if(unscramblerForm){
  $('unscramblerClear')?.addEventListener('click',()=>{pendingUnscramble=false;$('unscrambleLetters').value='';$('unscrambleMin').value='3';$('unscrambleMax').value='0';$('unscrambleStarts').value='';$('unscrambleContains').value='';$('unscrambleEnds').value='';$('unscrambleExcluded').value='';$('unscrambleMinScore').value='0';$('unscrambleSort').value='length';state.results=[];state.visible=100;render();if(message)message.textContent='Filters cleared. Enter your letters and search.';$('unscrambleLetters')?.focus();});
}

const anagramForm=$('anagramForm');
if(anagramForm){
  $('anagramClear')?.addEventListener('click',()=>{$('anagramLetters').value='';$('anagramStarts').value='';$('anagramContains').value='';$('anagramEnds').value='';$('anagramSort').value='alpha';$('anagramIncludeOriginal').checked=false;state.results=[];state.visible=100;render();if(message)message.textContent='Filters cleared. Enter your letters and solve.';$('anagramLetters')?.focus();});
}

const wordleForm=$('wordleForm');
if(wordleForm){
  const board=$('wordleGuesses');
  const params=new URLSearchParams(location.search);
  const stateNames=['gray','yellow','green'];
  const stateLabel={gray:'Gray / absent',yellow:'Yellow / wrong spot',green:'Green / correct spot'};
  const stateChar={gray:'x',yellow:'y',green:'g'};
  const charState={x:'gray',y:'yellow',g:'green'};
  const style=document.createElement('style');
  style.textContent='.wordle-guess-row{display:grid;grid-template-columns:minmax(130px,1fr) repeat(5,minmax(54px,72px));gap:8px;align-items:end;margin-bottom:12px}.wordle-guess-row label{display:grid;gap:6px;font-size:.78rem;font-weight:800}.wordle-guess-row select{min-height:46px;padding:.45rem;border:1px solid var(--line);border-radius:12px;background:var(--input);color:var(--text);font-weight:800}.wordle-actions{display:flex;gap:10px;flex-wrap:wrap;margin:12px 0}.wordle-help{font-size:.88rem;color:var(--muted);margin:.25rem 0 1rem}@media(max-width:720px){.wordle-guess-row{grid-template-columns:1fr 1fr 1fr}.wordle-guess-row .wordle-word{grid-column:1/-1}}';
  document.head.appendChild(style);
  function addWordleRow(word='',states=Array(5).fill('gray')){
    if((board?.children.length||0)>=6)return;
    const row=document.createElement('div');row.className='wordle-guess-row';
    row.innerHTML=`<label class="wordle-word">Guess<input class="wordleGuess" maxlength="5" inputmode="text" placeholder="CRANE" value="${word.toUpperCase()}"></label>`+states.map((state,i)=>`<label>Tile ${i+1}<select class="wordleState" aria-label="Feedback for tile ${i+1}">${stateNames.map(name=>`<option value="${name}"${name===state?' selected':''}>${stateLabel[name]}</option>`).join('')}</select></label>`).join('');
    board?.appendChild(row);
  }
  const encoded=params.get('guesses');
  if(encoded){
    for(const part of encoded.split(',').slice(0,6)){
      const [word,codes='xxxxx']=part.split(':');
      if(/^[a-z]{5}$/i.test(word))addWordleRow(word,[...codes.padEnd(5,'x').slice(0,5)].map(ch=>charState[ch]||'gray'));
    }
  }
  if(!board?.children.length)addWordleRow();
  $('wordleAddGuess')?.addEventListener('click',()=>addWordleRow());
  $('wordleClear')?.addEventListener('click',()=>{if(board){board.innerHTML='';addWordleRow();}history.replaceState(null,'',location.pathname);state.results=[];state.visible=100;render();if(message)message.textContent='Feedback cleared. Add a guess and mark each tile.';board?.querySelector('.wordleGuess')?.focus();});
  function collectWordleGuesses(){return Array.from(board?.querySelectorAll('.wordle-guess-row')||[]).slice(0,6).map(row=>({word:clean(row.querySelector('.wordleGuess')?.value||''),states:Array.from(row.querySelectorAll('.wordleState')).map(el=>el.value)})).filter(row=>row.word.length===5);}
  function currentWordleUrl(){const url=new URL(location.href);url.search='';const guesses=collectWordleGuesses();if(guesses.length)url.searchParams.set('guesses',guesses.map(row=>`${row.word}:${row.states.map(s=>stateChar[s]||'x').join('')}`).join(','));return url.toString();}
  $('wordleShare')?.addEventListener('click',async()=>{const url=currentWordleUrl();try{await navigator.clipboard.writeText(url);$('wordleShare').textContent='Link copied';setTimeout(()=>$('wordleShare').textContent='Copy search link',1200)}catch{history.replaceState(null,'',url);if(message)message.textContent='Clipboard unavailable. The generated search URL is now in the browser address bar.'}});
}

bind('unscramblerForm',e=>{e.preventDefault();if(!ready()){pendingUnscramble=true;return;}pendingUnscramble=false;const letters=clean($('unscrambleLetters').value,true);if(letters.length<2)return setResults([],'Enter at least two letters.');const minLength=Number($('unscrambleMin').value)||2,maxLength=Number($('unscrambleMax')?.value)||0,minScore=Number($('unscrambleMinScore')?.value)||0;if(maxLength&&maxLength<minLength)return setResults([],'Maximum length must be at least the minimum length.');const filters={starts:clean($('unscrambleStarts')?.value||''),contains:clean($('unscrambleContains')?.value||''),ends:clean($('unscrambleEnds')?.value||'')};const excluded=new Set(clean($('unscrambleExcluded')?.value||'').split(''));let items=unscramble({letters,wordsByLength:state.wordsByLength,minLength,filters,sort:$('unscrambleSort').value});if(maxLength)items=items.filter(item=>item.word.length<=maxLength);if(excluded.size)items=items.filter(item=>![...item.word].some(ch=>excluded.has(ch)));if(minScore)items=items.filter(item=>item.score>=minScore);const exactCount=items.filter(item=>item.word.length===letters.length).length;setResults(items,`Words made from ${letters.toUpperCase()}. ${exactCount.toLocaleString()} use all ${letters.length} rack tiles.`);});
bind('anagramForm',e=>{e.preventDefault();if(!ready())return;const letters=clean($('anagramLetters').value,true);if(letters.length<2)return setResults([],'Enter at least two letters.');const filters={starts:clean($('anagramStarts')?.value||''),contains:clean($('anagramContains')?.value||''),ends:clean($('anagramEnds')?.value||'')};const includeOriginal=Boolean($('anagramIncludeOriginal')?.checked),sort=$('anagramSort')?.value||'alpha';const items=exactAnagrams({letters,wordsByLength:state.wordsByLength,sort,filters,includeOriginal});const wildcardCount=(letters.match(/\?/g)||[]).length;setResults(items,wildcardCount?`Exact ${letters.length}-letter matches using all supplied tiles, including ${wildcardCount} wildcard${wildcardCount===1?'':'s'}.`:`Exact anagrams of ${letters.toUpperCase()} using every letter once.`);});
bind('finderForm',e=>{e.preventDefault();if(!ready())return;const sort=$('finderSort')?.value||'alpha';const length=Number($('finderLength').value)||0;const pattern=clean($('finderPattern').value,true);if(pattern&&length&&pattern.length!==length)return setResults([],'Pattern length must match the selected word length.');const required=clean($('finderRequired')?.value||'');const items=findWords({wordsByLength:state.wordsByLength,length,pattern,starts:clean($('finderStarts').value),contains:clean($('finderContains').value),ends:clean($('finderEnds').value),required,excluded:clean($('finderExcluded').value),sort});const labels=[];if(length)labels.push(`${length} letters`);if(pattern)labels.push(`pattern ${pattern.toUpperCase()}`);if(required)labels.push(`including ${required.toUpperCase()}`);setResults(items,`Words matching ${labels.length?labels.join(', '):'your filters'}, sorted ${sort==='alpha'?'A–Z':sort==='score'?'by tile score':sort==='short'?'shortest first':'longest first'}.`);});
bind('wordleForm',e=>{e.preventDefault();if(!ready())return;const rows=Array.from(document.querySelectorAll('.wordle-guess-row')).slice(0,6).map(row=>({word:clean(row.querySelector('.wordleGuess')?.value||''),states:Array.from(row.querySelectorAll('.wordleState')).map(el=>el.value)}));const partial=rows.find(row=>row.word.length>0&&row.word.length!==5);if(partial)return setError('Each Wordle guess must contain exactly five letters.');const guesses=rows.filter(row=>row.word.length===5);if(!guesses.length)return setError('Add at least one five-letter guess and mark its feedback.');const items=wordleSearch({wordsByLength:state.wordsByLength,guesses,sort:'alpha'}).map(item=>({...item,meta:'5-letter candidate'}));setResults(items,`Five-letter candidates consistent with ${guesses.length} guess${guesses.length===1?'':'es'}, including duplicate-letter feedback.`);});
bind('crosswordForm',e=>{e.preventDefault();if(!ready())return;const length=Number($('crosswordLength').value)||0;let pattern=clean($('crosswordPattern').value,true);if(!pattern&&length)pattern='?'.repeat(length);if(pattern&&length&&pattern.length!==length)return setResults([],'The pattern length must match the answer length.');setResults(findWords({wordsByLength:state.wordsByLength,length:length||pattern.length,pattern,excluded:clean($('crosswordExcluded').value),sort:'alpha'}),'Possible crossword answers.');});
bind('scrabbleForm',e=>{e.preventDefault();if(!ready())return;const letters=clean($('scrabbleLetters').value,true);if(letters.length<2)return setResults([],'Enter at least two rack letters.');const filters={starts:clean($('scrabbleStarts').value),contains:clean($('scrabbleContains').value),ends:clean($('scrabbleEnds').value)};setResults(unscramble({letters,wordsByLength:state.wordsByLength,minLength:Number($('scrabbleMin').value)||2,filters,sort:$('scrabbleSort').value}),`Playable words from ${letters.toUpperCase()}, ranked by Scrabble tile value.`);});
bind('randomForm',e=>{e.preventDefault();if(!ready())return;const length=Number($('randomLength').value)||0;const countWanted=Math.min(50,Math.max(1,Number($('randomCount').value)||10));const starts=clean($('randomStarts').value);const contains=clean($('randomContains').value);const pool=[];const lengths=length?[length]:[...state.wordsByLength.keys()];for(const len of lengths){for(const word of state.wordsByLength.get(len)||[]){if(starts&&!word.startsWith(starts))continue;if(contains&&!word.includes(contains))continue;if(word.length<2||word.length>15)continue;pool.push(word)}}for(let i=pool.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]]}const items=pool.slice(0,countWanted).map(word=>({word,score:0,meta:`${word.length} letters · random pick`}));setResults(items,`Generated ${items.length} random word${items.length===1?'':'s'} from ${pool.length.toLocaleString()} matching entries.`);});
bind('rhymeForm',e=>{e.preventDefault();if(!ready())return;const source=clean($('rhymeWord').value);if(source.length<3)return setResults([],'Enter a word with at least three letters.');const depth=Math.min(source.length,Math.max(2,Number($('rhymeDepth').value)||3));const ending=source.slice(-depth);const maxLength=Number($('rhymeMaxLength').value)||0;const items=[];for(const [len,words] of state.wordsByLength){if(maxLength&&len>maxLength)continue;for(const word of words){if(word===source||!word.endsWith(ending))continue;items.push({word,score:0,meta:`${word.length} letters · ends in ${ending.toUpperCase()}`});if(items.length>=5000)break}if(items.length>=5000)break}items.sort((a,b)=>Math.abs(a.word.length-source.length)-Math.abs(b.word.length-source.length)||a.word.localeCompare(b.word));setResults(items,`Words sharing the ending ${ending.toUpperCase()} with ${source.toUpperCase()}.`);});

if(showMore)showMore.addEventListener('click',()=>{state.visible+=100;render()});
if(copy)copy.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(state.results.map(x=>x.word).join('\n'));copy.textContent='Copied';setTimeout(()=>copy.textContent='Copy all',1200)}catch{if(message)message.textContent='Copy failed. Select the words manually.'}});

if(message){try{const d=await loadDictionary('/words.txt');state.wordsByLength=d.wordsByLength;state.ready=true;message.textContent=`${d.total.toLocaleString()} words ready. Enter your clues and search.`;if(pendingUnscramble&&unscramblerForm)unscramblerForm.requestSubmit();if(finderForm&&location.search)finderForm.requestSubmit();if(wordleForm&&new URLSearchParams(location.search).get('guesses'))wordleForm.requestSubmit()}catch(err){message.textContent='Dictionary unavailable. Please refresh the page.';console.error(err)}}