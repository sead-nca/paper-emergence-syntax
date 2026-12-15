// Article-specific adapter. Model I/O and palette follow the Proto-CKY demo.
// The iteration cap and tolerance follow the paper’s test-time protocol.
async function startDemo(runtime, binary, weights) {
  const decode = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const {default: ort} = await import('data:text/javascript;base64,' + runtime);
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.wasmBinary = decode(binary);
  const host = document.createElement('div');
  host.setAttribute('data-panel','');
  host.hidden = true;
  const root = host.attachShadow({mode:'open'});
  root.append(document.getElementById('syntax-controls').content.cloneNode(true));
  const panel = root.querySelector('#panel'), q = s => panel.querySelector(s);
  const fallback = document.querySelector('#syntax-figure');
  fallback.before(host);
  host.className = 'interactive';
  const examples = ['id+id*id','id+id','(id+id)*id','id*(id+id)','((id)+id)','(id*(id+id))',
                    'id+id+id+id+id','id id','+id','id++id','(id+id','()'];
  const labels = ['id','+','*','(',')'];
  const colors = [[12,24,32],[20,68,74],[42,110,110],[112,128,80],[184,152,56],[224,200,80]];
  let tokens = [0,1,0,2,0], state, step, session, generation = 0, timer, playing, busy, done;
  const length = () => tokens.length;
  const value = (i,j,ch=0) => state[2*(i*length()+j)+ch];
  function color(x) {
    const t = Math.max(0, Math.min(1,x))*5, i = Math.min(4,Math.floor(t));
    return 'rgb('+colors[i].map((v,k) => Math.round(v+(colors[i+1][k]-v)*(t-i))).join(',')+')';
  }
  function draw() {
    const n = length(), w = 360, size = w/n, channel = +q('#ch').value;
    q('#counter').textContent = 'Step ' + step;
    q('#score').textContent = session ? value(0,n-1).toFixed(3) : '—';
    q('.key').textContent = channel ? 'Readout · Ch 0' : 'Readout';
    q('#statusline').textContent = session ? done : 'Loading model…';
    q('#inspect').textContent = message;
    syncEditor();
    const label=(x,y,k)=>'<text x="'+x+'" y="'+y+'" font-size="'+Math.min(15,210/n)+'" text-anchor="middle" dominant-baseline="central">'+labels[k]+'</text>';
    let svg='<svg class="matrix" viewBox="-30 -30 394 394" role="img" aria-label="Grid at step '+step+'">';
    for (let i=0;i<n;i++){
      const centre=(i+.5)*size;
      svg+=label(centre,-16,tokens[i])+label(-16,centre,tokens[i]);
      for(let j=0;j<n;j++){
        const v=value(i,j,channel), gap=Math.min(3,size/15);
        svg+='<rect data-probe="('+i+', '+j+') · Ch 0  '+value(i,j).toFixed(3)+' · Ch 1  '+value(i,j,1).toFixed(3)+'" x="'+(j*size+gap/2)+'" y="'+(i*size+gap/2)+'" width="'+(size-gap)+'" height="'+(size-gap)+'" fill="'+color(v)+'"/>';
      }
    }
    if(!channel)svg+='<circle cx="'+(w-size/2)+'" cy="'+size/2+'" r="'+Math.min(5,size/5)+'" stroke="#fff" stroke-width="1.6" fill="#152421"/>';
    q('.charts').innerHTML=svg+'</svg>';
  }
  const message='Point to a cell to inspect both channels.';
  q('.charts').onpointermove=e=>{q('#inspect').textContent=e.target.dataset.probe||message};
  q('.charts').onpointerleave=()=>q('#inspect').textContent=message;
  function play(on) {
    clearTimeout(timer);
    playing = on;
    q('#go').title = on ? 'Pause' : 'Play';
    q('#go').setAttribute('aria-label', q('#go').title);
    refresh();
  }
  function reset() {
    generation++;
    busy = false;
    done = '';
    step = 0;
    state = new Float32Array(length()*length()*2);
    play(false);
    draw();
  }
  function fail(error) {
    session = null;
    play(false);
    host.hidden = true;
    fallback.hidden = false;
    console.error(error);
  }
  async function advance() {
    if (!session || busy || done) return;
    const current=generation, n=length();
    busy=true;
    refresh();
    try {
      const out=await session.run({
        seq:new ort.Tensor('int64',BigInt64Array.from(tokens,BigInt),[1,n]),
        state:new ort.Tensor('float32',state,[1,n,n,2])
      });
      if (current!==generation) return;
      const next=new Float32Array(out.new_state.data);
      const delta=next.reduce((d,x,i)=>Math.max(d,Math.abs(x-state[i])),0);
      state=next;
      step++;
      if (delta<.01) done='converged · '+(value(0,n-1)>.5?'valid':'invalid');
      else if (step>=Math.max(50,n)) done='step limit reached';
      busy=false;
      if (done) play(false);
      draw();
      if (playing) timer=setTimeout(advance,1000/+q('.tempo input').value);
    } catch (error) { if (current===generation) fail(error) }
  }
  const files = ['arithmetic.onnx','arithmetic_deep.onnx','arithmetic_d4.onnx'];
  async function load(index) {
    const old = session;
    session = null;
    reset();
    try {
      session = await ort.InferenceSession.create(decode(weights[files[index]]),{executionProviders:['wasm']});
      draw();
    } finally { if (old) await old.release() }
  }
  q('#net').onchange = e => load(e.target.selectedIndex).catch(fail);
  q('#ch').onchange = draw;
  q('.tempo input').oninput = e => q('.tempo span').textContent = e.target.value+' steps/s';
  q('#go').onclick = () => {
    if (done) reset();
    play(!playing);
    if (playing) advance();
  };
  q('#single').onclick = advance;
  q('#back').onclick = reset;

  const formula=q('#formula'), presets=q('#presets');
  let pending=false, target=0, revision=0, undoTokens=null, warning='';
  const asText=list=>list.map(i=>labels[i]).join(' ');
  function refresh(){
    panel.toggleAttribute('data-invalid',!!warning);
    panel.toggleAttribute('data-updating',pending);
    q('#hint').textContent=warning || 'Type or tap to edit';
    q('#undo').disabled=!undoTokens;
    formula.setAttribute('aria-invalid',!!warning);
    for(const id of ['#go','#single','#back','#net','#ch']){
      q(id).disabled=!session || pending || !!warning || (id==='#single'&&(playing||busy||!!done));
    }
    for(const button of q('#keys').children)button.disabled=!session;
    formula.readOnly=!session;
    presets.disabled=!session;
  }
  function syncEditor(){
    if(!pending && !warning && root.activeElement!==formula)formula.value=asText(tokens);
    refresh();
  }
  function invalidate(text){
    warning=text;
    refresh();
  }
  async function commit(list,saveUndo=true) {
    warning='';
    if(!pending && asText(list)===asText(tokens)){refresh();return}
    if(saveUndo && asText(list)!==asText(tokens))undoTokens=tokens.slice();
    if(!pending)target=step;
    const run=++revision;
    pending=true;
    tokens=list;
    reset();
    // Compare the edited sequence at the same time, or stop at convergence.
    while(run===revision && session && step<target && !done)await advance();
    if(run===revision){pending=false;refresh()}
  }
  function change(){
    if(playing)play(false);
    const s=formula.value, found=s.match(/id|[+*()]/g)||[];
    if(!s.trim())return invalidate('Enter an expression');
    if(s.replace(/id|[+*()\s]/g,''))return invalidate('Use id, +, *, ( or )');
    if(found.length>32)return invalidate('Maximum 32 tokens');
    commit(found.map(x=>labels.indexOf(x)));
  }
  function undo(){
    if(!undoTokens)return;
    const before=undoTokens;
    undoTokens=tokens.slice();
    formula.value=asText(before);
    commit(before,false);
    formula.focus();
  }
  formula.oninput=change;
  formula.onfocus=()=>{if(playing)play(false);refresh()};
  formula.onkeydown=e=>{
    if(e.key==='Escape'){
      warning='';
      formula.value=asText(tokens);
      formula.blur();
      refresh();
    }
    if(e.key==='Enter'&&!warning){formula.value=asText(tokens);formula.blur()}
  };
  panel.addEventListener('focusin',refresh);
  panel.addEventListener('focusout',()=>setTimeout(refresh,0));
  q('#undo').onpointerdown=e=>e.preventDefault();
  q('#undo').onclick=undo;
  const keys=q('#keys');
  for(const [text,token] of [['id','id'],['+','+'],['×','*'],['(','('],[')',')'],['⌫','delete'],['Clear','clear']]){
    const b=document.createElement('button');
    b.textContent=text;
    if(token==='delete')b.setAttribute('aria-label','Backspace');
    if(token==='*')b.setAttribute('aria-label','Multiply');
    b.onpointerdown=e=>e.preventDefault();
    b.onclick=()=>{
      const active=root.activeElement===formula;
      const s=formula.value;
      let start=active?formula.selectionStart:s.length,end=active?formula.selectionEnd:s.length;
      let part='';
      if(token==='clear'){start=0;end=s.length}
      else if(token==='delete'){
        if(start===end)start=s.slice(0,start).replace(/\s*(id|\S)\s*$/,'').length;
      }else{
        part=(start && !/\s/.test(s[start-1])?' ':'')+token+(end<s.length && !/\s/.test(s[end])?' ':'');
      }
      formula.focus({preventScroll:true});
      formula.setRangeText(part,start,end,'end');
      if(formula.selectionStart===formula.value.length)formula.scrollLeft=formula.scrollWidth;
      change();
    };
    keys.append(b);
  }
  presets.add(new Option('Examples',''));
  presets.firstChild.disabled=true;
  examples.forEach((s,i)=>presets.add(new Option(s.replace(/([+*])/g,' $1 '),String(i))));
  presets.onchange=()=>{
    const s=examples[+presets.value];
    formula.value=asText(s.match(/id|[+*()]/g).map(t=>labels.indexOf(t)));
    presets.selectedIndex=0;
    change();
  };
  q('.charts').onpointerdown=q('.charts').onpointermove;
  await load(0);
  for (let i=0;i<3;i++) await advance();
  if (session) {
    fallback.hidden = true;
    host.hidden = false;
  }
}
