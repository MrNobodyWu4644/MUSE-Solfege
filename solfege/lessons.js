'use strict';
const Lessons=(()=>{
  const units=['入门 · 看懂五线谱','基础 · 节拍与节奏','进阶 · 调性与音程','实战 · 合唱与转调'];
  // Each lesson pairs a notated, playable example with a short rehearsal task and a check.
  const lessons=[
  ['谱号与五线谱','先看左端的谱号，再看音符。线与间交替排列，每走到紧邻的位置，就换一个字母音名。',
   '高音谱号 · 从下加一线到第二线','C4 D4 E4 G4','先指着谱面读 C、D、E、G。最后一步跳过了 F，试着唱出这次小跳。',
   ['高音谱号','第二线是 G4。由下至上，五条线为 E、G、B、D、F，四个间为 F、A、C、E。先记住第二线，再从这里上下数。'],
   ['低音谱号','两点夹住的第四线是 F3，五条线依次为 G、B、D、F、A。中央 C 在低音谱表的上加一线。'],
   '高音谱表第一间的音名是什么？',['E','F','G'],1,'第一线是 E，紧接在它上方的第一间是 F。',[1,0]],
  ['音名、唱名与首调','同一个音可以叫不同的唱名。音名标出音的位置，首调唱名告诉你它和调内主音的关系。',
   '同样的 do re mi sol，换一个起点','C4 D4 E4 G4|G3 A3 B3 D4','第一小节以 C 为 do，第二小节以 G 为 do。两次都唱 do re mi sol，注意两组音的相对距离。',
   ['找到 do 再读谱','G 大调中 G 是 do，A 是 re，B 是 mi，C 是 fa。唱名 si 有时也写作 ti，表示同一级。'],
   ['不用绝对音感','听钢琴给出的主音，轻唱 do mi sol mi do，然后把第一个音放到这个框架里。先求稳定，再加快速度。'],
   '在 F 大调里，音名 C 应唱什么？',['do','fa','sol'],2,'从 F 开始数，F、G、A、B♭、C 分别是 do、re、mi、fa、sol。',[1,0]],
  ['全音、半音与升降号','在十二平均律键盘上，相邻两键相差一个半音，黑键也算。两个半音合起来是一个全音。',
   '听一听半音和全音','E4 F4 G4 G#4|A4 G4 F4 E4','E 到 F 很近，F 到 G 宽一些。第一小节的 G♯ 在第二小节恢复成 G。',
   ['变音记号','♯ 升高半音，♭ 降低半音，♮ 还原至本位音，重升和重降各改变两个半音。E–F、B–C 之间没有黑键。'],
   ['有效范围','调号作用于对应音名的各个八度。临时记号通常管本小节内同一谱表同一位置后续的音，跨线延音继续保持原音高。'],
   '哪个音和 B4 相隔上行半音？',['C5','C♯5','A4'],0,'B4 向上到 C5 正好一个半音。',[0,2]],
  ['拍号、速度与小节线','看见拍号先决定怎么数，再把音符放到稳定的脉搏上。速度标记要同时看音符单位和数字。',
   '3/4 · 三拍一个重心','C4 E4 G4|F4 D4 C4','边听边划三拍。第一拍向下，第二拍向外，第三拍回到上方，保持手势连续。',
   ['怎么数一小节','3/4 里一小节容纳三个四分音符。2/4 常数强、弱，4/4 常数强、弱、次强、弱。重拍不一定要唱得更响。'],
   ['一分钟有几拍','若四分音符等于 60，每个四分音符持续一秒。换成 120 后，每拍半秒。小节线划分拍组，不要求换气。'],
   '四分音符等于 60 时，完整的 3/4 小节有多长？',['两秒','三秒','四秒'],1,'每个四分音符一秒，三个合计三秒。',[4,1,1],{meter:'3/4'}],
  ['音符、休止与附点','以四分音符为一拍时，全音符占四拍，二分音符占两拍，八分音符占半拍，十六分音符占四分之一拍。',
   '附点之后，短音落在哪里','C4:qd D4:8 E4 R|F4:h E4 C4','第一小节数「一 和 二 和 三 和 四 和」。D 落在第二拍的「和」，第四拍休止。',
   ['点在右边','附点增加原时值的一半。附点四分音符等于三个八分音符，附点二分音符等于三个四分音符。音符上方或下方的小点通常表示断奏。'],
   ['休止也数拍','休止符规定静默时长。保持内心的拍子，在下次入口前准备吸气，特别注意其他声部还在唱的时候。'],
   '一个附点八分音符等于几个十六分音符？',['2 个','3 个','4 个'],1,'八分音符占两个十六分音符，附点再加一个。',[4,3,0]],

  ['均分与十六分音符','先用脚保持大拍，再把每拍均分成两份或四份。分得越细，大拍越要稳。',
   '同一拍从一下变到两下、四下','C4 D4:8 E4:8 F4:16 E4:16 D4:16 C4:16 G4','先跟声音拍四次大拍，再按每个音的起点拍一次。两次练习的总时长相同。',
   ['读符尾和符杠','一条符尾或一道符杠通常表示八分音符，两条表示十六分音符。一组符杠常帮助定位同一拍内的音。'],
   ['找回大拍','把复杂的一拍暂时唱成一个长音，下一拍仍按时进入。恢复细分时，嘴巴加快，手上大拍的速度不变。'],
   '四个十六分音符一共占几个四分音符的时值？',['1 个','2 个','4 个'],0,'每个十六分音符占四分之一拍，四个合计一拍。',[4,2,0]],
  ['三连音与二等分','八分音符三连音用三个等长的音占据通常两个八分音符的总时长。先抓每组的第一个音。',
   '两下与三下轮换','C4:8 C4:8 D4:t D4:t D4:t E4:8 E4:8 D4:t D4:t D4:t','先只拍每组开头，第二遍再加中间的音。三连音最后一个音要给下一拍留足空间。',
   ['听下一拍','把每拍想成六个等份。二等分落在第 1、4 格，三等分落在第 1、3、5 格，两组都在下一拍重新对齐。'],
   ['避免唱成附点','三连音三份一样长。可用三个相同的「哒」练习，避免自然语气把第一个音拉长。'],
   '四分音符等于 60，一拍的三个三连音各持续多久？',['半秒','三分之二秒','三分之一秒'],2,'一拍一秒，三个音均分这一秒。',[4,0,0]],
  ['切分、弱起与延音','弱位置开始的声音延续到更强的位置，会改变听觉重心。身体继续数大拍，别在强拍上重新咬字。',
   '先休半拍，再从弱位进入','R:8 G4:8 A4 G4:h|E4:8 F4 E4:8 D4 C4','第一小节后半拍才开口。第二小节 F 从第一拍后半起，穿过第二拍的拍点。',
   ['弱起与切分','弱起指乐句从弱拍或弱位开始。切分的关键是原本较弱的位置获得重音或延续过强位，二者可以同时出现。'],
   ['看清弧线','延音线连接同音高的音，合并时值，只在开头起音。圆滑线表示连贯的乐句或唱法，在声乐谱里也常提示一字多音。'],
   '同音高的两个四分音符由延音线连接，需要几次起音？',['1 次','2 次','看速度'],0,'只起一次音，气息连续保持两拍。',[4,4,0]],
  ['复拍子与换拍','3/4 与 6/8 都能写进六个八分音符。区别在于重音分组，前者通常是三大拍，后者常按两大拍来数。',
   '3/4 接 6/8 · 保持八分音符等长','C4:8 D4:8 E4:8 F4:8 G4:8 A4:8|C4:8 D4:8 E4:8 F4:8 G4:8 A4:8','旋律保持一致。第一小节重心落在第 1、3、5 个音，第二小节落在第 1、4 个音。',
   ['附点四分音符一拍','6/8 常以三个八分音符为一组，9/8 常分三组，12/8 常分四组。慢速时可以细数每个八分音符。'],
   ['换拍前先看单位','谱面可能要求八分音符等长，也可能指定新旧大拍等长。先找等号两侧的单位，再看指挥怎样打预备拍。'],
   '6/8 按两大拍数时，每大拍等于什么？',['四分音符','附点四分音符','二分音符'],1,'三个八分音符合起来正好一个附点四分音符。',[4,1,8],{meter:'3/4',next:'6/8'}],
  ['不对称拍与节奏接力','5/8、7/8 可以由长短不同的拍组构成。先看符杠如何分组，再给每一组的开头做记号。',
   '5/8 的两种重音','C4:8 D4:8 E4:8 F4:8 G4:8|C4:8 D4:8 E4:8 F4:8 G4:8','先听 2+3，再听 3+2。第二组的起点移动了一个八分音符。',
   ['7/8 怎么拆','常见的 2+2+3、2+3+2 和 3+2+2 都有七个八分音符，指挥手势的长短次序不同。'],
   ['换声部时不断拍','先跟前一个声部默唱最后一组，再接自己的第一组。休止时保持小拍，提前一个拍组看指挥。'],
   '7/8 按 2+2+3 分组，第三组从第几个八分音符开始？',['第 4 个','第 5 个','第 6 个'],1,'前两组共占四个八分音符，第三组从第五个开始。',[4,6,10],{meter:'5/8'}],
  ['调号与大调的 do','先判断乐曲是否以大调为中心。自然大调从主音向上的间距依次为全、全、半、全、全、全、半。',
   '两个升号的 D 大调','D4 E4 F#4 G4|A4 B4 C#5 D5','唱 do re mi fa sol la si do。特别听 F♯ 到 G 和 C♯ 到 D 的两个半音。',
   ['升号调','升号依次加在 F、C、G、D、A、E、B 上。最后一个升号上行半音，就是对应大调的 do。两个升号的最后一个是 C♯，所以 do 是 D。'],
   ['降号调','降号依次为 B、E、A、D、G、C、F。两个以上降号时，倒数第二个降号就是大调主音。一个降号是 F 大调，无升降是 C 大调。'],
   '调号有 B♭、E♭、A♭，对应哪个大调？',['B♭ 大调','A♭ 大调','E♭ 大调'],2,'倒数第二个降号是 E♭。同一调号也可能用于 c 小调。',[1,0],{key:'D'}],
  ['关系大小调与小调导音','大调和它的关系小调共用调号。用 la 为小调主音的首调体系时，C 大调和 a 小调都把 C 唱作 do。',
   'a 自然小调与和声小调的句尾','E4 F4 G4 A4|E4 F4 G#4 A4','先比较 G 和 G♯。第二句 G♯ 距 A 只有半音，终止的倾向更强。',
   ['从结尾找中心','同一调号下，听哪个音最有回家的感觉。观察乐句终止音和低音的走向，临时升高的第七级常提供线索。'],
   ['三种常见形态','a 自然小调为 A B C D E F G A。和声小调升高第七级。古典旋律小调上行常升第六、七级，下行常恢复自然小调。'],
   'a 和声小调的第七级是什么？',['G♯','G','F♯'],0,'A 下方半音是 G♯，它是指向主音的导音。',[0,2]],
  ['音程的度数与性质','先数两端在内的字母音名，再数半音。度数相同的音程，大小可能不同。',
   '从相同的 C 出发','C4:h Eb4:h|C4:h E4:h','第一组是小三度，第二组是大三度。先唱 C，默想第二个音，再听示范校正。',
   ['半音数速查','小二度 1，大二度 2，小三度 3，大三度 4，纯四度 5，三全音 6，纯五度 7。小六度 8，大六度 9，小七度 10，大七度 11，纯八度 12。'],
   ['同音高可以有不同拼写','C 到 F♯ 数四个字母，是增四度。C 到 G♭ 数五个字母，是减五度。在十二平均律里，两者都跨六个半音。'],
   'D4 上行到 F4 是什么音程？',['大二度','小三度','大三度'],1,'D、E、F 共三度，D–E 两个半音，E–F 一个半音。',[0,4]],
  ['音程转位与大跳','把低音移高八度，原音程会变成转位音程。对单音程而言，转位前后的度数相加为九，半音数相加为十二。',
   '用小三度找大六度','C4:h A4:h|A4:h C5:h','先听 C 到高八度 C 的空间，再从高音 C 向下找 A，最后直接从低音 C 跳到 A。',
   ['记忆成对关系','二度对七度，三度对六度，四度对五度。大变小，小变大，纯仍为纯，增与减互换。'],
   ['把中间音撤掉','先唱 do mi sol la，再只唱 do sol la，最后只唱 do la。内心仍保留经过的音级，发声时只唱两端。'],
   '大三度转位后是什么？',['大六度','小六度','纯五度'],1,'度数为 9−3，半音数为 12−4，所以是小六度。',[0,10]],
  ['三和弦、根音与低音','按三度叠起三个音，可以构成三和弦。合唱时先听和声，再判断自己唱的是根音、三音还是五音。',
   'C 大三和弦的原位和第一转位','C4+E4+G4:w|E4+G4+C5:w','第一组最低音是 C，第二组最低音变成 E。试着在两组和声中持续哼唱 C。',
   ['根音与转位','C、E、G 的根音是 C。把 E 放到底部得到第一转位，把 G 放到底部得到第二转位，两种情况下根音都还是 C。'],
   ['辨别四种三和弦','从下往上，大三和弦叠大三度和小三度，小三和弦顺序相反。两个小三度构成减三和弦，两个大三度构成增三和弦。'],
   'C/E 的最低音是 E，它的根音是什么？',['C','E','G'],0,'斜线左边表示和弦，右边标出低音。根音仍是 C。',[5]],

  ['主、下属与属功能','先听稳定、离开、趋向和返回这几个阶段。把自己的旋律放进和声走向里，遇到跳进更容易找到目标音。',
   'C 大调 · I – IV – V⁷ – I','C4+E4+G4:h F3+A3+C4:h|G3+B3+D4+F4:h C4+E4+G4:h','听第三个和弦中的 B 与 F。回到 C 和弦时，B 可以上行到 C，F 可以下行到 E。',
   ['用唱名搭和弦','主和弦是 do mi sol，下属和弦是 fa la do，属和弦是 sol si re。属七和弦再加 fa，常向主和弦解决。'],
   ['合唱练法','打开曲谱库示例，先用根音伴奏唱自己的旋律，再切到原谱伴奏。看自己在哪几个和弦上最容易跟着别的声部走。'],
   '在 C 大调的 G7 走向 C 时，B 通常怎样解决？',['下行到 G','上行到 C','上行到 D'],1,'B 是导音，到上方主音只有半音。',[5]],
  ['共同音转调 · 旧 sol 变新 do','已经知道新调的主音时，下一步是把嘴里刚唱完的音重新命名。这个参照音能帮你直接找到新调入口。',
   'C 大调转 G 大调 · 保持 G','C4 E4 G4 G4|G4 A4 F#4 G4','第一小节唱 do mi sol sol，第二小节唱 do re si do。跨小节的两个 G 高度完全不变。',
   ['给参照音换唱名','C 大调的 G 是 sol，换到 G 大调便是 do。若新调第一音是 B，就从刚才的 G 上行大三度，心里听 do 到 mi。'],
   ['区分短暂离调','偶尔出现一个 F♯ 还不足以证明转调。继续看新主音有没有在后面的和声与终止中获得稳定感。'],
   'C 大调转到 G 大调，旧调的 re（D）在新调唱什么？',['do','mi','sol'],2,'在 G 大调里从 G 数到 D 是第五级，所以唱 sol。',[2,1],{nextKey:'G'}],
  ['跨调接唱 · 直接找新音','转到下属调时，旧 do 变成新 sol。把前一音当成新调中的一个已知台阶，先确认方向，再想音程。',
   'C 大调转 F 大调 · C 接 A','G4 E4 D4 C4|A3 Bb3 C4 F4','旧调最后一个 C4，在 F 大调里是 sol。新声部从 A3 进入，也就是下行小三度到 mi。',
   ['三步预读','先看变调前的最后一音。再把它放进新调，想出新唱名。最后看目标音的实际八度，判断从这个参照音往上还是往下唱。'],
   ['把停顿缩短','第一遍允许停两拍准备，第二遍只停一拍，第三遍跟着节拍连续接唱。进入转调练习后可点「只练转调两音」。'],
   '从 C4 下行到 A3，应提前听见哪个距离？',['下行小三度','下行大三度','上行大六度'],0,'C4 到 B3 是半音，B3 到 A3 是全音，一共三个半音。',[2,2],{nextKey:'F'}],
  ['力度、速度与发音','排练前把速度、力度、发音和换气分别标出来。即使唱对所有音高，乐句也要靠这些细节才会连贯。',
   '同一旋律 · 轻短与连贯渐强','C4 D4 E4 G4|C4 D4 E4 G4','第一组轻而短，第二组逐渐增强并连起来。注意两组拍子一样快，渐强不需要抢拍。',
   ['常用力度与速度','pp、p、mp、mf、f、ff 由很弱到很强。cresc. 渐强，dim. 渐弱。Adagio 柔板，Andante 行板，Moderato 中板，Allegro 快板。rit. 渐慢，accel. 渐快，a tempo 回原速。'],
   ['乐句的语气','legato 连贯，staccato 短而分离，tenuto 保持时值，重音记号提示强调。dolce 柔和，延长号的实际时长听从指挥。'],
   'cresc. 和 rit. 同时出现，该怎么唱？',['渐弱渐快','渐强渐快','渐强渐慢'],2,'两条指令分别改变力度和速度，练习时可先分开处理。',[1,0],{expression:true}],
  ['新谱实战 · 休止后独立进入','第一次拿到合唱谱，先找自己的谱表和入口，再看拍号、调号、速度、换气点和反复路线。不要等前一句唱完才看下一句。',
   '听低声部提示，再接上旋律','C3+G3:h R E4|F4 E4 D4 C4','把前两拍当成其他声部的提示。第三拍默数并准备气息，第四拍从 E 进入，连唱到下一小节。',
   ['跟着谱走','反复记号之间通常要重唱，第一、第二结尾按遍次走。D.C. 回开头，D.S. 回记号，Fine 是指定结束处。曲谱库按纸面顺序播放，可用选段练跳转。'],
   ['逐步撤掉提示','先拍准节奏，再慢速唱名，再加歌词。接着关掉本声部示范，先保留根音，再听完整伴奏和其他声部，最后只看指挥清唱。'],
   '4/4 小节开头休止三拍，应该在哪拍进入？',['第三拍','第四拍','下一小节第一拍'],1,'前三拍静默，第四拍起音。吸气要在起音前准备好。',[5]]
  ];
  let index=0,example=[],completed=[],halos=[];
  const group=i=>Math.floor(i/5);
  const label=i=>String(i+1).padStart(2,'0');
  function menu(){
    const q=$('lessonSearch').value.trim().toLowerCase();
    $('lessonIndex').replaceChildren();
    $('learnCount').textContent='已答对 '+completed.length+' / '+lessons.length;
    $('learnProgress').max=lessons.length;$('learnProgress').value=completed.length;
    let previous=-1;
    lessons.forEach((lesson,i)=>{
      if(q&&!lesson.slice(0,10).flat().join(' ').toLowerCase().includes(q))return;
      if(group(i)!==previous){
        const h=document.createElement('h3');h.textContent=units[group(i)];$('lessonIndex').append(h);previous=group(i);
      }
      const b=document.createElement('button');
      b.textContent=(completed.includes(i)?'✓':label(i))+'　'+lesson[0];
      b.setAttribute('aria-current',String(index===i));b.onclick=()=>show(i);
      $('lessonIndex').append(b);
    });
    if(previous===-1)$('lessonIndex').textContent='没有找到相关课程，试试“调号”或“切分”。';
  }
  function show(i){
    stop();index=i;save('lesson',i);
    const [title,intro,exampleTitle,code,tip,a,b,question,answers,correct,explanation,route]=lessons[i];
    $('lessonTag').textContent=units[group(i)]+'　 /　'+label(i);
    $('lessonTitle').textContent=title;$('intro').textContent=intro;
    $('example').textContent=exampleTitle;$('listenTip').textContent=tip;
    $('lessonBody').replaceChildren(...[a,b].map(([name,copy])=>{
      const p=document.createElement('p'),strong=document.createElement('strong');
      strong.textContent=name;p.append(strong,document.createTextNode(copy));return p;
    }));
    $('checkText').textContent=question;$('reason').textContent='';
    $('answers').replaceChildren(...answers.map((text,k)=>{
      const btn=document.createElement('button');btn.textContent=text;
      btn.onclick=()=>{
        for(const el of $('answers').children)el.className='';
        btn.className=k===correct?'correct':'wrong';
        $('reason').textContent=(k===correct?'答对了。':'再想一想。')+explanation;
        if(k===correct&&!completed.includes(i)){completed.push(i);save('learnt',completed);menu()}
      };return btn;
    }));
    $('prevLesson').disabled=i===0;
    $('nextLesson').textContent=i===lessons.length-1?'回到第一课':'下一课　›';
    $('trainLesson').textContent='去'+tabs[route[0]].textContent+'　↗';
    menu();draw();
    $('lessonIndex').querySelector('[aria-current=true]')?.scrollIntoView({block:'nearest'});
    document.querySelector('main').scrollTop=0;window.scrollTo(0,0);
  }
  function draw(){
    const lesson=lessons[index],opt=lesson[12]||{},vf=Vex.Flow,el=$('exampleScore');
    example=[];halos=[];el.replaceChildren();
    const parts=lesson[3].split('|'),width=Math.max(el.clientWidth,parts.length*305),height=145;
    const renderer=new vf.Renderer(el,vf.Renderer.Backends.SVG);renderer.resize(width,height);
    const ctx=renderer.getContext();ctx.setFillStyle('#19362f');ctx.setStrokeStyle('#19362f');
    let beat=0;
    parts.forEach((bar,j)=>{
      const meter=j&&opt.next||opt.meter||'4/4',key=j&&opt.nextKey||opt.key||'C';
      const [num,den]=meter.split('/').map(Number),sw=(width-8)/parts.length;
      const stave=new vf.Stave(j*sw+4,20,sw);
      if(!j)stave.addClef('treble');
      if(!j||opt.nextKey)stave.addKeySignature(key);
      if(!j||opt.next)stave.addTimeSignature(meter);
      stave.setContext(ctx).draw();
      const groups=meter==='5/8'?(j?[3,2]:[2,3]):meterGroups[meter],starts=[];
      let pos=0;for(const g of groups){starts.push(pos);pos+=g/2}
      const triplets=[],tuplets=[],beams=[],acc=new Map(),tokens=bar.split(' ');
      const offset=beat;
      const glyphs=tokens.map((token,k)=>{
        const [p,d='q']=token.split(':'),rest=p==='R',trip=d==='t';
        const dur=({w:4,h:2,q:1,qd:1.5,8:.5,16:.25,t:1/3})[d];
        const pitches=rest?[]:p.split('+');
        const g=new vf.StaveNote({keys:rest?['b/4']:pitches.map(a=>a[0].toLowerCase()+'/'+a.at(-1)),duration:(trip?'8':d)+(rest?'r':''),auto_stem:true});
        if(d==='qd')vf.Dot.buildAndAttach([g]);
        const midi=pitches.map((a,k)=>{
          const note=a[0],oct=+a.at(-1),alt=a.includes('#')?1:a.includes('b')?-1:0,loc=note+oct;
          if((acc.get(loc)??Score.keyAcc(note,({C:0,G:1,D:2,F:-1})[key]))!==alt){
            g.addModifier(new vf.Accidental(['b','n','#'][alt+1]),k);acc.set(loc,alt);
          }
          return 12*(oct+1)+natural[letter.indexOf(note)]+alt;
        });
        if(trip)triplets.push(g);
        if(triplets.length===3){tuplets.push(new vf.Tuplet(triplets.splice(0),{bracketed:false,ratioed:false}))}
        const accent=starts.some(t=>Math.abs(t-(beat-offset))<.001);
        example.push({beat,dur,midi,g,vol:opt.expression?(j?.08+k*.05:.09):accent?.17:.095,hold:opt.expression?(j?.99:.36):.9});
        beat+=dur;return g;
      });
      if(Math.abs(beat-offset-num*4/den)>.001)throw Error('谱例时值错误 '+index);
      if(meter==='5/8'||meter==='6/8'){
        let k=0;for(const length of groups){beams.push(new vf.Beam(glyphs.slice(k,k+length),true));k+=length}
      }else beams.push(...vf.Beam.generateBeams(glyphs,{groups:[new vf.Fraction(1,4)]}));
      const voice=new vf.Voice({num_beats:num,beat_value:den}).setStrict(false).addTickables(glyphs);
      new vf.Formatter().joinVoices([voice]).formatToStave([voice],stave);voice.draw(ctx,stave);
      for(const obj of [...beams,...tuplets])obj.setContext(ctx).draw();
    });
    const svg=el.querySelector('svg');svg.setAttribute('viewBox','0 0 '+width+' '+height);svg.style.height='auto';
    for(const {g} of example){
      const rect=document.createElementNS(svg.namespaceURI,'rect'),ys=g.getYs();
      Object.entries({x:g.getAbsoluteX()-6,y:Math.min(...ys)-13,width:25,height:Math.max(...ys)-Math.min(...ys)+26,rx:6,fill:'#a9dbb9',opacity:0}).forEach(([k,v])=>rect.setAttribute(k,v));
      svg.insertBefore(rect,svg.firstChild);halos.push(rect);
    }
  }
  async function listen(){
    if(isPlaying){stop();halos.forEach(h=>h.setAttribute('opacity',0));return}
    stop();const v=version;
    try{await sound()}catch{$('listenTip').textContent='音频设备不可用，请检查输出。';return}
    if(version!==v||mode!==6)return;
    bus=audio.createGain();bus.connect(audio.destination);isPlaying=true;tick();
    $('hearExample').textContent='■　停止';
    const unit=index===3?1:.72,t0=audio.currentTime+.08;
    const at=(t,fn)=>timers.push(setTimeout(fn,Math.max(0,1000*(t-audio.currentTime+(audio.outputLatency||0)))));
    example.forEach(({beat,dur,midi,vol,hold},i)=>{
      const t=t0+beat*unit;
      for(const pitch of midi)tone(pitch,t,unit*dur*hold,vol/Math.sqrt(midi.length),'triangle');
      at(t,()=>halos.forEach((h,j)=>h.setAttribute('opacity',j===i?.95:0)));
    });
    const last=example.at(-1);
    at(t0+(last.beat+last.dur)*unit,()=>{stop();halos.forEach(h=>h.setAttribute('opacity',0))});
  }
  function open(){
    index=read('lesson')||0;completed=read('learnt')||[];
    $('lessonSearch').oninput=menu;$('lessonSearch').value='';
    $('hearExample').onclick=listen;
    $('prevLesson').onclick=()=>show(index-1);
    $('nextLesson').onclick=()=>show((index+1)%lessons.length);
    $('trainLesson').onclick=()=>{
      const [target,type,meter]=lessons[index][11];
      if(target===5)tabs[5].click();
      else{
        mode=target;config();$('type').selectedIndex=type;
        if(target===4){$('signature').value=String(meter);prefs.signature=String(meter);prefs.combined=false}
        if(target===0)$('dir').selectedIndex=1;
        fresh();
      }
      document.querySelector('main').scrollTop=0;window.scrollTo(0,0);
    };
    show(index);
  }
  return {open,draw};
})();
