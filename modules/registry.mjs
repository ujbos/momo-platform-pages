// Trusted built-in module registry.
// Only reviewed handlers bundled with the MOMO application may execute.
export const moduleRegistry = [
  { key:"members", icon:"👥", name:"회원관리", description:"회원 명단과 회원등급 관리", category:"모임 기본", version:"1.0.0", publisher:"momo_core", entry:"members", permissions:["organization.read","members.read","members.manage"], dependencies:[], status:"approved", releaseNotes:["최초 등록 버전입니다."] },
  { key:"dues", icon:"💳", name:"회비관리", description:"연납·월납 납부 현황", category:"회비·재정", version:"1.0.0", publisher:"momo_core", entry:"dues", permissions:["organization.read","members.read","module_records.read","module_records.write"], dependencies:["members"], status:"approved", releaseNotes:["최초 등록 버전입니다."] },
  { key:"finance", icon:"📊", name:"재정관리", description:"수입·지출 및 결산", category:"회비·재정", version:"1.0.0", publisher:"momo_core", entry:"finance", permissions:["organization.read","finance.read","finance.write"], dependencies:["members"], status:"approved", releaseNotes:["최초 등록 버전입니다."] },
  { key:"event_expenses", icon:"🧾", name:"행사비 정산", description:"행사비 균등 분담, 입금 확인과 엑셀 다운로드", category:"회비·재정", version:"1.0.0", publisher:"momo_core", entry:"event_expenses", permissions:["organization.read","module_records.read","module_records.write"], dependencies:[], status:"approved", releaseNotes:["행사비 분담과 입금 확인을 지원합니다."] },
  { key:"attendance", icon:"☑️", name:"출석관리", description:"행사별 참석 현황과 통계", category:"활동·스포츠", version:"1.0.0", publisher:"momo_core", entry:"attendance", permissions:["organization.read","members.read","module_records.read","module_records.write"], dependencies:["members"], status:"approved", releaseNotes:["최초 등록 버전입니다."] },
  { key:"schedule", icon:"📅", name:"일정 및 경기", description:"모임 일정과 경기 관리", category:"소통", version:"1.0.0", publisher:"momo_core", entry:"schedule", permissions:["organization.read","module_records.read","module_records.write"], dependencies:[], status:"approved", releaseNotes:["최초 등록 버전입니다."] },
  { key:"polls", icon:"🗳️", name:"투표·설문", description:"회원 투표, 의견 설문, 행사 참석 조사", category:"소통", version:"1.0.0", publisher:"momo_core", entry:"polls", permissions:["organization.read","module_records.read","module_records.write"], dependencies:[], status:"approved", releaseNotes:["선택형 투표, 주관식 설문, 기존 일정의 참석 조사를 지원합니다."] },
  { key:"tasks", icon:"📋", name:"할 일·담당자", description:"모임 준비와 역할 분담, 진행 상황 확인", category:"모임 기본", version:"1.0.0", publisher:"momo_core", entry:"tasks", permissions:["organization.read","module_records.read","module_records.write"], dependencies:[], status:"approved", releaseNotes:["할 일 등록, 담당 지정, 자원 신청과 완료를 지원합니다."] },
  { key:"meetings", icon:"📝", name:"총회·회의록", description:"회의 안건, 의결 결과, 후속 조치 기록", category:"소통", version:"1.0.0", publisher:"momo_core", entry:"meetings", permissions:["organization.read","module_records.read","module_records.write"], dependencies:[], status:"approved", releaseNotes:["회의록과 관련 투표·할 일 연결을 지원합니다."] },
  { key:"group_orders", icon:"🛍️", name:"공동구매·단체 주문", description:"사이즈·수량 신청, 마감과 주문 수량 엑셀", category:"회비·재정", version:"1.0.0", publisher:"momo_core", entry:"group_orders", permissions:["organization.read","module_records.read","module_records.write"], dependencies:[], status:"approved", releaseNotes:["옵션별 주문 신청과 수량 집계를 지원합니다."] },
  {"key":"equipment_shops","icon":"🛒","name":"장비·용품 구매처","description":"모임에 필요한 장비와 물품의 구매 사이트 링크 모음","category":"자료·기록","version":"1.0.0","publisher":"momo_core","entry":"equipment_shops","permissions":["organization.read","module_records.read","module_records.write"],"dependencies":[],"status":"approved","releaseNotes":["관리자가 사이트 이름과 링크를 등록하면 모임 구성원이 사이트를 열 수 있습니다."]},
  {"key":"fishing","icon":"🎣","name":"낚시 출조·조과 기록","description":"출조 일정, 개인 조과·사진, 포인트 지도와 선상 참가 대기","category":"활동·스포츠","version":"1.0.0","publisher":"momo_core","entry":"fishing","permissions":["organization.read","module_records.read","module_records.write","files.read","files.write"],"dependencies":[],"status":"approved","releaseNotes":["출조 및 조과, 지도 핀 공개 범위, 정원과 대기 순번을 지원합니다."]},
  {"key":"hiking","icon":"⛰️","name":"산행 코스·완주 기록","description":"등산 코스 지도, 일정 연결과 개인 완주 이력","category":"활동·스포츠","version":"1.0.0","publisher":"momo_core","entry":"hiking","permissions":["organization.read","module_records.read","module_records.write"],"dependencies":["schedule","attendance"],"status":"approved","releaseNotes":["GPX 지도, 같은 날짜 출석 기록을 활용한 완주 체크를 지원합니다."]},
  {"key":"cooking","icon":"🍳","name":"요리·레시피","description":"모임 레시피, 인원별 재료 환산과 장보기 목록","category":"활동·스포츠","version":"1.0.0","publisher":"momo_core","entry":"cooking","permissions":["organization.read","module_records.read","module_records.write"],"dependencies":[],"status":"approved","releaseNotes":["모임 레시피 등록과 검색, 인원별 재료 환산을 지원합니다."]},
  {"key":"operation_requests","icon":"✅","name":"운영 요청·승인","description":"물품 구매·행사비 정산·재정 결산 결재 및 처리 기록","category":"모임 기본","version":"1.0.0","publisher":"momo_core","entry":"operation_requests","permissions":["organization.read","module_records.read","module_records.write"],"dependencies":[],"status":"approved","releaseNotes":["요청 접수부터 검토 및 완료까지 기록하고, 기존 재정 지출 또는 행사비 정산을 연결합니다."]},
  {"key":"class_passes","icon":"🎟️","name":"수업 이용권","description":"횟수권·기간권 발급, 출석 반영과 잔여 횟수 관리","category":"모임 기본","version":"1.0.0","publisher":"momo_core","entry":"class_passes","permissions":["organization.read","members.read","module_records.read","module_records.write"],"dependencies":["members","attendance"],"status":"approved","releaseNotes":["횟수권·기간권·복합권 발급과 출석 기록을 통한 이용 내역 관리를 지원합니다."]},
  {"key":"scripture","icon":"📜","name":"성경·불경 읽기","description":"오늘의 말씀·법문, 개인 통독 기록과 모임 경전 공부","category":"자료·기록","version":"1.0.0","publisher":"momo_core","entry":"scripture","permissions":["organization.read","module_records.read","module_records.write"],"dependencies":[],"status":"approved","releaseNotes":["무료 경전 읽기, 읽기 진도·즐겨찾기·메모와 모임 공부·기도·발원 공유를 지원합니다."]},
  {"key":"subgroups","icon":"🧩","name":"소그룹 운영 관리","description":"소그룹 담당자·구성원 배정과 그룹별 공지·일정","category":"모임 기본","version":"1.0.0","publisher":"momo_core","entry":"subgroups","permissions":["organization.read","module_records.read","module_records.write"],"dependencies":[],"status":"approved","releaseNotes":["소그룹 담당자·구성원 배정과 그룹별 공지·일정를 지원합니다."]},
  {"key":"activity_handover","icon":"📓","name":"활동 일지·인수인계","description":"활동 결과·개선점 기록과 인수인계 상태 관리","category":"자료·기록","version":"1.0.0","publisher":"momo_core","entry":"activity_handover","permissions":["organization.read","module_records.read","module_records.write"],"dependencies":[],"status":"approved","releaseNotes":["활동 결과·개선점 기록과 인수인계 상태 관리를 지원합니다."]},
  {"key":"duty_roster","icon":"📆","name":"봉사 당번표","description":"날짜별 봉사 역할과 담당자 배정","category":"모임 기본","releaseNotes":["날짜별 당번 배정과 내 당번 보기를 지원합니다."],"version":"1.0.0","publisher":"momo_core","entry":"duty_roster","permissions":["organization.read","module_records.read","module_records.write"],"dependencies":[],"status":"approved"},
  {"key":"volunteer_hours","icon":"🤝","name":"봉사활동 시간기록","description":"봉사시간 제출·승인과 연간 누적 시간","category":"자료·기록","releaseNotes":["개인 제출, 관리자 검토와 연간 집계를 지원합니다."],"version":"1.0.0","publisher":"momo_core","entry":"volunteer_hours","permissions":["organization.read","module_records.read","module_records.write"],"dependencies":[],"status":"approved"},
  {"key":"study","icon":"📖","name":"독서·스터디","description":"회차별 읽을 자료, 토론 질문과 개인 진도","category":"활동·스포츠","releaseNotes":["회차별 자료 공유와 개인 진도 기록을 지원합니다."],"version":"1.0.0","publisher":"momo_core","entry":"study","permissions":["organization.read","module_records.read","module_records.write"],"dependencies":[],"status":"approved"},
  {"key":"welcome_guide","icon":"👋","name":"신규회원 안내","description":"회칙·회비·정기 일정 안내와 확인 현황","category":"모임 기본","releaseNotes":["항목별 신규회원 안내와 확인 기록을 지원합니다."],"version":"1.0.0","publisher":"momo_core","entry":"welcome_guide","permissions":["organization.read","module_records.read","module_records.write"],"dependencies":[],"status":"approved"},
  {"key":"member_care","icon":"🤝","name":"경조사 관리","description":"경조사 안내와 담당자·지원금 처리 현황","category":"모임 기본","releaseNotes":["회원 공개 안내와 관리자용 처리 내역을 지원합니다."],"version":"1.0.0","publisher":"momo_core","entry":"member_care","permissions":["organization.read","module_records.read","module_records.write"],"dependencies":[],"status":"approved"},
  {"key":"resource_booking","icon":"🗓️","name":"장소·장비 예약","description":"빈 시간 조회, 예약·취소, 사용 차단","category":"모임 기본","version":"1.0.0","publisher":"momo_core","entry":"resource_booking","permissions":["organization.read","module_records.read","module_records.write"],"dependencies":[],"status":"approved","releaseNotes":["장소와 장비의 이용 시간 및 중복 예약 방지를 지원합니다."]},
  { key:"notices", icon:"📢", name:"공지사항", description:"모임 공지와 안내", category:"소통", version:"1.0.0", publisher:"momo_core", entry:"notices", permissions:["organization.read","module_records.read","module_records.write"], dependencies:[], status:"approved", releaseNotes:["최초 등록 버전입니다."] },
  { key:"photos", icon:"📷", name:"사진첩", description:"사진 업로드와 공유", category:"자료·기록", version:"1.0.0", publisher:"momo_core", entry:"photos", permissions:["organization.read","files.read","files.write"], dependencies:["members"], status:"approved", releaseNotes:["최초 등록 버전입니다."] },
  { key:"resources", icon:"📚", name:"자료실", description:"규정과 각종 자료", category:"자료·기록", version:"1.0.0", publisher:"momo_core", entry:"resources", permissions:["organization.read","files.read","files.write"], dependencies:[], status:"approved", releaseNotes:["최초 등록 버전입니다."] },
  { key:"meals", icon:"🍚", name:"식사 참석", description:"식사 참석 인원 확인", category:"활동·스포츠", version:"1.0.0", publisher:"momo_core", entry:"meals", permissions:["organization.read","members.read","module_records.read","module_records.write"], dependencies:["members"], status:"approved", releaseNotes:["최초 등록 버전입니다."] },
  { key:"running", icon:"🏃", name:"조깅·러닝", description:"거리·시간 기록, 평균 페이스와 월별 누적 거리", category:"활동·스포츠", version:"1.0.0", publisher:"momo_core", entry:"running", permissions:["organization.read","module_records.read","module_records.write"], dependencies:[], status:"approved", releaseNotes:["개인 러닝 기록과 모임 월별 집계를 지원합니다."] },
  { key:"riding", icon:"🚲", name:"라이딩", description:"자전거·오토바이 라이딩 기록과 월별 집계", category:"활동·스포츠", version:"1.0.0", publisher:"momo_core", entry:"riding", permissions:["organization.read","module_records.read","module_records.write"], dependencies:[], status:"approved", releaseNotes:["자전거와 오토바이 기록, 코스, 평균 속도와 월별 누적 거리를 지원합니다."] },
  { key:"golf", icon:"⛳", name:"골프 라운드", description:"골프장, 조 편성, 티오프 시간과 총타수 순위", category:"활동·스포츠", version:"1.0.0", publisher:"momo_core", entry:"golf", permissions:["organization.read","module_records.read","module_records.write"], dependencies:[], status:"approved", releaseNotes:["9홀·18홀 라운드 일정, 조 편성과 총타수 집계를 지원합니다."] },
  { key:"tournament", icon:"🏆", name:"경기 대진표", description:"테니스·배드민턴·탁구 대진과 경기 결과", category:"활동·스포츠", version:"1.0.0", publisher:"momo_core", entry:"tournament", permissions:["organization.read","members.read","module_records.read","module_records.write"], dependencies:["members"], status:"approved", releaseNotes:["최초 등록 버전입니다."] },
  { key:"offerings", icon:"🙏", name:"헌금관리", description:"십일조·주일헌금 등 종류별 납입 관리", category:"회비·재정", version:"1.0.0", publisher:"momo_core", entry:"offerings", permissions:["organization.read","sensitive_records.read","sensitive_records.write"], dependencies:["members"], status:"approved", releaseNotes:["최초 등록 버전입니다."] }
];

export const clubModules={
 cohorts:["🎓","기수별 명단","기수별 인원과 회원 찾기","회원·활동"],
 officers:["🏅","역대 임원진","연도별 직책과 임원 기록","회원·활동"],
 league:["🏆","리그 순위","시즌별 경기 결과·승점·득실차","스포츠"],
 player_stats:["⚽","개인 경기 기록","회원별 출전·득점·도움","스포츠"],
 trips:["🧳","여행 계획","일자별 일정과 공동경비 정산 연결","친목·여행"],
 gear:["🎒","장비 대여","물품별 재고·대여·반납 이력","운영"],
 shifts:["🗓️","근무표·휴가","개인별 근무 일정과 휴가 신청·처리","운영"],
 suggestions:["📮","건의함","비공개 건의와 관리자 답변","운영"]
};
for(const [key,[icon,name,description,category]] of Object.entries(clubModules)){
 moduleRegistry.push({key,icon,name,description,category,version:"1.0.0",publisher:"momo_core",entry:key,permissions:["organization.read"],dependencies:["members"],status:"approved",releaseNotes:["첫 버전"]});
}
export const educationModules = {
 edu_students:["🎒","학생관리","학생 명단과 계정 연결 승인",["students"]],
 edu_courses:["🏫","수강관리","수업 시간표, 수강 등록, 정원과 대기자, 수업 출결, 보강",["classes","enrollments","attendance","makeups"]],
 edu_homework:["📚","숙제관리","과제 등록과 숙제 제출 기록",["assignments","submissions"]],
 edu_arrivals:["🔔","등하원 관리","학생 등원과 하원 기록",["arrival_logs"]],
 edu_fees:["🧾","수강료 관리","학생별 수강료와 납부 내역",["fees"]],
 edu_records:["📝","학습기록","학습일지, 성적관리, 상담관리",["learning_logs","grades","consultations"]],
 edu_portal:["👪","학부모·학생·강사 화면","계정 연결, 자녀 조회와 담당 수업",[]]
};
for(const [key,[icon,name,description]] of Object.entries(educationModules)){
 moduleRegistry.push({key,icon,name,description,category:"교육",version:"1.0.0",publisher:"momo_core",entry:key,permissions:["organization.read"],dependencies:["members"],status:"approved",releaseNotes:["교육 기능 개별 선택"]});
}

export const moduleInfo = Object.fromEntries(
  moduleRegistry.map(module => [module.key, [module.icon, module.name, module.description]])
);

export const moduleCategories = Object.fromEntries(
  moduleRegistry.map(module => [module.key, module.category])
);

export function getModuleByKey(key) {
  return moduleRegistry.find(module => module.key === key) || null;
}
