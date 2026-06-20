var DEFAULT_COURSES=[{n:'声乐'},{n:'钢琴'},{n:'古筝'},{n:'舞蹈'},{n:'街舞'},{n:'书法'},{n:'美术'},{n:'小提琴'},{n:'爵士舞'},{n:'架子鼓'},{n:'吉他'},{n:'英语'}];
var COURSES=JSON.parse(localStorage.getItem('customCourses'))||[];
if(COURSES.length===0){COURSES=DEFAULT_COURSES.map(function(c){return{name:c.n,emoji:c.n.charAt(0)}});localStorage.setItem('customCourses',JSON.stringify(COURSES));}
var SLIST=[{id:'normal',n:'正常'},{id:'sl',n:'学生请假'},{id:'stl',n:'老师请假'},{id:'ssp',n:'停课'}];
var HOURS=[];for(var h=8;h<21;h++)HOURS.push(h);
var HHOURS=[];for(var h=8;h<18;h++)HHOURS.push(h);
var curDay=1,menuId=null,hMenuId=null,editStuId=null,curSection='schedule';
var isHoliday=false,hDay=1,selectedStudents=[],selectedCourseChips=[],courseTeachers={};
var undoStack=[];
var currentCourseDetailName=null;
var selectedTeacherFilter=null;
var $=function(id){return document.getElementById(id)};
var gs=function(){return JSON.parse(localStorage.getItem('schedules'))||[]};
var ss=function(d){localStorage.setItem('schedules',JSON.stringify(d))};
var gst=function(){return JSON.parse(localStorage.getItem('students'))||[]};
var sst=function(d){localStorage.setItem('students',JSON.stringify(d))};
var ghs=function(){return JSON.parse(localStorage.getItem('holidaySchedules'))||[]};
var shs=function(d){localStorage.setItem('holidaySchedules',JSON.stringify(d))};
var em=function(n){var cc=JSON.parse(localStorage.getItem('customCourses'))||[];var c=cc.find(function(x){return x.name===n});return c?c.emoji:'?'};
function courseBadgeHTML(courseOrName,size){var name,color,ch;if(typeof courseOrName==='string'){name=courseOrName;var cc=JSON.parse(localStorage.getItem('customCourses'))||[];var found=cc.find(function(x){return x.name===courseOrName});color=found?found.color:null;ch=courseOrName.charAt(0)}else{name=courseOrName.name;color=courseOrName.color||null;ch=name?name.charAt(0):'?'}var cls=size==='lg'?'ci-badge ci-badge-lg':(size==='sm'?'ci-badge ci-badge-sm':'ci-badge');var bg=color||'#19c8b9';return '<span class="'+cls+'" style="background:'+bg+'" title="'+esc(name)+'">'+esc(ch)+'</span>'}
var toast=function(m){var t=$('toast');t.textContent=m;t.classList.add('show');setTimeout(function(){t.classList.remove('show')},2500)};
var cm=function(id){if(id==='m-course-detail')saveCoursePrice();$(id).classList.remove('active')};
var esc=function(s){return s==null?'':String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;')};
var genId=function(){return Date.now().toString(36)+Math.random().toString(36).substr(2,9)};
var AV_COLORS=['#667eea','#ec4899','#10b981','#f59e0b','#8b5cf6','#ef4444','#06b6d4','#84cc16'];
var COLORS=['#667eea','#ec4899','#10b981','#f59e0b','#8b5cf6','#ef4444','#06b6d4'];
function initAvatarColors(){var c=$('avColorOpts');if(!c)return;c.innerHTML=AV_COLORS.map(function(cl){return '<div style="width:28px;height:28px;border-radius:50%;background:'+cl+';cursor:pointer;border:2px solid transparent;transition:all .2s" onclick="pickAvColor(\''+cl+'\')" class="av-cl"></div>'}).join('')}
function pickAvColor(cl){document.getElementById('fAvColor').value=cl;document.querySelectorAll('.av-cl').forEach(function(el){el.style.borderColor=el.style.background===cl?'#1e293b':'transparent'});var prev=$('avPrev');if(prev)prev.style.background='linear-gradient(135deg,'+cl+','+cl+'cc)'}
function handleAvatarUpload(e){var file=e.target.files[0];if(!file)return;var reader=new FileReader();reader.onload=function(ev){var prev=$('avPrev');if(prev){prev.innerHTML='<img src="'+ev.target.result+'" style="width:100%;height:100%;object-fit:cover;border-radius:50%">';prev.style.background='none'}};reader.readAsDataURL(file)}
function showAvPreview(name,avatarData,avatarColor){var prev=$('avPrev');if(!prev)return;var cl=avatarColor||'#667eea';if(avatarData){prev.innerHTML='<img src="'+avatarData+'" style="width:100%;height:100%;object-fit:cover;border-radius:50%">';prev.style.background='none'}else{prev.innerHTML='<span id="avInitial">'+(name?name.charAt(0):'?')+'</span>';prev.style.background='linear-gradient(135deg,'+cl+','+cl+'cc)'}pickAvColor(cl)}

function show(s,e){
    curSection=s;
    document.querySelectorAll('.menu-item').forEach(function(m){m.classList.remove('active')});
    if(e&&e.target){var mi=e.target.closest('.menu-item');if(mi)mi.classList.add('active')}
    document.querySelectorAll('.panel').forEach(function(p){p.classList.remove('active');p.classList.add('hidden')});
    var p=$('p-'+s);
    if(p){p.classList.remove('hidden');p.classList.add('active')}
    if(s==='courses')renderCourses();
    if(s==='students')renderStudents();
    if(s==='teachers')renderTeachersPage();
    if(s==='stats')renderStats();
    if(s==='holiday')renderHoliday();
    if(s==='todo')renderTodos();
}
function initDays(){
    $('dayTabs').innerHTML=[1,2,3,4,5,6,7].map(function(d){
        var n=['','周一','周二','周三','周四','周五','周六','周日'][d];
        return '<button class="day-tab'+(d===curDay?' active':'')+'" data-day="'+d+'" onclick="switchDay('+d+')">'+n+'</button>';
    }).join('');
}
function switchDay(d){
    curDay=d;
    document.querySelectorAll('.day-tab').forEach(function(b){b.classList.toggle('active',parseInt(b.dataset.day)===d)});
    renderHeader();renderGrid();updateStats();
}
function renderGrid(){renderHeader()}
function renderHeader(){
    var sched=gs().filter(function(s){return s.day===curDay});
    var ac=COURSES;
    var active=[];
    sched.forEach(function(s){if(active.indexOf(s.course)===-1)active.push(s.course)});
    var h='';
    var now=new Date();
    var realToday=now.getDay()===0?7:now.getDay();
    var theadHtml='<th class="tc">时间</th>';
    active.forEach(function(n){
        var c=ac.find(function(x){return x.name===n});
        theadHtml+='<th>'+courseBadgeHTML(n,'sm')+' '+esc(n)+'</th>';
    });
    theadHtml+='<th style="color:var(--theme,#667eea);cursor:pointer;background:linear-gradient(135deg,var(--theme,#667eea)10,var(--theme-dark,#764ba2)10);font-size:12px" onclick="openAdd(\'\',\'10:00\')">+ 添加</th>';
    $('thead').innerHTML=theadHtml;
    HOURS.forEach(function(hh){
        h+='<tr>';
        h+='<td class="tc">'+hh.toString().padStart(2,'0')+':00</td>';
        active.forEach(function(c){
            var items=sched.filter(function(s){
                if(!s.time||s.course!==c)return false;
                var m=s.time.match(/(\d{1,2})[:.：]?(\d{0,2})/);
                return m&&parseInt(m[1])===hh;
            });
            h+='<td data-h="'+hh+'" data-c="'+c+'" style="position:relative;cursor:pointer" onclick="if(!event.target.closest(\'.si\'))openAdd(\''+c+'\',\''+hh+':00\')">';
            if(items.length>0){
                var merged={};
                items.forEach(function(s){
                    var tm=(s.time||'').replace(/[^0-9:]/g,'');
                    var key=tm+'|'+(s.teacher||'');
                    if(!merged[key]){merged[key]=Object.assign({},s)}
                    else{var ns=s.studentName||'';if(ns&&merged[key].studentName.indexOf(ns)===-1)merged[key].studentName=(merged[key].studentName?merged[key].studentName+'、':'')+ns}
                });
                items=Object.values(merged);
                var parsed=items.map(function(s){
                    var m=s.time.match(/(\d{1,2})[:.：]?(\d{0,2})\s*[-~到至]\s*(\d{1,2})[:.：]?(\d{0,2})/);
                    return{item:s,start:m?parseInt(m[1])*60+parseInt(m[2]||'0'):hh*60,end:m?parseInt(m[3])*60+parseInt(m[4]||'0'):hh*60+60,col:0,left:0,width:100};
                });
                var parent=parsed.map(function(_,i){return i});
                function find(x){return parent[x]===x?x:(parent[x]=find(parent[x]))}
                function union(x,y){parent[find(x)]=find(y)}
                for(var i=0;i<parsed.length;i++){for(var j=i+1;j<parsed.length;j++){if(parsed[i].start<parsed[j].end&&parsed[i].end>parsed[j].start)union(i,j)}}
                var groups={};
                parsed.forEach(function(p,i){var root=find(i);if(!groups[root])groups[root]=[];groups[root].push(p)});
                Object.values(groups).forEach(function(group){
                    if(group.length===1){group[0].left=0;group[0].width=100}
                    else{group.sort(function(a,b){return a.start-b.start});var cols=[];group.forEach(function(p){var placed=false;for(var i=0;i<cols.length;i++){var last=cols[i][cols[i].length-1];if(p.start>=last.end){cols[i].push(p);p.col=i;placed=true;break}}if(!placed){p.col=cols.length;cols.push([p])}});var nc=cols.length;group.forEach(function(p){p.left=(p.col/nc)*100;p.width=100/nc})}
                });
                parsed.forEach(function(p){
                    var s=p.item;
                    var stateClass='';
                    var isOverdue=false;
                    if(!s.done&&s.day===realToday&&s.status!=='sl'&&s.status!=='stl'&&s.status!=='ssp'&&s.time){
                        var tm=s.time.match(/(\d{1,2}):(\d{2})\s*[-~到至]\s*(\d{1,2}):(\d{2})/);
                        if(tm){var endMin=parseInt(tm[3])*60+parseInt(tm[4]);var curMin=now.getHours()*60+now.getMinutes();isOverdue=curMin>endMin+5;}
                    }
                    if(s.done)stateClass='sdone';
                    else if(isOverdue)stateClass='slater';
                    else if(s.status==='sl')stateClass='sl';
                    else if(s.status==='stl')stateClass='stl';
                    else if(s.status==='ssp')stateClass='ssp';
                    var m=s.time.match(/(\d{1,2})[:.：]?(\d{0,2})\s*[-~到至]\s*(\d{1,2})[:.：]?(\d{0,2})/);
                    var top=0,height=80;
                    if(m){
                        var startMin=parseInt(m[1])*60+parseInt(m[2]||'0');
                        var endMin=parseInt(m[3])*60+parseInt(m[4]||'0');
                        var hourStart=hh*60;
                        top=((startMin-hourStart)/60)*80;
                        height=Math.max(((endMin-startMin)/60)*80,30);
                    }
                    var left=p.left;
                    var cellWidth=p.width;
                    var STATUS_TEXT={sl:'请假',stl:'老师请假',ssp:'停课',sdone:'已上课',slater:'迟到'};
                    var statusText=STATUS_TEXT[stateClass]||'';
                    var statusHtml=statusText?'<div style="font-size:10px;font-weight:600;line-height:1.4">'+esc(statusText)+'</div>':'';
                    var teacherHtml=s.teacher?'<div style="font-size:12px;color:inherit;opacity:.8;line-height:1.3">'+esc(s.teacher)+'</div>':'';
                    var isCompact=height<55;
                    if(isCompact){
                        var inner='<div style="position:absolute;top:0;left:0;right:0;bottom:0;display:flex;align-items:center;padding:2px 6px;box-sizing:border-box;gap:6px;overflow:hidden"><span style="font-size:11px;font-weight:700;color:inherit;white-space:nowrap">'+esc(s.time)+'</span><span style="font-size:13px;font-weight:700;color:inherit;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">'+esc(s.studentName||'')+'</span>'+(s.teacher?'<span style="font-size:11px;color:inherit;opacity:.7;white-space:nowrap">'+esc(s.teacher)+'</span>':'')+(statusHtml?'<span style="font-size:10px">'+statusHtml+'</span>':'')+'</div>';
                    }else{
                        var inner='<div style="position:absolute;top:0;left:0;right:0;bottom:0;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:4px 2px;box-sizing:border-box;overflow:hidden"><div style="font-size:11px;font-weight:700;color:inherit;line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%">'+esc(s.time)+'</div><div style="font-size:15px;font-weight:700;color:inherit;line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%">'+esc(s.studentName||'')+'</div>'+teacherHtml+statusHtml+'</div>';
                    }
                    h+='<div class="si '+esc(stateClass)+'" data-id="'+esc(s.id)+'" data-course="'+esc(s.course)+'" data-student="'+esc(s.studentName||'')+'" data-time="'+esc(s.time)+'" data-teacher="'+esc(s.teacher||'')+'" data-note="'+esc(s.note||'')+'" style="top:'+top+'px;height:'+height+'px;left:calc('+left+'% + 2px);width:calc('+cellWidth+'% - 4px)" onmouseenter="showScheduleTooltip(event,this)" onmouseleave="hideTooltip()" onclick="openMenu(\''+esc(s.id)+'\')">'+inner+'</div>';
                });
            }
            h+='</td>';
        });
        h+='<td style="background:#fafbfc;border-left:2px dashed #e2e8f0;cursor:pointer" onclick="openAdd(\'\',\''+hh+':00\')"><div style="display:flex;align-items:center;justify-content:center;height:80px"><span style="color:#cbd5e0;font-size:24px">+</span></div></td>';
        h+='</tr>';
    });
    $('tbody').innerHTML=h;
}
function updateStats(){
    var d=gs().filter(function(s){return s.day===curDay});
    var stu=new Set();
    d.forEach(function(s){if(s.studentName)s.studentName.split(/[、,，]/).map(function(n){return n.trim()}).filter(function(n){return n}).forEach(function(n){stu.add(n)})});
    $('statC').textContent=d.length;
    $('statS').textContent=stu.size;
}
function openMenu(id){
    menuId=id;isHoliday=false;
    var s=gs().find(function(x){return x.id===id});
    if(!s)return;
    $('mMenuTitle').textContent=em(s.course)+' '+s.course+' - '+(s.studentName||'');
    $('menuBtnEdit').style.display='';
    $('menuBtnDone').style.display='';
    $('menuBtnReason').style.display='';
    $('menuBtnNote').style.display='';
    $('m-menu').classList.add('active');
}
function showHolidayMenu(title){
    $('mMenuTitle').textContent=title;
    $('menuBtnEdit').style.display='';
    $('menuBtnDone').style.display='none';
    $('menuBtnReason').style.display='none';
    $('menuBtnNote').style.display='';
    $('m-menu').classList.add('active');
}
function updateTeacherDropdown(courseName){
    var sel=$('fTeacher');if(!sel)return;
    var teachers=getTeachers();
    if(courseName){
        teachers=teachers.filter(function(t){return parseTeacherCourses(t).indexOf(courseName)!==-1});
    }
    var curVal=sel.value;
    sel.innerHTML='<option value="">请选择老师</option>'+teachers.map(function(t){return '<option value="'+esc(t.name)+'"'+(curVal===t.name?' selected':'')+'>'+esc(t.name)+'</option>'}).join('');
}
function openAdd(c,t){
    $('mTitle').textContent='添加课时';
    $('fCourse').value=c||'';$('fCourse').oninput=filterCourseList;$('fCourse').onfocus=filterCourseList;
    $('scheduleStudentWrap').style.display='';
    $('scheduleTeacherWrap').style.display='';
    $('scheduleNoteWrap').style.display='none';
    $('fScheduleNote').value='';
    updateTeacherDropdown(c);
    if(t){var parts=t.split(':');$('fStart').value=parts[0].padStart(2,'0')+':'+(parts[1]||'00').padStart(2,'0')}
    else{$('fStart').value=''}
    $('fEnd').value='';menuId=null;isHoliday=false;selectedStudents=[];renderStudentChips();
    $('m-schedule').classList.add('active');
}
function openAddHoliday(day,hour){
    $('mTitle').textContent='添加课时';
    $('fCourse').value='';$('fCourse').oninput=null;$('fCourse').onfocus=null;
    $('scheduleStudentWrap').style.display='none';
    $('scheduleTeacherWrap').style.display='none';
    $('scheduleNoteWrap').style.display='';
    $('fScheduleNote').value='';
    $('fStart').value=hour.toString().padStart(2,'0')+':00';
    $('fEnd').value='';menuId=null;isHoliday=true;hDay=day;selectedStudents=[];renderStudentChips();
    $('m-schedule').classList.add('active');
    setTimeout(function(){$('fCourse').focus()},100);
}
function editC(){
    var list=isHoliday?ghs():gs();
    var id=isHoliday?hMenuId:menuId;
    var s=list.find(function(x){return x.id===id});
    if(!s)return;
    cm('m-menu');
    $('mTitle').textContent='编辑课时';
    if(isHoliday){
        $('fCourse').value=s.course||'';$('fCourse').oninput=null;$('fCourse').onfocus=null;
        $('scheduleStudentWrap').style.display='none';
        $('scheduleTeacherWrap').style.display='none';
        $('scheduleNoteWrap').style.display='';
        $('fScheduleNote').value=s.note||'';
    }else{
        $('fCourse').value=s.course||'';$('fCourse').oninput=filterCourseList;$('fCourse').onfocus=filterCourseList;
        $('scheduleStudentWrap').style.display='';
        $('scheduleTeacherWrap').style.display='';
        $('scheduleNoteWrap').style.display='none';
        updateTeacherDropdown(s.course);
        $('fTeacher').value=s.teacher||'';
        selectedStudents=[{name:s.studentName,status:s.status||'normal'}];
        renderStudentChips();
    }
    if(s.time){
        var m=s.time.match(/(\d{1,2})[:.：]?(\d{0,2})\s*[-~到至]\s*(\d{1,2})[:.：]?(\d{0,2})/);
        if(m){$('fStart').value=m[1].padStart(2,'0')+':'+(m[2]||'00').padStart(2,'0');$('fEnd').value=m[3]?m[3].padStart(2,'0')+':'+(m[4]||'00').padStart(2,'0'):'';}
    }
    menuId=s.id;
    $('m-schedule').classList.add('active');
}
function addStudentChip(name,status){
    if(!name)name=$('fName').value;
    if(!name)return;
    name=name.trim();
    if(selectedStudents.some(function(s){return s.name===name}))return;
    selectedStudents.push({name:name,status:status||'normal'});
    renderStudentChips();
    $('fName').value='';
}
function removeStudentChip(name){selectedStudents=selectedStudents.filter(function(s){return s.name!==name});renderStudentChips()}
function renderStudentChips(){
    $('studentChips').innerHTML=selectedStudents.map(function(s){
        var sl={normal:'',sl:'请假',stl:'老师请假',ssp:'停课'};
        var label=sl[s.status]||'';
        return '<div class="student-chip" onclick="cycleStudentStatus(\''+s.name+'\')">'+s.name+(label?' ('+label+')':'')+'<span class="remove" onclick="event.stopPropagation();removeStudentChip(\''+s.name+'\')">×</span></div>';
    }).join('');
}
function cycleStudentStatus(name){
    var s=selectedStudents.find(function(x){return x.name===name});
    if(!s)return;
    var cycle=['normal','sl','stl','ssp'];
    s.status=cycle[(cycle.indexOf(s.status)+1)%cycle.length];
    renderStudentChips();
}
function filterStudents(){
    var courseName=$('fCourse').value.trim();
    var query=$('fName').value.trim().toLowerCase();
    var suggestions=$('studentSuggestions');
    var filtered=gst();
    if(courseName){filtered.sort(function(a,b){var am=a.courses&&a.courses.includes(courseName)?0:1;var bm=b.courses&&b.courses.includes(courseName)?0:1;return am-bm})}
    if(query){filtered=filtered.filter(function(s){var name=s.firstName||s.lastName||s.name||'';return name.toLowerCase().includes(query)})}
    filtered=filtered.filter(function(s){var name=s.firstName||s.lastName||s.name||'';return !selectedStudents.some(function(x){return x.name===name})});
    if(filtered.length===0&&query){suggestions.innerHTML='<div class="student-suggestion-item" onclick="addStudentChip(\''+query+'\')">添加 "'+query+'"</div>';suggestions.style.display='block'}
    else if(filtered.length>0){suggestions.innerHTML=filtered.slice(0,10).map(function(s){var name=s.firstName&&s.lastName?s.firstName+'（'+s.lastName+'）':s.firstName||s.lastName||s.name||'';return '<div class="student-suggestion-item" onclick="addStudentChip(\''+name+'\')"><span>'+name+'</span><span class="courses">'+(s.courses||'')+'</span></div>'}).join('');suggestions.style.display='block'}
    else{suggestions.style.display='none'}
}
function filterCourseList(){
    if(isHoliday){$('courseListSuggestions').style.display='none';return}
    var query=$('fCourse').value.trim().toLowerCase();
    var suggestions=$('courseListSuggestions');
    var cc=JSON.parse(localStorage.getItem('customCourses'))||[];
    var allCourses=[];
    cc.forEach(function(c){if(allCourses.indexOf(c.name)===-1)allCourses.push(c.name)});
    var filtered=allCourses;
    if(query){filtered=filtered.filter(function(c){return c.toLowerCase().includes(query)})}
    if(filtered.length===0&&query){
        suggestions.innerHTML='<div class="student-suggestion-item" onclick="addCustomCourse(\''+query+'\')">+ 添加 "'+query+'"</div>';
        suggestions.style.display='block';
    }else if(filtered.length>0){
        suggestions.innerHTML=filtered.slice(0,10).map(function(c){
            var emoji=COURSES.find(function(x){return x.name===c});
            return '<div class="student-suggestion-item" onclick="selectCourse(\''+esc(c)+'\')">'+courseBadgeHTML(c)+' '+esc(c)+'</div>';
        }).join('');
        suggestions.style.display='block';
    }else{
        suggestions.style.display='none';
    }
}
function selectCourse(name){
    $('fCourse').value=name;
    $('courseListSuggestions').style.display='none';
    updateTeacherDropdown(name);
    filterStudents();
}
function addCustomCourse(name){
    $('fCourse').value=name;
    $('courseListSuggestions').style.display='none';
    updateTeacherDropdown(name);
}
function saveS(){
    var c=$('fCourse').value.trim();
    var st=$('fStart').value;
    var en=$('fEnd').value;
    var tr=isHoliday?'':$('fTeacher').value.trim();
    var note=isHoliday?($('fScheduleNote')?$('fScheduleNote').value.trim():''):'';
    if(!isHoliday&&selectedStudents.length===0){alert('请添加上课学生');return}
    if(!c){alert('请填写课程名称');return}
    if(!st){alert('请填写开始时间');return}
    var day=isHoliday?hDay:curDay;
    var hour=parseFloat(st.replace(':','.'));
    if(!isHoliday&&tr&&!isNaN(hour)){
        var conflict=checkShiftConflict({teacher:tr,day:day,hour:hour});
        if(conflict&&conflict.conflict){
            showShiftConflictDialog({teacher:tr,day:day,hour:hour},function(){
                doSaveS(c,st,en,tr,note,day);
            });
            return;
        }
    }
    doSaveS(c,st,en,tr,note,day);
}
function doSaveS(c,st,en,tr,note,day){
    saveUndo();
    var list=isHoliday?ghs():gs();
    var timeStr=en?st+'-'+en:st;
    if(menuId){
        var idx=list.findIndex(function(x){return x.id===menuId});
        if(idx!==-1){list[idx].studentName=isHoliday?c:selectedStudents.map(function(s){return s.name}).join('、');list[idx].course=c;list[idx].time=timeStr;list[idx].teacher=tr;list[idx].status=isHoliday?'normal':selectedStudents[0].status;if(note)list[idx].note=note;else delete list[idx].note;}
    }else{
        list.push({id:genId(),studentName:isHoliday?c:selectedStudents.map(function(s){return s.name}).join('、'),course:c,time:timeStr,teacher:tr,day:day,status:isHoliday?'normal':selectedStudents[0].status,note:note||undefined});
    }
    if(isHoliday)shs(list);else ss(list);
    cm('m-schedule');
    if(isHoliday)renderHoliday();else{renderHeader();renderGrid();updateStats()}
    toast('已保存');
}
function delC(){cm('m-menu');var s=gs().find(function(x){return x.id===menuId});$('delMsg').textContent='确定删除 '+(s?s.studentName:'')+' 的 '+(s?s.course:'')+' 课程吗？';$('m-delete').classList.add('active')}
function confirmDel(){saveUndo();if(hMenuId){var list=ghs().filter(function(x){return x.id!==hMenuId});shs(list);hMenuId=null;cm('m-delete');renderHoliday()}else{ss(gs().filter(function(x){return x.id!==menuId}));cm('m-delete');renderHeader();renderGrid();updateStats()}toast('已删除')}
function markDone(){if(!menuId)return;saveUndo();var list=gs();var idx=list.findIndex(function(x){return x.id===menuId});if(idx!==-1){if(list[idx].done){list[idx].done=false;list[idx].doneTime=null;toast('已恢复')}else{list[idx].done=true;list[idx].doneTime=new Date().toISOString();list[idx].overdue=false;list[idx].status='normal';list[idx].reason='';toast('已标记为已上课')}ss(list)}cm('m-menu');renderGrid()}
function openReasonModal(){
    var s=gs().find(function(x){return x.id===menuId});
    $('statusList').innerHTML=SLIST.map(function(x){return '<div class="so'+(s&&s.status===x.id?' act':'')+'" data-s="'+x.id+'" onclick="pickReason(\''+x.id+'\')">'+x.n+'</div>'}).join('');
    window._selectedReason=s?s.status:'normal';
    window._menuIdForReason=menuId;
    cm('m-menu');
    $('m-status').classList.add('active');
}
function pickReason(id){
    window._selectedReason=id;
    document.querySelectorAll('.so').forEach(function(x){x.classList.toggle('act',x.dataset.s===id)});
    saveUndo();
    var list=gs();
    var i=list.findIndex(function(x){return x.id===window._menuIdForReason});
    if(i!==-1){list[i].status=id;list[i].reason=id==='normal'?'':'';}
    ss(list);cm('m-status');renderGrid();
    toast('已设为'+{normal:'正常',sl:'学生请假',stl:'老师请假',ssp:'停课'}[id]);
}
function renderHoliday(){
    var sched=ghs();
    var h='';
    HHOURS.forEach(function(hh){
        h+='<tr>';
        h+='<td class="tc">'+hh.toString().padStart(2,'0')+':00</td>';
        for(var d=1;d<=5;d++){
            var items=sched.filter(function(s){return s.time&&s.time.match(/(\d{1,2})/)&&parseInt(s.time.match(/(\d{1,2})/)[1])===hh&&s.day===d});
            h+='<td data-h="'+hh+'" data-d="'+d+'" style="cursor:pointer" onclick="if(!event.target.closest(\'.si\'))openAddHoliday('+d+','+hh+')">';
            items.forEach(function(s){
                var cls=s.done?'sdone':(s.status&&s.status!=='normal'?'s'+s.status:'');
                var noteHtml=' onmouseenter="showHolidayTooltip(event,\''+esc(s.course)+'\',\''+esc(s.time)+'\',\''+esc(s.note||'')+'\')" onmouseleave="hideTooltip()"';
                var m=s.time.match(/(\d{1,2})[:.：]?(\d{0,2})\s*[-~到至]\s*(\d{1,2})[:.：]?(\d{0,2})/);
                var top=0,height=80;
                if(m){
                    var startMin=parseInt(m[1])*60+parseInt(m[2]||'0');
                    var endMin=parseInt(m[3])*60+parseInt(m[4]||'0');
                    var hourStart=hh*60;
                    top=((startMin-hourStart)/60)*80;
                    height=Math.max(((endMin-startMin)/60)*80,30);
                }
                var isHolidayCompact=height<55;
                if(isHolidayCompact){
                    h+='<div class="si '+cls+'" data-id="'+esc(s.id)+'"'+noteHtml+' onclick="event.stopPropagation();hMenuId=\''+esc(s.id)+'\';isHoliday=true;showHolidayMenu(\''+esc(em(s.course)+' '+s.course)+'\')" style="left:2px;width:calc(100% - 4px);top:'+top+'px;height:'+height+'px;overflow:hidden"><div style="display:flex;align-items:center;padding:2px 6px;gap:6px;overflow:hidden"><span style="font-size:11px;font-weight:700;color:inherit;white-space:nowrap">'+esc(s.time)+'</span><span style="font-size:13px;font-weight:700;color:inherit;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">'+esc(s.course||'')+'</span></div></div>';
                }else{
                    h+='<div class="si '+cls+'" data-id="'+esc(s.id)+'"'+noteHtml+' onclick="event.stopPropagation();hMenuId=\''+esc(s.id)+'\';isHoliday=true;showHolidayMenu(\''+esc(em(s.course)+' '+s.course)+'\')" style="left:2px;width:calc(100% - 4px);top:'+top+'px;height:'+height+'px;overflow:hidden"><div style="font-size:11px;font-weight:700;color:inherit;line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">'+esc(s.time)+'</div><div style="font-size:14px;font-weight:700;color:inherit;line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">'+esc(s.course||'')+'</div></div>';
                }
            });
            h+='</td>';
        }
        h+='</tr>';
    });
    $('htbody').innerHTML=h;
    // Event delegation handled by onclick on td elements
    renderHolidayNote();
}
function openHolidayNoteModal(){$('dayNoteInput').value='';menuId='holiday';$('m-daynote').classList.add('active')}
function renderHolidayNote(){
    var notes=JSON.parse(localStorage.getItem('dailyNotes'))||{};
    var key='holiday_'+hDay;
    var noteDiv=document.getElementById('holidayNote');
    if(!noteDiv)return;
    if(notes[key]&&notes[key].length>0){
        var noteList=notes[key];
        if(typeof noteList==='string')noteList=noteList?[{id:'old',content:noteList,time:''}]:[];
        noteDiv.style.display='block';
        document.getElementById('holidayNoteContent').innerHTML=noteList.map(function(n){
            return '<div style="padding:10px 12px;background:white;border-radius:6px;margin-bottom:6px;display:flex;justify-content:space-between;align-items:center;border:1px solid #e2e8f0"><div style="flex:1"><span style="font-size:11px;color:#94a3b8">'+(n.time||'')+'</span><span style="margin-left:8px;font-size:13px;color:#475569">'+n.content+'</span></div><button class="btn btn-d" style="padding:4px 10px;font-size:11px" onclick="deleteHolidayNote(\''+n.id+'\')"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px"><path d="M3 6h18"/><path d="M8 6V4a1 1 0 011-1h6a1 1 0 011 1v2"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/></svg></button></div>';
        }).join('');
    }else{noteDiv.style.display='none'}
}
function deleteHolidayNote(noteId){
    if(!confirm('确定要删除这条备注吗？'))return;
    var notes=JSON.parse(localStorage.getItem('dailyNotes'))||{};
    var key='holiday_'+hDay;
    if(notes[key]){
        if(typeof notes[key]==='string')notes[key]=[];
        else notes[key]=notes[key].filter(function(n){return n.id!==noteId});
        if(notes[key].length===0)delete notes[key];
    }
    localStorage.setItem('dailyNotes',JSON.stringify(notes));renderHolidayNote();toast('备注已删除');
}
function renderStudents(){
    var list=gst();
    var sched=gs();
    var cs={};
    sched.forEach(function(s){
        if(s.studentName)s.studentName.split(/[、,，]/).map(function(n){return n.trim()}).filter(function(n){return n}).forEach(function(n){
            if(!cs[n])cs[n]={c:{},cnt:0};
            cs[n].c[s.course]=true;
            cs[n].cnt++;
        });
    });
    var all=new Map();
    list.forEach(function(s){
        var displayName=s.firstName&&s.lastName?s.firstName+'（'+s.lastName+'）':s.firstName||s.lastName||s.name;
        all.set(displayName,Object.assign({},s,{name:displayName,fromDB:true}));
    });
    Object.keys(cs).forEach(function(n){
        if(!all.has(n)){
            all.set(n,{id:'auto_'+n,name:n,firstName:'',lastName:n,courses:Object.keys(cs[n].c).join('、'),count:cs[n].cnt,phone:'',note:'',avatarColor:'',avatarData:''});
        }
    });
    var filter=$('sCourseFilter');
    var pv='';if(filter){pv=filter.value;filter.innerHTML='<option value="">全部课程</option>';
        var courseSet=new Set();
        sched.forEach(function(s){if(s.course)courseSet.add(s.course)});
        Array.from(courseSet).sort().forEach(function(c){
            var o=document.createElement('option');o.value=c;o.textContent=c;filter.appendChild(o);
        });
    if(pv)filter.value=pv;}
    var arr=Array.from(all.values());
    var q=$('sSearch').value.toLowerCase();
    if(q)arr=arr.filter(function(s){return s.name.toLowerCase().includes(q)});
    var courseFilter=filter?filter.value:'';
    if(courseFilter)arr=arr.filter(function(s){
        if(s.courses)return s.courses.includes(courseFilter);
        return sched.some(function(sc){return sc.course===courseFilter&&sc.studentName&&sc.studentName.split(/[、,，]/).map(function(n){return n.trim()}).includes(s.name)});
    });
    arr.sort(function(a,b){return a.name.localeCompare(b.name)});
    if(!arr.length){$('sGrid').innerHTML='<div class="gh"><p>暂无学生数据</p></div>';return}
    $('sGrid').innerHTML=arr.map(function(s){
        var ini=s.name?s.name.charAt(0):'?';
        var ci=s.name?s.name.charCodeAt(0)%COLORS.length:0;
        var av=s.avatarColor||COLORS[ci];
        var img=s.avatarData?'<img src="'+s.avatarData+'" style="width:100%;height:100%;object-fit:cover;border-radius:50%">':ini;
        var en=esc(s.name);
        return '<div class="gc" onmouseenter="showStudentTooltip(event,\''+esc(s.name)+'\',\''+esc(s.id)+'\',\''+esc(s.phone||'')+'\',\''+esc(s.courses||'')+'\',\''+esc(s.note||'无')+'\',\''+esc(av)+'\',\''+esc(s.avatarData||'')+'\')" onmouseleave="hideTooltip()"><div class="ga" style="'+(s.avatarData?'':'background:linear-gradient(135deg,'+av+','+av+'cc)')+'">'+img+'</div><div class="gn">'+en+'</div>'+(s.courses?'<div class="gt">'+(Array.isArray(s.courses)?s.courses:s.courses.split(/[、,，]/)).map(function(c){return '<span>'+esc(c.trim())+'</span>'}).join('')+'</div>':'')+'<div class="ga2"><button class="ge" onclick="event.stopPropagation();editStu(\''+esc(s.id)+'\')"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px"><path d="M17 3l4 4-10 10H7v-4L17 3z"/></svg> 编辑</button><button class="gd" onclick="event.stopPropagation();delStu(\''+esc(s.id)+'\',\''+esc(s.name)+'\')"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px"><path d="M3 6h18"/><path d="M8 6V4a1 1 0 011-1h6a1 1 0 011 1v2"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/></svg> 删除</button></div></div>';
    }).join('');
}
function showStudentTooltip(e,name,id,phone,courses,note,avatarColor,avatarData){
    var tooltip=$('tooltip');
    var initial=name?name.charAt(0):'?';
    var avatar=avatarData?'<img src="'+avatarData+'" style="width:100%;height:100%;object-fit:cover;border-radius:50%">':initial;
    tooltip.innerHTML='<div style="padding:16px;border-radius:12px"><div style="text-align:center;margin-bottom:12px"><div style="width:80px;height:80px;border-radius:50%;background:linear-gradient(135deg,'+avatarColor+','+avatarColor+'cc);display:flex;align-items:center;justify-content:center;font-size:36px;color:white;font-weight:600;margin:0 auto;box-shadow:0 4px 15px rgba(0,0,0,0.15)">'+avatar+'</div></div><div style="text-align:center;margin-bottom:12px"><div style="font-size:16px;font-weight:600;color:#1e293b;margin-bottom:4px">'+name+'</div><div style="font-size:12px;color:#64748b">📞 '+(phone||'未填写')+'</div></div><div style="border-top:1px solid #f1f5f9;padding-top:10px"><div style="font-size:12px;color:#64748b;margin-bottom:6px"><strong>学习课程：</strong></div><div style="display:flex;flex-wrap:wrap;gap:4px">'+(courses?courses.split('、').filter(function(c){return c}).map(function(c){return '<span style="padding:3px 8px;background:linear-gradient(135deg,rgba(102,126,234,0.1),rgba(118,75,162,0.1));color:var(--theme,#667eea);border-radius:8px;font-size:11px;font-weight:500">'+c+'</span>'}).join(''):'<span style="color:#94a3b8;font-size:11px">暂无课程</span>')+'</div>'+(note&&note!=='无'?'<div style="font-size:11px;color:#64748b;margin-top:8px"><strong>备注：</strong>'+note+'</div>':'')+'</div></div>';
    tooltip.style.borderColor='var(--theme,#667eea)';
    tooltip.style.width='240px';tooltip.style.minWidth='240px';tooltip.style.maxWidth='240px';
    tooltip.style.display='block';
    var rect=e.currentTarget.getBoundingClientRect();
    var vw=window.innerWidth;var vh=window.innerHeight;
    var tw=tooltip.offsetWidth;var th=tooltip.offsetHeight;
    var left=rect.right+10;var top=rect.top;
    if(left+tw>vw-10)left=rect.left-tw-10;
    if(left<10)left=10;
    if(top+th>vh-10)top=vh-th-10;
    if(top<10)top=10;
    tooltip.style.left=left+'px';tooltip.style.top=top+'px';
    tooltip.style.transform='translateX(0)';tooltip.style.opacity='1';
}
function showScheduleTooltip(e,el){
    var tooltip=$('tooltip');
    var course=el.dataset.course||'';
    var student=el.dataset.student||'';
    var time=el.dataset.time||'';
    var teacher=el.dataset.teacher||'';
    var note=el.dataset.note||'';
    var emoji=COURSES.find(function(c){return c.name===course});
    var html='<div style="padding:16px;border-radius:12px"><div style="font-size:16px;font-weight:600;color:var(--theme,#667eea);margin-bottom:8px">'+courseBadgeHTML(course,'sm')+' '+esc(course)+'</div><div style="font-size:13px;color:#475569;margin-bottom:6px"><strong>学生：</strong>'+student+'</div><div style="font-size:13px;color:#475569;margin-bottom:6px"><strong>时间：</strong>'+time+'</div>';
    if(teacher)html+='<div style="font-size:13px;color:#475569;margin-bottom:6px"><strong>老师：</strong>'+teacher+'</div>';
    if(note)html+='<div style="font-size:13px;color:#475569;margin-top:8px;padding-top:8px;border-top:1px solid #e2e8f0"><strong>备注：</strong>'+note+'</div>';
    html+='</div>';
    tooltip.innerHTML=html;
    tooltip.style.borderColor='var(--theme,#667eea)';
    tooltip.style.width='250px';
    tooltip.style.minWidth='250px';
    tooltip.style.maxWidth='250px';
    tooltip.style.display='block';
    tooltip.style.transform='translateX(0)';
    tooltip.style.opacity='1';
    var rect=el.getBoundingClientRect();
    var left=rect.right+10;
    var top=rect.top;
    if(left+tooltip.offsetWidth>window.innerWidth)left=rect.left-tooltip.offsetWidth-10;
    if(top+tooltip.offsetHeight>window.innerHeight)top=window.innerHeight-tooltip.offsetHeight-10;
    tooltip.style.left=left+'px';
    tooltip.style.top=top+'px';
}
function showHolidayTooltip(e,course,time,note){
    var tooltip=$('tooltip');
    var html='<div style="padding:16px;border-radius:12px"><div style="font-size:16px;font-weight:600;color:var(--theme,#667eea);margin-bottom:8px">'+esc(course)+'</div><div style="font-size:13px;color:#475569;margin-bottom:6px"><strong>时间：</strong>'+esc(time)+'</div>';
    if(note)html+='<div style="font-size:13px;color:#475569;margin-top:8px;padding-top:8px;border-top:1px solid #e2e8f0"><strong>备注：</strong>'+esc(note)+'</div>';
    html+='</div>';
    tooltip.innerHTML=html;
    tooltip.style.borderColor='var(--theme,#667eea)';
    tooltip.style.width='250px';
    tooltip.style.minWidth='250px';
    tooltip.style.maxWidth='250px';
    tooltip.style.display='block';
    tooltip.style.transform='translateX(0)';
    tooltip.style.opacity='1';
    var rect=e.currentTarget.getBoundingClientRect();
    var left=rect.right+10;
    var top=rect.top;
    if(left+tooltip.offsetWidth>window.innerWidth)left=rect.left-tooltip.offsetWidth-10;
    if(top+tooltip.offsetHeight>window.innerHeight)top=window.innerHeight-tooltip.offsetHeight-10;
    tooltip.style.left=left+'px';
    tooltip.style.top=top+'px';
}
function hideTooltip(){$('tooltip').style.display='none';$('tooltip').style.transform='translateX(-10px)';$('tooltip').style.opacity='0'}
function openStudent(){editStuId=null;$('mStuTitle').textContent='学生个人信息';$('fStuFirstName').value='';$('fStuLastName').value='';$('fStuPhone').value='';$('fStuCourse').value='';$('fStuNote').value='';$('fAvColor').value='#667eea';courseTeachers={};renderCourseChips();initAvatarColors();showAvPreview('','','#667eea');$('m-student').classList.add('active');$('studentScheduleSection').style.display='none'}

function renderStudentSchedule(studentName){
  if(!studentName){$('studentScheduleSection').style.display='none';return}
  var sched=gs();
  var DAY_NAMES={1:'周一',2:'周二',3:'周三',4:'周四',5:'周五',6:'周六',7:'周日'};
  var stu=gst().find(function(x){return (x.firstName||x.lastName||x.name)===studentName||x.id===studentName});
  if(!stu){$('studentScheduleSection').style.display='none';return}
  var names=[stu.firstName,stu.lastName,stu.name,stu.firstName+'（'+stu.lastName+'）'].filter(function(n){return n});
  var studentSched=sched.filter(function(s){
    if(!s.studentName)return false;
    var parts=s.studentName.split(/[、,，]/).map(function(n){return n.trim()});
    return names.some(function(n){return parts.includes(n)});
  });
  studentSched.sort(function(a,b){if(a.day!==b.day)return a.day-b.day;return(a.time||'').localeCompare(b.time||'')});
  var list=$('studentScheduleList');
  if(!list){$('studentScheduleSection').style.display='none';return}
  $('studentScheduleSection').style.display='block';
  if(studentSched.length===0){list.innerHTML='<div style="text-align:center;color:#94a3b8;font-size:12px;padding:12px">'+esc(studentName)+' 本周暂无排课</div>';return}
  list.innerHTML=studentSched.map(function(s){
    var dayText=DAY_NAMES[s.day]||'';
    var statusHtml='';
    if(s.status==='sl')statusHtml='<span style="padding:2px 6px;border-radius:4px;background:#fef2f2;color:#ef4444;font-size:10px;font-weight:500">请假</span>';
    else if(s.status==='stl')statusHtml='<span style="padding:2px 6px;border-radius:4px;background:#fff7ed;color:#f97316;font-size:10px;font-weight:500">老师请假</span>';
    else if(s.status==='ssp')statusHtml='<span style="padding:2px 6px;border-radius:4px;background:#f9fafb;color:#6b7280;font-size:10px;font-weight:500">停课</span>';
    else if(s.done)statusHtml='<span style="padding:2px 6px;border-radius:4px;background:#f0fdf4;color:#22c55e;font-size:10px;font-weight:500">已上</span>';
    var teacherBadge=s.teacher?'<span style="padding:2px 6px;border-radius:4px;background:rgba(102,126,234,0.1);color:#667eea;font-size:10px;font-weight:500">'+esc(s.teacher)+'</span>':'';
    var badgeColor=s.color||'#19c8b9';
    var badgeChar=s.course?s.course.charAt(0):'?';
    return '<div style="display:flex;align-items:center;gap:8px;padding:8px 10px;background:white;border-radius:8px;border:1px solid #e2e8f0;margin-bottom:4px"><div style="padding:4px 8px;border-radius:6px;background:var(--primary);color:white;font-size:11px;font-weight:600;flex-shrink:0;min-width:36px;text-align:center">'+dayText+'</div><span class="ci-badge" style="background:'+badgeColor+'" title="'+esc(s.course)+'">'+esc(badgeChar)+'</span><div style="flex:1;min-width:0"><div style="font-size:12px;font-weight:600;color:#1e293b;margin-bottom:2px">'+esc(s.course)+'</div><div style="font-size:11px;color:#64748b;display:flex;align-items:center;gap:4px;flex-wrap:wrap">'+esc(s.time||'')+' '+teacherBadge+'</div></div><div style="flex-shrink:0">'+statusHtml+'</div></div>';
  }).join('');
}

function editStu(id){
    var list=gst();
    var s=list.find(function(x){return x.id===id});
    if(!s&&id.startsWith('auto_')){
        var n=id.replace('auto_','');
        s=list.find(function(x){return x.name===n});
        if(!s){s={id:genId(),name:n,firstName:n,lastName:'',phone:'',courses:'',note:'',avatarColor:'#667eea',avatarData:''};list.push(s);sst(list)}
    }
    if(!s)return;
    editStuId=s.id;
    $('mStuTitle').textContent='学生个人信息';
    $('fStuFirstName').value=s.firstName||'';
    $('fStuLastName').value=s.lastName||'';
    $('fStuPhone').value=s.phone||'';
    $('fStuCourse').value='';
    $('fStuNote').value=s.note||'';
    $('fAvColor').value=s.avatarColor||'#667eea';
    selectedCourseChips=s.courses?(Array.isArray(s.courses)?s.courses:s.courses.split(/[、,，]/)).map(function(c){return c.trim()}).filter(function(c){return c}):[];
    courseTeachers=s.courseTeachers?JSON.parse(s.courseTeachers):{};
    renderCourseChips();
    initAvatarColors();
    showAvPreview(s.firstName||s.lastName||s.name||'',s.avatarData||'',s.avatarColor||'#667eea');
    $('m-student').classList.add('active');renderStudentSchedule(s.firstName||s.lastName||s.name||'');
}
function saveStu(){
    var firstName=$('fStuFirstName').value.trim();
    var lastName=$('fStuLastName').value.trim();
    if(!firstName&&!lastName){alert('请至少填写学生大名或小名');return}
    var name=firstName||lastName;
    var data={name:name,firstName:firstName,lastName:lastName,phone:$('fStuPhone').value.trim(),courses:selectedCourseChips.join('、'),courseTeachers:JSON.stringify(courseTeachers),note:$('fStuNote').value.trim(),avatarColor:$('fAvColor').value,avatarData:document.querySelector('#avPrev img')?document.querySelector('#avPrev img').src:''};
    var list=gst();
    if(editStuId){
        var i=list.findIndex(function(x){return x.id===editStuId});
        if(i!==-1){Object.assign(list[i],data)}else{data.id=editStuId;list.push(data)}
    }else{data.id=genId();list.push(data)}
    sst(list);
    editStuId=null;
    cm('m-student');renderStudents();toast('保存成功');
}
function delStu(id,name){
    if(!confirm('确定删除"'+name+'"吗？将同时删除该学生的所有课程。'))return;
    sst(gst().filter(function(x){return x.id!==id&&x.name!==name}));
    var sched=gs().map(function(s){
        if(s.studentName===name)return null;
        if(s.studentName){var ns=s.studentName.split(/[、,，]/).map(function(x){return x.trim()});if(ns.indexOf(name)!==-1){if(ns.length===1)return null;s.studentName=ns.filter(function(x){return x!==name}).join('、')}}
        return s;
    }).filter(function(s){return s!==null});
    ss(sched);renderStudents();toast('已删除');
}
function addCourseChip(name){
    if(!name)return;name=name.trim();
    if(selectedCourseChips.indexOf(name)!==-1)return;
    selectedCourseChips.push(name);
    if(!courseTeachers[name])courseTeachers[name]='';
    renderCourseChips();
    $('fStuCourse').value='';
}
function removeCourseChip(name){
    selectedCourseChips=selectedCourseChips.filter(function(c){return c!==name});
    delete courseTeachers[name];
    renderCourseChips();
}
function renderCourseChips(){
    var cc=$('courseChips');
    if(selectedCourseChips.length===0){
        cc.innerHTML='<span style="color:#94a3b8;font-size:13px">暂无课程，请在下方添加</span>';
        return;
    }
    var allTeachers=getTeachers();
    cc.innerHTML=selectedCourseChips.map(function(c){
        var teachers=allTeachers.filter(function(t){return parseTeacherCourses(t).indexOf(c)!==-1});
        var curVal=courseTeachers[c]||'';
        var opts='<option value="">请选择老师</option>'+teachers.map(function(t){return '<option value="'+esc(t.name)+'"'+(curVal===t.name?' selected':'')+'>'+esc(t.name)+'</option>'}).join('');
        return '<div style="display:flex;align-items:center;gap:8px;padding:8px 12px;background:white;border:1px solid #e2e8f0;border-radius:8px;margin-bottom:6px"><div class="student-chip" style="cursor:default;margin:0;flex-shrink:0">'+esc(c)+'<span class="remove" onclick="removeCourseChip(\''+esc(c)+'\')">×</span></div><select style="flex:1;padding:6px 10px;border:1px solid #e2e8f0;border-radius:6px;font-size:12px;background:#f8fafc;cursor:pointer;min-width:0" onchange="courseTeachers[\''+esc(c)+'\']=this.value">'+opts+'</select></div>';
    }).join('');
}
function parseTeacherCourses(t){
    if(!t||!t.courses)return[];
    if(Array.isArray(t.courses))return t.courses;
    return (Array.isArray(t.courses)?t.courses:t.courses.split(/[、,，]/)).map(function(c){return c.trim()}).filter(function(c){return c});
}

function renderStats(){
    var sched=gs();var stuSet=new Set();var teaSet=new Set();var cc={};var dc={1:0,2:0,3:0,4:0,5:0,6:0,7:0};
    sched.forEach(function(s){if(s.studentName)s.studentName.split(/[、,，]/).map(function(n){return n.trim()}).filter(function(n){return n}).forEach(function(n){stuSet.add(n)});if(s.teacher)teaSet.add(s.teacher);cc[s.course]=(cc[s.course]||0)+1;dc[s.day]=(dc[s.day]||0)+1});
    var mc=Math.max.apply(null,Object.values(cc).concat([1]));var md=Math.max.apply(null,Object.values(dc).concat([1]));
    var sc=Object.entries(cc).sort(function(a,b){return b[1]-a[1]});
    var dn=['','周一','周二','周三','周四','周五','周六','周日'];
    var statsHtml='<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:20px">';
    statsHtml+='<div class="ss-section" style="text-align:center"><div style="font-size:28px;margin-bottom:4px">📚</div><div style="font-size:24px;font-weight:700;color:var(--theme,#667eea)">'+sched.length+'</div><div style="font-size:12px;color:#94a3b8">总课时</div></div>';
    statsHtml+='<div class="ss-section" style="text-align:center"><div style="font-size:28px;margin-bottom:4px">👥</div><div style="font-size:24px;font-weight:700;color:var(--theme,#667eea)">'+stuSet.size+'</div><div style="font-size:12px;color:#94a3b8">学生</div></div>';
    statsHtml+='<div class="ss-section" style="text-align:center"><div style="font-size:28px;margin-bottom:4px">👨‍🏫</div><div style="font-size:24px;font-weight:700;color:var(--theme,#667eea)">'+teaSet.size+'</div><div style="font-size:12px;color:#94a3b8">老师</div></div>';
    statsHtml+='<div class="ss-section" style="text-align:center"><div style="font-size:28px;margin-bottom:4px">📖</div><div style="font-size:24px;font-weight:700;color:var(--theme,#667eea)">'+Object.keys(cc).length+'</div><div style="font-size:12px;color:#94a3b8">课程种类</div></div>';
    statsHtml+='</div>';
    statsHtml+='<div class="ac-collapse open"><button class="ac-collapse-header" onclick="this.parentElement.classList.toggle(\'open\')"><span class="ac-collapse-icon">+</span><span class="ac-collapse-title"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-3px;margin-right:6px"><path d="M4 6h16v14H4z"/><path d="M8 2v4"/><path d="M12 2v4"/><path d="M16 2v4"/></svg>各课程分布</span><span class="ac-collapse-leaf"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10 10-4.5 10-10S17.5 2 12 2z"/><path d="M12 6v6l4 2"/><path d="M8 12h8"/></svg></span></button><div class="ac-collapse-body"><div class="ac-collapse-content">';
    sc.forEach(function(pair){
        statsHtml+='<div style="display:flex;align-items:center;margin-bottom:6px"><span style="width:60px;font-size:12px">'+esc(pair[0])+'</span><div style="flex:1;height:20px;background:#e2e8f0;border-radius:10px;overflow:hidden;margin:0 10px"><div style="height:100%;width:'+(pair[1]/mc*100)+'%;background:linear-gradient(90deg,var(--theme,#667eea),var(--theme-dark,#764ba2));border-radius:10px"></div></div><span style="font-size:12px;font-weight:600;width:160px;text-align:right">'+pair[1]+'节</span></div>';
    });
    statsHtml+='</div></div></div>';
    statsHtml+='<div class="ac-collapse open"><button class="ac-collapse-header" onclick="this.parentElement.classList.toggle(\'open\')"><span class="ac-collapse-icon">+</span><span class="ac-collapse-title"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-3px;margin-right:6px"><rect x="3" y="4" width="18" height="18" rx="3"/><path d="M3 10h18"/></svg>每周分布</span><span class="ac-collapse-leaf"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10 10-4.5 10-10S17.5 2 12 2z"/><path d="M12 6v6l4 2"/><path d="M8 12h8"/></svg></span></button><div class="ac-collapse-body"><div class="ac-collapse-content">';
    [1,2,3,4,5,6,7].forEach(function(d){
        statsHtml+='<div style="display:flex;align-items:center;margin-bottom:6px"><span style="width:40px;font-size:12px">'+dn[d]+'</span><div style="flex:1;height:20px;background:#e2e8f0;border-radius:10px;overflow:hidden;margin:0 10px"><div style="height:100%;width:'+(dc[d]/md*100)+'%;background:linear-gradient(90deg,var(--theme,#667eea),var(--theme-dark,#764ba2));border-radius:10px"></div></div><span style="font-size:12px;font-weight:600;width:160px;text-align:right">'+dc[d]+'节</span></div>';
    });
statsHtml+='</div></div></div>';
    $('statsContent').innerHTML=statsHtml;
}
var THEME_COLORS=[['#c9a87c','#b0895a'],['#f8a6b2','#e0798a'],['#19c8b9','#11a89b'],['#889df0','#6b7fd6'],['#82d5bb','#49ba9e'],['#8ac68a','#60a860'],['#b77dee','#9555d6'],['#e59266','#d07040']];
function initSettings(){var saved=localStorage.getItem('theme')||'0';initBgColor();$('colorOpts').innerHTML=THEME_COLORS.map(function(pair,i){return '<div class="ci'+(i==saved?' sel':'')+'" style="background:linear-gradient(135deg,'+pair[0]+','+pair[1]+')" onclick="setTheme('+i+')"></div>'}).join('');applyTheme(parseInt(saved))}

var BG_COLORS=['#f8f8f0','#f5efe0','#e8f0f0','#faf3e8','#eef5f0','#f4f0e8','#faf5ef','#f0f4f8'];
function renderBgColorOpts(cur){
  var el=$('bgColorOpts');if(!el)return;
  el.innerHTML=BG_COLORS.map(function(c){return '<div class="ci'+(c===cur?' sel':'')+'" style="background:'+c+';border:2px solid '+(c===cur?'var(--primary)':'#d4c9b4')+'" onclick="setBgColor(\''+c+'\')" title="'+c+'"></div>'}).join('');
}
function applyBgColor(c){
  document.documentElement.style.setProperty('--bg',c);
  var r=parseInt(c.substring(1,3),16);
  var g=parseInt(c.substring(3,5),16);
  var b=parseInt(c.substring(5,7),16);
  var dr=Math.max(0,r-8),dg=Math.max(0,g-8),db=Math.max(0,b-8);
  document.documentElement.style.setProperty('--bg-content','rgb('+dr+','+dg+','+db+')');
}
function setBgColor(c){localStorage.setItem('bgColor',c);applyBgColor(c);renderBgColorOpts(c);var p=$('bgColorPicker');if(p)p.value=c}
function resetBgColor(){setBgColor('#f8f8f0');toast('背景颜色已恢复默认')}
function initBgColor(){
  var saved=localStorage.getItem('bgColor')||'#f8f8f0';
  applyBgColor(saved);
  renderBgColorOpts(saved);
  var p=$('bgColorPicker');if(p)p.value=saved;
}
function setTheme(i){localStorage.setItem('theme',i);document.querySelectorAll('.ci').forEach(function(c,idx){c.classList.toggle('sel',idx===i)});applyTheme(i);toast('主题已更新')}
function applyTheme(i){var pair=THEME_COLORS[i]||THEME_COLORS[0];document.documentElement.style.setProperty('--primary',pair[0]);document.documentElement.style.setProperty('--primary-active',pair[1]);document.documentElement.style.setProperty('--primary-hover',pair[0]+'cc')}
function setRH(v){$('rhV').textContent=v+'px';document.querySelectorAll('table.sch tbody td:not(.tc)').forEach(function(td){td.style.height=v+'px'})}
function saveUndo(){var data={schedules:gs(),students:gst(),holidaySchedules:ghs()};undoStack.push(JSON.stringify(data));if(undoStack.length>20)undoStack.shift()}
function undo(){if(undoStack.length===0){toast('没有可撤销的操作');return}var data=JSON.parse(undoStack.pop());localStorage.setItem('schedules',JSON.stringify(data.schedules));localStorage.setItem('students',JSON.stringify(data.students));localStorage.setItem('holidaySchedules',JSON.stringify(data.holidaySchedules));renderGrid();renderHeader();updateStats();toast('已撤销')}
document.addEventListener('keydown',function(e){if((e.ctrlKey||e.metaKey)&&e.key==='z'){e.preventDefault();undo()}});

// 重置功能
function openResetMenu(){$('m-reset').classList.add('active')}
function resetToday(){if(!confirm('确定要重置当日所有课程状态吗？'))return;var list=gs();list.forEach(function(s){if(s.day===curDay){s.done=false;s.doneTime=null;s.overdue=false;s.status='normal';s.reason=''}});ss(list);cm('m-reset');renderGrid();updateStats();toast('已重置当日课程状态')}
function resetWeek(){if(!confirm('确定要重置本周所有课程状态吗？'))return;var list=gs();list.forEach(function(s){s.done=false;s.doneTime=null;s.overdue=false;s.status='normal';s.reason=''});ss(list);cm('m-reset');renderGrid();updateStats();toast('已重置本周课程状态')}

// 备注功能
function openNoteModalForDay(){menuId=null;$('dayNoteInput').value='';$('m-daynote').classList.add('active')}
function openNoteModal(){
    if(isHoliday){
        var s=ghs().find(function(x){return x.id===hMenuId});
        $('dayNoteInput').value=s?s.note||'':'';
    }else{
        var s=gs().find(function(x){return x.id===menuId});
        $('dayNoteInput').value=s?s.note||'':'';
    }
    $('m-daynote').classList.add('active');
}
function saveDayNote(){
    var note=$('dayNoteInput').value.trim();
    if(!note){toast('请输入备注内容');return}
    
    // 假期托管班每日备注
    if(menuId==='holiday'){
        var notes=JSON.parse(localStorage.getItem('dailyNotes'))||{};
        var key='holiday_'+hDay;
        if(!notes[key])notes[key]=[];
        notes[key].push({id:genId(),content:note,time:new Date().toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'})});
        localStorage.setItem('dailyNotes',JSON.stringify(notes));
        cm('m-daynote');renderHolidayNote();toast('备注已添加');return;
    }

    // 假期托管班课程备注
    if(isHoliday&&hMenuId){
        var list=ghs();
        var idx=list.findIndex(function(x){return x.id===hMenuId});
        if(idx!==-1){list[idx].note=note;shs(list);cm('m-daynote');renderHoliday();toast('备注已保存');return}
    }

    // 普通课程备注
    if(menuId){
        var list=gs();
        var idx=list.findIndex(function(x){return x.id===menuId});
        if(idx!==-1){
            list[idx].note=note;
            ss(list);
            cm('m-daynote');
            renderGrid();
            toast('备注已保存');
            return;
        }
    }
    
    // 否则保存到每日备注
    var notes=JSON.parse(localStorage.getItem('dailyNotes'))||{};
    var todayStr=new Date().toISOString().split('T')[0];
    if(!notes[todayStr])notes[todayStr]=[];
    notes[todayStr].push({id:genId(),content:note,time:new Date().toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'})});
    localStorage.setItem('dailyNotes',JSON.stringify(notes));
    cm('m-daynote');renderDailyNote();toast('备注已添加');
}
function deleteDayNote(noteId){
    if(!confirm('确定要删除这条备注吗？'))return;
    var notes=JSON.parse(localStorage.getItem('dailyNotes'))||{};
    var todayStr=new Date().toISOString().split('T')[0];
    if(notes[todayStr]){
        if(typeof notes[todayStr]==='string')notes[todayStr]=[];
        else notes[todayStr]=notes[todayStr].filter(function(n){return n.id!==noteId});
        if(notes[todayStr].length===0)delete notes[todayStr];
    }
    localStorage.setItem('dailyNotes',JSON.stringify(notes));renderDailyNote();toast('备注已删除');
}
function renderDailyNote(){
    var notes=JSON.parse(localStorage.getItem('dailyNotes'))||{};
    var todayStr=new Date().toISOString().split('T')[0];
    var noteDiv=document.getElementById('dailyNote');
    if(!noteDiv)return;
    if(notes[todayStr]){
        var noteList=notes[todayStr];
        if(typeof noteList==='string')noteList=noteList?[{id:'old',content:noteList,time:''}]:[];
        if(noteList.length>0){
            noteDiv.style.display='block';
            document.getElementById('dailyNoteContent').innerHTML=noteList.map(function(n){
                return '<div style="padding:10px 12px;background:white;border-radius:6px;margin-bottom:6px;display:flex;justify-content:space-between;align-items:center;border:1px solid #e2e8f0"><div style="flex:1"><span style="font-size:11px;color:#94a3b8">'+(n.time||'')+'</span><span style="margin-left:8px;font-size:13px;color:#475569">'+n.content+'</span></div><button class="btn btn-d" style="padding:4px 10px;font-size:11px" onclick="deleteDayNote(\''+n.id+'\')"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px"><path d="M3 6h18"/><path d="M8 6V4a1 1 0 011-1h6a1 1 0 011 1v2"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/></svg></button></div>';
            }).join('');
        }else{noteDiv.style.display='none'}
    }else{noteDiv.style.display='none'}
}

// 课程管理
var editingCourseId=null;
var EMOJIS=['♪','♫','♩','♬','✦','◆','●','▲','■','★','✿','♠'];
var COURSE_COLORS=['#ef4444','#f97316','#eab308','#22c55e','#14b8a6','#3b82f6','#8b5cf6','#ec4899'];
function renderCourses(){
    var cc=JSON.parse(localStorage.getItem('customCourses'))||[];
    var all=COURSES.map(function(c){return{name:c.name,emoji:c.emoji,color:c.color||'#667eea',isDefault:true}}).concat(cc);
    var grid=$('courseGrid');
    if(!grid)return;
    grid.innerHTML=all.map(function(c){
        var cnt=gs().filter(function(s){return s.course===c.name}).length;
        var students=[];
        gs().forEach(function(s){if(s.course===c.name&&s.studentName){s.studentName.split(/[、,，]/).map(function(n){return n.trim()}).filter(function(n){return n}).forEach(function(n){if(students.indexOf(n)===-1)students.push(n)})}});
        return '<div class="gc" style="border-left:4px solid '+(c.color||'#19c8b9')+'" onclick="openCourseDetail(\''+esc(c.name)+'\')">'+courseBadgeHTML(c,'lg')+'<div class="gn">'+esc(c.name)+'</div><div class="gm">'+cnt+'节课 · '+students.length+'名学生</div></div>';
    }).join('');
}
function openCourseDetail(courseName){
    var cc=JSON.parse(localStorage.getItem('customCourses'))||[];
    var all=COURSES.concat(cc.map(function(c){return{name:c.name,emoji:c.emoji}}));
    var course=all.find(function(c){return c.name===courseName});
    $('courseDetailEmoji').innerHTML=course?courseBadgeHTML(course,'lg'):'<span class="ci-badge ci-badge-lg" style="background:#c4b89e">?</span>';
    $('courseDetailName').textContent=courseName;
    var prices=JSON.parse(localStorage.getItem('coursePrices'))||{};
    var p=prices[courseName]||{};
    var inputs=document.querySelectorAll('#coursePriceWrap .price-input');
    inputs.forEach(function(inp){
        var type=inp.dataset.type;
        var field=inp.dataset.field;
        inp.value=(p[type]&&p[type][field])||'';
        inp.dataset.course=courseName;
    });
    currentCourseDetailName=courseName;
    selectedTeacherFilter=null;
    var delBtn=$('courseDetailDeleteBtn');
    if(delBtn)delBtn.style.display='inline-flex';
    renderCourseTeachers();
    renderCourseDetailStudents();
    renderCourseSchedule();
    $('m-course-detail').classList.add('active');
}
function saveCoursePrice(){
    var inputs=document.querySelectorAll('#coursePriceWrap .price-input');
    if(!inputs.length)return;
    var courseName=inputs[0].dataset.course;
    if(!courseName)return;
    var prices=JSON.parse(localStorage.getItem('coursePrices'))||{};
    var p={};
    inputs.forEach(function(inp){
        var type=inp.dataset.type;
        var field=inp.dataset.field;
        if(!p[type])p[type]={};
        p[type][field]=inp.value;
    });
    if(p.one&&p.one.price||p.group&&p.group.price)prices[courseName]=p;
    else delete prices[courseName];
    localStorage.setItem('coursePrices',JSON.stringify(prices));
}
function getTeachers(){return JSON.parse(localStorage.getItem('teachers'))||[]}
function saveTeachers(t){localStorage.setItem('teachers',JSON.stringify(t))}
function toggleTeacherFilter(id){selectedTeacherFilter=selectedTeacherFilter===id?null:id;renderCourseTeachers();renderCourseDetailStudents();}
function renderCourseTeachers(){
    var teachers=getTeachers().filter(function(t){
        if(!currentCourseDetailName)return true;
        return t.courses&&t.courses.includes(currentCourseDetailName);
    });
    var list=$('courseTeacherList');
    if(!list)return;
    if(teachers.length===0){
        list.innerHTML='<div style="font-size:12px;color:#94a3b8;width:100%;text-align:center;padding:8px">暂无老师，请在教师管理页面添加</div>';
        return;
    }
    list.innerHTML='<div style="display:flex;flex-direction:column;gap:6px;width:100%">'+teachers.map(function(t){
        var typeBg=t.type==='full'?'linear-gradient(135deg,#667eea,#764ba2)':'linear-gradient(135deg,#f59e0b,#d97706)';
        var typeText=t.type==='full'?'全':'兼';
        var isActive=selectedTeacherFilter===t.id;
        var border=isActive?'2px solid #667eea':'2px solid #e2e8f0';
        var bg=isActive?'rgba(102,126,234,0.08)':'white';
        return '<div style="display:flex;align-items:center;gap:8px;padding:10px 14px;background:'+bg+';border:'+border+';border-radius:8px;cursor:pointer;transition:all .2s;width:100%;box-sizing:border-box" onclick="toggleTeacherFilter(\''+t.id+'\')"><div style="width:28px;height:28px;border-radius:6px;background:'+typeBg+';color:white;font-size:11px;font-weight:600;display:flex;align-items:center;justify-content:center;flex-shrink:0">'+typeText+'</div><span style="font-size:13px;font-weight:500;color:#1e293b">'+esc(t.name)+'</span></div>';
    }).join('')+'</div>';
}
function renderCourseDetailStudents(){
    if(!currentCourseDetailName)return;
    var students=[];
    gs().forEach(function(s){if(s.course===currentCourseDetailName&&s.studentName){s.studentName.split(/[、,，]/).map(function(n){return n.trim()}).filter(function(n){return n}).forEach(function(n){if(students.indexOf(n)===-1)students.push(n)})}});
    var stuList=gst();
    stuList.forEach(function(s){if(s.courses&&s.courses.includes(currentCourseDetailName)){var name=s.firstName||s.lastName||s.name;if(students.indexOf(name)===-1)students.push(name)}});
    if(selectedTeacherFilter){
        var teachers=getTeachers();
        var t=teachers.find(function(x){return x.id===selectedTeacherFilter});
        if(t){
            var stuListAll=gst();
            var teacherStudents=new Set();
            var sched=gs();
            sched.forEach(function(s){
                if(s.course===currentCourseDetailName&&s.teacher===t.name&&s.studentName){
                    s.studentName.split(/[、,，]/).map(function(n){return n.trim()}).filter(function(n){return n}).forEach(function(n){teacherStudents.add(n)});
                }
            });
            stuListAll.forEach(function(s){
                if(s.courseTeachers){try{var ct=JSON.parse(s.courseTeachers);if(ct[currentCourseDetailName]===t.name){var name=s.firstName||s.lastName||s.name;teacherStudents.add(name)}}catch(e){}}
            });
            students=students.filter(function(n){return teacherStudents.has(n)});
        }
    }
    var stuList=gst();
    $('courseDetailStudents').innerHTML=students.length>0?students.map(function(s){
        var stu=stuList.find(function(x){return x.name===s||x.firstName===s||x.lastName===s});
        var colors=['#667eea','#ec4899','#10b981','#f59e0b','#8b5cf6','#ef4444','#06b6d4'];
        var bgColor=stu&&stu.avatarColor?stu.avatarColor:colors[Math.abs(s.charCodeAt(0))%colors.length];
        var avatar=stu&&stu.avatarData?'<img src="'+stu.avatarData+'" style="width:100%;height:100%;object-fit:cover;border-radius:50%">':esc(s.charAt(0));
        var sid=stu?esc(stu.id):'';
        var phone=stu?esc(stu.phone||''):'';
        var courses=stu?esc(stu.courses||''):'';
        var note=stu?esc(stu.note||'无'):'';
        var avData=stu&&stu.avatarData?esc(stu.avatarData):'';
        var stuTeacher='';
        if(stu&&stu.courseTeachers){try{var ct=JSON.parse(stu.courseTeachers);if(ct[currentCourseDetailName])stuTeacher=ct[currentCourseDetailName]}catch(e){}}
        var teacherHtml=stuTeacher?'<div style="font-size:10px;color:#94a3b8;margin-top:2px">'+esc(stuTeacher)+'</div>':'';
        return '<div style="background:#f8fafc;border-radius:10px;padding:12px;text-align:center;cursor:pointer;border:1px solid #f1f5f9" onmouseenter="showStudentTooltip(event,\''+esc(s)+'\',\''+sid+'\',\''+phone+'\',\''+courses+'\',\''+note+'\',\''+esc(bgColor)+'\',\''+avData+'\')" onmouseleave="hideTooltip()"><div style="width:40px;height:40px;border-radius:50%;background:linear-gradient(135deg,'+bgColor+','+bgColor+'cc);display:flex;align-items:center;justify-content:center;margin:0 auto 8px;color:white;font-weight:600;font-size:16px">'+avatar+'</div><div style="font-size:12px;font-weight:500">'+esc(s)+'</div>'+teacherHtml+'</div>';
    }).join(''):'<div style="text-align:center;color:#94a3b8;padding:20px;grid-column:1/-1">暂无学生</div>';
    $('courseDetailCount').textContent=students.length+'人';
    renderCourseSchedule();
}
function renderCourseSchedule(){
    if(!currentCourseDetailName)return;
    var sched=gs();
    var DAY_NAMES={1:'周一',2:'周二',3:'周三',4:'周四',5:'周五',6:'周六',7:'周日'};
    var courseSched=sched.filter(function(s){return s.course===currentCourseDetailName});
    courseSched.sort(function(a,b){if(a.day!==b.day)return a.day-b.day;return(a.time||'').localeCompare(b.time||'')});
    var list=$('courseScheduleList');
    if(!list)return;
    if(courseSched.length===0){list.innerHTML='<div style="text-align:center;color:#94a3b8;font-size:12px;padding:12px">暂无排课</div>';return}
    list.innerHTML=courseSched.map(function(s){
        var dayText=DAY_NAMES[s.day]||'';
        var statusHtml='';
        if(s.status==='sl')statusHtml='<span style="padding:2px 6px;border-radius:4px;background:#fef2f2;color:#ef4444;font-size:10px;font-weight:500">请假</span>';
        else if(s.status==='stl')statusHtml='<span style="padding:2px 6px;border-radius:4px;background:#fff7ed;color:#f97316;font-size:10px;font-weight:500">老师请假</span>';
        else if(s.status==='ssp')statusHtml='<span style="padding:2px 6px;border-radius:4px;background:#f9fafb;color:#6b7280;font-size:10px;font-weight:500">停课</span>';
        else if(s.done)statusHtml='<span style="padding:2px 6px;border-radius:4px;background:#f0fdf4;color:#22c55e;font-size:10px;font-weight:500">已上</span>';
        var teacherBadge=s.teacher?'<span style="padding:2px 6px;border-radius:4px;background:rgba(102,126,234,0.1);color:#667eea;font-size:10px;font-weight:500">'+esc(s.teacher)+'</span>':'';
        return '<div style="display:flex;align-items:center;gap:8px;padding:8px 10px;background:white;border-radius:8px;border:1px solid #e2e8f0;margin-bottom:4px"><div style="padding:4px 8px;border-radius:6px;background:var(--theme,#667eea);color:white;font-size:11px;font-weight:600;flex-shrink:0;min-width:36px;text-align:center">'+dayText+'</div><div style="flex:1;min-width:0"><div style="font-size:12px;font-weight:600;color:#1e293b;margin-bottom:2px">'+esc(s.studentName||'')+'</div><div style="font-size:11px;color:#64748b;display:flex;align-items:center;gap:4px;flex-wrap:wrap">'+esc(s.time||'')+' '+teacherBadge+'</div></div><div style="flex-shrink:0">'+statusHtml+'</div></div>';
    }).join('');
}

function openCourseModal(name){
    editingCourseId=name||null;
    if(name){$('mCourseTitle').textContent='编辑课程';$('fCourseName').value=name;$('fCourseName').disabled=true}
    else{$('mCourseTitle').textContent='添加课程';$('fCourseName').value='';$('fCourseName').disabled=false}
    $('emojiSelect').innerHTML=EMOJIS.map(function(e){return '<div class="ci" style="font-size:18px;cursor:pointer;padding:8px;text-align:center;width:38px;height:38px;display:flex;align-items:center;justify-content:center;border-radius:8px;background:#f8f8f0;color:#725d42" onclick="selectEmoji(\''+e+'\')">'+e+'</div>'}).join('');
    $('courseColorSelect').innerHTML=COURSE_COLORS.map(function(c){return '<div class="ci" style="background:'+c+'" onclick="selectCourseColor(\''+c+'\')"></div>'}).join('');
    $('m-course').classList.add('active');
}
function selectEmoji(e,ev){document.querySelectorAll('#emojiSelect .ci').forEach(function(el){el.classList.remove('selected')});if(ev&&ev.target)ev.target.classList.add('selected');window._selectedEmoji=e}
function selectCourseColor(c,ev){document.querySelectorAll('#courseColorSelect .ci').forEach(function(el){el.classList.remove('selected')});if(ev&&ev.target)ev.target.classList.add('selected');window._selectedColor=c}
function saveCourse(){
    var name=$('fCourseName').value.trim();
    if(!name){alert('请输入课程名称');return}
    var emoji=window._selectedEmoji||'♪';
    var color=window._selectedColor||'#667eea';
    var cc=JSON.parse(localStorage.getItem('customCourses'))||[];
    if(editingCourseId){var idx=cc.findIndex(function(c){return c.name===editingCourseId});if(idx!==-1){cc[idx].emoji=emoji;cc[idx].color=color}}
    else{var exists=COURSES.some(function(c){return c.name===name})||cc.some(function(c){return c.name===name});if(exists){alert('课程已存在');return}cc.push({name:name,emoji:emoji,color:color})}
    localStorage.setItem('customCourses',JSON.stringify(cc));cm('m-course');renderCourses();renderHeader();renderGrid();toast('课程已保存');
}
function deleteCourse(name){if(!confirm('确定删除课程"'+name+'"吗？'))return;var cc=JSON.parse(localStorage.getItem('customCourses'))||[];cc=cc.filter(function(c){return c.name!==name});localStorage.setItem('customCourses',JSON.stringify(cc));renderCourses();toast('课程已删除')}
function deleteCourseFromDetail(){
    if(!currentCourseDetailName)return;
    if(!confirm('确定删除课程"'+currentCourseDetailName+'"吗？'))return;
    var cc=JSON.parse(localStorage.getItem('customCourses'))||[];
    cc=cc.filter(function(c){return c.name!==currentCourseDetailName});
    localStorage.setItem('customCourses',JSON.stringify(cc));
    cm('m-course-detail');
    renderCourses();
    toast('课程已删除');
}

var scheduleData=[{"studentName":"小溪","course":"钢琴","day":2,"time":"14:50-15:30","teacher":"肖老师"},{"studentName":"曹维桢","course":"钢琴","day":2,"time":"15:30-16:10","teacher":"肖老师"},{"studentName":"张芮闻","course":"钢琴","day":2,"time":"16:20-17:00","teacher":"肖老师"},{"studentName":"米乐","course":"钢琴","day":2,"time":"17:40-18:20","teacher":"肖老师"},{"studentName":"妮妮、千千、慧慧、张敬冉","course":"舞蹈","day":2,"time":"16:45-18:15","teacher":"孙老师"},{"studentName":"小组课","course":"书法","day":2,"time":"16:00-17:30","teacher":"姜老师"},{"studentName":"郭储豪","course":"街舞","day":2,"time":"17:30-18:30","teacher":"千千老师"},{"studentName":"郭子茜","course":"古筝","day":2,"time":"18:10-18:50","teacher":"赵老师"},{"studentName":"糖糖、曹维桢、张恩妍、曲芷萱、张瞬壹","course":"英语","day":2,"time":"17:30-19:00","teacher":"李怡萱"},{"studentName":"李怡萱、李承泽、张若曦、刘炘豪","course":"声乐","day":2,"time":"16:30-17:20"},{"studentName":"罗守汉","course":"声乐","day":2,"time":"17:20-18:10","teacher":"祝老师"},{"studentName":"航航","course":"钢琴","day":1,"time":"16:20-17:00","teacher":"肖老师"},{"studentName":"米奇","course":"声乐","day":1,"time":"17:15-18:05"},{"studentName":"小组课","course":"书法","day":1,"time":"18:00-19:30"},{"studentName":"于周蕊","course":"钢琴","day":3,"time":"17:05-17:45","teacher":"肖老师"},{"studentName":"薛嘉怡、吕欣哲","course":"声乐","day":3,"time":"17:50-18:40"},{"studentName":"小组课","course":"书法","day":3,"time":"16:30-18:00"},{"studentName":"航航","course":"钢琴","day":4,"time":"16:20-17:00","teacher":"肖老师"},{"studentName":"孙梓淇","course":"古筝","day":4,"time":"18:00-18:40"},{"studentName":"米乐、张子涵、依依、曹悦、魏子羡","course":"书法","day":4,"time":"18:00-19:30"},{"studentName":"可妍","course":"声乐","day":5,"time":"16:20-17:00"},{"studentName":"可妍","course":"钢琴","day":5,"time":"17:00-17:40"},{"studentName":"糖糖","course":"古筝","day":5,"time":"16:00-16:40"},{"studentName":"曹维桢","course":"钢琴","day":5,"time":"18:30-19:10","teacher":"肖老师"},{"studentName":"栾煜桐","course":"古筝","day":5,"time":"18:00-18:40"},{"studentName":"小组","course":"美术","day":5,"time":"18:00-19:30"},{"studentName":"王泽涵","course":"钢琴","day":6,"time":"9:00-9:40","teacher":"肖老师"},{"studentName":"可儿","course":"声乐","day":6,"time":"9:00-9:50"},{"studentName":"米乐","course":"钢琴","day":6,"time":"9:50-10:30"},{"studentName":"陈美阁、魏子羡、马可","course":"声乐","day":6,"time":"10:00-10:50"},{"studentName":"小组课","course":"书法","day":6,"time":"10:00-11:30"},{"studentName":"皮皮、米可、闫景轩","course":"声乐","day":6,"time":"10:00-10:50"},{"studentName":"于周蕊","course":"钢琴","day":6,"time":"11:00-11:40"},{"studentName":"陈美格","course":"古筝","day":6,"time":"11:00-11:40"},{"studentName":"刘恩畅","course":"古筝","day":6,"time":"12:20-13:00"},{"studentName":"小溪","course":"钢琴","day":6,"time":"14:00-14:40","teacher":"肖老师"},{"studentName":"曲芷萱","course":"钢琴","day":6,"time":"14:40-15:20"},{"studentName":"姜睿泽","course":"钢琴","day":6,"time":"15:00-15:40"},{"studentName":"暖暖","course":"古筝","day":6,"time":"15:30-16:10"},{"studentName":"诺诺","course":"声乐","day":6,"time":"15:30-16:20"},{"studentName":"王冠宜、王佩宁","course":"声乐","day":6,"time":"15:30-16:20"},{"studentName":"苏鑫琪","course":"声乐","day":6,"time":"16:20-17:00"},{"studentName":"魏鑫淼","course":"吉他","day":6,"time":"16:30-17:10"},{"studentName":"赵伊辰","course":"架子鼓","day":6,"time":"16:50-17:30"},{"studentName":"李紫萱","course":"声乐","day":6,"time":"17:30-18:10"},{"studentName":"吕梓梦","course":"古筝","day":6,"time":"17:30-18:10"},{"studentName":"张晗","course":"声乐","day":6,"time":"6:45-7:30"},{"studentName":"李果儿","course":"古筝","day":6,"time":"13:00-14:00"},{"studentName":"周涵毅","course":"吉他","day":6,"time":"13:00-13:40"},{"studentName":"冯宪伯","course":"吉他","day":6,"time":"13:40-14:20"},{"studentName":"姜霈泽","course":"吉他","day":6,"time":"15:00-15:40"},{"studentName":"战鸿轩","course":"吉他","day":7,"time":"9:00-9:40"},{"studentName":"付浩轩","course":"吉他","day":7,"time":"10:00-10:40"},{"studentName":"伊伊、张子涵、张恩硕、吴宇轩","course":"书法","day":7,"time":"10:00-11:30"},{"studentName":"王鹤达、糖糖、曹维桢","course":"大语文","day":7,"time":"10:30-12:30"},{"studentName":"万欣茹","course":"爵士舞","day":7,"time":"10:30-12:00"},{"studentName":"刘思睿","course":"吉他","day":7,"time":"12:20-13:00"},{"studentName":"曹悦、崔辛然","course":"舞蹈","day":7,"time":"13:30-15:00"},{"studentName":"陈萱文、伊伊、张海博","course":"声乐","day":7,"time":"13:50-14:40"},{"studentName":"熙宝","course":"钢琴","day":7,"time":"14:00-14:40"},{"studentName":"小组课","course":"书法","day":7,"time":"15:30-17:00"},{"studentName":"笑笑","course":"口才","day":7,"time":"16:30-17:00"},{"studentName":"老年班","course":"声乐","day":7,"time":"17:00-17:40"},{"studentName":"纪林彤","course":"古筝","day":7,"time":"17:15-17:55"},{"studentName":"薛嘉怡、吕欣哲","course":"声乐","day":7,"time":"17:50-18:40"}];

function init(){
    if(!gs().length)ss(scheduleData.map(function(s,i){return Object.assign({},s,{id:genId()})}));
    var th=localStorage.getItem('theme');
    if(th)applyTheme(parseInt(th));
    initDays();renderHeader();renderGrid();updateStats();initSettings();
    renderDailyNote();
}
// 待办事项
var todoFilter='all';
function getTodos(){return JSON.parse(localStorage.getItem('todos'))||[]}
function saveTodos(t){localStorage.setItem('todos',JSON.stringify(t))}
function addTodo(){
    var input=$('todoInput');
    var text=input.value.trim();
    if(!text)return;
    var todos=getTodos();
    todos.push({id:genId(),text:text,done:false,createdAt:new Date().toISOString()});
    saveTodos(todos);
    input.value='';
    renderTodos();
    toast('待办已添加');
}
function toggleTodo(id){
    var todos=getTodos();
    var t=todos.find(function(x){return x.id===id});
    if(t){t.done=!t.done;saveTodos(todos);renderTodos()}
}
function deleteTodo(id){
    var todos=getTodos().filter(function(x){return x.id!==id});
    saveTodos(todos);
    renderTodos();
    toast('已删除');
}
function editTodo(id){
    var todos=getTodos();
    var t=todos.find(function(x){return x.id===id});
    if(!t)return;
    var newText=prompt('编辑待办事项',t.text);
    if(newText!==null&&newText.trim()){
        t.text=newText.trim();
        saveTodos(todos);
        renderTodos();
    }
}
function clearDone(){
    if(!confirm('确定清除所有已完成的待办？'))return;
    var todos=getTodos().filter(function(x){return !x.done});
    saveTodos(todos);
    renderTodos();
    toast('已清除完成项');
}
function filterTodo(f){
    todoFilter=f;
    ['all','active','done'].forEach(function(key){
        var el=$('todoFilter'+key.charAt(0).toUpperCase()+key.slice(1));
        if(el){
            el.style.background=key===f?'var(--theme,#667eea)':'#f1f5f9';
            el.style.color=key===f?'white':'#64748b';
        }
    });
    renderTodos();
}
function renderTodos(){
    var todos=getTodos();
    var filtered=todos;
    if(todoFilter==='active')filtered=todos.filter(function(t){return !t.done});
    if(todoFilter==='done')filtered=todos.filter(function(t){return t.done});
    var list=$('todoList');
    if(!list)return;
    var doneCount=todos.filter(function(t){return t.done}).length;
    var activeCount=todos.length-doneCount;
    var countEl=$('todoCount');
    if(countEl)countEl.textContent=activeCount+'项待完成 / '+todos.length+'项总计';
    if(filtered.length===0){
        list.innerHTML='<div style="text-align:center;padding:40px;color:#94a3b8">'+(todos.length===0?'暂无待办事项':'没有符合条件的待办')+'</div>';
        return;
    }
    list.innerHTML=filtered.map(function(t){
        var time=new Date(t.createdAt);
        var timeStr=(time.getMonth()+1)+'/'+time.getDate()+' '+time.getHours().toString().padStart(2,'0')+':'+time.getMinutes().toString().padStart(2,'0');
        var checkColor=t.done?'var(--theme,#667eea)':'#e2e8f0';
        var checkIcon=t.done?'<svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M3 7l3 3 5-5" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>':'';
        var textStyle=t.done?'text-decoration:line-through;color:#94a3b8':'color:#1e293b';
        return '<div draggable="true" data-id="'+t.id+'" style="display:flex;align-items:center;gap:10px;padding:12px;background:white;border-radius:8px;margin-bottom:6px;border:1px solid #f1f5f9;transition:all .2s;cursor:grab" onmouseenter="this.style.boxShadow=\'0 2px 8px rgba(0,0,0,0.06)\'" onmouseleave="this.style.boxShadow=\'none\'" ondragstart="todoDragStart(event)" ondragover="todoDragOver(event)" ondrop="todoDrop(event)" ondragend="todoDragEnd()"><div style="color:#cbd5e0;font-size:12px;cursor:grab;flex-shrink:0;user-select:none">⋮⋮</div><div onclick="toggleTodo(\''+t.id+'\')" style="width:22px;height:22px;border-radius:6px;background:'+checkColor+';cursor:pointer;display:flex;align-items:center;justify-content:center;flex-shrink:0;transition:all .2s">'+checkIcon+'</div><div onclick="editTodo(\''+t.id+'\')" style="flex:1;cursor:pointer;font-size:13px;line-height:1.5;'+textStyle+'">'+esc(t.text)+'</div><div style="font-size:12px;color:#64748b;flex-shrink:0">'+timeStr+'</div><div onclick="deleteTodo(\''+t.id+'\')" style="cursor:pointer;padding:4px;color:#cbd5e0;font-size:14px;flex-shrink:0" onmouseenter="this.style.color=\'#ef4444\'" onmouseleave="this.style.color=\'#cbd5e0\'">✕</div></div>';
    }).join('');
    if(doneCount>0){
        list.innerHTML+='<div style="text-align:center;padding:8px"><button class="btn btn-s" style="font-size:11px;padding:4px 12px" onclick="clearDone()">清除已完成 ('+doneCount+')</button></div>';
    }
}
// 教师管理页面
var editingTeacherPageId=null;
var selectedTPageType='full';
var selectedTCourseChips=[];
var tAvData='';

function selectTPageType(type){
    selectedTPageType=type;
    $('tTypeFull').style.borderColor=type==='full'?'#667eea':'#e2e8f0';
    $('tTypeFull').style.background=type==='full'?'linear-gradient(135deg,rgba(102,126,234,0.1),rgba(118,75,162,0.1))':'#f8fafc';
    $('tTypeFull').style.color=type==='full'?'#667eea':'#94a3b8';
    $('tTypePart').style.borderColor=type==='part'?'#667eea':'#e2e8f0';
    $('tTypePart').style.background=type==='part'?'linear-gradient(135deg,rgba(102,126,234,0.1),rgba(118,75,162,0.1))':'#f8fafc';
    $('tTypePart').style.color=type==='part'?'#667eea':'#94a3b8';
}


function openShiftTablePicker(el){
  var tid=el.dataset.tid;
  var day=el.dataset.day;
  closeShiftPicker();
  var overlay=document.createElement("div");
  overlay.className="shift-picker-overlay";
  overlay.onclick=function(){closeShiftPicker();};
  document.body.appendChild(overlay);
  var picker=document.createElement("div");
  picker.className="shift-picker";
  picker.id="shiftPickerPopup";
  var items=[
    {val:"early",label:"早班",cls:"sp-early"},
    {val:"late",label:"晚班",cls:"sp-late"},
    {val:"",label:"休息",cls:"sp-off"},
    {val:"leave",label:"请假",cls:"sp-leave"},
    {val:"custom",label:"自定义",cls:"sp-custom"}
  ];
  items.forEach(function(item){
    var btn=document.createElement("button");
    btn.className="shift-picker-item "+item.cls;
    btn.innerHTML='<span class="sp-dot"></span>'+item.label;
    btn.onclick=function(e){e.stopPropagation();
      if(item.val==="custom"){showTableCustomInput(picker,tid,day,el);return;}
      updateTeacherShift(tid,day,item.val);
      closeShiftPicker();
    };
    picker.appendChild(btn);
  });
  document.body.appendChild(picker);
  var rect=el.getBoundingClientRect();
  picker.style.position="fixed";
  picker.style.left=rect.left+"px";
  picker.style.top=(rect.bottom+4)+"px";
  if(picker.getBoundingClientRect().bottom>window.innerHeight)
    picker.style.top=(rect.top-picker.offsetHeight-4)+"px";
  if(picker.getBoundingClientRect().right>window.innerWidth)
    picker.style.left=(window.innerWidth-picker.offsetWidth-8)+"px";
}

function showTableCustomInput(picker,tid,day,el){
  var teachers=getTeachers();
  var t=teachers.find(function(x){return x.id===tid});
  var existing=(t&&t.shifts&&t.shifts[day])||"";
  var def=existing.indexOf("custom:")===0?existing.substring(7):"";
  var wrap=document.createElement("div");
  wrap.className="shift-picker-custom";
  wrap.innerHTML='<input type="text" placeholder="输入自定义内容" value="'+def.replace(/"/g,"&quot;")+'">';
  picker.appendChild(wrap);
  var input=wrap.querySelector("input");
  input.focus();
  input.select();
  input.onkeydown=function(e){
    if(e.key==="Enter"){e.preventDefault();
      var txt=input.value.trim();
      updateTeacherShift(tid,day,txt?"custom:"+txt:"");
      closeShiftPicker();
    }
    if(e.key==="Escape"){closeShiftPicker();}
  };
}

function updateTeacherShift(tid,day,val){
  var teachers=getTeachers();
  var t=teachers.find(function(x){return x.id===tid});
  if(!t)return;
  if(!t.shifts)t.shifts={};
  t.shifts[day]=val;
  saveTeachers(teachers);
  renderShiftSchedule();
}
function openShiftPicker(el){
  var day=el.dataset.day;
  closeShiftPicker();
  var overlay=document.createElement("div");
  overlay.className="shift-picker-overlay";
  overlay.onclick=closeShiftPicker;
  document.body.appendChild(overlay);
  var picker=document.createElement("div");
  picker.className="shift-picker";
  picker.id="shiftPickerPopup";
  var items=[
    {val:"early",label:"早班",cls:"sp-early"},
    {val:"late",label:"晚班",cls:"sp-late"},
    {val:"",label:"休息",cls:"sp-off"},
    {val:"leave",label:"请假",cls:"sp-leave"},
    {val:"custom",label:"自定义",cls:"sp-custom"}
  ];
  items.forEach(function(item){
    var btn=document.createElement("button");
    btn.className="shift-picker-item "+item.cls;
    btn.innerHTML="<span class=\"sp-dot\"></span>"+item.label;
    btn.onclick=function(e){e.stopPropagation();
      if(item.val==="custom"){
        showCustomInput(picker,day,el);
        return;
      }
      editingTeacherShifts[day]=item.val;
      updateShiftBadge(day);
      closeShiftPicker();
    };
    picker.appendChild(btn);
  });
  document.body.appendChild(picker);
  var rect=el.getBoundingClientRect();
  picker.style.position="fixed";
  picker.style.left=rect.left+"px";
  picker.style.top=(rect.bottom+4)+"px";
  if(picker.getBoundingClientRect().bottom>window.innerHeight)
    picker.style.top=(rect.top-picker.offsetHeight-4)+"px";
  if(picker.getBoundingClientRect().right>window.innerWidth)
    picker.style.left=(window.innerWidth-picker.offsetWidth-8)+"px";
  el.dataset.open="1";
}
function showCustomInput(picker,day,el){
  var existing=editingTeacherShifts[day]||"";
  var def=existing.indexOf("custom:")===0?existing.substring(7):"";
  var wrap=document.createElement("div");
  wrap.className="shift-picker-custom";
  wrap.innerHTML="<input type=\"text\" placeholder=\"输入自定义内容\" value=\""+def.replace(/"/g,"&quot;")+"\">";
  picker.appendChild(wrap);
  var input=wrap.querySelector("input");
  input.focus();
  input.select();
  input.onkeydown=function(e){
    if(e.key==="Enter"){e.preventDefault();confirmCustom(input,day,el);}
    if(e.key==="Escape"){closeShiftPicker();}
  };
  var btns=picker.querySelectorAll(".shift-picker-item");
  var lastBtn=btns[btns.length-1];
  lastBtn.style.background="var(--primary-bg,rgba(102,126,234,0.08))";
  lastBtn.style.fontWeight="700";
}
function confirmCustom(input,day,el){
  var txt=input.value.trim();
  if(!txt){editingTeacherShifts[day]="";}
  else{editingTeacherShifts[day]="custom:"+txt;}
  updateShiftBadge(day);
  closeShiftPicker();
}
function closeShiftPicker(){
  var old=document.getElementById("shiftPickerPopup");
  if(old)old.remove();
  var ov=document.querySelector(".shift-picker-overlay");
  if(ov)ov.remove();
  var badges=document.querySelectorAll("#shiftSelectorWrap .shift-badge");
  badges.forEach(function(b){delete b.dataset.open;});
}
function updateShiftBadge(day){
  var badge=document.getElementById("shiftBadge_"+day);
  if(!badge)return;
  var val=editingTeacherShifts[day]||"";
  var cls="shift-badge off sel";
  var text="休息";
  if(val==="early"){cls="shift-badge early sel";text="早班";}
  else if(val==="late"){cls="shift-badge late sel";text="晚班";}
  else if(val==="leave"){cls="shift-badge leave sel";text="请假";}
  else if(val.indexOf("custom:")===0){cls="shift-badge custom sel";text=val.substring(7);}
  badge.className=cls;
  badge.textContent=text;
}
function resetShiftBadges(){
  ["mon","tue","wed","thu","fri","sat","sun"].forEach(function(d){
    editingTeacherShifts[d]="";
    updateShiftBadge(d);
  });
}
function setShiftBadges(shifts){
  shifts=shifts||{};
  ["mon","tue","wed","thu","fri","sat","sun"].forEach(function(d){
    editingTeacherShifts[d]=shifts[d]||"";
    updateShiftBadge(d);
  });
}
    
function renderShiftSchedule(){
  var teachers=getTeachers();
  var fullTimers=teachers.filter(function(t){return t.type==='full'});
  var wrap=$('shiftScheduleSection');
  var tableWrap=$('shiftTableWrap');
  if(!wrap||!tableWrap)return;
  if(!fullTimers.length){wrap.style.display='none';return}
  wrap.style.display='block';
  var days=['mon','tue','wed','thu','fri','sat','sun'];
  var dayLabels=['周一','周二','周三','周四','周五','周六','周日'];
  var shiftTimes={
    early:{'mon':'10:00~18:00','tue':'10:00~18:00','wed':'10:00~18:00','thu':'10:00~18:00','fri':'10:00~18:00','sat':'8:30~19:00','sun':'8:30~19:00'},
    late:{'mon':'12:00~20:00','tue':'12:00~20:00','wed':'12:00~20:00','thu':'12:00~20:00','fri':'12:00~20:00','sat':'9:30~20:00','sun':'9:30~20:00'}
  };
  var html='<table class="shift-table"><tr><th>老师</th>'+dayLabels.map(function(d){return '<th>'+d+'</th>'}).join('')+'</tr>';
  fullTimers.forEach(function(t){
    var shifts=t.shifts||{};
    html+='<tr><td>'+esc(t.name)+'</td>';
    days.forEach(function(d){
      var s=shifts[d]||'';
      if(s==='early')html+='<td><span class="shift-badge early sel" onclick="openShiftTablePicker(this)" data-tid="'+esc(t.id)+'" data-day="'+d+'" title="'+shiftTimes.early[d]+'">早</span></td>';
      else if(s==='late')html+='<td><span class="shift-badge late sel" onclick="openShiftTablePicker(this)" data-tid="'+esc(t.id)+'" data-day="'+d+'" title="'+shiftTimes.late[d]+'">晚</span></td>';
      else if(s==='leave')html+='<td><span class="shift-badge leave sel" onclick="openShiftTablePicker(this)" data-tid="'+esc(t.id)+'" data-day="'+d+'">请假</span></td>';
      else if(s.indexOf('custom:')===0)html+='<td><span class="shift-badge custom sel" onclick="openShiftTablePicker(this)" data-tid="'+esc(t.id)+'" data-day="'+d+'" title="'+esc(s.substring(7))+'">'+esc(s.substring(7))+'</span></td>';
      else html+='<td><span class="shift-badge off sel" onclick="openShiftTablePicker(this)" data-tid="'+esc(t.id)+'" data-day="'+d+'">休息</span></td>';
    });
    html+='</tr>';
  });
  html+='</table>';
  tableWrap.innerHTML=html;
}

function getShiftTime(teacherName,day,courseHour){
  var teachers=getTeachers();
  var t=teachers.find(function(x){return x.name===teacherName});
  if(!t||t.type!=='full')return null;
  var shifts=t.shifts||{};
  var dayMap={1:'mon',2:'tue',3:'wed',4:'thu',5:'fri',6:'sat',7:'sun'};
  var d=dayMap[day];
  var s=shifts[d];
  if(!s||s==='leave')return {shift:null, reason:'休息/请假'};
  if(s.indexOf('custom:')===0)return {shift:s, conflict:false};
  var isWeekend=(day===6||day===7);
  // Parse course hour: h may be decimal (e.g. 10.5 for 10:30)
  var h=courseHour;
  if(h===undefined||h===null)return null;
  var startOK=false,endOK=false;
  if(s==='early'||s==='late'){
    if(isWeekend){
      if(s==='early'){startOK=h>=8.5;endOK=h<=19;}
      else{startOK=h>=9.5;endOK=h<=20;}
    }else{
      if(s==='early'){startOK=h>=10;endOK=h<=18;}
      else{startOK=h>=12;endOK=h<=20;}
    }
  }else{startOK=true;endOK=true;}
  if(!startOK||!endOK){
    var times=isWeekend?(s==='early'?'8:30~19:00':'9:30~20:00'):(s==='early'?'10:00~18:00':'12:00~20:00');
    return {shift:s, conflict:true, times:times, dayName:['','周一','周二','周三','周四','周五','周六','周日'][day]};
  }
  return {shift:s, conflict:false};
}

function checkShiftConflict(scheduleData){
  // scheduleData = {teacher, day, hour, studentName, course}
  var teacher=scheduleData.teacher||'';
  if(!teacher)return null;
  var day=scheduleData.day||0;
  var hour=scheduleData.hour||0;
  return getShiftTime(teacher,day,hour);
}

function showShiftConflictDialog(scheduleData, onConfirm){
  var check=checkShiftConflict(scheduleData);
  if(!check||!check.conflict){if(onConfirm)onConfirm();return}
  var html='<div class="shift-conflict-dialog">';
  html+='<div class="sc-warn"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#ff9800" stroke-width="2.5"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><path d="M12 9v4"/><circle cx="12" cy="17" r="0.5" fill="#ff9800"/></svg><div class="sc-info"><strong>'+esc(scheduleData.teacher)+'</strong> 在 <strong>'+check.dayName+'</strong> 的排班为 <strong>'+(check.shift==='early'?'早班':'晚班')+'（'+check.times+'）</strong><br>当前课程时间 <strong>'+scheduleData.hour+'点</strong> 不在排班范围内<br>是否仍然安排？</div></div>';
  html+='<div class="sc-btns"><button class="btn btn-s" onclick="closeShiftConflict()">取消</button><button class="btn btn-p" onclick="confirmShiftConflict()">仍然安排</button></div></div>';
  pendingShiftConflict={data:scheduleData, onConfirm:onConfirm};
  var overlay=document.createElement('div');
  overlay.id='shiftConflictOverlay';
  overlay.style.cssText='position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,0.4);z-index:9999;display:flex;align-items:center;justify-content:center';
  overlay.innerHTML='<div class="card" style="max-width:420px;width:90%">'+html+'</div>';
  overlay.onclick=function(e){if(e.target===overlay)closeShiftConflict()};
  document.body.appendChild(overlay);
}
function closeShiftConflict(){
  var o=document.getElementById('shiftConflictOverlay');
  if(o)o.remove();
  pendingShiftConflict=null;
}
function confirmShiftConflict(){
  var o=document.getElementById('shiftConflictOverlay');
  if(o)o.remove();
  var cb=pendingShiftConflict&&pendingShiftConflict.onConfirm;
  pendingShiftConflict=null;
  if(cb)cb();
}
function renderTeachersPage(){
    var teachers=getTeachers();
    var q=$('tSearch')?$('tSearch').value.toLowerCase():'';
    var typeFilter=$('tTypeFilter')?$('tTypeFilter').value:'';
    if(q)teachers=teachers.filter(function(t){return t.name.toLowerCase().includes(q)});
    if(typeFilter)teachers=teachers.filter(function(t){return t.type===typeFilter});
    teachers.sort(function(a,b){return a.name.localeCompare(b.name)});
    renderShiftSchedule();
    var grid=$('tGrid');
    if(!grid)return;
    if(!teachers.length){grid.innerHTML='<div class="gh"><p>暂无教师数据</p></div>';return}
    var sched=gs();
    grid.innerHTML='<div style="display:flex;flex-direction:column;gap:8px">'+teachers.map(function(t){
        var ini=t.name?t.name.charAt(0):'?';
        var ci=t.name?t.name.charCodeAt(0)%COLORS.length:0;
        var av=t.avatarColor||COLORS[ci];
        var img=t.avatarData?'<img src="'+t.avatarData+'" style="width:100%;height:100%;object-fit:cover;border-radius:50%">':ini;
        var courses=t.courses||'';
        var courseCount=courses?courses.split(/[、,，]/).filter(function(c){return c.trim()}).length:0;
        var studentCount=0;
        sched.forEach(function(s){if(s.teacher===t.name&&s.studentName){s.studentName.split(/[、,，]/).map(function(n){return n.trim()}).filter(function(n){return n}).forEach(function(n){studentCount++})}});
        var typeBg=t.type==='full'?'linear-gradient(135deg,#667eea,#764ba2)':'linear-gradient(135deg,#f59e0b,#d97706)';
        var typeText=t.type==='full'?'全职':'兼职';
        var roleText=t.role||'教师';
        return '<div style="display:flex;align-items:center;gap:16px;padding:16px 20px;background:white;border-radius:12px;border:1px solid #f1f5f9;transition:all .2s" onmouseenter="this.style.boxShadow=\'0 4px 12px rgba(0,0,0,0.08)\';this.style.transform=\'translateY(-1px)\'" onmouseleave="this.style.boxShadow=\'none\';this.style.transform=\'none\'"><div style="width:56px;height:56px;border-radius:50%;background:linear-gradient(135deg,'+av+','+av+'cc);display:flex;align-items:center;justify-content:center;color:white;font-weight:600;font-size:22px;flex-shrink:0;overflow:hidden">'+img+'</div><div style="flex:1;min-width:0"><div style="display:flex;align-items:center;gap:8px;margin-bottom:4px"><span style="font-size:15px;font-weight:600;color:#1e293b">'+esc(t.name)+'</span><span style="padding:2px 8px;border-radius:10px;font-size:10px;font-weight:600;background:'+typeBg+';color:white">'+typeText+'</span><span style="padding:2px 8px;border-radius:10px;font-size:10px;font-weight:500;background:#f1f5f9;color:#64748b">'+esc(roleText)+'</span></div><div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">'+(courses?'<span style="font-size:11px;color:#64748b">'+courses.split(/[、,，]/).filter(function(c){return c.trim()}).map(function(c){return esc(c.trim())}).join('、')+'</span>':'<span style="font-size:11px;color:#cbd5e0">暂无课程</span>')+'<span style="font-size:10px;color:#94a3b8">'+courseCount+'门课程 · '+studentCount+'名学生</span>'+(t.phone?'<span style="font-size:10px;color:#94a3b8">📞 '+esc(t.phone)+'</span>':'')+'</div></div><div style="display:flex;gap:8px;flex-shrink:0"><button onclick="event.stopPropagation();editTeacherPage(\''+esc(t.id)+'\')" style="width:32px;height:32px;border-radius:8px;border:none;background:#f1f5f9;cursor:pointer;font-size:14px;display:flex;align-items:center;justify-content:center;transition:all .2s" onmouseenter="this.style.background=\'#e2e8f0\'" onmouseleave="this.style.background=\'#f1f5f9\'"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px"><path d="M17 3l4 4-10 10H7v-4L17 3z"/></svg></button><button onclick="event.stopPropagation();delTeacherPage(\''+esc(t.id)+'\',\''+esc(t.name)+'\')" style="width:32px;height:32px;border-radius:8px;border:none;background:#fef2f2;cursor:pointer;font-size:14px;display:flex;align-items:center;justify-content:center;transition:all .2s" onmouseenter="this.style.background=\'#fee2e2\'" onmouseleave="this.style.background=\'#fef2f2\'"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px"><path d="M3 6h18"/><path d="M8 6V4a1 1 0 011-1h6a1 1 0 011 1v2"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/></svg></button></div></div>';
    }).join('')+'</div>';
}
function showTeacherTooltip(e,name,id,phone,courses,note,avatarColor,avatarData){
    var tooltip=$('tooltip');
    var initial=name?name.charAt(0):'?';
    var avatar=avatarData?'<img src="'+avatarData+'" style="width:100%;height:100%;object-fit:cover;border-radius:50%">':initial;
    tooltip.innerHTML='<div style="padding:20px;border-radius:12px"><div style="text-align:center;margin-bottom:16px"><div style="width:100px;height:100px;border-radius:50%;background:linear-gradient(135deg,'+avatarColor+','+avatarColor+'cc);display:flex;align-items:center;justify-content:center;font-size:40px;color:white;font-weight:600;margin:0 auto;box-shadow:0 4px 15px rgba(0,0,0,0.15)">'+avatar+'</div></div><div style="text-align:center;margin-bottom:12px"><div style="font-size:18px;font-weight:600;color:#1e293b;margin-bottom:4px">'+name+'</div><div style="font-size:13px;color:#64748b">📞 '+(phone||'未填写')+'</div></div>'+(courses?'<div style="border-top:1px solid #f1f5f9;padding-top:12px"><div style="font-size:12px;color:#64748b;margin-bottom:6px"><strong>授课课程：</strong></div><div style="display:flex;flex-wrap:wrap;gap:6px">'+courses.split('、').filter(function(c){return c}).map(function(c){return '<span style="padding:4px 10px;background:linear-gradient(135deg,rgba(102,126,234,0.1),rgba(118,75,162,0.1));color:#667eea;border-radius:10px;font-size:11px;font-weight:500">'+c+'</span>'}).join('')+'</div></div>':'')+(note&&note!=='无'?'<div style="font-size:12px;color:#64748b;margin-top:10px"><strong>备注：</strong>'+note+'</div>':'')+'</div>';
    tooltip.style.borderColor='var(--theme,#667eea)';
    tooltip.style.width='260px';tooltip.style.minWidth='260px';tooltip.style.maxWidth='260px';
    tooltip.style.display='block';tooltip.style.transform='translateX(0)';tooltip.style.opacity='1';
    var rect=e.currentTarget.getBoundingClientRect();
    var left=rect.right+10;var top=rect.top;
    if(left+tooltip.offsetWidth>window.innerWidth)left=rect.left-tooltip.offsetWidth-10;
    if(top+tooltip.offsetHeight>window.innerHeight)top=window.innerHeight-tooltip.offsetHeight-10;
    tooltip.style.left=left+'px';tooltip.style.top=top+'px';
}
function openAddTeacherPage(){
    editingTeacherPageId=null;
    $('mTeacherPageTitle').textContent='添加老师';
    $('fTName').value='';$('fTPhone').value='';$('fTNote').value='';
    $('fTRole').value='教师';
    $('fTAvColor').value='#667eea';tAvData='';selectedTCourseChips=[];
    selectTPageType('full');renderTCourseChips();
    var prev=$('tAvPrev');prev.innerHTML='<span id="tAvInitial"></span>';prev.style.background='linear-gradient(135deg,#667eea,#764ba2)';
    editingTeacherShifts={};['mon','tue','wed','thu','fri','sat','sun'].forEach(function(d){editingTeacherShifts[d]=''});

resetShiftBadges();
    initTAvatarColors();
    $('m-teacher-page').classList.add('active');
}
function editTeacherPage(id){
    var teachers=getTeachers();
    var t=teachers.find(function(x){return x.id===id});
    if(!t)return;
    editingTeacherPageId=id;
    $('mTeacherPageTitle').textContent='编辑老师';
    $('fTName').value=t.name||'';$('fTPhone').value=t.phone||'';$('fTNote').value=t.note||'';
    $('fTRole').value=t.role||'教师';
    $('fTAvColor').value=t.avatarColor||'#667eea';tAvData=t.avatarData||'';
    selectTPageType(t.type||'full');
    selectedTCourseChips=t.courses?(Array.isArray(t.courses)?t.courses:t.courses.split(/[、,，]/)).map(function(c){return c.trim()}).filter(function(c){return c}):[];
    editingTeacherShifts=JSON.parse(JSON.stringify(t.shifts||{}));
    setShiftBadges(t.shifts||{});
    renderTCourseChips();
    var prev=$('tAvPrev');
    if(t.avatarData){prev.innerHTML='<img src="'+t.avatarData+'" style="width:100%;height:100%;object-fit:cover;border-radius:50%">';prev.style.background='none'}
    else{prev.innerHTML='<span id="tAvInitial">'+(t.name?t.name.charAt(0):'?')+'</span>';prev.style.background='linear-gradient(135deg,'+(t.avatarColor||'#667eea')+','+(t.avatarColor||'#667eea')+'cc)'}
    initTAvatarColors();
    $('m-teacher-page').classList.add('active');
}
function saveTeacherPage(){
    var name=$('fTName').value.trim();
    if(!name){alert('请输入老师姓名');return}
    var teachers=getTeachers();
    var data={name:name,phone:$('fTPhone').value.trim(),type:selectedTPageType,role:$('fTRole').value,courses:selectedTCourseChips.join('、'),note:$('fTNote').value.trim(),avatarColor:$('fTAvColor').value,avatarData:tAvData,shifts:JSON.parse(JSON.stringify(editingTeacherShifts))};
    if(editingTeacherPageId){
        var idx=teachers.findIndex(function(x){return x.id===editingTeacherPageId});
        if(idx!==-1)Object.assign(teachers[idx],data);
        else{data.id=editingTeacherPageId;teachers.push(data)}
    }else{data.id=genId();teachers.push(data)}
    saveTeachers(teachers);cm('m-teacher-page');renderTeachersPage();toast('老师已保存');
}
function delTeacherPage(id,name){
    if(!confirm('确定删除老师"'+name+'"吗？'))return;
    var teachers=getTeachers().filter(function(x){return x.id!==id});
    saveTeachers(teachers);renderTeachersPage();toast('老师已删除');
}
function addTCourseChip(name){
    if(!name)return;name=name.trim();
    if(selectedTCourseChips.indexOf(name)!==-1)return;
    selectedTCourseChips.push(name);renderTCourseChips();$('fTCourse').value='';
}
function removeTCourseChip(name){selectedTCourseChips=selectedTCourseChips.filter(function(c){return c!==name});renderTCourseChips()}
function renderTCourseChips(){
    $('tCourseChips').innerHTML=selectedTCourseChips.map(function(c){return '<div class="student-chip" onclick="removeTCourseChip(\''+esc(c)+'\')">'+esc(c)+'<span class="remove">×</span></div>'}).join('')||'<span style="color:#94a3b8;font-size:13px">暂无课程，请在下方添加</span>';
}
function filterTCourseSuggestions(){
    var query=$('fTCourse').value.trim().toLowerCase();
    var suggestions=$('tCourseSuggestions');
    var cc=JSON.parse(localStorage.getItem('customCourses'))||[];
    var allCourses=[];
    COURSES.forEach(function(c){if(allCourses.indexOf(c.name)===-1)allCourses.push(c.name)});
    cc.forEach(function(c){if(allCourses.indexOf(c.name)===-1)allCourses.push(c.name)});
    var filtered=allCourses.filter(function(c){return selectedTCourseChips.indexOf(c)===-1});
    if(query)filtered=filtered.filter(function(c){return c.toLowerCase().includes(query)});
    if(filtered.length===0&&query){suggestions.innerHTML='<div class="student-suggestion-item" onclick="addTCourseChip(\''+esc(query)+'\')">添加 "'+esc(query)+'"</div>';suggestions.style.display='block'}
    else if(filtered.length>0){suggestions.innerHTML=filtered.slice(0,10).map(function(c){return '<div class="student-suggestion-item" onclick="addTCourseChip(\''+esc(c)+'\')">'+esc(c)+'</div>'}).join('');suggestions.style.display='block'}
    else{suggestions.style.display='none'}
}
function initTAvatarColors(){var c=$('tAvColorOpts');if(!c)return;c.innerHTML=AV_COLORS.map(function(cl){return '<div style="width:28px;height:28px;border-radius:50%;background:'+cl+';cursor:pointer;border:2px solid transparent;transition:all .2s" onclick="pickTAvColor(\''+cl+'\')" class="t-av-cl"></div>'}).join('')}
function pickTAvColor(cl){$('fTAvColor').value=cl;document.querySelectorAll('.t-av-cl').forEach(function(el){el.style.borderColor=el.style.background===cl?'#1e293b':'transparent'});var prev=$('tAvPrev');if(prev)prev.style.background='linear-gradient(135deg,'+cl+','+cl+'cc)'}
function handleTAvatarUpload(e){var file=e.target.files[0];if(!file)return;var reader=new FileReader();reader.onload=function(ev){tAvData=ev.target.result;var prev=$('tAvPrev');if(prev){prev.innerHTML='<img src="'+ev.target.result+'" style="width:100%;height:100%;object-fit:cover;border-radius:50%">';prev.style.background='none'}};reader.readAsDataURL(file)}

var draggedTodoId=null;
function todoDragStart(e){
    draggedTodoId=e.currentTarget.dataset.id;
    e.currentTarget.style.opacity='0.4';
    e.dataTransfer.effectAllowed='move';
}
function todoDragOver(e){
    e.preventDefault();
    e.dataTransfer.dropEffect='move';
    document.querySelectorAll('#todoList [draggable]').forEach(function(el){
        el.style.borderTop='2px solid transparent';
        el.style.marginTop='0';
    });
    var target=e.currentTarget;
    target.style.borderTop='2px solid var(--theme,#667eea)';
    target.style.marginTop='4px';
}
function todoDrop(e){
    e.preventDefault();
    e.currentTarget.style.borderTop='';
    var targetId=e.currentTarget.dataset.id;
    if(!draggedTodoId||draggedTodoId===targetId)return;
    var todos=getTodos();
    var dragIdx=todos.findIndex(function(x){return x.id===draggedTodoId});
    var targetIdx=todos.findIndex(function(x){return x.id===targetId});
    if(dragIdx<0||targetIdx<0)return;
    var item=todos.splice(dragIdx,1)[0];
    todos.splice(targetIdx,0,item);
    saveTodos(todos);
    renderTodos();
}
function todoDragEnd(){
    draggedTodoId=null;
    document.querySelectorAll('#todoList [draggable]').forEach(function(el){
        el.style.opacity='1';
        el.style.borderTop='2px solid transparent';
        el.style.marginTop='0';
    });
}
window.onload=init;