/**
 * 多彩旋律 - AI 助手 Agent
 * 通过 DeepSeek Function Calling 实现自然语言操控课时系统
 */

const AI = {
 // 配置
 baseURL: 'https://api.deepseek.com/v1',
 model: 'deepseek-chat',
 systemPrompt: `你是"多彩旋律"课时管理系统的AI助手。你可以直接操作系统——查询、添加、删除、标记课程。

重要规则：
- 你可以通过工具函数读写系统数据，包括添加课程到课表、删除课程、标记已上课
- 不要编造数据，所有操作都通过工具函数完成
- 回答简洁实用，用中文
- 今天是星期{{TODAY_OF_WEEK}}（1=周一...7=周日），今天日期是{{TODAY_DATE}}
- 当前用户查看的是星期{{CUR_DAY}}
- 添加课程时：课程名、学生名（可多人）、星期几、时间缺一不可
- 课程系统包含：声乐、钢琴、古筝♪、舞蹈、街舞、书法✍️、美术、小提琴、爵士舞、架子鼓、吉他、英语等
- 学生状态：正常、学生请假、老师请假、停课`,

 // 状态
 initialized: false,
 apiKey: '',
 
 // 工具定义（OpenAI Function Calling 格式）
 tools: [
 {
 type: 'function',
 function: {
 name: 'query_schedules',
 description: '查询指定日期的所有课程安排。返回课程名称、时间、学生、老师、状态等信息。',
 parameters: {
 type: 'object',
 properties: {
 day: { type: 'integer', description: '星期几，1=周一，7=周日' }
 },
 required: ['day']
 }
 }
 },
 {
 type: 'function',
 function: {
 name: 'query_all_week',
 description: '查询整周的课程统计，返回每天有多少节课。',
 parameters: { type: 'object', properties: {}, required: [] }
 }
 },
 {
 type: 'function',
 function: {
 name: 'query_students',
 description: '查询所有学生信息，包括姓名、电话、学习的课程、备注。可搜索。',
 parameters: {
 type: 'object',
 properties: {
 search: { type: 'string', description: '搜索关键词，匹配学生姓名，留空返回全部' }
 },
 required: []
 }
 }
 },
 {
 type: 'function',
 function: {
 name: 'query_teachers',
 description: '查询所有教师信息，包括姓名、电话、职务、授课状态（全职/兼职）、所教课程。',
 parameters: {
 type: 'object',
 properties: {
 search: { type: 'string', description: '搜索关键词，留空返回全部' }
 },
 required: []
 }
 }
 },
 {
 type: 'function',
 function: {
 name: 'query_courses',
 description: '查询所有课程及其图标、颜色、价格信息。',
 parameters: { type: 'object', properties: {}, required: [] }
 }
 },
 {
 type: 'function',
 function: {
 name: 'query_todos',
 description: '查询待办事项列表，可按状态过滤。',
 parameters: {
 type: 'object',
 properties: {
 filter: { type: 'string', enum: ['all', 'active', 'done'], description: '过滤状态' }
 },
 required: []
 }
 }
 },
 {
 type: 'function',
 function: {
 name: 'add_todo',
 description: '添加一条新的待办事项。',
 parameters: {
 type: 'object',
 properties: {
 text: { type: 'string', description: '待办事项内容' }
 },
 required: ['text']
 }
 }
 },
 {
 type: 'function',
 function: {
 name: 'navigate_to',
 description: '切换系统页面。参数可选: schedule(课程表), courses(课程管理), students(学生管理), teachers(教师管理), todo(待办事项), stats(数据统计), holiday(假期托管班), settings(设置)',
 parameters: {
 type: 'object',
 properties: {
 section: { type: 'string', description: '页面名称' }
 },
 required: ['section']
 }
 }
 },
 {
 type: 'function',
 function: {
 name: 'get_stats',
 description: '获取系统数据统计，包括今日课时数、学生总数、课程总数、教师总数等。',
 parameters: { type: 'object', properties: {}, required: [] }
 }
 },
 {
 type: 'function',
 function: {
 name: 'add_schedule',
 description: '添加一节新课程到课表。会直接写入系统持久保存。students支持多人（用顿号或逗号分隔）。time格式如 "14:00-15:00" 或 "14:00"。',
 parameters: {
 type: 'object',
 properties: {
 course: { type: 'string', description: '课程名称，如钢琴、古筝等' },
 students: { type: 'string', description: '学生姓名，多个用顿号或逗号分隔，如 "张三、李四"' },
 day: { type: 'integer', description: '星期几，1=周一，7=周日' },
 time: { type: 'string', description: '时间范围，如 "14:00-15:00" 或 "14:00"' },
 teacher: { type: 'string', description: '授课老师姓名（可选）' }
 },
 required: ['course', 'students', 'day', 'time']
 }
 }
 },
 {
 type: 'function',
 function: {
 name: 'delete_schedule',
 description: '删除课表中的某节课。需提供课程名、学生名、星期几来定位。',
 parameters: {
 type: 'object',
 properties: {
 course: { type: 'string', description: '课程名称' },
 student: { type: 'string', description: '学生姓名' },
 day: { type: 'integer', description: '星期几' },
 time: { type: 'string', description: '大致时间，如 "14:00"（可选）' }
 },
 required: ['course', 'student', 'day']
 }
 }
 },
 {
 type: 'function',
 function: {
 name: 'mark_schedule_done',
 description: '将某节课标记为已上课或取消标记。',
 parameters: {
 type: 'object',
 properties: {
 course: { type: 'string', description: '课程名称' },
 student: { type: 'string', description: '学生姓名（部分匹配）' },
 day: { type: 'integer', description: '星期几' },
 done: { type: 'boolean', description: 'true=已上课, false=恢复为未上课' }
 },
 required: ['course', 'day', 'done']
 }
 }
 }
 ],

 // 工具执行器
 executeTool: function(name, args) {
 switch (name) {
 case 'query_schedules':
 return this._querySchedules(args.day);
 case 'query_all_week':
 return this._queryAllWeek();
 case 'query_students':
 return this._queryStudents(args.search);
 case 'query_teachers':
 return this._queryTeachers(args.search);
 case 'query_courses':
 return this._queryCourses();
 case 'query_todos':
 return this._queryTodos(args.filter);
 case 'add_todo':
 return this._addTodo(args.text);
 case 'navigate_to':
 return this._navigateTo(args.section);
 case 'get_stats':
 return this._getStats();
 case 'add_schedule':
 return this._addSchedule(args);
 case 'delete_schedule':
 return this._deleteSchedule(args);
 case 'mark_schedule_done':
 return this._markScheduleDone(args);
 default:
 return '未知工具: ' + name;
 }
 },

 // --- 工具实现 ---

 _querySchedules: function(day) {
 var all = JSON.parse(localStorage.getItem('schedules') || '[]');
 var list = all.filter(function(s) { return s.day === parseInt(day); });
 if (list.length === 0) return '星期' + day + ' 没有排课。';
 
 var courses = JSON.parse(localStorage.getItem('customCourses') || '[]');
 var weekNames = ['', '周一', '周二', '周三', '周四', '周五', '周六', '周日'];
 
 // 按时间排序
 list.sort(function(a, b) {
 var ta = (a.time || '').match(/(\d{1,2})/);
 var tb = (b.time || '').match(/(\d{1,2})/);
 return (ta ? parseInt(ta[1]) : 0) - (tb ? parseInt(tb[1]) : 0);
 });
 
 var result = '▢ ' + weekNames[day] + ' 课程安排：\n\n';
 list.forEach(function(s, i) {
 var statusMap = { normal: '正常', sl: '学生请假', stl: '老师请假', ssp: '停课' };
 var status = s.done ? '✓已上' : (statusMap[s.status] || '正常');
 var emoji = '◇';
 var c = courses.find(function(x) { return x.name === s.course; });
 if (c) emoji = c.emoji || '◇';
 result += (i + 1) + '. ' + emoji + ' ' + s.course + ' | ' + s.time + ' | ' + s.studentName;
 if (s.teacher) result += ' | ○' + s.teacher;
 result += ' | ' + status;
 if (s.note) result += ' | ☍' + s.note;
 result += '\n';
 });
 return result;
 },

 _queryAllWeek: function() {
 var all = JSON.parse(localStorage.getItem('schedules') || '[]');
 var weekNames = ['', '周一', '周二', '周三', '周四', '周五', '周六', '周日'];
 var result = '📆 本周课程统计：\n\n';
 for (var d = 1; d <= 7; d++) {
 var count = all.filter(function(s) { return s.day === d; }).length;
 result += weekNames[d] + '：' + count + ' 节课\n';
 }
 result += '\n总计：' + all.length + ' 节课';
 return result;
 },

 _queryStudents: function(search) {
 var list = JSON.parse(localStorage.getItem('students') || '[]');
 if (search) {
 var kw = search.toLowerCase();
 list = list.filter(function(s) {
 var name = (s.firstName || '') + (s.lastName || '') + (s.name || '');
 return name.toLowerCase().indexOf(kw) !== -1;
 });
 }
 if (list.length === 0) return search ? '没有找到匹配 "' + search + '" 的学生。' : '还没有添加学生。';
 
 var result = '○ 学生列表（共 ' + list.length + ' 人）：\n\n';
 list.forEach(function(s, i) {
 var name = s.firstName && s.lastName ? s.firstName + '（' + s.lastName + '）' : (s.firstName || s.lastName || s.name || '未知');
 result += (i + 1) + '. ' + name;
 if (s.courses && s.courses.length > 0) result += ' | ' + s.courses.join('、');
 if (s.phone) result += ' | 📞' + s.phone;
 if (s.note) result += ' | ☍' + s.note;
 result += '\n';
 });
 return result;
 },

 _queryTeachers: function(search) {
 var list = JSON.parse(localStorage.getItem('teachers') || '[]');
 if (search) {
 var kw = search.toLowerCase();
 list = list.filter(function(t) { return (t.name || '').toLowerCase().indexOf(kw) !== -1; });
 }
 if (list.length === 0) return search ? '没有找到匹配 "' + search + '" 的教师。' : '还没有添加教师。';
 
 var result = '○ 教师列表（共 ' + list.length + ' 人）：\n\n';
 list.forEach(function(t, i) {
 result += (i + 1) + '. ' + t.name;
 if (t.role) result += ' | ' + t.role;
 if (t.type === 'full') result += ' | 全职';
 else if (t.type === 'part') result += ' | 兼职';
 if (t.courses && t.courses.length > 0) result += ' | ' + t.courses.join('、');
 if (t.phone) result += ' | 📞' + t.phone;
 result += '\n';
 });
 return result;
 },

 _queryCourses: function() {
 var courses = JSON.parse(localStorage.getItem('customCourses') || '[]');
 var prices = JSON.parse(localStorage.getItem('coursePrices') || '{}');
 if (courses.length === 0) return '还没有添加课程。';
 
 var result = ' 课程列表（共 ' + courses.length + ' 门）：\n\n';
 courses.forEach(function(c, i) {
 result += (i + 1) + '. ' + (c.emoji || '◇') + ' ' + c.name;
 var p = prices[c.name];
 if (p) {
 if (p.one && p.one.price) result += ' | 一对一' + p.one.price + '元/' + (p.one.duration || '?') + 'min';
 if (p.group && p.group.price) result += ' | 小组' + p.group.price + '元/' + (p.group.duration || '?') + 'min';
 }
 result += '\n';
 });
 return result;
 },

 _queryTodos: function(filter) {
 var todos = JSON.parse(localStorage.getItem('todos') || '[]');
 if (filter === 'active') todos = todos.filter(function(t) { return !t.done; });
 else if (filter === 'done') todos = todos.filter(function(t) { return t.done; });
 
 if (todos.length === 0) return '没有待办事项。';
 
 var result = '▣ 待办事项（共 ' + todos.length + ' 条）：\n\n';
 todos.forEach(function(t, i) {
 result += (i + 1) + '. ' + (t.done ? '✓' : '⬜') + ' ' + t.text;
 if (t.time) result += ' | ' + t.time;
 result += '\n';
 });
 return result;
 },

 _addTodo: function(text) {
 if (!text || !text.trim()) return '待办事项内容不能为空。';
 var todos = JSON.parse(localStorage.getItem('todos') || '[]');
 todos.unshift({
 id: Date.now().toString(36) + Math.random().toString(36).substr(2, 9),
 text: text.trim(),
 done: false,
 time: new Date().toLocaleString('zh-CN')
 });
 localStorage.setItem('todos', JSON.stringify(todos));
 // 刷新待办UI
 if (typeof renderTodos === 'function') renderTodos();
 return '✓ 已添加待办：' + text.trim();
 },

 _navigateTo: function(section) {
 var map = {
 'schedule': '课程表', 'courses': '课程管理', 'students': '学生管理',
 'teachers': '教师管理', 'todo': '待办事项', 'stats': '数据统计',
 'holiday': '假期托管班', 'settings': '设置'
 };
 var name = map[section] || section;
 if (typeof show === 'function') {
 show(section);
 return '✓ 已切换到「' + name + '」页面';
 }
 return '已尝试切换到「' + name + '」';
 },

 _getStats: function() {
 var schedules = JSON.parse(localStorage.getItem('schedules') || '[]');
 var students = JSON.parse(localStorage.getItem('students') || '[]');
 var teachers = JSON.parse(localStorage.getItem('teachers') || '[]');
 var courses = JSON.parse(localStorage.getItem('customCourses') || '[]');
 var todos = JSON.parse(localStorage.getItem('todos') || '[]');
 var activeTodos = todos.filter(function(t) { return !t.done; }).length;
 
 var now = new Date();
 var todayOfWeek = now.getDay() === 0 ? 7 : now.getDay();
 var todayCount = schedules.filter(function(s) { return s.day === todayOfWeek; }).length;
 var doneToday = schedules.filter(function(s) { return s.day === todayOfWeek && s.done; }).length;
 
 return '◦ 系统数据统计：\n\n' +
 '▢ 今日课时：' + todayCount + ' 节（已完成 ' + doneToday + ' 节）\n' +
 '○ 学生总数：' + students.length + ' 人\n' +
 '○ 教师总数：' + teachers.length + ' 人\n' +
 ' 课程总数：' + courses.length + ' 门\n' +
 '• 总课时数：' + schedules.length + ' 节\n' +
 '▣ 待完成待办：' + activeTodos + ' 条';
 },

 _addSchedule: function(args) {
 var course = (args.course || '').trim();
 var studentsRaw = (args.students || '').trim();
 var day = parseInt(args.day);
 var time = (args.time || '').trim();
 var teacher = (args.teacher || '').trim();

 if (!course || !studentsRaw || !day || !time) {
 return '× 参数不完整：需要课程名、学生名、星期几、时间。如 "添加钢琴课，张三，周三14:00-15:00"';
 }

 // 课程名模糊匹配
 var cc = JSON.parse(localStorage.getItem('customCourses') || '[]');
 var match = cc.find(function(c) { return c.name === course || c.name.indexOf(course) !== -1 || course.indexOf(c.name) !== -1; });
 if (!match) {
 // 课程不存在，自动创建
 cc.push({ name: course, emoji: '◇' });
 localStorage.setItem('customCourses', JSON.stringify(cc));
 }
 var finalCourse = match ? match.name : course;

 // 解析多个学生
 var studentNames = studentsRaw.split(/[、,，]/).map(function(s) { return s.trim(); }).filter(function(s) { return s; });

 // 自动关联学生到课程
 var students = JSON.parse(localStorage.getItem('students') || '[]');
 studentNames.forEach(function(sn) {
 var stu = students.find(function(s) {
 var full = (s.firstName || '') + (s.lastName || '');
 return s.name === sn || full.indexOf(sn) !== -1 || sn.indexOf(s.name) !== -1 || sn.indexOf(s.firstName) !== -1;
 });
 if (stu) {
 if (!stu.courses) stu.courses = [];
 if (stu.courses.indexOf(finalCourse) === -1) {
 stu.courses.push(finalCourse);
 localStorage.setItem('students', JSON.stringify(students));
 }
 }
 });

 // 保存 undo
 if (typeof saveUndo === 'function') saveUndo();

 // 写入学时
 var schedules = JSON.parse(localStorage.getItem('schedules') || '[]');
 var genId = function() { return Date.now().toString(36) + Math.random().toString(36).substr(2, 9); };
 schedules.push({
 id: genId(),
 studentName: studentNames.join('、'),
 course: finalCourse,
 time: time.indexOf('-') === -1 ? time : time,
 teacher: teacher || undefined,
 day: day,
 status: 'normal',
 done: false
 });
 localStorage.setItem('schedules', JSON.stringify(schedules));

 // 刷新UI
 var weekNames = ['', '周一', '周二', '周三', '周四', '周五', '周六', '周日'];
 if (typeof show === 'function') show('schedule');
 if (typeof switchDay === 'function') switchDay(day);
 setTimeout(function() {
 if (typeof renderGrid === 'function') renderGrid();
 if (typeof renderHeader === 'function') renderHeader();
 if (typeof updateStats === 'function') updateStats();
 }, 150);

 return '✓ 已添加课程：' + finalCourse + ' | ' + studentNames.join('、') + ' | ' + weekNames[day] + ' ' + time + (teacher ? ' | ○' + teacher : '');
 },

 _deleteSchedule: function(args) {
 var course = (args.course || '').trim();
 var student = (args.student || '').trim();
 var day = parseInt(args.day);
 var time = (args.time || '').trim();
 if (!course || !student || !day) return '× 需要提供课程名、学生名、星期几';

 var schedules = JSON.parse(localStorage.getItem('schedules') || '[]');
 var targets = schedules.filter(function(s) {
 if (s.day !== day) return false;
 if (!s.course || s.course.indexOf(course) === -1) return false;
 if (!s.studentName || s.studentName.indexOf(student) === -1) return false;
 if (time && s.time && s.time.indexOf(time) === -1) return false;
 return true;
 });

 if (targets.length === 0) return '× 未找到匹配的课程：' + course + ' ' + student + ' 周' + day;
 if (targets.length > 1) {
 return '▲️ 找到 ' + targets.length + ' 节匹配的课，请更具体说明：\n' + targets.map(function(s) {
 return '- ' + s.course + ' | ' + s.studentName + ' | ' + s.time;
 }).join('\n');
 }

 var target = targets[0];
 if (typeof saveUndo === 'function') saveUndo();
 schedules = schedules.filter(function(s) { return s.id !== target.id; });
 localStorage.setItem('schedules', JSON.stringify(schedules));

 if (typeof renderGrid === 'function') renderGrid();
 if (typeof renderHeader === 'function') renderHeader();
 if (typeof updateStats === 'function') updateStats();

 return '× 已删除：' + target.course + ' | ' + target.studentName + ' | 周' + target.day + ' ' + target.time;
 },

 _markScheduleDone: function(args) {
 var course = (args.course || '').trim();
 var student = (args.student || '').trim();
 var day = parseInt(args.day);
 var done = args.done === true || args.done === 'true';

 var schedules = JSON.parse(localStorage.getItem('schedules') || '[]');
 var targets = schedules.filter(function(s) {
 if (s.day !== day) return false;
 if (!s.course || s.course.indexOf(course) === -1) return false;
 if (student && s.studentName && s.studentName.indexOf(student) === -1) return false;
 return true;
 });

 if (targets.length === 0) return '× 未找到匹配的课程';
 var count = 0;
 targets.forEach(function(s) {
 if (s.done !== done) {
 s.done = done;
 s.doneTime = done ? new Date().toISOString() : null;
 if (done) { s.overdue = false; s.status = 'normal'; s.reason = ''; }
 count++;
 }
 });

 if (count === 0) {
 return 'ℹ️ ' + (done ? '这节课已经是已上课状态了' : '这节课已经是未上课状态了');
 }

 localStorage.setItem('schedules', JSON.stringify(schedules));
 if (typeof renderGrid === 'function') renderGrid();

 return (done ? '✓ 已标记' : '🔄 已取消标记') + ' ' + count + ' 节课';
 },

 // --- API 调用 ---
 
 getApiKey: function() {
 return localStorage.getItem('ai_api_key') || '';
 },

 setApiKey: function(key) {
 localStorage.setItem('ai_api_key', key.trim());
 this.apiKey = key.trim();
 },

 clearApiKey: function() {
 localStorage.removeItem('ai_api_key');
 this.apiKey = '';
 },

 // Agent 循环：调用 LLM，处理 function calling
 chat: async function(userMessage, chatHistory) {
 var apiKey = this.getApiKey();
 if (!apiKey) {
 return { type: 'error', text: '▲️ 请先在「设置」页面填写 AI API Key（DeepSeek API Key）' };
 }

 var now = new Date();
 var todayOfWeek = now.getDay() === 0 ? 7 : now.getDay();
 var todayDate = now.getFullYear() + '年' + (now.getMonth() + 1) + '月' + now.getDate() + '日';
 
 var systemPrompt = this.systemPrompt
 .replace('{{TODAY_OF_WEEK}}', todayOfWeek)
 .replace('{{TODAY_DATE}}', todayDate)
 .replace('{{CUR_DAY}}', typeof curDay !== 'undefined' ? curDay : todayOfWeek);

 var messages = [
 { role: 'system', content: systemPrompt },
 ...chatHistory,
 { role: 'user', content: userMessage }
 ];

 var maxRounds = 5;
 var round = 0;

 while (round < maxRounds) {
 round++;
 try {
 var response = await this._callAPI(messages);
 
 if (!response || !response.choices || response.choices.length === 0) {
 return { type: 'error', text: 'API 返回为空，请检查 API Key 是否正确' };
 }

 var choice = response.choices[0];
 var msg = choice.message;

 // 如果是 tool_calls，执行工具
 if (msg.tool_calls && msg.tool_calls.length > 0) {
 messages.push(msg);
 
 for (var i = 0; i < msg.tool_calls.length; i++) {
 var tc = msg.tool_calls[i];
 var toolName = tc.function.name;
 var toolArgs = {};
 try { toolArgs = JSON.parse(tc.function.arguments); } catch(e) {}
 
 var toolResult = this.executeTool(toolName, toolArgs);
 
 messages.push({
 role: 'tool',
 tool_call_id: tc.id,
 content: typeof toolResult === 'string' ? toolResult : JSON.stringify(toolResult)
 });
 }
 continue; // 继续下一轮
 }

 // 普通文本回复
 if (msg.content) {
 return { type: 'text', text: msg.content };
 }

 return { type: 'error', text: 'AI 没有返回有效回复，请重试' };

 } catch (e) {
 console.error('AI Agent error:', e);
 var errMsg = e.message || String(e);
 if (errMsg.indexOf('401') !== -1) {
 return { type: 'error', text: '× API Key 无效，请检查设置中的 AI API Key' };
 }
 if (errMsg.indexOf('429') !== -1) {
 return { type: 'error', text: '▲️ API 请求太频繁，请稍等片刻再试' };
 }
 return { type: 'error', text: '× 网络错误：' + errMsg + '\n请检查网络连接或 API Key' };
 }
 }

 return { type: 'error', text: 'AI 处理超时，请简化问题再试' };
 },

 _callAPI: function(messages) {
 var apiKey = this.getApiKey();
 return new Promise(function(resolve, reject) {
 var xhr = new XMLHttpRequest();
 xhr.open('POST', AI.baseURL + '/chat/completions', true);
 xhr.setRequestHeader('Content-Type', 'application/json');
 xhr.setRequestHeader('Authorization', 'Bearer ' + apiKey);
 xhr.timeout = 30000;
 xhr.onload = function() {
 if (xhr.status >= 200 && xhr.status < 300) {
 try { resolve(JSON.parse(xhr.responseText)); }
 catch(e) { reject(new Error('JSON 解析失败')); }
 } else {
 try {
 var err = JSON.parse(xhr.responseText);
 reject(new Error(err.error && err.error.message ? err.error.message : ('HTTP ' + xhr.status)));
 } catch(e) { reject(new Error('HTTP ' + xhr.status)); }
 }
 };
 xhr.onerror = function() { reject(new Error('网络连接失败，请检查网络')); };
 xhr.ontimeout = function() { reject(new Error('请求超时')); };
 xhr.send(JSON.stringify({
 model: AI.model,
 messages: messages,
 tools: AI.tools,
 tool_choice: 'auto',
 temperature: 0.7,
 max_tokens: 2000
 }));
 });
 },

 // --- UI ---

 initUI: function() {
 if (this.initialized) return;
 this.initialized = true;
 this.apiKey = this.getApiKey();

 // 创建聊天浮窗 HTML
 var html = `
<div id="ai-chat-widget">
 <button id="ai-chat-toggle" title="AI 助手">
 <span id="ai-chat-icon">♪</span>
 </button>
 <div id="ai-chat-panel" class="ai-chat-hidden">
 <div id="ai-chat-header">
 <span>♪ AI 助手</span>
 <div style="display:flex;gap:6px">
 <button id="ai-chat-clear" title="清空对话" style="background:none;border:none;cursor:pointer;font-size:14px;padding:2px 6px">×</button>
 <button id="ai-chat-close" title="关闭" style="background:none;border:none;cursor:pointer;font-size:18px;padding:2px 6px;line-height:1">&times;</button>
 </div>
 </div>
 <div id="ai-chat-messages"></div>
 <div id="ai-chat-typing" style="display:none">
 <span></span><span></span><span></span>
 </div>
 <div id="ai-chat-input-wrap">
 <input type="text" id="ai-chat-input" placeholder="输入你的问题，如：明天几节课？" autocomplete="off">
 <button id="ai-chat-send">发送</button>
 </div>
 </div>
</div>`;
 
 var container = document.createElement('div');
 container.innerHTML = html;
 document.body.appendChild(container.firstElementChild);

 this._bindEvents();
 this._showWelcome();
 },

 _bindEvents: function() {
 var self = this;
 var toggle = document.getElementById('ai-chat-toggle');
 var panel = document.getElementById('ai-chat-panel');
 var close = document.getElementById('ai-chat-close');
 var input = document.getElementById('ai-chat-input');
 var send = document.getElementById('ai-chat-send');
 var clear = document.getElementById('ai-chat-clear');

 toggle.addEventListener('click', function() {
 var isHidden = panel.classList.contains('ai-chat-hidden');
 if (isHidden) {
 panel.classList.remove('ai-chat-hidden');
 panel.classList.add('ai-chat-visible');
 toggle.querySelector('#ai-chat-icon').textContent = '✕';
 input.focus();
 } else {
 panel.classList.remove('ai-chat-visible');
 panel.classList.add('ai-chat-hidden');
 toggle.querySelector('#ai-chat-icon').textContent = '♪';
 }
 });

 close.addEventListener('click', function() {
 panel.classList.remove('ai-chat-visible');
 panel.classList.add('ai-chat-hidden');
 toggle.querySelector('#ai-chat-icon').textContent = '♪';
 });

 clear.addEventListener('click', function() {
 document.getElementById('ai-chat-messages').innerHTML = '';
 self._addMessage('ai', '对话已清空。有什么可以帮你的？');
 });

 send.addEventListener('click', function() { self._sendMessage(); });
 input.addEventListener('keydown', function(e) {
 if (e.key === 'Enter' && !e.shiftKey) {
 e.preventDefault();
 self._sendMessage();
 }
 });
 },

 _showWelcome: function() {
 var msgs = document.getElementById('ai-chat-messages');
 if (!msgs) return;
 var hasKey = !!this.getApiKey();
 msgs.innerHTML = '';
 this._addMessage('ai', hasKey 
 ? '你好！我是 AI 助手 ♪\n\n试试这些：\n• "今天几节课？"\n• "查一下张三的信息"\n• "添加待办：周四前准备考级曲目"\n• "这周课程统计"'
 : '你好！我是 AI 助手 ♪\n\n▲️ 首次使用请先在「设置」页面填写 **DeepSeek API Key**，然后就可以问我问题了！');
 },

 _sendMessage: async function() {
 var input = document.getElementById('ai-chat-input');
 var text = input.value.trim();
 if (!text) return;
 
 input.value = '';
 input.disabled = true;
 document.getElementById('ai-chat-send').disabled = true;
 
 this._addMessage('user', text);
 this._showTyping(true);

 try {
 // 构建对话历史
 var msgs = document.getElementById('ai-chat-messages');
 var historyEls = msgs.querySelectorAll('.ai-msg');
 var history = [];
 historyEls.forEach(function(el) {
 var role = el.classList.contains('ai-msg-user') ? 'user' : 'assistant';
 var content = el.getAttribute('data-content') || '';
 if (content) history.push({ role: role, content: content });
 });
 // 取最近10轮
 if (history.length > 20) history = history.slice(-20);
 history.push({ role: 'user', content: text });

 var result = await this.chat(text, []);
 
 this._showTyping(false);
 
 if (result.type === 'error') {
 this._addMessage('ai', result.text, false);
 } else {
 this._addMessage('ai', result.text, true);
 }
 } catch (e) {
 this._showTyping(false);
 this._addMessage('ai', '出错了：' + (e.message || '未知错误'), false);
 }

 input.disabled = false;
 document.getElementById('ai-chat-send').disabled = false;
 input.focus();
 },

 _addMessage: function(role, text, storeContent) {
 var msgs = document.getElementById('ai-chat-messages');
 if (!msgs) return;
 
 var div = document.createElement('div');
 div.className = 'ai-msg ai-msg-' + role;
 div.setAttribute('data-content', text);
 
 if (role === 'ai') {
 // 简单 markdown 渲染
 var html = text
 .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
 .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
 .replace(/\n/g, '<br>')
 .replace(/• /g, '•&nbsp;');
 div.innerHTML = html;
 } else {
 div.textContent = text;
 }
 
 msgs.appendChild(div);
 msgs.scrollTop = msgs.scrollHeight;
 
 // 保存历史
 if (storeContent !== false) {
 this._saveHistory();
 }
 },

 _showTyping: function(show) {
 var el = document.getElementById('ai-chat-typing');
 if (el) el.style.display = show ? 'flex' : 'none';
 var msgs = document.getElementById('ai-chat-messages');
 if (msgs) msgs.scrollTop = msgs.scrollHeight;
 },

 _saveHistory: function() {
 try {
 var msgs = document.getElementById('ai-chat-messages');
 if (!msgs) return;
 var children = msgs.querySelectorAll('.ai-msg');
 var history = [];
 children.forEach(function(el) {
 history.push({
 role: el.classList.contains('ai-msg-user') ? 'user' : 'assistant',
 content: el.getAttribute('data-content') || ''
 });
 });
 if (history.length > 40) history = history.slice(-40);
 localStorage.setItem('ai_chat_history', JSON.stringify(history));
 } catch(e) {}
 },

 _loadHistory: function() {
 try {
 var history = JSON.parse(localStorage.getItem('ai_chat_history') || '[]');
 var self = this;
 var msgs = document.getElementById('ai-chat-messages');
 if (!msgs) return;
 msgs.innerHTML = '';
 history.forEach(function(h) {
 self._addMessage(h.role, h.content, false);
 });
 if (history.length === 0) this._showWelcome();
 } catch(e) {
 this._showWelcome();
 }
 }
};

// === 设置页面 API Key 管理（全局函数） ===
function saveAiKey() {
 var input = document.getElementById('aiApiKeyInput');
 var key = input ? input.value.trim() : '';
 if (!key) { updateAiKeyStatus(); return; }
 AI.setApiKey(key);
 input.value = '';
 updateAiKeyStatus();
 if (typeof toast === 'function') toast('✓ API Key 已保存');
 // 刷新欢迎消息
 var msgs = document.getElementById('ai-chat-messages');
 if (msgs) {
 msgs.innerHTML = '';
 AI._addMessage('ai', 'API Key 已设置！现在可以问我问题了 ♪\n\n试试这些：\n• "今天几节课？"\n• "查一下学生信息"\n• "添加待办：周四前准备考级曲目"\n• "这周课程统计"');
 }
}

function clearAiKey() {
 if (!confirm('确定要清除 API Key 吗？')) return;
 AI.clearApiKey();
 updateAiKeyStatus();
 if (typeof toast === 'function') toast('API Key 已清除');
 var msgs = document.getElementById('ai-chat-messages');
 if (msgs) {
 msgs.innerHTML = '';
 AI._addMessage('ai', '▲️ 请先在「设置」页面填写 **DeepSeek API Key**，然后就可以问我问题了！');
 }
}

function updateAiKeyStatus() {
 var statusEl = document.getElementById('aiKeyStatus');
 if (!statusEl) return;
 var hasKey = !!AI.getApiKey();
 statusEl.textContent = hasKey 
 ? '✓ API Key 已配置（已隐藏，仅显示状态）' 
 : 'ℹ️ 获取 Key：https://platform.deepseek.com/api_keys';
 statusEl.style.color = hasKey ? '#10b981' : '#94a3b8';
}

// 覆盖 show 函数，切入设置时刷新状态
var _originalShow = typeof show === 'function' ? show : null;
if (_originalShow) {
 var showProxy = function(s, e) {
 _originalShow(s, e);
 if (s === 'settings') setTimeout(updateAiKeyStatus, 100);
 };
 // 延迟替换，避免覆盖
 setTimeout(function() {
 if (typeof show === 'function' && show === _originalShow) {
 window.show = showProxy;
 }
 }, 200);
}

// 自动初始化
document.addEventListener('DOMContentLoaded', function() {
 setTimeout(function() {
 AI.initUI();
 AI._loadHistory();
 }, 500);
});
