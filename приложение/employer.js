(() => {
  'use strict';
  const search=window.DriverSearch, storageKey='driverhub:employer:v1';
  let store,stored=true,restoreFailed=false;
  try{store=window.createJobs(undefined,JSON.parse(sessionStorage.getItem(storageKey)))}
  catch{store=window.createJobs();restoreFailed=true}
  function persist(){
    try{sessionStorage.setItem(storageKey,JSON.stringify(store.snapshot()));stored=true}
    catch{stored=false}
  }
  const $=s=>document.querySelector(s), main=$('main'), page=$('#page'), modal=$('dialog');
  const wide=matchMedia('(min-width:740px)');
  const cities=['Минск','Брест','Гродно','Гомель','Могилёв','Витебск'];
  const kinds=['Срочная замена','Разовый рейс','Постоянная работа'];
  const vehicles=['Тягач с полуприцепом','Грузовой фургон'];
  const tabs=[['clipboard-list','Заявки'],['inbox','Отклики'],['building-2','Компания'],['user-round','Профиль']];
  const driverTabs=[['house','Главная'],['inbox','Отклики'],['contact-round','Анкета'],['user-round','Профиль']];
  const states={open:'Опубликована',draft:'Черновик',filled:'Водитель выбран',archived:'В архиве'};
  const replies={new:'Новый отклик',selected:'Выбран',declined:'Отклонён',confirmed:'Подтверждено',expired:'Не подтверждено вовремя'};
  const employerLabel=(j,r)=>r.declinedBy==='driver'?'Водитель отказался':r.status==='new'&&!active(j,r)?'Заявка закрыта':replies[r.status];
  const company='БелТранс Логистик';
  const job=id=>store.jobs.find(j=>j.id===id);
  const person=id=>id===store.driver.id?store.driver:store.drivers.find(d=>d.id===id);
  const responses=()=>store.jobs.flatMap(j=>j.responses.map(r=>({j,r})));
  const active=(j,r)=>j.status==='open'&&r.status==='new';
  const pending=()=>responses().filter(({j,r})=>active(j,r));
  const saved={...job('1').query,comment:''};
  const rolePath=/\/(driver|employer)\/(?:index\.html)?$/.exec(location.pathname);
  let tab=0,group=0,replyGroup=0,selected='1',calendar=false,dayFilter='',weekOffset=0,driving=rolePath?rolePath[1]==='driver':location.hash==='#driver';
  let edit,editId,original,origin='',timer,first=true,liveId;
  const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  const icon=n=>`<i aria-hidden="true" style="--svg:url('${new URL('icons/'+n+'.svg',document.baseURI).href}')"></i>`;
  const plus='<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M5 12h14M12 5v14"/></svg>';
  const btn=(action,body,cls='',attrs='')=>`<button type="button" class="${cls}" data-act="${action}" ${attrs}>${body}</button>`;
  const action=(key,text,cls='')=>btn(key,text,'btn '+cls);
  const round=(key,n,label,attrs='')=>btn(key,icon(n),'round',`aria-label="${label}" ${attrs}`);
  const text=(key,n,label,extra='')=>btn(key,icon(n)+label,'text-button '+extra);
  const newButton=()=>action('create',plus+'Создать заявку');
  const photo=d=>`<span class="face"><img src="приложение/faces/${d.id}.webp" alt="" data-id="${d.id}"></span>`;
  const name=d=>`<span class="name">${d.name}${d.verified?`<span role="img" aria-label="Анкета проверена в демо">${icon('badge-check')}</span>`:''}</span>`;
  const info=rows=>`<dl class="data">${rows.map(([k,v])=>`<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>`;
  const fmt=(iso,options)=>new Date(iso).toLocaleDateString('ru-RU',{timeZone:'UTC',...options});
  const when=iso=>(iso===search.today()?'Сегодня, ':iso===search.addDays(search.today(),1)?'Завтра, ':'')+fmt(iso,{day:'numeric',month:'short'});
  const timeCaption=date=>`${when(date).replace(/\.$/,'')}. Время по Минску.`;
  const readTime=s=>$(s).value.trim().replace(/^(\d{1,2}):?(\d{2})$/,(_,h,m)=>`${h.padStart(2,'0')}:${m}`);
  const route=q=>q.to?`${q.from} — ${q.to}`:q.from;
  const hours=q=>q.start?`${q.start}–${q.end}`:'По договорённости';
  const years=n=>n===1?'1 год':`${n} ${n>=2&&n<=4?'года':'лет'}`;
  const minimum=n=>n?`От ${n} ${n===1?'года':'лет'}`:'Без опыта';
  const confirmed=j=>j.responses.some(r=>r.status==='confirmed');
  const status=j=>`<span class="status ${j.status}">${confirmed(j)?'Подтверждено':states[j.status]}</span>`;
  const count=n=>n===1?'1 отклик':`${n} ${n>1&&n<5?'отклика':'откликов'}`;
  const groupOf=j=>j.status==='draft'?1:j.status==='open'?0:2;
  const segment=(labels,values,index,key)=>`<div class="filters">${labels.map((v,i)=>btn(`${key}:${i}`,v+`<b>${values[i]}</b>`,'',`aria-pressed="${i===index}"`)).join('')}</div>`;
  const blank=(heading,body,control='')=>`<div class="blank"><h2>${heading}</h2><p>${body}</p>${control}</div>`;
  function ticket(q,heading='',editable=false){
    const regular=q.kind===kinds[2];
    const stop=(field,label)=>{
      const body=`<small>${label}</small><strong>${q[field]}</strong>`;
      return editable?btn('pick:'+field,body,'stop'):`<span class="stop">${body}</span>`;
    };
    const date=icon('calendar-days')+(regular?'Начало '+fmt(q.date,{day:'numeric',month:'long'}):when(q.date));
    return `<span class="pass${regular?' permanent':''}">
      ${heading?`<span class="job-top">${heading}</span>`:''}
      <span class="stops">${stop('from',regular?'Город работы':'Откуда')}${regular?icon('briefcase-business'):
        (editable?btn('swap',icon('arrow-right-left'),'flight','aria-label="Поменять города местами"'):`<span class="flight">${icon('arrow-right')}</span>`)+stop('to','Куда')}</span>
      <span class="tear"></span><span class="pass-time">${editable?btn('pick:date',date+icon('chevron-down')):`<span>${date}</span>`}
      ${regular?'<span>Постоянно</span>':editable?btn('hours',icon('clock-3')+esc(hours(q))):`<span>${icon('clock-3')}${hours(q)}</span>`}</span></span>`;
  }
  const summary=q=>ticket(q,`<span>${q.kind}</span><b>${q.category}</b>`);
  function details(q){
    return info([['Работа',q.kind],['Транспорт',q.vehicle],['Категория',q.category],['Стаж',minimum(q.experience)],['Анкета',q.verified?'Только проверенная':'Любая'],...(q.to?[]:[['График',hours(q)]]),...(q.comment?[['Условия',q.comment]]:[])]);
  }
  function card(j,index){
    const primary=wide.matches?selected===j.id:index===0;
    const q=j.query,waiting=j.responses.filter(r=>active(j,r)),chosen=j.responses.find(r=>['selected','confirmed'].includes(r.status));
    const faces=chosen?[chosen]:waiting;
    const label=chosen?person(chosen.driverId).name:j.status==='draft'?'Открыть черновик':j.status==='archived'?'Посмотреть заявку':waiting.length?count(waiting.length):j.responses.length?'Нет новых откликов':'Пока нет откликов';
    return btn('job:'+j.id,`${ticket(q,`<span><b>№ ${j.id}</b>${q.kind}</span>${status(j)}`)}<span class="equipment"><b>${q.category}</b>${q.vehicle}</span>
      <span class="job-foot ${j.status==='open'&&!waiting.length?'empty':''}"><span class="reply-link">${faces.length?`<span class="avatar-list">${faces.slice(0,3).map(r=>photo(person(r.driverId))).join('')}</span>`:''}${label}</span>${icon('chevron-right')}</span>`,
      primary?'job':'job secondary',wide.matches&&primary?'aria-current="true"':'');
  }
  function responseCard(j,r,withRoute=false){
    const d=person(r.driverId),label=employerLabel(j,r);
    return btn(`applicant:${j.id}:${d.id}`,`<span class="preview-title"><span>${withRoute?`${route(j.query)}, ${when(j.query.date).toLowerCase()}`:`Заявка № ${j.id}`}</span><b class="${r.status}">${label}</b></span>
      <span class="applicant">${photo(d)}<span>${name(d)}<small>${d.city}, ${d.categories.join(', ')}, стаж ${years(d.years)}</small></span>${icon('chevron-right')}</span>
      <span class="sub" style="display:block">${esc(r.message)}</span>`,'response');
  }
  function vacancy(j){
    const q=j.query;
    return `<div class="preview-title">${company}</div>${summary(q)}${details(q)}<p class="muted">${driving?'':'Предпросмотр для водителя. '}Время указано по Минску.</p>`;
  }
  function detail(j){
    const draft=j.status==='draft',open=j.status==='open';
    const rank=r=>['selected','confirmed'].includes(r.status)?0:r.status==='new'?1:2;
    const candidates=[...j.responses].sort((a,b)=>rank(a)-rank(b));
    return `<div class="preview-title"><b>Заявка № ${j.id}</b>${status(j)}</div>${summary(j.query)}
      ${j.status==='filled'?`<p class="dialog-note">${confirmed(j)?'Водитель подтвердил условия. Согласуйте детали работы.':'Приём откликов закрыт. Ждём подтверждения водителя.'}</p>`:''}
      ${candidates.length?`<div class="section-head"><h2>Отклики</h2><b>${candidates.length}</b></div>${candidates.map(r=>responseCard(j,r)).join('')}`:open?'<p class="dialog-note">Откликов пока нет. Заявка видна в демо водителя.</p>':''}
      ${details(j.query)}
      ${draft?action('edit:'+j.id,'Продолжить заполнение'):open?action('public:'+j.id,'Как видит водитель','soft'):''}
      <div class="tools">${text('copy:'+j.id,'clipboard-list','Создать похожую')}${open||draft?text('archive:'+j.id,'circle-x',draft?'В архив':'Снять с публикации','remove'):''}</div>`;
  }
  function week(items){
    const start=search.addDays(search.today(),weekOffset*7);
    const days=Array.from({length:7},(_,i)=>search.addDays(start,i));
    const period=start.slice(0,7)===days[6].slice(0,7)?fmt(start,{month:'long',year:'numeric'}):`${fmt(start,{day:'numeric',month:'short'})} — ${fmt(days[6],{day:'numeric',month:'short'})}`;
    return `<div class="schedule"><div class="date-bar">${round('week:-1','chevron-left','Предыдущая неделя')}<b>${period}</b>${btn('all-days','Все даты','text-button')}${round('week:1','chevron-right','Следующая неделя')}</div>
      <div class="week">${days.map(date=>btn('day:'+date,`<span>${fmt(date,{weekday:'short'})}</span><b>${+date.slice(-2)}</b>`,'',`aria-label="${when(date)}" aria-pressed="${dayFilter===date}" data-has="${items.some(j=>j.query.date===date)}"`)).join('')}</div></div>`;
  }
  function dashboard(){
    const groups=[0,1,2].map(n=>store.jobs.filter(j=>groupOf(j)===n));
    const list=groups[group].filter(j=>!dayFilter||j.query.date===dayFilter);
    if(!list.some(j=>j.id===selected))selected=list[0]?.id;
    const empty=dayFilter?blank('На эту дату заявок нет','Выбери другую дату или вернись ко всему списку.',action('all-days','Все даты','soft')):
      [blank('Активных заявок нет','Создай объявление о рейсе или постоянной работе.'),blank('Нет черновиков','Здесь можно продолжить заполнение сохранённой заявки.'),blank('Архив пуст','Здесь будут закрытые заявки.')][group];
    return `<div class="title-line"><h1>Мои заявки</h1><div>${round('calendar','calendar-days','Фильтр по дате',`aria-pressed="${calendar}"`)}${newButton()}</div></div>
      <div class="workspace"><section>${segment(['Активные','Черновики','Архив'],groups.map(g=>g.length),group,'group')}${calendar?week(groups[group]):''}
      ${list.length?list.map(card).join(''):empty}</section>${selected?`<aside class="aside-card">${detail(job(selected))}</aside>`:''}</div>`;
  }
  function inbox(){
    const list=responses().filter(({j,r})=>active(j,r)===(replyGroup===0));
    return `<h1>Отклики</h1>${segment(['Новые','Обработанные'],[pending().length,responses().length-pending().length],replyGroup,'replies')}
      ${list.length?list.map(({j,r})=>responseCard(j,r,true)).join(''):blank(replyGroup?'Нет обработанных откликов':'Новых откликов нет',replyGroup?'Здесь будут решения по кандидатам.':'Когда водитель откликнется, его анкета появится здесь.',action('tab:0','К заявкам','soft'))}`;
  }
  function companyPage(){
    return `<h1>Компания</h1><section class="panel"><h2>${company}</h2>${info([['Город','Минск'],['Сфера','Грузоперевозки'],['Представитель','Логист'],['Активные заявки',store.jobs.filter(j=>j.status==='open').length]])}${action('tab:0','Мои заявки','soft')}</section>
      <section class="panel"><h2>Учебная сессия</h2><p class="sub">${stored?'Заявки сохраняются при обновлении этой вкладки. На других устройствах они не появятся.':'Хранилище недоступно. После обновления изменения исчезнут.'}</p>${action('reset','Начать заново','soft')}</section>`;
  }
  function profile(){
    const roles=[['Работодатель',company,icon('building-2')],['Водитель',store.driver.name,photo(store.driver)]];
    return `<h1>Профиль</h1><div class="panel"><h2>Роль в демо</h2>${roles.map(([role,caption,img],i)=>btn('role:'+i,`${img}<b>${role}<small>${caption}</small></b>${icon(i===Number(driving)?'circle-check':'chevron-right')}`,'choice',`aria-pressed="${i===Number(driving)}"`)).join('')}</div>`;
  }
  // Both roles read the same jobs. Only the current driver's own replies are shown here.
  const own=j=>j.responses.find(r=>r.driverId===store.driver.id);
  const mine=()=>store.jobs.filter(own);
  const chronological=(a,b)=>(a.query.date+a.query.start).localeCompare(b.query.date+b.query.start);
  function replyStatus(j){
    const r=own(j);
    if(r.declinedBy==='driver')return 'Ты отказался';
    if(r.status==='expired')return 'Срок ответа истёк';
    if(j.status==='archived')return 'Заявка закрыта';
    return {new:'На рассмотрении',selected:'Тебя выбрали',confirmed:'Подтверждено',declined:'Отклонён'}[r.status];
  }
  let feedGroup=0,historyGroup=0,workDate=store.tomorrow,workWeek=0,scheduleFrom='';
  function freeTime(date){
    const slot=store.driver.availability.find(s=>s.date===date);
    if(!slot)return 'Часы не указаны';
    const pieces=[];
    let start=slot.start;
    for(const busy of store.driver.busy.filter(b=>b.date===date).sort((a,b)=>a.start.localeCompare(b.start))){
      if(busy.end<=start||busy.start>=slot.end)continue;
      if(busy.start>start)pieces.push(`${start}–${busy.start}`);
      start=busy.end;
    }
    if(start<slot.end)pieces.push(`${start}–${slot.end}`);
    return pieces[0]==='00:00–24:00'?'Весь день':pieces.join(', ')||'Нет свободного времени';
  }
  function driverCard(j,index){
    const q=j.query,r=own(j),problem=r?'':store.problem(j.id);
    const label=r?replyStatus(j):problem?'Проверить условия':'Откликнуться';
    return btn('offer:'+j.id,`${ticket(q,`<span>${q.kind}</span><b>${q.category}</b>`)}
      <span class="job-foot"><span><b>${company}</b><small>${q.vehicle}</small></span><span class="driver-link">${label}${icon('chevron-right')}</span></span>`,index?'job driver-job secondary':'job driver-job');
  }
  function agenda(){
    const dates=Array.from({length:7},(_,i)=>search.addDays(search.today(),workWeek*7+i));
    const upcoming=mine().filter(j=>own(j).status==='confirmed'&&j.query.date>=search.today()).sort(chronological);
    return `<section class="agenda"><div class="date-bar">${round('offset:-1','chevron-left','Предыдущая неделя',workWeek?'':'disabled')}<b>${fmt(dates[0],{day:'numeric',month:'short'})} — ${fmt(dates[6],{day:'numeric',month:'short'})}</b>${round('offset:1','chevron-right','Следующая неделя',workWeek>=4?'disabled':'')}</div>
      <div class="week">${dates.map(v=>btn('work:'+v,`<span>${fmt(v,{weekday:'short'})}</span><b>${+v.slice(-2)}</b>`,'',`aria-pressed="${v===workDate}" aria-label="${when(v)}"`)).join('')}</div>
      <div class="work-hours"><small>Свободное время по Минску</small><strong>${freeTime(workDate)}</strong>${action('availability','Изменить часы','soft')}</div>
      <h3>Ближайшие рейсы и работа</h3>${upcoming.length?upcoming.map(j=>btn(`offer:${j.id}`,`<span><b>${route(j.query)}</b><small>${when(j.query.date)}, ${hours(j.query)}</small></span>${icon('chevron-right')}`,'choice')).join(''):'<p class="sub">Здесь появятся рейсы, которые ты подтвердишь.</p>'}</section>`;
  }
  function feed(){
    const open=store.jobs.filter(j=>j.status==='open'&&!own(j)).sort(chronological);
    const local=open.filter(j=>j.query.from===store.driver.city);
    const ready=open.filter(j=>!store.problem(j.id));
    const list=[open,local,ready][feedGroup];
    const needsReply=mine().find(j=>j.status==='filled'&&own(j).status==='selected');
    return `<div class="title-line"><h1>Объявления</h1>${text('schedule','calendar-days','Расписание')}</div>
      <div class="workspace driver-workspace"><section>
      ${needsReply?btn('offer:'+needsReply.id,`<span>Тебя выбрали<small>${route(needsReply.query)}, ${when(needsReply.query.date).toLowerCase()}</small></span>${icon('chevron-right')}`,'decision'):''}
      ${segment(['Все',store.driver.city,'Подходят'],[open.length,local.length,ready.length],feedGroup,'feed')}
      ${list.length?list.map(driverCard).join(''):blank('Нет новых объявлений',feedGroup?'Измени фильтр или проверь часы в расписании.':'Заявки, на которые ты уже ответил, находятся в откликах.',feedGroup?action('feed:0','Все объявления','soft'):action('tab:1','Мои отклики','soft'))}
      </section><aside class="aside-card"><h2>Моё расписание</h2>${agenda()}</aside></div>`;
  }
  function myReplies(){
    const all=mine().sort(chronological);
    const current=j=>j.status!=='archived'&&own(j).status!=='declined';
    const groups=[all.filter(current),all.filter(j=>!current(j))];
    const list=groups[historyGroup];
    return `<h1>Мои отклики</h1>${segment(['Активные','Архив'],groups.map(g=>g.length),historyGroup,'history')}
      ${list.length?list.map(driverCard).join(''):blank(historyGroup?'Архив пуст':'Откликов пока нет',historyGroup?'Здесь будут закрытые заявки и отклонённые отклики.':'Подбери рейс на главной и отправь отклик работодателю.',action('tab:0','К объявлениям','soft'))}`;
  }
  function myProfile(){
    const d=store.driver;
    return `<h1>Моя анкета</h1><section class="panel"><div class="portrait"><div>${name(d)}<small>${d.city}, стаж ${years(d.years)}</small></div>${photo(d)}</div>
      ${info([['Город',d.city],['Категории',d.categories.join(', ')],['Стаж',years(d.years)],['Транспорт',d.vehicles.join(', ')],['Направления',d.routes.join(', ')],['Анкета',d.verified?'Проверена в демо':'На проверке']])}
      ${action('city','Изменить город','soft')}${action('schedule','Моё расписание')}</section><p class="sub">Это учебная анкета. Не вводи настоящие данные.</p>`;
  }
  function showOffer(j){
    liveId=j.id;
    const r=own(j),q=j.query;
    const {reason,scheduleConflict}=store.eligibility(j.id);
    const conflict=reason?`<p class="dialog-note">${esc(reason)}</p>${scheduleConflict?action('adjust:'+j.id,'Открыть расписание','soft'):''}`:'';
    let controls='';
    if(!r){
      controls=conflict||action('apply:'+j.id,'Откликнуться');
    }else{
      controls=`<p class="dialog-note"><b>${replyStatus(j)}</b>${r.message?`<br>Твой отклик: ${esc(r.message)}`:''}</p>`;
      if(active(j,r))controls+=conflict+action('withdraw:'+j.id,'Отозвать отклик','soft');
      if(j.status==='filled'&&r.status==='selected'){
        controls+=conflict||action('answer:'+j.id+':yes',q.to?'Подтвердить рейс':'Подтвердить условия');
        controls+=action('answer:'+j.id+':no','Отказаться','danger');
      }
      if(r.status==='confirmed')controls+='<p class="sub">Условия подтверждены. Осталось уточнить детали с логистом.</p>';
    }
    panel(`${r?'Мой отклик':'Объявление'} № ${j.id}`,vacancy(j)+controls);
  }
  function applyForm(j){
    const q=j.query,otherCity=q.from!==store.driver.city;
    panel('Отклик на заявку № '+j.id,`${summary(q)}<p class="sub">${company} увидит твою учебную анкету и сообщение.</p>
      <div class="editor"><h3><label for="reply">Сообщение работодателю</label></h3><textarea id="reply" maxlength="240" placeholder="Необязательно. Не указывай личные данные."></textarea>
      ${otherCity?btn('travel',`<span>Смогу приехать: ${q.from}</span><span class="toggle"></span>`,'check-row travel','role="switch" aria-checked="false"'):''}</div>
      ${action('send:'+j.id,'Отправить отклик')}`,`offer:${j.id}`);
  }
  function openSchedule(){liveId=scheduleFrom||null;panel('Моё расписание',agenda(),scheduleFrom?'offer:'+scheduleFrom:'')}
  function availability(){
    const slot=store.driver.availability.find(s=>s.date===workDate);
    panel('Свободное время',`<p class="sub">${timeCaption(workDate)}</p><div class="time"><label>С<input id="begin" inputmode="numeric" maxlength="5" value="${slot?.start||'08:00'}"></label><label>До<input id="until" inputmode="numeric" maxlength="5" value="${slot?.end||'18:00'}"></label></div>
      <p class="muted">Подтверждённые рейсы останутся в расписании.</p>${action('slot:save','Сохранить часы')}${action('slot:full','Свободен весь день','soft')}${slot?action('slot:remove','Убрать свободные часы','soft'):''}`,'schedule');
  }
  function driverAction(cmd,id,other){
    const j=job(id),key=cmd+':'+id;
    switch(cmd){
      case 'feed':feedGroup=+id;render();focus(key);break;
      case 'history':historyGroup=+id;render();focus(key);break;
      case 'offer':showOffer(j);break;
      case 'apply':applyForm(j);break;
      case 'travel':{const b=$('.travel');b.setAttribute('aria-checked',String(b.getAttribute('aria-checked')!=='true'));break}
      case 'send':
        if(j.query.from!==store.driver.city&&$('.travel')?.getAttribute('aria-checked')!=='true')throw Error('Подтверди, что сможешь приехать в город работы.');
        store.apply(id,$('#reply').value.trim());close();tab=1;historyGroup=0;render(true);notify('Отклик отправлен работодателю в демо');break;
      case 'withdraw':panel('Отозвать отклик?',`${summary(j.query)}<p class="sub">Пока объявление открыто, ты сможешь откликнуться снова.</p>${action('remove-reply:'+id,'Отозвать отклик','danger')}${action('offer:'+id,'Вернуться','soft')}`);break;
      case 'remove-reply':store.withdraw(id);close();render(true);notify('Отклик отозван');break;
      case 'answer':{
        const yes=other==='yes';
        panel(yes?'Подтвердить условия?':'Отказаться от работы?',`${summary(j.query)}<p class="sub">${yes?(j.query.to?'Время рейса станет занятым в расписании.':'График согласуешь с работодателем.'):'Работодатель снова сможет получать отклики.'}</p>${action(`answer-now:${id}:${other}`,yes?'Подтвердить':'Отказаться',yes?'':'danger')}${action('offer:'+id,'Вернуться','soft')}`);break;
      }
      case 'answer-now':store.answer(id,other==='yes');close();tab=1;historyGroup=other==='yes'?0:1;render(true);notify(other==='yes'?'Условия подтверждены':'Отказ передан работодателю');break;
      case 'city':panel('Мой город',cities.map((city,i)=>btn('city-set:'+i,city+(store.driver.city===city?icon('check'):''),'option',`aria-pressed="${store.driver.city===city}"`)).join(''));break;
      case 'city-set':store.setCity(cities[+id]);close();render();focus('city');break;
      case 'adjust':scheduleFrom=id;workDate=j.query.date;workWeek=Math.floor((Date.parse(workDate)-Date.parse(search.today()))/604800000);openSchedule();break;
      case 'schedule':if(!modal.open)scheduleFrom='';openSchedule();break;
      case 'work':case 'offset':{
        if(cmd==='offset'){workWeek+=Number(id);workDate=search.addDays(search.today(),workWeek*7)}else workDate=id;
        render();if(modal.open)openSchedule();focus('work:'+workDate);break;
      }
      case 'availability':if(!modal.open)scheduleFrom='';availability();break;
      case 'slot':{
        const hours=id==='full'?['00:00','24:00']:id==='remove'?[null,null]:[readTime('#begin'),readTime('#until')];
        store.setSlot(workDate,...hours);render();openSchedule();break;
      }
    }
  }
  function render(top=false){
    store.expire();
    persist();
    const total=driving?mine().filter(j=>own(j).status==='selected'&&j.status==='filled').length:pending().length;
    document.title=driving?'Driver Hub — кабинет водителя':'Driver Hub — кабинет работодателя';
    document.body.classList.toggle('driving',driving);
    $('.head-actions').innerHTML=`<span><b>${driving?store.driver.name:'Работодатель'}</b>${driving?'Водитель, демо':'Демо'}</span>${btn('tab:1',icon('bell'),`round ${total?'dot':''}`,`aria-label="${driving?'Ждут подтверждения':'Новых откликов'}: ${total}"`)}`;
    $('nav').innerHTML=(driving?driverTabs:tabs).map(([n,t],i)=>btn('tab:'+i,`<span class="nav-icon">${icon(n)}${i===1&&total?`<em>${total}</em>`:''}</span>${t}`,'',i===tab?'aria-current="page"':'')).join('');
    $('#primary').innerHTML=!tab&&!driving?newButton():'';
    page.className=!tab?'search':'standalone';
    if(first){page.classList.add('entrance');first=false}
    page.innerHTML=(driving?[feed,myReplies,myProfile,profile]:[dashboard,inbox,companyPage,profile])[tab]()+`<p class="notice">${stored?'Демо с вымышленными данными':'Демо без сохранения при обновлении'}</p>`;
    if(top){main.scrollTop=0;main.focus({preventScroll:true})}
  }
  function focus(key){
    const el=[...(modal.open?modal:document).querySelectorAll('button[data-act]')].find(b=>b.dataset.act===key&&b.getClientRects().length);
    (el||main).focus({preventScroll:true});
  }
  function close(){modal.close();modal.innerHTML='';edit=null;liveId=null;focus(origin)}
  function requestClose(){
    if(edit){
      if(modal.querySelector('[data-act="discard"]')){editor();return}
      capture();
      if(JSON.stringify(edit)!==original){
        panel('Сохранить изменения?',`<p>Если выйти без сохранения, последние правки пропадут.</p>${action('save','Сохранить черновик')}${action('editor','Продолжить заполнение','soft')}${action('discard','Выйти без сохранения','danger')}`,'editor');
        return;
      }
    }
    close();
  }
  function panel(title,body,back=''){
    modal.innerHTML=`<div class="sheet-head">${back?round(back,'arrow-left','Назад'):''}<h2 id="title" tabindex="-1">${title}</h2>${round('close','x','Закрыть')}</div>${body}<p role="alert"></p>`;
    if(!modal.open)modal.showModal();
    modal.scrollTop=0;$('#title').focus({preventScroll:true});
  }
  function notify(message){
    clearTimeout(timer);$('#message').textContent=message;
    timer=setTimeout(()=>{$('#message').textContent=''},2600);
  }
  function showJob(j){
    selected=j.id;liveId=j.id;
    if(wide.matches){if(modal.open)close();render();focus('job:'+j.id)}
    else panel('Моя заявка',detail(j));
  }
  function applicant(j,id){
    liveId=j.id;
    const d=person(id),r=j.responses.find(r=>r.driverId===id);
    const back=tab===0?'job:'+j.id:'';
    panel('Отклик на заявку № '+j.id,`<div class="portrait"><div>${name(d)}<small>${d.city}, стаж ${years(d.years)}</small></div>${photo(d)}</div>
      ${r.message?`<p class="dialog-note">${esc(r.message)}</p>`:''}${summary(j.query)}
      ${info([['Категории',d.categories.join(', ')],['Транспорт',d.vehicles.join(', ')],['Направления',d.routes.join(', ')],['Анкета',d.verified?'Проверена в демо':'На проверке']])}
      ${active(j,r)?action(`confirm:${j.id}:${id}:selected`,'Выбрать водителя')+action(`confirm:${j.id}:${id}:declined`,'Отклонить отклик','danger'):`<p class="dialog-note">${employerLabel(j,r)}</p>`}
      ${tab===1?action(`link:${j.id}`,'Открыть заявку','soft'):''}`,back);
  }
  function confirmDecision(j,id,state){
    const select=state==='selected';
    panel(select?'Выбрать водителя?':'Отклонить отклик?',`<div class="person">${photo(person(id))}${name(person(id))}</div>${summary(j.query)}
      <p class="sub">${select?'Приём откликов закроется. Остальные отклики будут отклонены. Детали работы ещё нужно согласовать с водителем.':'Решение сохранится в обработанных откликах. Заявка останется открытой.'}</p>
      ${action(`decide:${j.id}:${id}:${state}`,select?'Подтвердить выбор':'Отклонить',select?'':'danger')}${action(`applicant:${j.id}:${id}`,'Вернуться к отклику','soft')}`);
  }
  function finish(j,message){
    close();tab=0;group=groupOf(j);dayFilter='';calendar=false;selected=j.id;render(true);
    const card=page.querySelector(`[data-act="job:${j.id}"]`);
    card?.scrollIntoView({block:'nearest'});focus('job:'+j.id);notify(message);
  }
  // The form is isolated from published records until the user confirms.
  function field(key,label,value){
    return btn('pick:'+key,`<span>${label}</span><b>${value}</b>${icon('chevron-right')}`,'row');
  }
  function capture(){
    const form=$('.editor');if(!form)return;
    edit.comment=form.elements.comment.value;
  }
  function readForm(){
    capture();
    const q={...edit,comment:edit.comment.trim()};
    if(q.kind===kinds[2])Object.assign(q,{to:'',start:'',end:''});
    return q;
  }
  const options={from:cities,to:cities,category:['C','CE'],vehicle:vehicles,experience:[0,1,2,3,5,8,10]};
  const labels={from:'Город отправления',to:'Город назначения',category:'Категория',vehicle:'Транспорт',experience:'Минимальный стаж',date:'Дата начала'};
  const format=(k,v)=>k==='date'?when(v):k==='experience'?minimum(v):v;
  function editor(anchor=''){
    const q=edit,regular=q.kind===kinds[2];
    panel(editId?`Черновик № ${editId}`:'Новая заявка',`<form class="editor">
      <div class="chips" role="group" aria-label="Тип работы">${kinds.map((kind,i)=>btn('kind:'+i,kind,'',`aria-pressed="${q.kind===kind}"`)).join('')}</div>
      ${ticket(q,'',true)}
      <small>${regular?'График согласовывается с водителем.':'Время по Минску'}</small>
      <h3>Требования к водителю</h3><div class="list">${field('category','Категория',q.category)}${field('vehicle','Транспорт',q.vehicle)}${field('experience','Стаж',minimum(q.experience))}
      ${btn('verified','Только проверенные<span class="toggle"></span>','check-row',`role="switch" aria-checked="${q.verified}"`)}</div>
      <h3><label for="comment">Условия работы</label></h3><textarea id="comment" name="comment" maxlength="240" placeholder="Например, где забрать машину. Без личных данных.">${esc(q.comment)}</textarea>
      ${action('preview','Проверить объявление')}${action('save','Сохранить черновик','soft')}</form>`);
    if(anchor){const el=modal.querySelector(`[data-act="${anchor}"]`);el?.focus();el?.scrollIntoView({block:'nearest'})}
  }
  function choose(key){
    capture();
    if(key==='date')options.date=Array.from({length:31},(_,i)=>search.addDays(search.today(),i));
    panel(key==='from'&&edit.kind===kinds[2]?'Город работы':labels[key],options[key].map((v,i)=>btn(`set:${key}:${i}`,format(key,v)+(v===edit[key]?icon('check'):''),'option',`aria-pressed="${v===edit[key]}"`)).join(''),'editor');
  }
  function start(j,copy=false){
    liveId=null;
    editId=j&&!copy?j.id:undefined;
    edit={...(j?.query||saved)};
    if(!j||copy)edit.date=search.addDays(search.today(),1);
    if(!edit.to)Object.assign(edit,{to:edit.from==='Брест'?'Минск':'Брест',start:'08:00',end:'16:00'});
    original=JSON.stringify(edit);
    editor();
  }
  function dispatch(key){
    const [cmd,id,other,value]=key.split(':'),j=job(id);
    if(cmd==='role'){
      driving=id==='1';
      const role=driving?'driver':'employer';
      history.replaceState(null,'',rolePath?new URL(role+'/',document.baseURI):'#'+role);
      first=true;tab=group=replyGroup=feedGroup=historyGroup=0;selected=null;calendar=false;dayFilter='';render(true);return;
    }
    if(driving&&cmd!=='tab'&&cmd!=='close'){driverAction(cmd,id,other);return}
    switch(cmd){
      case 'close':requestClose();break;
      case 'discard':close();break;
      case 'tab':tab=+id;if(tab===1)historyGroup=replyGroup=0;render(true);break;
      case 'group':group=+id;dayFilter='';render();focus(key);break;
      case 'replies':replyGroup=+id;render();focus(key);break;
      case 'calendar':calendar=!calendar;dayFilter='';weekOffset=0;render();focus(key);break;
      case 'week':weekOffset+=Number(id);dayFilter='';render();focus(key);break;
      case 'all-days':dayFilter='';render();focus(key);break;
      case 'day':dayFilter=dayFilter===id?'':id;render();focus(key);break;
      case 'job':showJob(j);break;
      case 'public':liveId=id;panel('Объявление',vacancy(j),'job:'+id);break;
      case 'link':close();tab=0;group=groupOf(j);dayFilter='';selected=id;render(true);showJob(j);break;
      case 'applicant':applicant(j,other);break;
      case 'confirm':confirmDecision(j,other,value);break;
      case 'decide':{
        store.decide(id,other,value);
        if(value==='selected')finish(j,'Водитель выбран. Заявка перенесена в архив.');
        else{
          close();render();notify('Отклик отклонён');
          if(tab===0&&!wide.matches)showJob(j);
          else focus(tab===0?origin:page.querySelector('.response')?.dataset.act||'replies:0');
        }
        break;
      }
      case 'archive':liveId=id;panel(j.status==='draft'?'Убрать черновик в архив?':'Снять с публикации?',`${summary(j.query)}<p class="sub">Заявка останется в архиве. Её можно будет использовать как образец.</p>${action('archive-now:'+id,'Перенести в архив','danger')}${action('job:'+id,'Назад','soft')}`);break;
      case 'archive-now':finish(store.archive(id),'Заявка в архиве');break;
      case 'create':start();break;
      case 'copy':case 'edit':start(j,cmd==='copy');break;
      case 'editor':editor();break;
      case 'swap':capture();[edit.from,edit.to]=[edit.to,edit.from];editor(key);break;
      case 'hours':capture();panel('Время рейса',`<p class="sub">${timeCaption(edit.date)}</p><div class="time"><label>Выезд<input id="begin" inputmode="numeric" maxlength="5" value="${esc(edit.start)}"></label><label>Окончание<input id="until" inputmode="numeric" maxlength="5" value="${esc(edit.end)}"></label></div>${action('hours-save','Сохранить время')}`,'editor');break;
      case 'hours-save':{
        const [start,end]=['#begin','#until'].map(readTime);
        const valid=t=>/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(t);
        if(!valid(start)||(!valid(end)&&end!=='24:00')||start>=end)throw Error('Проверь время. Например, с 08:00 до 16:00 в один день.');
        Object.assign(edit,{start,end});editor('hours');break;
      }
      case 'kind':capture();edit.kind=kinds[+id];editor(key);break;
      case 'verified':edit.verified=!edit.verified;modal.querySelector('[role=switch]').setAttribute('aria-checked',String(edit.verified));break;
      case 'pick':choose(id);break;
      case 'set':{
        const v=options[id][+other];
        if(id==='from'&&v===edit.to)edit.to=edit.from;
        if(id==='to'&&v===edit.from)edit.from=edit.to;
        edit[id]=v;editor('pick:'+id);break;
      }
      case 'save':finish(store.save(readForm(),editId),'Черновик сохранён');break;
      case 'preview':{
        const q=readForm();
        const valid=t=>/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(t);
        if(q.to&&(!valid(q.start)||(!valid(q.end)&&q.end!=='24:00')||q.start>=q.end))throw Error('Проверь время. Например, с 08:00 до 16:00 в один день.');
        panel('Проверь объявление',`${vacancy({query:q})}${action('publish','Опубликовать в демо')}${action('editor','Изменить','soft')}`,'editor');break;
      }
      case 'publish':finish(store.publish(readForm(),editId),'Заявка опубликована в демо');break;
      case 'reset':panel('Начать заново?',`<p>Все изменения в этом окне исчезнут. Вернутся четыре примера заявок.</p>${action('reset-now','Начать заново')}${action('close','Отмена','soft')}`);break;
      case 'reset-now':store=window.createJobs();close();tab=group=replyGroup=weekOffset=workWeek=0;workDate=store.tomorrow;selected='1';calendar=false;dayFilter='';render(true);notify('Примеры восстановлены');break;
    }
  }
  function sync(){
    const open=store.jobs.filter(j=>j.status==='open'||j.status==='filled');
    store.expire();
    const expired=open.filter(j=>j.status==='archived');
    if(!expired.length)return;
    const outdated=modal.open&&expired.some(j=>j.id===liveId);
    if(outdated)close();
    render();
    if(outdated)notify('Время начала наступило. Заявка в архиве.');
  }
  setInterval(sync,15000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()});
  document.addEventListener('click',e=>{
    const target=e.target.closest('button[data-act]');if(!target)return;
    sync();if(!target.isConnected)return;
    if(!modal.open)origin=target.dataset.act;
    try{dispatch(target.dataset.act)}catch(err){
      if(!modal.open)notify(err.message);
      else{const alert=modal.querySelector('[role=alert]');alert.textContent=err.message;alert.scrollIntoView({block:'nearest'})}
    }
  });
  document.addEventListener('error',e=>{
    if(e.target.matches?.('img[data-id]'))e.target.parentElement.textContent=person(e.target.dataset.id).name.split(' ').map(n=>n[0]).join('');
  },true);
  modal.addEventListener('submit',e=>e.preventDefault());
  modal.addEventListener('cancel',e=>{e.preventDefault();requestClose()});
  modal.addEventListener('focusin',e=>{if(e.target.matches('input'))e.target.select()});
  wide.addEventListener('change',()=>render());
  if(!rolePath)window.addEventListener('hashchange',()=>{if(driving!==(location.hash==='#driver')){if(modal.open)close();dispatch(location.hash==='#driver'?'role:1':'role:0')}});
  render();
  if(restoreFailed)notify('Не удалось загрузить сохранённые заявки. Открыты примеры.');
})();
