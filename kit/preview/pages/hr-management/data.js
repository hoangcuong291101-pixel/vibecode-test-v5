const DEMO_DAY = '2026-12-09';
const STAGES = ['Ứng tuyển','Sàng lọc','Phỏng vấn','Đề nghị','Nhận việc'];
const CRITERIA = ['Chuyên môn','Kỹ năng giao tiếp','Thái độ và động lực','Phù hợp văn hoá'];
const SOURCES = ['Trang web công ty','Facebook','TopCV','VietnamWorks','LinkedIn','Người quen giới thiệu','Khác'];
const JOB_STATUS = {draft:'Nháp',open:'Đang tuyển',paused:'Tạm dừng',closed:'Đã đóng'};
const ROLES = {owner:'Quản trị (chủ)', admin:'Quản trị', recruiter:'Tuyển dụng', interviewer:'Người phỏng vấn'};
const TINTS = ['blue','purple','teal','green','orange','yellow','red','gray'];
const CONTRACTS = ['Thử việc','Có thời hạn','Không thời hạn','Bán thời gian','Thực tập'];
const STAFF_STATUS = ['Đang làm','Thử việc','Đã nghỉ'];
const EMPLOYMENT = ['Toàn thời gian','Bán thời gian','Thực tập','Thời vụ'];
const MAIL_VARS = {ten_ung_vien:'Họ tên ứng viên',vi_tri:'Vị trí',cong_ty:'Doanh nghiệp',thoi_gian:'Ngày giờ',dia_diem:'Địa điểm / liên kết'};
const PEOPLE = ['Trần Thu Hà','Phạm Quốc Huy','Lê Thu Hà','Hoàng Đức Minh','Đặng Mỹ Linh','Bùi Gia Bảo','Võ Thanh Tâm','Ngô Bảo Ngọc','Trịnh Văn Khoa','Đinh Thảo Vy','Vũ Hoàng Nam','Lương Hoài An','Nguyễn Thanh Tùng','Hồ Mỹ Duyên','Lý Quốc Đạt','Mai Khánh Hân','Phan Nhật Linh','Đào Quang Tiến','Đinh Hải Yến','Cao Đức Lợi'];
const demoUsers = [
  {id:'u1',username:'demo',name:'Phạm Minh Châu',role:'owner'},
  {id:'u2',username:'tuyendung',name:'Nguyễn Thị Lan',role:'recruiter'},
  {id:'u3',username:'phongvan',name:'Lê Anh Tuấn',role:'interviewer'},
  {id:'u4',username:'kythuat',name:'Đỗ Thu Trang',role:'interviewer'}
];
function blankCompany(name, slug, owner) {
  return {
    name, slug, operatorId:owner, enabled:true, email:'', intro:'Cùng xây dựng một nơi làm việc tử tế, nơi mỗi người có cơ hội trưởng thành.',
    members:{[owner]:'owner'}, stages:[...STAGES], criteria:[...CRITERIA],
    departments:[{id:'d1',name:'Kinh doanh',color:'blue'},{id:'d3',name:'Kỹ thuật',color:'teal'},{id:'d6',name:'Hành chính nhân sự',color:'yellow'}],
    labels:[], jobs:[], candidates:[], applications:[], interviews:[], scores:[], tasks:[], people:[], activity:[], invites:[], submissions:[],
    templates:[
      ['Mời phỏng vấn','Mời phỏng vấn vị trí {vi_tri} tại {cong_ty}','Chào {ten_ung_vien},\n\nMời bạn phỏng vấn vị trí {vi_tri} vào {thoi_gian}, tại {dia_diem}. Vui lòng phản hồi để xác nhận.'],
      ['Đề nghị nhận việc','Đề nghị nhận việc: {vi_tri}','Chào {ten_ung_vien},\n\n{cong_ty} trân trọng mời bạn nhận vị trí {vi_tri}.'],
      ['Từ chối sau sàng lọc','Kết quả hồ sơ {vi_tri}','Chào {ten_ung_vien},\n\nCảm ơn bạn đã ứng tuyển. Hồ sơ chưa phù hợp với đợt tuyển này.'],
      ['Từ chối sau phỏng vấn','Kết quả phỏng vấn {vi_tri}','Chào {ten_ung_vien},\n\nCảm ơn bạn đã dành thời gian phỏng vấn tại {cong_ty}.'],
      ['Xác nhận nhận hồ sơ','Đã nhận hồ sơ {vi_tri}','Chào {ten_ung_vien},\n\n{cong_ty} đã nhận hồ sơ của bạn.']
    ].map(([name,subject,body],i)=>({id:'mail'+i,name,subject,body}))
  };
}
function seed() {
  const company = blankCompany('Công ty TNHH Hoa Sen','hoa-sen','u1');
  company.email='tuyendung@hoasen.vn';
  company.members = Object.fromEntries(demoUsers.map(user=>[user.id,user.role]));
  company.departments.push({id:'d2',name:'Marketing',color:'purple'},{id:'d4',name:'Kế toán',color:'green'},{id:'d5',name:'Chăm sóc khách hàng',color:'orange'});
  company.labels = [{id:'l1',name:'Ưu tiên',color:'blue'},{id:'l2',name:'Có kinh nghiệm ngành',color:'teal'},{id:'l3',name:'Cần tiếng Anh',color:'purple'}];
  company.jobs = [
    ['Nhân viên kinh doanh','d1','Hà Nội','open',2,10,15,['u3']],
    ['Kế toán tổng hợp','d4','Hà Nội','open',1,12,16,[]],
    ['Lập trình viên Frontend','d3','TP. Hồ Chí Minh','open',1,18,28,['u4']],
    ['Nhân viên chăm sóc khách hàng','d5','Đà Nẵng','paused',3,8,12,[]],
    ['Chuyên viên Marketing','d2','Hà Nội','draft',1,12,18,[]],
    ['Thực tập sinh nhân sự','d6','Hà Nội','closed',2,3,5,[]]
  ].map(([title,department,location,status,count,min,max,team],i)=>({
    id:'j'+(i+1), title, department, location, status, count, min:min*1e6,max:max*1e6,team,visible:i!==3,
    employment:EMPLOYMENT[i===3?1:i===5?2:0],deadline:'2026-12-31', owner:'u2', criteria:[...CRITERIA],
    description:'Phối hợp với đội ngũ để triển khai công việc, theo dõi kết quả và cải thiện trải nghiệm khách hàng.',
    requirements:'Chủ động, có tinh thần hợp tác và kinh nghiệm phù hợp với vị trí.',
    benefits:'Đào tạo trong công việc, lịch làm rõ ràng và chế độ theo hợp đồng.'
  }));
  company.candidates = PEOPLE.map((name,i)=>({
    id:'c'+(i+1),name,email:'ungvien'+(i+1)+'@example.com',phone:'09012345'+String(i).padStart(2,'0'),
    location:['Hà Nội','TP. Hồ Chí Minh','Đà Nẵng'][i%3],headline:['Chuyên viên kinh doanh','Chuyên viên vận hành','Nhân viên kế toán'][i%3],
    source:SOURCES[i%7],sourceNote:'',labels:i%3===0?['l1']:i%4===0?['l2']:[],primary:i<8?'cv'+i:'',
    files:i<8?[{id:'cv'+i,name:'Ho-so-'+(i+1)+(i===7?'.doc':'.pdf'),title:'Hồ sơ ứng tuyển',date:'2026-12-05',sample:true}]:[]
  }));
  const stageOrder = [0,0,1,2,0,1,2,3,3,1,4,1,0,2,0,1,1,2,3,4];
  company.applications = company.candidates.map((c,i)=>({
    id:'a'+(i+1),candidate:c.id,job:'j'+([1,1,2,1,3,1,1,3,2,3,1,4,1,3,2,4,1,4,1,2][i]),stage:stageOrder[i],
    date:i<5?'2026-12-0'+(9-i):new Date(Date.UTC(2026,11,8-i*3)).toISOString().slice(0,10),fresh:i<2,
    rejected:i>=16?'Chưa đủ kinh nghiệm':'',employee:i===10?'p1':''
  }));
  company.applications.push({...company.applications[2],id:'a21',job:'j1',stage:0},{...company.applications[8],id:'a22',job:'j1',stage:2});
  company.interviews = [
    ['a4','2026-12-02','09:00',['u3','u2']],['a7','2026-12-04','13:30',['u3']],
    ['a1','2026-12-07','10:00',['u3','u2']],['a1','2026-12-09','09:00',['u3','u2']],
    ['a14','2026-12-10','14:00',['u4']],['a6','2026-12-11','15:00',['u3']]
  ].map(([application,date,time,team],i)=>({id:'i'+(i+1),application,date,time,team,title:'Phỏng vấn vòng '+(i===3?2:1),duration:60,format:i%2?'Trực tuyến':'Trực tiếp',location:i%2?'Phòng họp trực tuyến':'Văn phòng Hoa Sen, Hà Nội',note:'',cancelled:i===5}));
  company.scores = [['i1','u3',4],['i1','u2',5],['i2','u3',2],['i3','u2',4]].map(([interview,user,score])=>({
    id:interview+user,interview,user,criteria:[...CRITERIA],ratings:[score,score,score,score],comments:['','','',''],note:'Đã trao đổi về kinh nghiệm và các tình huống công việc.',result:score>2?'Đạt':'Không đạt'
  }));
  company.tasks = company.interviews.filter(i=>!i.cancelled).flatMap(i=>i.team.filter(u=>!company.scores.some(s=>s.interview===i.id&&s.user===u)).map(u=>({
    id:i.id+u, interview:i.id, application:i.application, user:u, date:i.date, done:false,
    title:'Chấm phiếu: '+company.candidates.find(c=>c.id===company.applications.find(a=>a.id===i.application).candidate).name
  })));
  company.tasks.push({id:'task1',application:'a1',user:'u1',date:DEMO_DAY,done:false,title:'Xác nhận lịch với Trần Thu Hà'},{id:'task2',application:'a2',user:'u2',date:'2026-12-10',done:false,title:'Rà soát hồ sơ kinh doanh'});
  const employeeNames = ['Vũ Hoàng Nam','Nguyễn Quỳnh Mai','Hà Minh Đức','Lê Linh Chi','Bùi Khánh Hòa','Võ An Nhiên','Trương Ngọc Anh','Ngô Quỳnh Trang','Phạm Hải Bình','Hoàng Gia Minh','Đỗ Cẩm Tú','Vũ Đức Long','Nguyễn Văn Hiếu','Trần Mai Ly','Lê Minh Ngọc','Hồ Thành An'];
  company.people = employeeNames.map((name,i)=>({
    id:'p'+(i+1),name,title:['Chuyên viên kinh doanh','Chuyên viên Marketing','Kỹ sư phần mềm','Kế toán viên','Chăm sóc khách hàng','Chuyên viên nhân sự'][i%6],
    department:'d'+(i%6+1),status:STAFF_STATUS[i===15?2:i<3?1:0],location:i%3===2?'Đà Nẵng':'Hà Nội',
    start:i<3?'2026-12-01':'2024-03-12',contract:CONTRACTS[i<3?0:1],end:i<3?'':'2027-12-31',left:i===15?'2026-11-30':'',
    salary:8e6+i*1750000,email:'nhansu'+(i+1)+'@example.com',phone:'0912345678',birth:'1997-02-15',gender:'',address:'',number:'',application:i===0?'a11':'',
    files:i<5?[{id:'doc'+i,name:'Tai-lieu-'+(i+1)+'.pdf', title:i===0?'CV khi nhận việc':'Hợp đồng lao động',date:'2026-12-01',sample:true}]:[]
  }));
  company.activity = company.applications.map((a,i)=>({id:'log'+i,candidate:a.candidate,application:a.id,text:'Đã tiếp nhận hồ sơ vào '+company.jobs.find(j=>j.id===a.job).title,date:a.date,at:Date.parse(a.date),user:'u2'}));
  company.invites.push({code:'K7M2-QX9A',role:'recruiter',expires:'2026-12-16',used:false});
  const second = blankCompany('Cửa hàng Mộc Lan','moc-lan','u2');
  second.members.u1 = 'interviewer';
  return {version:1,active:'hoa-sen',user:'u1',mode:'light',seen:0,accounts:demoUsers.map(u=>({...u,password:'demo123'})),companies:{'hoa-sen':company,'moc-lan':second}};
}
